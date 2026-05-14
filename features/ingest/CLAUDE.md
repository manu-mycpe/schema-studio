# features/ingest/

## Purpose
The three schema-ingestion paths. Converts user input → internal `Schema` model → stored as a `Snapshot`.

## The three paths
1. **Paste DDL** — `CREATE TABLE …;` text. Parsed via `libpg_query` WASM.
2. **Upload `pg_dump --schema-only`** — Same parser, just from a file.
3. **Paste JSON from our query** — User runs our provided SQL block in psql/their DB UI, pastes the JSON result. **No parsing needed.** This is the killer path — zero credentials, zero data.

## What lives here
### `components/`
- `UploadDialog.tsx` — Three-tabbed dialog (DDL / pg_dump / Run Query). The "Run Query" tab includes a copy-button-ready SQL block that introspects `information_schema` + `pg_catalog`.

### `lib/`
- `parser.ts` — `libpg_query` WASM wrapper. `(ddl: string) => AST`
- `jsonquery.ts` — Validate + parse the JSON output of our provided introspection query
- `normalize.ts` — AST → internal `Schema` shape (the unification point)

## What does NOT live here
- ❌ The `Schema` shape itself (lives in `shared/schema/types.ts`)
- ❌ The `Snapshot` storage layer (`shared/schema/snapshot.ts`)

## Key entry points
- `lib/normalize.ts` — the single function that produces a `Schema` regardless of which path was used
- `components/UploadDialog.tsx` — what users actually see

## Libraries used
- `libpg_query` (WASM build) — Postgres-grade SQL parsing
- `zod` — validating the JSON-query result shape

## Dependencies
- Reads from: `shared/schema/types`
- Read by: `app/api/ingest/route.ts`, `app/(app)/projects/new/page.tsx`
