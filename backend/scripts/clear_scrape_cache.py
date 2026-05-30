"""Clear scrape cache and user watched rows from the database.

Usage:
  python clear_scrape_cache.py           # dry-run, prints counts
  python clear_scrape_cache.py --yes     # actually delete rows

This intentionally requires an explicit `--yes` flag to avoid accidental data loss.
"""
import sys
from pathlib import Path

# Ensure backend package root is on sys.path so imports work whether this
# script is run from the repo root or from the `scripts/` directory.
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal
from models import ScrapeCache, UserWatchedMovie


def main():
    confirm = '--yes' in sys.argv

    db = SessionLocal()
    try:
        watched_count = db.query(UserWatchedMovie).count()
        scrape_count = db.query(ScrapeCache).count()

        print(f"Found {watched_count} rows in user_watched_movies")
        print(f"Found {scrape_count} rows in scrape_cache")

        if not confirm:
            print('\nDry run: no rows were deleted. Re-run with --yes to delete the rows.')
            return

        print('\nDeleting user_watched_movies...')
        db.query(UserWatchedMovie).delete(synchronize_session=False)
        print('Deleting scrape_cache...')
        db.query(ScrapeCache).delete(synchronize_session=False)
        db.commit()
        print('Deletion complete.')
    except Exception as exc:
        db.rollback()
        print('Error while clearing cache:', exc)
        raise
    finally:
        db.close()


if __name__ == '__main__':
    main()
