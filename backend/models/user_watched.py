from sqlalchemy import Column, Integer, String, Numeric, Date, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class UserWatchedMovie(Base):
    __tablename__ = "user_watched_movies"

    id = Column(Integer, primary_key=True)
    scrape_cache_id = Column(Integer, ForeignKey("scrape_cache.id"), nullable=False)
    movie_id = Column(Integer, ForeignKey("movies.id"), nullable=False)
    watched_date = Column(String)
    watched_month = Column(Integer, nullable=True)
    user_rating = Column(Numeric(2, 1))

    scrape = relationship("ScrapeCache", back_populates="watched_movies")
    movie = relationship("Movie", back_populates="watched_by")