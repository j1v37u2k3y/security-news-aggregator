"""
Feed fetching logic: RSS/Atom, CISA KEV JSON, Hacker News (Algolia), and OSV.dev.
"""
import asyncio
import hashlib
import html
import logging
import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any

import feedparser
import httpx

from sources import FeedSource

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": "SecFeed/1.0 (+https://github.com/)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
}

TIMEOUT = httpx.Timeout(15.0, connect=5.0)

# OSV.dev: the most recently modified advisories are read from the bucket's
# reverse-chronological index, then each record is fetched by id. This feed
# replaces the retired GitHub Advisories feed, so we keep advisories from the OSS
# package ecosystems GitHub's database covers and drop the distro/container
# rebuild churn and the malicious-package (MAL-*) reports that dominate the index
# top. The scan is capped so a 2M-line index never stalls CI.
OSV_VULN_ENDPOINT = "https://api.osv.dev/v1/vulns/{vuln_id}"
OSV_VULN_PAGE = "https://osv.dev/vulnerability/{vuln_id}"
OSV_MAX_ADVISORIES = 30
OSV_MAX_SCAN_LINES = 80000
# Package-registry ecosystems the GitHub Advisory Database covers. Prefixes like
# "Alpine:v3.17" are exported under the base name, so we compare on the base.
OSV_ECOSYSTEMS = frozenset(
    {
        "npm", "PyPI", "Go", "Maven", "RubyGems", "crates.io", "NuGet",
        "Packagist", "Pub", "Hex", "Hackage", "SwiftURL", "Bioconductor",
        "CRAN", "GitHub Actions",
    }
)
# Malicious-package reports are high-volume and low-signal for a news feed.
OSV_SKIP_ID_PREFIXES = ("MAL-",)
_OSV_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{6,}$")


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


def _hn_hit_to_item(source: FeedSource, hit: dict) -> dict | None:
    """Map one Hacker News Algolia search hit to a feed item, or None to skip.

    A story links to its external URL when it has one; otherwise it links to the
    HN discussion thread. A hit with neither is dropped.
    """
    object_id = str(hit.get("objectID") or "").strip()
    title = hit.get("title") or "Untitled"
    link = hit.get("url") or (f"https://news.ycombinator.com/item?id={object_id}" if object_id else "")
    if not link:
        return None
    summary = _strip_html(hit.get("story_text"))
    return {
        "id": _make_id(source.id, object_id or link),
        "title": title[:300],
        "url": link,
        "source": source.name,
        "source_id": source.id,
        "category": source.category,
        "published_at": _parse_date(hit.get("created_at")),
        "summary": summary,
        "tags": list(source.tags),
        "severity": None,
        "is_actively_exploited": False,
        "has_poc": source.category == "exploits",
        "cve_id": _extract_cve_id(title, summary),
    }


