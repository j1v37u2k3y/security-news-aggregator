"""
Source definitions for the security news aggregator.
"""
from dataclasses import dataclass, field
from typing import Literal

Category = Literal["news", "exploits", "tools", "intel", "community"]

# How each source's feed is fetched:
#   rss         — RSS/Atom, parsed by feedparser
#   json        — CISA KEV JSON catalog
#   hackernews  — Hacker News first-party Algolia search API
#   osv         — OSV.dev (recent GitHub Security Advisories)
FeedType = Literal["rss", "json", "hackernews", "osv"]


@dataclass
class FeedSource:
    id: str
    name: str
    url: str  # Homepage URL
    feed_url: str  # RSS/Atom/JSON feed URL
    category: Category
    feed_type: FeedType = "rss"
    tags: list[str] = field(default_factory=list)
    refresh_minutes: int = 15  # Advisory poll cadence (CI schedule drives actual refresh)
    enabled: bool = True


SOURCES: list[FeedSource] = [
    # ── NEWS ─────────────────────────────────────────────────────────────────────
    FeedSource(
        id="thehackernews",
        name="The Hacker News",
        url="https://thehackernews.com/",
        feed_url="https://feeds.feedburner.com/TheHackersNews",
        category="news",
        tags=["news", "malware", "vulnerabilities", "breaches"],
        refresh_minutes=15,
    ),
    FeedSource(
        id="bleepingcomputer",
        name="BleepingComputer",
        url="https://www.bleepingcomputer.com/",
        feed_url="https://www.bleepingcomputer.com/feed/",
        category="news",
        tags=["news", "ransomware", "malware", "exploits"],
        refresh_minutes=15,
    ),
    FeedSource(
        id="krebs",
        name="Krebs on Security",
        url="https://krebsonsecurity.com/",
        feed_url="https://krebsonsecurity.com/feed/",
        category="news",
        tags=["news", "investigative", "breaches", "cybercrime"],
        refresh_minutes=120,
    ),
    FeedSource(
        id="darkreading",
        name="Dark Reading",
        url="https://www.darkreading.com/",
        feed_url="https://www.darkreading.com/rss.xml",
        category="news",
        tags=["news", "enterprise", "analysis"],
        refresh_minutes=30,
    ),
    FeedSource(
        id="securityweek",
        name="SecurityWeek",
        url="https://www.securityweek.com/",
        feed_url="https://feeds.feedburner.com/Securityweek",
        category="news",
        tags=["news", "industry", "vulnerabilities"],
        refresh_minutes=30,
    ),
    FeedSource(
        id="arstechnica-security",
        name="Ars Technica Security",
        url="https://arstechnica.com/security/",
        feed_url="https://arstechnica.com/tag/security/feed/",
        category="news",
        tags=["news", "analysis", "technical"],
        refresh_minutes=60,
    ),
    FeedSource(
        id="schneier",
        name="Schneier on Security",
        url="https://www.schneier.com/",
        feed_url="https://www.schneier.com/feed/atom/",
        category="news",
        tags=["news", "policy", "cryptography", "analysis"],
        refresh_minutes=120,
    ),
    FeedSource(
        id="sans-isc",
        name="SANS Internet Storm Center",
        url="https://isc.sans.edu/",
        feed_url="https://isc.sans.edu/rssfeed_full.xml",
        category="news",
        tags=["news", "threat-intel", "advisories"],
        refresh_minutes=60,
    ),
    FeedSource(
        id="cyberscoop",
        name="CyberScoop",
        url="https://cyberscoop.com/",
        feed_url="https://cyberscoop.com/feed/",
        category="news",
        tags=["news", "policy", "government", "nation-state"],
        refresh_minutes=60,
    ),
    FeedSource(
        id="helpnetsecurity",
        name="Help Net Security",
        url="https://www.helpnetsecurity.com/",
        feed_url="https://www.helpnetsecurity.com/feed/",
        category="news",
        tags=["news", "products", "analysis"],
        refresh_minutes=30,
    ),
    # ── EXPLOITS ─────────────────────────────────────────────────────────────────
    FeedSource(
        id="exploit-db",
        name="Exploit-DB",
        url="https://www.exploit-db.com/",
        feed_url="https://www.exploit-db.com/rss.xml",
        category="exploits",
        tags=["exploits", "poc", "cve"],
        refresh_minutes=30,
    ),
    FeedSource(
        id="zdi",
        name="Zero Day Initiative",
        url="https://www.zerodayinitiative.com/advisories/published/",
        feed_url="https://www.zerodayinitiative.com/rss/published/",
        category="exploits",
        tags=["exploits", "zero-day", "advisories", "coordinated-disclosure"],
        refresh_minutes=60,
    ),
    FeedSource(
        id="fulldisclosure",
        name="Full Disclosure",
        url="https://seclists.org/fulldisclosure/",
        feed_url="https://seclists.org/rss/fulldisclosure.rss",
        category="exploits",
        tags=["exploits", "zero-day", "poc", "disclosure"],
        refresh_minutes=60,
    ),
    FeedSource(
        id="github-advisories",
        name="OSV Security Advisories",
        url="https://osv.dev/",
        # The github.com/advisories.atom feed was retired. OSV.dev aggregates the
        # same OSS package advisories (GHSA, GO, RUSTSEC, …); we read the most
        # recently modified ones from its reverse-chronological index.
        feed_url="https://storage.googleapis.com/osv-vulnerabilities/modified_id.csv",
        category="exploits",
        feed_type="osv",
        tags=["exploits", "oss", "cve", "packages"],
        refresh_minutes=30,
    ),
    # ── TOOLS ────────────────────────────────────────────────────────────────────
    FeedSource(
        id="github-trending-python",
        name="GitHub Trending (Python)",
        url="https://github.com/trending/python",
        feed_url="https://mshibanami.github.io/GitHubTrendingRSS/daily/python.xml",
        category="tools",
        tags=["tools", "github", "trending", "python"],
        refresh_minutes=360,
    ),
    FeedSource(
        id="github-trending-go",
        name="GitHub Trending (Go)",
        url="https://github.com/trending/go",
        feed_url="https://mshibanami.github.io/GitHubTrendingRSS/daily/go.xml",
        category="tools",
        tags=["tools", "github", "trending", "go"],
        refresh_minutes=360,
    ),
    FeedSource(
        id="github-trending-rust",
        name="GitHub Trending (Rust)",
        url="https://github.com/trending/rust",
        feed_url="https://mshibanami.github.io/GitHubTrendingRSS/daily/rust.xml",
        category="tools",
        tags=["tools", "github", "trending", "rust"],
        refresh_minutes=360,
    ),
    # ── THREAT INTELLIGENCE ───────────────────────────────────────────────────────
    FeedSource(
        id="cisa-kev",
        name="CISA KEV",
        url="https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
        feed_url="https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
        category="intel",
        feed_type="json",
        tags=["intel", "cve", "actively-exploited", "critical"],
        refresh_minutes=240,
    ),
    FeedSource(
        id="talos",
        name="Cisco Talos",
        url="https://blog.talosintelligence.com/",
        feed_url="https://feeds.feedburner.com/feedburner/Talos",
        category="intel",
        tags=["intel", "malware", "threat-research", "campaigns"],
        refresh_minutes=120,
    ),
    FeedSource(
        id="project-zero",
        name="Google Project Zero",
        url="https://googleprojectzero.blogspot.com/",
        feed_url="https://googleprojectzero.blogspot.com/feeds/posts/default",
        category="intel",
        tags=["intel", "zero-day", "research", "browser"],
        refresh_minutes=240,
    ),
    FeedSource(
        id="crowdstrike",
        name="CrowdStrike Blog",
        url="https://www.crowdstrike.com/blog/",
        feed_url="https://www.crowdstrike.com/blog/feed/",
        category="intel",
        tags=["intel", "apt", "nation-state", "edr"],
        refresh_minutes=120,
    ),
    FeedSource(
        id="rapid7",
        name="Rapid7 Blog",
        url="https://www.rapid7.com/blog/",
        feed_url="https://blog.rapid7.com/rss/",
        category="intel",
        tags=["intel", "vulnerability-research", "metasploit"],
        refresh_minutes=120,
    ),
    # ── COMMUNITY ─────────────────────────────────────────────────────────────────
    FeedSource(
        id="hn-security",
        name="Hacker News (Security)",
        url="https://news.ycombinator.com/",
        # First-party Algolia search API: recent security stories above a points
        # threshold. Stable and CI-friendly, unlike the third-party hnrss proxy.
        feed_url="https://hn.algolia.com/api/v1/search_by_date?tags=story&query=security&numericFilters=points%3E20&hitsPerPage=50",
        category="community",
        feed_type="hackernews",
        tags=["community", "hackernews", "discussion"],
        refresh_minutes=30,
    ),
]

SOURCES_BY_ID: dict[str, FeedSource] = {s.id: s for s in SOURCES}
