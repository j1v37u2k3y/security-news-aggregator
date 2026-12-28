# Security News Aggregator

A security news aggregator with a React frontend served as a static GitHub Pages site. A scheduled GitHub Actions workflow fetches 23 sources across news, exploits, tools, threat intel, and community feeds and writes static JSON.

## Quick Start

### Backend
```bash
cd backend
pip install -r requirements.txt
python build_static.py   # fetch sources, write frontend/public/data/*.json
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
├── sources.py   — 23 feed source definitions
├── fetcher.py   — Async RSS/Atom, CISA KEV JSON, Hacker News (Algolia), OSV.dev fetching
├── serialize.py — Source + stats → JSON shape the static builder emits
├── cache.py     — In-memory feed cache with filtering + pagination
└── requirements.txt

frontend/
├── src/
│   ├── App.tsx               — Root state management, data loading
│   ├── types.ts              — Shared types + category metadata
│   ├── api.ts                — Typed API client
│   └── components/
│       ├── Header.tsx        — Sticky header, item/source counts, data age, reading settings
│       ├── FilterBar.tsx     — Category tabs, source dropdown, recency, search
│       ├── FeedCard.tsx      — Article card with severity/badges/CVE
│       ├── FeedGrid.tsx      — Responsive grid + skeleton loaders
│       └── SidePanel.tsx     — Left sidebar source list (lg+ screens)
```

## Sources

- **News** (10): THN, BleepingComputer, Krebs, Dark Reading, SecurityWeek, Ars Technica, Schneier, SANS ISC, CyberScoop, Help Net Security
- **Exploits** (4): Exploit-DB, ZDI, Full Disclosure, OSV Security Advisories
- **Tools** (3): GitHub Trending Python/Go/Rust
- **Intel** (5): CISA KEV, Cisco Talos, Google Project Zero, CrowdStrike, Rapid7
- **Community** (1): Hacker News Security (Algolia API)

## Tech Stack

- **Backend / fetcher**: Python 3.13, httpx, feedparser
- **Frontend**: React 19, TypeScript strict, Vite, Tailwind CSS v3
