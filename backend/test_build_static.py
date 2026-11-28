"""Unit tests for the static-site builder's ordering and stats payloads."""
from build_static import _stats_from_results, build_feeds_payload
from fetcher import FetchResult


class TestBuildFeedsPayload:
    def test_orders_dated_before_undated_and_newest_first(self):
        items = [
            {"id": "undated", "published_at": None},
            {"id": "old", "published_at": "2024-01-01T00:00:00+00:00"},
            {"id": "new", "published_at": "2026-11-10T00:00:00+00:00"},
        ]
        payload = build_feeds_payload(items, "2026-11-27T00:00:00+00:00")
        assert [i["id"] for i in payload["items"]] == ["new", "old", "undated"]
        assert payload["count"] == 3
        assert payload["generated_at"] == "2026-11-27T00:00:00+00:00"

    def test_count_matches_item_list_length(self):
        payload = build_feeds_payload([], "2026-11-27T00:00:00+00:00")
        assert payload["count"] == 0
        assert payload["items"] == []


class TestStatsFromResults:
    def test_successful_source_records_counts_and_success(self):
        results = {
            "src": FetchResult(
                "src",
                items=[
                    {"published_at": "2026-11-10T00:00:00+00:00"},
                    {"published_at": None},
                ],
            )
        }
        stats = _stats_from_results(results, "2026-11-27T00:00:00+00:00")["src"]
        assert stats["count"] == 2
        assert stats["undated_count"] == 1
        assert stats["error"] is None
        assert stats["last_success"] == "2026-11-27T00:00:00+00:00"

    def test_failed_source_has_no_last_success(self):
        results = {"src": FetchResult("src", error="HTTP 500 Server Error")}
        stats = _stats_from_results(results, "2026-11-27T00:00:00+00:00")["src"]
        assert stats["count"] == 0
        assert stats["error"] == "HTTP 500 Server Error"
        assert stats["last_success"] is None
