from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal
from models import ScrapeCache, UserWatchedMovie
from sqlalchemy import func, cast, Integer


def main() -> int:
    db = SessionLocal()
    try:
        print("Per-scrape totals:")
        totals = (
            db.query(
                ScrapeCache.id,
                ScrapeCache.letterboxd_user,
                ScrapeCache.year,
                ScrapeCache.movie_count,
                func.count(UserWatchedMovie.id),
            )
            .outerjoin(UserWatchedMovie, UserWatchedMovie.scrape_cache_id == ScrapeCache.id)
            .group_by(ScrapeCache.id, ScrapeCache.letterboxd_user, ScrapeCache.year, ScrapeCache.movie_count)
            .order_by(ScrapeCache.year.desc(), ScrapeCache.id.asc())
            .all()
        )
        for row in totals:
            print(row)

        print("\nYear mismatches by scrape:")
        mismatch_rows = (
            db.query(ScrapeCache.id, ScrapeCache.year, func.count(UserWatchedMovie.id))
            .join(UserWatchedMovie, UserWatchedMovie.scrape_cache_id == ScrapeCache.id)
            .filter(func.length(UserWatchedMovie.watched_date) >= 4)
            .filter(cast(func.substr(UserWatchedMovie.watched_date, 1, 4), Integer) != ScrapeCache.year)
            .group_by(ScrapeCache.id, ScrapeCache.year)
            .order_by(ScrapeCache.year.desc(), ScrapeCache.id.asc())
            .all()
        )
        if mismatch_rows:
            for row in mismatch_rows:
                print(row)
        else:
            print("None")

        print("\nPotential duplicates (same scrape, movie_id, watched_date):")
        duplicate_groups = (
            db.query(
                UserWatchedMovie.scrape_cache_id,
                UserWatchedMovie.movie_id,
                UserWatchedMovie.watched_date,
                func.count(UserWatchedMovie.id).label("dupe_count"),
            )
            .group_by(UserWatchedMovie.scrape_cache_id, UserWatchedMovie.movie_id, UserWatchedMovie.watched_date)
            .having(func.count(UserWatchedMovie.id) > 1)
            .order_by(UserWatchedMovie.scrape_cache_id.asc())
            .all()
        )
        if duplicate_groups:
            for row in duplicate_groups[:25]:
                print(row)
            if len(duplicate_groups) > 25:
                print(f"... and {len(duplicate_groups) - 25} more duplicate groups")
        else:
            print("None")

        print("\nNull watched_date counts by scrape:")
        null_rows = (
            db.query(ScrapeCache.id, ScrapeCache.year, func.count(UserWatchedMovie.id))
            .join(UserWatchedMovie, UserWatchedMovie.scrape_cache_id == ScrapeCache.id)
            .filter((UserWatchedMovie.watched_date == None) | (func.trim(UserWatchedMovie.watched_date) == ""))
            .group_by(ScrapeCache.id, ScrapeCache.year)
            .order_by(ScrapeCache.year.desc(), ScrapeCache.id.asc())
            .all()
        )
        if null_rows:
            for row in null_rows:
                print(row)
        else:
            print("None")

        print("\nWatched date year distribution by scrape:")
        year_dist = (
            db.query(
                UserWatchedMovie.scrape_cache_id,
                func.substr(UserWatchedMovie.watched_date, 1, 4).label("watched_year"),
                func.count(UserWatchedMovie.id),
            )
            .filter(UserWatchedMovie.watched_date != None)
            .filter(func.length(UserWatchedMovie.watched_date) >= 4)
            .group_by(UserWatchedMovie.scrape_cache_id, func.substr(UserWatchedMovie.watched_date, 1, 4))
            .order_by(UserWatchedMovie.scrape_cache_id.asc(), "watched_year")
            .all()
        )
        for row in year_dist:
            print(row)

        print("\nRewatch duplicate groups by scrape (same movie_id appears multiple times):")
        duplicate_movie_subquery = (
            db.query(
                UserWatchedMovie.scrape_cache_id.label("scrape_cache_id"),
                UserWatchedMovie.movie_id.label("movie_id"),
            )
            .group_by(UserWatchedMovie.scrape_cache_id, UserWatchedMovie.movie_id)
            .having(func.count(UserWatchedMovie.id) > 1)
            .subquery()
        )
        rewatch_groups = (
            db.query(
                duplicate_movie_subquery.c.scrape_cache_id,
                func.count().label("duplicate_movie_groups"),
            )
            .group_by(duplicate_movie_subquery.c.scrape_cache_id)
            .order_by(duplicate_movie_subquery.c.scrape_cache_id.asc())
            .all()
        )
        if rewatch_groups:
            for row in rewatch_groups:
                print(row)
        else:
            print("None")

        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
