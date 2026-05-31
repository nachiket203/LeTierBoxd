import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
import models  # ensures all models are registered
from routers import tierlist, film_mail

Base.metadata.create_all(bind=engine)  # creates tables if they don't exist


def _ensure_watched_month_column():
    try:
        # Add watched_month column if it does not exist. Works for SQLite and Postgres.
        from sqlalchemy import text

        with engine.connect() as conn:
            dialect = engine.dialect.name if hasattr(engine, 'dialect') else ''
            if dialect == 'sqlite':
                res = conn.execute(text("PRAGMA table_info('user_watched_movies')"))
                cols = [row[1] for row in res.fetchall()]
                if 'watched_month' not in cols:
                    conn.execute(text('ALTER TABLE user_watched_movies ADD COLUMN watched_month INTEGER'))
                # Ensure scrape_cache has watched_month and a uniqueness index for user/year/month
                res = conn.execute(text("PRAGMA table_info('scrape_cache')"))
                cols = [row[1] for row in res.fetchall()]
                if 'watched_month' not in cols:
                    conn.execute(text('ALTER TABLE scrape_cache ADD COLUMN watched_month INTEGER'))
                if 'is_complete' not in cols:
                    conn.execute(text('ALTER TABLE scrape_cache ADD COLUMN is_complete INTEGER DEFAULT 0'))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_scrape_cache_user_year_month ON scrape_cache(letterboxd_user, year, watched_month)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_scrape_cache_complete ON scrape_cache(is_complete)"))
            else:
                res = conn.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_watched_movies'"))
                cols = [row[0] for row in res.fetchall()]
                if 'watched_month' not in cols:
                    conn.execute(text('ALTER TABLE user_watched_movies ADD COLUMN watched_month integer'))
                # For Postgres ensure scrape_cache.watched_month and unique constraint
                res = conn.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name = 'scrape_cache'"))
                cols = [row[0] for row in res.fetchall()]
                if 'watched_month' not in cols:
                    conn.execute(text('ALTER TABLE scrape_cache ADD COLUMN watched_month integer'))
                if 'is_complete' not in cols:
                    conn.execute(text('ALTER TABLE scrape_cache ADD COLUMN is_complete integer DEFAULT 0'))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_scrape_cache_user_year_month ON scrape_cache(letterboxd_user, year, watched_month)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_scrape_cache_complete ON scrape_cache(is_complete)"))
    except Exception:
        # best-effort only; if this fails in production the column can be added via migrations
        pass


_ensure_watched_month_column()

app = FastAPI(title="Letierboxd API")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "BACKEND_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tierlist.router, prefix="/api")
app.include_router(film_mail.router, prefix="/api")


# Startup maintenance (legacy scraping/repair) removed to keep backend focused
# on the upload-only flow.

@app.get("/health")
def health():
    return {"status": "ok"}