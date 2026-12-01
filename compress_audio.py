#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Convert every audio file in an audio folder to 128 kbps MP3.

Original files are moved out of the active audio folder only after all files
have been converted successfully. A timestamped backup is kept by default.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple


SUPPORTED_EXTENSIONS = {
    ".mp3", ".wav", ".flac", ".m4a", ".aac", ".ogg", ".opus",
    ".wma", ".aiff", ".aif", ".ape", ".mpga", ".mp2",
}
BITRATE = "128k"


def print_line() -> None:
    print("─" * 68)


def human_size(size: int) -> str:
    value = float(size)
    for unit in ("Б", "КБ", "МБ", "ГБ"):
        if value < 1024 or unit == "ГБ":
            return f"{value:.1f} {unit}"
        value /= 1024
    return f"{value:.1f} ГБ"


def path_key(path: Path) -> str:
    """Case-insensitive key, also safe for Windows paths."""
    return os.path.normcase(str(path.resolve())).casefold()


def same_path(first: Path, second: Path) -> bool:
    return path_key(first) == path_key(second)


def detect_ffmpeg() -> str:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg

    try:
        import imageio_ffmpeg  # type: ignore

        bundled_ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        if bundled_ffmpeg and Path(bundled_ffmpeg).is_file():
            return bundled_ffmpeg
    except Exception:
        pass

    raise RuntimeError(
        "FFmpeg не найден. Запусти run_compressor.bat: он установит "
        "необходимый пакет imageio-ffmpeg автоматически."
    )


def find_audio_files(root: Path) -> List[Path]:
    files: List[Path] = []
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        # Ignore hidden folders, temporary folders and previous backup folders.
        relative = path.relative_to(root)
        if any(part.startswith(".") or part.startswith("_") for part in relative.parts):
            continue
        if path.suffix.lower() in SUPPORTED_EXTENSIONS:
            files.append(path)
    return sorted(files, key=lambda item: str(item.relative_to(root)).casefold())


def validate_output_names(root: Path, files: Sequence[Path]) -> None:
    input_keys = {path_key(path) for path in files}
    target_map: Dict[str, Path] = {}
    collisions: List[Tuple[Path, Path]] = []

    for source in files:
        target = source.with_suffix(".mp3")
        key = str(target.resolve()).casefold()
        if key in target_map:
            collisions.append((target_map[key], source))
        else:
            target_map[key] = source

        if target.exists() and path_key(target) not in input_keys:
            collisions.append((target, source))

    if collisions:
        details = "\n".join(
            f"  • {first.relative_to(root)}  /  {second.relative_to(root)}"
            for first, second in collisions[:10]
        )
        raise RuntimeError(
            "Найдены совпадающие имена файлов для MP3. Ничего не изменено.\n"
            f"{details}\n"
            "Переименуй один из файлов и запусти программу снова."
        )


