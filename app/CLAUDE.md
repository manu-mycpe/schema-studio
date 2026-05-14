# app/

## Purpose
Next.js App Router routes. This layer is intentionally **thin** — files here mostly compose components from `features/` and fetch the data those components need.

## What lives here
- `(marketing)/` — unauthenticated routes: landing page, pricing, docs.
- `(app)/` — authenticated routes. The shell + projects + the three tabs (canvas, solutions, migrations).
- `api/` — Route Handlers for streaming endpoints (AI chat, file generation) and webhooks.
- `layout.tsx` — root layout (fonts via `next/font`, providers for Clerk + PostHog + Sentry).
- `globals.css` — Tailwind base + CSS variables from `DESIGN.md`.

## What does NOT live here
- ❌ Business logic. That belongs in `features/{feature}/lib/`.
- ❌ Reusable UI components. Those live in `features/{feature}/components/` or `features/shared/`.
- ❌ Database queries. Those live in `shared/db/` or per-feature `lib/` files.

A page file should be ~30 lines: fetch data, pass to a component, render.

## Key entry points
- `app/layout.tsx` — root providers, font loading
- `app/(app)/layout.tsx` — authenticated shell with NavBar
- `app/(app)/projects/[id]/canvas/page.tsx` — Canvas tab entry
- `app/(app)/projects/[id]/solutions/page.tsx` — Solutions tab entry
- `app/(app)/projects/[id]/migrations/page.tsx` — Migrations tab entry

## Dependencies
- Reads from: `features/*`, `shared/db`, `shared/schema`, `shared/findings`
- Read by: Next.js runtime
