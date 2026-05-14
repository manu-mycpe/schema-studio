# features/linter/

## Purpose
Deterministic, rule-based schema linter. Each rule is a pure function `(schema: Schema) => Finding[]`. Rules cover the 60% of issues we can detect without AI: missing PKs, orphan tables, unindexed FKs, naming inconsistencies, etc.

## What lives here
### `engine.ts`
Runs every registered rule against a `Schema` and merges the output. No shared state between rules.

### `rules/`
One file per rule. Each exports a `Rule` object:
```ts
{
  id: 'LINT-FK-UNIDX-01',
  severity: 'info',
  source_tool: 'pg_lint',
  citation: 'https://github.com/.../pg_lint#unindexed-fk',
  run: (schema) => Finding[],
}
```

### `rules/index.ts`
The registry — every rule must be added here to be active.

## Rules in v1
| File | What it flags |
|---|---|
| `missing-pk.ts` | Tables without a primary key |
| `orphan-table.ts` | No FKs in or out |
| `unindexed-fk.ts` | FK column without an index |
| `implied-fk.ts` | Column named `*_id` with no FK constraint |
| `type-mismatch-fk.ts` | FK pair has different column types |
| `wide-table.ts` | >20 columns |
| `inconsistent-naming.ts` | Mix of snake/camel/plural conventions |
| `missing-timestamps.ts` | No `created_at` / `updated_at` |
| `nullable-fk.ts` | FK column allows NULL |
| `duplicate-columns.ts` | Same column name across tables with similar types |

## What does NOT live here
- ❌ FD inference / normal-form analysis (that's in `features/normalizer/`)
- ❌ AI-generated findings (`features/ai/`)
- ❌ The `Finding` type itself (`shared/findings/types.ts`)

## How to add a rule
1. Create `rules/<rule-name>.ts` exporting a `Rule` object.
2. Add it to `rules/index.ts`.
3. Write `tests/linter/<rule-name>.test.ts` with at least one positive and one negative case.

## Sources of rule inspiration
- `pg_lint` — open-source Postgres-specific
- `schemaspy` — relationship/orphan detection
- `azimutt` — modern interactive ERD linter
- `bytebase` — governance-grade SQL review

Cite the original source in each rule's `source_tool` and `citation` fields.

## Dependencies
- Reads from: `shared/schema/types`, `shared/findings/types`
- Read by: `app/api/analyze/route.ts`
