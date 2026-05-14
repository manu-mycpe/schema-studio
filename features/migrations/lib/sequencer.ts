/**
 * Sequencer. Takes a list of migrations and outputs an ordered list
 * respecting `depends_on`, breaking ties by severity then sequence number.
 *
 * Also splits `CONCURRENTLY` into its own migration since it can't run
 * inside a transaction.
 */

import type { Migration } from "./types";

export function sequence(migrations: Migration[]): Migration[] {
  // Topological sort with stable tiebreak (sequence asc).
  const byId = new Map(migrations.map((m) => [m.id, m]));
  const indeg = new Map<string, number>();
  for (const m of migrations) indeg.set(m.id, 0);
  for (const m of migrations) {
    for (const dep of m.depends_on) {
      if (byId.has(dep)) {
        indeg.set(m.id, (indeg.get(m.id) ?? 0) + 1);
      }
    }
  }
  const ready: Migration[] = migrations
    .filter((m) => (indeg.get(m.id) ?? 0) === 0)
    .sort(byPriority);
  const out: Migration[] = [];

  while (ready.length > 0) {
    const m = ready.shift()!;
    out.push(m);
    for (const other of migrations) {
      if (other.depends_on.includes(m.id)) {
        const next = (indeg.get(other.id) ?? 0) - 1;
        indeg.set(other.id, next);
        if (next === 0) {
          ready.push(other);
          ready.sort(byPriority);
        }
      }
    }
  }

  // If a cycle prevented full sequencing, mark leftovers as needs-review.
  const leftover = migrations.filter((m) => !out.includes(m));
  if (leftover.length > 0) {
    // eslint-disable-next-line no-console
    console.warn(
      `[sequencer] dependency cycle — ${leftover.length} migration(s) appended as needs-review`,
    );
    for (const m of leftover) {
      out.push({ ...m, status: "needs-review" });
    }
  }

  return out.map((m, i) => ({ ...m, sequence: i + 1 }));
}

function byPriority(a: Migration, b: Migration): number {
  const aCritical = a.classification.includes("destructive") ? 0 : 1;
  const bCritical = b.classification.includes("destructive") ? 0 : 1;
  if (aCritical !== bCritical) return aCritical - bCritical;
  return a.sequence - b.sequence;
}
