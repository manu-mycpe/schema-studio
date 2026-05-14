/**
 * 2NF checker. A relation is in 2NF if every non-PK column depends on
 * the WHOLE PK, not just part of it. Only relevant for composite PKs.
 */

import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import { inferCompositePkPartials } from "../fd-inference";

export function check2NF(schema: Schema): Finding[] {
  const out: Finding[] = [];

  let n = 0;
  for (const fd of inferCompositePkPartials(schema)) {
    n++;
    const id = `NORM-2NF-${String(n).padStart(2, "0")}`;
    out.push({
      id,
      source: "normalizer",
      severity: "warning",
      category: "normalization",
      normal_form: "2NF",
      title: `\`${fd.dependents.join(", ")}\` may only depend on part of \`${fd.table}\`'s PK`,
      body:
        `\`${fd.table}\` has a composite PK that includes \`${fd.determinant.join(", ")}\`. ` +
        `The columns \`${fd.dependents.join("`, `")}\` appear (by naming) to depend ` +
        `only on \`${fd.determinant.join(", ")}\`, not on the full key — a 2NF violation. ` +
        `Consider moving these into the table that owns \`${fd.determinant[0]}\` as its PK.`,
      affected_tables: [fd.table],
      affected_columns: fd.dependents.map((d) => `${fd.table}.${d}`),
      impact: {},
      confidence: fd.confidence,
    });
  }

  return out;
}
