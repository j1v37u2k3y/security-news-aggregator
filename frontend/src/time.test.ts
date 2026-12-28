import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { describeUpdateTime, useNow } from "./time";

const ISO = "2026-12-28T11:39:00.123456+00:00";
const AT = Date.UTC(2026, 11, 28, 11, 39, 0, 123);

describe("describeUpdateTime", () => {
  it("gives the date, time, zone and age", () => {
    expect(describeUpdateTime(ISO, AT + 9 * 3_600_000, "America/New_York")).toEqual({
      absolute: "Dec 28, 2026, 6:39 AM EST",
      relative: "9h ago",
    });
  });

  it.each([
    [59_000, "59s ago"],
    [60_000, "1m ago"],
    [3_600_000, "1h ago"],
    [5 * 86_400_000, "5d ago"],
    [-5_000, "0s ago"],
  ])("formats an age of %i ms as %s", (age, expected) => {
    expect(describeUpdateTime(ISO, AT + age)?.relative).toBe(expected);
  });

  it.each([null, undefined, "", "not a date"])("returns null for %j", (iso) => {
    expect(describeUpdateTime(iso, AT)).toBeNull();
  });
});

describe("useNow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("advances while mounted", () => {
    const { result } = renderHook(() => useNow());
    const start = result.current;
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current - start).toBe(60_000);
  });
});
