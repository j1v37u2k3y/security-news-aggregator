"""Unit tests for cache ordering: dated items first, undated below them."""
from cache import _recency_key


def _sorted_ids(items: list[dict]) -> list[str]:
    return [i["id"] for i in sorted(items, key=_recency_key)]


class TestRecencyKey:
    def test_newest_dated_item_sorts_first(self):
        items = [
            {"id": "old", "published_at": "2026-01-01T00:00:00+00:00"},
            {"id": "new", "published_at": "2026-11-10T00:00:00+00:00"},
        ]
        assert _sorted_ids(items) == ["new", "old"]

    def test_undated_items_sort_below_dated_items(self):
        items = [
            {"id": "undated", "published_at": None},
            {"id": "dated", "published_at": "2020-01-01T00:00:00+00:00"},
        ]
        # Even an old dated item must outrank an undated one.
        assert _sorted_ids(items) == ["dated", "undated"]

    def test_undated_keeps_relative_order_stable(self):
        items = [
            {"id": "u1", "published_at": None},
            {"id": "u2", "published_at": None},
            {"id": "u3", "published_at": ""},
        ]
        assert _sorted_ids(items) == ["u1", "u2", "u3"]

    def test_unparseable_date_is_treated_as_undated(self):
        items = [
            {"id": "junk", "published_at": "not-a-date"},
            {"id": "dated", "published_at": "2026-11-10T00:00:00+00:00"},
        ]
        assert _sorted_ids(items) == ["dated", "junk"]

    def test_full_ordering_mixed(self):
        items = [
            {"id": "undated", "published_at": None},
            {"id": "oldest", "published_at": "2024-05-01T00:00:00+00:00"},
            {"id": "newest", "published_at": "2026-11-10T00:00:00+00:00"},
            {"id": "middle", "published_at": "2025-06-01T00:00:00+00:00"},
        ]
        assert _sorted_ids(items) == ["newest", "middle", "oldest", "undated"]
