#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batch-create missing MatildaTracks texts, covers and audio."""

from __future__ import annotations

import json
import re
import shutil
import sys
import time
import urllib.request
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any

try:
    from lyricsgenius import Genius
except ImportError:
    print("Ошибка: не установлена библиотека lyricsgenius.")
    print("Установите её командой: pip install lyricsgenius")
    sys.exit(1)

try:
    from soundcloud_downloader import (
        audio_exists,
        download_audio,
        extract_view_count,
        fetch_soundcloud_info,
        miss_marker,
        resolve_soundcloud_url,
    )
except ImportError as exc:
    print(f"Ошибка импорта soundcloud_downloader: {exc}")
    print("Установите yt-dlp командой: pip install yt-dlp")
    sys.exit(1)


ROOT = Path(__file__).resolve().parent
CONFIG_FILE = ROOT / "genius_config.json"
TRACKS_FILE = ROOT / "data" / "tracks.txt"
TEXTS_DIR = ROOT / "texts"
PFPS_DIR = ROOT / "pfps"
AUDIO_DIR = ROOT / "audio"
USER_AGENT = "MatildaTracks-GeniusImporter/2.2"
PLACEHOLDER_TOKEN = "ВСТАВЬ_СЮДА_СВОЙ_GENIUS_ACCESS_TOKEN"

downloaded_covers: dict[str, str] = {}


@dataclass
class TrackRow:
    line_index: int
    track_id: str
    title: str
    pfp: str
    text_ref: str
    plays: str


# ─────────────────────────── config ─────────────────────────────

def load_config() -> dict[str, Any]:
    if not CONFIG_FILE.exists():
        raise FileNotFoundError(
            f"Не найден {CONFIG_FILE.name}. Он должен лежать рядом с genius_importer.py."
        )
    try:
        config = json.loads(CONFIG_FILE.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Ошибка в {CONFIG_FILE.name}: {exc}") from exc

    token = str(config.get("access_token", "")).strip()
    if token.lower().startswith("bearer "):
        token = token[7:].strip()
    if not token or token == PLACEHOLDER_TOKEN:
        raise ValueError(
            f"Открой {CONFIG_FILE.name} и вставь токен в поле access_token."
        )
    if not token.isascii():
        raise ValueError(
            f"Поле access_token в {CONFIG_FILE.name} содержит не-ASCII символы."
        )
    if any(char.isspace() for char in token):
        raise ValueError(
            f"В {CONFIG_FILE.name} токен содержит пробелы."
        )

    return {
        "access_token": token,
        "request_delay_seconds": max(
            0.0, float(config.get("request_delay_seconds", 0.7))
        ),
        # 0 (или отрицательное) = порог отключён, всегда берётся лучшее совпадение.
        "soundcloud_match_threshold": float(
            config.get("soundcloud_match_threshold", 0.0)
        ),
        "soundcloud_search_limit": int(
            config.get("soundcloud_search_limit", 5)
        ),
        "audio_codec": str(config.get("audio_codec", "mp3")).strip().lower() or "mp3",
        "audio_quality": str(config.get("audio_quality", "192")).strip() or "192",
    }


# ─────────────────────────── parsing ────────────────────────────

def split_artist_title(full_title: str) -> tuple[str, str]:
    if " - " in full_title:
        artist, title = full_title.split(" - ", 1)
        return artist.strip(), title.strip()
    return "", full_title.strip()


def parse_track_rows(lines: list[str]) -> list[TrackRow]:
    rows: list[TrackRow] = []
    for index, raw_line in enumerate(lines):
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        columns = [part.strip() for part in raw_line.split("|")]
        if len(columns) < 2:
            print(
                f"[ПРОПУСК] Строка {index + 1}: "
                f"нужно минимум 2 поля (ID и название)."
            )
            continue
        if len(columns) < 5:
            columns += [""] * (5 - len(columns))
        track_id, title, pfp, text_ref, plays = columns[:5]
        if not track_id or not title:
            print(f"[ПРОПУСК] Строка {index + 1}: пустой ID или название.")
            continue
        rows.append(TrackRow(index, track_id, title, pfp, text_ref, plays))
    return rows


def _format_track_line(
    track_id: str,
    title: str,
    pfp: str,
    text_ref: str,
    plays: str,
) -> str:
    columns = [track_id, title, pfp, text_ref, plays]
    while len(columns) > 1 and not columns[-1]:
        columns.pop()
    result = columns[0]
    for col in columns[1:]:
        result += f" | {col}" if col else " |"
    return result


def _plays_is_empty(plays: str) -> bool:
    return not plays or not plays.strip()


def safe_text_path(text_ref: str, track_id: str) -> tuple[str, Path]:
    ref = (text_ref or f"{track_id}.txt").strip().replace("\\", "/")
    ref = re.sub(r"^(?:\./)+", "", ref).lstrip("/")
    if ref.lower().startswith("texts/"):
        ref = ref[6:]
    path_part = PurePosixPath(ref)
    if not ref or path_part.is_absolute() or ".." in path_part.parts:
        ref = f"{track_id}.txt"
        path_part = PurePosixPath(ref)
    if not path_part.suffix:
        ref += ".txt"
        path_part = PurePosixPath(ref)
    target = (TEXTS_DIR / Path(*path_part.parts)).resolve()
    root = TEXTS_DIR.resolve()
    if target != root and root not in target.parents:
        ref = f"{track_id}.txt"
        target = (TEXTS_DIR / ref).resolve()
    return ref, target


# ─────────────────────────── lyrics ─────────────────────────────

def clean_lyrics(lyrics: str) -> str:
    if not lyrics:
        return ""

    lyrics = re.sub(r"\d*Embed\s*$", "", lyrics)
    lines = lyrics.split("\n")
    cleaned = []
    skip_left = 0

    for idx, raw in enumerate(lines):
        line = raw.strip()

        if idx == 0 and (
            "Lyrics" in line
            and ("Contributors" in line or "Translations" in line)
        ):
            continue
        if idx == 0 and re.search(r"\d+\s+Contributors?.*Lyrics", line):
            continue

        if skip_left > 0:
            if not line:
                continue
            skip_left -= 1
            continue

        if "You might also like" in line:
            skip_left = 6
            continue

        if not line:
            if cleaned and cleaned[-1] != "":
                cleaned.append("")
            continue

        cleaned.append(line)

    if cleaned and cleaned[-1] == "":
        cleaned.pop()

    return "\n".join(cleaned)


# ─────────────────────────── covers ─────────────────────────────

def download_cover(url: str, track_id: str) -> str:
    if not url:
        return ""
    if url in downloaded_covers:
        return downloaded_covers[url]

    try:
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=15) as response:
            content_type = response.headers.get("Content-Type", "")
            ext = ".jpg"
            if "png" in content_type:
                ext = ".png"
            elif "webp" in content_type:
                ext = ".webp"
            data = response.read()

        filename = f"{track_id}{ext}"
        target_path = PFPS_DIR / filename
        target_path.parent.mkdir(parents=True, exist_ok=True)
        with open(target_path, "wb") as f:
            f.write(data)

        downloaded_covers[url] = filename
        return filename
    except Exception as exc:
        print(f"  Ошибка скачивания обложки: {exc}")
        return ""


