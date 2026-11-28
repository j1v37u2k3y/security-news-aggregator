# SecFeed — Security News Aggregator

A static security-news reader that pulls from 23 sources across news, exploits,
tools, threat intelligence, and community feeds. A scheduled GitHub Actions
workflow fetches every source, writes static JSON, builds the React frontend, and
publishes the result to GitHub Pages — so the live site is just static files, with
no server to run or maintain.

## Features

- **23 curated sources** — The Hacker News, BleepingComputer, Krebs on Security,
  Dark Reading, Exploit-DB, Zero Day Initiative, CISA KEV, OSV.dev advisories,
  and more
- **5 feed categories** — News, Exploits, Tools, Intel, Community
- **Filtering & search** — Filter by category, source, recency, or keyword
- **CVE tracking** — CVE badges on any item that mentions a CVE ID; actively
  exploited vulnerabilities flagged from CISA KEV
- **Per-source health** — each source shows whether its last fetch succeeded,
  returned nothing, or failed
- **Dark theme** — built for security professionals

## How it works

```
GitHub Actions (every ~20 min + manual dispatch)
  └─ backend/build_static.py   fetch all sources → frontend/public/data/*.json
  └─ npm run build             bundle the React app, copying the JSON into dist/
  └─ deploy-pages              publish dist/ to GitHub Pages
```

The frontend is a plain single-page app. On load it fetches the pre-built
`data/feeds.json` and `data/sources.json`, then filters and paginates them in the
browser. There is no live API in production; new data appears when the next
scheduled build publishes.

## Run it locally

**Requirements:** Python 3.13 (not 3.14 — pydantic-core doesn't support it yet),
Node.js 18+.

### Static site (matches production)

```bash
# 1. Fetch the feeds and write the static JSON the frontend reads
cd backend
python3.13 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python build_static.py            # writes frontend/public/data/*.json

# 2. Run the frontend against that data
cd ../frontend
npm install
npm run dev                       # dev server on http://localhost:5173
# or: npm run build && npm run preview   # serve the production build
```

Or run both steps with `./start.sh` from the repo root.

### Optional: live API server (for development)

The backend can also run as a FastAPI server that refreshes feeds on a timer and
serves them over `/api/*`. This is a development convenience; the published site
does not use it.

```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

## Sources

| Category  | Count | Examples                                                        |
|-----------|-------|-----------------------------------------------------------------|
| News      | 10    | THN, BleepingComputer, Krebs, Dark Reading, Schneier            |
| Exploits  | 4     | Exploit-DB, Zero Day Initiative, Full Disclosure, OSV.dev       |
| Tools     | 3     | GitHub Trending (Python, Go, Rust)                              |
| Intel     | 5     | CISA KEV, Cisco Talos, Google Project Zero, CrowdStrike, Rapid7 |
| Community | 1     | Hacker News (security stories via the Algolia API)              |

Hacker News uses the first-party [Algolia search API](https://hn.algolia.com/api),
and OSS package advisories come from [OSV.dev](https://osv.dev/) (replacing the
retired GitHub Advisories Atom feed).

## Deploying your own copy

1. Fork the repository.
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Run the **Deploy to GitHub Pages** workflow (it also runs on a schedule).

To serve from a custom domain, configure it under Settings → Pages; the build
uses relative asset paths, so it works at a domain root or a project subpath.

## Configuration

| Env Var                    | Default | Where            | Description                               |
|----------------------------|---------|------------------|-------------------------------------------|
| `REFRESH_INTERVAL_MINUTES` | `15`    | live API server  | Background poll frequency (dev server only) |

The published site's refresh cadence is controlled by the workflow schedule in
`.github/workflows/pages.yml`, not this variable.

## Tech Stack

- **Backend / fetcher:** Python 3.13, httpx, feedparser, Pydantic v2 (FastAPI for
  the optional dev server)
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS v3
- **CI/CD:** GitHub Actions + GitHub Pages

## License

[MIT](LICENSE)
