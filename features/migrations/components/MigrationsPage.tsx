"use client";

import { useMemo, useState } from "react";
import { Button } from "@/features/shared/ui/Button";
import { Timeline } from "./Timeline";
import { FrameworkPicker } from "./FrameworkPicker";
import { StatsBar } from "./StatsBar";
import { ExportDrawer } from "./ExportDrawer";
import type { Migration, Framework } from "@/features/migrations/lib/types";

export function MigrationsPage({
  projectName,
  migrations,
}: {
  projectName: string;
  migrations: Migration[];
}) {
  const [framework, setFramework] = useState<Framework>("raw-sql");
  const [exportOpen, setExportOpen] = useState(false);
  const [cutoff, setCutoff] = useState(
    Math.min(3, Math.max(1, Math.floor(migrations.length / 2))),
  );

  const thisRelease = useMemo(
    () => migrations.slice(0, cutoff),
    [migrations, cutoff],
  );

  return (
    <main className="mx-auto max-w-[1100px] px-8 pt-12 pb-32">
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
        Migrations · {projectName}
      </p>
      <h1 className="mt-3 font-display text-[68px] leading-[0.95] tracking-[-0.025em] text-[var(--color-ink)]">
        Ship the next{" "}
        <span className="italic text-[var(--color-charcoal)]">release.</span>
      </h1>
      <p className="mt-5 max-w-[620px] text-[16px] leading-[1.55] text-[var(--color-body)]">
        Each accepted finding becomes a migration. Order them, draw a cutoff
        line for what ships this release, export to your migration tool of
        choice. Schema Studio never runs anything against your database.
      </p>

      <StatsBar migrations={migrations} />

      <section className="mt-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
          Target framework
        </p>
        <div className="mt-3">
          <FrameworkPicker value={framework} onChange={setFramework} />
        </div>
      </section>

      <section className="mt-12 flex items-center justify-between gap-4 border-b border-[var(--color-hairline)] pb-4">
        <h2 className="font-display text-[28px] leading-none tracking-[-0.015em] text-[var(--color-ink)]">
          Release train
        </h2>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] text-[var(--color-ash)]">
            cutoff · {cutoff} migration{cutoff === 1 ? "" : "s"} this release
          </span>
          <input
            type="range"
            min={1}
            max={Math.max(1, migrations.length)}
            value={cutoff}
            onChange={(e) => setCutoff(Number(e.target.value))}
            className="w-32 accent-[var(--color-accent-orange)]"
          />
          <Button
            size="sm"
            variant="primary"
            disabled={thisRelease.length === 0}
            onClick={() => setExportOpen(true)}
          >
            Export {thisRelease.length}
          </Button>
        </div>
      </section>

      <Timeline migrations={migrations} cutoffIndex={cutoff} />

      <ExportDrawer
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        migrations={thisRelease}
        framework={framework}
      />
    </main>
  );
}
