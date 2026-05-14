# Schema Studio — Technical Implementation Plan

Last updated: 14 May 2026
Status: pre-build · planning frozen, ready to scaffold

---

## TL;DR

Schema Studio is a cloud-hosted SaaS that ingests a user's Postgres schema (DDL only — read-only, never row data), visualizes it on a canvas, and surfaces findings from three sources: formal normalization analysis, deterministic linter rules, and Claude-powered AI insights. Each accepted finding compiles into a reviewable migration that exports cleanly into the user's existing tooling (Alembic, Flyway, Prisma Migrate, Drizzle Kit, raw SQL).

Three tabs, three jobs:
- **Canvas** — see your schema in full.
- **Solutions** — three readings, one source of truth.
- **Migrations** — ship the next release.

**Hand-off, not auto-apply.** We never get write credentials to the user's database. The product's job is to draft, sequence, and export migrations — the user runs them through whatever tool they already use.

---

## 1. Architecture at a glance

```
[User's Postgres DB]
         │ (user runs our query, pastes JSON — or pastes DDL)
         ▼
   ┌─────────────┐
   │  Ingest     │  libpg_query WASM — parse DDL/JSON → Schema model
   └──────┬──────┘
          ▼
   ┌─────────────┐
   │  Snapshot   │  Schema saved to Neon (immutable, hashed)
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

The user **never gives us DB credentials**. The whole pipeline is built around the constraint that we only see their schema metadata, never their data. Sample-data analysis is opt-in v2 with explicit PII-scrubbing.

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router) | Server Components for cheap data fetching, Server Actions for mutations, streaming for AI |
| Hosting | Vercel | Fluid Compute for AI streaming endpoints, native deploys |
| Auth | Clerk (Vercel Marketplace) | Cheapest setup, social logins, user+org primitives built in |
| App database | Neon Postgres (Vercel Marketplace) | Serverless, branching per preview, generous free tier |
| ORM | Drizzle | Type-safe, Postgres-native, migration files we can reference in product copy |
| UI library | shadcn/ui | Composable; we customize tokens per `DESIGN.md` |
| Styling | Tailwind CSS | Design tokens land in `tailwind.config.ts` |
| Canvas | `@xyflow/react` (React Flow) | Same library Azimutt, ChartDB, n8n use |
| Layout engine | `elkjs` | Hierarchical layout — superior to dagre for ERDs |
| SQL parser | `libpg_query` (WASM) | The official Postgres parser. Pure-TS parsers miss too much. |
| AI | `@anthropic-ai/sdk` | Claude Opus 4.7 for analysis, Sonnet 4.6 for chat |
| Workflows | Vercel WDK | Long-running analysis as durable workflows (so big schemas don't time out) |
| Telemetry | PostHog | Product analytics + session replay |
| Errors | Sentry | Crash + perf monitoring |
| Email | Resend | Onboarding, alerts |

### Why not these
- **No self-hosted DB connector in v1.** The "paste your schema" path is more secure and removes 90% of the integration surface. We can add a DSN connector in v2.
- **No GraphQL.** Server Actions cover us; the API surface is small and internal.
- **No multi-DB v1.** Postgres only. FD inference and lock estimation are highly DB-specific.

---

## 3. Folder structure

Feature-sliced architecture. Each feature folder owns its components, business logic, and API routes. Cross-cutting code lives in `shared/`.

```
db-normalizer/
├── PLAN.md                          # This file
├── DESIGN.md                        # Resend design tokens
├── README.md
├── CLAUDE.md                        # Root: how to navigate the codebase
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
├── drizzle.config.ts
├── .env.example
│
├── app/                             # Next.js App Router (thin route layer)
│   ├── CLAUDE.md
│   ├── (marketing)/
│   │   ├── page.tsx                 # Landing
│   │   └── pricing/page.tsx
│   ├── (app)/                       # Authed app
│   │   ├── layout.tsx               # NavBar shell
│   │   ├── projects/page.tsx        # Project picker
│   │   └── projects/[id]/
│   │       ├── canvas/page.tsx
│   │       ├── solutions/page.tsx
│   │       └── migrations/page.tsx
│   ├── api/                         # Route handlers
│   │   ├── ingest/route.ts
│   │   ├── analyze/route.ts         # streaming AI
│   │   ├── ai/discuss/route.ts
│   │   └── export/route.ts
│   ├── layout.tsx                   # Root layout (fonts, providers)
│   └── globals.css                  # Tailwind base + DESIGN.md tokens
│
├── features/                        # Feature-sliced modules
│   ├── CLAUDE.md
│   │
│   ├── ingest/                      # Schema ingestion
│   │   ├── CLAUDE.md
│   │   ├── components/
│   │   │   └── UploadDialog.tsx
│   │   └── lib/
│   │       ├── parser.ts            # libpg_query wrapper
│   │       ├── jsonquery.ts         # paste-JSON path
│   │       └── normalize.ts         # AST → internal Schema
│   │
│   ├── canvas/                      # Canvas tab
│   │   ├── CLAUDE.md
│   │   ├── components/
│   │   │   ├── Canvas.tsx           # ReactFlow shell
│   │   │   ├── TableNode.tsx        # Custom node
│   │   │   ├── FKEdge.tsx           # Custom edge
│   │   │   ├── Toolbar.tsx          # Zoom/pan/fit controls
│   │   │   ├── Minimap.tsx
│   │   │   └── Legend.tsx
│   │   └── lib/
│   │       ├── layout.ts            # elkjs wrapper
│   │       ├── persistence.ts       # save/load node positions
│   │       └── mini-extract.ts      # subgraph for Solutions page
│   │
│   ├── linter/                      # Rule-based linter
│   │   ├── CLAUDE.md
│   │   ├── engine.ts                # rule runner
│   │   └── rules/
│   │       ├── missing-pk.ts
│   │       ├── orphan-table.ts
│   │       ├── unindexed-fk.ts
│   │       ├── implied-fk.ts
│   │       ├── type-mismatch-fk.ts
│   │       ├── wide-table.ts
│   │       ├── inconsistent-naming.ts
│   │       ├── missing-timestamps.ts
│   │       ├── nullable-fk.ts
│   │       ├── duplicate-columns.ts
│   │       └── index.ts             # registry
│   │
│   ├── normalizer/                  # Normalization analysis
│   │   ├── CLAUDE.md
│   │   ├── fd-inference.ts          # Functional-dependency inference
│   │   ├── checkers/
│   │   │   ├── 2nf.ts
│   │   │   ├── 3nf.ts
│   │   │   └── bcnf.ts
│   │   └── index.ts
│   │
│   ├── ai/                          # Claude integration
│   │   ├── CLAUDE.md
│   │   ├── client.ts                # Anthropic SDK + prompt caching
│   │   ├── prompts/
│   │   │   ├── analyze.ts           # produce AI findings
│   │   │   ├── discuss.ts           # scoped chat
│   │   │   └── explain.ts           # deep-dive on a finding
│   │   ├── findings.ts              # parse Claude → Finding[]
│   │   └── conversation.ts          # multi-turn state
│   │
│   ├── solutions/                   # Solutions tab
│   │   ├── CLAUDE.md
│   │   ├── components/
│   │   │   ├── SolutionsPage.tsx
│   │   │   ├── ScoreCard.tsx        # 3 cards at top
│   │   │   ├── FilterBar.tsx
│   │   │   ├── ChapterDivider.tsx   # I. / II. / III.
│   │   │   ├── FindingCard.tsx
│   │   │   ├── MiniCanvas.tsx       # the per-finding subgraph
│   │   │   ├── MigrationDrawer.tsx
│   │   │   └── DiscussDrawer.tsx
│   │   └── lib/
│   │       └── group.ts             # bucket findings by source
│   │
│   ├── migrations/                  # Migrations tab
│   │   ├── CLAUDE.md
│   │   ├── components/
│   │   │   ├── MigrationsPage.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── StatsBar.tsx
│   │   │   ├── Timeline.tsx         # release-train layout
│   │   │   ├── TimelineRow.tsx
│   │   │   ├── CutoffLine.tsx
│   │   │   ├── FrameworkPicker.tsx
│   │   │   ├── MigrationDrawer.tsx  # same drawer, used here too
│   │   │   └── ExportDrawer.tsx
│   │   └── lib/
│   │       ├── generators/
│   │       │   ├── CLAUDE.md
│   │       │   ├── alembic.ts
│   │       │   ├── flyway.ts
│   │       │   ├── prisma.ts
│   │       │   ├── drizzle.ts
│   │       │   ├── raw-sql.ts
│   │       │   └── index.ts
│   │       ├── safety.ts            # lock estimation, row-count est.
│   │       ├── pitfalls.ts          # tool-specific warnings
│   │       ├── pr-builder.ts        # generate commit msg + PR body
│   │       └── sequencer.ts         # dependency order
│   │
│   └── shared/                      # Cross-feature components/ui
│       ├── CLAUDE.md
│       ├── components/
│       │   ├── NavBar.tsx
│       │   ├── Drawer.tsx           # the right-side panel primitive
│       │   ├── CodeWindow.tsx       # Resend traffic-light code block
│       │   ├── SourcePill.tsx       # NORM / LINT / AI
│       │   ├── AskFab.tsx           # floating "Ask Claude"
│       │   └── Glow.tsx             # atmospheric radial glow
│       └── ui/                      # shadcn-derived primitives
│           ├── Button.tsx
│           ├── Pill.tsx
│           ├── Toggle.tsx
│           └── ...
│
├── shared/                          # Domain primitives, no React
│   ├── CLAUDE.md
│   │
│   ├── schema/                      # Internal Schema model
│   │   ├── CLAUDE.md
│   │   ├── types.ts                 # Schema, Table, Column, FK, Index
│   │   ├── hash.ts                  # content-hash a schema
│   │   ├── snapshot.ts              # save/load to Neon
│   │   └── diff.ts                  # diff two schemas
│   │
│   ├── findings/                    # Unified finding model
│   │   ├── CLAUDE.md
│   │   ├── types.ts                 # Finding, Source, Severity
│   │   ├── merge.ts                 # merge linter + normalizer + AI
│   │   ├── score.ts                 # per-source grade
│   │   └── id.ts                    # stable IDs (NORM-3NF-01 etc.)
│   │
│   └── db/                          # Neon (our own DB) — Drizzle
│       ├── CLAUDE.md
│       ├── schema.ts                # users, projects, snapshots, findings…
│       ├── client.ts
│       └── migrations/              # our app's migrations
│
├── docs/                            # Long-form docs
│   ├── CLAUDE.md
│   ├── architecture.md
│   ├── data-flow.md
│   ├── threat-model.md
│   └── adr/                         # Architecture Decision Records
│
├── public/                          # Static assets
├── scripts/
│   ├── CLAUDE.md
│   └── seed.ts                      # seed a demo project
└── tests/
    ├── CLAUDE.md
    ├── ingest/
    ├── linter/
    └── normalizer/
