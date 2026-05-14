# shared/

## Purpose
Domain primitives shared across **all** features. Pure logic + types, no React. This is where the most-load-bearing types in the codebase live.

## Folders
| Folder | What it owns |
|---|---|
| `schema/` | The internal `Schema` model (Table, Column, FK, Index, Constraint), hashing, snapshot save/load, schema diffing |
| `findings/` | The unified `Finding` type used by linter + normalizer + AI, merge logic, scoring, stable ID generation |
| `db/` | Our app's own Postgres (Neon) schema via Drizzle, plus client |

## What does NOT live here
- ❌ React components (those go in `features/{feature}/components/`)
- ❌ Feature-specific business logic (those go in `features/{feature}/lib/`)
- ❌ Route handlers (those go in `app/api/`)

## Stability promise
The types in this folder change rarely. Many features depend on them; renames here ripple everywhere.

## Key types to memorize
- `Schema` (`shared/schema/types.ts`) — the input to every analyzer
- `Finding` (`shared/findings/types.ts`) — the output of every analyzer, input to the Solutions page
- `Migration` (`features/migrations/lib/types.ts` — note: lives there because only Migrations uses it as a primary type)

## Dependencies
- Reads from: nothing (this is the bottom of the dependency graph)
- Read by: all `features/*`, all `app/*`
