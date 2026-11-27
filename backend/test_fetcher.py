"""Unit tests for fetcher date normalization, CVE extraction, and feed mapping."""
from fetcher import (
    _extract_advisory_ids,
    _extract_cve_id,
    _hn_hit_to_item,
    _osv_id_from_line,
    _osv_record_to_item,
    _parse_date,
    _struct_time_to_iso,
)
from sources import FeedSource

_HN = FeedSource(
    id="hn-security",
    name="Hacker News (Security)",
    url="https://news.ycombinator.com/",
    feed_url="https://hn.algolia.com/api/v1/search_by_date",
    category="community",
    feed_type="hackernews",
    tags=["community", "hackernews"],
)

_OSV = FeedSource(
    id="github-advisories",
    name="OSV Security Advisories",
    url="https://osv.dev/",
    feed_url="https://storage.googleapis.com/osv-vulnerabilities/modified_id.csv",
    category="exploits",
    feed_type="osv",
    tags=["exploits", "oss"],
)


class TestExtractCveId:
    def test_finds_cve_in_title(self):
        assert _extract_cve_id("PostgreSQL patches CVE-2026-1234 RCE", None) == "CVE-2026-1234"

    def test_finds_cve_in_summary_when_title_has_none(self):
        assert _extract_cve_id("Weekly roundup", "Includes a fix for CVE-2025-99999.") == "CVE-2025-99999"

    def test_prefers_first_text_argument(self):
        assert _extract_cve_id("CVE-2026-0001 in title", "CVE-2026-0002 in summary") == "CVE-2026-0001"

    def test_normalizes_lowercase_to_uppercase(self):
        assert _extract_cve_id("fix for cve-2026-4242", None) == "CVE-2026-4242"

    def test_returns_none_when_no_cve(self):
        assert _extract_cve_id("Just a normal security headline", "no identifiers here") is None

    def test_ignores_none_and_empty_texts(self):
        assert _extract_cve_id(None, "", "CVE-2024-5555") == "CVE-2024-5555"

    def test_does_not_match_partial_token(self):
        # Needs a 4-digit year and a numeric sequence; "CVE-20-1" must not match.
        assert _extract_cve_id("CVE-20-1 is not a real id", None) is None


class TestParseDate:
    def test_parses_rfc2822(self):
        assert _parse_date("Tue, 10 Nov 2026 12:00:00 +0000") == "2026-11-10T12:00:00+00:00"

    def test_parses_iso_with_z(self):
        assert _parse_date("2026-11-10T12:00:00Z") == "2026-11-10T12:00:00+00:00"

    def test_naive_date_is_treated_as_utc(self):
        assert _parse_date("2026-11-10") == "2026-11-10T00:00:00+00:00"

    def test_returns_none_for_missing(self):
        assert _parse_date(None) is None
        assert _parse_date("") is None

    def test_returns_none_for_unparseable(self):
        # Must not fabricate a "now" timestamp for junk input.
        assert _parse_date("not a date at all") is None


class TestStructTimeToIso:
    def test_converts_struct_time_to_utc_iso(self):
        assert _struct_time_to_iso((2026, 11, 10, 12, 0, 0, 0, 0, 0)) == "2026-11-10T12:00:00+00:00"

    def test_returns_none_when_struct_time_is_none(self):
        # A feed with no publish date must yield None, never now().
        assert _struct_time_to_iso(None) is None


