/**
 * Safety analyzer. Classifies a migration's SQL and estimates lock duration
 * proportional to affected row count.
 */

import type { Migration, MigrationClassification } from "./types";

export type SafetyReport = {
  classification: MigrationClassification[];
  est_lock_ms: number;
  est_time_ms: number;
  warnings: string[];
};

export function analyzeSafety(args: {
  sql: string;
  affectedRows?: number;
}): SafetyReport {
  const sql = args.sql;
  const rows = args.affectedRows ?? 0;
  const cls = new Set<MigrationClassification>();
  const warnings: string[] = [];

  // Destructive: DROP / TRUNCATE / DELETE FROM
  // (irreversibility is decided by `applySafety` based on whether the
  // migration provides a `down` SQL, not by this function.)
  if (/\bDROP\s+(TABLE|COLUMN|CONSTRAINT|INDEX)\b/i.test(sql)) {
    cls.add("destructive");
  }
  if (/\bTRUNCATE\b/i.test(sql)) {
    cls.add("destructive");
  }
  if (/\bDELETE\s+FROM\b/i.test(sql)) {
    cls.add("destructive");
  }

  // Additive: pure CREATE / ADD COLUMN with no destructive companion
  if (
    /\bADD\s+COLUMN\b/i.test(sql) ||
    /\bCREATE\s+TABLE\b/i.test(sql) ||
    /\bCREATE\s+INDEX\b/i.test(sql)
  ) {
    cls.add("additive");
  }

  // Locking: ALTER TABLE … {ADD/DROP/ALTER} COLUMN — requires ACCESS EXCLUSIVE
  if (/\bALTER\s+TABLE\b[\s\S]*?\b(ADD|DROP|ALTER)\s+COLUMN\b/i.test(sql)) {
    cls.add("locking");
  }
  if (/\bALTER\s+TABLE\b[\s\S]*?\bSET\s+NOT\s+NULL\b/i.test(sql) && rows > 100_000) {
    cls.add("locking");
    warnings.push(
      "SET NOT NULL takes an ACCESS EXCLUSIVE lock and scans the whole table. " +
        "For large tables, use a CHECK CONSTRAINT NOT VALID then VALIDATE in two phases.",
    );
  }

  // Concurrent: anything with CONCURRENTLY
  if (/\bCONCURRENTLY\b/i.test(sql)) {
    cls.add("concurrent");
  }

  // ADD COLUMN with NOT NULL and no default — table rewrite in PG <11
  if (
    /\bADD\s+COLUMN\b[\s\S]*?\bNOT\s+NULL\b(?![\s\S]*?DEFAULT)/i.test(sql)
  ) {
    warnings.push(
      "ADD COLUMN NOT NULL without DEFAULT rewrites the whole table on Postgres < 11. " +
        "Add DEFAULT or split into add-nullable + backfill + SET NOT NULL.",
    );
  }

  if (cls.size === 0) cls.add("additive");

  // Lock duration heuristic — proportional to affected rows.
  let lockMs = 0;
  if (cls.has("destructive")) lockMs = Math.max(50, rows * 0.001);
  else if (cls.has("locking")) lockMs = Math.max(20, rows * 0.0005);
  // CONCURRENTLY → no exclusive lock
  if (cls.has("concurrent")) lockMs = 0;

  const timeMs = Math.max(50, rows * 0.005);

  return {
    classification: [...cls],
    est_lock_ms: Math.round(lockMs),
    est_time_ms: Math.round(timeMs),
    warnings,
  };
}

export function applySafety(m: Migration): Migration {
  const report = analyzeSafety({
    sql: m.sql.up,
    affectedRows: m.affected_rows,
  });
  const classification = [...report.classification];
  if (
    classification.includes("destructive") &&
    (!m.sql.down || m.sql.down.trim().length === 0)
  ) {
    classification.push("irreversible");
  }
  return {
    ...m,
    classification,
    est_lock_ms: report.est_lock_ms,
    est_time_ms: report.est_time_ms,
  };
}
