import type { FileBundle, Migration } from "../types";

/** Flyway generator. `V{n}__name.sql` naming, run-in-tx by default. */
export function generateFlyway(m: Migration): FileBundle {
  const concurrent = m.classification.includes("concurrent");
  const slug = slugify(m.title);
  const fname = `V${m.sequence}__${slug}.sql`;
  const content = concurrent
    ? `-- ${m.title}\n-- Flyway: CONCURRENTLY cannot run inside a transaction.\n-- Set "executeInTransaction = false" via header below.\n-- flyway:executeInTransaction false\n\n${m.sql.up.trim()}\n`
    : `-- ${m.title}\n-- ${m.source_finding_id}\n\n${m.sql.up.trim()}\n`;
  return {
    files: [{ path: `src/main/resources/db/migration/${fname}`, content }],
    commit_message: `migrate(flyway): ${m.title}`,
    pr_body_md: `## ${m.title}\n\nFlyway migration. Replace \`V${m.sequence}\` with the next free version in your repo before merging.`,
  };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}
