/**
 * BCNF checker. A relation is in BCNF if for every non-trivial FD X → Y,
 * X is a superkey. Without sample data we can't enumerate FDs, but we
 * can spot one common pattern: a non-PK column that is UNIQUE and has
 * other columns named with the same prefix.
 *
 * E.g., `users (id PK, email UNIQUE, email_verified_at, email_subscribed)`
 * — `email_verified_at` and `email_subscribed` probably depend on
 * `email`, not on `id`. Since `email` is a candidate key but not the PK,
 * this is a BCNF (not 3NF) violation.
 */

import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";

export function checkBCNF(schema: Schema): Finding[] {
  const out: Finding[] = [];
  let n = 0;

  for (const t of schema.tables) {
    // Find non-PK columns covered by a UNIQUE index — these are alternate keys.
    const alternateKeys = schema.indexes
      .filter(
        (ix) =>
          ix.table === t.name &&
          ix.unique &&
          !ix.primary &&
          ix.columns.length === 1,
      )
      .map((ix) => ix.columns[0])
      .filter((col) => !t.columns.find((c) => c.name === col)?.is_pk);

    for (const ak of alternateKeys) {
      const stem = ak.replace(/_id$/, "");
      const cluster = t.columns
        .filter(
          (c) => c.name !== ak && !c.is_pk && c.name.startsWith(`${stem}_`),
        )
        .map((c) => c.name);
      if (cluster.length === 0) continue;

      n++;
      const id = `NORM-BCNF-${String(n).padStart(2, "0")}`;
      out.push({
        id,
        source: "normalizer",
        severity: "info",
        category: "normalization",
        normal_form: "BCNF",
        title: `\`${cluster.join(", ")}\` may depend on alternate key \`${ak}\``,
        body:
          `\`${ak}\` is a unique non-primary candidate key on \`${t.name}\`. ` +
          `The columns \`${cluster.join("`, `")}\` are named as if they describe \`${ak}\`, ` +
          `not the primary key — a BCNF violation. Extracting them into a sibling ` +
          `table keyed on \`${ak}\` would normalize this.`,
        affected_tables: [t.name],
        affected_columns: cluster.map((c) => `${t.name}.${c}`),
        impact: {},
        confidence: 0.65,
      });
    }
  }

  return out;
}
