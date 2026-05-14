/**
 * Convert accepted Findings into draft Migrations. Used by the Solutions
 * page's "Add to migration plan" button and as the seed for the demo
 * Migrations route.
 */

import type { Finding } from "@/shared/findings/types";
import type { Migration } from "./types";
import { applySafety } from "./safety";

export function migrationsFromFindings(findings: Finding[]): Migration[] {
  const accepted = findings.filter(
    (f) => f.severity !== "info" && (f.confidence ?? 0) >= 0.6,
  );

  const drafts: Migration[] = accepted.map((f, i) => {
    const upSql = extractSql(f.body) ?? fallbackSql(f);
    return {
      id: `M-${f.id}`,
      source_finding_id: f.id,
      title: f.title,
      sequence: i + 1,
      status: "pending",
      classification: [],
      affected_rows: typeof f.impact.rows_affected === "number"
        ? f.impact.rows_affected
        : undefined,
      depends_on: [],
      sql: { up: upSql },
    };
  });

  return drafts.map(applySafety);
}

function extractSql(body: string): string | null {
  const m = body.match(/```sql\n([\s\S]+?)```/);
  return m ? m[1].trim() : null;
}

function fallbackSql(f: Finding): string {
  return `-- ${f.title}\n-- Phase 1.5: structured generator will replace this.\n-- Affected: ${f.affected_columns.join(", ")}\nSELECT 1;`;
}
