# shared/findings/

## Purpose
The unified `Finding` type — the output of every analyzer (linter, normalizer, AI). Plus merge logic, scoring, and stable ID generation.

## What lives here
- `types.ts` — `Finding`, `Severity`, `Source`, `Category` types.
- `merge.ts` — `mergeFindings(linter, normalizer, ai): Finding[]`. Deduplicates findings that refer to the same root issue (same table + columns). Keeps highest severity, accumulates `cited_by: SourceTool[]` for badge display.
- `score.ts` — Per-source grade calculation. Critical: −30, Warning: −10, Info: −2. Capped at 0. Letter grade derived from score.
- `id.ts` — Stable, prefixed IDs: `NORM-3NF-{n}`, `LINT-{rule-id}-{n}`, `AI-{category}-{n}`. Borrowed from Atlas's `DS102 / PG301 / MF101 / BC / SA` pattern.

## What does NOT live here
- ❌ The analyzer logic that **produces** findings — that's in `features/{linter,normalizer,ai}/`
- ❌ UI components that **display** findings — those are in `features/solutions/components/`

## The shape
```ts
export type Finding = {
  id: string;                            // 'NORM-3NF-01'
  source: 'linter' | 'normalizer' | 'ai';
  source_tool?: string;                  // 'pg_lint' | 'schemaspy' | 'azimutt' | 'claude'
  severity: 'critical' | 'warning' | 'info';
  category: 'normalization' | 'redundancy' | 'index' | 'naming' | 'safety' | 'orphan';
  normal_form?: '1NF' | '2NF' | '3NF' | 'BCNF';
  title: string;
  body: string;                          // markdown
  affected_tables: string[];
  affected_columns: string[];            // 'tableName.columnName'
  impact: {
    rows_affected?: number;
    rows_duplicated?: number;
    storage_reclaimed?: string;          // '~38 MB'
    lock_estimate?: string;              // '~120ms'
    [key: string]: any;
  };
  confidence: number;                    // 0..1
  cited_by?: string[];                   // for merged findings
  suggested_migration?: SuggestedMigration;
};
```

## Stability promise
This type is referenced by 6+ features. Adding fields is safe. Removing/renaming requires an ADR.

## Dependencies
- Reads from: `shared/schema/types`
- Read by: every feature except `ingest`
