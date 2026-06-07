import logging
import httpx
import json
import os
import re
import secrets
import zlib        # <-- ADD THIS
import base64
from pathlib import Path
from datetime import datetime, timezone, timedelta  # <-- Ensure timedelta is here

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Request
from fastapi.responses import StreamingResponse
from fastapi import Query
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from database import get_db
from models.movie import Movie
from models.share_link import ShareLink
from services.letterboxd import (
    parse_uploaded_letterboxd_export,
    parse_letterboxd_list_url,
    normalize_letterboxd_list_source_name,
)
from services.tmdb import search_movie
from services.cache import (
    get_fresh_scrape,
    get_cached_movies,
    get_or_create_movie,
    save_scrape,
    find_user_movie_entry,
    save_watched_movie,
)
from services.maintenance import normalize_source_name

router = APIRouter()
logger = logging.getLogger("letierboxd")
DEBUG_BYPASS_CACHE = os.getenv("DEBUG_BYPASS_CACHE", "").strip().lower() in {"1", "true", "yes", "on"}
SHARE_LINK_MAX_PAYLOAD_BYTES = 256_000
SHARE_CODE_PATTERN = re.compile(r"^[A-Za-z0-9]{4,16}$")


def _generate_share_code() -> str:
    return secrets.token_urlsafe(5).replace("-", "").replace("_", "")[:8]


def _normalize_share_code(raw_code: str) -> str:
    code = (raw_code or "").strip()
    if not code or not SHARE_CODE_PATTERN.fullmatch(code):
        raise HTTPException(status_code=400, detail="Invalid share code.")
    return code


# @router.post("/share-links")
# async def create_share_link(request: Request, db: Session = Depends(get_db)):
#     try:
#         payload = await request.json()
#     except Exception as exc:
#         raise HTTPException(status_code=400, detail="Invalid share payload.") from exc

#     if not isinstance(payload, dict):
#         raise HTTPException(status_code=400, detail="Invalid share payload.")

#     payload_json = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
#     if len(payload_json.encode("utf-8")) > SHARE_LINK_MAX_PAYLOAD_BYTES:
#         raise HTTPException(status_code=413, detail="Share payload is too large.")

#     for _ in range(20):
#         share_link = ShareLink(code=_generate_share_code(), payload_json=payload_json)
#         db.add(share_link)
#         try:
#             db.commit()
#             return {"code": share_link.code, "snapshot": payload}
#         except IntegrityError:
#             db.rollback()

#     raise HTTPException(status_code=500, detail="Could not generate a unique share code.")

@router.post("/share-links")
async def create_share_link(request: Request, db: Session = Depends(get_db)):
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid share payload.") from exc

    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Invalid share payload.")

    # 1. AUTO-PRUNING: Delete any share links older than 60 days to free up space
    try:
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=45)
        db.query(ShareLink).filter(ShareLink.created_at < cutoff_date).delete()
        # We don't commit here yet; it will commit with the new link below.
    except Exception as e:
        logger.warning(f"Failed to prune old share links: {e}")

    # 2. JSON PREP
    payload_json = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    raw_bytes = payload_json.encode("utf-8")
    
    if len(raw_bytes) > SHARE_LINK_MAX_PAYLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Share payload is too large.")

    # 3. ZLIB COMPRESSION
    compressed_bytes = zlib.compress(raw_bytes)
    # Convert binary back to a string and add our prefix tag
    payload_to_store = "zlib:" + base64.b64encode(compressed_bytes).decode("utf-8")

    # Log the savings just for fun!
    logger.info(f"Compression saved {len(raw_bytes) - len(payload_to_store)} bytes!")

    for _ in range(20):
        share_link = ShareLink(code=_generate_share_code(), payload_json=payload_to_store)
        db.add(share_link)
        try:
            db.commit()
            return {"code": share_link.code, "snapshot": payload}
        except IntegrityError:
            db.rollback()

    raise HTTPException(status_code=500, detail="Could not generate a unique share code.")


@router.get("/home-posters")
def get_home_posters(
    limit: int = Query(60, ge=12, le=120),
    db: Session = Depends(get_db),
):
    posters = (
        db.query(Movie.tmdb_id, Movie.title, Movie.poster_path, Movie.release_year)
        .filter(Movie.poster_path.isnot(None))
        .filter(Movie.poster_path != "")
        .order_by(func.random())
        .limit(limit)
        .all()
    )

    return {
        "posters": [
            {
                "tmdbId": movie.tmdb_id,
                "title": movie.title,
                "posterPath": movie.poster_path,
                "year": movie.release_year,
            }
            for movie in posters
        ]
    }


