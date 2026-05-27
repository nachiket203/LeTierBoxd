import os
import logging
import time

from fastapi import FastAPI
from fastapi import Request
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
import models  # ensures all models are registered
from routers import tierlist

logging.basicConfig(level=logging.INFO)
logging.getLogger("letierboxd").setLevel(logging.INFO)

Base.metadata.create_all(bind=engine)  # creates tables if they don't exist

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


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    origin = request.headers.get("origin", "-")
    logger = logging.getLogger("letierboxd")
    logger.info(
        "REQ start method=%s path=%s origin=%s allowed=%s",
        request.method,
        request.url.path,
        origin,
        allowed_origins,
    )
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info(
        "REQ done method=%s path=%s status=%s origin=%s elapsed_ms=%.1f",
        request.method,
        request.url.path,
        response.status_code,
        origin,
        elapsed_ms,
    )
    return response

app.include_router(tierlist.router, prefix="/api")


# Startup maintenance (legacy scraping/repair) removed to keep backend focused
# on the upload-only flow.

@app.get("/health")
def health():
    return {"status": "ok"}