```

Each CLAUDE.md follows a strict template:
```markdown
# {folder name}

## Purpose
One paragraph. Why does this folder exist?

## What lives here
Concrete file types or examples.

## What does NOT live here
The boundary. Common mistakes.

## Key entry points
The files an outsider should read first.

## Dependencies
- Reads from: …
- Read by: …
```

I'll scaffold the folders + stub CLAUDE.md files as the final step of this plan.

---

## 4. Mockup → Component mapping

Every named element from `mockup-v4.html` maps to a component path. This is the contract.

### 4.1 Navigation shell
| Mockup | Component |
|---|---|
| `.nav` top bar | `features/shared/components/NavBar.tsx` |
| Logo + wordmark | inline in NavBar |
| Tab pills (Canvas/Solutions/Migrations) | NavBar uses `usePathname()` for active state |
| `.status-text` + dot | `features/shared/components/ConnectionStatus.tsx` |

### 4.2 Canvas tab
| Mockup | Component |
|---|---|
| `.canvas-area` shell | `features/canvas/components/Canvas.tsx` |
| `.tn` table card | `features/canvas/components/TableNode.tsx` (React Flow custom node) |
| `.edge` FK line | `features/canvas/components/FKEdge.tsx` (React Flow custom edge) |
| `.canvas-overlay-group` | `features/canvas/components/Toolbar.tsx` |
| `.canvas-title` | `features/canvas/components/CanvasTitle.tsx` |
| Background grid | Tailwind utility, applied to the React Flow `<ReactFlow>` wrapper |

### 4.3 Solutions tab
| Mockup | Component |
|---|---|
| `.score-row` (3 cards) | `features/solutions/components/ScoreCard.tsx` |
| `.filters` row | `features/solutions/components/FilterBar.tsx` |
| `.source-chapter` | `features/solutions/components/ChapterDivider.tsx` |
| `.finding` | `features/solutions/components/FindingCard.tsx` |
| `.mini-canvas` (in finding) | `features/solutions/components/MiniCanvas.tsx` |
| Migration drawer | `features/solutions/components/MigrationDrawer.tsx` (uses `Drawer` primitive) |
| Discuss drawer | `features/solutions/components/DiscussDrawer.tsx` |
| Floating "Ask Claude" | `features/shared/components/AskFab.tsx` |

### 4.4 Migrations tab
| Mockup | Component |
|---|---|
| `.mig-header` | `features/migrations/components/Header.tsx` |
| `.framework-picker` | `features/migrations/components/FrameworkPicker.tsx` |
| `.mig-stats` | `features/migrations/components/StatsBar.tsx` |
| `.timeline` | `features/migrations/components/Timeline.tsx` |
| `.timeline-row` | `features/migrations/components/TimelineRow.tsx` |
| `.cutoff` | `features/migrations/components/CutoffLine.tsx` |
| `#drawer-export` | `features/migrations/components/ExportDrawer.tsx` |

