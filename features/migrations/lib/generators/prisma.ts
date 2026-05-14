import type { FileBundle, Migration } from "../types";

/** Prisma Migrate generator. Each migration is a folder. */
export function generatePrisma(m: Migration): FileBundle {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14);
  const slug = slugify(m.title);
  const folder = `prisma/migrations/${stamp}_${slug}`;
  return {
    files: [
      {
        path: `${folder}/migration.sql`,
        content: `-- ${m.title}\n-- Source: ${m.source_finding_id}\n\n${m.sql.up.trim()}\n`,
      },
    ],
    commit_message: `migrate(prisma): ${m.title}`,
    pr_body_md:
      `## ${m.title}\n\n` +
      `Prisma migration generated from \`${m.source_finding_id}\`.\n\n` +
      `**Important:** update \`schema.prisma\` to reflect this change before running \`prisma migrate dev\` again, or the next migration will diff against the wrong target.`,
  };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}
