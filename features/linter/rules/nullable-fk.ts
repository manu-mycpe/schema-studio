import type { Rule } from "../types";

export const nullableFkRule: Rule = {
  id_prefix: "LINT-FK-NULL",
  title: "Foreign-key column allows NULL",
  source_tool: "custom",
  category: "constraint",
  severity: "info",
  run(schema) {
    const tablesByName = new Map(schema.tables.map((t) => [t.name, t]));
    const hits: ReturnType<Rule["run"]> = [];

    for (const fk of schema.foreignKeys) {
      const tbl = tablesByName.get(fk.from.table);
      const col = tbl?.columns.find((c) => c.name === fk.from.column);
      if (!col || !col.nullable) continue;
      hits.push({
        title: `\`${fk.from.table}.${fk.from.column}\` is a nullable FK`,
        body:
          `Nullable foreign keys can represent a real "optional relationship", ` +
          `but they also often hide a design that should split the row into two ` +
          `tables. Confirm whether NULL is semantically meaningful here; if not, ` +
          `add \`NOT NULL\`.`,
        affected_tables: [fk.from.table],
        affected_columns: [`${fk.from.table}.${fk.from.column}`],
        confidence: 0.7,
      });
    }
    return hits;
  },
};
