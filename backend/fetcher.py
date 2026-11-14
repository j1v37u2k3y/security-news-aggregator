"""
Feed fetching logic: RSS/Atom, Reddit, CISA KEV JSON, and Hacker News.
"""
import hashlib
import logging
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any

import feedparser
import httpx

from sources import FeedSource

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": "SecurityNewsAggregator/1.0 (personal research tool; +https://github.com/)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
}

TIMEOUT = httpx.Timeout(15.0, connect=5.0)


def _make_id(source_id: str, url: str) -> str:
    """Stable deterministic ID for a feed item."""
    raw = f"{source_id}:{url}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _parse_date(date_str: str | None) -> str:
    """Parse various date formats to ISO 8601 UTC string."""
    if not date_str:
        return datetime.now(timezone.utc).isoformat()
    try:
        dt = parsedate_to_datetime(date_str)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d"):
            try:
                dt = datetime.strptime(date_str.strip(), fmt)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                return dt.astimezone(timezone.utc).isoformat()
            except ValueError:
                continue
    except Exception:
        pass
    return datetime.now(timezone.utc).isoformat()


def _struct_time_to_iso(t: Any) -> str:
    """Convert feedparser struct_time to ISO string."""
    if t is None:
        return datetime.now(timezone.utc).isoformat()
    try:
        dt = datetime(*t[:6], tzinfo=timezone.utc)
        return dt.isoformat()
    except Exception:
        return datetime.now(timezone.utc).isoformat()


def _strip_html(text: str | None) -> str:
    """Naive HTML tag stripper for summaries."""
    if not text:
        return ""
    import re
    clean = re.sub(r"<[^>]+>", " ", text)
    clean = re.sub(r"\s+", " ", clean).strip()
    return clean[:500]


async def fetch_rss(source: FeedSource, client: httpx.AsyncClient) -> list[dict]:
    """Fetch and parse an RSS/Atom feed. Returns list of raw item dicts."""
    items: list[dict] = []
    try:
        resp = await client.get(source.feed_url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        parsed = feedparser.parse(resp.text)
        for entry in parsed.entries:
            link = entry.get("link") or entry.get("id", "")
            if not link:
                continue
            title = entry.get("title", "Untitled")
            summary_raw = (
                entry.get("summary")
                or entry.get("description")
                or entry.get("content", [{}])[0].get("value", "")
                if entry.get("content")
                else entry.get("summary", "")
            )
            pub = _struct_time_to_iso(entry.get("published_parsed") or entry.get("updated_parsed"))
            items.append(
                {
                    "id": _make_id(source.id, link),
                    "title": title,
                    "url": link,
                    "source": source.name,
                    "source_id": source.id,
                    "category": source.category,
                    "published_at": pub,
                    "summary": _strip_html(summary_raw),
                    "tags": list(source.tags),
                    "severity": None,
                    "is_actively_exploited": False,
                    "has_poc": source.category == "exploits",
                }
            )
    except Exception as exc:
        logger.warning("Failed to fetch %s (%s): %s", source.name, source.feed_url, exc)
    return items


async def fetch_cisa_kev(source: FeedSource, client: httpx.AsyncClient) -> list[dict]:
    """Fetch CISA Known Exploited Vulnerabilities catalog."""
    items: list[dict] = []
    try:
        resp = await client.get(source.feed_url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        data = resp.json()
        vulns = data.get("vulnerabilities", [])
        # Sort by dateAdded descending, take latest 50
        vulns_sorted = sorted(vulns, key=lambda v: v.get("dateAdded", ""), reverse=True)[:50]
        for v in vulns_sorted:
            cve_id = v.get("cveID", "")
            title = f"{cve_id} — {v.get('vendorProject', '')} {v.get('product', '')} — {v.get('vulnerabilityName', '')}"
            url = f"https://www.cisa.gov/known-exploited-vulnerabilities-catalog"
            if cve_id:
                url = f"https://nvd.nist.gov/vuln/detail/{cve_id}"
            items.append(
                {
                    "id": _make_id(source.id, cve_id or title),
                    "title": title.strip(),
                    "url": url,
                    "source": source.name,
                    "source_id": source.id,
                    "category": source.category,
                    "published_at": _parse_date(v.get("dateAdded")),
                    "summary": v.get("shortDescription", ""),
                    "tags": ["cve", "actively-exploited", "cisa-kev"] + list(source.tags),
                    "severity": "critical",
                    "is_actively_exploited": True,
                    "has_poc": False,
                    "cve_id": cve_id,
                    "required_action": v.get("requiredAction", ""),
                }
            )
    except Exception as exc:
        logger.warning("Failed to fetch CISA KEV: %s", exc)
    return items


async def fetch_source(source: FeedSource, client: httpx.AsyncClient) -> list[dict]:
    """Dispatch to the right fetcher based on feed type."""
    if source.feed_type == "json" and source.id == "cisa-kev":
        return await fetch_cisa_kev(source, client)
    else:
        # RSS, Atom, Reddit RSS — all go through feedparser
        return await fetch_rss(source, client)


async def fetch_all_sources(sources: list[FeedSource]) -> list[dict]:
    """Fetch all sources concurrently. Returns merged list of items."""
    async with httpx.AsyncClient() as client:
        import asyncio

        tasks = [fetch_source(s, client) for s in sources if s.enabled]
        results = await asyncio.gather(*tasks, return_exceptions=True)

    merged: list[dict] = []
    for r in results:
        if isinstance(r, Exception):
            logger.error("Fetch task failed: %s", r)
        elif isinstance(r, list):
            merged.extend(r)

    # Deduplicate by id, keeping first occurrence
    seen: set[str] = set()
    deduped: list[dict] = []
    for item in merged:
        if item["id"] not in seen:
            seen.add(item["id"])
            deduped.append(item)

    return deduped
