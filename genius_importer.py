#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batch-create missing MatildaTracks text files using lyricsgenius.

Reads data/tracks.txt. For every row whose text column is empty or points to a
missing file, searches for the song on Genius, extracts the lyrics, creates a
text file, then writes that filename into the fourth column of tracks.txt.

This script uses the `lyricsgenius` library to fetch and clean lyrics.
"""

from __future__ import annotations

import difflib
import json
import re
import shutil
import sys
import time
import unicodedata
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any

try:
    from lyricsgenius import Genius
except ImportError:
    print("Ошибка: не установлена библиотека lyricsgenius.")
    print("Установите её командой: pip install lyricsgenius")
    sys.exit(1)

ROOT = Path(__file__).resolve().parent
CONFIG_FILE = ROOT / "genius_config.json"
TRACKS_FILE = ROOT / "data" / "tracks.txt"
TEXTS_DIR = ROOT / "texts"
USER_AGENT = "MatildaTracks-GeniusImporter/2.1"
PLACEHOLDER_TOKEN = "ВСТАВЬ_СЮДА_СВОЙ_GENIUS_ACCESS_TOKEN"


@dataclass
class TrackRow:
    line_index: int
    track_id: str
    title: str
    pfp: str
    text_ref: str
    plays: str


def load_config() -> dict[str, Any]:
    """Loads and validates the configuration file."""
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
            f"Поле access_token в {CONFIG_FILE.name} содержит кириллицу или другие не-ASCII символы. "
            "Вставь настоящий Genius Access Token без слов Bearer, кавычек и пояснений."
        )
    if any(char.isspace() for char in token):
        raise ValueError(
            f"В {CONFIG_FILE.name} токен содержит пробелы. Вставь только сам токен из Genius."
        )
    return {
        "access_token": token,
        "request_delay_seconds": max(0.0, float(config.get("request_delay_seconds", 0.7))),
    }


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", str(value)).casefold().replace("ё", "е")
    value = re.sub(r"\b(feat\.?|ft\.?|featuring)\b", " ", value)
    return " ".join(re.findall(r"[\w]+", value, flags=re.UNICODE))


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
        if len(columns) < 5:
            print(f"[ПРОПУСК] Строка {index + 1}: нужно 5 полей, разделённых |.")
            continue
        track_id, title, pfp, text_ref, plays = columns[:5]
        if not track_id or not title:
            print(f"[ПРОПУСК] Строка {index + 1}: пустой ID или название.")
            continue
        rows.append(TrackRow(index, track_id, title, pfp, text_ref, plays))
    return rows


def safe_text_path(text_ref: str, track_id: str) -> tuple[str, Path]:
    """Normalize a text reference and prevent writing outside texts/."""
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


def clean_lyrics(lyrics: str) -> str:
    """
    Очищает текст песни от технического мусора Genius.
    - СОХРАНЯЕТ заголовки секций ([Припев], [Куплет]).
    - СОХРАНЯЕТ повторяющиеся строки.
    - Удаляет блок 'You might also like' и рекомендации под ним.
    - Удаляет служебную строку в самом начале (Contributors).
    - Удаляет хвост '...NNNEmbed'.
    """
    if not lyrics:
        return ""

    # Убираем хвост вида "123Embed" в самом конце
    lyrics = re.sub(r"\d*Embed\s*$", "", lyrics)

    lines = lyrics.split("\n")
    cleaned = []
    skip_left = 0  # сколько строк пропустить (после "You might also like")

    for idx, raw in enumerate(lines):
        line = raw.strip()

        # 1. Первая строка — служебная ("N Contributors...Lyrics") — вырезаем
        if idx == 0 and ("Lyrics" in line and ("Contributors" in line or "Translations" in line)):
            continue
        if idx == 0 and re.search(r"\d+\s+Contributors?.*Lyrics", line):
            continue

        # 2. Пропускаем строки-рекомендации после "You might also like"
        if skip_left > 0:
            if not line:
                continue
            skip_left -= 1
            continue

        # 3. Встретили "You might also like" — ставим пропуск 6 строк
        if "You might also like" in line:
            skip_left = 6
            continue

        # 4. Пустая строка — оставляем для визуального разделения, 
        # но не допускаем множества пустых строк подряд
        if not line:
            if cleaned and cleaned[-1] != "":
                cleaned.append("")
            continue

        # 5. Всё остальное (включая [Припев], [Куплет] и повторы) сохраняем
        cleaned.append(line)

    # Удаляем пустую строку в конце, если она случайно осталась
    if cleaned and cleaned[-1] == "":
        cleaned.pop()

    return "\n".join(cleaned)


def atomic_write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8", newline="\n") as file:
        file.write(content)
    temp.replace(path)


def run_batch(config: dict[str, Any]) -> int:
    if not TRACKS_FILE.exists():
        raise FileNotFoundError(f"Не найден файл {TRACKS_FILE.relative_to(ROOT)}")

    original_lines = TRACKS_FILE.read_text(encoding="utf-8-sig").splitlines()
    rows = parse_track_rows(original_lines)
    if not rows:
        print("В tracks.txt нет корректных строк треков.")
        return 0

    TEXTS_DIR.mkdir(parents=True, exist_ok=True)
    changed_lines: dict[int, str] = {}
    created = existing = failed = 0
    delay = config["request_delay_seconds"]
    token = config["access_token"]

    # Initialize the Genius client
    genius = Genius(token)
    genius.verbose = False
    genius.remove_section_headers = False  # ВАЖНО: оставляем [Припев] и [Куплет]
    genius.skip_non_songs = True
    genius.timeout = 20
    genius.retries = 3

    # First collect only rows that actually need a text file.
    todo: list[tuple[TrackRow, str, Path, bool]] = []
    for row in rows:
        text_ref, path = safe_text_path(row.text_ref, row.track_id)
        file_exists = path.is_file()
        if file_exists and row.text_ref.strip():
            existing += 1
            continue
        todo.append((row, text_ref, path, file_exists))

    print(f"Треков в каталоге: {len(rows)}")
    print(f"Недостающих текстовых файлов: {len(todo)}\n")
    if not todo:
        print("Все текстовые файлы уже существуют. Нечего делать.")
        return 0

    for index, (row, text_ref, path, file_exists) in enumerate(todo, start=1):
        print(f"[{index}/{len(todo)}] {row.title}")
        lyrics = ""

        if file_exists:
            print(f"  Файл texts/{text_ref} уже существует; оставляю его без изменений.")
        else:
            artist, title = split_artist_title(row.title)
            try:
                # Search for the song and get the lyrics
                song = genius.search_song(title, artist if artist else None)
                if song and song.lyrics:
                    lyrics = clean_lyrics(song.lyrics)
                    if lyrics:
                        print(f"  Найдено на Genius: {song.artist} — {song.title}")
                        print(f"  Получено {len(lyrics.splitlines())} строк текста.")
                    else:
                        print("  Текст найден, но после очистки оказался пустым.")
                else:
                    print("  Текст песни не найден на Genius.")
            except Exception as e:
                failed += 1
                print(f"  Ошибка при запросе к Genius: {e}")
                if delay and index < len(todo):
                    time.sleep(delay)
                continue

            # Write the file
            if lyrics:
                content = lyrics + "\n"
            else:
                content = (
                    f"{row.title}\n"
                    f"ID трека: {row.track_id}\n\n"
                    "Текст песни не найден на Genius.\n"
                    "Проверьте название вручную на genius.com.\n"
                )
            
            atomic_write(path, content)
            created += 1
            print(f"  Создан texts/{text_ref}")

        new_columns = [row.track_id, row.title, row.pfp, text_ref, row.plays]
        changed_lines[row.line_index] = " | ".join(new_columns)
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
    print(f"Создано файлов: {created}")
    print(f"Уже существовало: {existing}")
    print(f"Строк обновлено в tracks.txt: {len(changed_lines)}")
    print(f"Ошибок Genius (будут повторены при следующем запуске): {failed}")
    if changed_lines:
        print("Создана резервная копия data/tracks.txt.bak (если её ещё не было).")
    print("Готово.")
    return 0


def main() -> int:
    print("=" * 64)
    print("MatildaTracks · Genius batch importer")
    print("Проверка всех строк data/tracks.txt и создание недостающих texts/*.txt")
    print("=" * 64)
    try:
        return run_batch(load_config())
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"\nОШИБКА: {exc}")
        return 1
    except KeyboardInterrupt:
        print("\nОтменено. Уже созданные файлы и изменения сохранены.")
        return 130


if __name__ == "__main__":
    raise SystemExit(main())