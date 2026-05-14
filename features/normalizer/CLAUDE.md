# features/normalizer/

## Purpose
Formal normalization analysis. Detects 1NF/2NF/3NF/BCNF violations and suggests extractions/decompositions. This is the white-space differentiator versus all competitors (none of them do true normal-form analysis).

## What lives here
### `fd-inference.ts`
Functional-dependency inference.
- **v1 (schema-only mode)** — heuristic: column-naming clusters, repeated columns across tables, wide tables with thematic groups.
- **v2 (sample-data mode)** — TANE algorithm or similar on user-uploaded row samples.

### `checkers/`
- `2nf.ts` — Partial-dependency detector for composite keys
- `3nf.ts` — Transitive-dependency detector
- `bcnf.ts` — Stricter than 3NF, for completeness

### `index.ts`
Entry point: `normalize(schema: Schema) => Finding[]`.

## How it works (v1 heuristic mode)
Without row data, true FD discovery is impossible. We use signals:
- A table with `customer_email`, `customer_name`, `customer_address` AND a `user_id` FK → likely 3NF violation. Suggest moving those columns to `users`.
- A column `product_name` in `order_items` that also exists in `products` (where `order_items.product_id` references `products.id`) → redundancy.
- Composite PK `(order_id, line_no)` with a column `order_status` → 2NF violation (depends on order_id alone).

Each detection emits a `Finding` with `normal_form` set and a draft migration.

## What does NOT live here
- ❌ Deterministic rules without FD reasoning (those live in `features/linter/`)
- ❌ AI-generated insights (those live in `features/ai/`)
- ❌ The migration SQL generation (that's in `features/migrations/`)

## Confidence
Heuristic mode emits findings with `confidence ∈ [0.5, 0.95]`. Sample-data mode (v2) can push confidence higher because we have data evidence.

## Output example
```ts
{
  id: 'NORM-3NF-01',
  source: 'normalizer',
  severity: 'critical',
  normal_form: '3NF',
  title: 'Extract customer data from orders',
  affected_tables: ['orders'],
  affected_columns: ['customer_email', 'customer_name', 'customer_phone', 'customer_address'],
  evidence: 'These columns appear to functionally depend on user_id (FK), not on orders.id.',
  confidence: 0.96,
  suggested_migration_id: 'M-NORM-3NF-01',
}
```

## Dependencies
- Reads from: `shared/schema/types`, `shared/findings/types`
- Read by: `app/api/analyze/route.ts`
