# LeTierBoxd

LeTierBoxd is a small full-stack experiment for turning Letterboxd data into a personal film tier list. It is primarily a project to explore data ingestion, external API enrichment, streaming responses, browser state, and a fairly opinionated interactive UI.

It is not intended to be a general-purpose Letterboxd replacement or a polished platform. The README is mostly here to explain how the pieces fit together.

## Architecture

```text
Letterboxd ZIP or public list URL
              |
              v
      FastAPI ingestion endpoint
              |
              v
  parse and normalize film records
              |
              v
       TMDb metadata lookup
              |
              v
   SQLite/PostgreSQL cache and models
              |
              v
       NDJSON response stream
              |
              v
        React tier board UI
```

The application has two deliberately separate parts:

- `backend/` owns ingestion, parsing, TMDb lookups, persistence, caching, share links, and Film Mail.
- `frontend/` owns navigation, board state, templates, drag-and-drop interactions, browser persistence, image export, and API calls.

The frontend does not talk directly to Letterboxd or TMDb. It calls the backend through `/api`; the Vite development server proxies that path to the local FastAPI server.

## Backend

The backend is a FastAPI application using SQLAlchemy. Run it from inside `backend/`, because the current imports assume that directory is on Python's import path.

### Request flow

1. The frontend sends either a Letterboxd ZIP upload or a public list URL to `POST /api/tierlist`.
2. `backend/services/letterboxd.py` parses the source and normalizes film records.
3. `backend/routers/tierlist.py` checks the scrape cache before doing external work.
4. Missing films are resolved through TMDb in `backend/services/tmdb.py`.
5. SQLAlchemy models store movies, scrape metadata, watched entries, and share links.
6. The router emits metadata and resolved movies as newline-delimited JSON, allowing the board to fill progressively.

The `/health` endpoint is intentionally small and is used as a basic process check. `main.py` also performs lightweight table setup and compatibility checks at startup.

### Backend modules

```text
backend/main.py                 FastAPI app, CORS, startup setup, health endpoint
backend/database.py             SQLAlchemy engine, sessions, and database selection
backend/routers/tierlist.py     Import, streaming, cache, and share-link endpoints
backend/routers/film_mail.py    Film Mail/Postboxd endpoints and rate limiting
backend/services/letterboxd.py  Letterboxd ZIP/list parsing and normalization
backend/services/tmdb.py        TMDb search and poster metadata requests
backend/services/cache.py       Scrape/movie cache operations
backend/services/maintenance.py Repair and normalization routines
backend/models/                 SQLAlchemy table definitions
backend/scripts/                One-off inspection, sync, cleanup, and backfill tools
```

The default database is local SQLite. A PostgreSQL URL can be supplied with `DATABASE_URL`; connection pooling is configured in `database.py` for non-SQLite databases.

### Database tables

The backend uses six SQLAlchemy tables. There is deliberately no accounts table: the current app identifies import sources with a Letterboxd username, and identifies Film Mail viewers with a browser-generated viewer key.

```mermaid
erDiagram
       MOVIES ||--o{ USER_WATCHED_MOVIES : "appears in"
       SCRAPE_CACHE ||--o{ USER_WATCHED_MOVIES : "contains"
       MOVIES ||--o{ FILM_MAIL_RECOMMENDATIONS : "recommended movie"
       FILM_MAIL_RECOMMENDATIONS ||--o{ FILM_MAIL_IMPRESSIONS : "shown to"

       MOVIES {
              int id PK
              int tmdb_id UK
              string title
              int release_year
              string poster_path
              datetime tmdb_fetched_at
       }

       SCRAPE_CACHE {
              int id PK
              string letterboxd_user
              int year
              int watched_month
              int is_complete
              datetime scraped_at
              int movie_count
       }

       USER_WATCHED_MOVIES {
              int id PK
              int scrape_cache_id FK
              int movie_id FK
              string watched_date
              int watched_month
              decimal user_rating
       }

       SHARE_LINKS {
              int id PK
              string code UK
              text payload_json
              datetime created_at
       }

       FILM_MAIL_RECOMMENDATIONS {
              int id PK
              string sender_user
              int period_year
              int period_month
              int movie_tmdb_id FK
              string message
              int shown_count
              datetime last_shown_at
              datetime created_at
              datetime updated_at
       }

       FILM_MAIL_IMPRESSIONS {
              int id PK
              int recommendation_id FK
              string viewer_key
              string viewer_user
              int viewer_period_year
              int viewer_period_month
              datetime viewed_at
              string surface
       }
```