async def fetch_hackernews(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
    """Fetch recent security stories from the Hacker News Algolia search API."""
    items: list[dict] = []
    try:
        resp = await client.get(source.feed_url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        for hit in resp.json().get("hits", []):
            item = _hn_hit_to_item(source, hit)
            if item:
                items.append(item)
    except Exception as exc:
        logger.warning("Failed to fetch %s (%s): %s", source.name, source.feed_url, exc)
        return FetchResult(source.id, error=_describe_error(exc))
    return FetchResult(source.id, items)


def _osv_id_from_line(line: str) -> str | None:
    """Extract an eligible advisory id from one `<modified>,<ecosystem>/<id>` line.

    Returns None unless the ecosystem is an OSS package registry we keep and the id
    is a well-formed OSV id that is not a malicious-package (MAL-*) report.
    """
    line = line.strip()
    if "," not in line:
        return None
    _, _, path = line.partition(",")
    ecosystem, _, vuln_id = path.rpartition("/")
    if ecosystem not in OSV_ECOSYSTEMS:
        return None
    if vuln_id.startswith(OSV_SKIP_ID_PREFIXES):
        return None
    return vuln_id if _OSV_ID_RE.match(vuln_id) else None


def _extract_advisory_ids(lines: Iterable[str], limit: int) -> list[str]:
    """Return up to `limit` unique advisory ids from reverse-chronological lines."""
    seen: set[str] = set()
    ids: list[str] = []
    for line in lines:
        vuln_id = _osv_id_from_line(line)
        if not vuln_id or vuln_id in seen:
            continue
        seen.add(vuln_id)
        ids.append(vuln_id)
        if len(ids) >= limit:
            break
    return ids


def _osv_record_to_item(source: FeedSource, record: dict) -> dict | None:
    """Map one OSV vulnerability record to a feed item, or None to skip."""
    vuln_id = record.get("id")
    if not vuln_id:
        return None
    summary = (record.get("summary") or "").strip()
    details = _strip_html(record.get("details"))
    aliases = record.get("aliases") or []
    return {
        "id": _make_id(source.id, vuln_id),
        "title": (summary or vuln_id)[:300],
        # OSV's own vulnerability page resolves for every advisory id (GHSA, GO,
        # RUSTSEC, CVE, …), unlike a GHSA-only GitHub advisory URL.
        "url": OSV_VULN_PAGE.format(vuln_id=vuln_id),
        "source": source.name,
        "source_id": source.id,
        "category": source.category,
        "published_at": _parse_date(record.get("published")),
        "summary": details,
        "tags": list(source.tags),
        "severity": None,
        "is_actively_exploited": False,
        "has_poc": source.category == "exploits",
        "cve_id": _extract_cve_id(summary, " ".join(aliases), details),
    }


async def _osv_recent_advisory_ids(source: FeedSource, client: httpx.AsyncClient) -> list[str]:
    """Stream the OSV reverse-chronological index and collect recent advisory ids.

    Breaks out as soon as enough ids are found (or a scan cap is hit) so only a
    small prefix of a potentially large index is transferred.
    """
    seen: set[str] = set()
    ids: list[str] = []
    scanned = 0
    async with client.stream(
        "GET", source.feed_url, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True
    ) as resp:
        resp.raise_for_status()
        async for line in resp.aiter_lines():
            scanned += 1
            vuln_id = _osv_id_from_line(line)
            if vuln_id and vuln_id not in seen:
                seen.add(vuln_id)
                ids.append(vuln_id)
                if len(ids) >= OSV_MAX_ADVISORIES:
                    break
            if scanned >= OSV_MAX_SCAN_LINES:
                break
    return ids


async def _osv_fetch_record(client: httpx.AsyncClient, vuln_id: str) -> dict:
    """Fetch a single OSV vulnerability record by id."""
    resp = await client.get(
        OSV_VULN_ENDPOINT.format(vuln_id=vuln_id), headers=HEADERS, timeout=TIMEOUT, follow_redirects=True
    )
    resp.raise_for_status()
    return resp.json()


async def fetch_osv(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
    """Fetch the most recently modified OSS package advisories from OSV.dev."""
    try:
        ids = await _osv_recent_advisory_ids(source, client)
        if not ids:
            return FetchResult(source.id, error="No recent advisories found")
        records = await asyncio.gather(
            *(_osv_fetch_record(client, vuln_id) for vuln_id in ids), return_exceptions=True
        )
    except Exception as exc:
        logger.warning("Failed to fetch %s (%s): %s", source.name, source.feed_url, exc)
        return FetchResult(source.id, error=_describe_error(exc))

    items: list[dict] = []
    for record in records:
        if isinstance(record, dict):
            item = _osv_record_to_item(source, record)
            if item:
                items.append(item)
    if not items:
        return FetchResult(source.id, error="Could not load advisory records")
    return FetchResult(source.id, items)


async def fetch_source(source: FeedSource, client: httpx.AsyncClient) -> FetchResult:
    """Dispatch to the right fetcher based on feed type."""
    if source.feed_type == "json" and source.id == "cisa-kev":
        return await fetch_cisa_kev(source, client)
    if source.feed_type == "hackernews":
        return await fetch_hackernews(source, client)
    if source.feed_type == "osv":
        return await fetch_osv(source, client)
    # RSS and Atom all go through feedparser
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
