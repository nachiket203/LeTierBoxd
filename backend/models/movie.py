from sqlalchemy import Column, Integer, String, Numeric, DateTime
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime, timezone

class Movie(Base):
    __tablename__ = "movies"

    id = Column(Integer, primary_key=True)
    tmdb_id = Column(Integer, unique=True, nullable=False, index=True)
    title = Column(String, nullable=False)
    release_year = Column(Integer)
    poster_path = Column(String)
    tmdb_fetched_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    watched_by = relationship(
        "UserWatchedMovie",
        back_populates="movie",
        cascade="all, delete-orphan",
    )