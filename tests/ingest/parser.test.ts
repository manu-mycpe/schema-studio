import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDDL } from "@/features/ingest/lib/parser";

const fixture = readFileSync(
  join(__dirname, "..", "..", "scripts", "fixtures", "ecommerce.sql"),
  "utf8",
);

describe("parseDDL (ecommerce fixture)", () => {
  const schema = parseDDL({ sql: fixture, source: "ddl-paste" });

  it("finds every CREATE TABLE", () => {
    const names = schema.tables.map((t) => t.name).sort();
    expect(names).toEqual([
      "audit_log",
      "feature_flags",
      "order_items",
      "orders",
      "products",
      "users",
    ]);
  });

  it("marks primary keys", () => {
    const users = schema.tables.find((t) => t.name === "users")!;
    const id = users.columns.find((c) => c.name === "id")!;
    expect(id.is_pk).toBe(true);
  });

  it("extracts inline REFERENCES → FKs", () => {
    const fks = schema.foreignKeys.map(
      (fk) => `${fk.from.table}.${fk.from.column}→${fk.to.table}.${fk.to.column}`,
    );
    expect(fks).toContain("orders.user_id→users.id");
    expect(fks).toContain("order_items.order_id→orders.id");
    expect(fks).toContain("order_items.product_id→products.id");
  });

  it("captures ON DELETE actions", () => {
    const ordersUserFk = schema.foreignKeys.find(
      (fk) => fk.from.table === "orders" && fk.from.column === "user_id",
    )!;
    expect(ordersUserFk.on_delete).toBe("RESTRICT");

    const orderItemsOrderFk = schema.foreignKeys.find(
      (fk) => fk.from.table === "order_items" && fk.from.column === "order_id",
    )!;
    expect(orderItemsOrderFk.on_delete).toBe("CASCADE");
  });

  it("captures CREATE UNIQUE INDEX", () => {
    const ix = schema.indexes.find((i) => i.name === "users_email_idx")!;
    expect(ix.unique).toBe(true);
    expect(ix.columns).toEqual(["email"]);
  });

  it("leaves orphan tables (audit_log) without FKs", () => {
    const orphanFks = schema.foreignKeys.filter(
      (fk) => fk.from.table === "audit_log" || fk.to.table === "audit_log",
    );
    expect(orphanFks).toHaveLength(0);
  });

  it("captures tables missing a primary key (feature_flags)", () => {
    const ff = schema.tables.find((t) => t.name === "feature_flags")!;
    expect(ff.columns.every((c) => !c.is_pk)).toBe(true);
  });
});

describe("parseDDL — robustness", () => {
  it("does not crash on dollar-quoted function bodies", () => {
    const sql = `
      CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
      BEGIN
        NEW.updated_at = now();
        -- Note: this body contains a ; and a CREATE TABLE keyword
        -- CREATE TABLE x();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      CREATE TABLE widgets ( id uuid PRIMARY KEY, name text );
    `;
    const schema = parseDDL({ sql, source: "pg-dump" });
    expect(schema.tables.map((t) => t.name)).toEqual(["widgets"]);
  });

  it("skips COPY ... FROM stdin data blocks", () => {
    const sql = `
      CREATE TABLE seed_only ( id int PRIMARY KEY, name text );
      COPY public.seed_only (id, name) FROM stdin;
      1\tone
      2\ttwo
      \\.
      CREATE TABLE other_table ( id int PRIMARY KEY );
    `;
    const schema = parseDDL({ sql, source: "pg-dump" });
    expect(schema.tables.map((t) => t.name).sort()).toEqual([
      "other_table",
      "seed_only",
    ]);
  });

  it("ignores pg_dump boilerplate without producing spurious tables", () => {
    const sql = `
      SET statement_timeout = 0;
      SET search_path = public, pg_catalog;
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      ALTER TABLE public.widgets OWNER TO postgres;
      CREATE TABLE widgets ( id uuid PRIMARY KEY );
    `;
    const schema = parseDDL({ sql, source: "pg-dump" });
    expect(schema.tables.map((t) => t.name)).toEqual(["widgets"]);
    expect(schema.foreignKeys).toHaveLength(0);
  });

  it("captures ALTER TABLE ... ADD CONSTRAINT FOREIGN KEY", () => {
    const sql = `
      CREATE TABLE users ( id uuid PRIMARY KEY );
      CREATE TABLE orders ( id uuid PRIMARY KEY, user_id uuid NOT NULL );
      ALTER TABLE ONLY orders
        ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE RESTRICT;
    `;
    const schema = parseDDL({ sql, source: "pg-dump" });
    const fk = schema.foreignKeys.find((f) => f.name === "orders_user_id_fkey");
    expect(fk).toBeDefined();
    expect(fk?.to.table).toBe("users");
    expect(fk?.on_delete).toBe("RESTRICT");
  });
});
