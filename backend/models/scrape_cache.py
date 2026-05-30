from sqlalchemy import Column, Integer, String, DateTime, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime, timezone

class ScrapeCache(Base):
    __tablename__ = "scrape_cache"
    __table_args__ = (
        UniqueConstraint("letterboxd_user", "year", "watched_month", name="uq_scrape_cache_user_year_month"),
    )

    id = Column(Integer, primary_key=True)
    letterboxd_user = Column(String, nullable=False, index=True)
    year = Column(Integer, nullable=False, index=True)
    watched_month = Column(Integer, nullable=True, index=True)
    is_complete = Column(Integer, nullable=False, default=0, index=True)
    scraped_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    movie_count = Column(Integer)

    watched_movies = relationship(
        "UserWatchedMovie",
        back_populates="scrape",
        cascade="all, delete-orphan",
    )