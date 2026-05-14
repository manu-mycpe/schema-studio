/**
 * Path A / Path B — DDL parsing.
 *
 * v1 strategy: a focused regex tokenizer that handles the common subset
 * (CREATE TABLE, FK constraints, CREATE INDEX, ALTER TABLE … ADD …).
 *
 * v1 KNOWN LIMITATIONS — Path C (JSON introspection) is the correctness path:
 *   • Drops table-level UNIQUE / CHECK / EXCLUDE constraints
 *   • Drops `CONSTRAINT … PRIMARY KEY (multi-col)` and named multi-col PKs
 *   • Drops `COMMENT ON …` statements
 *   • Doesn't track `SET search_path` (assumes `public` when unqualified)
 *   • Doesn't expand `serial` / `bigserial` to int + sequence
 *   • Inline `REFERENCES other` (no column) assumes target column `id`
 *
 * v1 SAFE-SKIPS (correctly ignored, never poison the parse):
 *   • Dollar-quoted function bodies (`$$ … $$`, `$tag$ … $tag$`)
 *   • `COPY … FROM stdin; … \.` data blocks (table-level only — schema-only dumps shouldn't have these)
 *   • `SET …`, `ALTER … OWNER TO`, `CREATE EXTENSION/SCHEMA/SEQUENCE`
 *
 * Phase 1.5 swap target: `pg-query-emscripten` (libpg_query WASM build).
 */

import type {
  Schema,
  Table,
  Column,
  FK,
  Index,
  ReferentialAction,
} from "@/shared/schema/types";

type ParseInput = { sql: string; source: "ddl-paste" | "pg-dump" };

export function parseDDL({ sql, source }: ParseInput): Schema {
  const stripped = stripCommentsAndStrings(sql);
  const statements = splitStatements(stripped);

  const tables = new Map<string, Table>();
  const foreignKeys: FK[] = [];
  const indexes: Index[] = [];

  for (const stmt of statements) {
    if (/^\s*CREATE\s+TABLE/i.test(stmt)) {
      const t = parseCreateTable(stmt);
      if (t) {
        tables.set(`${t.table.schema}.${t.table.name}`, t.table);
        foreignKeys.push(...t.fks);
      }
    } else if (/^\s*CREATE\s+(UNIQUE\s+)?INDEX/i.test(stmt)) {
      const ix = parseCreateIndex(stmt);
      if (ix) indexes.push(ix);
    } else if (/^\s*ALTER\s+TABLE/i.test(stmt)) {
      // Add FK / index added via ALTER
      const altered = parseAlterTable(stmt);
      foreignKeys.push(...altered.fks);
    }
  }

  // Post-pass: lift single-column UNIQUE indexes onto Column.is_unique so the
  // canvas can render a fingerprint glyph without re-walking indexes per row.
  for (const ix of indexes) {
    if (!ix.unique || ix.primary || ix.columns.length !== 1) continue;
    for (const t of tables.values()) {
      if (t.name !== ix.table) continue;
      const c = t.columns.find((c) => c.name === ix.columns[0]);
      if (c) c.is_unique = true;
    }
  }

  return {
    tables: [...tables.values()],
    foreignKeys,
    indexes,
    constraints: [],
    meta: {
      pg_version: "unknown",
      captured_at: new Date().toISOString(),
      hash: "",
      source,
    },
  };
}

/* ────────────────────────────────────────────────────────────────
 * Tokenization helpers
 * ────────────────────────────────────────────────────────────── */

function stripCommentsAndStrings(sql: string): string {
  // Strip block comments first.
  let out = sql.replace(/\/\*[\s\S]*?\*\//g, " ");
  // Strip dollar-quoted bodies — `$tag$ … $tag$` and `$$ … $$`.
  // Use a stateful scanner because tags can nest with different identifiers.
  out = stripDollarQuotes(out);
  // Strip line comments.
  out = out.replace(/--.*$/gm, "");
  out = stripCopyBlocks(out);
  // Collapse single-quoted strings.
  out = out.replace(/'(?:[^']|'')*'/g, "''");
  return out;
}

function stripCopyBlocks(sql: string): string {
  const lines = sql.split("\n");
  const out: string[] = [];
  let inCopy = false;
  for (const line of lines) {
    if (!inCopy && /^\s*COPY\b[\s\S]*?FROM\s+stdin\s*;\s*$/i.test(line)) {
      inCopy = true;
      continue;
    }
    if (inCopy) {
      if (/^\s*\\\.\s*$/.test(line)) inCopy = false;
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

function stripDollarQuotes(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    // Detect $tag$ opener
    const openMatch = sql.slice(i).match(/^\$([A-Za-z0-9_]*)\$/);
    if (openMatch) {
      const tag = openMatch[1];
      const close = sql.indexOf(`$${tag}$`, i + openMatch[0].length);
      if (close === -1) {
        // unmatched — drop the rest defensively
        return out + " ";
      }
      out += " "; // replace body with whitespace
      i = close + tag.length + 2;
      continue;
    }
    out += sql[i];
    i++;
  }
  return out;
}

function splitStatements(sql: string): string[] {
  return sql
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

function stripQuotes(s: string): string {
  return s.replace(/^[`"](.+)[`"]$/, "$1");
}

function parseQualifiedName(raw: string): { schema: string; name: string } {
  const parts = raw.split(".").map((p) => stripQuotes(p.trim()));
  if (parts.length === 1) return { schema: "public", name: parts[0] };
  return { schema: parts[0], name: parts[1] };
}

/* ────────────────────────────────────────────────────────────────
 * CREATE TABLE
 * ────────────────────────────────────────────────────────────── */

function parseCreateTable(
  stmt: string,
): { table: Table; fks: FK[] } | null {
  const m = stmt.match(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(([\s\S]*)\)/i,
  );
  if (!m) return null;
  const { schema, name } = parseQualifiedName(m[1]);
  const inner = m[2];

  const columns: Column[] = [];
  const fks: FK[] = [];
  const inlinePks = new Set<string>();

  // Split top-level commas (respect parentheses depth)
  const segments = splitTopLevel(inner);

  for (const seg of segments) {
    const trimmed = seg.trim();
    const upper = trimmed.toUpperCase();

    if (upper.startsWith("PRIMARY KEY")) {
      const cols = extractParenList(trimmed);
      cols.forEach((c) => inlinePks.add(stripQuotes(c)));
      continue;
    }
    if (upper.startsWith("FOREIGN KEY")) {
      const fk = parseInlineForeignKey(trimmed, schema, name);
      if (fk) fks.push(fk);
      continue;
    }
    if (upper.startsWith("CONSTRAINT")) {
      const fk = parseNamedConstraint(trimmed, schema, name);
      if (fk) fks.push(fk);
      continue;
    }
    if (upper.startsWith("UNIQUE") || upper.startsWith("CHECK")) {
      continue; // recorded later via index/constraint pass
    }

    // Otherwise: column definition. `name TYPE [modifiers...]`
    const col = parseColumn(trimmed);
    if (col) columns.push(col);

    // Inline REFERENCES — captures `col TYPE REFERENCES other(col)`
    const ref = trimmed.match(
      /REFERENCES\s+([^\s(]+)\s*(?:\(\s*([^)]+)\s*\))?/i,
    );
    if (ref && col) {
      const target = parseQualifiedName(ref[1]);
      const targetCol = ref[2] ? stripQuotes(ref[2].trim()) : "id";
      fks.push({
        from: { schema, table: name, column: col.name },
        to: { schema: target.schema, table: target.name, column: targetCol },
        on_delete: extractRefAction(trimmed, "DELETE"),
        on_update: extractRefAction(trimmed, "UPDATE"),
      });
    }
  }

  // Apply inline PK markers
  for (const c of columns) {
    if (inlinePks.has(c.name)) c.is_pk = true;
  }

  return {
    table: { schema, name, columns },
    fks,
  };
}

function parseColumn(seg: string): Column | null {
  const m = seg.match(/^([`"]?[\w]+[`"]?)\s+([\w()\s,\[\]]+?)(?=\s+(?:NOT\s+NULL|NULL\b|DEFAULT|PRIMARY|UNIQUE|REFERENCES|CHECK|COLLATE|GENERATED)|$)/i);
  if (!m) return null;
  const colName = stripQuotes(m[1]);
  const colType = m[2].trim().replace(/\s+/g, " ");

  const nullable = !/\bNOT\s+NULL\b/i.test(seg);
  const isPk = /\bPRIMARY\s+KEY\b/i.test(seg);
  const isIdentity = /\bGENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY\b/i.test(seg);
  const isComputed = /\bGENERATED\s+ALWAYS\s+AS\s*\(/i.test(seg);
  // Inline column-level UNIQUE (e.g. `email varchar(255) NOT NULL UNIQUE`).
  // Avoid matching UNIQUE inside parenthesised type modifiers — none in practice.
  const isUnique = /\bUNIQUE\b/i.test(seg) && !/\bPRIMARY\s+KEY\b/i.test(seg);

  const defaultMatch = seg.match(/\bDEFAULT\s+([^\s,]+(?:\([^)]*\))?)/i);

  return {
    name: colName,
    type: colType,
    nullable,
    default: defaultMatch?.[1],
    is_pk: isPk,
    is_unique: isUnique || undefined,
    is_identity: isIdentity || undefined,
    is_generated: isComputed || undefined,
  };
}

function parseInlineForeignKey(
  seg: string,
  schema: string,
  table: string,
): FK | null {
  const m = seg.match(
    /FOREIGN\s+KEY\s*\(\s*([^)]+?)\s*\)\s+REFERENCES\s+([^\s(]+)\s*(?:\(\s*([^)]+?)\s*\))?/i,
  );
  if (!m) return null;
  const fromCol = stripQuotes(m[1].trim());
  const target = parseQualifiedName(m[2]);
  const toCol = m[3] ? stripQuotes(m[3].trim()) : "id";
  return {
    from: { schema, table, column: fromCol },
    to: { schema: target.schema, table: target.name, column: toCol },
    on_delete: extractRefAction(seg, "DELETE"),
    on_update: extractRefAction(seg, "UPDATE"),
  };
}

function parseNamedConstraint(
  seg: string,
  schema: string,
  table: string,
): FK | null {
  if (!/\bFOREIGN\s+KEY\b/i.test(seg)) return null;
  const name = seg.match(/CONSTRAINT\s+([`"]?[\w]+[`"]?)/i)?.[1];
  const fk = parseInlineForeignKey(seg, schema, table);
  if (fk && name) fk.name = stripQuotes(name);
  return fk;
}

function parseAlterTable(stmt: string): { fks: FK[] } {
  const fks: FK[] = [];
  const tableMatch = stmt.match(/ALTER\s+TABLE\s+(?:ONLY\s+)?([^\s]+)/i);
  if (!tableMatch) return { fks };
  const { schema, name } = parseQualifiedName(tableMatch[1]);
  const fk = parseNamedConstraint(stmt, schema, name)
    ?? parseInlineForeignKey(stmt, schema, name);
  if (fk) fks.push(fk);
  return { fks };
}

function parseCreateIndex(stmt: string): Index | null {
  const m = stmt.match(
    /CREATE\s+(UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([^\s]+)\s+ON\s+([^\s(]+)(?:\s+USING\s+(\w+))?\s*\(([^)]+)\)/i,
  );
  if (!m) return null;
  const unique = !!m[1];
  const name = stripQuotes(m[2]);
  const target = parseQualifiedName(m[3]);
  const method = (m[4]?.toLowerCase() ?? "btree") as Index["method"];
  const cols = m[5]
    .split(",")
    .map((c) => stripQuotes(c.trim().split(/\s+/)[0]));
  return {
    name,
    table: target.name,
    columns: cols,
    unique,
    primary: false,
    method,
  };
}

/* ────────────────────────────────────────────────────────────────
 * Token helpers
 * ────────────────────────────────────────────────────────────── */

function splitTopLevel(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(buf);
      buf = "";
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) out.push(buf);
  return out;
}

function extractParenList(s: string): string[] {
  const m = s.match(/\(([^)]+)\)/);
  if (!m) return [];
  return m[1].split(",").map((c) => c.trim());
}

function extractRefAction(
  seg: string,
  kind: "DELETE" | "UPDATE",
): ReferentialAction | undefined {
  const m = seg.match(new RegExp(`ON\\s+${kind}\\s+(CASCADE|RESTRICT|SET\\s+NULL|SET\\s+DEFAULT|NO\\s+ACTION)`, "i"));
  if (!m) return undefined;
  return m[1].toUpperCase().replace(/\s+/g, " ") as ReferentialAction;
}
