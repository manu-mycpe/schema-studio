/**
 * Migration model. One row per accepted finding (sometimes grouped).
 * Sequenced, classified, with SQL up/down.
 */

export type MigrationClassification =
  | "destructive"
  | "additive"
  | "locking"
  | "concurrent"
  | "irreversible";

export type MigrationStatus =
  | "pending"
  | "exported"
  | "applied"
  | "failed"
  | "needs-review";

export type Migration = {
  id: string; // 'M-NORM-3NF-01'
  source_finding_id: string;
  title: string;
  sequence: number; // 005, 006, ...
  status: MigrationStatus;
  classification: MigrationClassification[];
  est_time_ms?: number;
  est_lock_ms?: number;
  affected_rows?: number;
  reclaimed_bytes?: number;
  depends_on: string[]; // migration ids
  sql: {
    up: string;
    down?: string; // when reversible
  };
};

export type Framework =
  | "raw-sql"
  | "alembic"
  | "flyway"
  | "prisma"
  | "drizzle";

export type FileBundle = {
  files: { path: string; content: string }[];
  commit_message: string;
  pr_body_md: string;
};

export type Pitfall = {
  framework: Framework | "all";
  trigger: "destructive" | "concurrent" | "any-change" | "always";
  body: string;
};
