import type { Schema, Table, Column, FK } from "@/shared/schema/types";

/**
 * Render the in-memory Schema as CREATE TABLE statements. Used by the
 * canvas "Copy as SQL" action. This is a context dump for the user / LLM,
 * not a faithful migration — table ordering is not guaranteed and
 * indexes are emitted last.
 */
export function serializeSchemaToSql(schema: Schema): string {
  const out: string[] = [];
  out.push(`-- Schema Studio export · ${schema.meta.captured_at}`);
  out.push(`-- ${schema.tables.length} tables, ${schema.foreignKeys.length} foreign keys`);
  out.push("");

  for (const t of schema.tables) {
    out.push(renderCreateTable(t));
    out.push("");
  }

  for (const fk of schema.foreignKeys) {
    out.push(renderFk(fk));
  }

  if (schema.foreignKeys.length > 0) out.push("");

  for (const ix of schema.indexes) {
    if (ix.primary) continue;
    out.push(
      `CREATE ${ix.unique ? "UNIQUE " : ""}INDEX ${ix.name} ON ${ix.table} (${ix.columns.join(", ")});`,
    );
  }

  return out.join("\n").trimEnd() + "\n";
}

function renderCreateTable(t: Table): string {
  const qualified = t.schema === "public" ? t.name : `${t.schema}.${t.name}`;
  const lines = t.columns.map((c) => "  " + renderColumn(c));
  const pkCols = t.columns.filter((c) => c.is_pk).map((c) => c.name);
  if (pkCols.length > 1) {
    lines.push(`  PRIMARY KEY (${pkCols.join(", ")})`);
  }
  return `CREATE TABLE ${qualified} (\n${lines.join(",\n")}\n);`;
}

function renderColumn(c: Column): string {
  const parts = [c.name, c.type];
  if (!c.nullable) parts.push("NOT NULL");
  if (c.is_identity) parts.push("GENERATED ALWAYS AS IDENTITY");
  if (c.default && !c.is_identity) parts.push(`DEFAULT ${c.default}`);
  if (c.is_pk) {
    // Inline single-col PK only — composite PKs are handled at table level.
    parts.push("PRIMARY KEY");
  } else if (c.is_unique) {
    parts.push("UNIQUE");
  }
  return parts.join(" ");
}

function renderFk(fk: FK): string {
  const fromTable =
    fk.from.schema && fk.from.schema !== "public"
      ? `${fk.from.schema}.${fk.from.table}`
      : fk.from.table;
  const toTable =
    fk.to.schema && fk.to.schema !== "public"
      ? `${fk.to.schema}.${fk.to.table}`
      : fk.to.table;
  const name = fk.name ? `CONSTRAINT ${fk.name} ` : "";
  const onDelete = fk.on_delete ? ` ON DELETE ${fk.on_delete}` : "";
  const onUpdate = fk.on_update ? ` ON UPDATE ${fk.on_update}` : "";
  return `ALTER TABLE ${fromTable} ADD ${name}FOREIGN KEY (${fk.from.column}) REFERENCES ${toTable} (${fk.to.column})${onDelete}${onUpdate};`;
}
