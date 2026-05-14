/**
 * Path D — the "agent export" path.
 *
 * The user pastes our monster prompt (agent-prompt.ts) into their coding
 * agent. The agent walks the repo, reads the schema source, and writes a
 * SCHEMA_STUDIO.md file containing our IntrospectionPayload JSON inside a
 * fenced code block. The user then drops that markdown into Schema
 * Studio.
 *
 * Architecturally this IS Path C — same JSON shape, same builder — but
 * wrapped in a markdown envelope the agent finds natural to emit. We
 * extract the JSON, normalize the inevitable agent shortcuts (missing
 * schema_name, word-form `on_delete_code`, omitted `position`, …) and
 * route it through `buildSchema`.
 */

import { ZodError } from "zod";
import type { Schema } from "@/shared/schema/types";
import { IntrospectionPayload, buildSchema } from "./jsonquery";

export function parseAgentMarkdown(markdown: string): Schema {
  const cleaned = markdown.replace(/^﻿/, "").replace(/\r\n/g, "\n");

  // Collect every fenced block, then pick the first one that parses as JSON.
  const candidates = collectFencedBlocks(cleaned);
  // Last-resort fallback: the user pasted raw JSON without the fence wrapper.
  if (cleaned.trim().startsWith("{")) {
    candidates.push(cleaned);
  }
  if (candidates.length === 0) {
    throw new Error(
      "No code block found in the markdown. Expected a ```json … ``` block (or paste the raw JSON directly).",
    );
  }

  const errors: string[] = [];
  for (const candidate of candidates) {
    const json = tryParseJson(candidate);
    if (!json.ok) {
      errors.push(`JSON parse: ${json.error}`);
      continue;
    }
    const normalized = normalizePayload(json.value);
    const validated = IntrospectionPayload.safeParse(normalized);
    if (!validated.success) {
      errors.push(formatZodError(validated.error));
      continue;
    }
    return buildSchema(validated.data);
  }

  throw new Error(
    "Could not parse any JSON block in the markdown. " +
      "Most-likely issue: " +
      (errors[0] ?? "unknown") +
      ".",
  );
}

/* ────────────────────────────────────────────────────────────
 * Fence extraction — permissive enough to catch agent variants:
 *   ```json … ```
 *   ```jsonc … ```
 *   ```typescript … ``` (yes, agents do this)
 *   ``` … ``` (no language tag)
 * Returns blocks in document order. The caller tries each.
 * ────────────────────────────────────────────────────────── */

function collectFencedBlocks(markdown: string): string[] {
  const out: string[] = [];
  // \r\n already normalized to \n by the caller.
  const re = /```[A-Za-z0-9_-]*[ \t]*\n([\s\S]*?)\n[ \t]*```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown))) {
    out.push(m[1]);
  }
  return out;
}

