import { useEffect, useState } from "react";

const TICK_MS = 30_000;

/** Parse an ISO 8601 timestamp to epoch ms, or null when missing or invalid. */
function parseTime(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function formatRelative(ms: number, now: number): string {
  // A reader's clock can run slightly behind the build machine's.
  const secs = Math.max(0, Math.floor((now - ms) / 1000));
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

export interface UpdateTime {
  /** Date and time with the zone's short name, e.g. "Dec 28, 2026, 6:39 AM EST". */
  absolute: string;
  /** Age, e.g. "9h ago". */
  relative: string;
}

/**
 * Describe when the data was last updated, or null when the time is missing or
 * invalid. Uses the reader's own time zone unless `timeZone` is given.
 */
export function describeUpdateTime(
  iso: string | null | undefined,
  now: number,
  timeZone?: string
): UpdateTime | null {
  const ms = parseTime(iso);
  if (ms === null) return null;
  const absolute = new Date(ms).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone,
  });
  // Some engines put a narrow no-break space before AM/PM; use a plain space.
  return { absolute: absolute.replace(/\u202f/g, " "), relative: formatRelative(ms, now) };
}

/** The current time; re-renders periodically so relative times stay current. */
export function useNow(): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);
  return Date.now();
}
