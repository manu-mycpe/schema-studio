# Schema Studio

Cloud-hosted SaaS that visualises a Postgres schema, reconciles three
independent reviews of it (formal normalization, deterministic linter,
Claude), and exports the resulting migrations into the user's existing
tooling. **Read-only. Never asks for write credentials. Never sees row
data.**

See [`PLAN.md`](./PLAN.md) for the full technical plan and
[`mockup-v4.html`](./mockup-v4.html) for the source-of-truth design.

## Tech stack
Next.js 15 (App Router), Tailwind v4, shadcn-derived primitives,
Clerk auth, Neon Postgres + Drizzle, React Flow + elkjs for the canvas,
Anthropic SDK (Opus 4.7 for analysis, Sonnet 4.6 for chat).

## Quickstart

```bash
pnpm install
cp .env.example .env.local       # fill Clerk + Neon + Anthropic keys
pnpm db:generate && pnpm db:migrate
pnpm dev
```

Then open `http://localhost:3000`.

## Routes
- `/` — marketing landing
- `/pricing`
- `/projects` — project list
- `/projects/[id]/canvas` — schema visualiser (React Flow + elkjs)
- `/projects/[id]/solutions` — three readings, one truth
- `/projects/[id]/migrations` — release-train timeline + multi-framework export

## Project layout
Feature-sliced. Each folder has a `CLAUDE.md` explaining boundaries.

```
features/
  ingest/        # paste DDL · pg_dump · JSON query (Path C)
  canvas/        # React Flow + elkjs
  linter/        # 10 deterministic rules
  normalizer/    # 2NF / 3NF / BCNF heuristics
  ai/            # Anthropic SDK + prompt caching
  solutions/     # findings page
  migrations/    # generators + safety + sequencer
  shared/        # NavBar, Drawer, CodeWindow…
shared/
  schema/        # the internal Schema model + hash + snapshot
  findings/      # the unified Finding shape + merge + score
  db/            # our own Neon DB (Drizzle)
```

## Tests

```bash
pnpm test               # vitest
pnpm test:watch
```

90+ unit tests cover ingestion, parsing, linter rules, normalizer
heuristics, AI tool-use parsing, the cross-source merge, generators,
safety analysis, sequencer, and pitfalls.

## Acknowledgements
- [React Flow](https://reactflow.dev/) — canvas
- [elkjs](https://github.com/kieler/elkjs) — layout
- [Anthropic SDK](https://docs.anthropic.com/) — Claude integration
- Linter rules adapted from `pg_lint`, `schemaspy`, `azimutt`, `bytebase`