function tryParseJson(
  raw: string,
): { ok: true; value: unknown } | { ok: false; error: string } {
  // Strip trailing commas that some agents emit (JSON.parse rejects them).
  // Conservative: only strip `,` immediately before `}` or `]`, ignoring
  // anything inside strings (we don't bother with a full state machine —
  // a regex pass is enough for the common case).
  const cleaned = raw.replace(/,(\s*[}\]])/g, "$1");
  try {
    return { ok: true, value: JSON.parse(cleaned) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/* ────────────────────────────────────────────────────────────
 * Payload normalization — defaults common omissions and translates
 * word-form referential actions to the letter codes the Zod schema
 * expects. We never throw here — invalid shapes survive and get
 * caught by Zod with a clearer error path.
 * ────────────────────────────────────────────────────────── */

const ACTION_WORD_TO_CODE: Record<string, string> = {
  "no action": "a",
  noaction: "a",
  restrict: "r",
  cascade: "c",
  "set null": "n",
  setnull: "n",
  "set default": "d",
  setdefault: "d",
};

function normalizePayload(raw: unknown): unknown {
  if (!isPlainObject(raw)) return raw;
  const p: Record<string, unknown> = { ...raw };

  if (typeof p.pg_version !== "string" || p.pg_version.length === 0) {
    p.pg_version = "unknown";
  }

  p.tables = (Array.isArray(p.tables) ? p.tables : []).map(normalizeTable);
  p.columns = (Array.isArray(p.columns) ? p.columns : []).map(
    (c, i) => normalizeColumn(c, i),
  );
  p.primary_keys = (Array.isArray(p.primary_keys) ? p.primary_keys : []).map(
    normalizeWithSchema,
  );
  p.foreign_keys = (Array.isArray(p.foreign_keys) ? p.foreign_keys : []).map(
    normalizeFk,
  );
  p.indexes = (Array.isArray(p.indexes) ? p.indexes : []).map(normalizeIndex);
  p.checks = Array.isArray(p.checks) ? p.checks : [];

  return p;
}

function normalizeTable(raw: unknown): unknown {
  if (!isPlainObject(raw)) return raw;
  const t: Record<string, unknown> = { ...raw };
  if (typeof t.schema_name !== "string") t.schema_name = "public";
  return t;
}

function normalizeColumn(raw: unknown, idx: number): unknown {
  if (!isPlainObject(raw)) return raw;
  const c: Record<string, unknown> = { ...raw };
  if (typeof c.schema_name !== "string") c.schema_name = "public";
  if (typeof c.position !== "number") c.position = idx + 1;
  // Some agents emit "NULL" / "NOT NULL" strings. Coerce nullable when obvious.
  if (typeof c.nullable === "string") {
    const v = c.nullable.toLowerCase();
    c.nullable = !(v === "false" || v === "no" || v === "not null");
  }
  return c;
}

function normalizeWithSchema(raw: unknown): unknown {
  if (!isPlainObject(raw)) return raw;
  const r: Record<string, unknown> = { ...raw };
  if (typeof r.schema_name !== "string") r.schema_name = "public";
  return r;
}

function normalizeFk(raw: unknown): unknown {
  if (!isPlainObject(raw)) return raw;
  const f: Record<string, unknown> = { ...raw };
  if (typeof f.schema_name !== "string") f.schema_name = "public";
  if (typeof f.ref_schema_name !== "string") f.ref_schema_name = "public";
  if (typeof f.name !== "string" || f.name.length === 0) {
    const t = String(f.table_name ?? "fk");
    const c = String(f.column_name ?? "col");
    f.name = `${t}_${c}_fkey`;
  }
  f.on_delete_code = normalizeAction(f.on_delete_code);
  f.on_update_code = normalizeAction(f.on_update_code);
  return f;
}

function normalizeAction(raw: unknown): string {
  if (typeof raw !== "string") return "a";
  const s = raw.trim().toLowerCase();
  if (s.length === 1 && "arcnd".includes(s)) return s;
  if (s in ACTION_WORD_TO_CODE) return ACTION_WORD_TO_CODE[s];
  // First-letter heuristic (e.g. "RESTRICT" → "r"), bounded to valid set.
  const first = s.charAt(0);
  return "arcnd".includes(first) ? first : "a";
}

function normalizeIndex(raw: unknown): unknown {
  if (!isPlainObject(raw)) return raw;
  const i: Record<string, unknown> = { ...raw };
  if (typeof i.schema_name !== "string") i.schema_name = "public";
  if (typeof i.method !== "string" || i.method.length === 0) i.method = "btree";
  if (typeof i.is_unique !== "boolean") i.is_unique = false;
  if (typeof i.is_primary !== "boolean") i.is_primary = false;
  if (!Array.isArray(i.columns)) i.columns = [];
  return i;
}

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function formatZodError(err: ZodError): string {
  const first = err.errors[0];
  if (!first) return "validation failed";
  const path = first.path.join(".");
  return `${path || "(root)"}: ${first.message}`;
}