# @router.get("/share-links/{code}")
# def get_share_link(code: str, db: Session = Depends(get_db)):
#     code = _normalize_share_code(code)
#     share_link = db.query(ShareLink).filter(ShareLink.code == code).first()
#     if not share_link:
#         raise HTTPException(status_code=404, detail="Share link not found.")

#     try:
#         snapshot = json.loads(share_link.payload_json)
#     except Exception as exc:
#         raise HTTPException(status_code=500, detail="Share link payload is invalid.") from exc

#     return {"code": share_link.code, "snapshot": snapshot}
@router.get("/share-links/{code}")
def get_share_link(code: str, db: Session = Depends(get_db)):
    code = _normalize_share_code(code)
    share_link = db.query(ShareLink).filter(ShareLink.code == code).first()
    if not share_link:
        raise HTTPException(status_code=404, detail="Share link not found.")

    try:
        stored_payload = share_link.payload_json
        
        # 4. BACKWARDS-COMPATIBLE DECOMPRESSION
        if stored_payload.startswith("zlib:"):
            # It's a new, compressed link! Strip the prefix, decode, and decompress
            compressed_bytes = base64.b64decode(stored_payload[5:])
            raw_bytes = zlib.decompress(compressed_bytes)
            snapshot = json.loads(raw_bytes.decode("utf-8"))
        else:
            # It's an old link from before we added compression. Parse it normally.
            snapshot = json.loads(stored_payload)
            
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Share link payload is invalid.") from exc

    return {"code": share_link.code, "snapshot": snapshot}


def _get_valid_cached_movies(db: Session, source_name: str, year: int, films: List[Dict[str, Any]], watched_month: Optional[int] = None):
    cached = get_fresh_scrape(db, source_name, year, watched_month=watched_month)
    if not cached:
        return None, None

    movies = get_cached_movies(db, cached, watched_month=watched_month)
    if not movies:
        return None, None

    if len(movies) != len(films):
        logger.info(
            "tierlist cache invalidated source_name=%s year=%s reason=stale_cached_count cached_movies=%s parsed_films=%s",
            source_name,
            year,
            len(movies),
            len(films),
        )
        return None, None

    return cached, movies


def _get_cached_progress_state(db: Session, source_name: str, year: int, films: List[Dict[str, Any]], watched_month: Optional[int] = None):
    # For progress recovery we intentionally allow incomplete scrape rows so
    # interrupted runs can resume from already-saved movies.
    cached = get_fresh_scrape(db, source_name, year, watched_month=watched_month, require_complete=False)
    if not cached:
        return None, [], 0, False
    movies = get_cached_movies(db, cached, watched_month=watched_month)
    saved_count = cached.movie_count if cached.movie_count is not None else len(movies)
    saved_count = min(saved_count, len(movies))

    if len(movies) == len(films) and len(movies) > 0:
        return cached, movies, len(movies), True

    if saved_count > 0:
        return cached, movies[:saved_count], saved_count, False

    return cached, [], 0, False

async def build_tierlist(db: Session, source_name: str, year: int, films: List[Dict[str, Any]], watched_month: Optional[int] = None):
    logger.info("Building tier list for %s (%s films)", source_name, len(films))
    cached, movies = _get_valid_cached_movies(db, source_name, year, films, watched_month=watched_month)
    if cached:
        logger.info("Returning cached scrape for %s %s", source_name, year)
        return {"username": source_name, "year": year, "movies": movies, "cached": True}

    logger.info("Cache miss for %s %s; resolving TMDb entries", source_name, year)
    scrape = save_scrape(db, source_name, year, films, watched_month=watched_month)
    movies = []

    for film in films:
        logger.info("TMDb lookup: %s (%s)", film.get("title"), film.get("film_year"))
        try:
            tmdb = await search_movie(film["title"], film.get("film_year"))
        except httpx.HTTPError as exc:
            logger.warning("TMDb lookup failed (network) for %s: %s", film.get("title"), str(exc))
            tmdb = None
        except Exception as exc:
            logger.exception("TMDb lookup unexpected error for %s", film.get("title"))
            tmdb = None

        if not tmdb:
            # Skip unresolved films when TMDb can't be reached or no result
            continue

        movie = get_or_create_movie(db, tmdb)
        # If this is a full-year scrape and the movie already exists in any month-scoped scrape,
        # avoid creating a duplicate row; reuse existing watched_date/rating where present.
        if watched_month is None:
            existing_entry = find_user_movie_entry(db, source_name, year, movie.id)
            if existing_entry:
                movies.append({
                    "tmdbId": movie.tmdb_id,
                    "title": movie.title,
                    "posterPath": movie.poster_path,
                    "year": movie.release_year,
                    "watched_date": existing_entry.watched_date,
                    "user_rating": float(existing_entry.user_rating) if existing_entry.user_rating else None,
                })
                continue

        save_watched_movie(db, scrape, movie, film)
        movies.append({
            "tmdbId": movie.tmdb_id,
            "title": movie.title,
            "posterPath": movie.poster_path,
            "year": movie.release_year,
            "watched_date": film["watched_date"],
            "user_rating": film["user_rating"],
        })

    scrape.is_complete = 1
    db.commit()
    return {"username": source_name, "year": year, "movies": movies, "cached": False}


