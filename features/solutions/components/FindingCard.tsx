"use client";

import { memo, useState } from "react";
import { Button } from "@/features/shared/ui/Button";
import { Pill } from "@/features/shared/ui/Pill";
import { SourcePill } from "@/features/shared/components/SourcePill";
import { MiniCanvas } from "./MiniCanvas";
import { MigrationDrawer } from "./MigrationDrawer";
import { ExplainDrawer } from "./ExplainDrawer";
import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";

const SEV_VARIANT = {
  critical: "red" as const,
  warning: "amber" as const,
  info: "neutral" as const,
};

function FindingCardInner({
  finding,
  schema,
}: {
  finding: Finding;
  schema: Schema;
}) {
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  // Lazy-mount drawers: we only mount each drawer after the user opens it
  // once. Avoids 150 cards × 2 drawers worth of DOM on first paint and
  // (more importantly) defers the /api/ai/explain call until first click.
  const [migrationMounted, setMigrationMounted] = useState(false);
  const [explainMounted, setExplainMounted] = useState(false);

  const openExplain = () => {
    setExplainMounted(true);
    setExplainOpen(true);
  };

  return (
    <article
      className="rounded-[14px] border border-[var(--color-hairline)] bg-[var(--color-surface-card)] p-6 transition-colors hover:border-[var(--color-hairline-strong)]"
      style={{
        // Skip layout/paint of off-screen cards. Over-estimate intrinsic
        // height to keep scroll-position jumps minimal as cards reveal.
        contentVisibility: "auto",
        containIntrinsicSize: "480px",
      }}
    >
      <header className="mb-4 flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SourcePill source={finding.source} />
          <code className="font-mono text-[11px] text-[var(--color-ash)]">
            {finding.id}
          </code>
          <Pill variant={SEV_VARIANT[finding.severity]}>{finding.severity}</Pill>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-[var(--color-ash)]">
          {(finding.confidence * 100).toFixed(0)}% confidence
        </span>
      </header>

      <div className="grid gap-6 md:grid-cols-[1fr_380px]">
        <div>
          <button
            type="button"
            onClick={openExplain}
            className="block w-full cursor-pointer text-left"
            aria-label={`Explain ${finding.title}`}
          >
            <h3 className="font-display text-[22px] leading-[1.2] tracking-[-0.015em] text-[var(--color-ink)] transition-colors group-hover:text-[var(--color-accent-orange)] hover:underline decoration-[var(--color-accent-orange)] underline-offset-4">
              {finding.title}
            </h3>
            <p className="mt-3 text-[14px] leading-[1.6] text-[var(--color-body)]">
              {firstParagraph(finding.body)}
            </p>
          </button>
          {finding.cited_by && finding.cited_by.length > 1 && (
            <p className="mt-3 font-mono text-[11px] text-[var(--color-ash)]">
              Cited by: {finding.cited_by.join(" · ")}
            </p>
          )}
          {(finding.impact.rows_affected != null ||
            finding.impact.storage_reclaimed ||
            finding.impact.lock_estimate) && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] text-[var(--color-ash)]">
              {finding.impact.rows_affected != null && (
                <span>
                  <strong className="font-medium text-[var(--color-ink)]">
                    {finding.impact.rows_affected.toLocaleString()}
                  </strong>{" "}
                  rows affected
                </span>
              )}
              {finding.impact.storage_reclaimed && (
                <span>
                  <strong className="font-medium text-[var(--color-ink)]">
                    {String(finding.impact.storage_reclaimed)}
                  </strong>{" "}
                  reclaimed
                </span>
              )}
              {finding.impact.lock_estimate && (
                <span>
                  <strong className="font-medium text-[var(--color-ink)]">
                    {String(finding.impact.lock_estimate)}
                  </strong>{" "}
                  lock
                </span>
              )}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setMigrationMounted(true);
                setMigrationOpen(true);
              }}
            >
              Preview migration
            </Button>
            <button
              onClick={openExplain}
              className="text-[13px] font-medium text-[var(--color-charcoal)] hover:text-[var(--color-ink)]"
            >
              Explain →
            </button>
            <button className="text-[13px] font-medium text-[var(--color-ash)] hover:text-[var(--color-charcoal)]">
              Dismiss
            </button>
          </div>
        </div>
        <MiniCanvas
          schema={schema}
          affectedTables={finding.affected_tables}
          affectedColumns={finding.affected_columns}
        />
      </div>

      {migrationMounted && (
        <MigrationDrawer
          open={migrationOpen}
          onClose={() => setMigrationOpen(false)}
          finding={finding}
        />
      )}
      {explainMounted && (
        <ExplainDrawer
          open={explainOpen}
          onClose={() => setExplainOpen(false)}
          finding={finding}
          schema={schema}
        />
      )}
    </article>
  );
}

export const FindingCard = memo(FindingCardInner);

function firstParagraph(body: string): string {
  const idx = body.indexOf("\n\n");
  return idx > -1 ? body.slice(0, idx) : body;
}
