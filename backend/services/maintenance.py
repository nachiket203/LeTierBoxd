from __future__ import annotations

import logging
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Dict

from sqlalchemy import text
from sqlalchemy.orm import Session

from database import SessionLocal
from models import ScrapeCache, UserWatchedMovie

logger = logging.getLogger("letierboxd")

LEGACY_PATTERN = re.compile(r"^letterboxd-(.+?)-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-utc$")
YEAR_PATTERN = re.compile(r"\b(19|20)\d{2}\b")
MAINTENANCE_KEY = "normalize_export_cache_and_prune_mismatched_years_v2"


def normalize_source_name(value: str) -> str:
    cleaned = Path(value.strip()).name.lower()
    if cleaned.endswith(".zip"):
        cleaned = cleaned[:-4]

    match = LEGACY_PATTERN.match(cleaned)
    if match:
        return match.group(1)

    if cleaned.startswith("letterboxd-"):
        cleaned = cleaned.removeprefix("letterboxd-")
        timestamp_match = re.match(r"^(.+?)-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-utc$", cleaned)
        if timestamp_match:
            return timestamp_match.group(1)

        return cleaned

    return cleaned


def _extract_year(value: Optional[str]) -> Optional[int]:
    if not value:
        return None

    match = YEAR_PATTERN.search(str(value))
    if not match:
        return None

    try:
        return int(match.group(0))
    except ValueError:
        return None


def _update_movie_count(db: Session, scrape: ScrapeCache) -> None:
    scrape.movie_count = (
        db.query(UserWatchedMovie)
        .filter(UserWatchedMovie.scrape_cache_id == scrape.id)
        .count()
    )


def normalize_and_repair_export_cache(db: Session) -> Dict[str, int]:
    changed = 0
    merged = 0
    pruned = 0
    deduped_rewatches = 0

    rows = db.query(ScrapeCache).all()

    grouped: dict[tuple[str, int], list[ScrapeCache]] = defaultdict(list)
    for row in rows:
        normalized = normalize_source_name(row.letterboxd_user)
        grouped[(normalized, row.year)].append(row)

    for (normalized, _year), group_rows in grouped.items():
        winner = max(group_rows, key=lambda r: (r.scraped_at or datetime.min, r.id))
        if winner.letterboxd_user != normalized:
            winner.letterboxd_user = normalized
            changed += 1

        for row in group_rows:
            if row.id == winner.id:
                continue

            if row.letterboxd_user != normalized:
                row.letterboxd_user = normalized
                changed += 1

            watched_rows = (
                db.query(UserWatchedMovie)
                .filter(UserWatchedMovie.scrape_cache_id == row.id)
                .all()
            )
            for watched in watched_rows:
                duplicate = (
                    db.query(UserWatchedMovie)
                    .filter(UserWatchedMovie.scrape_cache_id == winner.id)
                    .filter(UserWatchedMovie.movie_id == watched.movie_id)
                    .filter(UserWatchedMovie.watched_date == watched.watched_date)
                    .filter(UserWatchedMovie.user_rating == watched.user_rating)
                    .first()
                )
                if duplicate:
                    db.delete(watched)
                else:
                    watched.scrape_cache_id = winner.id

            if (winner.scraped_at or datetime.min) < (row.scraped_at or datetime.min):
                winner.scraped_at = row.scraped_at

            db.delete(row)
            merged += 1

        _update_movie_count(db, winner)

    for scrape in db.query(ScrapeCache).all():
        watched_rows = (
            db.query(UserWatchedMovie)
            .filter(UserWatchedMovie.scrape_cache_id == scrape.id)
            .all()
        )

        for watched in watched_rows:
            watched_year = _extract_year(watched.watched_date)
            if watched_year is not None and watched_year != scrape.year:
                db.delete(watched)
                pruned += 1

        remaining_rows = (
            db.query(UserWatchedMovie)
            .filter(UserWatchedMovie.scrape_cache_id == scrape.id)
            .all()
        )
        by_movie: dict[int, list[UserWatchedMovie]] = defaultdict(list)
        for watched in remaining_rows:
            by_movie[watched.movie_id].append(watched)

        for group in by_movie.values():
            if len(group) <= 1:
                continue

            # Keep the latest watched entry and remove older rewatch duplicates.
            keeper = max(group, key=lambda row: ((row.watched_date or ""), row.id))
            for watched in group:
                if watched.id == keeper.id:
                    continue
                db.delete(watched)
                deduped_rewatches += 1

        _update_movie_count(db, scrape)

    return {
        "normalized": changed,
        "merged": merged,
        "pruned": pruned,
        "deduped_rewatches": deduped_rewatches,
    }


def run_startup_maintenance_once() -> None:
    db = SessionLocal()
    try:
        db.execute(
            text(
                "CREATE TABLE IF NOT EXISTS app_maintenance ("
                "name TEXT PRIMARY KEY, "
                "ran_at TEXT NOT NULL"
                ")"
            )
        )

        already_ran = db.execute(
            text("SELECT 1 FROM app_maintenance WHERE name = :name"),
            {"name": MAINTENANCE_KEY},
        ).first()

        if already_ran:
            db.rollback()
            logger.info("Startup DB maintenance already completed: %s", MAINTENANCE_KEY)
            return

        stats = normalize_and_repair_export_cache(db)
        db.execute(
            text("INSERT INTO app_maintenance (name, ran_at) VALUES (:name, :ran_at)"),
            {"name": MAINTENANCE_KEY, "ran_at": datetime.now(timezone.utc).isoformat()},
        )
        db.commit()
        logger.info(
            "Startup DB maintenance complete: normalized=%s merged=%s pruned=%s deduped_rewatches=%s",
            stats["normalized"],
            stats["merged"],
            stats["pruned"],
            stats["deduped_rewatches"],
        )
    except Exception:
        db.rollback()
        logger.exception("Startup DB maintenance failed")
    finally:
        db.close()
