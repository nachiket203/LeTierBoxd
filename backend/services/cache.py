from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from models import Movie, ScrapeCache, UserWatchedMovie
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any

SCRAPE_TTL_HOURS = 24
TMDB_TTL_DAYS = 90


def _find_scrape(db: Session, username: str, year: int) -> Optional[ScrapeCache]:
    normalized = username.lower()
    cache = db.query(ScrapeCache).filter_by(letterboxd_user=normalized, year=year).first()
    if cache:
        return cache

    legacy_prefix = f"letterboxd-{normalized}-"
    return (
        db.query(ScrapeCache)
        .filter(ScrapeCache.year == year)
        .filter(ScrapeCache.letterboxd_user.ilike(f"{legacy_prefix}%"))
        .order_by(ScrapeCache.scraped_at.desc())
        .first()
    )


def get_fresh_scrape(db: Session, username: str, year: int, allow_stale: bool = False) -> Optional[ScrapeCache]:
    """Return cached scrape; optionally allow stale rows older than TTL."""
    cache = _find_scrape(db, username, year)

    if not cache:
        return None

    if allow_stale:
        return cache

    if cache.scraped_at is None:
        return None

    age = datetime.now(timezone.utc) - cache.scraped_at.replace(tzinfo=timezone.utc)
    if age > timedelta(hours=SCRAPE_TTL_HOURS):
        return None

    return cache


def get_cached_movies(db: Session, scrape: ScrapeCache) -> List[Dict[str, Any]]:
    """Return all movies for a scrape from DB."""
    watched = db.query(UserWatchedMovie).filter_by(
        scrape_cache_id=scrape.id
    ).order_by(UserWatchedMovie.id.asc()).all()

    return [
        {
            "tmdbId": w.movie.tmdb_id,
            "title": w.movie.title,
            "posterPath": w.movie.poster_path,
            "year": w.movie.release_year,
            "watched_date": w.watched_date,
            "user_rating": float(w.user_rating) if w.user_rating else None,
        }
        for w in watched
    ]


def get_or_create_movie(db: Session, tmdb_data: Dict[str, Any]) -> Movie:
    """Return existing movie from DB or create it."""
    movie = db.query(Movie).filter_by(tmdb_id=tmdb_data["id"]).first()

    if movie:
        # Refresh if TMDb data is stale
        fetched_at = movie.tmdb_fetched_at
        if fetched_at is not None:
            age = datetime.now(timezone.utc) - fetched_at.replace(tzinfo=timezone.utc)
            if age < timedelta(days=TMDB_TTL_DAYS):
                return movie

    if not movie:
        movie = Movie(tmdb_id=tmdb_data["id"])
        db.add(movie)

    movie.title = tmdb_data["title"]
    release_date = tmdb_data.get("release_date") or ""
    movie.release_year = int(release_date[:4]) if release_date[:4].isdigit() else None
    movie.poster_path = tmdb_data.get("poster_path")
    movie.tmdb_fetched_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(movie)
    return movie


def save_scrape(db: Session, username: str, year: int, films: list, movie_count: Optional[int] = None) -> ScrapeCache:
    """Create or update a scrape cache entry without deleting history rows."""
    existing = _find_scrape(db, username, year)
    count = len(films) if movie_count is None else movie_count

    if existing:
        db.query(UserWatchedMovie).filter_by(scrape_cache_id=existing.id).delete(synchronize_session=False)
        existing.letterboxd_user = username.lower()
        existing.scraped_at = datetime.now(timezone.utc)
        existing.movie_count = count
        scrape = existing
    else:
        scrape = ScrapeCache(
            letterboxd_user=username.lower(),
            year=year,
            movie_count=count,
        )
        db.add(scrape)

    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        scrape = _find_scrape(db, username, year)
        if scrape is None:
            raise

    return scrape


def save_watched_movie(db: Session, scrape: ScrapeCache, movie: Movie, film: dict):
    """Link a movie to a scrape, keeping only one row per movie in a scrape."""
    watched_date = film.get("watched_date")
    user_rating = film.get("user_rating")

    existing = (
        db.query(UserWatchedMovie)
        .filter_by(scrape_cache_id=scrape.id, movie_id=movie.id)
        .first()
    )

    if existing:
        # Prefer the latest watch entry when the same movie appears multiple times.
        if (watched_date or "") >= (existing.watched_date or ""):
            existing.watched_date = watched_date
            existing.user_rating = user_rating
        return

    watched = UserWatchedMovie(
        scrape_cache_id=scrape.id,
        movie_id=movie.id,
        watched_date=watched_date,
        user_rating=user_rating,
    )
    db.add(watched)