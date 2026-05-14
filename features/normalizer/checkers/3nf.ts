/**
 * 3NF checker. A relation is in 3NF if no non-key column transitively
 * depends on the PK through another non-key column.
 *
 * Schema-only mode: we use three heuristics, in descending strength.
 *   1. FK-named cluster: `user_id` FK + `user_*` columns. (PLAN.md case.)
 *   2. FK-target match: any FK to T, plus a same-prefix cluster whose
 *      suffixes appear as columns on T. (Covers e.g. `orders.user_id` FK
 *      and `customer_email`/`customer_name` matching `users.email`/`users.name`.)
 *   3. Prefix-only cluster: a `foo_*` cluster with no `foo_id` FK present.
 *      Lower confidence — could be intentional denormalization.
 */

import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import {
  inferFkNamedClusters,
  inferPrefixClusters,
} from "../fd-inference";

export function check3NF(schema: Schema): Finding[] {
  const out: Finding[] = [];
  let n = 0;
  const seen = new Set<string>(); // key by `${table}|${sorted cols}`
  const keyFor = (table: string, cols: string[]) =>
    `${table}|${[...cols].sort().join(",")}`;

  // (1) FK-named clusters — strongest signal.
  for (const fd of inferFkNamedClusters(schema)) {
    n++;
    const k = keyFor(fd.table, fd.dependents);
    if (seen.has(k)) continue;
    seen.add(k);
    const det = fd.determinant.join(", ");
    out.push({
      id: `NORM-3NF-${String(n).padStart(2, "0")}`,
      source: "normalizer",
      severity: fd.dependents.length >= 3 ? "critical" : "warning",
      category: "normalization",
      normal_form: "3NF",
      title: `Extract \`${fd.dependents.join(", ")}\` from \`${fd.table}\``,
      body:
        `These columns appear to functionally depend on \`${det}\` (a foreign key), ` +
        `not on \`${fd.table}\`'s primary key — a 3NF violation. ` +
        `Move them to the table that owns the FK target.\n\n` +
        `\`\`\`sql\n-- Suggested migration sketch:\nALTER TABLE ${fd.table}\n  ` +
        fd.dependents.map((d) => `DROP COLUMN ${d}`).join(",\n  ") +
        `;\n\`\`\``,
      affected_tables: [fd.table],
      affected_columns: fd.dependents.map((d) => `${fd.table}.${d}`),
      impact: { columns_affected: fd.dependents.length },
      confidence: fd.confidence,
    });
  }

  // (2) FK-target match — the cluster's suffixes line up with the FK
  // target table's column names. We only fire when the FK column's stem
  // matches the cluster's prefix, OR the FK target table name (singular)
  // does — otherwise we'd cross-fire unrelated FKs (e.g., a vendor_id FK
  // on a table with a customer_* cluster).
  const tablesByName = new Map(schema.tables.map((t) => [t.name, t]));
  for (const t of schema.tables) {
    const realColumns = t.columns.filter((c) => !c.is_generated);
    const groups = collectPrefixGroups(realColumns.map((c) => c.name));
    for (const [prefix, cols] of groups) {
      if (cols.length < 2) continue;

      // For each FK on this table, check if FK target has columns whose
      // names match the cluster suffixes.
      const fks = schema.foreignKeys.filter((fk) => fk.from.table === t.name);
      for (const fk of fks) {
        const target = tablesByName.get(fk.to.table);
        if (!target) continue;

        // Stem-alignment gate — eliminates cross-FK false positives.
        const fkStem = fk.from.column.replace(/_id$/, "");
        const targetSingular = fk.to.table.endsWith("s")
          ? fk.to.table.slice(0, -1)
          : fk.to.table;
        if (prefix !== fkStem && prefix !== targetSingular) continue;

        const targetColNames = new Set(
          target.columns.filter((c) => !c.is_generated).map((c) => c.name),
        );
        const suffixes = cols.map((c) => c.slice(prefix.length + 1));
        const matches = suffixes.filter((s) => targetColNames.has(s));
        if (matches.length < 2) continue;

        const k = keyFor(t.name, cols);
        if (seen.has(k)) continue;
        seen.add(k);

        n++;
        out.push({
          id: `NORM-3NF-${String(n).padStart(2, "0")}`,
          source: "normalizer",
          severity: cols.length >= 3 ? "critical" : "warning",
          category: "normalization",
          normal_form: "3NF",
          title: `Extract \`${cols.join(", ")}\` — denormalized from \`${fk.to.table}\``,
          body:
            `\`${t.name}\` has a foreign key to \`${fk.to.table}\` (via \`${fk.from.column}\`) ` +
            `AND carries a cluster of \`${prefix}_*\` columns whose suffixes ` +
            `(\`${matches.join("`, `")}\`) match columns already on \`${fk.to.table}\`. ` +
            `These are almost certainly denormalized copies and should be read via the FK ` +
            `instead.\n\n` +
            `\`\`\`sql\nALTER TABLE ${t.name}\n  ` +
            cols.map((d) => `DROP COLUMN ${d}`).join(",\n  ") +
            `;\n\`\`\``,
          affected_tables: [t.name, fk.to.table],
          affected_columns: cols.map((c) => `${t.name}.${c}`),
          impact: { columns_affected: cols.length, target_table: fk.to.table },
          confidence: 0.75,
        });
      }
    }
  }

  // (3) Prefix-only clusters — weakest signal.
  for (const fd of inferPrefixClusters(schema)) {
    const k = keyFor(fd.table, fd.dependents);
    if (seen.has(k)) continue;
    seen.add(k);
    n++;
    const prefix = fd.dependents[0].split("_")[0];
    out.push({
      id: `NORM-3NF-${String(n).padStart(2, "0")}`,
      source: "normalizer",
      severity:
        fd.dependents.length >= 4
          ? "critical"
          : fd.dependents.length >= 2
            ? "warning"
            : "info",
      category: "normalization",
      normal_form: "3NF",
      title: `Consider extracting \`${prefix}_*\` columns from \`${fd.table}\``,
      body:
        `\`${fd.table}\` carries a cluster of \`${prefix}_*\` columns ` +
        `(\`${fd.dependents.join("`, `")}\`) with no \`${prefix}_id\` foreign key. ` +
        `They may already be denormalized intentionally for read performance, or ` +
        `they may be a missing relationship. Worth a review.`,
      affected_tables: [fd.table],
      affected_columns: fd.dependents.map((d) => `${fd.table}.${d}`),
      impact: {},
      confidence: fd.confidence,
    });
  }

  return out;
}

function collectPrefixGroups(names: string[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const name of names) {
    const m = name.match(/^([a-z][a-z0-9]*)_[a-z]/);
    if (!m) continue;
    const list = groups.get(m[1]) ?? [];
    list.push(name);
    groups.set(m[1], list);
  }
  return groups;
}
