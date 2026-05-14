import type { Rule } from "../types";

export const orphanTableRule: Rule = {
  id_prefix: "LINT-ORPHAN",
  title: "Orphan table — no foreign keys in or out",
  source_tool: "schemaspy",
  category: "orphan",
  severity: "warning",
  run(schema) {
    const referenced = new Set<string>();
    for (const fk of schema.foreignKeys) {
      referenced.add(fk.from.table);
      referenced.add(fk.to.table);
    }
    return schema.tables
      .filter((t) => !referenced.has(t.name))
      .map((t) => ({
        title: `\`${t.name}\` is an orphan table`,
        body:
          `\`${t.name}\` has no foreign keys in or out. It may belong to a different ` +
          `bounded context, or it may have implicit relationships expressed as ` +
          `loose column names (\`user_id\`, \`order_id\`) instead of FK constraints. ` +
          `Confirm whether it should connect to any other table via a real FK.`,
        affected_tables: [t.name],
        affected_columns: [],
      }));
  },
};
