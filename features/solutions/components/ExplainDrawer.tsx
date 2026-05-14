"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Drawer } from "@/features/shared/components/Drawer";
import { SourcePill } from "@/features/shared/components/SourcePill";
import { Pill } from "@/features/shared/ui/Pill";
import { Button } from "@/features/shared/ui/Button";
import { MiniCanvas } from "./MiniCanvas";
import { predictChanges, type ProposedChange } from "@/features/solutions/lib/predict-changes";
import type { Finding } from "@/shared/findings/types";
import type { Schema, Table } from "@/shared/schema/types";

const SEV_VARIANT = {
  critical: "red" as const,
  warning: "amber" as const,
  info: "neutral" as const,
};

/**
 * One-shot AI explanation drawer. Opens with a streamed call to
 * /api/ai/explain (NVIDIA GPT-OSS-120B). One API call per drawer open,
 * never preloaded — costs scale with engagement.
 *
 * Layout:
 *   Header        — title, source, severity, confidence
 *   Body left     — AI-streamed explanation (reasoning collapsed)
 *   Body right    — current MiniCanvas + structural change list
 */
export function ExplainDrawer({
  open,
  onClose,
  finding,
  schema,
}: {
  open: boolean;
  onClose: () => void;
  finding: Finding;
  schema: Schema;
}) {
  const [reasoning, setReasoning] = useState("");
  const [content, setContent] = useState("");
  const [phase, setPhase] = useState<"idle" | "streaming" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showReasoning, setShowReasoning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Tables we send to the LLM for context — full column listings for any
  // table the finding touches. Capped to keep request size sane.
  const affectedTables = useMemo<Table[]>(() => {
    const wanted = new Set(finding.affected_tables);
    return schema.tables.filter((t) => wanted.has(t.name)).slice(0, 6);
  }, [finding, schema]);

  const prediction = useMemo(() => predictChanges(finding, schema), [finding, schema]);

  useEffect(() => {
    if (!open) {
      // Cancel any in-flight stream when the drawer closes — we'll restart
      // on next open. No need to keep partial text around.
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }

    setReasoning("");
    setContent("");
    setErrorMsg(null);
    setPhase("streaming");

    const ac = new AbortController();
    abortRef.current = ac;

    fetch("/api/ai/explain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ finding, tables: affectedTables }),
      signal: ac.signal,
    })
      .then(async (res) => {
        if (!res.ok || !res.body) {
          const txt = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // Each line is one JSON object.
          let nl;
          while ((nl = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            try {
              const obj = JSON.parse(line) as
                | { type: "reasoning" | "content" | "error"; text: string }
                | { type: "done" };
              if (obj.type === "reasoning") {
                setReasoning((r) => r + obj.text);
              } else if (obj.type === "content") {
                setContent((c) => c + obj.text);
              } else if (obj.type === "error") {
                setErrorMsg(obj.text);
                setPhase("error");
              } else if (obj.type === "done") {
                setPhase("done");
              }
            } catch {
              // Malformed line — skip.
            }
          }
        }
        setPhase((p) => (p === "error" ? p : "done"));
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setErrorMsg(e instanceof Error ? e.message : "Network error");
        setPhase("error");
      });

    return () => ac.abort();
  }, [open, finding, affectedTables]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={760}
      title={
        <span className="block">
          <span className="mb-2 flex flex-wrap items-center gap-2">
            <SourcePill source={finding.source} />
            <code className="font-mono text-[11px] text-[var(--color-ash)]">
              {finding.id}
            </code>
            <Pill variant={SEV_VARIANT[finding.severity]}>{finding.severity}</Pill>
            <span className="font-mono text-[11px] text-[var(--color-ash)]">
              {(finding.confidence * 100).toFixed(0)}% confidence
            </span>
          </span>
          <span className="block font-display text-[22px] leading-[1.2] tracking-[-0.015em]">
            {finding.title}
          </span>
        </span>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        {/* LEFT — AI explanation */}
        <div>
          <header className="mb-3 flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
              {phase === "streaming" ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-accent-orange)]" />
                  GPT-OSS-120B · streaming…
                </span>
              ) : phase === "done" ? (
                "GPT-OSS-120B · explanation"
              ) : phase === "error" ? (
                <span className="text-[var(--color-accent-red)]">stream failed</span>
              ) : (
                "GPT-OSS-120B"
              )}
            </p>
            {reasoning && (
              <button
                onClick={() => setShowReasoning((v) => !v)}
                className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--color-ash)] hover:text-[var(--color-ink)]"
              >
                {showReasoning ? "hide reasoning" : "show reasoning"}
              </button>
            )}
          </header>

          {showReasoning && reasoning && (
            <pre className="mb-4 max-h-[180px] overflow-auto rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] p-3 font-mono text-[11px] leading-[1.55] text-[var(--color-ash)] whitespace-pre-wrap">
              {reasoning}
            </pre>
          )}

          {phase === "error" && errorMsg && (
            <div className="mb-4 rounded-[8px] border border-[rgba(255,32,71,0.35)] bg-[rgba(255,32,71,0.08)] px-3 py-2 text-[12.5px] text-[var(--color-accent-red)]">
              {errorMsg}
            </div>
          )}

          <div className="prose-explain text-[14px] leading-[1.65] text-[var(--color-body)]">
            {content ? (
              <RenderedMarkdown source={content} />
            ) : phase === "streaming" ? (
              <p className="text-[var(--color-ash)]">
                Thinking through {finding.affected_tables.join(", ")}…
              </p>
            ) : phase === "error" ? (
              <p className="text-[var(--color-ash)]">
                The explanation didn&apos;t load. Try Retry — if it keeps
                failing, check that <code>NVIDIA_API_KEY</code> is set.
              </p>
            ) : null}
          </div>

          {phase === "error" && (
            <div className="mt-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  // Toggle open to retrigger the effect.
                  setPhase("idle");
                  setTimeout(() => setPhase("streaming"), 0);
                }}
              >
                Retry
              </Button>
            </div>
          )}
        </div>

        {/* RIGHT — visual + structural diff */}
        <aside className="space-y-4">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
              Affected schema
            </p>
            <MiniCanvas
              schema={schema}
              affectedTables={finding.affected_tables}
              affectedColumns={finding.affected_columns}
              tag="current"
            />
          </div>

          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
              Proposed changes
            </p>
            <ul className="space-y-2">
              {prediction.changes.map((c, i) => (
                <li
                  key={i}
                  className="rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-card)] px-3 py-2"
                >
                  <ChangeRow change={c} />
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </Drawer>
  );
}

function ChangeRow({ change }: { change: ProposedChange }) {
  const verb = (text: string, color: "red" | "green" | "amber" | "blue") => (
    <span
      className={
        "mr-2 inline-block rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] " +
        (color === "red"
          ? "bg-[rgba(255,32,71,0.12)] text-[var(--color-accent-red)]"
          : color === "green"
            ? "bg-[rgba(60,210,140,0.12)] text-[var(--color-accent-green)]"
            : color === "amber"
              ? "bg-[rgba(255,170,30,0.12)] text-[var(--color-accent-orange)]"
              : "bg-[rgba(59,158,255,0.12)] text-[var(--color-accent-blue)]")
      }
    >
      {text}
    </span>
  );

  switch (change.kind) {
    case "drop_column":
      return (
        <p className="text-[12.5px]">
          {verb("drop", "red")}
          <code className="font-mono">{change.table}.{change.column}</code>
        </p>
      );
    case "add_column":
      return (
        <div className="text-[12.5px]">
          <p>
            {verb("add", "green")}
            <code className="font-mono">{change.table}.{change.column}</code>{" "}
            <span className="text-[var(--color-ash)]">{change.type}</span>
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--color-ash)]">{change.reason}</p>
        </div>
      );
    case "add_constraint":
      return (
        <p className="text-[12.5px]">
          {verb("constraint", "blue")}
          <code className="font-mono">
            {change.table}
            {change.column ? `.${change.column}` : ""}
          </code>{" "}
          <span className="text-[var(--color-ash)]">{change.detail}</span>
        </p>
      );
    case "alter_column":
      return (
        <p className="text-[12.5px]">
          {verb("alter", "amber")}
          <code className="font-mono">{change.table}.{change.column}</code>
          <span className="mt-1 block text-[11.5px] text-[var(--color-ash)]">{change.detail}</span>
        </p>
      );
    case "add_index":
      return (
        <div className="text-[12.5px]">
          <p>
            {verb("index", "blue")}
            <code className="font-mono">
              {change.table}({change.columns.join(", ")})
            </code>
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--color-ash)]">{change.reason}</p>
        </div>
      );
    case "add_fk":
      return (
        <p className="text-[12.5px]">
          {verb("fk", "blue")}
          <code className="font-mono">
            {change.from.table}.{change.from.column} → {change.to.table}.{change.to.column}
          </code>
        </p>
      );
    case "create_table":
      return (
        <div className="text-[12.5px]">
          <p>
            {verb("create", "green")}
            <code className="font-mono">{change.name}</code>
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--color-ash)]">
            Columns: <code className="font-mono">{change.columns.join(", ")}</code>
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--color-ash)]">{change.reason}</p>
        </div>
      );
    case "rename":
      return (
        <p className="text-[12.5px]">
          {verb("rename", "amber")}
          <code className="font-mono">{change.from}</code>{" "}
          <span className="text-[var(--color-ash)]">→</span>{" "}
          <code className="font-mono">{change.to}</code>
        </p>
      );
    case "review":
      return (
        <p className="text-[12.5px] text-[var(--color-charcoal)]">
          {verb("review", "amber")}
          {change.detail}
        </p>
      );
  }
}

