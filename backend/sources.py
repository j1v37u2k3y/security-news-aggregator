"""
Source definitions for the security news aggregator.
Derived from research/security-aggregator-sources.md and research/security-news-feeds.md
"""
from dataclasses import dataclass, field
from typing import Literal

Category = Literal["news", "exploits", "tools", "intel", "community"]


@dataclass
class FeedSource:
    id: str
    name: str
    url: str  # Homepage URL
    feed_url: str  # RSS/Atom/JSON feed URL
    category: Category
    feed_type: Literal["rss", "json", "reddit", "hackernews"] = "rss"
    tags: list[str] = field(default_factory=list)
    refresh_minutes: int = 15  # How often to poll this feed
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
        feed_url="https://feeds.arstechnica.com/arstechnica/security",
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
        id="packetstorm",
        name="PacketStorm Security",
        url="https://packetstormsecurity.com/",
        feed_url="https://rss.packetstormsecurity.com/files/",
        category="exploits",
        tags=["exploits", "tools", "advisories", "whitepapers"],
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
        name="GitHub Security Advisories",
        url="https://github.com/advisories",
        feed_url="https://github.com/advisories.atom",
        category="exploits",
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
        feed_url="https://www.rapid7.com/blog/rss.xml",
        category="intel",
        tags=["intel", "vulnerability-research", "metasploit"],
        refresh_minutes=120,
    ),
    # ── COMMUNITY ─────────────────────────────────────────────────────────────────
    FeedSource(
        id="hn-security",
        name="Hacker News (Security)",
        url="https://news.ycombinator.com/",
        feed_url="https://hnrss.org/newest?q=security+OR+CVE+OR+exploit&points=20",
        category="community",
        tags=["community", "hackernews", "discussion"],
        refresh_minutes=30,
    ),
    FeedSource(
        id="reddit-netsec",
        name="r/netsec",
        url="https://www.reddit.com/r/netsec/",
        feed_url="https://www.reddit.com/r/netsec/.rss?limit=25",
        category="community",
        feed_type="reddit",
        tags=["community", "reddit", "research", "tools"],
        refresh_minutes=30,
    ),
    FeedSource(
        id="reddit-cybersecurity",
        name="r/cybersecurity",
        url="https://www.reddit.com/r/cybersecurity/",
        feed_url="https://www.reddit.com/r/cybersecurity/.rss?limit=25",
        category="community",
        feed_type="reddit",
        tags=["community", "reddit", "news", "general"],
        refresh_minutes=30,
    ),
]

SOURCES_BY_ID: dict[str, FeedSource] = {s.id: s for s in SOURCES}
