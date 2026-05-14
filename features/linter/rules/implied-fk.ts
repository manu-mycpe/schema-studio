import type { Rule } from "../types";

export const impliedFkRule: Rule = {
  id_prefix: "LINT-IMPLIED-FK",
  title: "Column name suggests a foreign key but no FK constraint exists",
  source_tool: "azimutt",
  category: "constraint",
  severity: "warning",
  run(schema) {
    const tablesByName = new Map(schema.tables.map((t) => [t.name, t]));
    const declaredFks = new Set(
      schema.foreignKeys.map((fk) => `${fk.from.table}.${fk.from.column}`),
    );

    const hits: ReturnType<Rule["run"]> = [];

    for (const t of schema.tables) {
      for (const c of t.columns) {
        const m = c.name.match(/^(.+)_id$/);
        if (!m) continue;
        if (declaredFks.has(`${t.name}.${c.name}`)) continue;
        if (c.is_pk) continue;

        // Look for plausible target tables — exact or pluralized.
        const stem = m[1];
        const targets = [stem, `${stem}s`, pluralize(stem)].filter(
          (n, i, arr) => arr.indexOf(n) === i && tablesByName.has(n),
        );
        if (targets.length === 0) continue;

        hits.push({
          title: `\`${t.name}.${c.name}\` looks like a foreign key`,
          body:
            `\`${c.name}\` matches the \`*_id\` naming convention and a candidate ` +
            `target table exists (\`${targets[0]}\`), but no FK constraint is declared. ` +
            `Add one to make the relationship explicit:\n\n` +
            `\`\`\`sql\nALTER TABLE ${t.name}\n  ADD CONSTRAINT ${t.name}_${c.name}_fkey\n  ` +
            `FOREIGN KEY (${c.name}) REFERENCES ${targets[0]}(id);\n\`\`\``,
          affected_tables: [t.name, targets[0]],
          affected_columns: [`${t.name}.${c.name}`],
          confidence: 0.75,
        });
      }
    }

    return hits;
  },
};

function pluralize(s: string): string {
  if (s.endsWith("y")) return `${s.slice(0, -1)}ies`;
  if (s.endsWith("s") || s.endsWith("x") || s.endsWith("ch")) return `${s}es`;
  return `${s}s`;
}