/**
 * Tiny markdown renderer — fenced code, bold, italics, inline code, headings,
 * paragraph breaks. We don't pull a full library for ~280 words of output.
 */
function RenderedMarkdown({ source }: { source: string }) {
  const blocks = source.split(/\n\n+/);
  return (
    <>
      {blocks.map((block, i) => {
        if (block.startsWith("```")) {
          const lines = block.split("\n");
          const body = lines.slice(1, -1).join("\n");
          return (
            <pre
              key={i}
              className="my-3 overflow-auto rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] p-3 font-mono text-[12px] leading-[1.55] text-[var(--color-ink)]"
            >
              {body}
            </pre>
          );
        }
        const heading = block.match(/^(#{1,3})\s+(.+)$/);
        if (heading) {
          const level = heading[1].length;
          const text = heading[2];
          const cls =
            level === 1
              ? "font-display text-[20px] tracking-[-0.015em] mt-3"
              : level === 2
                ? "font-display text-[17px] tracking-[-0.01em] mt-4"
                : "font-mono text-[12px] uppercase tracking-[0.08em] text-[var(--color-mute)] mt-3";
          return (
            <p key={i} className={cls}>
              {text}
            </p>
          );
        }
        const bulleted = block.split("\n").every((l) => /^\s*[-*]\s/.test(l));
        if (bulleted) {
          return (
            <ul key={i} className="my-3 ml-5 list-disc space-y-1">
              {block.split("\n").map((l, j) => (
                <li key={j}>{inlineMd(l.replace(/^\s*[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="my-3">
            {inlineMd(block)}
          </p>
        );
      })}
    </>
  );
}

function inlineMd(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  // Order matters — code spans first so we don't bold inside them.
  let cursor = 0;
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > cursor) parts.push(text.slice(cursor, m.index));
    const t = m[0];
    if (t.startsWith("`")) {
      parts.push(
        <code key={cursor} className="rounded bg-[var(--color-surface-deep)] px-1 py-[1px] font-mono text-[12.5px] text-[var(--color-ink)]">
          {t.slice(1, -1)}
        </code>,
      );
    } else if (t.startsWith("**")) {
      parts.push(
        <strong key={cursor} className="font-medium text-[var(--color-ink)]">
          {t.slice(2, -2)}
        </strong>,
      );
    } else {
      parts.push(
        <em key={cursor} className="italic">
          {t.slice(1, -1)}
        </em>,
      );
    }
    cursor = m.index + t.length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts.length === 0 ? text : parts;
}
