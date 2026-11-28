# Security News Aggregator

A security news aggregator with a React frontend served as a static GitHub Pages site. A scheduled GitHub Actions workflow fetches 23 sources across news, exploits, tools, threat intel, and community feeds and writes static JSON; a FastAPI backend remains as an optional local dev server.

## Quick Start

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev      # dev server on http://localhost:5173
npm run build    # production build
```

## Architecture

```
backend/
├── build_static.py — Standalone CI builder: writes feeds.json + sources.json
├── main.py      — Optional FastAPI dev server (routes, background refresh loop)
├── sources.py   — 23 feed source definitions
├── fetcher.py   — Async RSS/Atom, CISA KEV JSON, Hacker News (Algolia), OSV.dev fetching
├── serialize.py — Source + stats → JSON shape shared by the server and builder
├── cache.py     — In-memory feed cache with filtering + pagination
└── requirements.txt

frontend/
├── src/
│   ├── App.tsx               — Root state management, data loading
│   ├── types.ts              — Shared types + category metadata
│   ├── api.ts                — Typed API client
│   └── components/
│       ├── Header.tsx        — Sticky header, refresh controls, auto-refresh
│       ├── FilterBar.tsx     — Category tabs, source dropdown, recency, search
│       ├── FeedCard.tsx      — Article card with severity/badges/CVE
│       ├── FeedGrid.tsx      — Responsive grid + skeleton loaders
│       └── SidePanel.tsx     — Left sidebar source list (lg+ screens)
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/feeds` | Paginated feed items; supports `category`, `source_id`, `hours`, `search`, `offset`, `limit` |
| GET | `/api/sources` | All sources with item counts |
| GET | `/api/status` | Cache stats, refresh state |
| POST | `/api/refresh` | Trigger manual feed refresh |
| GET | `/api/health` | Health check |

## Sources

- **News** (10): THN, BleepingComputer, Krebs, Dark Reading, SecurityWeek, Ars Technica, Schneier, SANS ISC, CyberScoop, Help Net Security
- **Exploits** (4): Exploit-DB, ZDI, Full Disclosure, OSV Security Advisories
- **Tools** (3): GitHub Trending Python/Go/Rust
- **Intel** (5): CISA KEV, Cisco Talos, Google Project Zero, CrowdStrike, Rapid7
- **Community** (1): Hacker News Security (Algolia API)

## Configuration

Set `REFRESH_INTERVAL_MINUTES` env var (default: 15) to control background polling frequency.

## Tech Stack

- **Backend**: FastAPI, httpx, feedparser, Pydantic v2, uvicorn
- **Frontend**: React 19, TypeScript strict, Vite, Tailwind CSS v3
