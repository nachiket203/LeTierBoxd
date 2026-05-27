import logging
import json
import os
from pathlib import Path

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from database import get_db
from services.letterboxd import parse_uploaded_letterboxd_export
from services.tmdb import search_movie
from services.cache import (
    get_fresh_scrape,
    get_cached_movies,
    get_or_create_movie,
    save_scrape,
    save_watched_movie,
)

router = APIRouter()
logger = logging.getLogger("letierboxd")
DEBUG_BYPASS_CACHE = os.getenv("DEBUG_BYPASS_CACHE", "").strip().lower() in {"1", "true", "yes", "on"}


def normalize_source_name(filename: Optional[str] = None) -> str:
    if not filename:
        return "upload"

    stem = Path(filename).stem.lower()
    return stem or "upload"

async def build_tierlist(db: Session, source_name: str, year: int, films: List[Dict[str, Any]]):
    logger.info("Building tier list for %s (%s films)", source_name, len(films))
    cached = get_fresh_scrape(db, source_name, year)
    if cached:
        logger.info("Returning cached scrape for %s %s", source_name, year)
        movies = get_cached_movies(db, cached)
        return {"username": source_name, "year": year, "movies": movies, "cached": True}

    logger.info("Cache miss for %s %s; resolving TMDb entries", source_name, year)
    scrape = save_scrape(db, source_name, year, films)
    movies = []

    for film in films:
        logger.info("TMDb lookup: %s (%s)", film.get("title"), film.get("film_year"))
        tmdb = await search_movie(film["title"], film["film_year"])
        if not tmdb:
            continue

        movie = get_or_create_movie(db, tmdb)
        save_watched_movie(db, scrape, movie, film)
        movies.append({
            "tmdbId": movie.tmdb_id,
            "title": movie.title,
            "posterPath": movie.poster_path,
            "year": movie.release_year,
            "watched_date": film["watched_date"],
            "user_rating": film["user_rating"],
        })

    db.commit()
    return {"username": source_name, "year": year, "movies": movies, "cached": False}


async def stream_tierlist(db: Session, source_name: str, year: int, films: List[Dict[str, Any]]):
    async def event_stream():
        try:
            cached = get_fresh_scrape(db, source_name, year)
            logger.info(
                "tierlist stream start source_name=%s year=%s films=%s bypass_cache=%s cached_found=%s",
                source_name,
                year,
                len(films),
                DEBUG_BYPASS_CACHE,
                bool(cached),
            )

            if cached and not DEBUG_BYPASS_CACHE:
                movies = get_cached_movies(db, cached)
                if not movies:
                    logger.info(
                        "tierlist cache invalidated source_name=%s year=%s reason=empty_cached_movies",
                        source_name,
                        year,
                    )
                    cached = None

            if cached and not DEBUG_BYPASS_CACHE:
                logger.info(
                    "tierlist cache hit source_name=%s year=%s cached_movies=%s",
                    source_name,
                    year,
                    len(movies),
                )
                yield json.dumps({"type": "meta", "username": source_name, "year": year, "cached": True, "total": len(movies)}) + "\n"
                for index, movie in enumerate(movies, start=1):
                    yield json.dumps({"type": "movie", "movie": movie, "index": index, "total": len(movies)}) + "\n"
                yield json.dumps({"type": "done", "cached": True, "movies": len(movies)}) + "\n"
                return

            logger.info("Cache miss for %s %s; resolving TMDb entries", source_name, year)
            scrape = save_scrape(db, source_name, year, films)
            yield json.dumps({"type": "meta", "username": source_name, "year": year, "cached": False, "total": len(films)}) + "\n"

            movies = []

            for film in films:
                logger.info("TMDb lookup: %s (%s)", film.get("title"), film.get("film_year"))
                tmdb = await search_movie(film["title"], film["film_year"])
                if not tmdb:
                    continue

                movie = get_or_create_movie(db, tmdb)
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
                yield json.dumps({"type": "movie", "movie": movie_payload, "index": len(movies), "total": len(films)}) + "\n"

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


def get_cached_tierlist_response(db: Session, source_name: str, year: int, allow_stale: bool = False):
    cached = get_fresh_scrape(db, source_name, year, allow_stale=allow_stale)
    if not cached:
        return None

    movies = get_cached_movies(db, cached)
    return {"username": source_name, "year": year, "movies": movies, "cached": True}


@router.post("/tierlist")
async def post_tierlist(
    request: Request,
    year: int = Form(...),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    try:
        if file is None:
            raise HTTPException(status_code=400, detail="Upload a Letterboxd export file to generate a tier list.")

        logger.info(
            "tierlist request start filename=%s year=%s origin=%s ua=%s",
            file.filename,
            year,
            request.headers.get("origin") if request else None,
            request.headers.get("user-agent") if request else None,
        )
        file_bytes = await file.read()
        try:
            films = parse_uploaded_letterboxd_export(file_bytes, file.filename, year)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if not films:
            raise HTTPException(status_code=404, detail="No films found in uploaded file.")

        logger.info("tierlist parsed %s unique films from upload filename=%s", len(films), file.filename)

        source_name = normalize_source_name(file.filename)
        logger.info("tierlist normalized source_name=%s year=%s", source_name, year)
        return await stream_tierlist(db, source_name, year, films)

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to generate tier list.")