### 4.5 Primitives (shared)
| Mockup | Component |
|---|---|
| `.drawer` | `features/shared/components/Drawer.tsx` |
| `.code-window` | `features/shared/components/CodeWindow.tsx` |
| `.src-pill` | `features/shared/components/SourcePill.tsx` |
| `.btn-primary/outline/ghost` | `features/shared/ui/Button.tsx` |
| Atmospheric `.glow` | `features/shared/components/Glow.tsx` |

This mapping is the truth. Pull-requests that diverge from these names should rename either the mockup or the code so the two stay aligned.

---

## 5. Build phases — what we build, in order

### Phase 0 — Foundations (Week 1)
**Goal**: project boots, theme matches the mockup, navigation works.

1. `pnpm create next-app@latest db-normalizer --typescript --tailwind --app --eslint`
2. Install Vercel Marketplace integrations: **Clerk** (auth) + **Neon** (Postgres).
3. Install Drizzle, write initial `shared/db/schema.ts`:
   - `users` (managed by Clerk webhook → mirror)
   - `organizations`
   - `projects` (one per imported schema)
   - `snapshots` (immutable schema captures)
   - `findings` (linter + normalizer + AI, merged)
   - `migrations` (accepted findings)
   - `conversations` (Claude threads)
4. Port `DESIGN.md` tokens into `tailwind.config.ts`. Match the mockup's CSS variables verbatim. Add fonts (Instrument Serif, Inter, Geist Mono) via `next/font`.
5. Build NavBar, tab routing (`/projects/[id]/canvas`, `/solutions`, `/migrations`), empty pages.
6. Install Sentry + PostHog providers in `app/layout.tsx`.

