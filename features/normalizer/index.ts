import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import { check2NF } from "./checkers/2nf";
import { check3NF } from "./checkers/3nf";
import { checkBCNF } from "./checkers/bcnf";

/** Table-name patterns where denormalization is usually intentional. */
const IMMUTABLE_RX = /(_log|_history|_snapshot|_audit|_events?|_archive)s?$/i;

function isImmutableTable(name: string): boolean {
  return IMMUTABLE_RX.test(name) || /^(audit|history|events?)$/i.test(name);
}

/**
 * Run schema-only normalization analysis. Findings on tables whose names
 * suggest they're append-only / historical (audit, snapshot, event log,
 * etc.) are downgraded — denormalization there is usually deliberate.
 */
export function normalize(schema: Schema): Finding[] {
  const raw = [...check2NF(schema), ...check3NF(schema), ...checkBCNF(schema)];

  const adjusted = raw.map((f) => {
    if (f.affected_tables.some(isImmutableTable)) {
      return {
        ...f,
        severity: "info" as const,
        confidence: (f.confidence ?? 1) * 0.5,
      };
    }
    return f;
  });

  return adjusted.sort((a, b) => (b.confidence ?? 1) - (a.confidence ?? 1));
}

export { check2NF, check3NF, checkBCNF };
