# Security News Aggregator

A security news aggregator with a FastAPI backend and React frontend. Pulls from 25+ sources across news, exploits, tools, threat intel, and community feeds.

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
├── main.py      — FastAPI app, routes, lifespan (background refresh loop)
├── sources.py   — 26 feed source definitions (derived from research files)
├── fetcher.py   — Async RSS/Atom + CISA KEV JSON fetching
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

Derived from `research/security-aggregator-sources.md` and `research/security-news-feeds.md`:

- **News** (9): THN, BleepingComputer, Krebs, Dark Reading, SecurityWeek, Ars Technica, Schneier, SANS ISC, CyberScoop
- **Exploits** (5): Exploit-DB, PacketStorm, ZDI, Full Disclosure, GitHub Advisories
- **Tools** (3): GitHub Trending Python/Go/Rust
- **Intel** (5): CISA KEV, Cisco Talos, Google Project Zero, CrowdStrike, Rapid7
- **Community** (3): HN Security, r/netsec, r/cybersecurity

## Configuration

Set `REFRESH_INTERVAL_MINUTES` env var (default: 15) to control background polling frequency.

## Tech Stack

- **Backend**: FastAPI, httpx, feedparser, APScheduler, Pydantic v2, uvicorn
- **Frontend**: React 18, TypeScript strict, Vite, Tailwind CSS v3
