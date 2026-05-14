# Schema Studio — codebase guide

## Purpose
Schema Studio is a cloud-hosted SaaS that ingests a user's Postgres schema (DDL only, read-only), visualizes it on a canvas, and surfaces findings from three sources — normalization analysis, rule-based linter, and Claude AI — with one-click export to the user's existing migration framework (Alembic, Flyway, Prisma, Drizzle, raw SQL).

## How to navigate this codebase
- **`PLAN.md`** — the implementation plan. Start here if you're new.
- **`DESIGN.md`** — Resend design tokens, applied across all UI.
- **`mockup-v4.html`** — the source of truth for visual design. Every component should match it.
- **`app/`** — Next.js App Router routes. Thin, mostly Server Components that wire features together.
- **`features/`** — one folder per product feature (canvas, solutions, migrations, etc.). Each owns its components, business logic, and API endpoints.
- **`shared/`** — domain primitives shared across features: the internal `Schema` model, unified `Finding` type, Drizzle DB.
- **`docs/`** — architecture decisions and long-form documentation.

## Core constraints (memorize these)
1. **We never get write credentials to the user's database.** Migrations are drafted and exported, never applied.
2. **We never see row data in v1.** Schema metadata only.
3. **Postgres only in v1.** Multi-DB is v2.
4. **Hand-off is the product.** Every interaction ends with the user copying SQL, downloading a migration file, or opening a PR.

## Architecture in one sentence
A `Snapshot` is the input → three analyzers (linter, normalizer, AI) emit `Finding[]` → user accepts findings → generators produce framework-specific migration files.

## Where to make changes
| If you're changing... | Go to... |
|---|---|
| The canvas visualization | `features/canvas/` |
| Linter rules | `features/linter/rules/` |
| Normalization analysis | `features/normalizer/` |
| AI prompts | `features/ai/prompts/` |
| The Solutions page UI | `features/solutions/components/` |
| The Migrations page UI | `features/migrations/components/` |
| Migration generators (Alembic, etc.) | `features/migrations/lib/generators/` |
| The internal `Schema` shape | `shared/schema/types.ts` (carefully — everything depends on it) |
| The unified `Finding` shape | `shared/findings/types.ts` (also carefully) |
| Database schema | `shared/db/schema.ts` |

## Conventions
- **Feature-sliced architecture.** No barrel files importing across feature boundaries.
- **Server Components by default.** Mark `'use client'` only when interactivity is needed.
- **No drop shadows.** Per `DESIGN.md` — use hairline borders for elevation.
- **CLAUDE.md in every folder.** If you add a folder, add a CLAUDE.md explaining why.
