"""Backfill `watched_month` column on `user_watched_movies` and optionally create an index.

Usage:
  python backfill_watched_month.py        # backfills missing months and creates index
  python backfill_watched_month.py --no-index  # backfill only

This script attempts to parse common date formats and ISO strings stored in
`watched_date` and will set `watched_month` to an integer 1..12 where possible.
"""
from datetime import datetime
import sys
from pathlib import Path

# Ensure backend package root is on sys.path so imports work when running
# this script from the `scripts/` directory.
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal, engine
from models import UserWatchedMovie
from sqlalchemy import text


def parse_month(s):
    if not s:
        return None
    s = str(s).strip()
    # ISO-like
    try:
        dt = datetime.fromisoformat(s)
        return dt.month
    except Exception:
        pass

    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt.month
        except Exception:
            continue

    # fallback: attempt to extract month substring
    try:
        if len(s) >= 7 and s[5:7].isdigit():
            m = int(s[5:7])
            if 1 <= m <= 12:
                return m
    except Exception:
        pass

    return None


def backfill(create_index=True):
    db = SessionLocal()
    try:
        rows = db.query(UserWatchedMovie).filter(UserWatchedMovie.watched_month == None).all()
        print(f"Found {len(rows)} rows missing watched_month")
        updated = 0
        for r in rows:
            m = parse_month(r.watched_date)
            if m is not None:
                r.watched_month = m
                updated += 1

        db.commit()
        print(f"Updated {updated} rows with watched_month")

        if create_index:
            print('Creating index idx_user_watched_month if not exists')
            # Works on SQLite and Postgres
            with engine.connect() as conn:
                conn.execute(text('CREATE INDEX IF NOT EXISTS idx_user_watched_month ON user_watched_movies(watched_month)'))
                conn.commit()
            print('Creating unique index for scrape_cache (user, year, watched_month) if not exists')
            with engine.connect() as conn:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_scrape_cache_user_year_month ON scrape_cache(letterboxd_user, year, watched_month)"))
                conn.commit()

    except Exception as exc:
        db.rollback()
        print('Error while backfilling:', exc)
        raise
    finally:
        db.close()


if __name__ == '__main__':
    create_index = '--no-index' not in sys.argv
    backfill(create_index=create_index)
