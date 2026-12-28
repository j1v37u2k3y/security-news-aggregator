import { useMemo } from "react";
import type { FeedItem } from "../types";
import { briefAnchor, buildThreatBrief, type BriefBucket } from "../brief/triage";
import { describeUpdateTime, useNow } from "../time";
import { BionicText } from "../readable-mode/BionicText";
import { FeedCard } from "./FeedCard";
import { FeedGrid } from "./FeedGrid";

interface ThreatBriefProps {
  items: FeedItem[];
  /** Feed build time; shown to the reader and anchors the freshness windows. */
  generatedAt: string | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenFullFeed: () => void;
}

const GRID = "grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4";

interface SectionTone {
  /** Accent bar beside the heading. */
  bar: string;
  /** Heading text color. */
  text: string;
}

/** Severity coding reuses the colors FeedCard already uses for the same signals. */
const TONES: Record<"exploited" | "poc" | "radar", SectionTone> = {
  exploited: { bar: "bg-red-500", text: "text-red-400" },
  poc: { bar: "bg-orange-500", text: "text-orange-400" },
  radar: { bar: "bg-blue-500", text: "text-blue-400" },
};

function windowLabel(hours: number | null): string {
  if (hours === null) return "latest";
  if (hours % 24 === 0 && hours >= 48) return `past ${hours / 24} days`;
  return `past ${hours}h`;
}

interface BriefSectionProps {
  id: string;
  title: string;
  description: string;
  bucket: BriefBucket;
  tone: SectionTone;
  emptyText: string;
}

function BriefSection({ id, title, description, bucket, tone, emptyText }: BriefSectionProps) {
  const headingId = `brief-${id}`;
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex items-start gap-3">
        <span className={`mt-1 w-1 self-stretch min-h-8 rounded-full ${tone.bar}`} aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h2 id={headingId} className={`text-sm font-mono font-medium uppercase tracking-wide ${tone.text}`}>
              {title}
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {bucket.items.length} · {windowLabel(bucket.windowHours)}
            </span>
          </div>
          <p className="text-[13px] text-slate-400">{description}</p>
        </div>
      </div>

      {bucket.items.length > 0 ? (
        <div className={GRID}>
          {bucket.items.map((item) => (
            <FeedCard key={item.id} item={item} cleanTitles />
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500 bg-surface-2 border border-border rounded-lg px-4 py-3">
          {emptyText}
        </p>
      )}
    </section>
  );
}

/** When the data was last updated. Its own component so ticks don't re-render the cards. */
function UpdatedLine({ generatedAt }: { generatedAt: string | null }) {
  const updated = describeUpdateTime(generatedAt, useNow());
  return (
    <p className="mb-3 text-sm text-slate-300">
      {updated ? (
        <>
          Updated <time dateTime={generatedAt ?? undefined}>{updated.absolute}</time> ({updated.relative})
        </>
      ) : (
        "Update time unknown"
      )}
    </p>
  );
}

/** The default landing view: a short "Today's read" plus three ranked buckets. */
export function ThreatBrief({
  items,
  generatedAt,
  isLoading,
  error,
  onRetry,
  onOpenFullFeed,
}: ThreatBriefProps) {
  const brief = useMemo(
    () => buildThreatBrief(items, briefAnchor(generatedAt, Date.now())),
    [items, generatedAt]
  );

  // Loading and load-failure states are shared with the full feed.
  if (items.length === 0 && (isLoading || error)) {
    return (
      <FeedGrid
        items={[]}
        isLoading={isLoading}
        hasMore={false}
        error={error}
        onLoadMore={() => {}}
        onRetry={onRetry}
      />
    );
  }

  return (
    <div className="space-y-8 pb-8">
      <section
        aria-labelledby="brief-todays-read"
        className="rm-card bg-surface-2 border border-border rounded-lg p-5"
      >
        <h2 id="brief-todays-read" className="text-xs font-mono font-medium uppercase tracking-wide text-slate-400 mb-2">
          Today&apos;s read
        </h2>
        <UpdatedLine generatedAt={generatedAt} />
        <div className="space-y-1.5 text-[15px] leading-relaxed text-slate-200">
          {brief.summary.map((line) => (
            <p key={line}>
              <BionicText text={line} />
            </p>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenFullFeed}
          className="mt-4 text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
        >
          see all {items.length.toLocaleString()} items in the full feed →
        </button>
      </section>

      <BriefSection
        id="exploited"
        title="Actively exploited"
        description="Confirmed exploited in the wild (CISA KEV). Patch or mitigate these first."
        bucket={brief.exploited}
        tone={TONES.exploited}
        emptyText="No actively exploited vulnerabilities in the latest data."
      />
      <BriefSection
        id="poc"
        title="Exploit code public"
        description="Public proof-of-concept code or fresh advisories. Ranked by CVE, source and severity."
        bucket={brief.poc}
        tone={TONES.poc}
        emptyText="No new public exploit code in this window."
      />
      <BriefSection
        id="radar"
        title="On the radar"
        description="Notable security news and threat intel."
        bucket={brief.radar}
        tone={TONES.radar}
        emptyText="No new news or intel in this window."
      />
    </div>
  );
}
