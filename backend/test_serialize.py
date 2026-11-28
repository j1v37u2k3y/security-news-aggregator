"""Unit tests for source serialization and health classification."""
from serialize import serialize_source, source_health
from sources import FeedSource

_SRC = FeedSource(
    id="demo",
    name="Demo Source",
    url="https://example.com/",
    feed_url="https://example.com/feed",
    category="news",
    tags=["news", "demo"],
)


class TestSourceHealth:
    def test_pending_when_never_fetched(self):
        assert source_health({}) == "pending"

    def test_error_takes_precedence_over_count(self):
        assert source_health({"error": "Timed out", "count": 5}) == "error"

    def test_ok_when_items_present(self):
        assert source_health({"count": 3}) == "ok"

    def test_empty_when_fetched_but_no_items(self):
        assert source_health({"count": 0}) == "empty"


class TestSerializeSource:
    def test_merges_definition_and_stats(self):
        stat = {
            "count": 7,
            "undated_count": 2,
            "last_refresh": "2026-11-27T00:00:00+00:00",
            "last_success": "2026-11-27T00:00:00+00:00",
            "error": None,
        }
        out = serialize_source(_SRC, stat)
        assert out["id"] == "demo"
        assert out["item_count"] == 7
        assert out["undated_count"] == 2
        assert out["health"] == "ok"
        assert out["tags"] == ["news", "demo"]

    def test_defaults_when_no_stats(self):
        out = serialize_source(_SRC, {})
        assert out["item_count"] == 0
        assert out["health"] == "pending"
        assert out["last_refresh"] is None
        assert out["error"] is None
