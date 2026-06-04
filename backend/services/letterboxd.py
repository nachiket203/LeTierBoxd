import csv
import io
import logging
import re
import zipfile
from datetime import date, datetime
from html import unescape
from urllib.parse import urljoin, urlparse
from typing import List, Dict, Optional, Tuple, Any

import httpx
from openpyxl import load_workbook

logger = logging.getLogger("letierboxd")

LETTERBOXD_LIST_ITEM_PATTERN = re.compile(
    r'data-item-name="(?P<name>[^"]+)".*?data-item-link="(?P<link>/film/[^"]+/)"',
    re.DOTALL,
)
LETTERBOXD_NEXT_LINK_PATTERN = re.compile(r'<a[^>]+class="next"[^>]+href="(?P<href>[^"]+)"', re.DOTALL)
LETTERBOXD_LIST_TITLE_PATTERN = re.compile(
    r'<meta[^>]+property="og:title"[^>]+content="(?P<content>[^"]+)"',
    re.IGNORECASE,
)
LETTERBOXD_PAGE_TITLE_PATTERN = re.compile(r'<title>(?P<content>[^<]+)</title>', re.IGNORECASE)


def _extract_diary_workbook_from_zip(file_bytes: bytes) -> bytes:
    with zipfile.ZipFile(io.BytesIO(file_bytes)) as archive:
        candidates = [
            entry
            for entry in archive.infolist()
            if not entry.is_dir() and entry.filename.lower().endswith((".xlsx", ".xlsm", ".csv"))
        ]

        if not candidates:
            raise ValueError("The uploaded zip does not contain a diary file.")

        diary_candidates = [
            entry
            for entry in candidates
            if "diary" in entry.filename.lower()
        ]

        # target = diary_candidates[0] if diary_candidates else candidates[0]
        # logger.info("Using diary file %s from uploaded zip", target.filename)

        # with archive.open(target) as handle:
        #     return handle.read()
        target = diary_candidates[0] if diary_candidates else candidates[0]
        logger.info("Using diary file %s from uploaded zip", target.filename)

        # ZIP BOMB PROTECTION: Check uncompressed size before extracting (Cap at 15MB)
        MAX_UNCOMPRESSED_SIZE = 15 * 1024 * 1024
        if target.file_size > MAX_UNCOMPRESSED_SIZE:
            raise ValueError("The diary file inside the zip is too large.")

        with archive.open(target) as handle:
            # Pass the limit into read() as a secondary fail-safe
            return handle.read(MAX_UNCOMPRESSED_SIZE)


def _extract_film_year_and_title(raw_name: str) -> tuple[str, Optional[int]]:
    cleaned = unescape(raw_name).strip()
    match = re.match(r"^(?P<title>.+?)\s*\((?P<year>(19|20)\d{2})\)$", cleaned)
    if match:
        return match.group("title").strip(), int(match.group("year"))

    return cleaned, None


def _normalize_letterboxd_list_url(list_url: str) -> str:
    parsed = urlparse(list_url.strip())
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Please provide a valid https Letterboxd list URL.")

    host = parsed.netloc.lower()
    if host not in {"letterboxd.com", "www.letterboxd.com"}:
        raise ValueError("Please provide a Letterboxd list URL from letterboxd.com.")

    if "/list/" not in parsed.path:
        raise ValueError("Please provide a Letterboxd list URL.")

    path_parts = [part for part in parsed.path.split("/") if part]
    if len(path_parts) >= 2 and path_parts[-2] == "page" and path_parts[-1].isdigit():
        path_parts = path_parts[:-2]
    if path_parts and path_parts[-1] == "detail":
        path_parts = path_parts[:-1]

    canonical_path = "/" + "/".join(path_parts) + "/"
    return f"https://letterboxd.com{canonical_path}"


def normalize_letterboxd_list_source_name(list_url: str) -> str:
    canonical_url = _normalize_letterboxd_list_url(list_url)
    parsed = urlparse(canonical_url)
    path_parts = [part for part in parsed.path.split("/") if part]
    if len(path_parts) >= 3 and path_parts[1] == "list":
        owner = path_parts[0]
        slug = path_parts[2]
        return f"letterboxd-list-{owner}-{slug}".lower()

    return "letterboxd-list-" + "-".join(path_parts).lower()