**Acceptance**: deployed to Vercel preview, sign-in works, navigating between the three tabs works with the same nav shell, fonts render correctly, dark canvas matches mockup pixel-for-pixel.

---

### Phase 1 — Schema ingestion (Week 2)
**Goal**: user can upload a schema; we parse it; we store a snapshot.

#### 1.1 The three ingestion paths
We support three ways the user can hand us their schema. All three converge to the same internal model.

**Path A — Paste DDL.** They paste `CREATE TABLE …; CREATE INDEX …;` straight into a textarea.

**Path B — Upload `pg_dump --schema-only` file.** Same parser, just from a file.

**Path C — Run our query, paste the JSON result.** This is the killer path. We provide a single SQL block they execute in `psql` or their DB UI. The block introspects `information_schema` + `pg_catalog` and returns structured JSON that bypasses parsing entirely.

```sql
-- The query we generate (truncated for plan)
WITH t AS (...),
     c AS (...),
     fk AS (...),
     ix AS (...)
SELECT json_build_object(
  'pg_version',  current_setting('server_version'),
  'tables',      (SELECT json_agg(row_to_json(t)) FROM t),
  'columns',     (SELECT json_agg(row_to_json(c)) FROM c),
  'foreign_keys',(SELECT json_agg(row_to_json(fk)) FROM fk),
  'indexes',     (SELECT json_agg(row_to_json(ix)) FROM ix)
) AS schema;
```

The user runs it, copies the JSON, pastes into our app. **Zero credentials, zero data.** Estimate row counts via `pg_class.reltuples` (also in the query) so the user gets row magnitudes without us seeing rows.

#### 1.2 Parser
- **Path A/B**: `libpg_query` WASM build (Postgres-grade). Convert AST → our internal `Schema` model in `features/ingest/lib/normalize.ts`.
- **Path C**: skip parsing entirely. Validate the JSON shape with Zod, map to `Schema`.

#### 1.3 Storage
Every ingestion = one new `snapshot` row in Neon. Schemas are content-addressable: we hash the canonical JSON, dedupe identical snapshots, version by hash. This means the user can re-upload after fixing things and see a clean diff against the previous version.

```ts
// shared/schema/snapshot.ts
type Snapshot = {
  id: string;
  project_id: string;
  hash: string;          // sha-256 of canonical schema JSON
  pg_version: string;
  captured_at: Date;
  source: 'ddl-paste' | 'pg-dump' | 'json-query';
  schema: Schema;        // the full internal model
};
```

#### 1.4 The internal model
```ts
// shared/schema/types.ts
export type Schema = {
  tables: Table[];
  foreignKeys: FK[];
  indexes: Index[];
  constraints: Constraint[];
  meta: { pg_version: string; captured_at: string; hash: string };
};

export type Table = {
  schema: string;            // 'public' | 'auth' | …
  name: string;
  columns: Column[];
  approx_rows?: number;      // from pg_class.reltuples
};

export type Column = {
  name: string;
  type: string;              // 'varchar(255)', 'uuid', …
  nullable: boolean;
  default?: string;
  is_pk: boolean;
  is_generated?: boolean;
};

export type FK = {
  from: { table: string; column: string };
  to:   { table: string; column: string };
  on_delete?: 'CASCADE' | 'RESTRICT' | 'SET NULL' | 'NO ACTION';
};
```

**Why this model.** Every downstream feature (linter, normalizer, AI, canvas, migrations) reads from this single shape. Keep it stable.

---

### Phase 2 — Canvas (Weeks 3–4)
**Goal**: pixel-faithful canvas matching `mockup-v4.html`, with auto-layout, FK edges, and persistence.

#### 2.1 Library research — what's out there
| Library | Use? | Why |
|---|---|---|
| `@xyflow/react` (React Flow) | **YES** | Used by Azimutt, ChartDB, n8n. Custom nodes/edges, performant up to ~500 nodes, MIT license. |
| `vis-network` | No | Force-directed defaults, no React integration |
| `cytoscape.js` | No | Powerful but heavy; ERD-specific styling is harder |
| `d3` | No | Too low-level; we'd rebuild React Flow |
| `flowbite` ERD examples | No | Static templates |

**Decision: React Flow (`@xyflow/react`)**.

For layout: `elkjs` (port of Eclipse Layout Kernel). Better than dagre for ERDs because it respects orthogonal routing and minimizes edge crossings. Fallback to dagre for force-directed.

