import type { Rule } from "../types";

export const fkTypeMismatchRule: Rule = {
  id_prefix: "LINT-FK-TYPE",
  title: "Foreign-key column type does not match the referenced column",
  source_tool: "azimutt",
  category: "constraint",
  severity: "warning",
  run(schema) {
    const tablesByName = new Map(schema.tables.map((t) => [t.name, t]));
    const hits: ReturnType<Rule["run"]> = [];

    for (const fk of schema.foreignKeys) {
      const src = tablesByName.get(fk.from.table);
      const tgt = tablesByName.get(fk.to.table);
      if (!src || !tgt) continue;
      const srcCol = src.columns.find((c) => c.name === fk.from.column);
      const tgtCol = tgt.columns.find((c) => c.name === fk.to.column);
      if (!srcCol || !tgtCol) continue;
      if (normalizeType(srcCol.type) === normalizeType(tgtCol.type)) continue;
      hits.push({
        title: `\`${fk.from.table}.${fk.from.column}\` (\`${srcCol.type}\`) does not match \`${fk.to.table}.${fk.to.column}\` (\`${tgtCol.type}\`)`,
        body:
          `Foreign keys with mismatched types prevent index-only scans and force ` +
          `runtime casts on every join. Align the types — typically by widening ` +
          `the FK column to match its target.`,
        affected_tables: [fk.from.table, fk.to.table],
        affected_columns: [
          `${fk.from.table}.${fk.from.column}`,
          `${fk.to.table}.${fk.to.column}`,
        ],
      });
    }
    return hits;
  },
};

function normalizeType(t: string): string {
  return t
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/\([^)]*\)/g, "")
    .replace(/^character$/, "char")
    .replace(/^character_varying$/, "varchar")
    .replace(/^int$/, "integer")
    .replace(/^int4$/, "integer")
    .replace(/^int8$/, "bigint")
    .replace(/^int2$/, "smallint")
    .replace(/^serial$/, "integer")
    .replace(/^bigserial$/, "bigint")
    .replace(/^smallserial$/, "smallint")
    .replace(/^timestamp_without_time_zone$/, "timestamp")
    .replace(/^timestamp_with_time_zone$/, "timestamptz");
}
