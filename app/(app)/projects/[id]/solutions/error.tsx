"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/features/shared/ui/Button";

export default function SolutionsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error during dev so the black-screen failure mode is
    // never silent again. Production should send this to an error tracker.
    // eslint-disable-next-line no-console
    console.error("[solutions] render error:", error);
  }, [error]);

  return (
    <main className="mx-auto max-w-[720px] px-8 py-24">
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-accent-red)]">
        Solutions failed to render
      </p>
      <h1 className="mt-3 font-display text-[44px] leading-[1.05] tracking-[-0.02em] text-[var(--color-ink)]">
        Something broke while analyzing this schema.
      </h1>
      <p className="mt-5 text-[15px] leading-[1.55] text-[var(--color-body)]">
        The analyzer hit an exception or the page failed to render. The error
        message is below. If your schema is very large, try the demo first —
        if that works, the issue is specific to your schema and we&apos;d like
        to know what tripped it.
      </p>
      <pre className="mt-6 max-h-[260px] overflow-auto rounded-[10px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] p-4 font-mono text-[12px] text-[var(--color-accent-red)]">
        {error.message}
        {error.stack ? `\n\n${error.stack}` : ""}
      </pre>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <Link href="/projects">
          <Button variant="outline">Back to projects</Button>
        </Link>
        <Link href="/projects/demo/solutions">
          <Button variant="ghost">Open demo</Button>
        </Link>
      </div>
    </main>
  );
}