def _extract_letterboxd_list_title(html: str) -> str:
    for pattern in (LETTERBOXD_LIST_TITLE_PATTERN, LETTERBOXD_PAGE_TITLE_PATTERN):
        match = pattern.search(html)
        if not match:
            continue

        title = unescape(match.group("content")).strip()
        title = re.sub(r"\s*[-–—|]\s*Letterboxd(?:\s*\(.*\))?$", "", title, flags=re.IGNORECASE)
        title = re.sub(r"\s*\|\s*Letterboxd(?:\s*\(.*\))?$", "", title, flags=re.IGNORECASE)
        title = re.sub(r"\s*\(Letterboxd\)$", "", title, flags=re.IGNORECASE)
        return title.strip() or "Letterboxd List"

    return "Letterboxd List"


async def parse_letterboxd_list_url(list_url: str, max_pages: int = 20) -> Tuple[List[Dict[str, Any]], str]:
    """Parse a public Letterboxd list page into film dicts, following pagination."""
    start_url = _normalize_letterboxd_list_url(list_url)
    films: List[Dict[str, Any]] = []
    seen: set[tuple[str, Optional[int]]] = set()
    visited_urls: set[str] = set()
    list_title = "Letterboxd List"

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
        )
    }

    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=20) as client:
        current_url = start_url
        for _ in range(max_pages):
            if current_url in visited_urls:
                break

            visited_urls.add(current_url)
            logger.info("Fetching Letterboxd list page: %s", current_url)
            response = await client.get(current_url)
            response.raise_for_status()
            html = response.text

            if current_url == start_url:
                list_title = _extract_letterboxd_list_title(html)

            for match in LETTERBOXD_LIST_ITEM_PATTERN.finditer(html):
                raw_name = match.group("name")
                title, film_year = _extract_film_year_and_title(raw_name)
                key = (title, film_year)
                if key in seen:
                    continue

                seen.add(key)
                films.append(
                    {
                        "title": title,
                        "film_year": film_year,
                        "watched_date": None,
                        "user_rating": None,
                    }
                )

            next_match = LETTERBOXD_NEXT_LINK_PATTERN.search(html)
            if not next_match:
                break

            current_url = urljoin(current_url, next_match.group("href"))

    logger.info("Parsed %s unique films from Letterboxd list url=%s", len(films), start_url)
    return films, list_title


def _normalize_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", value.lower())


def _first_value(row: Dict[str, str], candidates: List[str]) -> Optional[str]:
    normalized_row = {_normalize_key(key): (value or "").strip() for key, value in row.items() if key}

    for candidate in candidates:
        value = normalized_row.get(_normalize_key(candidate))
        if value:
            return value

    return None


def _parse_year(value: Optional[str]) -> Optional[int]:
    if not value:
        return None

    match = re.search(r"\b(19|20)\d{2}\b", value)
    if match:
        return int(match.group(0))

    cleaned = re.sub(r"[^0-9]", "", value)
    if len(cleaned) >= 4 and cleaned[:4].isdigit():
        return int(cleaned[:4])

    return None


def _coerce_date(value) -> Optional[date]:
    if isinstance(value, datetime):
        return value.date()

    if isinstance(value, date):
        return value

    if not value:
        return None

    text = str(value).strip()
    for pattern in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(text, pattern).date()
        except ValueError:
            continue

    match = re.search(r"\b(19|20)\d{2}\b", text)
    if match:
        return date(int(match.group(0)), 1, 1)

    return None


def _parse_csv_text(
    csv_text: str,
    year_filter: Optional[int] = None,
    release_year_filter: Optional[int] = None,
    watched_month_filter: Optional[int] = None,
) -> List[Dict[str, Any]]:
    films_with_sort: List[Tuple] = []
    reader = csv.DictReader(io.StringIO(csv_text))

    for row in reader:
        title = _first_value(row, ["title", "film title", "film_title", "name"])
        if not title:
            continue

        watched_date_value = _coerce_date(_first_value(row, ["watched date", "watched_date", "watcheddate", "watched", "date"]))
        watched_date = watched_date_value.isoformat() if watched_date_value else None
        film_year = _parse_year(
            _first_value(row, ["film year", "film_year", "year", "release year", "release_year"])
        )
        user_rating = _first_value(row, ["member rating", "member_rating", "rating", "user rating", "user_rating"])

        if year_filter and watched_date_value and watched_date_value.year != year_filter:
            continue

        if watched_month_filter is not None and watched_date_value and watched_date_value.month != watched_month_filter:
            continue

        if release_year_filter is not None and film_year != release_year_filter:
            continue

        films_with_sort.append((watched_date_value or date.min, {
            "title": title,
            "film_year": film_year,
            "watched_date": watched_date,
            "user_rating": float(user_rating) if user_rating else None,
        }))

    films_with_sort.sort(key=lambda item: item[0])
    return [film for _, film in films_with_sort]


