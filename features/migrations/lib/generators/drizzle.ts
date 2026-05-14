import type { FileBundle, Migration } from "../types";

/** Drizzle Kit generator. Emits a .sql file in drizzle/ + a journal entry. */
export function generateDrizzle(m: Migration): FileBundle {
  const fname = `${String(m.sequence).padStart(4, "0")}_${slugify(m.title)}.sql`;
  const sqlContent = `-- ${m.title}\n-- Source: ${m.source_finding_id}\n\n${m.sql.up.trim()}\n`;

  // Drizzle journal — caller is expected to merge this into drizzle/meta/_journal.json
  const journalSnippet = JSON.stringify(
    {
      idx: m.sequence,
      version: "7",
      when: Date.now(),
      tag: `${String(m.sequence).padStart(4, "0")}_${slugify(m.title)}`,
      breakpoints: false,
    },
    null,
    2,
  );

  return {
    files: [
      { path: `drizzle/${fname}`, content: sqlContent },
      { path: `drizzle/_journal-entry.json`, content: journalSnippet },
    ],
    commit_message: `migrate(drizzle): ${m.title}`,
    pr_body_md:
      `## ${m.title}\n\n` +
      `Drizzle Kit migration generated from \`${m.source_finding_id}\`.\n\n` +
      `Update your Drizzle TS schema, then merge the \`_journal-entry.json\` snippet into \`drizzle/meta/_journal.json\` so the journal stays consistent.`,
  };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}
