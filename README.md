# SecFeed — Security News Aggregator

A self-hosted security news aggregator that pulls from 25+ sources across news, exploits, tools, threat intelligence,
and community feeds. FastAPI backend with a React frontend.

## Features

- **25+ curated sources** — The Hacker News, BleepingComputer, Krebs on Security, Dark Reading, Exploit-DB, CISA KEV,
  GitHub Advisories, r/netsec, and more
- **5 feed categories** — News, Exploits, Tools, Intel, Community
- **Filtering & search** — Filter by category, source, recency, or keyword
- **Auto-refresh** — Background polling every 15 minutes (configurable)
- **CVE tracking** — CVE badges on any item that mentions a CVE ID; actively exploited vulnerabilities flagged from CISA KEV
- **Dark theme** — Built for security professionals

## Quick Start

**Requirements:** Python 3.13 (not 3.14 — pydantic-core doesn't support it yet), Node.js 18+

### One command

```bash
./start.sh
```

This creates a Python venv automatically, installs deps, and starts both services.

### Manual setup

```bash
# Backend (API on port 8000)
cd backend
python3.13 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (dev server on port 5173)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

### Recreating the venv

If you hit build errors (e.g. wrong Python version), recreate the venv:

```bash
rm -rf backend/venv
./start.sh
```

## API

| Method | Path           | Description                                                                      |
|--------|----------------|----------------------------------------------------------------------------------|
| GET    | `/api/feeds`   | Paginated feed items with filtering (`category`, `source_id`, `hours`, `search`) |
| GET    | `/api/sources` | All sources with item counts and fetch health (`ok`/`empty`/`error`/`pending`)   |
| GET    | `/api/status`  | Cache stats and refresh state                                                    |
| POST   | `/api/refresh` | Trigger manual feed refresh                                                      |
| GET    | `/api/health`  | Health check                                                                     |

## Configuration

| Env Var                    | Default | Description                  |
|----------------------------|---------|------------------------------|
| `REFRESH_INTERVAL_MINUTES` | `15`    | Background polling frequency |

## Sources

| Category  | Count | Examples                                                         |
|-----------|-------|------------------------------------------------------------------|
| News      | 9     | THN, BleepingComputer, Krebs, Dark Reading, Schneier             |
| Exploits  | 5     | Exploit-DB, PacketStorm, ZDI, Full Disclosure, GitHub Advisories |
| Tools     | 3     | GitHub Trending (Python, Go, Rust)                               |
| Intel     | 5     | CISA KEV, Cisco Talos, Google Project Zero, CrowdStrike, Rapid7  |
| Community | 3     | Hacker News Security, r/netsec, r/cybersecurity                  |

## Tech Stack

- **Backend:** Python 3.13, FastAPI, httpx, feedparser, Pydantic v2
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS