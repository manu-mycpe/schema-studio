/**
 * Deterministic before/after diff for a finding.
 *
 * Given a finding + schema, predict the structural changes a fix would
 * make. Used by the ExplainDrawer to show a concrete "Proposed changes"
 * panel alongside the AI-generated prose. The AI explains *why*; this
 * file describes *what* — same rule, every time.
 *
 * v1 strategy: branch on `normal_form` / `category` / id prefix. Each
 * branch returns a small structural diff. Branches that can't predict
 * the after-state cleanly return a single "review" change so the panel
 * still renders something honest instead of nothing.
 */

import type { Finding } from "@/shared/findings/types";
import type { Schema, Table } from "@/shared/schema/types";

export type ProposedChange =
  | { kind: "drop_column"; table: string; column: string }
  | { kind: "add_column"; table: string; column: string; type: string; reason: string }
  | { kind: "add_constraint"; table: string; column?: string; detail: string }
  | { kind: "alter_column"; table: string; column: string; detail: string }
  | { kind: "add_index"; table: string; columns: string[]; reason: string }
  | { kind: "add_fk"; from: { table: string; column: string }; to: { table: string; column: string } }
  | { kind: "create_table"; name: string; columns: string[]; reason: string }
  | { kind: "rename"; from: string; to: string; reason: string }
  | { kind: "review"; detail: string };

export type Prediction = {
  changes: ProposedChange[];
  /**
   * Optional preview tables — the "after" version of affected tables with
   * the changes applied. Used by the visual diff renderer.
   */
  afterTables?: Table[];
};

