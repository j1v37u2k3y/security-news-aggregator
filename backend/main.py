"""
Security News Aggregator — FastAPI backend
"""
import asyncio
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from cache import cache
from sources import SOURCES, SOURCES_BY_ID

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
logger = logging.getLogger(__name__)

REFRESH_INTERVAL_MINUTES = int(os.getenv("REFRESH_INTERVAL_MINUTES", "15"))


# ── Background refresh task ────────────────────────────────────────────────────
async def background_refresh_loop():
    """Continuously refresh feeds every REFRESH_INTERVAL_MINUTES."""
    logger.info("Background refresh loop started (interval: %d min)", REFRESH_INTERVAL_MINUTES)
    # Initial fetch on startup
    await cache.refresh()
    while True:
        await asyncio.sleep(REFRESH_INTERVAL_MINUTES * 60)
        logger.info("Scheduled refresh triggered")
        await cache.refresh()


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(background_refresh_loop())
    logger.info("Security News Aggregator started")
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


# ── App ────────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Security News Aggregator API",
    version="1.0.0",
    description="Aggregates security news, exploits, tools, and threat intelligence from 25+ sources.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Response models ────────────────────────────────────────────────────────────
class FeedItemResponse(BaseModel):
    id: str
    title: str
    url: str
    source: str
    source_id: str
    category: str
    published_at: str | None = None  # None when the feed supplied no usable date
    summary: str | None = None
    tags: list[str] = []
    severity: str | None = None
    is_actively_exploited: bool = False
    has_poc: bool = False
    cve_id: str | None = None
    required_action: str | None = None


class FeedsResponse(BaseModel):
    items: list[FeedItemResponse]
    total: int
    offset: int
    limit: int
    last_refresh: str | None


SourceHealth = Literal["ok", "empty", "error", "pending"]


class SourceResponse(BaseModel):
    id: str
    name: str
    url: str
    category: str
    tags: list[str]
    enabled: bool
    item_count: int
    last_refresh: str | None
    health: SourceHealth  # pending = not fetched yet; empty = fetched OK but returned nothing
    error: str | None = None  # why the most recent fetch failed
    last_success: str | None = None
    undated_count: int = 0  # items in the last fetch that carried no publish date


def _source_health(stat: dict) -> SourceHealth:
    if not stat:
        return "pending"
    if stat.get("error"):
        return "error"
    return "ok" if stat.get("count", 0) > 0 else "empty"


class StatusResponse(BaseModel):
    status: str
    total_items: int
    last_refresh: str | None
    refresh_count: int
    is_refreshing: bool
    source_count: int
    refresh_interval_minutes: int


class RefreshResponse(BaseModel):
    success: bool
    new_items: int
    message: str
    refreshed_at: str


# ── Routes ─────────────────────────────────────────────────────────────────────
@app.get("/api/feeds", response_model=FeedsResponse)
async def get_feeds(
    category: Annotated[str | None, Query(description="Filter by category: news|exploits|tools|intel|community")] = None,
    source_id: Annotated[str | None, Query(description="Filter by source ID")] = None,
    hours: Annotated[float | None, Query(description="Only items from last N hours")] = None,
    search: Annotated[str | None, Query(description="Keyword search in title/summary")] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    """Get paginated, filtered feed items."""
    items, total = cache.get_items(
        category=category,
        source_id=source_id,
        hours=hours,
        search=search,
        offset=offset,
        limit=limit,
    )
    last_refresh = cache.last_refresh
    return FeedsResponse(
        items=items,
        total=total,
        offset=offset,
        limit=limit,
        last_refresh=last_refresh.isoformat() if last_refresh else None,
    )


@app.get("/api/sources", response_model=list[SourceResponse])
async def get_sources():
    """Get all registered sources with their current stats."""
    stats = cache.source_stats
    result = []
    for s in SOURCES:
        stat = stats.get(s.id, {})
        result.append(
            SourceResponse(
                id=s.id,
                name=s.name,
                url=s.url,
                category=s.category,
                tags=s.tags,
                enabled=s.enabled,
                item_count=stat.get("count", 0),
                last_refresh=stat.get("last_refresh"),
                health=_source_health(stat),
                error=stat.get("error"),
                last_success=stat.get("last_success"),
                undated_count=stat.get("undated_count", 0),
            )
        )
    return result


@app.get("/api/status", response_model=StatusResponse)
async def get_status():
    """Get aggregator status and cache stats."""
    return StatusResponse(
        status="refreshing" if cache.is_refreshing else "idle",
        total_items=len(cache.items),
        last_refresh=cache.last_refresh.isoformat() if cache.last_refresh else None,
        refresh_count=cache.refresh_count,
        is_refreshing=cache.is_refreshing,
        source_count=len([s for s in SOURCES if s.enabled]),
        refresh_interval_minutes=REFRESH_INTERVAL_MINUTES,
    )


@app.post("/api/refresh", response_model=RefreshResponse)
async def trigger_refresh():
    """Manually trigger a feed refresh."""
    if cache.is_refreshing:
        return RefreshResponse(
            success=False,
            new_items=0,
            message="Refresh already in progress",
            refreshed_at=datetime.now(timezone.utc).isoformat(),
        )
    new_items = await cache.refresh()
    return RefreshResponse(
        success=True,
        new_items=new_items,
        message=f"Refreshed {len(SOURCES)} sources, got {new_items} items",
        refreshed_at=datetime.now(timezone.utc).isoformat(),
    )


@app.get("/api/health")
async def health():
    return {"ok": True, "timestamp": datetime.now(timezone.utc).isoformat()}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
