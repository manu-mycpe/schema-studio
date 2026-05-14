# features/

## Purpose
Feature-sliced modules. Each subfolder is one product feature with its own components, business logic, and (sometimes) API endpoints. This is where most code lives.

## Folders
| Folder | What it owns |
|---|---|
| `ingest/` | The three schema-ingestion paths (DDL paste, pg_dump upload, JSON query result) |
| `canvas/` | The Canvas tab — React Flow setup, TableNode, FKEdge, layout |
| `linter/` | Rule-based linter engine and individual rules |
| `normalizer/` | Normalization analysis (FD inference, 2NF/3NF/BCNF checkers) |
| `ai/` | Claude integration — client, prompts, finding generation, chat |
| `solutions/` | The Solutions tab — score cards, finding cards, drawers, mini-canvas |
| `migrations/` | The Migrations tab — timeline, framework picker, export, generators |
| `shared/` | Cross-feature components (NavBar, Drawer primitive, CodeWindow, etc.) and `ui/` (button, pill primitives) |

## What does NOT live here
- ❌ Domain primitives shared by multiple features (those go in `shared/`)
- ❌ Route definitions (those live in `app/`)
- ❌ The Drizzle schema (lives in `shared/db/`)

## Conventions
- Each feature folder has `components/`, `lib/`, and optionally `api/`.
- A feature can read from another feature **only via that feature's `lib/`** — never from another feature's `components/` directly.
- `shared/` (top-level) is the only thing all features can freely import.
- Every feature folder has its own CLAUDE.md.
