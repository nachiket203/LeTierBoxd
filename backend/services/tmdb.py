import httpx
from typing import Optional, Dict, Any
from config import TMDB_API_KEY, TMDB_BASE_URL

async def search_movie(title: str, year: int) -> Optional[Dict[str, Any]]:
    """Search TMDb for a movie by title and year. Returns first result or None."""
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{TMDB_BASE_URL}/search/movie",
            params={
                "api_key": TMDB_API_KEY,
                "query": title,
                "year": year,
                "include_adult": False,
            },
            timeout=10,
        )

        if resp.status_code != 200:
            return None

        results = resp.json().get("results", [])
        return results[0] if results else None


def poster_url(poster_path: Optional[str], size: str = "w185") -> Optional[str]:
    """Build a full TMDb poster URL from a relative path."""
    if not poster_path:
        return None
    return f"https://image.tmdb.org/t/p/{size}{poster_path}"