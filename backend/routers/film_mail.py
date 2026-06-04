from datetime import datetime, timezone
from typing import Optional, List
import random # <-- Add random
from sqlalchemy.orm import joinedload

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import and_, asc, desc, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import get_db
from models.film_mail import FilmMailImpression, FilmMailRecommendation
from models.movie import Movie
from services.maintenance import normalize_source_name

import time
from fastapi import Request



# Simple in-memory rate limiter tracking IP requests
_rate_limit_cache = {}

def rate_limiter(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    
    # Clear out requests older than 60 seconds
    history = [ts for ts in _rate_limit_cache.get(client_ip, []) if ts > now - 60]
    
    if len(history) >= 15:  # Limit to 15 requests per minute per IP
        raise HTTPException(status_code=429, detail="Too many requests. Please slow down.")
        
    history.append(now)
    _rate_limit_cache[client_ip] = history
    
    if random.random() < 0.05:
        dead_keys = [ip for ip, stamps in _rate_limit_cache.items() if not stamps or stamps[-1] < now - 60]
        for key in dead_keys:
            del _rate_limit_cache[key]

router = APIRouter(prefix="/film-mail", tags=["film-mail"])


def _normalize_period_month(period_month: Optional[int]) -> int:
    if period_month is None:
        return 0
    if period_month == 0:
        return 0
    if 1 <= period_month <= 12:
        return int(period_month)
    raise HTTPException(status_code=400, detail="period_month must be 0 or between 1 and 12.")


def _period_label(year: int, month: int) -> str:
    if month == 0:
        return str(year)

    month_labels = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ]
    return f"{month_labels[month - 1]} {year}"


def _movie_payload(movie: Movie) -> dict:
    return {
        "tmdbId": movie.tmdb_id,
        "title": movie.title,
        "posterPath": movie.poster_path,
        "year": movie.release_year,
    }


def _recommendation_payload(db: Session, recommendation: FilmMailRecommendation) -> dict:
    movie = db.query(Movie).filter(Movie.tmdb_id == recommendation.movie_tmdb_id).first()
    return {
        "id": recommendation.id,
        "senderUser": recommendation.sender_user,
        "periodYear": recommendation.period_year,
        "periodMonth": recommendation.period_month,
        "periodLabel": _period_label(recommendation.period_year, recommendation.period_month),
        "movie": _movie_payload(movie) if movie else None,
        "message": recommendation.message,
        "shownCount": recommendation.shown_count,
        "lastShownAt": recommendation.last_shown_at.isoformat() if recommendation.last_shown_at else None,
        "createdAt": recommendation.created_at.isoformat() if recommendation.created_at else None,
    }


class FilmMailPassForwardRequest(BaseModel):
    sender_user: str = Field(min_length=1, max_length=120)
    period_year: int = Field(ge=1900, le=3000)
    period_month: int = Field(default=0, ge=0, le=12)
    movie_tmdb_id: int = Field(gt=0)
    message: str = Field(min_length=1, max_length=120)
    viewer_key: str = Field(min_length=8, max_length=64)


class FilmMailSurfaceRequest(BaseModel):
    viewer_user: str = Field(min_length=1, max_length=120)
    period_year: Optional[int] = Field(default=None, ge=1900, le=3000)
    period_month: Optional[int] = Field(default=None, ge=0, le=12)
    viewer_key: str = Field(min_length=8, max_length=64)


class FilmMailMailboxItem(BaseModel):
    id: int
    senderUser: str
    periodYear: int
    periodMonth: int
    periodLabel: str
    movie: dict
    message: str
    shownCount: int
    lastShownAt: Optional[str]
    createdAt: Optional[str]


class FilmMailSurfaceResponse(BaseModel):
    hasMail: bool
    recommendation: Optional[dict]
    currentRecommendation: Optional[dict]
    fallbackRecommendation: Optional[dict]
    mailboxCount: int
    periodLabel: str


class FilmMailMailboxResponse(BaseModel):
    items: list[dict]
    total: int


