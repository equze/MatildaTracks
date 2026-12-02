#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Обновляет ТОЛЬКО прослушивания (plays) в data/tracks.txt через SoundCloud.

Что делает:
  1. Читает data/tracks.txt.
  2. Для каждого трека берёт SoundCloud URL (из кеша или ищет заново).
  3. Запрашивает метаданные и достаёт view_count.
  4. Обновляет поле plays в tracks.txt (с резервной копией .bak).

Кеш URL хранится в soundcloud_urls.json — чтобы не искать заново каждый раз.
Если кеш устарел/ссылка мертва — автоматически переискивает и обновляет кеш.

Использование:
  python update_plays.py                  # обновить все треки
  python update_plays.py --only-missing   # только где plays пусто
  python update_plays.py --dry-run        # показать, но не записывать
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from dataclasses import dataclass
from pathlib import Path

try:
    from soundcloud_downloader import (
        extract_view_count,
        fetch_soundcloud_info,
        resolve_soundcloud_url,
    )
except ImportError as exc:
    print(f"Ошибка импорта soundcloud_downloader: {exc}")
    print("Установите yt-dlp командой: pip install yt-dlp")
    sys.exit(1)


ROOT = Path(__file__).resolve().parent
CONFIG_FILE = ROOT / "genius_config.json"
TRACKS_FILE = ROOT / "data" / "tracks.txt"
CACHE_FILE = ROOT / "soundcloud_urls.json"


@dataclass
class TrackRow:
    line_index: int
    track_id: str
    title: str
    pfp: str
    text_ref: str
    plays: str


# ─────────────────────────── config ─────────────────────────────

