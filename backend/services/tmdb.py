import asyncio
import httpx
from typing import Optional, Dict, Any
from config import TMDB_API_KEY, TMDB_BASE_URL

# Retry configuration for transient TMDb/network errors
MAX_RETRIES = 3
INITIAL_BACKOFF_SECONDS = 1
REQUEST_TIMEOUT_SECONDS = 15


async def search_movie(title: str, year: int) -> Optional[Dict[str, Any]]:
    """Search TMDb for a movie by title and year. Returns first result or None.

    Retries on transient network errors with exponential backoff. Returns None
    on non-200 responses or when no results are found.
    """
    params = {
        "api_key": TMDB_API_KEY,
        "query": title,
        "year": year,
        "include_adult": False,
    }

    backoff = INITIAL_BACKOFF_SECONDS
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(f"{TMDB_BASE_URL}/search/movie", params=params, timeout=REQUEST_TIMEOUT_SECONDS)

            if resp.status_code != 200:
                return None

            results = resp.json().get("results", [])
            return results[0] if results else None

        except (httpx.ConnectTimeout, httpx.ReadTimeout, httpx.NetworkError, httpx.HTTPError):
            if attempt == MAX_RETRIES:
                raise
            await asyncio.sleep(backoff)
            backoff *= 2

        except Exception:
            # Let callers handle unexpected exceptions; re-raise to preserve stack.
            raise


def poster_url(poster_path: Optional[str], size: str = "w185") -> Optional[str]:
    """Build a full TMDb poster URL from a relative path."""
    if not poster_path:
        return None
    return f"https://image.tmdb.org/t/p/{size}{poster_path}"