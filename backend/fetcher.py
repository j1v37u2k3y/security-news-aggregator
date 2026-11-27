"""
Feed fetching logic: RSS/Atom, Reddit, CISA KEV JSON, and Hacker News.
"""
import asyncio
import hashlib
import html
import logging
import re
from dataclasses import dataclass, field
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


_CVE_RE = re.compile(r"CVE-\d{4}-\d+", re.IGNORECASE)


def _extract_cve_id(*texts: str | None) -> str | None:
    """Return the first CVE identifier found across the given texts, or None.

    Lets the existing CVE badge light up on any source that mentions a CVE in
    its title or summary, not only the CISA KEV feed that sets it explicitly.
    """
    for text in texts:
        if not text:
            continue
        match = _CVE_RE.search(text)
        if match:
            return match.group(0).upper()
    return None


def _parse_date(date_str: str | None) -> str | None:
    """Parse various date formats to an ISO 8601 UTC string.

    Returns None when the value is missing or unparseable. Callers must not
    substitute the current time: an undated item stamped "now" would sort above
    every genuinely recent item.
    """
    if not date_str:
        return None
    try:
        dt = parsedate_to_datetime(date_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(date_str.strip(), fmt)
        except ValueError:
            continue
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    return None


def _struct_time_to_iso(t: Any) -> str | None:
    """Convert a feedparser struct_time (already UTC) to an ISO string, or None."""
    if t is None:
        return None
    try:
        return datetime(*t[:6], tzinfo=timezone.utc).isoformat()
    except Exception:
        return None


def _strip_html(text: str | None) -> str:
    """Naive HTML tag stripper for summaries."""
    if not text:
        return ""
    clean = re.sub(r"<[^>]+>", " ", text)
    # Decode entities (&amp;, &#32;, ...) so they don't show up literally in the UI.
    # Two passes: some feeds double-encode (e.g. "&#x26;#39;" -> "&#39;" -> "'").
    clean = html.unescape(html.unescape(clean))
    clean = re.sub(r"\s+", " ", clean).strip()
    return clean[:500]


@dataclass
class FetchResult:
    """Outcome of fetching one source: its items, or why it failed."""

    source_id: str
    items: list[dict] = field(default_factory=list)
    error: str | None = None


def _describe_error(exc: Exception) -> str:
    """Short, human-readable reason a fetch failed."""
    if isinstance(exc, httpx.HTTPStatusError):
        resp = exc.response
        return f"HTTP {resp.status_code} {resp.reason_phrase}".strip()
    if isinstance(exc, httpx.TimeoutException):
        return "Timed out"
    if isinstance(exc, httpx.ConnectError):
        return "Connection failed"
    msg = str(exc).strip() or type(exc).__name__
    return msg[:200]


async def fetch_rss(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
    """Fetch and parse an RSS/Atom feed."""
    items: list[dict] = []
    try:
        resp = await client.get(source.feed_url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        parsed = feedparser.parse(resp.text)
        if not parsed.entries and (parsed.bozo or not parsed.get("version")):
            # e.g. an HTML challenge/landing page served with HTTP 200;
            # feedparser reports no feed version for well-formed HTML
            logger.warning("Unparseable feed from %s (%s): %s", source.name, source.feed_url, parsed.get("bozo_exception"))
            return FetchResult(source.id, error="Not a valid RSS/Atom feed")
        for entry in parsed.entries:
            link = entry.get("link") or entry.get("id", "")
            if not link:
                continue
            title = entry.get("title", "Untitled")
            # Precedence-explicit fallback chain: summary, then description, then
            # the first content block. The empty-list fallback keeps the subscript
            # safe when the entry carries no `content` key.
            summary_raw = (
                entry.get("summary")
                or entry.get("description")
                or (entry.get("content") or [{}])[0].get("value", "")
            )
            summary = _strip_html(summary_raw)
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
                    "summary": summary,
                    "tags": list(source.tags),
                    "severity": None,
                    "is_actively_exploited": False,
                    "has_poc": source.category == "exploits",
                    "cve_id": _extract_cve_id(title, summary),
                }
            )
    except Exception as exc:
        logger.warning("Failed to fetch %s (%s): %s", source.name, source.feed_url, exc)
        return FetchResult(source.id, error=_describe_error(exc))
    return FetchResult(source.id, items)


async def fetch_cisa_kev(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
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
        return FetchResult(source.id, error=_describe_error(exc))
    return FetchResult(source.id, items)


async def fetch_source(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
    """Dispatch to the right fetcher based on feed type."""
    if source.feed_type == "json" and source.id == "cisa-kev":
        return await fetch_cisa_kev(source, client)
    else:
        # RSS, Atom, Reddit RSS — all go through feedparser
        return await fetch_rss(source, client)


async def fetch_all_sources(sources: list[FeedSource]) -> tuple[list[dict], dict[str, FetchResult]]:
    """Fetch all enabled sources concurrently.

    Returns the merged, de-duplicated items plus a per-source FetchResult so the
    caller can tell a failed source apart from one that is legitimately empty.
    """
    enabled = [s for s in sources if s.enabled]
    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(*(fetch_source(s, client) for s in enabled), return_exceptions=True)

    by_source: dict[str, FetchResult] = {}
    merged: list[dict] = []
    for source, r in zip(enabled, results):
        if isinstance(r, BaseException):
            logger.error("Fetch task for %s failed: %s", source.id, r)
            r = FetchResult(source.id, error=_describe_error(r) if isinstance(r, Exception) else type(r).__name__)
        by_source[source.id] = r
        merged.extend(r.items)

    # Deduplicate by id, keeping first occurrence
    seen: set[str] = set()
    deduped: list[dict] = []
    for item in merged:
        if item["id"] not in seen:
            seen.add(item["id"])
            deduped.append(item)

    return deduped, by_source
