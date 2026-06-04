from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm import Session, joinedload  # <-- ADD joinedload
from models import Movie, ScrapeCache, UserWatchedMovie
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any

SCRAPE_TTL_HOURS = 24
TMDB_TTL_DAYS = 90


def _find_scrape(db: Session, username: str, year: int, watched_month: Optional[int] = None) -> Optional[ScrapeCache]:
    normalized = username.lower()
    # Prefer exact match including watched_month (None allowed for full-year scrapes)
    query = db.query(ScrapeCache).filter_by(letterboxd_user=normalized, year=year, watched_month=watched_month)
    cache = query.first()
    if cache:
        return cache

    # Fallback: legacy prefixed username entries (match watched_month as well)
    legacy_prefix = f"letterboxd-{normalized}-"
    return (
        db.query(ScrapeCache)
        .filter(ScrapeCache.year == year)
        .filter(ScrapeCache.letterboxd_user.ilike(f"{legacy_prefix}%"))
        .filter(ScrapeCache.watched_month == watched_month)
        .order_by(ScrapeCache.scraped_at.desc())
        .first()
    )


def get_fresh_scrape(db: Session, username: str, year: int, allow_stale: bool = False, watched_month: Optional[int] = None, require_complete: bool = True) -> Optional[ScrapeCache]:
    """Return cached scrape; optionally allow stale rows older than TTL."""
    cache = _find_scrape(db, username, year, watched_month=watched_month)

    if not cache:
        return None

    if require_complete and not bool(cache.is_complete):
        return None

    if allow_stale:
        return cache

    if cache.scraped_at is None:
        return None

    age = datetime.now(timezone.utc) - cache.scraped_at.replace(tzinfo=timezone.utc)
    if age > timedelta(hours=SCRAPE_TTL_HOURS):
        return None

    return cache


# def get_cached_movies(db: Session, scrape: ScrapeCache, watched_month: Optional[int] = None) -> List[Dict[str, Any]]:
def get_cached_movies(db: Session, scrape: ScrapeCache, watched_month: Optional[int] = None) -> List[Dict[str, Any]]:
    """Return movies for a scrape from DB, optionally filtered by watched_month."""
    query = (
        db.query(UserWatchedMovie)
        .options(joinedload(UserWatchedMovie.movie)) 
        .filter_by(scrape_cache_id=scrape.id)
    )   
    if watched_month is not None:
        query = query.filter(UserWatchedMovie.watched_month == watched_month)
    watched = query.order_by(UserWatchedMovie.id.asc()).all()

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


def find_user_movie_entry(db: Session, username: str, year: int, movie_id: int) -> Optional[UserWatchedMovie]:
    """Return an existing UserWatchedMovie for a given user/year/movie if present in any scrape."""
    normalized = username.lower()
    return (
        db.query(UserWatchedMovie)
        .join(ScrapeCache, ScrapeCache.id == UserWatchedMovie.scrape_cache_id)
        .filter(ScrapeCache.letterboxd_user == normalized)
        .filter(ScrapeCache.year == year)
        .filter(UserWatchedMovie.movie_id == movie_id)
        .first()
    )


def save_scrape(db: Session, username: str, year: int, films: list, movie_count: Optional[int] = None, watched_month: Optional[int] = None) -> ScrapeCache:
    """Create or update a scrape cache entry without deleting history rows."""
    existing = _find_scrape(db, username, year, watched_month=watched_month)
    count = len(films) if movie_count is None else movie_count

    if existing:
        # Only remove rows tied to this exact scrape entry; do not touch other monthly/full-year scrapes
        db.query(UserWatchedMovie).filter_by(scrape_cache_id=existing.id).delete(synchronize_session=False)
        existing.letterboxd_user = username.lower()
        existing.scraped_at = datetime.now(timezone.utc)
        existing.movie_count = count
        existing.watched_month = watched_month
        existing.is_complete = 0
        scrape = existing
    else:
        scrape = ScrapeCache(
            letterboxd_user=username.lower(),
            year=year,
            watched_month=watched_month,
            is_complete=0,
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
    # Derive month integer (1-12) from ISO-like watched_date strings when possible
    watched_month = None
    if watched_date:
        try:
            # Expecting ISO format like YYYY-MM-DD
            parts = str(watched_date).split("-")
            if len(parts) >= 2 and parts[1].isdigit():
                m = int(parts[1])
                if 1 <= m <= 12:
                    watched_month = m
        except Exception:
            watched_month = None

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
            existing.watched_month = watched_month
        return

    watched = UserWatchedMovie(
        scrape_cache_id=scrape.id,
        movie_id=movie.id,
        watched_date=watched_date,
        watched_month=watched_month,
        user_rating=user_rating,
    )
    db.add(watched)