/**
 * Unified Finding model — the output of every analyzer (linter, normalizer, AI).
 * Six features import this; treat as a stable contract.
 */

export type FindingSource = "linter" | "normalizer" | "ai";

export type Severity = "critical" | "warning" | "info";

export type Category =
  | "normalization"
  | "redundancy"
  | "index"
  | "naming"
  | "safety"
  | "orphan"
  | "performance"
  | "constraint";

export type NormalForm = "1NF" | "2NF" | "3NF" | "BCNF";

export type Finding = {
  /** Stable, prefixed id: NORM-3NF-01, LINT-FK-UNIDX-03, AI-REDUNDANCY-02 */
  id: string;
  source: FindingSource;
  /** Optional human-readable tool name (pg_lint, schemaspy, azimutt, claude…) */
  source_tool?: string;
  severity: Severity;
  category: Category;
  normal_form?: NormalForm;

  title: string;
  body: string; // markdown

  affected_tables: string[];
  /** `tableName.columnName` */
  affected_columns: string[];

  impact: FindingImpact;
  confidence: number; // 0..1

  /** For merged findings — every source that cites the same root issue */
  cited_by?: string[];

  citation?: string; // URL to rule docs
  suggested_migration?: SuggestedMigration;
};

export type FindingImpact = {
  rows_affected?: number;
  rows_duplicated?: number;
  storage_reclaimed?: string; // '~38 MB'
  lock_estimate?: string; // '~120ms'
  [key: string]: unknown;
};

export type SuggestedMigration = {
  title: string;
  preview_sql: string;
  reversible: boolean;
};
