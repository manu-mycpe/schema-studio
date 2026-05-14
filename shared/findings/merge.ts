import type { Finding } from "./types";

/**
 * Merge findings from linter + normalizer + AI. Findings that refer to the
 * same root issue (same tables + same columns) collapse into one with the
 * highest severity and a `cited_by` list of source tools.
 */
export function mergeFindings(...sets: Finding[][]): Finding[] {
  const flat = sets.flat();
  if (flat.length === 0) return [];

  type Bucket = { rep: Finding; cited: Set<string> };
  const buckets = new Map<string, Bucket>();

  const SEV_RANK: Record<Finding["severity"], number> = {
    info: 0,
    warning: 1,
    critical: 2,
  };

  for (const f of flat) {
    const key = bucketKey(f);
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        rep: f,
        cited: new Set([f.source_tool ?? f.source]),
      });
      continue;
    }
    existing.cited.add(f.source_tool ?? f.source);
    if (SEV_RANK[f.severity] > SEV_RANK[existing.rep.severity]) {
      // Promote — keep the higher-severity wording as the canonical rep.
      existing.rep = f;
    } else if (
      SEV_RANK[f.severity] === SEV_RANK[existing.rep.severity] &&
      (f.confidence ?? 0) > (existing.rep.confidence ?? 0)
    ) {
      existing.rep = f;
    }
  }

  return [...buckets.values()]
    .map(({ rep, cited }) => ({ ...rep, cited_by: [...cited].sort() }))
    .sort((a, b) => {
      const sd = SEV_RANK[b.severity] - SEV_RANK[a.severity];
      if (sd !== 0) return sd;
      const cd = (b.confidence ?? 0) - (a.confidence ?? 0);
      if (cd !== 0) return cd;
      // Final stable tiebreak by id so merged output is deterministic.
      return a.id.localeCompare(b.id);
    });
}

/**
 * Two findings collapse iff they share `(normal_form ?? category)` AND
 * sorted `affected_tables` AND sorted `affected_columns` exactly.
 * Partial column overlap is NOT detected — v1 limitation.
 */
function bucketKey(f: Finding): string {
  const cols = [...f.affected_columns].sort().join("|");
  const tbls = [...f.affected_tables].sort().join("|");
  // Normal-form prefix keeps NORM-3NF separate from LINT-NO-PK on the same table.
  const nf = f.normal_form ?? f.category;
  return `${nf}::${tbls}::${cols}`;
}
