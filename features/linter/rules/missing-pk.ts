import type { Rule } from "../types";

export const missingPkRule: Rule = {
  id_prefix: "LINT-NO-PK",
  title: "Table is missing a primary key",
  source_tool: "pg_lint",
  category: "constraint",
  severity: "critical",
  citation: "https://wiki.postgresql.org/wiki/Don%27t_Do_This#Don.27t_use_serial",
  run(schema) {
    return schema.tables
      .filter((t) => !t.columns.some((c) => c.is_pk))
      .map((t) => ({
        title: `\`${t.name}\` has no primary key`,
        body:
          `Tables without a primary key can't be safely replicated, can't be ` +
          `updated by row in many ORMs, and break logical replication. ` +
          `Add a surrogate key (\`id uuid PRIMARY KEY DEFAULT gen_random_uuid()\`) ` +
          `or a natural-key constraint.`,
        affected_tables: [t.name],
        affected_columns: [],
      }));
  },
};
