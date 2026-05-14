"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/features/shared/ui/Button";
import { SolutionsPage } from "./SolutionsPage";
import { lint } from "@/features/linter/engine";
import { normalize } from "@/features/normalizer";
import { mergeFindings } from "@/shared/findings/merge";
import { computeScores, type SourceScore } from "@/shared/findings/score";
import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";

type Analysis = { findings: Finding[]; scores: SourceScore[] };

/**
 * Client-side solutions loader for preview-mode projects (dev without
 * Clerk/DB). Reads the uploaded schema from sessionStorage, runs the
 * linter + normalizer locally (both pure functions) AFTER the first paint
 * so the user sees the "analyzing…" frame instead of a black screen, then
 * renders the regular SolutionsPage. AI is skipped in preview.
 *
 * Critical: analyzers used to live in a useMemo, which meant they ran
 * synchronously in the same render as `setSchema`. On a 200-table schema
 * that's a 1-3s long task blocking first paint. Now we set schema, paint
 * a spinner, then queue the analyzer pass via requestIdleCallback (with
 * setTimeout fallback) — the spinner is guaranteed to show first.
 */
export function PreviewSolutionsLoader({ projectId }: { projectId: string }) {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [name, setName] = useState<string>(projectId);
  const [missing, setMissing] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [stage, setStage] = useState<"loading" | "analyzing" | "ready">(
    "loading",
  );

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`schema-studio:schema:${projectId}`);
      if (!raw) {
        setMissing(true);
        return;
      }
      setSchema(JSON.parse(raw) as Schema);
      const meta = sessionStorage.getItem(`schema-studio:project:${projectId}`);
      if (meta) {
        try {
          const parsed = JSON.parse(meta) as { name?: string };
          if (parsed.name) setName(parsed.name);
        } catch {
          /* ignore */
        }
      }
    } catch {
      setMissing(true);
    }
  }, [projectId]);

  useEffect(() => {
    if (!schema) return;
    setStage("analyzing");
    setAnalysis(null);

    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      // Worst case ~1-3s on a 200-table schema. This still blocks the
      // main thread — but the previous frame has already painted the
      // "analyzing…" state by the time this fires.
      const linterFindings = lint(schema);
      const normFindings = normalize(schema);
      const findings = mergeFindings(linterFindings, normFindings);
      const scores = computeScores(findings);
      if (cancelled) return;
      setAnalysis({ findings, scores });
      setStage("ready");
    };

    // requestIdleCallback yields to the browser to paint first; setTimeout
    // is the Safari fallback (no rIC support there).
    const ric = typeof window !== "undefined" ? window.requestIdleCallback : undefined;
    const handle = ric
      ? ric(run, { timeout: 50 })
      : (setTimeout(run, 0) as unknown as number);

    return () => {
      cancelled = true;
      if (ric && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(handle);
      } else {
        clearTimeout(handle);
      }
    };
  }, [schema]);

  if (missing) {
    return (
      <main className="mx-auto max-w-[640px] px-8 py-32 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
          Preview snapshot not found
        </p>
        <h2 className="mt-3 font-display text-[36px] leading-[1.1] tracking-[-0.02em]">
          This preview project is empty.
        </h2>
        <p className="mt-4 text-[14px] leading-[1.55] text-[var(--color-charcoal)]">
          Preview projects are only stored in this browser tab&apos;s memory.
          They&apos;re cleared on tab close. Re-import to continue, or open the
          built-in demo.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/projects">
            <Button variant="primary">Back to projects</Button>
          </Link>
          <Link href="/projects/demo/solutions">
            <Button variant="outline">Open demo</Button>
          </Link>
        </div>
      </main>
    );
  }

  if (!schema || stage !== "ready" || !analysis) {
    const label =
      stage === "analyzing"
        ? `analyzing schema · ${schema?.tables.length ?? 0} tables…`
        : "loading schema…";
    return (
      <main className="mx-auto grid min-h-[60vh] max-w-[1200px] place-items-center px-8">
        <div className="text-center">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-accent-orange)]" />
            {label}
          </p>
          <p className="mt-4 max-w-[420px] text-[13px] leading-[1.55] text-[var(--color-ash)]">
            Running linter and normalizer locally. Large schemas can take a
            second or two.
          </p>
        </div>
      </main>
    );
  }

  return (
    <SolutionsPage
      schema={schema}
      findings={analysis.findings}
      scores={analysis.scores}
      projectName={name}
    />
  );
}
