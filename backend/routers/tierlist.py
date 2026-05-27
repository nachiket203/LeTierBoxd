import logging
import json
import os
from pathlib import Path

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from database import get_db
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
    save_watched_movie,
)
from services.maintenance import normalize_source_name

router = APIRouter()
logger = logging.getLogger("letierboxd")
DEBUG_BYPASS_CACHE = os.getenv("DEBUG_BYPASS_CACHE", "").strip().lower() in {"1", "true", "yes", "on"}


def _get_valid_cached_movies(db: Session, source_name: str, year: int, films: List[Dict[str, Any]]):
    cached = get_fresh_scrape(db, source_name, year)
    if not cached:
        return None, None

    movies = get_cached_movies(db, cached)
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


def _get_cached_progress_state(db: Session, source_name: str, year: int, films: List[Dict[str, Any]]):
    cached = get_fresh_scrape(db, source_name, year)
    if not cached:
        return None, [], 0, False

    movies = get_cached_movies(db, cached)
    saved_count = cached.movie_count if cached.movie_count is not None else len(movies)
    saved_count = min(saved_count, len(movies))

    if len(movies) == len(films) and len(movies) > 0:
        return cached, movies, len(movies), True

    if saved_count > 0:
        return cached, movies[:saved_count], saved_count, False

    return cached, [], 0, False

async def build_tierlist(db: Session, source_name: str, year: int, films: List[Dict[str, Any]]):
    logger.info("Building tier list for %s (%s films)", source_name, len(films))
    cached, movies = _get_valid_cached_movies(db, source_name, year, films)
    if cached:
        logger.info("Returning cached scrape for %s %s", source_name, year)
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
            cached, cached_movies, resume_from, complete = _get_cached_progress_state(db, source_name, year, films)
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
                yield json.dumps({"type": "meta", "username": source_name, "year": year, "cached": True, "total": len(cached_movies)}) + "\n"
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
                scrape = save_scrape(db, source_name, year, films, movie_count=0)
                movies = []
                resume_from = 0

            yield json.dumps({"type": "meta", "username": source_name, "year": year, "cached": False, "total": len(films)}) + "\n"

            for index, movie in enumerate(cached_movies, start=1):
                yield json.dumps({"type": "movie", "movie": movie, "index": index, "total": len(films)}) + "\n"

            for film in films[resume_from:]:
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
                scrape.movie_count = len(movies)
                db.commit()
                yield json.dumps({"type": "movie", "movie": movie_payload, "index": len(movies), "total": len(films)}) + "\n"

            scrape.movie_count = len(movies)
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
    released_in_year: Optional[int] = Form(None),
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
            try:
                films = await parse_letterboxd_list_url(list_url)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

            if not films:
                raise HTTPException(status_code=404, detail="No films found in the Letterboxd list.")

            source_name = normalize_letterboxd_list_source_name(list_url)
            logger.info("tierlist parsed %s unique films from list_url=%s", len(films), list_url)
        else:
            file_bytes = await file.read()
            try:
                films = parse_uploaded_letterboxd_export(file_bytes, file.filename, year, released_in_year)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            if not films:
                raise HTTPException(status_code=404, detail="No films found in uploaded file.")

            source_name = normalize_source_name(file.filename)
            logger.info("tierlist parsed %s unique films from upload filename=%s", len(films), file.filename)

        logger.info("tierlist normalized source_name=%s year=%s", source_name, year)
        return await stream_tierlist(db, source_name, year, films)

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to generate tier list.")