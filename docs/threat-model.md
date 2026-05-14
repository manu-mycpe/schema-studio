# Threat model

## What Schema Studio is and isn't

**Is:** a read-only analyzer that consumes Postgres schema metadata,
emits findings, and drafts migration files for the user to apply with
their own tooling.

**Is not:** a database client, a write proxy, or anything that runs SQL
against the user's database.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| User pastes a connection string by mistake | `features/ingest/lib/dsn-scrub.ts` runs client- AND server-side. Refuses URIs (`postgresql://`, `jdbc:postgresql:`, `mongodb://`, `redis://`, etc.) and libpq key/value patterns (`host=`, `password=`). Tightened to skip false positives inside SQL string literals. |
| Schema contains PII column names (`users.ssn`) | We see names, never values. Acceptable but documented in this file. |
| Schema column defaults/comments contain PII strings | `column_default` and `obj_description`/`col_description` are persisted as-is in `snapshots.schema` JSONB. v1 limitation; v1.1 will offer an opt-in literal-stripping filter. |
| Sample data upload contains PII | v2 only. Scrubbing happens client-side before upload. In-memory processing only; never persisted. |
| Schema Studio becomes a target | Encrypt snapshots at rest (Neon default). Rotate Anthropic keys quarterly. SOC2-aware logging (no raw paste-text in logs/Sentry/PostHog). |
| Migration run causes outage | We never expose a "Run migration" button. The product is a drafter. Every export bundle is markdown + SQL files. The user runs them through their own tooling. |
| Claude hallucinates dangerous SQL | All AI-generated migrations route through `features/migrations/lib/safety.ts` which classifies destructive operations and surfaces red banners in the export drawer. The user always copies SQL manually. |
| Horizontal privilege escalation (user A reads project B) | `app/api/*` routes enforce `projects.ownerId === auth.userId` on every read/write. Return 404 (not 403) so existence isn't leaked. |
| Misconfigured Clerk env in production | `middleware.ts` fails closed in production. Protected routes return 503 if `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is missing or malformed. Dev/preview/test pass through. |
| Body-size DoS | `app/api/ingest/route.ts` enforces 2 MB DDL / 20 MB pg_dump limits via Zod. Platform body cap (~4.5 MB) on Vercel still applies. |
| Rate-limit abuse | None in v1 alpha — track in v1 launch checklist. |

## Data we hold
- `users` (Clerk mirror)
- `projects` (name, owner)
- `snapshots` (Schema JSON, hash, source)
- `node_layouts` (canvas positions)
- `findings` (merged across sources)
- `migrations` (drafted, never run)
- `conversations` (Claude chat history per finding)

## Data we never hold
- Row data
- Database credentials
- Sample data (in-memory only, opt-in)

## Compliance posture
- GDPR — snapshot retention is user-controlled. Deleting a project
  cascades to all related rows.
- SOC2 — logging excludes paste-text bodies; access to Neon is per-
  request via the serverless driver.
- HIPAA / BAA — Enterprise tier only, with regional hosting.
