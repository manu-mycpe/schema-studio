# scripts/

## Purpose
Operational scripts: seeding, one-off data fixes, dev helpers. Not run as part of the app at runtime.

## What lives here
- `seed.ts` — Seed a demo project (the e-commerce schema from the mockups) for local dev
- `fixtures/` — Sample DDL files used by `seed.ts` and tests

## What does NOT live here
- ❌ Anything imported by the app at runtime
- ❌ CI configuration (that's in `.github/workflows/`)
- ❌ Deployment scripts (Vercel handles that)

## Conventions
- Scripts run via `tsx`: `pnpm tsx scripts/seed.ts`
- Scripts read `.env.local` like the rest of the app
- Destructive scripts must require `--confirm` flag

## Dependencies
- Reads from: `shared/db`, `shared/schema`
- Read by: developers, sometimes CI
