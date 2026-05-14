"use client";

import { useState } from "react";
import { Button } from "@/features/shared/ui/Button";
import { INTROSPECTION_SQL } from "@/features/ingest/lib/jsonquery";
import { AGENT_INGEST_PROMPT } from "@/features/ingest/lib/agent-prompt";
import { scrubDsn } from "@/features/ingest/lib/dsn-scrub";
import { cn } from "@/lib/cn";

type Tab = "agent-export" | "json-query" | "ddl-paste" | "pg-dump";

const TAB_LABELS: { id: Tab; label: string; hint?: string }[] = [
  { id: "agent-export", label: "Agent prompt", hint: "recommended" },
  { id: "json-query", label: "JSON query" },
  { id: "ddl-paste", label: "Paste DDL" },
  { id: "pg-dump", label: "pg_dump" },
];

export function UploadDialog({
  projectId,
  onIngested,
  onCancel,
}: {
  projectId: string;
  onIngested?: (hash: string, preview?: { schema: unknown }) => void;
  onCancel?: () => void;
}) {
  const [tab, setTab] = useState<Tab>("agent-export");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"prompt" | "query" | null>(null);

  async function copy(kind: "prompt" | "query") {
    const payload = kind === "prompt" ? AGENT_INGEST_PROMPT : INTROSPECTION_SQL;
    await navigator.clipboard.writeText(payload);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1500);
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  async function submit() {
    setError(null);

    // Credential scrub for paths that take free text (everything except json-query).
    if (tab !== "json-query") {
      const scrub = scrubDsn(text);
      if (!scrub.ok) {
        setError(scrub.reason);
        setText(scrub.redacted);
        return;
      }
    }

    setBusy(true);
    try {
      const body =
        tab === "json-query"
          ? { source: tab, projectId, payload: JSON.parse(text) }
          : tab === "agent-export"
            ? { source: tab, projectId, markdown: text }
            : { source: tab, projectId, text };

      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Upload failed.");
        return;
      }
      onIngested?.(json.hash, json.preview ? { schema: json.schema } : undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-[760px] rounded-[12px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]">
      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--color-hairline)] p-1">
        {TAB_LABELS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setText("");
              setError(null);
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium transition-colors",
              tab === t.id
                ? "bg-[var(--color-surface-elevated)] text-[var(--color-ink)]"
                : "text-[var(--color-charcoal)] hover:text-[var(--color-ink)]",
            )}
          >
            {t.label}
            {t.hint && (
              <span className="rounded-full border border-[var(--color-hairline-strong)] px-1.5 py-0 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--color-accent-green)]">
                {t.hint}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="p-5">
        {tab === "agent-export" && (
          <>
            <p className="mb-3 text-[13.5px] leading-[1.55] text-[var(--color-body)]">
              Paste this prompt into your coding agent (Claude Code, Cursor,
              Copilot, Aider — anything that can read your repo). It writes a{" "}
              <code className="font-mono text-[12px] text-[var(--color-ink)]">
                SCHEMA_STUDIO.md
              </code>{" "}
              file. Upload that file here.
            </p>

            <ol className="mb-4 ml-0 space-y-1.5 font-mono text-[11.5px] text-[var(--color-charcoal)]">
              <li>
                <span className="mr-2 text-[var(--color-mute)]">01</span>
                Copy the prompt below
              </li>
              <li>
                <span className="mr-2 text-[var(--color-mute)]">02</span>
                Paste it into your coding agent at your repo root
              </li>
              <li>
                <span className="mr-2 text-[var(--color-mute)]">03</span>
                Upload the resulting{" "}
                <code className="text-[var(--color-ink)]">SCHEMA_STUDIO.md</code>{" "}
                here
              </li>
            </ol>

            <div className="rounded-[10px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-deep)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-red)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-yellow)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-green)]" />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copy("prompt")}
                >
                  {copied === "prompt" ? "Copied" : "Copy prompt"}
                </Button>
              </div>
              <pre className="max-h-[180px] overflow-auto font-mono text-[11px] leading-[1.55] text-[var(--color-body)] whitespace-pre-wrap">
                {AGENT_INGEST_PROMPT.split("\n").slice(0, 10).join("\n")}
                {"\n  …"}
              </pre>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <p className="text-[12px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
                Drop the file
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] px-3 py-1.5 font-mono text-[11.5px] text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-elevated)]">
                <span>Choose .md file</span>
                <input
                  type="file"
                  accept=".md,.markdown,text/markdown,text/plain"
                  onChange={onPickFile}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="…or paste the contents of SCHEMA_STUDIO.md here"
              spellCheck={false}
              className="mt-2 h-[160px] w-full resize-none rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] p-3 font-mono text-[12.5px] text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
            />
          </>
        )}

        {tab === "json-query" && (
          <>
            <p className="mb-3 text-[13.5px] leading-[1.55] text-[var(--color-body)]">
              Run this query in{" "}
              <code className="font-mono text-[12px] text-[var(--color-ink)]">
                psql
              </code>
              , pgAdmin, or your IDE. Schema Studio never sees row data — only
              the metadata this query returns.
            </p>
            <div className="rounded-[10px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-deep)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-red)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-yellow)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-green)]" />
                </div>
                <Button size="sm" variant="outline" onClick={() => copy("query")}>
                  {copied === "query" ? "Copied" : "Copy query"}
                </Button>
              </div>
              <pre className="max-h-[180px] overflow-auto font-mono text-[11.5px] leading-[1.55] text-[var(--color-body)]">
                {INTROSPECTION_SQL.split("\n").slice(0, 8).join("\n") + "\n  …"}
              </pre>
            </div>
            <p className="mt-4 mb-1.5 text-[12px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
              Paste the JSON result
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='{"pg_version": "16.1", "tables": [ … ]}'
              spellCheck={false}
              className="h-[180px] w-full resize-none rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] p-3 font-mono text-[12.5px] text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
            />
          </>
        )}

        {(tab === "ddl-paste" || tab === "pg-dump") && (
          <>
            <p className="mb-3 text-[13.5px] leading-[1.55] text-[var(--color-body)]">
              {tab === "ddl-paste"
                ? "Paste your CREATE TABLE / CREATE INDEX statements."
                : "Paste the output of pg_dump --schema-only."}{" "}
              Schema Studio refuses anything that looks like a connection
              string.
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                tab === "ddl-paste"
                  ? "CREATE TABLE users ( id uuid PRIMARY KEY, … );"
                  : "-- PostgreSQL database dump …"
              }
              spellCheck={false}
              className="h-[260px] w-full resize-none rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] p-3 font-mono text-[12.5px] text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
            />
          </>
        )}

        {error && (
          <p className="mt-3 rounded-[8px] border border-[rgba(255,32,71,0.35)] bg-[rgba(255,32,71,0.08)] px-3 py-2 text-[12.5px] text-[var(--color-accent-red)]">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={busy || text.trim().length === 0}
            onClick={submit}
          >
            {busy ? "Ingesting…" : "Import schema"}
          </Button>
        </div>
      </div>
    </div>
  );
}
