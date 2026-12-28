import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { ReadableModeProvider } from "./readable-mode/ReadableModeContext";
import type { FeedItem, FeedsData } from "./types";

const GENERATED_AT = "2026-11-27T20:00:00Z";

const KEV: FeedItem = {
  id: "kev-1",
  title: "CVE-2026-1 — TYPO3 TYPO3 CMS — TYPO3 CMS Injection",
  url: "https://nvd.nist.gov/vuln/detail/CVE-2026-1",
  source: "CISA KEV",
  source_id: "cisa-kev",
  category: "intel",
  published_at: "2026-11-27T00:00:00Z",
  tags: [],
  severity: "critical",
  is_actively_exploited: true,
  has_poc: false,
  cve_id: "CVE-2026-1",
};

const NEWS: FeedItem = {
  id: "news-1",
  title: "Ransomware crew hits hospital chain",
  url: "https://example.com/news",
  source: "Dark Reading",
  source_id: "darkreading",
  category: "news",
  published_at: "2026-11-27T18:00:00Z",
  tags: [],
  is_actively_exploited: false,
  has_poc: false,
};

const TOOL: FeedItem = {
  ...NEWS,
  id: "tool-1",
  title: "a trending scanner repo",
  source: "GitHub Trending (Go)",
  source_id: "github-trending-go",
  category: "tools",
};

function mockFetch(generatedAt: string | null = GENERATED_AT) {
  const feeds: FeedsData = { generated_at: generatedAt, count: 3, items: [KEV, NEWS, TOOL] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = url.endsWith("feeds.json") ? feeds : [];
      return new Response(JSON.stringify(body), { status: 200 });
    })
  );
}

function renderApp() {
  return render(
    <ReadableModeProvider>
      <App />
    </ReadableModeProvider>
  );
}

describe("App views", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    mockFetch();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens on the threat brief with the three sections", async () => {
    renderApp();
    expect(await screen.findByRole("heading", { name: "Today's read" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Actively exploited" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Exploit code public" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "On the radar" })).toBeInTheDocument();
    // Doubled vendor/product words are collapsed in the summary.
    expect(await screen.findByText(/most recently in TYPO3 CMS\./)).toBeInTheDocument();
    // Brief cards show the cleaned title; KEV items carry no PoC badge.
    expect(screen.getByText("CVE-2026-1 — TYPO3 CMS — TYPO3 CMS Injection")).toBeInTheDocument();
    expect(screen.queryByText("PoC")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Threat brief" })).toHaveAttribute("aria-pressed", "true");
    // The brief has no filter bar and leaves out tools.
    expect(screen.queryByRole("textbox", { name: "Search" })).not.toBeInTheDocument();
    expect(screen.queryByText("a trending scanner repo")).not.toBeInTheDocument();
  });

  it("shows when the data was last updated on the brief and in the header", async () => {
    mockFetch(new Date(Date.now() - 9 * 3_600_000).toISOString());
    renderApp();
    const line = await screen.findByText(/^Updated .*\(9h ago\)$/);
    expect(line).toHaveTextContent(/^Updated [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M \S+ \(9h ago\)$/);
    expect(screen.getByText("updated 9h ago")).toBeInTheDocument();
  });

  it.each([
    ["missing", null],
    ["invalid", "not a date"],
  ])("says the update time is unknown when it is %s", async (_label, generatedAt) => {
    mockFetch(generatedAt);
    renderApp();
    expect(await screen.findByText("Update time unknown")).toBeInTheDocument();
    expect(screen.getByText("update time unknown")).toBeInTheDocument();
    expect(screen.queryByText(/never|NaN|Invalid Date/)).not.toBeInTheDocument();
  });

  it("reaches the full feed in one tap and keeps the filters", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: "Today's read" });

    await user.click(screen.getByRole("button", { name: "Full feed" }));

    expect(window.location.hash).toBe("#feed");
    expect(screen.getByRole("textbox", { name: "Search" })).toBeInTheDocument();
    expect(await screen.findByText("a trending scanner repo")).toBeInTheDocument();
    // The full feed renders titles as published.
    expect(screen.getByText("CVE-2026-1 — TYPO3 TYPO3 CMS — TYPO3 CMS Injection")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Search" }), "hospital");
    expect(screen.queryByText("a trending scanner repo")).not.toBeInTheDocument();
    expect(screen.getByText("Ransomware crew hits hospital chain")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Threat brief" }));
    expect(window.location.hash).toBe("");
    expect(screen.getByRole("heading", { name: "Today's read" })).toBeInTheDocument();
  });

  it("opens the full feed directly from #feed", async () => {
    window.history.replaceState(null, "", "/#feed");
    renderApp();
    expect(await screen.findByText("a trending scanner repo")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Today's read" })).not.toBeInTheDocument();
  });

  it("copies a CVE id to the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Copy CVE-2026-1 to clipboard" }));

    expect(writeText).toHaveBeenCalledWith("CVE-2026-1");
    expect(await screen.findByText("copied")).toBeInTheDocument();
  });
});
