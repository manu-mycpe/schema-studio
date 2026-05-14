import type { Rule } from "../types";

export const unindexedFkRule: Rule = {
  id_prefix: "LINT-FK-UNIDX",
  title: "Foreign-key column without a covering index",
  source_tool: "pg_lint",
  category: "index",
  severity: "info",
  run(schema) {
    const hits: ReturnType<Rule["run"]> = [];

    for (const fk of schema.foreignKeys) {
      const hasIndex = schema.indexes.some(
        (ix) => ix.table === fk.from.table && ix.columns[0] === fk.from.column,
      );
      if (hasIndex) continue;

      // Single-column PKs are implicitly indexed; composite PKs are NOT
      // — only the leading column of a composite PK gets a usable index.
      const sourceTable = schema.tables.find((t) => t.name === fk.from.table);
      const pkCols = sourceTable?.columns.filter((c) => c.is_pk) ?? [];
      const isOnlyPk = pkCols.length === 1 && pkCols[0]?.name === fk.from.column;
      const isLeadingComposite =
        pkCols.length > 1 && pkCols[0]?.name === fk.from.column;
      if (isOnlyPk || isLeadingComposite) continue;

      hits.push({
        title: `\`${fk.from.table}.${fk.from.column}\` is an unindexed FK`,
        body:
          `\`${fk.from.table}.${fk.from.column}\` references \`${fk.to.table}.${fk.to.column}\` ` +
          `but has no leading-column index. Lookups by \`${fk.from.column}\`, ` +
          `cascade deletes, and join planning all degrade without one.\n\n` +
          `\`\`\`sql\nCREATE INDEX CONCURRENTLY ${fk.from.table}_${fk.from.column}_idx ` +
          `ON ${fk.from.table} (${fk.from.column});\n\`\`\``,
        affected_tables: [fk.from.table],
        affected_columns: [`${fk.from.table}.${fk.from.column}`],
        impact: { lock_estimate: "~0ms (CONCURRENTLY)" },
      });
    }

    return hits;
  },
};