| Table | Responsibility | Important constraints or notes |
| --- | --- | --- |
| `movies` | Canonical film metadata from TMDb. | `tmdb_id` is unique so different imports reuse the same film record. |
| `scrape_cache` | One imported source and time period. | Unique per `letterboxd_user`, `year`, and `watched_month`; `is_complete` allows interrupted imports to resume. |
| `user_watched_movies` | The films found in one import, including watch date and rating. | Joins `scrape_cache` to `movies`; repeated watches can be represented as separate rows. |
| `share_links` | Server-side board snapshots for short share URLs. | Stores compressed JSON in `payload_json`; it is not linked to a user account and old records are pruned. |
| `film_mail_recommendations` | A film and short message passed forward for a year/month period. | References `movies.tmdb_id`; one recommendation slot per sender and period. |
| `film_mail_impressions` | Records that a recommendation was shown to a viewer. | A recommendation can only be recorded once per `viewer_key`. |

The main import path is therefore `scrape_cache -> user_watched_movies -> movies`. The board itself is not stored as normalized rows: the frontend owns the live tier arrangement and only serializes it into a `share_links` snapshot when the user shares it.

## Frontend

The frontend is a React 19 application built with Vite. `App.jsx` currently acts as the application shell and coordinates the main screens:

```text
home -> template selection -> tierbox
                         \-> shared board loading
```

Important frontend boundaries:

- `src/lib/api.js` is the HTTP boundary and parses the backend's NDJSON stream.
- `src/store/tierStore.js` owns the board's tier list, movie placement, loading state, and errors.
- `src/components/TierBoard/` contains the board, rows, posters, and unranked pool.
- `src/components/FilmMail/` and `CommunityMailbox.jsx` contain the recommendation flow.
- `src/App.jsx` owns screen transitions, browser persistence, share-link state, export-file storage, and orchestration between components.
- `src/App.css` and `src/index.css` provide the global visual layer; much of the component styling uses Tailwind utility classes.

### Browser-side state

The current board is saved in `localStorage`. The uploaded export file is kept in IndexedDB so a refresh can continue the current workflow. Share links are stored server-side as compressed JSON snapshots and are loaded by a short code.

This split is intentional: a board can be resumed locally without an account, while a board that needs to be shared gets a server-backed snapshot.

## External Services

- **TMDb** supplies film matching, release years, and poster paths. The API key is read from `TMDB_API_KEY`.
- **Letterboxd** supplies the user's export or public list data. The app does not use Letterboxd account authentication.
- **Vercel** can host the static frontend. The FastAPI backend remains a separate deployment.

## Local Development

The minimum local setup is:

```powershell
# Terminal 1
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000

# Terminal 2
cd frontend
npm install
npm run dev
```

Create `backend/.env` with a TMDb key:

```dotenv
TMDB_API_KEY=replace-with-your-tmdb-key
```

The frontend normally runs at `http://localhost:5173`, and Vite proxies `/api` to `http://127.0.0.1:8000`. Set `VITE_API_BASE_URL` when the API is hosted elsewhere.

Useful checks:

```powershell
cd frontend
npm run lint
npm run build

cd ..
python -m compileall -q backend
```

There is currently no backend test suite. The most valuable manual check is an end-to-end import, followed by moving a film, exporting or sharing the board, and loading the resulting share link.

## Repository Hygiene

Commit source code, app assets, configuration, documentation, `frontend/package-lock.json`, and `backend/requirements.txt`.

Keep local-only data out of Git:

- `backend/.env` and API keys
- Letterboxd ZIP exports and extracted exports
- SQLite databases, backups, and WAL files
- Python virtual environments and `node_modules/`
- `backend/tmp/` and generated build output

The root `.gitignore` covers these patterns. One legacy file, `backend/letierboxd.db.bak`, is already tracked and should be reviewed separately before publishing the repository because ignore rules do not remove files that are already in Git history.

## Current Shape

This codebase favors a simple, direct structure over a large framework abstraction. Some responsibilities are still concentrated in `App.jsx` and `tierlist.py`, startup schema compatibility is handled pragmatically, and automated test coverage is limited. Those are useful context for anyone extending the project: preserve the existing boundaries where possible, but do not assume they are final.