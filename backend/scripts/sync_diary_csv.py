from __future__ import annotations

import argparse
import asyncio
import csv
import io
from pathlib import Path
import re
import sys
from typing import Optional, List

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal
from services.cache import get_or_create_movie, save_scrape, save_watched_movie
from services.letterboxd import parse_uploaded_letterboxd_export
from services.tmdb import search_movie

FILENAME_USER_PATTERN = re.compile(r"^letterboxd-(.+?)-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-utc$")


def infer_username(path: Path, explicit_username: Optional[str]) -> str:
    if explicit_username and explicit_username.strip():
        return explicit_username.strip().lower()

    stem = path.stem.lower()
    match = FILENAME_USER_PATTERN.match(stem)
    if match:
        return match.group(1)

    if stem.startswith("letterboxd-"):
        return stem.removeprefix("letterboxd-")

    return stem


def collect_years_from_csv(file_bytes: bytes, filename: str) -> List[int]:
    lower_name = filename.lower()
    if not lower_name.endswith(".csv"):
        # For non-CSV formats, fallback to a bounded sweep using existing parser behavior.
        years: List[int] = []
        for year in range(1970, 2101):
            films = parse_uploaded_letterboxd_export(file_bytes, filename=filename, year=year)
            if films:
                years.append(year)
        return years

    text = file_bytes.decode("utf-8-sig", errors="ignore")
    reader = csv.DictReader(io.StringIO(text))
    years: set[int] = set()

    for row in reader:
        watched_date = (
            row.get("Watched Date")
            or row.get("watched date")
            or row.get("watched_date")
            or row.get("Date")
            or row.get("date")
            or ""
        ).strip()
        if len(watched_date) >= 4 and watched_date[:4].isdigit():
            years.add(int(watched_date[:4]))

    return sorted(years)


async def sync_year(username: str, year: int, file_bytes: bytes, filename: str) -> tuple[int, int, int]:
    films = parse_uploaded_letterboxd_export(file_bytes, filename=filename, year=year)
    if not films:
        return year, 0, 0

    db = SessionLocal()
    try:
        scrape = save_scrape(db, username, year, films)
        resolved = 0

        for film in films:
            tmdb = await search_movie(film["title"], film.get("film_year"))
            if not tmdb:
                continue

            movie = get_or_create_movie(db, tmdb)
            save_watched_movie(db, scrape, movie, film)
            resolved += 1

        db.commit()
        return year, len(films), resolved
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


async def main() -> int:
    parser = argparse.ArgumentParser(description="Sync Letierboxd cache rows from a diary CSV/ZIP/XLSX export")
    parser.add_argument("file", help="Path to diary export file")
    parser.add_argument("--username", help="Override source username")
    parser.add_argument("--years", nargs="*", type=int, help="Explicit years to sync")
    args = parser.parse_args()

    file_path = Path(args.file).resolve()
    if not file_path.exists():
        print(f"File not found: {file_path}")
        return 1

    file_bytes = file_path.read_bytes()
    username = infer_username(file_path, args.username)

    if args.years:
        years = sorted(set(args.years))
    else:
        years = collect_years_from_csv(file_bytes, file_path.name)

    if not years:
        print("No years found in file; nothing to sync.")
        return 0

    print(f"Syncing user '{username}' for years: {years}")

    for year in years:
        yr, parsed_count, resolved_count = await sync_year(username, year, file_bytes, file_path.name)
        print(f"Year {yr}: parsed={parsed_count}, resolved_tmdb={resolved_count}")

    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