def _parse_excel_workbook(
    file_bytes: bytes,
    year_filter: Optional[int] = None,
    release_year_filter: Optional[int] = None,
    watched_month_filter: Optional[int] = None,
) -> List[Dict[str, Any]]:
    workbook = load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)

    worksheet = None
    for sheet in workbook.worksheets:
        sheet_name = _normalize_key(sheet.title)
        if "diary" in sheet_name:
            worksheet = sheet
            break

    if worksheet is None:
        worksheet = workbook.active

    rows = worksheet.iter_rows(values_only=True)
    header_row = next(rows, None)
    if not header_row:
        return []

    headers = [_normalize_key(str(value)) if value is not None else "" for value in header_row]
    films_with_sort: List[Tuple] = []

    for row in rows:
        row_map = {
            headers[index]: (value if value is not None else "")
            for index, value in enumerate(row)
            if index < len(headers) and headers[index]
        }

        first_column_value = row[0] if row else None
        watched_day = _coerce_date(first_column_value)

        title = str(row_map.get("name") or row_map.get("title") or "").strip()
        if not title:
            continue

        watched_date_value = _coerce_date(
            row_map.get("watcheddate")
            or row_map.get("watched_date")
            or row_map.get("date")
            or first_column_value
        ) or watched_day
        watched_date = watched_date_value.isoformat() if watched_date_value else None
        film_year = _parse_year(str(row_map.get("year") or row_map.get("filmyear") or row_map.get("releaseyear") or "").strip())
        rating_value = row_map.get("letterboxdrating") or row_map.get("rating") or row_map.get("userrating")

        if year_filter and watched_date_value and watched_date_value.year != year_filter:
            continue

        if release_year_filter is not None and film_year != release_year_filter:
            continue

        if watched_month_filter is not None and watched_date_value and watched_date_value.month != watched_month_filter:
            continue

        films_with_sort.append((watched_date_value or date.min, {
            "title": title,
            "film_year": film_year,
            "watched_date": watched_date,
            "user_rating": float(rating_value) if rating_value not in (None, "") else None,
        }))

    films_with_sort.sort(key=lambda item: item[0])
    return [film for _, film in films_with_sort]


def parse_uploaded_letterboxd_export(
    file_bytes: bytes,
    filename: Optional[str] = None,
    year: Optional[int] = None,
    watched_month_filter: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Parse a Letterboxd diary workbook from a zip or xlsx upload into film dicts."""
    year_filter = year
    films: List[Dict[str, Any]] = []

    logger.info("Parsing uploaded Letterboxd export: filename=%s, year_filter=%s", filename, year_filter)

    lower_name = filename.lower() if filename else ""
    if lower_name.endswith(".zip"):
        extracted_bytes = _extract_diary_workbook_from_zip(file_bytes)
        if extracted_bytes[:2] == b"PK":
            films.extend(_parse_excel_workbook(extracted_bytes, year_filter, release_year_filter=None, watched_month_filter=watched_month_filter))
        else:
            films.extend(_parse_csv_text(extracted_bytes.decode("utf-8-sig", errors="ignore"), year_filter, release_year_filter=None, watched_month_filter=watched_month_filter))
    elif lower_name.endswith((".xlsx", ".xlsm")):
        films.extend(_parse_excel_workbook(file_bytes, year_filter, release_year_filter=None, watched_month_filter=watched_month_filter))
    elif lower_name.endswith(".csv"):
        films.extend(_parse_csv_text(file_bytes.decode("utf-8-sig", errors="ignore"), year_filter, release_year_filter=None, watched_month_filter=watched_month_filter))
    else:
        raise ValueError("Please upload the Letterboxd export zip or diary workbook.")

    deduped: List[Dict[str, Any]] = []
    seen: set[tuple] = set()
    for film in films:
        key = (film.get("title"), film.get("film_year"), film.get("watched_date"))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(film)

    logger.info("Parsed %s unique films from uploaded export", len(deduped))
    return deduped