async def stream_tierlist(db: Session, source_name: str, year: int, films: List[Dict[str, Any]], watched_month: Optional[int] = None, source_title: Optional[str] = None):
    async def event_stream():
        try:
            display_title = source_title or source_name
            cached, cached_movies, resume_from, complete = _get_cached_progress_state(db, source_name, year, films, watched_month=watched_month)
            logger.info(
                "tierlist stream start source_name=%s year=%s films=%s bypass_cache=%s cached_found=%s",
                source_name,
                year,
                len(films),
                DEBUG_BYPASS_CACHE,
                bool(cached),
            )

            if cached and complete and not DEBUG_BYPASS_CACHE:
                logger.info(
                    "tierlist cache hit source_name=%s year=%s cached_movies=%s",
                    source_name,
                    year,
                    len(cached_movies),
                )
                yield json.dumps({"type": "meta", "username": source_name, "source_title": display_title, "year": year, "cached": True, "total": len(cached_movies)}) + "\n"
                for index, movie in enumerate(cached_movies, start=1):
                    yield json.dumps({"type": "movie", "movie": movie, "index": index, "total": len(cached_movies)}) + "\n"
                yield json.dumps({"type": "done", "cached": True, "movies": len(cached_movies)}) + "\n"
                return

            if cached and resume_from > 0:
                logger.info("Resuming partial scrape for %s %s from %s movies", source_name, year, resume_from)
                scrape = cached
                movies = list(cached_movies)
            else:
                logger.info("Cache miss for %s %s; resolving TMDb entries", source_name, year)
                scrape = save_scrape(db, source_name, year, films, movie_count=0, watched_month=watched_month)
                movies = []
                resume_from = 0

            yield json.dumps({"type": "meta", "username": source_name, "source_title": display_title, "year": year, "cached": False, "total": len(films)}) + "\n"

            for index, movie in enumerate(cached_movies, start=1):
                yield json.dumps({"type": "movie", "movie": movie, "index": index, "total": len(films)}) + "\n"

            for film in films[resume_from:]:
                logger.info("TMDb lookup: %s (%s)", film.get("title"), film.get("film_year"))
                tmdb = await search_movie(film["title"], film["film_year"])
                if not tmdb:
                    continue

                movie = get_or_create_movie(db, tmdb)
                # When saving full-year scrape, avoid duplicate rows by checking any existing monthly scrapes
                if watched_month is None:
                    existing_entry = find_user_movie_entry(db, source_name, year, movie.id)
                    if existing_entry:
                        movie_payload = {
                            "tmdbId": movie.tmdb_id,
                            "title": movie.title,
                            "posterPath": movie.poster_path,
                            "year": movie.release_year,
                            "watched_date": existing_entry.watched_date,
                            "user_rating": float(existing_entry.user_rating) if existing_entry.user_rating else None,
                        }
                        movies.append(movie_payload)
                        scrape.movie_count = len(movies)
                        db.commit()
                        yield json.dumps({"type": "movie", "movie": movie_payload, "index": len(movies), "total": len(films)}) + "\n"
                        continue

                save_watched_movie(db, scrape, movie, film)
                movie_payload = {
                    "tmdbId": movie.tmdb_id,
                    "title": movie.title,
                    "posterPath": movie.poster_path,
                    "year": movie.release_year,
                    "watched_date": film["watched_date"],
                    "user_rating": film["user_rating"],
                }
                movies.append(movie_payload)
                scrape.movie_count = len(movies)
                db.flush()
                yield json.dumps({"type": "movie", "movie": movie_payload, "index": len(movies), "total": len(films)}) + "\n"

            scrape.movie_count = len(movies)
            scrape.is_complete = 1
            db.commit()
            logger.info(
                "tierlist stream done source_name=%s year=%s resolved_movies=%s",
                source_name,
                year,
                len(movies),
            )
            yield json.dumps({"type": "done", "cached": False, "movies": len(movies)}) + "\n"
        except Exception:
            logger.exception("tierlist stream failed source_name=%s year=%s", source_name, year)
            db.rollback()
            yield json.dumps({"type": "error", "detail": "Failed to generate tier list."}) + "\n"

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")
@router.post("/tierlist")
async def post_tierlist(
    request: Request,
    year: int = Form(...),
    watched_month: Optional[int] = Form(None),
    file: Optional[UploadFile] = File(None),
    list_url: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    try:
        if file is None and not list_url:
            raise HTTPException(status_code=400, detail="Upload a Letterboxd export file or paste a Letterboxd list URL.")

        logger.info(
            "tierlist request start filename=%s list_url=%s year=%s origin=%s ua=%s",
            file.filename if file else None,
            list_url,
            year,
            request.headers.get("origin") if request else None,
            request.headers.get("user-agent") if request else None,
        )
        if list_url:
            # --- NEW: EXPAND SHORTENED BOXD.IT LINKS ---
            if "boxd.it" in list_url.lower():
                try:
                    # httpx follows the redirect to the true letterboxd.com URL
                    async with httpx.AsyncClient(follow_redirects=True, timeout=10) as client:
                        resp = await client.get(list_url)
                        list_url = str(resp.url)
                except Exception as e:
                    logger.error("Failed to resolve boxd.it link: %s", str(e))
                    raise HTTPException(status_code=400, detail="Could not resolve shortened boxd.it link. Is it valid?")

            try:
                films, list_title = await parse_letterboxd_list_url(list_url)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

            if not films:
                logger.info(
                    "tierlist list_url produced no films list_url=%s year=%s watched_month=%s",
                    list_url,
                    year,
                    watched_month,
                )

                async def empty_stream():
                    yield json.dumps({"type": "meta", "username": normalize_letterboxd_list_source_name(list_url), "source_title": list_title, "year": year, "cached": False, "total": 0}) + "\n"
                    yield json.dumps({"type": "done", "cached": False, "movies": 0}) + "\n"

                return StreamingResponse(empty_stream(), media_type="application/x-ndjson")

            source_name = normalize_letterboxd_list_source_name(list_url)
            logger.info("tierlist parsed %s unique films from list_url=%s title=%s", len(films), list_url, list_title)
        else:
            # file_bytes = await file.read()
            # SAFE UPLOAD: Read in chunks and cap at 5MB to prevent memory exhaustion
            MAX_UPLOAD_SIZE = 5 * 1024 * 1024
            file_bytes = b""
            while chunk := await file.read(1024 * 1024):  # Read 1MB at a time
                file_bytes += chunk
                if len(file_bytes) > MAX_UPLOAD_SIZE:
                    raise HTTPException(status_code=413, detail="File is too large. Maximum size is 5MB.")
            # validate optional watched_month
            if watched_month is not None and not (1 <= watched_month <= 12):
                raise HTTPException(status_code=400, detail="watched_month must be between 1 and 12")
            try:
                films = parse_uploaded_letterboxd_export(file_bytes, file.filename, year, watched_month)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            if not films:
                logger.info(
                    "tierlist upload produced no films filename=%s year=%s watched_month=%s",
                    file.filename,
                    year,
                    watched_month,
                )
                async def empty_stream():
                    yield json.dumps({"type": "meta", "username": normalize_source_name(file.filename), "source_title": normalize_source_name(file.filename), "year": year, "cached": False, "total": 0}) + "\n"
                    yield json.dumps({"type": "done", "cached": False, "movies": 0}) + "\n"

                return StreamingResponse(empty_stream(), media_type="application/x-ndjson")

            source_name = normalize_source_name(file.filename)
            logger.info("tierlist parsed %s unique films from upload filename=%s", len(films), file.filename)

        logger.info("tierlist normalized source_name=%s year=%s watched_month=%s", source_name, year, watched_month)
        return await stream_tierlist(db, source_name, year, films, watched_month=watched_month, source_title=list_title if list_url else (normalize_source_name(file.filename) if file and file.filename else source_name))

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to generate tier list.")