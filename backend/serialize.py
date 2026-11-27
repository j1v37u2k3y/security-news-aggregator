"""
Serialize source definitions plus fetch stats into the JSON shape the frontend
reads. Shared by the live API (`main.py`) and the static builder (`build_static.py`)
so both emit an identical source record.
"""
from typing import Literal

from sources import FeedSource

SourceHealth = Literal["ok", "empty", "error", "pending"]


def source_health(stat: dict) -> SourceHealth:
    """Classify a source's most recent fetch.

    pending = never fetched; error = fetch failed; empty = fetched OK but no items.
    """
    if not stat:
        return "pending"
    if stat.get("error"):
        return "error"
    return "ok" if stat.get("count", 0) > 0 else "empty"


def serialize_source(source: FeedSource, stat: dict) -> dict:
    """One source record: static definition merged with its latest fetch stats."""
    return {
        "id": source.id,
        "name": source.name,
        "url": source.url,
        "category": source.category,
        "tags": list(source.tags),
        "enabled": source.enabled,
        "item_count": stat.get("count", 0),
        "last_refresh": stat.get("last_refresh"),
        "health": source_health(stat),
        "error": stat.get("error"),
        "last_success": stat.get("last_success"),
        "undated_count": stat.get("undated_count", 0),
    }


def serialize_sources(sources: list[FeedSource], source_stats: dict[str, dict]) -> list[dict]:
    """Serialize every source in declaration order."""
    return [serialize_source(s, source_stats.get(s.id, {})) for s in sources]