#### 2.2 Importing from existing schemas — how we get the canvas populated
The canvas is populated entirely from a `Snapshot` (from Phase 1). The flow:
1. `app/(app)/projects/[id]/canvas/page.tsx` loads the latest snapshot (Server Component, reads from Neon).
2. Calls `features/canvas/lib/layout.ts` → returns `nodes[]` and `edges[]` shaped for React Flow.
3. Passes them as props to `<Canvas>` (Client Component).
4. `<Canvas>` renders `<ReactFlow>` with our custom `TableNode` and `FKEdge`.

If the user has previously moved nodes around, we load their saved positions from `node_layouts` table; otherwise we compute fresh positions via `elkjs`.

#### 2.3 `TableNode.tsx`
Custom node that renders the mockup's `.tn` element. Tailwind classes derived directly from `DESIGN.md` tokens.

```tsx
// features/canvas/components/TableNode.tsx — sketch
import { Handle, Position } from '@xyflow/react';

export const TableNode = ({ data }: NodeProps<TableNodeData>) => (
  <div className={cn(
    "bg-surface-card border border-hairline-strong rounded-xl min-w-[220px] overflow-hidden",
    data.flagged && "border-amber/45",
    data.orphan  && "border-red/45 border-dashed",
    data.selected && "border-ink"
  )}>
    <div className="px-3.5 py-3 border-b border-hairline flex items-center gap-2">
      <span className="font-mono text-[13px] font-medium">{data.name}</span>
      {data.badge && <Pill variant={data.badgeVariant}>{data.badge}</Pill>}
    </div>
    <div>
      {data.columns.map(col => (
        <ColumnRow key={col.name} col={col} flagged={data.flaggedColumns?.includes(col.name)} />
      ))}
    </div>
    <div className="px-3.5 py-2 bg-surface-deep border-t border-hairline flex justify-between text-[11px] text-ash font-mono">
      <span>{data.columns.length} cols</span>
      {data.approxRows && <span>~{formatNumber(data.approxRows)}</span>}
    </div>
    <Handle type="target" position={Position.Left} className="opacity-0" />
    <Handle type="source" position={Position.Right} className="opacity-0" />
  </div>
);
```

#### 2.4 `FKEdge.tsx`
Custom bezier edge with optional dashed style for inferred relationships. Hairline white by default; amber dashed for AI-inferred; red dashed for orphan indicators.

