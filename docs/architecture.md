# Architecture

```
[User's Postgres DB]
         │ (user runs our query, pastes JSON — or pastes DDL)
         ▼
   ┌─────────────┐
   │  Ingest     │  libpg_query WASM (later) — parse DDL/JSON → Schema
   └──────┬──────┘
          ▼
   ┌─────────────┐
   │  Snapshot   │  Schema saved to Neon (immutable, content-hashed)
   └──────┬──────┘
          │
   ┌──────┼────────┬──────────────────┐
   ▼      ▼        ▼                  ▼
 Linter  Normalizer  Claude AI    Canvas Layout
   │      │           │                │
   └──────┴───────────┘                │
          ▼                            │
   ┌─────────────┐                     │
   │  Findings   │  unified model      │
   └──────┬──────┘                     │
          │                            │
          ▼                            ▼
   ┌─────────────┐              ┌─────────────┐
   │ Solutions   │              │   Canvas    │
   │   page      │◄────────────►│    page     │
   └──────┬──────┘              └─────────────┘
          │ (user accepts findings)
          ▼
   ┌─────────────┐
   │ Migrations  │  generator per framework
   │   page      │  + safety analyzer + pitfall detector
   └──────┬──────┘
          │ (export)
          ▼
   [user's Git repo / Jira ticket / Slack hand-off]
```

## Key flows

### 1. Ingestion
Three paths converge to one `Schema` shape (`shared/schema/types.ts`):
- **Paste DDL** → `features/ingest/lib/parser.ts` (regex tokenizer; libpg_query WASM in Phase 1.5)
- **pg_dump file** → same parser
- **JSON query** (recommended) → `features/ingest/lib/jsonquery.ts` validates a Zod schema and skips parsing entirely

`features/ingest/lib/dsn-scrub.ts` refuses any text that looks like a connection string. Client AND server side.

### 2. Persistence
Snapshots are content-addressed by SHA-256 of the canonical Schema JSON
(`shared/schema/hash.ts`). The composite PK `(project_id, hash)` means
re-importing an unchanged schema is a no-op.

### 3. Analysis
Three analyzers run independently and emit the same `Finding` shape:
- **Linter** — 10 deterministic rules at `features/linter/rules/*.ts`
- **Normalizer** — heuristic FD inference + 2NF/3NF/BCNF checkers
- **AI** — Claude Opus 4.7 with prompt caching, structured output via `tool_use`

Cross-source merge (`shared/findings/merge.ts`) buckets findings that
refer to the same root issue (same tables + columns + normal form/category).

### 4. Migrations
Each accepted finding becomes a `Migration` draft. The safety analyzer
classifies the SQL (destructive / additive / locking / concurrent /
irreversible) and estimates lock duration from row count. The sequencer
topologically orders by dependency. Five generators emit framework-
specific files (raw SQL, Alembic, Flyway, Prisma, Drizzle).

## Invariants
- We never see row data.
- We never get write credentials.
- We never run migrations. Export only.
- Sample-data mode is opt-in and scrubbed client-side.
