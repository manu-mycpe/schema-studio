"use client";

import { useEffect, useMemo, useState } from "react";
import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import type { SourceScore } from "@/shared/findings/score";
import { groupBySource } from "@/features/solutions/lib/group";
import { ScoreCard } from "./ScoreCard";
import { ChapterDivider } from "./ChapterDivider";
import { FilterBar, type SolutionFilters } from "./FilterBar";
import { FindingCard } from "./FindingCard";
import { AskFab } from "@/features/shared/components/AskFab";
import { Button } from "@/features/shared/ui/Button";

// 25 × 3 chapters = 75 cards max on first paint. Each card is a thin
// shell — MiniCanvas lazy-mounts via IntersectionObserver, drawers
// lazy-mount on first click, and `content-visibility: auto` lets the
// browser skip layout/paint of off-screen cards.
const PAGE_SIZE = 25;

export function SolutionsPage({
  schema,
  findings,
  scores,
  projectName,
}: {
  schema: Schema;
  findings: Finding[];
  scores: SourceScore[];
  projectName: string;
}) {
  const [filters, setFilters] = useState<SolutionFilters>({ source: "all" });

  const filtered = useMemo(() => {
    return findings.filter((f) => {
      if (filters.source !== "all" && f.source !== filters.source) return false;
      return true;
    });
  }, [findings, filters]);

  const counts = useMemo(() => {
    return {
      all: findings.length,
      normalizer: findings.filter((f) => f.source === "normalizer").length,
      linter: findings.filter((f) => f.source === "linter").length,
      ai: findings.filter((f) => f.source === "ai").length,
    };
  }, [findings]);

  const chapters = useMemo(() => groupBySource(filtered), [filtered]);

  // Per-chapter pagination: track how many findings to render per chapter id.
  // Resets to PAGE_SIZE whenever filters change so users don't see a stale
  // "show more" count for a different filter.
  const [visiblePerChapter, setVisiblePerChapter] = useState<
    Record<string, number>
  >({});
  useEffect(() => {
    setVisiblePerChapter({});
  }, [filters]);

  return (
    <main className="mx-auto max-w-[1200px] px-8 pt-12 pb-32">
      <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent-orange)] shadow-[0_0_8px_var(--color-accent-orange-glow)]" />
        Schema audit · {projectName}
      </p>
      <h1 className="mt-3 font-display text-[76px] leading-[0.95] tracking-[-0.03em] text-[var(--color-ink)]">
        Three readings of{" "}
        <span className="italic text-[var(--color-charcoal)]">one schema.</span>
      </h1>
      <p className="mt-5 max-w-[620px] text-[17px] leading-[1.55] text-[var(--color-body)]">
        Formal normalization, deterministic linter, Claude. Three independent
        passes reconciled into one list. Open any finding to preview a
        migration or talk it through.
      </p>

      <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {scores.map((s) => (
          <ScoreCard key={s.source} score={s} />
        ))}
      </div>

      <FilterBar filters={filters} onChange={setFilters} counts={counts} />

      {chapters.map((ch) => {
        const visible = visiblePerChapter[ch.id] ?? PAGE_SIZE;
        const shown = ch.findings.slice(0, visible);
        const remaining = ch.findings.length - shown.length;
        return (
          <section key={ch.id}>
            <ChapterDivider
              numeral={ch.numeral}
              title={ch.title}
              subtitle={ch.subtitle}
              count={ch.findings.length}
            />
            <div className="grid gap-4">
              {ch.findings.length === 0 ? (
                <div className="rounded-[14px] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-card)]/30 p-8 text-center">
                  <p className="font-display text-[20px] text-[var(--color-charcoal)]">
                    No findings.
                  </p>
                  <p className="mt-2 text-[12.5px] text-[var(--color-ash)]">
                    Either the schema is clean by this source — or our filters
                    hid everything.
                  </p>
                </div>
              ) : (
                <>
                  {shown.map((f) => (
                    <FindingCard key={f.id} finding={f} schema={schema} />
                  ))}
                  {remaining > 0 && (
                    <div className="flex items-center justify-between rounded-[12px] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-card)]/30 px-5 py-4">
                      <p className="font-mono text-[11.5px] text-[var(--color-ash)]">
                        Showing{" "}
                        <span className="text-[var(--color-ink)]">
                          {shown.length}
                        </span>{" "}
                        of{" "}
                        <span className="text-[var(--color-ink)]">
                          {ch.findings.length}
                        </span>{" "}
                        findings · sorted by severity
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setVisiblePerChapter((prev) => ({
                              ...prev,
                              [ch.id]: visible + PAGE_SIZE,
                            }))
                          }
                        >
                          Show {Math.min(PAGE_SIZE, remaining)} more
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setVisiblePerChapter((prev) => ({
                              ...prev,
                              [ch.id]: ch.findings.length,
                            }))
                          }
                        >
                          Show all
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        );
      })}

      <AskFab />
    </main>
  );
}
