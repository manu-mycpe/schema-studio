import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";

export type Rule = {
  /** Stable prefix used to build per-instance ids (`LINT-NO-PK-01`, `LINT-NO-PK-02`, …). */
  id_prefix: string;
  title: string;
  /** Where this rule's idea came from. Influences UI credit. */
  source_tool: "pg_lint" | "schemaspy" | "azimutt" | "bytebase" | "custom";
  category: Finding["category"];
  severity: Finding["severity"];
  /** Optional documentation URL. */
  citation?: string;

  run(schema: Schema): RuleHit[];
};

/**
 * A rule emits hits, not full Findings. The engine wraps each hit in
 * the unified `Finding` shape with stable ids + rule metadata applied.
 */
export type RuleHit = {
  title?: string;
  body: string;
  affected_tables: string[];
  affected_columns: string[];
  impact?: Finding["impact"];
  confidence?: number;
};
