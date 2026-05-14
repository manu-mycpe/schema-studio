/**
 * Parse Anthropic API responses into our unified Finding shape.
 *
 * We use `tool_use` for structured output so we never have to grep prose.
 * Each `record_finding` tool call becomes one Finding.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { Finding, Severity, Category, NormalForm } from "@/shared/findings/types";

const SEVERITIES = new Set<Severity>(["critical", "warning", "info"]);
const CATEGORIES = new Set<Category>([
  "normalization",
  "redundancy",
  "index",
  "naming",
  "safety",
  "orphan",
  "performance",
  "constraint",
]);
const NORMAL_FORMS = new Set<NormalForm>(["1NF", "2NF", "3NF", "BCNF"]);

export function aiFindingsFromToolUse(response: Anthropic.Message): Finding[] {
  const out: Finding[] = [];
  let n = 0;

  for (const block of response.content) {
    if (block.type !== "tool_use") continue;
    if (block.name !== "record_finding") continue;
    const input = block.input as Record<string, unknown>;
    const parsed = coerceFinding(input);
    if (!parsed) continue;
    n++;
    const id = `AI-${normalizeForId(parsed.category)}-${String(n).padStart(2, "0")}`;
    out.push({
      ...parsed,
      id,
      source: "ai",
      source_tool: "claude",
    });
  }
  return out;
}

function coerceFinding(input: Record<string, unknown>): Omit<Finding, "id" | "source"> | null {
  const title = strField(input, "title");
  const body = strField(input, "body");
  const severityRaw = strField(input, "severity") as Severity | undefined;
  const categoryRaw = strField(input, "category") as Category | undefined;

  if (!title?.trim() || !body?.trim() || !severityRaw || !categoryRaw) return null;
  if (!SEVERITIES.has(severityRaw)) return null;
  if (!CATEGORIES.has(categoryRaw)) return null;

  const normalFormRaw = strField(input, "normal_form") as NormalForm | undefined;
  const normalForm =
    normalFormRaw && NORMAL_FORMS.has(normalFormRaw) ? normalFormRaw : undefined;

  const affectedTables = arrField(input, "affected_tables");
  const affectedColumns = arrField(input, "affected_columns");
  const confidence = numField(input, "confidence") ?? 0.7;
  const impact =
    (input["impact"] && typeof input["impact"] === "object"
      ? (input["impact"] as Record<string, unknown>)
      : {}) as Finding["impact"];

  return {
    severity: severityRaw,
    category: categoryRaw,
    normal_form: normalForm,
    title,
    body,
    affected_tables: affectedTables,
    affected_columns: affectedColumns,
    impact: impact ?? {},
    confidence: clamp(confidence, 0, 1),
  };
}

function strField(o: Record<string, unknown>, k: string): string | undefined {
  const v = o[k];
  return typeof v === "string" ? v : undefined;
}
function arrField(o: Record<string, unknown>, k: string): string[] {
  const v = o[k];
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string");
}
function numField(o: Record<string, unknown>, k: string): number | undefined {
  const v = o[k];
  return typeof v === "number" ? v : undefined;
}
function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
function normalizeForId(category: string): string {
  return category.toUpperCase();
}