def run_ffmpeg(ffmpeg: str, source: Path, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    common_args = [
        ffmpeg,
        "-hide_banner",
        "-loglevel", "error",
        "-y",
        "-i", str(source),
        "-map", "0:a:0",
        "-vn", "-sn", "-dn",
        "-map_metadata", "0",
        "-b:a", BITRATE,
        "-id3v2_version", "3",
        "-write_id3v1", "1",
    ]

    # Prefer the LAME encoder. Some compact FFmpeg builds contain only the
    # built-in MP3 encoder, so retry with it when libmp3lame is unavailable.
    for encoder in ("libmp3lame", "mp3"):
        command = common_args + ["-c:a", encoder, str(destination)]
        result = subprocess.run(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if result.returncode == 0 and destination.exists() and destination.stat().st_size > 0:
            return

        if encoder == "libmp3lame":
            error_text = (result.stderr or "").lower()
            if "unknown encoder" in error_text or "encoder not found" in error_text:
                continue

        try:
            destination.unlink(missing_ok=True)
        except OSError:
            pass
        message = (result.stderr or "FFmpeg не смог обработать файл.").strip()
        raise RuntimeError(message[-1600:])


def make_backup_folder(root: Path) -> Path:
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    base = root.parent / f"{root.name}_originals_backup_{stamp}"
    candidate = base
    number = 2
    while candidate.exists():
        candidate = Path(f"{base}_{number}")
        number += 1
    return candidate


def convert_folder(root: Path, ffmpeg: str) -> Tuple[int, int, int, Path]:
    """Convert a folder transactionally; originals are backed up first."""
    files = find_audio_files(root)
    if not files:
        raise RuntimeError("В выбранной папке не найдено поддерживаемых аудиофайлов.")

    validate_output_names(root, files)
    total_before = sum(path.stat().st_size for path in files)
    temp_dir = Path(tempfile.mkdtemp(prefix=".matilda_mp3_128_", dir=str(root.parent)))
    backup_dir = make_backup_folder(root)
    staged: List[Tuple[Path, Path, Path]] = []
    backup_created = False

    try:
        print_line()
        print("ШАГ 1/3. Конвертация во временную папку")
        print_line()
        for index, source in enumerate(files, start=1):
            relative = source.relative_to(root)
            staged_output = (temp_dir / relative).with_suffix(".mp3")
            print(f"[{index}/{len(files)}] {relative}")
            try:
                run_ffmpeg(ffmpeg, source, staged_output)
            except Exception as exc:
                raise RuntimeError(f"Ошибка при конвертации «{relative}»:\n{exc}") from exc
            destination = source.with_suffix(".mp3")
            staged.append((source, staged_output, destination))

        print_line()
        print("ШАГ 2/3. Резервное копирование оригиналов")
        print_line()
        for source in files:
            relative = source.relative_to(root)
            backup_path = backup_dir / relative
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, backup_path)
        backup_created = True

        print_line()
        print("ШАГ 3/3. Замена файлов на MP3 128 kbps")
        print_line()
        committed_destinations: List[Path] = []
        input_keys = {path_key(path) for path in files}
        try:
            for source, staged_output, destination in staged:
                destination.parent.mkdir(parents=True, exist_ok=True)
                os.replace(str(staged_output), str(destination))
                committed_destinations.append(destination)
                if not same_path(source, destination) and source.exists():
                    source.unlink()
        except Exception:
            # Roll back: remove outputs that did not exist as source files,
            # then restore every original file from the backup copy.
            for destination in committed_destinations:
                if path_key(destination) not in input_keys:
                    try:
                        destination.unlink(missing_ok=True)
                    except OSError:
                        pass
            for source in files:
                backup_path = backup_dir / source.relative_to(root)
                if backup_path.exists():
                    source.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(backup_path, source)
            raise

        total_after = sum(destination.stat().st_size for _, _, destination in staged)
        return len(files), total_before, total_after, backup_dir

    except Exception:
        if backup_created:
            # Keep the backup when a commit problem occurs; it is useful for recovery.
            print(f"Резервная копия сохранена: {backup_dir}")
        raise
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


def choose_folder() -> Path:
    script_dir = Path(__file__).resolve().parent
    if script_dir.name.lower() == "audio":
        default_folder = script_dir
    elif (script_dir / "audio").is_dir():
        default_folder = script_dir / "audio"
    else:
        default_folder = None

    print_line()
    print("MATILDATRACKS AUDIO CONVERTER")
    print("Преобразование аудио в MP3 128 kbps")
    print_line()

    if default_folder is not None:
        entered = input(
            f"Найдена папка с музыкой: {default_folder}\n"
            "Нажми Enter, чтобы использовать её, или введи другой путь:\n> "
        ).strip().strip('"')
        return Path(entered).expanduser() if entered else default_folder

    entered = input("Введи полный путь к папке с треками:\n> ").strip().strip('"')
    if not entered:
        raise RuntimeError("Папка не выбрана.")
    return Path(entered).expanduser()


def main() -> int:
    try:
        root = choose_folder().resolve()
        if not root.is_dir():
            raise RuntimeError(f"Папка не найдена: {root}")

        ffmpeg = detect_ffmpeg()
        files = find_audio_files(root)
        if not files:
            raise RuntimeError("В выбранной папке не найдено аудиофайлов.")
        validate_output_names(root, files)

        total_size = sum(path.stat().st_size for path in files)
        print_line()
        print(f"Папка: {root}")
        print(f"Найдено аудиофайлов: {len(files)}")
        print(f"Исходный размер: {human_size(total_size)}")
        print("Новый формат: MP3, 128 kbps")
        print("Имена файлов сохраняются; расширения станут .mp3.")
        print("Оригиналы будут убраны из audio/ и сохранены в резервной папке.")
        print_line()
        answer = input("Для начала напиши ДА. Для отмены нажми Enter:\n> ").strip().casefold()
        if answer not in {"да", "д", "yes", "y"}:
            print("Отменено. Файлы не изменены.")
            return 0

        count, before, after, backup = convert_folder(root, ffmpeg)
        saved = before - after
        print_line()
        print("ГОТОВО!")
        print(f"Обработано файлов: {count}")
        print(f"До:    {human_size(before)}")
        print(f"После: {human_size(after)}")
        if saved >= 0:
            print(f"Разница: −{human_size(saved)}")
        else:
            print(f"Размер увеличился на {human_size(abs(saved))}.")
        print(f"Оригиналы сохранены здесь: {backup}")
        print_line()
        print("Проверь, что новые MP3 открываются и сайт их воспроизводит.")
        delete_answer = input(
            "После проверки можно удалить резервную копию навсегда.\n"
            "Если действительно хочешь удалить её, напиши УДАЛИТЬ.\n> "
        ).strip().casefold()
        if delete_answer == "удалить":
            shutil.rmtree(backup)
            print("Резервная копия удалена.")
        else:
            print("Резервная копия оставлена без изменений.")
        return 0

    except KeyboardInterrupt:
        print("\nОперация прервана пользователем.")
        return 130
    except Exception as exc:
        print_line()
        print("ОШИБКА. Исходные файлы не должны быть потеряны.")
        print(str(exc))
        print_line()
        return 1


if __name__ == "__main__":
    sys.exit(main())
