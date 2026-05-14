"use client";

import { Drawer } from "@/features/shared/components/Drawer";
import { CodeWindow } from "@/features/shared/components/CodeWindow";
import { Button } from "@/features/shared/ui/Button";
import type { Finding } from "@/shared/findings/types";

export function MigrationDrawer({
  open,
  onClose,
  finding,
}: {
  open: boolean;
  onClose: () => void;
  finding: Finding;
}) {
  // Phase 7 will replace this with a real generator. For Phase 6 we
  // pull whatever SQL the finding body contains.
  const previewSql = extractSqlFromBody(finding.body) ?? FALLBACK_SQL(finding);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Preview · ${finding.title}`}
      subtitle={`${finding.id} · ${finding.affected_tables.join(", ")}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm">
            Add to migration plan
          </Button>
        </div>
      }
    >
      <section className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
            What this migration does
          </p>
          <div className="mt-2 text-[14px] leading-[1.6] text-[var(--color-body)] whitespace-pre-wrap">
            {finding.body}
          </div>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
            SQL preview
          </p>
          <CodeWindow language="postgres" code={previewSql} className="mt-2" />
        </div>
        {(finding.impact.lock_estimate ||
          finding.impact.rows_affected ||
          finding.impact.storage_reclaimed) && (
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
              Estimated impact
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 text-[13px]">
              {finding.impact.rows_affected != null && (
                <Row label="Rows affected" value={finding.impact.rows_affected.toLocaleString()} />
              )}
              {finding.impact.lock_estimate && (
                <Row label="Lock estimate" value={String(finding.impact.lock_estimate)} />
              )}
              {finding.impact.storage_reclaimed && (
                <Row label="Storage reclaimed" value={String(finding.impact.storage_reclaimed)} />
              )}
            </dl>
          </div>
        )}
      </section>
    </Drawer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-[var(--color-ash)]">{label}</dt>
      <dd className="font-mono text-[var(--color-ink)]">{value}</dd>
    </>
  );
}

function extractSqlFromBody(body: string): string | null {
  const m = body.match(/```sql\n([\s\S]+?)```/);
  return m ? m[1].trim() : null;
}

function FALLBACK_SQL(f: Finding): string {
  return `-- ${f.title}\n-- Phase 7 generators will replace this with a tool-aware migration.\n-- Affected: ${f.affected_columns.join(", ")}`;
}