@router.get("/surface")
def get_surface(
    viewer_user: str = Query(..., min_length=1, max_length=120),
    period_year: Optional[int] = Query(None, ge=1900, le=3000),
    period_month: Optional[int] = Query(None, ge=0, le=12),
    viewer_key: str = Query(..., min_length=8, max_length=64),
    db: Session = Depends(get_db),
):
    normalized_viewer = normalize_source_name(viewer_user)
    normalized_viewer_key = viewer_key.strip()
    month_value = _normalize_period_month(period_month)

    recommendations = (
        db.query(FilmMailRecommendation)
        .filter(
            FilmMailRecommendation.sender_user != normalized_viewer,
        )
        .order_by(asc(FilmMailRecommendation.shown_count), asc(FilmMailRecommendation.last_shown_at), desc(FilmMailRecommendation.created_at))
        .all()
    )

    current_recommendation = (
        db.query(FilmMailRecommendation)
        .filter(
            FilmMailRecommendation.sender_user == normalized_viewer,
        )
        .order_by(desc(FilmMailRecommendation.created_at), desc(FilmMailRecommendation.id))
        .first()
    )

    slot_recommendation = None
    if period_year is not None:
        slot_recommendation = (
            db.query(FilmMailRecommendation)
            .filter(
                FilmMailRecommendation.sender_user == normalized_viewer,
                FilmMailRecommendation.period_year == period_year,
                FilmMailRecommendation.period_month == month_value,
            )
            .order_by(desc(FilmMailRecommendation.created_at), desc(FilmMailRecommendation.id))
            .first()
        )

    latest_recommendation = (
        db.query(FilmMailRecommendation)
        .order_by(desc(FilmMailRecommendation.created_at), desc(FilmMailRecommendation.id))
        .first()
    )

    current_recommendation = slot_recommendation or current_recommendation or latest_recommendation
    fallback_recommendation = recommendations[0] if recommendations else None

    if not recommendations:
        return {
            "hasMail": False,
            "recommendation": None,
            "currentRecommendation": _recommendation_payload(db, current_recommendation) if current_recommendation else None,
            "fallbackRecommendation": None,
            "mailboxCount": 0,
            "periodLabel": current_recommendation and _recommendation_payload(db, current_recommendation)["periodLabel"] or "All time",
        }

    unseen = []
    seen = []
    for recommendation in recommendations:
        impression = (
            db.query(FilmMailImpression.id)
            .filter(
                FilmMailImpression.recommendation_id == recommendation.id,
                FilmMailImpression.viewer_key == normalized_viewer_key,
            )
            .first()
        )
        if impression:
            seen.append(recommendation)
        else:
            unseen.append(recommendation)

    if not unseen:
        return {
            "hasMail": False,
            "recommendation": None,
            "currentRecommendation": _recommendation_payload(db, current_recommendation) if current_recommendation else None,
            "fallbackRecommendation": _recommendation_payload(db, fallback_recommendation) if fallback_recommendation else None,
            "mailboxCount": len(recommendations),
            "periodLabel": current_recommendation and _recommendation_payload(db, current_recommendation)["periodLabel"] or "All time",
        }

    chosen = unseen[0]
    chosen.shown_count = (chosen.shown_count or 0) + 1
    chosen.last_shown_at = datetime.now(timezone.utc)

    try:
        db.add(
            FilmMailImpression(
                recommendation_id=chosen.id,
                viewer_key=normalized_viewer_key,
                viewer_user=normalized_viewer,
                viewer_period_year=chosen.period_year,
                viewer_period_month=chosen.period_month,
                surface="banner",
            )
        )
        db.commit()
    except IntegrityError:
        db.rollback()

    return {
        "hasMail": True,
        "recommendation": _recommendation_payload(db, chosen),
        "currentRecommendation": _recommendation_payload(db, current_recommendation) if current_recommendation else None,
        "fallbackRecommendation": _recommendation_payload(db, fallback_recommendation) if fallback_recommendation else None,
        "mailboxCount": len(recommendations),
        "periodLabel": _recommendation_payload(db, chosen)["periodLabel"],
    }


@router.get("/mailbox")
def get_mailbox(
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    recommendations = (
        db.query(FilmMailRecommendation)
        .options(joinedload(FilmMailRecommendation.movie)) # <-- ADD THIS LINE
        .order_by(desc(FilmMailRecommendation.created_at), desc(FilmMailRecommendation.id))
        .offset(offset)
        .limit(limit)
        .all()
    )
    total = db.query(func.count(FilmMailRecommendation.id)).scalar() or 0
    return {
        "items": [_recommendation_payload(db, recommendation) for recommendation in recommendations],
        "total": total,
    }


@router.post("/pass-forward", dependencies=[Depends(rate_limiter)])
def pass_forward(payload: FilmMailPassForwardRequest, db: Session = Depends(get_db)):
    sender_user = normalize_source_name(payload.sender_user)
    month_value = _normalize_period_month(payload.period_month)
    movie = db.query(Movie).filter(Movie.tmdb_id == payload.movie_tmdb_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found.")

    existing = (
        db.query(FilmMailRecommendation)
        .filter(
            FilmMailRecommendation.sender_user == sender_user,
            FilmMailRecommendation.period_year == payload.period_year,
            FilmMailRecommendation.period_month == month_value,
        )
        .first()
    )

    replaced_recommendation = _recommendation_payload(db, existing) if existing else None

    if existing:
        existing.movie_tmdb_id = payload.movie_tmdb_id
        existing.message = payload.message.strip()
        existing.updated_at = datetime.now(timezone.utc)
        recommendation = existing
    else:
        recommendation = FilmMailRecommendation(
            sender_user=sender_user,
            period_year=payload.period_year,
            period_month=month_value,
            movie_tmdb_id=payload.movie_tmdb_id,
            message=payload.message.strip(),
        )
        db.add(recommendation)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Could not save recommendation.") from exc

    db.refresh(recommendation)
    return {
        "recommendation": _recommendation_payload(db, recommendation),
        "periodLabel": _period_label(payload.period_year, month_value),
        "isUpdate": existing is not None,
        "replacedRecommendation": replaced_recommendation,
    }
