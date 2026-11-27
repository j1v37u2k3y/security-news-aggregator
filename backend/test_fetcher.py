"""Unit tests for fetcher date normalization and CVE extraction."""
from fetcher import _extract_cve_id, _parse_date, _struct_time_to_iso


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