export function predictChanges(finding: Finding, schema: Schema): Prediction {
  const stripColumn = (s: string) => s.split(".").slice(-1)[0];
  const tableFromQualified = (s: string) => {
    const parts = s.split(".");
    return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  };
  const startsWithRule = (prefix: string) => finding.id.startsWith(prefix + "-");

  // ── Normalization findings ────────────────────────────────────────
  if (finding.normal_form === "3NF" || finding.normal_form === "2NF" || finding.normal_form === "BCNF") {
    const sourceTable = finding.affected_tables[0];
    const cols = finding.affected_columns.map(stripColumn);

    const changes: ProposedChange[] = cols.map((c) => ({
      kind: "drop_column" as const,
      table: sourceTable,
      column: c,
    }));

    // Synthesize a new table that would receive the extracted columns.
    const stem = inferStem(cols);
    const newTableName = pluralize(stem);
    changes.push({
      kind: "create_table",
      name: newTableName,
      columns: ["id (PRIMARY KEY)", ...cols],
      reason: `Holds the ${stem}-level attributes that previously denormalized into \`${sourceTable}\`.`,
    });

    const after = buildAfterTables(sourceTable, schema, {
      dropColumns: new Set(cols),
    });
    return { changes, afterTables: after };
  }

  // ── Linter findings ───────────────────────────────────────────────
  if (startsWithRule("LINT-NO-PK")) {
    const t = finding.affected_tables[0];
    return {
      changes: [
        {
          kind: "add_column",
          table: t,
          column: "id",
          type: "BIGINT GENERATED ALWAYS AS IDENTITY",
          reason: "Every table needs a stable primary key for joins, replication, and ORM mapping.",
        },
        { kind: "add_constraint", table: t, column: "id", detail: "PRIMARY KEY" },
      ],
    };
  }

  if (startsWithRule("LINT-FK-UNIDX")) {
    return {
      changes: finding.affected_columns.map((c) => ({
        kind: "add_index" as const,
        table: tableFromQualified(c),
        columns: [stripColumn(c)],
        reason: "Postgres does not auto-index foreign-key columns. Without an index, deletes on the parent table do a sequential scan of the child.",
      })),
    };
  }

  if (startsWithRule("LINT-FK-TYPE")) {
    const [from, to] = finding.affected_columns;
    const toCol = to
      ? schema.tables
          .find((t) => t.name === tableFromQualified(to))
          ?.columns.find((c) => c.name === stripColumn(to))
      : undefined;
    return {
      changes: [
        {
          kind: "alter_column",
          table: tableFromQualified(from),
          column: stripColumn(from),
          detail: toCol
            ? `Change type to \`${toCol.type}\` to match the referenced column.`
            : `Change type to match the referenced column.`,
        },
      ],
    };
  }

  if (startsWithRule("LINT-FK-NULL")) {
    return {
      changes: finding.affected_columns.map((c) => ({
        kind: "alter_column" as const,
        table: tableFromQualified(c),
        column: stripColumn(c),
        detail: "SET NOT NULL — foreign keys should always point somewhere.",
      })),
    };
  }

  if (startsWithRule("LINT-IMPLIED-FK")) {
    return {
      changes: finding.affected_columns.map((c) => {
        const table = tableFromQualified(c);
        const col = stripColumn(c);
        const stem = col.replace(/_id$/, "");
        const target = pluralize(stem);
        return {
          kind: "add_fk" as const,
          from: { table, column: col },
          to: { table: target, column: "id" },
        };
      }),
    };
  }

  if (startsWithRule("LINT-WIDE")) {
    return {
      changes: [
        {
          kind: "review",
          detail: `\`${finding.affected_tables[0]}\` is wide. Look for column clusters (prefixed names, optional fields, JSON blobs) that could become sibling tables.`,
        },
      ],
    };
  }

  if (startsWithRule("LINT-TS")) {
    return {
      changes: finding.affected_tables.flatMap((t) => [
        {
          kind: "add_column" as const,
          table: t,
          column: "created_at",
          type: "TIMESTAMPTZ NOT NULL DEFAULT now()",
          reason: "Lets you sort and filter by creation time without a separate audit log.",
        },
        {
          kind: "add_column" as const,
          table: t,
          column: "updated_at",
          type: "TIMESTAMPTZ NOT NULL DEFAULT now()",
          reason: "Mutated by trigger or ORM on every write.",
        },
      ]),
    };
  }

  if (startsWithRule("LINT-NAMING")) {
    const offenders = finding.affected_columns.slice(0, 8);
    return {
      changes: offenders.map((o) => ({
        kind: "rename" as const,
        from: o,
        to: snakeify(stripColumn(o)),
        reason: "Match the dominant identifier convention in the schema.",
      })),
    };
  }

  if (startsWithRule("LINT-DUP-COL")) {
    return {
      changes: [
        {
          kind: "review",
          detail: `\`${stripColumn(finding.affected_columns[0] ?? "")}\` lives in ${finding.affected_tables.length} tables. Pick one to own the value and reference it by FK from the others — or accept it as intentional denormalization for read perf.`,
        },
      ],
    };
  }

  if (startsWithRule("LINT-ORPHAN")) {
    return {
      changes: [
        {
          kind: "review",
          detail: `\`${finding.affected_tables[0]}\` has no foreign keys in or out. Either wire it into a relationship, or confirm it's intentionally standalone (lookup table, ad-hoc data dump).`,
        },
      ],
    };
  }

  return {
    changes: [
      {
        kind: "review",
        detail: "No automatic prediction available for this finding. Read the explanation above and decide based on the affected tables.",
      },
    ],
  };
}

function inferStem(columns: string[]): string {
  if (columns.length === 0) return "extracted";
  // Take the shared prefix up to the first underscore from the first column.
  const m = columns[0].match(/^([a-z][a-z0-9]*)_/i);
  if (m) return m[1].toLowerCase();
  return columns[0].toLowerCase();
}

function pluralize(s: string): string {
  if (s.endsWith("y") && s.length > 1) return `${s.slice(0, -1)}ies`;
  if (/(s|x|ch|sh)$/.test(s)) return `${s}es`;
  return `${s}s`;
}

function snakeify(s: string): string {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
}

/**
 * Build a hypothetical "after" version of the source table with the
 * dropped columns removed. Used by the visual diff renderer in
 * ExplainDrawer.
 */
function buildAfterTables(
  sourceName: string,
  schema: Schema,
  opts: { dropColumns: Set<string> },
): Table[] {
  const src = schema.tables.find((t) => t.name === sourceName);
  if (!src) return [];
  const next: Table = {
    ...src,
    columns: src.columns.filter((c) => !opts.dropColumns.has(c.name)),
  };
  return [next];
}
