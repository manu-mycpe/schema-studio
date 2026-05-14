# features/ai/

## Purpose
Claude integration. Three jobs: (1) generate AI findings the rules + normalizer don't catch, (2) handle scoped chat in the Discuss drawer, (3) deep-dive explanations on request.

## What lives here
### `client.ts`
Anthropic SDK wrapper with **prompt caching**. The schema JSON is the bulky context and doesn't change between user questions — caching it cuts costs ~70%. Configures default models: Opus 4.7 for analysis, Sonnet 4.6 for chat.

### `prompts/`
- `analyze.ts` — System prompt + structured-output schema for producing `Finding[]`. Includes the schema JSON, linter findings, and normalizer findings as cached context. Forces JSON output via tool use.
- `discuss.ts` — System prompt for scoped chat. Cached context: schema + the specific finding being discussed.
- `explain.ts` — System prompt for deep-dive explanations on a single finding.

### `findings.ts`
Parses Claude's structured output → typed `Finding[]`. Validates with Zod. Drops malformed findings, logs to Sentry.

### `conversation.ts`
Multi-turn conversation state. Persists messages to the `conversations` table so users can return to a thread. Streams via Vercel AI SDK.

## What does NOT live here
- ❌ The unified `Finding` type — that's `shared/findings/types.ts`
- ❌ Merging AI findings with linter + normalizer findings — that's `shared/findings/merge.ts`
- ❌ Migration SQL generation (we ask Claude for SQL suggestions, but the canonical generators live in `features/migrations/lib/generators/`)

## Models
| Use case | Model |
|---|---|
| Schema analysis pass (one-shot, structured output) | `claude-opus-4-7` |
| Discuss drawer chat (multi-turn, streaming) | `claude-sonnet-4-6` |
| Deep-dive explanations | `claude-sonnet-4-6` |

## Prompt caching
The schema JSON is cached at the system-prompt boundary. Re-using the same schema across multiple analyses/conversations is cheap. We invalidate the cache when a new snapshot is uploaded.

## Confidence handling
Claude rates each finding's confidence 0–1. Findings below 0.6 are flagged "low-confidence" and routed to "needs human review" on the Migrations page rather than auto-generating a migration.

## Dependencies
- Reads from: `shared/schema/types`, `shared/findings/types`, `features/linter` (for cited context), `features/normalizer` (for cited context)
- Read by: `app/api/analyze/route.ts`, `app/api/ai/discuss/route.ts`
