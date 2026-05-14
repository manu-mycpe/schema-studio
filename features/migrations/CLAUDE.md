# features/migrations/

## Purpose
The **Migrations** tab. Implements the "release train" — a vertical timeline of pending migrations above a cutoff line, applied history below. Also owns the export system that generates framework-specific files (Alembic, Flyway, Prisma, Drizzle, raw SQL).

## Visual reference
`mockup-v4.html`, Migrations tab. Match it pixel-for-pixel.

## What lives here
### `components/`
- `MigrationsPage.tsx` — Top-level layout
- `Header.tsx` — Editorial headline + framework picker + Export batch CTA
- `FrameworkPicker.tsx` — Pill dropdown to pick export target (Alembic by default)
- `StatsBar.tsx` — 5 pending · 142 applied · 0 failed · ~19s total est. time · summary callout
- `Timeline.tsx` — The vertical rail container
- `TimelineRow.tsx` — One pending or applied migration row (source-colored dot + ID + title + status chips + provenance link to finding)
- `CutoffLine.tsx` — Horizontal divider with `main@<commit-hash>` label, separating pending from applied
- `MigrationDrawer.tsx` — Per-migration detail (same primitive as in solutions/)
- `ExportDrawer.tsx` — The big export modal: file tree preview, sample file, commit message, PR body, tool-specific pitfalls

### `lib/`
- `generators/` — One file per export target (see its own CLAUDE.md)
- `safety.ts` — Classify each migration: destructive / additive / locking / concurrent / irreversible. Estimate lock duration from affected row count.
- `pitfalls.ts` — Tool-specific warnings (Alembic autogenerate divergence, Prisma schema.prisma drift, etc.)
- `pr-builder.ts` — Generate commit message + PR body markdown
- `sequencer.ts` — Topological sort of migrations by `depends_on`. Splits `CREATE INDEX CONCURRENTLY` into its own migration (can't run in transaction).
- `types.ts` — `Migration` type

## What does NOT live here
- ❌ Finding generation (lives in linter / normalizer / ai)
- ❌ Schema-diffing logic (lives in `shared/schema/diff.ts`)

## Interaction model
- Default: scroll the timeline
- Click any pending row → opens `MigrationDrawer` with SQL preview
- Click "Export batch" → opens `ExportDrawer` with the generated file tree for the selected framework
- Change framework picker → re-generates the file tree without a page reload

## Key entry points
- `components/MigrationsPage.tsx` — what the migrations route renders
- `components/Timeline.tsx` — the release-train view
- `lib/generators/index.ts` — registry of all export generators
- `lib/sequencer.ts` — orders the timeline

## Dependencies
- Reads from: `shared/findings`, `shared/schema`, `shared/db` (for applied history)
- Read by: `app/(app)/projects/[id]/migrations/page.tsx`
