import type { Framework, Migration, Pitfall } from "./types";

const ALL: Pitfall[] = [
  {
    framework: "alembic",
    trigger: "any-change",
    body:
      "Re-run `alembic --autogenerate` against your updated SQLAlchemy models so the next migration reflects this change.",
  },
  {
    framework: "alembic",
    trigger: "always",
    body:
      "Replace `down_revision = '<PARENT_REVISION>'` with the output of `alembic heads` in your repo.",
  },
  {
    framework: "alembic",
    trigger: "destructive",
    body:
      "If the column drop is reversible, define `downgrade()` carefully — irreducible data movement should `op.execute()` with a clear comment.",
  },
  {
    framework: "prisma",
    trigger: "any-change",
    body:
      "Update `schema.prisma` to match before running `prisma migrate dev` or you'll generate a diff that fights this migration.",
  },
  {
    framework: "drizzle",
    trigger: "any-change",
    body:
      "Update your Drizzle TS schema and run `drizzle-kit generate` so the journal stays consistent.",
  },
  {
    framework: "flyway",
    trigger: "always",
    body:
      "Pick the next free `V{n}__name.sql` number based on what's already deployed. We can't tell from the schema alone.",
  },
  {
    framework: "flyway",
    trigger: "destructive",
    body:
      "Flyway V-migrations run once and are checksum-locked after apply. Never put a destructive change in an `R__` (repeatable) migration — it'll re-execute on every Flyway run.",
  },
  {
    framework: "all",
    trigger: "destructive",
    body:
      "Two-phase deploy recommended: ship the additive part first (new tables/columns + backfill), wait for application traffic to migrate, then ship the drop.",
  },
  {
    framework: "all",
    trigger: "concurrent",
    body:
      "`CONCURRENTLY` can't run inside a transaction. Most migration tools run each file in a tx — split this into its own migration file.",
  },
];

export function pitfallsFor(args: {
  framework: Framework;
  migration: Migration;
}): Pitfall[] {
  return ALL.filter((p) => {
    if (p.framework !== "all" && p.framework !== args.framework) return false;
    switch (p.trigger) {
      case "always":
        return true;
      case "destructive":
        return args.migration.classification.includes("destructive");
      case "concurrent":
        return args.migration.classification.includes("concurrent");
      case "any-change":
        return true;
    }
  });
}
