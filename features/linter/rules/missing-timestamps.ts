import type { Rule } from "../types";

export const missingTimestampsRule: Rule = {
  id_prefix: "LINT-TS",
  title: "Missing audit timestamps",
  source_tool: "custom",
  category: "safety",
  severity: "info",
  run(schema) {
    return schema.tables
      .filter((t) => {
        const cols = new Set(t.columns.map((c) => c.name));
        return (
          !cols.has("created_at") &&
          !cols.has("inserted_at") &&
          !cols.has("createdAt") &&
          !cols.has("insertedAt")
        );
      })
      .map((t) => ({
        title: `\`${t.name}\` has no \`created_at\` timestamp`,
        body:
          `Rows without a creation timestamp are hard to audit, hard to back-fill ` +
          `into time-series analytics, and hard to recover from when a bug rewrites ` +
          `state. Add a \`created_at timestamptz NOT NULL DEFAULT now()\` and ` +
          `consider \`updated_at\` if rows are mutable.`,
        affected_tables: [t.name],
        affected_columns: [],
      }));
  },
};
