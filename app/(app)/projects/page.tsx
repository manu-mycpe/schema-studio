import Link from "next/link";
import { Button } from "@/features/shared/ui/Button";
import { ImportLauncher } from "@/features/ingest/components/ImportLauncher";

export default function ProjectsIndexPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-8 pt-16 pb-24">
      <div className="mb-12 flex items-end justify-between">
        <div>
          <h1 className="font-display text-[56px] leading-[1.0] tracking-[-0.03em]">
            Projects
          </h1>
          <p className="mt-3 text-[15px] text-[var(--color-charcoal)]">
            One project per imported schema.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/projects/demo/canvas">
            <Button variant="outline">Open demo</Button>
          </Link>
          <ImportLauncher variant="primary" />
        </div>
      </div>

      {/* Empty state (Phase 0) */}
      <div className="rounded-[12px] border border-dashed border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/40 px-8 py-16 text-center">
        <p className="font-display text-[28px] tracking-[-0.02em] text-[var(--color-ink)]">
          No schemas yet
        </p>
        <p className="mt-3 max-w-[480px] mx-auto text-[14px] text-[var(--color-charcoal)] leading-[1.6]">
          Paste a prompt into your coding agent, upload the resulting markdown
          file — and we&apos;ll do the rest. Or run our introspection SQL, or
          paste DDL. We never touch your database.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <ImportLauncher variant="primary" />
          <Link href="/projects/demo/canvas">
            <Button variant="ghost">Open demo project</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
