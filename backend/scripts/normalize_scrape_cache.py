from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import SessionLocal  # noqa: E402
from services.maintenance import normalize_and_repair_scrape_cache  # noqa: E402


def main() -> int:
    db = SessionLocal()
    try:
        stats = normalize_and_repair_scrape_cache(db)

        if any(stats.values()):
            db.commit()
        else:
            db.rollback()

        print(
            "Normalized {normalized} scrape cache row(s), merged {merged} duplicate row(s), "
            "pruned {pruned} year-mismatched watched row(s), deduped {deduped_rewatches} rewatch row(s).".format(
                normalized=stats["normalized"],
                merged=stats["merged"],
                pruned=stats["pruned"],
                deduped_rewatches=stats["deduped_rewatches"],
            )
        )
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Failed to normalize scrape cache rows: {exc}")
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
