from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./letierboxd.db")

engine_kwargs = {
    "connect_args": {"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
    "pool_pre_ping": True,
}

if "sqlite" not in DATABASE_URL:
    engine_kwargs["pool_size"] = int(os.getenv("DATABASE_POOL_SIZE", "10"))
    engine_kwargs["max_overflow"] = int(os.getenv("DATABASE_MAX_OVERFLOW", "20"))
    engine_kwargs["pool_timeout"] = int(os.getenv("DATABASE_POOL_TIMEOUT", "30"))
    engine_kwargs["pool_recycle"] = 1800

engine = create_engine(
    DATABASE_URL,
    **engine_kwargs,
)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()