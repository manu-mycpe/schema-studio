"use client";

import { TimelineRow } from "./TimelineRow";
import type { Migration } from "@/features/migrations/lib/types";

/**
 * The "release train" timeline. A single vertical hairline with numbered
 * markers and a cutoff line separating "this release" from "future".
 */
export function Timeline({
  migrations,
  cutoffIndex,
  onPreview,
  selectedId,
}: {
  migrations: Migration[];
  cutoffIndex?: number;
  onPreview?: (m: Migration) => void;
  selectedId?: string;
}) {
  return (
    <div className="relative mt-8">
      {/* Spine */}
      <span className="absolute top-0 bottom-0 left-2 w-px bg-[var(--color-hairline-strong)]" />
      <ul className="space-y-5">
        {migrations.map((m, i) => (
          <li key={m.id} className="relative">
            {cutoffIndex === i && <CutoffLine />}
            <TimelineRow
              migration={m}
              onPreview={onPreview}
              selected={selectedId === m.id}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function CutoffLine() {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--color-canvas)] font-mono text-[10px] text-[var(--color-accent-orange)]">
        ⌄
      </span>
      <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--color-accent-orange)]">
        Release cutoff · everything below ships next train
      </span>
      <span className="ml-2 grow border-t border-dashed border-[var(--color-accent-orange)]/40" />
    </div>
  );
}
