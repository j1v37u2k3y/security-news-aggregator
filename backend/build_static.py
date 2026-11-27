"""
Standalone static-site data builder.

Fetches every enabled source once, then writes feeds.json and sources.json in the
shape the frontend reads. The GitHub Pages workflow runs this in place of the live
API server; it is the same fetch/normalize logic the server uses, wired to files
instead of HTTP responses.

    python build_static.py                 # writes to ../frontend/public/data
    python build_static.py --out ./out     # writes elsewhere
"""
import argparse
import asyncio
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

from cache import MAX_ITEMS, _recency_key
from fetcher import FetchResult, fetch_all_sources
from serialize import serialize_sources
from sources import SOURCES, FeedSource

logger = logging.getLogger(__name__)

# frontend/public/* is copied verbatim into the build output by Vite, so data
# written here is served at /data/*.json next to index.html.
DEFAULT_OUT_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public" / "data"


def _stats_from_results(results: dict[str, FetchResult], now_iso: str) -> dict[str, dict]:
    """Build per-source stats from a single fetch pass.

    A one-shot build has no earlier run to remember, so last_success is now for a
    successful fetch and None for a failed one.
    """
    return {
        sid: {
            "count": len(result.items),
            "undated_count": sum(1 for i in result.items if not i.get("published_at")),
            "last_refresh": now_iso,
            "last_success": now_iso if result.error is None else None,
            "error": result.error,
        }
        for sid, result in results.items()
    }


def build_feeds_payload(items: list[dict], generated_at: str) -> dict:
    """Order items newest-dated-first (undated last) and cap to MAX_ITEMS."""
    ordered = sorted(items, key=_recency_key)[:MAX_ITEMS]
    return {"generated_at": generated_at, "count": len(ordered), "items": ordered}


async def generate(sources: list[FeedSource]) -> tuple[dict, list[dict]]:
    """Fetch all sources and return the (feeds, sources) JSON payloads."""
    items, results = await fetch_all_sources(sources)
    now_iso = datetime.now(timezone.utc).isoformat()
    feeds = build_feeds_payload(items, now_iso)
    sources_payload = serialize_sources(sources, _stats_from_results(results, now_iso))
    return feeds, sources_payload


def write_output(out_dir: Path, feeds: dict, sources_payload: list[dict]) -> None:
    """Write feeds.json and sources.json into out_dir, creating it if needed."""
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "feeds.json").write_text(json.dumps(feeds, ensure_ascii=False), encoding="utf-8")
    (out_dir / "sources.json").write_text(json.dumps(sources_payload, ensure_ascii=False), encoding="utf-8")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
    parser = argparse.ArgumentParser(
        description="Fetch all sources and write static feeds.json + sources.json."
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help=f"Output directory (default: {DEFAULT_OUT_DIR})",
    )
    args = parser.parse_args()

    feeds, sources_payload = asyncio.run(generate(SOURCES))
    write_output(args.out, feeds, sources_payload)

    healthy = sum(1 for s in sources_payload if s["health"] == "ok")
    logger.info(
        "Wrote %d items from %d/%d healthy sources to %s",
        feeds["count"],
        healthy,
        len(sources_payload),
        args.out,
    )


if __name__ == "__main__":
    main()