# ─────────────────────────── io ────────────────────────────────

def atomic_write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8", newline="\n") as file:
        file.write(content)
    temp.replace(path)


# ─────────────────────────── main batch ────────────────────────

def run_batch(config: dict[str, Any]) -> int:
    if not TRACKS_FILE.exists():
        raise FileNotFoundError(f"Не найден файл {TRACKS_FILE.relative_to(ROOT)}")

    original_lines = TRACKS_FILE.read_text(encoding="utf-8-sig").splitlines()
    rows = parse_track_rows(original_lines)
    if not rows:
        print("В tracks.txt нет корректных строк треков.")
        return 0

    TEXTS_DIR.mkdir(parents=True, exist_ok=True)
    PFPS_DIR.mkdir(parents=True, exist_ok=True)
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    changed_lines: dict[int, str] = {}
    created_texts = created_covers = created_audio = 0
    existing = failed = failed_audio = 0

    delay = config["request_delay_seconds"]
    token = config["access_token"]
    threshold = config["soundcloud_match_threshold"]
    search_limit = config["soundcloud_search_limit"]
    codec = config["audio_codec"]
    quality = config["audio_quality"]

    genius = Genius(token)
    genius.verbose = False
    genius.remove_section_headers = False
    genius.skip_non_songs = True
    genius.timeout = 20
    genius.retries = 3

    todo: list[tuple[TrackRow, str, Path, bool, bool, bool]] = []
    for row in rows:
        text_ref, text_path = safe_text_path(row.text_ref, row.track_id)
        text_exists = text_path.is_file()

        pfp_exists = bool(row.pfp) and (PFPS_DIR / row.pfp).is_file()
        audio_ok = audio_exists(row.track_id, AUDIO_DIR) is not None

        plays_ok = not _plays_is_empty(row.plays)

        if text_exists and pfp_exists and audio_ok and plays_ok:
            existing += 1
            continue

        todo.append((row, text_ref, text_path, text_exists, pfp_exists, audio_ok))

    print(f"Треков в каталоге: {len(rows)}")
    print(f"Треков, требующих дозаполнения: {len(todo)}\n")

    if not todo:
        print("Все тексты, обложки, аудио и прослушивания уже на месте.")
        return 0

    soundcloud_cache: dict[str, str] = {}

    for index, (row, text_ref, text_path, text_exists, pfp_exists, audio_ok) in enumerate(
        todo, start=1
    ):
        print(f"[{index}/{len(todo)}] {row.title}")

        artist, title = split_artist_title(row.title)
        new_plays = row.plays
        new_pfp = row.pfp
        new_text_ref = text_ref
        song = None

        # ─────── AUDIO + PLAYS ───────
        needs_audio = not audio_ok
        needs_plays = _plays_is_empty(row.plays)
        marker = miss_marker(row.track_id, AUDIO_DIR)

        if (needs_audio or needs_plays) and marker.is_file() and needs_audio:
            print("  [SC] маркер .miss — пропуск. Удали файл, чтобы повторить.")
        elif needs_audio or needs_plays:
            url = soundcloud_cache.get(row.track_id)
            if not url:
                url, _entry = resolve_soundcloud_url(
                    title,
                    artist,
                    limit=search_limit,
                    threshold=threshold,
                    log=print,
                )
                if url:
                    soundcloud_cache[row.track_id] = url

            if url:
                if needs_audio:
                    saved, info = download_audio(
                        row.track_id,
                        url,
                        audio_dir=AUDIO_DIR,
                        codec=codec,
                        quality=quality,
                        log=print,
                    )
                    if saved:
                        created_audio += 1
                        vc = extract_view_count(info)
                        if vc is not None:
                            new_plays = str(vc)
                            print(f"  [SC] прослушивания: {new_plays}")
                    else:
                        failed_audio += 1
                        marker.write_text("", encoding="utf-8")
                        print("  [SC] скачивание не удалось — создан .miss")
                else:
                    info = fetch_soundcloud_info(url, log=print)
                    vc = extract_view_count(info)
                    if vc is not None:
                        new_plays = str(vc)
                        print(f"  [SC] прослушивания: {new_plays}")
            else:
                if needs_audio:
                    failed_audio += 1
                    marker.write_text("", encoding="utf-8")
                    print("  [SC] ссылка не найдена — создан .miss")

        # ─────── GENIUS (текст/обложка) ───────
        need_genius = not text_exists or not pfp_exists
        if need_genius:
            try:
                song = genius.search_song(title, artist if artist else None)
            except Exception as exc:
                print(f"  Ошибка при запросе к Genius: {exc}")
                failed += 1
                song = None

        if not pfp_exists and song:
            image_url = (
                getattr(song, "song_art_image_url", None)
                or getattr(song, "header_image_url", None)
            )
            if image_url:
                downloaded_name = download_cover(image_url, row.track_id)
                if downloaded_name:
                    new_pfp = downloaded_name
                    created_covers += 1
                    print(f"  Скачана обложка: {downloaded_name}")
            else:
                print("  Обложка на Genius не найдена.")

        if not text_exists:
            if song and song.lyrics:
                lyrics = clean_lyrics(song.lyrics)
                if lyrics:
                    atomic_write(text_path, lyrics + "\n")
                    created_texts += 1
                    print(
                        f"  Создан текст: texts/{text_ref} "
                        f"({len(lyrics.splitlines())} строк)"
                    )
                else:
                    print("  Текст найден, но пуст после очистки.")
            else:
                print("  Текст песни не найден на Genius.")
                content = (
                    f"{row.title}\nID трека: {row.track_id}\n\n"
                    f"Текст песни не найден на Genius.\n"
                )
                atomic_write(text_path, content)
                created_texts += 1

        new_line = _format_track_line(
            row.track_id, row.title, new_pfp, new_text_ref, new_plays
        )
        if new_line != original_lines[row.line_index].strip():
            changed_lines[row.line_index] = new_line

        if delay and index < len(todo):
            time.sleep(delay)

    if changed_lines:
        updated_lines = original_lines[:]
        for line_index, new_line in changed_lines.items():
            updated_lines[line_index] = new_line
        backup = TRACKS_FILE.with_suffix(TRACKS_FILE.suffix + ".bak")
        if not backup.exists():
            shutil.copy2(TRACKS_FILE, backup)
        atomic_write(TRACKS_FILE, "\n".join(updated_lines) + "\n")

    print("\n" + "=" * 58)
    print(f"Создано/обновлено текстов: {created_texts}")
    print(f"Скачано обложек: {created_covers}")
    print(f"Скачано аудио: {created_audio}")
    print(f"Всего треков было в порядке: {existing}")
    print(f"Ошибок Genius: {failed}")
    print(f"Ошибок аудио: {failed_audio}")
    if changed_lines:
        print("Обновлен data/tracks.txt (создана резервная копия .bak).")
    print("Готово.")
    return 0


def main() -> int:
    print("=" * 64)
    print("MatildaTracks · Genius + SoundCloud batch importer")
    print("=" * 64)
    try:
        return run_batch(load_config())
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"\nОШИБКА: {exc}")
        return 1
    except KeyboardInterrupt:
        print("\nОтменено.")
        return 130


if __name__ == "__main__":
    raise SystemExit(main())