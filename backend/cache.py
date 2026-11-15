"""
In-memory cache for feed items with metadata tracking.
"""
import asyncio
import logging
from datetime import datetime, timezone

from fetcher import fetch_all_sources
from sources import SOURCES, FeedSource

logger = logging.getLogger(__name__)

MAX_ITEMS = 2000


def _recency_key(item: dict) -> tuple[int, float]:
    """Sort key: newest dated items first, then undated items.

    Undated items keep their relative fetch order (sorted() is stable) instead of
    masquerading as brand-new.
    """
    pub = item.get("published_at")
    if not pub:
        return (1, 0.0)
    try:
        return (0, -datetime.fromisoformat(pub).timestamp())
    except ValueError:
        return (1, 0.0)


class FeedCache:
    def __init__(self) -> None:
        self._items: list[dict] = []
        self._last_refresh: datetime | None = None
        self._refresh_count: int = 0
        self._is_refreshing: bool = False
        self._lock = asyncio.Lock()
        # source_id -> {count, undated_count, last_refresh, last_success, error}
        self._source_stats: dict[str, dict] = {}

    @property
    def items(self) -> list[dict]:
        return self._items

    @property
    def last_refresh(self) -> datetime | None:
        return self._last_refresh

    @property
    def refresh_count(self) -> int:
        return self._refresh_count

    @property
    def is_refreshing(self) -> bool:
        return self._is_refreshing

    @property
    def source_stats(self) -> dict[str, dict]:
        return self._source_stats

    async def refresh(self, sources: list[FeedSource] | None = None) -> int:
        """Refresh all (or specified) sources. Returns number of new items."""
        async with self._lock:
            if self._is_refreshing:
                logger.info("Refresh already in progress, skipping")
                return 0
            self._is_refreshing = True

        try:
            sources_to_fetch = sources or SOURCES
            logger.info("Refreshing %d sources...", len(sources_to_fetch))
            new_items, results = await fetch_all_sources(sources_to_fetch)

            async with self._lock:
                # Merge with existing, keeping existing items not in new batch
                existing_ids = {item["id"] for item in new_items}
                kept_old = [i for i in self._items if i["id"] not in existing_ids]
                kept_old = sorted(kept_old, key=_recency_key)[: max(0, MAX_ITEMS - len(new_items))]
                self._items = sorted(new_items + kept_old, key=_recency_key)[:MAX_ITEMS]
                self._last_refresh = datetime.now(timezone.utc)
                self._refresh_count += 1

                # Update per-source stats for every source attempted, including
                # failures, so a broken feed is distinguishable from an empty one.
                now_iso = self._last_refresh.isoformat()
                for sid, result in results.items():
                    prev = self._source_stats.get(sid, {})
                    self._source_stats[sid] = {
                        "count": len(result.items),
                        "undated_count": sum(1 for i in result.items if not i.get("published_at")),
                        "last_refresh": now_iso,
                        "last_success": now_iso if result.error is None else prev.get("last_success"),
                        "error": result.error,
                    }

                logger.info(
                    "Refresh complete: %d new items, %d total in cache",
                    len(new_items),
                    len(self._items),
                )
                return len(new_items)
        except Exception as exc:
            logger.error("Refresh failed: %s", exc)
            return 0
        finally:
            async with self._lock:
                self._is_refreshing = False

    def get_items(
        self,
        category: str | None = None,
        source_id: str | None = None,
        hours: float | None = None,
        search: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> tuple[list[dict], int]:
        """Filter and paginate items. Returns (items, total_count)."""
        items = self._items

        if category and category != "all":
            items = [i for i in items if i["category"] == category]

        if source_id and source_id != "all":
            items = [i for i in items if i["source_id"] == source_id]

        if hours is not None:
            cutoff = datetime.now(timezone.utc).timestamp() - (hours * 3600)
            filtered: list[dict] = []
            for item in items:
                # Undated items cannot be shown to fall inside the window, so
                # they are excluded from recency-filtered views.
                if not item.get("published_at"):
                    continue
                try:
                    pub = datetime.fromisoformat(item["published_at"])
                except ValueError:
                    continue
                if pub.timestamp() >= cutoff:
                    filtered.append(item)
            items = filtered

        if search:
            q = search.lower()
            items = [
                i
                for i in items
                if q in i["title"].lower()
                or q in (i.get("summary") or "").lower()
                or any(q in tag for tag in i.get("tags", []))
            ]

        total = len(items)
        return items[offset : offset + limit], total


# Singleton
cache = FeedCache()
