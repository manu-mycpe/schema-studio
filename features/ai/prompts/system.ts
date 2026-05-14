/**
 * Shared system instructions across all AI prompts. We keep this in one
 * file so the cache key stays stable across analyze/discuss/explain calls
 * within the same snapshot.
 */

import type { Schema } from "@/shared/schema/types";

export const SYSTEM_BASE = `
You are a senior Postgres schema-design expert reviewing a user's
production schema for normalization debt, redundancy, missing constraints,
and anti-patterns.

Hard rules:
1. You only see schema metadata — no row data, no credentials.
2. Be honest about uncertainty. When you reason from naming heuristics
   alone, say so and rate confidence below 0.8.
3. Prefer concrete, runnable migration sketches over abstract advice.
4. Surface destructive changes (DROP COLUMN, DROP TABLE) clearly so the
   user can weigh history loss.
5. Do not invent columns or tables that aren't in the provided schema.
6. Reference identifiers in backticks (\`users.email\`).
`.trim();

export function schemaContextBlock(schema: Schema): string {
  // Compact, readable representation. We keep it deterministic so the
  // prompt cache hits across calls even if the underlying snapshot's
  // array order shifts.
  const sortedTables = [...schema.tables].sort((a, b) =>
    `${a.schema}.${a.name}`.localeCompare(`${b.schema}.${b.name}`),
  );
  const sortedFks = [...schema.foreignKeys].sort((a, b) =>
    `${a.from.table}.${a.from.column}>${a.to.table}.${a.to.column}`.localeCompare(
      `${b.from.table}.${b.from.column}>${b.to.table}.${b.to.column}`,
    ),
  );
  const sortedIxs = [...schema.indexes].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const tables = sortedTables
    .map((t) => {
      const cols = [...t.columns]
        .map((c) => {
          const flags = [
            c.is_pk ? "PK" : null,
            c.nullable ? null : "NOT NULL",
            c.default ? `DEFAULT ${c.default}` : null,
            c.is_generated ? "GENERATED" : null,
          ]
            .filter(Boolean)
            .join(" ");
          return `  - ${c.name} ${c.type}${flags ? " " + flags : ""}`;
        })
        .join("\n");
      return `## ${t.schema}.${t.name}${t.approx_rows != null ? `  (~${t.approx_rows} rows)` : ""}\n${cols}`;
    })
    .join("\n\n");

  const fks = sortedFks
    .map(
      (fk) =>
        `- ${fk.from.table}.${fk.from.column} → ${fk.to.table}.${fk.to.column}` +
        (fk.on_delete ? ` ON DELETE ${fk.on_delete}` : ""),
    )
    .join("\n");

  const ixs = sortedIxs
    .map(
      (ix) =>
        `- ${ix.name} ON ${ix.table} (${ix.columns.join(", ")})` +
        (ix.unique ? " UNIQUE" : ""),
    )
    .join("\n");

  return [
    `# Schema`,
    `Postgres ${schema.meta.pg_version}.`,
    ``,
    `## Tables`,
    tables,
    fks ? `\n## Foreign Keys\n${fks}` : "",
    ixs ? `\n## Indexes\n${ixs}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
