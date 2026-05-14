import type { Rule } from "../types";

export const duplicateColumnsRule: Rule = {
  id_prefix: "LINT-DUP-COL",
  title: "Same-named column appears in multiple tables with the same type",
  source_tool: "custom",
  category: "redundancy",
  severity: "info",
  run(schema) {
    // Skip well-known shared columns; they're conventions, not duplication.
    const conventional = new Set([
      "id",
      "created_at",
      "updated_at",
      "deleted_at",
      "inserted_at",
      "tenant_id",
      "organization_id",
      "org_id",
    ]);
    const byName = new Map<string, { table: string; type: string }[]>();
    for (const t of schema.tables) {
      for (const c of t.columns) {
        if (conventional.has(c.name) || /_id$/.test(c.name)) continue;
        const list = byName.get(c.name) ?? [];
        list.push({ table: t.name, type: c.type });
        byName.set(c.name, list);
      }
    }
    const hits: ReturnType<Rule["run"]> = [];
    for (const [name, list] of byName) {
      if (list.length < 2) continue;
      const types = new Set(list.map((x) => x.type));
      // Same name + same single type — likely a denormalization smell.
      if (types.size !== 1) continue;
      hits.push({
        title: `\`${name}\` appears in ${list.length} tables`,
        body:
          `\`${name}\` (${[...types][0]}) is duplicated across: ` +
          list.map((x) => `\`${x.table}\``).join(", ") +
          `. This is sometimes intentional (e.g. denormalized for read perf), but ` +
          `more often it's a normalization issue — one table should own the value ` +
          `and the others should join.`,
        affected_tables: list.map((x) => x.table),
        affected_columns: list.map((x) => `${x.table}.${name}`),
      });
    }
    return hits;
  },
};
