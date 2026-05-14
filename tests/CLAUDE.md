# tests/

## Purpose
Test suites organized by feature. Vitest for unit/integration; Playwright (later) for end-to-end.

## What lives here
- `ingest/` — Parser tests (libpg_query AST coverage, JSON-query path)
- `linter/` — One test file per rule, with positive + negative cases
- `normalizer/` — FD inference + each NF checker
- `migrations/` — One test file per generator, all using the same canonical "Normalize orders to 3NF" migration as input. Snapshot-tested for file contents.

## What does NOT live here
- ❌ Tests that live next to components (those go alongside the component as `Component.test.tsx`)
- ❌ End-to-end / Playwright (those will live in `e2e/` once added)

## Conventions
- Vitest configured at the repo root
- Every linter rule must have a test in `tests/linter/<rule-id>.test.ts`
- Every generator must have a snapshot test in `tests/migrations/<framework>.test.ts`
- Use the e-commerce demo schema as the canonical fixture (`scripts/fixtures/ecommerce.sql`)

## Run
```bash
pnpm test                # all tests
pnpm test linter         # just linter
pnpm test:watch          # watch mode
```

## Dependencies
- Reads from: every feature
- Read by: CI