#### 2.5 Toolbar, Minimap, Legend
- `Toolbar` — zoom in/out/fit (uses React Flow's `useReactFlow()` hook)
- `Minimap` — React Flow's built-in `<MiniMap />` styled to match the mockup
- `Legend` — static, bottom-left

#### 2.6 Mini-canvas extractor (used by Solutions page)
`features/canvas/lib/mini-extract.ts` takes a `Schema` and a list of `{table, columns}` references, returns a tiny subgraph (≤4 tables) with positions optimized for a 380×240 box. This is what powers the per-finding visualization on the Solutions page.

#### 2.7 Performance
For schemas up to ~50 tables, render all nodes. Beyond that, virtualize off-screen nodes (React Flow supports this natively with `onlyRenderVisibleElements`).

---

### Phase 3 — Rule-based linter (Week 5)
**Goal**: deterministic rules that catch 60% of real issues, cheap to run, well-cited.

#### 3.1 Rule engine
A rule is a pure function: `(schema: Schema) => Finding[]`. The engine runs every rule and merges output. Rules are independent — no shared state.

```ts
// features/linter/engine.ts
export type Rule = {
  id: string;                 // 'LINT-FK-UNIDX'
  severity: Severity;
  source_tool: string;        // 'pg_lint' | 'schemaspy' | 'azimutt' | 'bytebase' | 'custom'
  citation?: string;          // URL to the original rule docs
  run: (schema: Schema) => Finding[];
};

import { rules } from './rules';

export async function lint(schema: Schema): Promise<Finding[]> {
  return rules.flatMap(r => r.run(schema));
}
```

#### 3.2 Rules to ship in v1
| Rule | ID | Severity | Source | What it flags |
|---|---|---|---|---|
| Missing PK | `LINT-NO-PK-01` | Critical | pg_lint | Tables without a primary key |
| Orphan table | `LINT-ORPHAN-01` | Warning | schemaspy | No FKs in or out |
| Unindexed FK | `LINT-FK-UNIDX-01` | Info | pg_lint | FK column without an index |
| Implied FK | `LINT-IMPLIED-FK` | Warning | azimutt | Column named `*_id` with no FK constraint |
| FK type mismatch | `LINT-FK-TYPE-01` | Warning | azimutt | FK pair has different column types |
| Wide table | `LINT-WIDE-01` | Info | bytebase | >20 columns |
| Inconsistent naming | `LINT-NAMING-01` | Info | bytebase | Mix of snake/camel/plural conventions |
| Missing timestamps | `LINT-TS-01` | Info | custom | No `created_at` / `updated_at` |
| Nullable FK | `LINT-FK-NULLABLE` | Info | custom | FK column allows NULL |
| Duplicate columns | `LINT-DUP-COL` | Info | custom | Same column name across tables with similar types |

Each rule lives in `features/linter/rules/*.ts`. Each exports a `Rule` object. The registry in `index.ts` is what `engine.ts` consumes.

#### 3.3 Output is a `Finding`
All three sources (linter, normalizer, AI) emit the same `Finding` shape — that's the unification. See `shared/findings/types.ts`.

---

### Phase 4 — Normalization analysis (Week 6)
**Goal**: detect 2NF/3NF/BCNF violations without seeing row data.

#### 4.1 Schema-only mode (v1)
Without sample data, true functional-dependency discovery is impossible. We use heuristics:
- **Column-naming clusters** — group of `customer_*` columns in a table that also has `customer_id` (FK) → likely 3NF violation. Extract the columns to the referenced table.
- **Repeated columns across tables** — `product_name` appearing in both `products` and `order_items` (where `order_items` has `product_id`) → redundancy.
- **Wide tables with thematic groups** — split candidate.
- **Composite-key partial dependencies** — for tables with composite PKs, columns that depend on only part of the key are 2NF violations.

Each detected violation becomes a `Finding` with severity, explanation, and a suggested migration.

#### 4.2 Sample-data mode (v2, opt-in)
For users who explicitly upload sample rows (PII-scrubbed client-side):
- **TANE algorithm** for FD discovery on the sample
- Detected FDs that don't have the PK as their LHS → potential normalization issues
- Cross-validate with naming heuristics

Sample data is processed in memory only, never persisted.

#### 4.3 Outputs
```ts
// example NORM finding
{
  id: 'NORM-3NF-01',
  source: 'normalizer',
  severity: 'critical',
  normal_form: '3NF',
  title: 'Extract customer data from orders',
  affected_tables: ['orders'],
  affected_columns: ['customer_email', 'customer_name', 'customer_phone', 'customer_address'],
  evidence: 'These columns appear to functionally depend on user_id (FK), not on orders.id.',
  confidence: 0.96,
  suggested_migration_id: 'M-NORM-3NF-01',
}
```

---

### Phase 5 — AI intelligence layer (Weeks 7–8)
**Goal**: Claude finds the things the rules and normalizer don't.

#### 5.1 Claude setup
- Use `@anthropic-ai/sdk`
- **Prompt caching is critical** — schema JSON is the bulky context, it doesn't change between user questions. Cache it. Expected ~70% cost reduction.
- Stream responses (Vercel AI SDK or native).

#### 5.2 Models
- **Analysis pass**: Claude Opus 4.7 (or Sonnet 4.6 for smaller schemas). The cost premium is worth it for the structured-output reliability.
- **Discuss (chat)**: Sonnet 4.6 — fast, cheap, conversational.

#### 5.3 Prompts
Three distinct prompt templates, all stored in `features/ai/prompts/`:

**`analyze.ts`** — produces structured `Finding[]`:
- System: "You are a Postgres schema normalization expert. Analyze for redundancy, denormalization smells, anti-patterns. Output structured JSON only."
- Cached context: full schema JSON + linter findings + normalizer findings
- User: free-form analysis request
- Output: forced JSON via `tool_use` (structured output)

**`discuss.ts`** — scoped chat:
- System: "You are discussing a specific schema finding with a developer. Be honest about uncertainty. Reference the schema concretely."
- Cached context: schema + the specific finding being discussed
- User: free-form question
- Output: streaming text

**`explain.ts`** — deep dive on one finding:
- System: "Explain this finding in detail, with concrete examples from this schema."
- Output: markdown.

#### 5.4 Confidence
Claude rates each finding's confidence on a 0–1 scale. We display this in the UI as a percentage. Below 0.6, we flag the finding as "low-confidence" and route it to "needs human review" on the Migrations page (see Phase 7).

#### 5.5 Finding deduplication
After all three sources run, we merge findings that refer to the same root issue (same table + same columns). The user sees one finding with all three sources cited, not three duplicate cards.

```ts
// shared/findings/merge.ts
function mergeFindings(lint: Finding[], norm: Finding[], ai: Finding[]): Finding[] {
  // bucket by (affected_tables ⊔ affected_columns), keep the highest severity,
  // accumulate `cited_by: SourceTool[]` for badge display
}
```

---

### Phase 6 — Solutions page (Week 9)
**Goal**: implement `mockup-v4.html` Solutions tab pixel-for-pixel.

#### 6.1 Server Component data fetch
```tsx
// app/(app)/projects/[id]/solutions/page.tsx
export default async function SolutionsPage({ params }: { params: { id: string } }) {
  const snapshot = await getLatestSnapshot(params.id);
  const findings = await getFindings(snapshot.id);   // merged, sorted
  const scores = computeScores(findings);            // per-source grade

  return (
    <SolutionsLayout>
      <Hero />
      <ScoreRow scores={scores} />
      <FilterBar />
      <FindingsList findings={findings} />
    </SolutionsLayout>
  );
}
```

#### 6.2 ScoreCard logic
A weighted average:
- Critical: 30 pts off
- Warning: 10 pts off
- Info: 2 pts off
- Capped at 0

Grade letter from the score (A+/A/A−/B+/B/B−/C/D/F).

#### 6.3 MiniCanvas component
For each finding, extract a subgraph from the schema and render it as a tiny canvas. Two implementation options:
1. **SVG-only** — generate static SVG at render time. Pros: instant, no JS. Cons: no interactivity.
2. **React Flow at small scale** — reuse the canvas library. Pros: consistent rendering. Cons: heavier.

**Decision: SVG-only for v1.** Mini-canvases are read-only summaries. We can upgrade to React Flow later if we need interactivity (e.g., click a node in mini → jump to canvas tab).

```tsx
// features/solutions/components/MiniCanvas.tsx
export function MiniCanvas({ finding, schema }: { finding: Finding; schema: Schema }) {
  const subgraph = useMemo(() => extractSubgraph(schema, finding), [schema, finding]);
  return <MiniCanvasSVG subgraph={subgraph} />;  // 380x240
}
```

#### 6.4 Drawers
The drawer is a primitive: `features/shared/components/Drawer.tsx`. Three concrete drawers wrap it:
- `MigrationDrawer` — when "Preview migration" is clicked
- `DiscussDrawer` — when "Discuss" is clicked (or the FAB, or ⌘K)
- `ExportDrawer` (Migrations tab) — when "Export batch" is clicked

Drawer state is global (Zustand store) so it can be opened from anywhere.

#### 6.5 Discuss thread (streaming)
The Discuss drawer uses Vercel AI SDK to stream Claude's responses. Messages persist to the `conversations` table so the user can come back to a thread.

---

### Phase 7 — Migrations page + export (Weeks 10–11)
**Goal**: the release-train timeline and the multi-framework export system.

This is the most ambitious phase. We're implementing:
- Migration objects (one per accepted finding, sometimes grouped)
- A safety analyzer (lock estimation, row-count est., destructive detection)
- A dependency sequencer
- Five export generators (raw SQL, Alembic, Flyway, Prisma, Drizzle)
- A pitfall detector (tool-specific warnings)
- PR/commit message builder

#### 7.1 Migration data model
```ts
// features/migrations/lib/types.ts
export type Migration = {
  id: string;                    // 'M-NORM-3NF-01'
  source_finding_id: string;     // 'NORM-3NF-01'
  title: string;
  sequence: number;              // 005, 006, 007…
  status: 'pending' | 'exported' | 'applied' | 'failed' | 'needs-review';
  classification: ('destructive' | 'additive' | 'locking' | 'concurrent' | 'irreversible')[];
  est_time_ms: number;
  est_lock_ms?: number;
  affected_rows?: number;
  reclaimed_bytes?: number;
  depends_on: string[];          // migration IDs
  sql: {
    up: string;                  // raw SQL forward
    down: string;                // raw SQL reverse (if reversible)
  };
};
```

#### 7.2 Generators — research summary
The plan synthesizes deep research on Alembic, Flyway, Prisma Migrate, Drizzle Kit, Atlas, Liquibase, Django, Rails, Goose, dbmate, Sqitch, TypeORM, Knex, node-pg-migrate.

**v1 export targets, ranked**:
1. Raw SQL (universal `.sql`)
2. Alembic (Python)
3. Prisma Migrate
4. Flyway
5. Drizzle Kit

Each generator lives in `features/migrations/lib/generators/{tool}.ts` and exports a single function:
```ts
export function generate(migration: Migration, opts: AlembicOpts): FileBundle {
  return {
    files: [{ path: 'alembic/versions/008_a4f2_normalize_orders.py', content: '...' }],
    commit_message: 'migrate: ...',
    pr_body_md: '...',
  };
}
```

#### 7.3 Alembic generator — concrete example
Given migration `M-NORM-3NF-01`:

```python
"""normalize orders to 3NF

Extract user data from orders, drop denormalized columns.

Revision ID: a4f2c19b8e21
Revises: <PARENT_REVISION>
Create Date: 2026-05-14 10:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = 'a4f2c19b8e21'
down_revision = '<PARENT_REVISION>'


def upgrade() -> None:
    op.execute("""
        INSERT INTO users (email, name, phone)
        SELECT DISTINCT customer_email, customer_name, customer_phone
        FROM orders WHERE user_id IS NULL
        ON CONFLICT (email) DO NOTHING
    """)
    op.drop_column('orders', 'customer_email')
    op.drop_column('orders', 'customer_name')
    op.drop_column('orders', 'customer_phone')
    op.drop_column('orders', 'customer_address')


def downgrade() -> None:
    op.add_column('orders', sa.Column('customer_email', sa.String(), nullable=True))
    op.add_column('orders', sa.Column('customer_name', sa.String(), nullable=True))
    op.add_column('orders', sa.Column('customer_phone', sa.String(), nullable=True))
    op.add_column('orders', sa.Column('customer_address', sa.Text(), nullable=True))
    op.execute("""
        UPDATE orders o
        SET customer_email = u.email, customer_name = u.name, customer_phone = u.phone
        FROM users u WHERE u.id = o.user_id
    """)
```

The generator mixes `op.execute()` (data movement, irreducible) with `op.drop_column` / `op.add_column` (schema, DSL-native). This is idiomatic Alembic.

#### 7.4 Sequencer
`features/migrations/lib/sequencer.ts` takes a list of pending migrations and outputs an ordered list respecting dependencies. Algorithm: topological sort; ties broken by severity.

`CREATE INDEX CONCURRENTLY` automatically split into its own migration — it can't run inside a transaction.

#### 7.5 Safety analyzer
`features/migrations/lib/safety.ts` analyzes each migration's SQL and classifies it:
- Destructive: any `DROP TABLE`, `DROP COLUMN`, `DROP CONSTRAINT`, `TRUNCATE`
- Additive: pure `ADD`, `CREATE`
- Locking: `ALTER TABLE … ADD/DROP/ALTER COLUMN`, `ALTER TABLE … ADD CONSTRAINT NOT VALID … VALIDATE CONSTRAINT`
- Concurrent: anything with `CONCURRENTLY`
- Irreversible: column drops with data (no idempotent reversal)

Lock duration estimation is heuristic — proportional to affected row count.

#### 7.6 Pitfall detector
For each (generator × migration) combination, surface tool-specific warnings:

| Tool | Pitfall | When |
|---|---|---|
| Alembic | "Update SQLAlchemy models before `--autogenerate` next time" | Any column drop |
| Alembic | "Replace `<PARENT_REVISION>` with `alembic heads` output" | Always |
| Prisma | "Update `schema.prisma` after applying" | Any schema change |
| Django | "Wrap in `SeparateDatabaseAndState`" | Raw SQL changes |
| Rails | "Use explicit `up`/`down`, not `change`" | Column drop |
| Drizzle | "Update TS schema + `meta/_journal.json`" | Any change |
| Flyway | "Pick the next free `V{n}__` number" | Always |
| All | "Two-phase deploy recommended" | Destructive |

These render as the "Pitfalls" section in the Export drawer.

#### 7.7 PR/commit message builder
`features/migrations/lib/pr-builder.ts` generates:
- Conventional Commit message
- Markdown PR description with: list of changes, risk section, rollback section, schema-studio findings citation
- Suitable for `gh pr create --body-file`

---

### Phase 8 — Polish & launch (Week 12)
- Empty states for every page
- Onboarding tour (first project)
- Sharing (read-only link)
- Snapshot diff view
- Export schema (DBML, PNG, SVG)
- Pricing page + Stripe (or use Vercel Marketplace billing)
- Marketing landing
- Docs site (Mintlify or Fumadocs)

---

## 6. Security & threat model

| Risk | Mitigation |
|---|---|
| User pastes connection string by mistake | Detect DSN patterns in paste-DDL input; warn before saving |
| Schema contains PII column names (e.g. `users.ssn`) | We see names, never values. Acceptable but documented. |
| Sample data upload contains PII | v2 only; client-side scrub before upload; in-memory processing; auto-delete |
| We become a target | Encrypt schemas at rest in Neon; rotate Claude API keys; SOC2-ready logging |
| Migration run causes outage | Never expose a "Run migration" button. The product is a drafter. |
| Claude hallucinates dangerous SQL | All AI-generated migrations route through the safety analyzer; destructive ops get red banners; user always copies SQL manually |

---

## 7. Roadmap beyond v1

- **CLI** — `npx schema-studio analyze --schema-url=…` for CI integration
- **GitHub App** — opens PRs directly, comments on schema changes
- **Sample-data mode** — opt-in FD discovery from row samples
- **Multi-DB** — MySQL, then SQLite
- **Continuous monitoring** — re-analyze on every schema push, surface regressions
- **Team policies** — Bytebase-style governance, per-environment severity overrides
- **Cost analyzer** — estimate Neon/RDS billing impact of recommendations

---

## 8. Open questions to resolve before coding

1. **Pricing** — per-snapshot? per-recommendation accepted? flat monthly per project? Free tier limits?
2. **Domain** — placeholder needed. `schemastudio.dev`? `schemastudio.ai`? `dbnorm.io`?
3. **OSS strategy** — open-source the parser + linter (npm package `@schema-studio/linter`); keep AI + canvas closed?
4. **Hosting region** — US-only v1, multi-region day-one, or BYO-region for enterprise?
5. **Snapshot retention** — how long? GDPR considerations? User-controlled expiry?
6. **First framework integration after Alembic** — Prisma is most popular but Drizzle is fastest-growing. Pick one.
7. **AI usage caps** — per-user analysis budget? Pay-as-you-go vs. tiered?

---

## 9. Scaffolding checklist

Run after this plan is approved:

```bash
cd /Users/manusmriti/documents/db-normalizer
pnpm create next-app@latest . --typescript --tailwind --app --eslint --src-dir=false
pnpm add @xyflow/react elkjs @anthropic-ai/sdk drizzle-orm @neondatabase/serverless @clerk/nextjs zod
pnpm add -D drizzle-kit @types/node
mkdir -p features/{ingest,canvas,linter,normalizer,ai,solutions,migrations,shared}/{components,lib} shared/{schema,findings,db} docs/adr scripts tests
# then drop a CLAUDE.md into every folder (templates below)
```

The folder structure + CLAUDE.md files will land as the next step after this plan is approved.
