#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Поиск и скачивание треков с SoundCloud через yt-dlp."""

from __future__ import annotations

import difflib
import re
from pathlib import Path
from typing import Any

try:
    import yt_dlp
except ImportError as exc:
    raise ImportError(
        "Не установлен yt-dlp. Установите командой: pip install yt-dlp"
    ) from exc


AUDIO_DIR = Path("audio")
SEARCH_LIMIT = 5
# 0 (или любое отрицательное) = всегда брать лучшее совпадение, без порога.
MATCH_THRESHOLD = 0.0
PENALTY_WORDS = (
    "remix", "cover", "live", "slowed", "sped up", "spedup",
    "instrumental", "karaoke", "8d", "bass boosted",
)
AUDIO_EXTENSIONS = (".mp3", ".m4a", ".opus", ".ogg", ".wav", ".flac")


# ─────────────────────────── matching ───────────────────────────

def _norm(text: str) -> str:
    text = (text or "").lower()
    text = re.sub(r"[^\w\s]", " ", text, flags=re.UNICODE)
    return re.sub(r"\s+", " ", text).strip()


def _split_artists(artist: str) -> list[str]:
    return [a.strip() for a in (artist or "").split(",") if a.strip()]


def _match_score(
    wanted_title: str,
    wanted_artist: str,
    candidate: dict[str, Any],
) -> float:
    cand_title = candidate.get("title") or ""
    cand_uploader = candidate.get("uploader") or candidate.get("channel") or ""

    title_ratio = difflib.SequenceMatcher(
        None, _norm(wanted_title), _norm(cand_title)
    ).ratio()

    score = title_ratio
    artists = _split_artists(wanted_artist)
    if artists and cand_uploader:
        artist_ratio = max(
            difflib.SequenceMatcher(
                None, _norm(a), _norm(cand_uploader)
            ).ratio()
            for a in artists
        )
        score = title_ratio * 0.7 + artist_ratio * 0.3

    cand_lower = _norm(cand_title)
    wanted_lower = _norm(wanted_title)
    for word in PENALTY_WORDS:
        if word in cand_lower and word not in wanted_lower:
            score *= 0.7
            break

    return score


# ─────────────────────────── search ─────────────────────────────

def resolve_soundcloud_url(
    title: str,
    artist: str = "",
    *,
    limit: int = SEARCH_LIMIT,
    threshold: float = MATCH_THRESHOLD,
    log=print,
) -> tuple[str | None, dict[str, Any] | None]:
    """Ищет трек на SoundCloud и возвращает (webpage_url, entry_dict).

    Если ``threshold <= 0`` — порог отключён и всегда берётся лучший
    по скору кандидат (даже с очень низким совпадением).
    """
    query = f"{artist} {title}".strip() if artist else title
    search_url = f"scsearch{int(limit)}:{query}"

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "skip_download": True,
        "noplaylist": True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(search_url, download=False)
    except Exception as exc:
        log(f"  [SC] ошибка поиска: {exc}")
        return None, None

    entries = info.get("entries") or []
    if not entries:
        log("  [SC] поиск не дал результатов.")
        return None, None

    scored = [(e, _match_score(title, artist, e)) for e in entries]
    scored.sort(key=lambda item: item[1], reverse=True)
    best, score = scored[0]

    if threshold > 0 and score < threshold:
        log(
            f"  [SC] лучшее совпадение ниже порога "
            f"({score:.2f} < {threshold}): "
            f"{best.get('title')} — {best.get('uploader', '?')}"
        )
        return None, None

    url = best.get("webpage_url") or best.get("url")
    if not url:
        log("  [SC] у кандидата нет URL.")
        return None, None

    log(
        f"  [SC] выбран: {best.get('title')} — "
        f"{best.get('uploader', '?')} ({score:.2f})"
    )
    return url, best


# ─────────────────────── metadata / download ────────────────────

def fetch_soundcloud_info(url: str, *, log=print) -> dict[str, Any] | None:
    """Лёгкий фетч метаданных без скачивания (нужен для view_count)."""
    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True,
    }
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            return ydl.extract_info(url, download=False)
    except Exception as exc:
        log(f"  [SC] ошибка получения метаданных: {exc}")
        return None


def download_audio(
    track_id: str,
    url: str,
    *,
    audio_dir: Path = AUDIO_DIR,
    codec: str = "mp3",
    quality: str = "192",
    log=print,
) -> tuple[Path | None, dict[str, Any] | None]:
    """Скачивает аудио и возвращает (путь_к_файлу, info_dict)."""
    audio_dir.mkdir(parents=True, exist_ok=True)
    outtmpl = str(audio_dir / f"{track_id}.%(ext)s")

    ydl_opts = {
        "format": "bestaudio/best",
        "outtmpl": outtmpl,
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": codec,
                "preferredquality": quality,
            }
        ],
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
    except Exception as exc:
        log(f"  [SC] ошибка скачивания: {exc}")
        return None, None

    target = audio_dir / f"{track_id}.{codec}"
    if target.is_file():
        log(f"  [SC] сохранено: {target}")
        return target, info

    for candidate in audio_dir.glob(f"{track_id}.*"):
        if candidate.suffix.lower() in AUDIO_EXTENSIONS:
            log(f"  [SC] сохранено: {candidate}")
            return candidate, info

    log("  [SC] файл не найден после скачивания.")
    return None, info


# ─────────────────────────── helpers ────────────────────────────

def audio_exists(track_id: str, audio_dir: Path = AUDIO_DIR) -> Path | None:
    for ext in AUDIO_EXTENSIONS:
        path = audio_dir / f"{track_id}{ext}"
        if path.is_file():
            return path
    return None


def miss_marker(track_id: str, audio_dir: Path = AUDIO_DIR) -> Path:
    return audio_dir / f"{track_id}.miss"


def extract_view_count(info: dict[str, Any] | None) -> int | None:
    if not info:
        return None
    vc = info.get("view_count")
    if vc is None:
        return None
    try:
        return int(vc)
    except (TypeError, ValueError):
        return None