def load_settings() -> dict[str, float | int]:
    """Читает SoundCloud-настройки из genius_config.json (если он есть).

    Токен Genius здесь не нужен, поэтому его отсутствие — не ошибка.
    """
    settings: dict[str, float | int] = {
        "request_delay_seconds": 0.7,
        "soundcloud_match_threshold": 0.0,
        "soundcloud_search_limit": 5,
    }
    if not CONFIG_FILE.exists():
        return settings

    try:
        config = json.loads(CONFIG_FILE.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        print(f"[config] ошибка чтения {CONFIG_FILE.name}: {exc} — дефолты")
        return settings

    if "request_delay_seconds" in config:
        settings["request_delay_seconds"] = max(
            0.0, float(config["request_delay_seconds"])
        )
    if "soundcloud_match_threshold" in config:
        settings["soundcloud_match_threshold"] = float(
            config["soundcloud_match_threshold"]
        )
    if "soundcloud_search_limit" in config:
        settings["soundcloud_search_limit"] = int(
            config["soundcloud_search_limit"]
        )
    return settings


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
            continue
        if len(columns) < 5:
            columns += [""] * (5 - len(columns))
        track_id, title, pfp, text_ref, plays = columns[:5]
        if not track_id or not title:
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


# ─────────────────────────── io ────────────────────────────────

def atomic_write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8", newline="\n") as file:
        file.write(content)
    temp.replace(path)


def load_url_cache() -> dict[str, str]:
    if not CACHE_FILE.exists():
        return {}
    try:
        data = json.loads(CACHE_FILE.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        print(f"[cache] не смог прочитать {CACHE_FILE.name}: {exc}")
        return {}
    return {str(k): str(v) for k, v in data.items() if k and v}


def save_url_cache(cache: dict[str, str]) -> None:
    atomic_write(CACHE_FILE, json.dumps(cache, ensure_ascii=False, indent=2) + "\n")


# ─────────────────────────── main flow ─────────────────────────

def update_plays(*, dry_run: bool = False, only_missing: bool = False) -> int:
    if not TRACKS_FILE.exists():
        raise FileNotFoundError(f"Не найден {TRACKS_FILE.relative_to(ROOT)}")

    settings = load_settings()
    delay = float(settings["request_delay_seconds"])
    threshold = float(settings["soundcloud_match_threshold"])
    search_limit = int(settings["soundcloud_search_limit"])

    original_lines = TRACKS_FILE.read_text(encoding="utf-8-sig").splitlines()
    rows = parse_track_rows(original_lines)
    if not rows:
        print("В tracks.txt нет корректных строк треков.")
        return 0

    print(f"Треков в каталоге: {len(rows)}")
    print(f"Порог совпадения: {threshold} (0 = без порога, всегда лучший)")
    print(f"Лимит поиска: {search_limit}")
    print(f"Задержка между запросами: {delay} c")
    print(f"Кеш URL: {CACHE_FILE.name} "
          f"({'есть' if CACHE_FILE.exists() else 'пусто'})")
    if only_missing:
        print("Режим: только пустые прослушивания")
    if dry_run:
        print("Режим: dry-run (tracks.txt не пишем)")
    print()

    url_cache = load_url_cache()
    initial_cache_size = len(url_cache)

    changed_lines: dict[int, str] = {}
    updated = skipped = failed = 0

    for index, row in enumerate(rows, start=1):
        if only_missing and not _plays_is_empty(row.plays):
            skipped += 1
            continue

        print(f"[{index}/{len(rows)}] {row.title}")
        artist, title = split_artist_title(row.title)

        url = url_cache.get(row.track_id)
        info = None

        if url:
            print(f"  [cache] {url}")
            info = fetch_soundcloud_info(url, log=print)
            if info is None:
                print("  [cache] ссылка мертва — переискиваем")
                url = None

        if not url:
            url, _entry = resolve_soundcloud_url(
                title,
                artist,
                limit=search_limit,
                threshold=threshold,
                log=print,
            )
            if url:
                url_cache[row.track_id] = url
                info = fetch_soundcloud_info(url, log=print)

        if not info:
            failed += 1
            print("  [plays] не удалось получить метаданные — пропуск")
            if delay and index < len(rows):
                time.sleep(delay)
            continue

        vc = extract_view_count(info)
        if vc is None:
            failed += 1
            print("  [plays] view_count недоступен — пропуск")
        else:
            new_plays = str(vc)
            if new_plays != row.plays.strip():
                changed_lines[row.line_index] = _format_track_line(
                    row.track_id, row.title, row.pfp, row.text_ref, new_plays
                )
                updated += 1
                print(f"  [plays] {row.plays or '—'} → {new_plays}")
            else:
                print(f"  [plays] без изменений ({new_plays})")

        if delay and index < len(rows):
            time.sleep(delay)

    # ─────── save ───────
    cache_grew = len(url_cache) > initial_cache_size
    if not dry_run and (cache_grew or changed_lines):
        save_url_cache(url_cache)

    print("\n" + "=" * 58)
    print(f"Обновлено прослушиваний: {updated}")
    print(f"Пропущено (--only-missing): {skipped}")
    print(f"Ошибок: {failed}")

    if changed_lines and not dry_run:
        updated_lines = original_lines[:]
        for line_index, new_line in changed_lines.items():
            updated_lines[line_index] = new_line
        backup = TRACKS_FILE.with_suffix(TRACKS_FILE.suffix + ".bak")
        if not backup.exists():
            shutil.copy2(TRACKS_FILE, backup)
        atomic_write(TRACKS_FILE, "\n".join(updated_lines) + "\n")
        print("Обновлён data/tracks.txt (создана резервная копия .bak).")
    elif changed_lines and dry_run:
        print("Dry-run: изменения в tracks.txt не записаны.")
    else:
        print("Изменений в tracks.txt нет.")

    if cache_grew and not dry_run:
        print(f"Обновлён кеш URL: {CACHE_FILE.name} "
              f"(+{len(url_cache) - initial_cache_size}).")

    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Обновляет только поле plays в data/tracks.txt через SoundCloud.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Показать, что было бы обновлено, без записи в tracks.txt.",
    )
    parser.add_argument(
        "--only-missing",
        action="store_true",
        help="Обновлять только треки с пустым полем plays.",
    )
    args = parser.parse_args()

    print("=" * 64)
    print("MatildaTracks · SoundCloud plays updater")
    print("=" * 64)
    try:
        return update_plays(
            dry_run=args.dry_run,
            only_missing=args.only_missing,
        )
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"\nОШИБКА: {exc}")
        return 1
    except KeyboardInterrupt:
        print("\nОтменено.")
        return 130


if __name__ == "__main__":
    raise SystemExit(main())