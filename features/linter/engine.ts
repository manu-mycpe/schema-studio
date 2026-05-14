import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import type { Rule } from "./types";
import { rules } from "./rules";

/**
 * Run every registered rule and convert hits to unified Findings with
 * stable, prefixed ids (`LINT-NO-PK-01`, `LINT-NO-PK-02`, …).
 */
export function lint(schema: Schema, opts: { only?: string[] } = {}): Finding[] {
  const out: Finding[] = [];
  for (const rule of rules) {
    if (opts.only && !opts.only.includes(rule.id_prefix)) continue;
    const hits = rule.run(schema);
    hits.forEach((hit, i) => {
      const id = `${rule.id_prefix}-${String(i + 1).padStart(2, "0")}`;
      out.push({
        id,
        source: "linter",
        source_tool: rule.source_tool,
        severity: rule.severity,
        category: rule.category,
        title: hit.title ?? rule.title,
        body: hit.body,
        affected_tables: hit.affected_tables,
        affected_columns: hit.affected_columns,
        impact: hit.impact ?? {},
        confidence: hit.confidence ?? 1,
        citation: rule.citation,
      });
    });
  }
  return out;
}

export type { Rule };
