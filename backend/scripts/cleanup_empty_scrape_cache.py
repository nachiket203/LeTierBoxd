from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal  # noqa: E402
from models import ScrapeCache, UserWatchedMovie  # noqa: E402
from services.maintenance import normalize_and_repair_export_cache  # noqa: E402


def main() -> int:
    db = SessionLocal()
    try:
        stats = normalize_and_repair_export_cache(db)

        empty_scrapes = (
            db.query(ScrapeCache)
            .outerjoin(UserWatchedMovie, UserWatchedMovie.scrape_cache_id == ScrapeCache.id)
            .group_by(ScrapeCache.id)
            .having(UserWatchedMovie.id == None)
            .all()
        )

        deleted = 0
        for scrape in empty_scrapes:
            db.delete(scrape)
            deleted += 1

        if any(stats.values()) or deleted:
            db.commit()
        else:
            db.rollback()

        print(
            "Normalized {normalized} scrape cache row(s), merged {merged} duplicate row(s), pruned {pruned} year-mismatched watched row(s), deduped {deduped_rewatches} rewatch row(s), deleted {deleted} empty scrape row(s).".format(
                deleted=deleted,
                normalized=stats["normalized"],
                merged=stats["merged"],
                pruned=stats["pruned"],
                deduped_rewatches=stats["deduped_rewatches"],
            )
        )
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Failed to clean scrape cache rows: {exc}")
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
