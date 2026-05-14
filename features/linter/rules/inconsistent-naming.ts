import type { Rule } from "../types";

const isSnakeCase = (s: string) => /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(s);
const isCamelCase = (s: string) => /^[a-z][a-zA-Z0-9]*$/.test(s) && /[A-Z]/.test(s);

type Bucket = "snake" | "camel" | "other";

function bucketOf(name: string): Bucket {
  if (isSnakeCase(name)) return "snake";
  if (isCamelCase(name)) return "camel";
  return "other";
}

export const inconsistentNamingRule: Rule = {
  id_prefix: "LINT-NAMING",
  title: "Inconsistent identifier casing across the schema",
  source_tool: "bytebase",
  category: "naming",
  severity: "info",
  run(schema) {
    const stats: Record<Bucket, number> = { snake: 0, camel: 0, other: 0 };
    type Entry = { key: string; bucket: Bucket };
    const entries: Entry[] = [];

    for (const t of schema.tables) {
      const tb = bucketOf(t.name);
      stats[tb]++;
      entries.push({ key: t.name, bucket: tb });
      for (const c of t.columns) {
        const cb = bucketOf(c.name);
        stats[cb]++;
        entries.push({ key: `${t.name}.${c.name}`, bucket: cb });
      }
    }

    const total = stats.snake + stats.camel + stats.other;
    if (total === 0) return [];

    // Strict majority — skip on a true tie.
    if (stats.snake === stats.camel) return [];
    const majority: Bucket = stats.snake > stats.camel ? "snake" : "camel";

    const offenders = entries
      .filter((e) => e.bucket !== majority)
      .map((e) => e.key);

    if (offenders.length === 0) return [];

    return [
      {
        title: `Mixed identifier casing across the schema`,
        body:
          `Most identifiers use \`${majority}_case\` (${stats[majority]}/${total}), ` +
          `but ${offenders.length} use a different convention. Tooling — ORMs, codegen, ` +
          `migration linters — often assume one style; mixing them ends up requiring ` +
          `quoted identifiers everywhere.`,
        affected_tables: [],
        affected_columns: offenders.slice(0, 8),
        impact: { mixed_count: offenders.length, total },
      },
    ];
  },
};
