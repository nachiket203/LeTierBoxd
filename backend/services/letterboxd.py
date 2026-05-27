import csv
import io
import logging
import re
import zipfile
from datetime import date, datetime
from typing import List, Dict, Optional, Tuple, Any

from openpyxl import load_workbook

logger = logging.getLogger("letierboxd")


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

        target = diary_candidates[0] if diary_candidates else candidates[0]
        logger.info("Using diary file %s from uploaded zip", target.filename)

        with archive.open(target) as handle:
            return handle.read()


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


def _parse_csv_text(csv_text: str, year_filter: Optional[int] = None) -> List[Dict[str, Any]]:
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

        films_with_sort.append((watched_date_value or date.min, {
            "title": title,
            "film_year": film_year,
            "watched_date": watched_date,
            "user_rating": float(user_rating) if user_rating else None,
        }))

    films_with_sort.sort(key=lambda item: item[0])
    return [film for _, film in films_with_sort]


def _parse_excel_workbook(file_bytes: bytes, year_filter: Optional[int] = None) -> List[Dict[str, Any]]:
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

        films_with_sort.append((watched_date_value or date.min, {
            "title": title,
            "film_year": film_year,
            "watched_date": watched_date,
            "user_rating": float(rating_value) if rating_value not in (None, "") else None,
        }))

    films_with_sort.sort(key=lambda item: item[0])
    return [film for _, film in films_with_sort]


def parse_uploaded_letterboxd_export(file_bytes: bytes, filename: Optional[str] = None, year: Optional[int] = None) -> List[Dict[str, Any]]:
    """Parse a Letterboxd diary workbook from a zip or xlsx upload into film dicts."""
    year_filter = year
    films: List[Dict[str, Any]] = []

    logger.info("Parsing uploaded Letterboxd export: filename=%s, year_filter=%s", filename, year_filter)

    lower_name = filename.lower() if filename else ""
    if lower_name.endswith(".zip"):
        extracted_bytes = _extract_diary_workbook_from_zip(file_bytes)
        if extracted_bytes[:2] == b"PK":
            films.extend(_parse_excel_workbook(extracted_bytes, year_filter))
        else:
            films.extend(_parse_csv_text(extracted_bytes.decode("utf-8-sig", errors="ignore"), year_filter))
    elif lower_name.endswith((".xlsx", ".xlsm")):
        films.extend(_parse_excel_workbook(file_bytes, year_filter))
    elif lower_name.endswith(".csv"):
        films.extend(_parse_csv_text(file_bytes.decode("utf-8-sig", errors="ignore"), year_filter))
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