class TestHackerNewsMapping:
    def test_maps_story_with_external_url(self):
        hit = {
            "objectID": "123",
            "title": "Critical bug in CVE-2026-1234",
            "url": "https://example.com/post",
            "created_at": "2026-11-10T12:00:00Z",
            "story_text": None,
        }
        item = _hn_hit_to_item(_HN, hit)
        assert item is not None
        assert item["url"] == "https://example.com/post"
        assert item["published_at"] == "2026-11-10T12:00:00+00:00"
        assert item["cve_id"] == "CVE-2026-1234"
        assert item["source_id"] == "hn-security"

    def test_falls_back_to_discussion_link_when_no_url(self):
        # Ask HN / text posts have a null url; link to the HN thread instead.
        hit = {"objectID": "999", "title": "Ask HN: best EDR?", "url": None}
        item = _hn_hit_to_item(_HN, hit)
        assert item is not None
        assert item["url"] == "https://news.ycombinator.com/item?id=999"

    def test_skips_hit_with_no_link_anywhere(self):
        assert _hn_hit_to_item(_HN, {"objectID": "", "title": "x", "url": None}) is None


class TestOsvIdFromLine:
    def test_keeps_package_ecosystem_id(self):
        line = "2026-11-27T15:45:07Z,npm/GHSA-mmhx-hmjr-r674"
        assert _osv_id_from_line(line) == "GHSA-mmhx-hmjr-r674"

    def test_drops_distro_ecosystem(self):
        assert _osv_id_from_line("2026-11-27T20:28:10Z,Debian/DLA-4823-1") is None

    def test_drops_malicious_package_reports(self):
        assert _osv_id_from_line("2026-11-27T20:30:04Z,npm/MAL-2026-20732") is None

    def test_drops_mangled_root_aggregation_entry(self):
        # Ecosystem "Root" is not an allowed package registry.
        assert _osv_id_from_line("2026-11-27T15:15:03Z,Root/ROOT-APP-NPM-GHSA-3mcp-22mf-vrw3") is None

    def test_returns_none_for_blank_or_malformed(self):
        assert _osv_id_from_line("") is None
        assert _osv_id_from_line("no-comma-here") is None


class TestExtractAdvisoryIds:
    def test_collects_unique_ids_up_to_limit(self):
        lines = [
            "t,npm/GHSA-aaaa-bbbb-cccc",
            "t,PyPI/MAL-2026-1",          # skipped (malicious)
            "t,Debian/DLA-1",             # skipped (distro)
            "t,Go/GO-2026-7024",
            "t,npm/GHSA-aaaa-bbbb-cccc",  # duplicate id
            "t,crates.io/RUSTSEC-2026-0601",
        ]
        assert _extract_advisory_ids(lines, limit=10) == [
            "GHSA-aaaa-bbbb-cccc",
            "GO-2026-7024",
            "RUSTSEC-2026-0601",
        ]

    def test_respects_limit(self):
        lines = [f"t,npm/GHSA-aaaa-bbbb-{n:04d}" for n in range(10)]
        assert len(_extract_advisory_ids(lines, limit=3)) == 3


class TestOsvRecordMapping:
    def test_maps_record_with_summary_and_cve_alias(self):
        record = {
            "id": "GHSA-mmhx-hmjr-r674",
            "summary": "DOMPurify allows tampering by prototype pollution",
            "details": "<p>Long <b>details</b> here.</p>",
            "aliases": ["CVE-2024-45801"],
            "published": "2024-09-16T20:34:26Z",
        }
        item = _osv_record_to_item(_OSV, record)
        assert item is not None
        assert item["title"].startswith("DOMPurify")
        assert item["url"] == "https://osv.dev/vulnerability/GHSA-mmhx-hmjr-r674"
        assert item["cve_id"] == "CVE-2024-45801"
        assert item["published_at"] == "2024-09-16T20:34:26+00:00"
        assert item["has_poc"] is True  # exploits category
        assert "<b>" not in item["summary"]

    def test_falls_back_to_id_when_no_summary(self):
        item = _osv_record_to_item(_OSV, {"id": "GO-2026-7024", "published": "2026-11-01T00:00:00Z"})
        assert item is not None
        assert item["title"] == "GO-2026-7024"

    def test_skips_record_without_id(self):
        assert _osv_record_to_item(_OSV, {"summary": "no id"}) is None
