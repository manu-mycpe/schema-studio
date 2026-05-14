import type { Rule } from "../types";

const COLUMN_THRESHOLD = 20;

export const wideTableRule: Rule = {
  id_prefix: "LINT-WIDE",
  title: "Wide table — consider splitting",
  source_tool: "bytebase",
  category: "redundancy",
  severity: "info",
  run(schema) {
    return schema.tables
      .filter((t) => t.columns.length > COLUMN_THRESHOLD)
      .map((t) => ({
        title: `\`${t.name}\` has ${t.columns.length} columns`,
        body:
          `Tables with more than ${COLUMN_THRESHOLD} columns are usually a sign of ` +
          `at least one missing normalization step — multiple value objects, ` +
          `polymorphic relationships, or denormalized aggregates living together. ` +
          `Walk the columns and group thematically; each group is a candidate for ` +
          `a sibling table.`,
        affected_tables: [t.name],
        affected_columns: [],
        impact: { columns: t.columns.length },
      }));
  },
};
