import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
import models  # ensures all models are registered
from routers import tierlist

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

app.include_router(tierlist.router, prefix="/api")


# Startup maintenance (legacy scraping/repair) removed to keep backend focused
# on the upload-only flow.

@app.get("/health")
def health():
    return {"status": "ok"}