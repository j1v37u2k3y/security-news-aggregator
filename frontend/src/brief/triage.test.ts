import { describe, it, expect } from "vitest";
import type { FeedItem } from "../types";
import { cleanTitle } from "../titles";
import {
  briefAnchor,
  buildThreatBrief,
  productKey,
  productName,
  EXPLOITED_CAP,
  RADAR_CAP,
} from "./triage";

const NOW = Date.parse("2026-11-27T20:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

let seq = 0;
function item(overrides: Partial<FeedItem>): FeedItem {
  seq += 1;
  return {
    id: `id-${seq}`,
    title: `Item ${seq}`,
    url: "https://example.com",
    source: "Example",
    source_id: "example",
    category: "news",
    published_at: hoursAgo(1),
    tags: [],
    severity: null,
    is_actively_exploited: false,
    has_poc: false,
    ...overrides,
  };
}

describe("cleanTitle", () => {
  it("collapses immediately repeated words case-insensitively", () => {
    expect(cleanTitle("TYPO3 TYPO3 CMS")).toBe("TYPO3 CMS");
    expect(cleanTitle("WordPress wordpress Core  RCE")).toBe("WordPress Core RCE");
  });

  it("leaves titles without repeats unchanged", () => {
    expect(cleanTitle("Git LFS may execute commands")).toBe("Git LFS may execute commands");
  });
});

describe("productName / productKey", () => {
  it("reads the product segment of a CISA KEV title", () => {
    expect(productName("CVE-2026-1 — WordPress WordPress Core — WordPress Core TOCTOU")).toBe(
      "WordPress Core"
    );
  });

  it("strips ZDI, Exploit-DB and Pwn2Own prefixes", () => {
    expect(productKey("ZDI-26-1154: Oracle Outside In Technology PNG Parsing")).toBe("oracle outside");
    expect(productKey("ZDI-26-1149: (Pwn2Own) Oracle Autonomous AI Database")).toBe("oracle autonomous");
    expect(productName("[remote] Ruflo MCP Bridge 3.16.2 - Remote Code Execution (RCE)")).toBe(
      "Ruflo MCP Bridge 3.16.2"
    );
    expect(productName("Nightscout < 15.0.8: Stored XSS")).toBe("Nightscout < 15.0.8");
  });
});

describe("buildThreatBrief", () => {
  it("puts actively exploited items first, newest first, capped", () => {
    const kev = Array.from({ length: EXPLOITED_CAP + 3 }, (_, i) =>
      item({ category: "intel", is_actively_exploited: true, published_at: hoursAgo(i * 10) })
    );
    const brief = buildThreatBrief([...kev].reverse(), NOW);
    expect(brief.exploited.items).toHaveLength(EXPLOITED_CAP);
    expect(brief.exploited.items[0].id).toBe(kev[0].id);
    expect(brief.exploited.items[1].id).toBe(kev[1].id);
  });

  it("ranks PoC items: CVE first, then source priority, then severity, then recency", () => {
    const noCveZdi = item({ has_poc: true, source_id: "zdi", title: "A one" });
    const fdCve = item({ has_poc: true, source_id: "fulldisclosure", cve_id: "CVE-1", title: "B one" });
    const zdiCve = item({ has_poc: true, source_id: "zdi", cve_id: "CVE-2", title: "C one" });
    const zdiCveCritical = item({
      has_poc: true,
      source_id: "zdi",
      cve_id: "CVE-3",
      severity: "critical",
      published_at: hoursAgo(30),
      title: "D one",
    });
    const brief = buildThreatBrief([noCveZdi, fdCve, zdiCve, zdiCveCritical], NOW);
    expect(brief.poc.items.map((i) => i.id)).toEqual([
      zdiCveCritical.id,
      zdiCve.id,
      fdCve.id,
      noCveZdi.id,
    ]);
  });

  it("collapses same-product PoC items to two and drops repeated CVEs", () => {
    const oracle = Array.from({ length: 4 }, (_, i) =>
      item({ has_poc: true, cve_id: `CVE-O-${i}`, title: `ZDI-26-${i}: Oracle Outside In BMP bug ${i}` })
    );
    const dupA = item({ has_poc: true, cve_id: "CVE-G", title: "Git LFS may run commands" });
    const dupB = item({ has_poc: true, cve_id: "CVE-G", title: "Git LFS may run commands in pkg" });
    const brief = buildThreatBrief([...oracle, dupA, dupB], NOW);
    const ids = brief.poc.items.map((i) => i.id);
    expect(ids.filter((id) => oracle.some((o) => o.id === id))).toHaveLength(2);
    expect(ids.filter((id) => id === dupA.id || id === dupB.id)).toHaveLength(1);
  });

  it("keeps distinct advisories that share a title prefix but no product delimiter", () => {
    const osv = ["pkgA", "pkgB", "pkgC"].map((pkg, i) =>
      item({ has_poc: true, source_id: "github-advisories", cve_id: `CVE-P-${i}`, title: `Path Traversal in ${pkg}` })
    );
    const edb = ["Foo 1.0 - SQLi", "Bar 2.1 - RCE", "Baz 3.0 - XSS"].map((rest, i) =>
      item({ has_poc: true, source_id: "exploit-db", cve_id: `CVE-W-${i}`, title: `[webapps] WordPress Plugin ${rest}` })
    );
    const brief = buildThreatBrief([...osv, ...edb], NOW);
    const ids = brief.poc.items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([...osv, ...edb].map((i) => i.id)));
  });

  it("keeps distinct reply-thread and bracket-tagged Full Disclosure posts", () => {
    const titles = [
      "Re: Defense in depth -- Foo",
      "Re: Bar RCE advisory",
      "Fwd: Baz auth bypass",
      "[SYSS-2026-001]: ProductA - SQLi",
      "[SYSS-2026-002]: ProductB - XSS",
      "[SYSS-2026-003]: ProductC - RCE",
    ];
    const posts = titles.map((title) => item({ has_poc: true, source_id: "fulldisclosure", title }));
    const brief = buildThreatBrief(posts, NOW);
    expect(brief.poc.items.map((i) => i.id)).toEqual(expect.arrayContaining(posts.map((p) => p.id)));
    expect(productName("[SYSS-2026-001]: ProductA - SQLi")).toBe("ProductA");
    expect(productKey("Re: Bar RCE advisory")).toBe("bar rce advisory");
  });

  it("keeps PoC items within 72h, widening to 7 days only when too few", () => {
    const fresh = [1, 2, 3].map((h) => item({ has_poc: true, published_at: hoursAgo(h), title: `P${h} x` }));
    const old = item({ has_poc: true, published_at: hoursAgo(100), title: "Old x" });
    const withFresh = buildThreatBrief([...fresh, old], NOW);
    expect(withFresh.poc.windowHours).toBe(72);
    expect(withFresh.poc.items.map((i) => i.id)).not.toContain(old.id);

    const sparse = buildThreatBrief([fresh[0], old], NOW);
    expect(sparse.poc.windowHours).toBe(168);
    expect(sparse.poc.items.map((i) => i.id)).toContain(old.id);
  });

  it("fills the radar with recent news/intel not shown above, excluding KEV", () => {
    const news = Array.from({ length: RADAR_CAP + 2 }, (_, i) =>
      item({ category: "news", published_at: hoursAgo(i + 1) })
    );
    const kev = item({ category: "intel", is_actively_exploited: true });
    const tool = item({ category: "tools" });
    const stale = item({ category: "intel", published_at: hoursAgo(40) });
    const brief = buildThreatBrief([kev, tool, stale, ...news], NOW);
    const ids = brief.radar.items.map((i) => i.id);
    expect(ids).toHaveLength(RADAR_CAP);
    expect(ids[0]).toBe(news[0].id);
    expect(ids).not.toContain(kev.id);
    expect(ids).not.toContain(tool.id);
    expect(ids).not.toContain(stale.id);
  });

  it("summarises counts and headline products", () => {
    const kev = item({
      category: "intel",
      is_actively_exploited: true,
      title: "CVE-2026-9 — Drupal Drupal Core — Drupal Core bug",
    });
    const brief = buildThreatBrief([kev], NOW);
    expect(brief.summary[0]).toBe(
      "1 vulnerability is confirmed exploited in the wild (CISA KEV), most recently in Drupal Core."
    );
  });

  it("says nothing is urgent when every bucket is empty", () => {
    expect(buildThreatBrief([], NOW).summary).toEqual([
      "Nothing urgent in the latest data. The full feed has everything else.",
    ]);
  });
});

describe("briefAnchor", () => {
  it("uses the build time when valid, else the fallback", () => {
    expect(briefAnchor("2026-11-27T20:00:00Z", 5)).toBe(NOW);
    expect(briefAnchor(null, 5)).toBe(5);
    expect(briefAnchor("garbage", 5)).toBe(5);
  });
});
