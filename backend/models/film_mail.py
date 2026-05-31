from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from database import Base


class FilmMailRecommendation(Base):
    __tablename__ = "film_mail_recommendations"
    __table_args__ = (
        UniqueConstraint("sender_user", "period_year", "period_month", name="uq_film_mail_sender_period"),
    )

    id = Column(Integer, primary_key=True)
    sender_user = Column(String, nullable=False, index=True)
    period_year = Column(Integer, nullable=False, index=True)
    period_month = Column(SmallInteger, nullable=False, default=0, index=True)
    movie_tmdb_id = Column(Integer, ForeignKey("movies.tmdb_id"), nullable=False, index=True)
    message = Column(String(120), nullable=False)
    shown_count = Column(Integer, nullable=False, default=0)
    last_shown_at = Column(DateTime, nullable=True, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    movie = relationship("Movie")
    impressions = relationship(
        "FilmMailImpression",
        back_populates="recommendation",
        cascade="all, delete-orphan",
    )


class FilmMailImpression(Base):
    __tablename__ = "film_mail_impressions"
    __table_args__ = (
        UniqueConstraint("recommendation_id", "viewer_key", name="uq_film_mail_rec_viewer"),
    )

    id = Column(Integer, primary_key=True)
    recommendation_id = Column(Integer, ForeignKey("film_mail_recommendations.id", ondelete="CASCADE"), nullable=False, index=True)
    viewer_key = Column(String(64), nullable=False, index=True)
    viewer_user = Column(String, nullable=False, index=True)
    viewer_period_year = Column(Integer, nullable=False, index=True)
    viewer_period_month = Column(SmallInteger, nullable=False, default=0, index=True)
    viewed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    surface = Column(String(24), nullable=False, default="banner")

    recommendation = relationship("FilmMailRecommendation", back_populates="impressions")
