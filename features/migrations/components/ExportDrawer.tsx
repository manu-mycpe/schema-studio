"use client";

import { useMemo, useState } from "react";
import { Drawer } from "@/features/shared/components/Drawer";
import { Button } from "@/features/shared/ui/Button";
import { CodeWindow } from "@/features/shared/components/CodeWindow";
import { generate } from "@/features/migrations/lib/generators";
import { pitfallsFor } from "@/features/migrations/lib/pitfalls";
import type { Migration, Framework } from "@/features/migrations/lib/types";

export function ExportDrawer({
  open,
  onClose,
  migrations,
  framework,
}: {
  open: boolean;
  onClose: () => void;
  migrations: Migration[];
  framework: Framework;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const bundles = useMemo(
    () => migrations.map((m) => generate(framework, m)),
    [migrations, framework],
  );
  const active = bundles[activeIdx];
  const activeMig = migrations[activeIdx];
  const pitfalls = useMemo(
    () =>
      activeMig
        ? pitfallsFor({ framework, migration: activeMig })
        : [],
    [activeMig, framework],
  );

  async function downloadZip() {
    // Simple JSON download for now; v1.5 would assemble a real .zip.
    const blob = new Blob(
      [
        JSON.stringify(
          {
            framework,
            generated_at: new Date().toISOString(),
            bundles: bundles.map((b, i) => ({
              title: migrations[i].title,
              files: b.files,
              commit_message: b.commit_message,
              pr_body_md: b.pr_body_md,
            })),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `schema-studio-${framework}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Export migrations"
      subtitle={`${migrations.length} migration${migrations.length === 1 ? "" : "s"} · ${framework}`}
      width={680}
      footer={
        <div className="flex justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={downloadZip}>
            Download bundle
          </Button>
        </div>
      }
    >
      <section className="space-y-6">
        {/* Migration picker */}
        <div className="flex flex-wrap gap-1.5">
          {migrations.map((m, i) => (
            <button
              key={m.id}
              onClick={() => setActiveIdx(i)}
              className={
                "rounded-full border px-2.5 py-1 font-mono text-[11px] " +
                (i === activeIdx
                  ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-canvas)]"
                  : "border-[var(--color-hairline-strong)] text-[var(--color-charcoal)] hover:text-[var(--color-ink)]")
              }
            >
              {String(m.sequence).padStart(2, "0")} · {m.id}
            </button>
          ))}
        </div>

        {active && activeMig && (
          <>
            {/* File preview */}
            {active.files.map((file, i) => (
              <div key={i}>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
                  {file.path}
                </p>
                <CodeWindow
                  language={file.path.split(".").pop() ?? "txt"}
                  code={file.content}
                />
              </div>
            ))}

            {/* Pitfalls */}
            {pitfalls.length > 0 && (
              <div>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
                  Pitfalls for {framework}
                </p>
                <ul className="space-y-2">
                  {pitfalls.map((p, i) => (
                    <li
                      key={i}
                      className="rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] px-4 py-3 text-[13px] leading-[1.55] text-[var(--color-body)]"
                    >
                      {p.body}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* PR body */}
            <div>
              <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
                Commit / PR body
              </p>
              <div className="rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] px-4 py-3 font-mono text-[12px] leading-[1.6] text-[var(--color-body)] whitespace-pre-wrap">
                {active.commit_message}
                {"\n\n"}
                {active.pr_body_md}
              </div>
            </div>
          </>
        )}
      </section>
    </Drawer>
  );
}
