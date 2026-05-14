/**
 * Built-in demo schema (the e-commerce fixture, hand-translated to the
 * internal `Schema` shape). Used when the user opens the "demo" project
 * before they've ingested anything.
 */

import type { Schema } from "@/shared/schema/types";

export const DEMO_SCHEMA: Schema = {
  meta: {
    pg_version: "16.1",
    captured_at: "2026-05-14T00:00:00.000Z",
    hash: "demo",
    source: "ddl-paste",
  },
  tables: [
    {
      schema: "public",
      name: "users",
      approx_rows: 1024,
      columns: [
        { name: "id", type: "uuid", nullable: false, is_pk: true },
        { name: "email", type: "varchar(255)", nullable: false, is_pk: false, is_unique: true },
        { name: "name", type: "text", nullable: true, is_pk: false },
        { name: "phone", type: "text", nullable: true, is_pk: false },
        {
          name: "created_at",
          type: "timestamptz",
          nullable: false,
          is_pk: false,
          default: "now()",
        },
      ],
    },
    {
      schema: "public",
      name: "products",
      approx_rows: 482,
      columns: [
        { name: "id", type: "uuid", nullable: false, is_pk: true },
        { name: "sku", type: "varchar(64)", nullable: false, is_pk: false, is_unique: true },
        { name: "name", type: "text", nullable: false, is_pk: false },
        { name: "description", type: "text", nullable: true, is_pk: false },
        { name: "price_cents", type: "integer", nullable: false, is_pk: false },
        { name: "category", type: "text", nullable: true, is_pk: false },
        {
          name: "created_at",
          type: "timestamptz",
          nullable: false,
          is_pk: false,
          default: "now()",
        },
      ],
    },
    {
      schema: "public",
      name: "orders",
      approx_rows: 50_000,
      columns: [
        { name: "id", type: "uuid", nullable: false, is_pk: true },
        { name: "user_id", type: "uuid", nullable: false, is_pk: false },
        // The denormalized columns — flagged by the Phase 4 normalizer.
        { name: "customer_email", type: "varchar(255)", nullable: false, is_pk: false },
        { name: "customer_name", type: "text", nullable: true, is_pk: false },
        { name: "customer_phone", type: "text", nullable: true, is_pk: false },
        { name: "customer_address", type: "text", nullable: true, is_pk: false },
        { name: "total_cents", type: "integer", nullable: false, is_pk: false },
        { name: "status", type: "text", nullable: false, is_pk: false, default: "'pending'" },
        {
          name: "created_at",
          type: "timestamptz",
          nullable: false,
          is_pk: false,
          default: "now()",
        },
      ],
    },
    {
      schema: "public",
      name: "order_items",
      approx_rows: 138_000,
      columns: [
        { name: "id", type: "uuid", nullable: false, is_pk: true },
        { name: "order_id", type: "uuid", nullable: false, is_pk: false },
        { name: "product_id", type: "uuid", nullable: false, is_pk: false },
        // Denormalized
        { name: "product_name", type: "text", nullable: false, is_pk: false },
        { name: "product_sku", type: "varchar(64)", nullable: false, is_pk: false },
        { name: "unit_price_cents", type: "integer", nullable: false, is_pk: false },
        { name: "quantity", type: "integer", nullable: false, is_pk: false },
      ],
    },
    {
      schema: "public",
      name: "audit_log",
      approx_rows: 12_400,
      columns: [
        { name: "id", type: "bigint", nullable: false, is_pk: true, is_identity: true },
        { name: "message", type: "text", nullable: false, is_pk: false },
        {
          name: "occurred_at",
          type: "timestamptz",
          nullable: false,
          is_pk: false,
          default: "now()",
        },
      ],
    },
    {
      schema: "public",
      name: "feature_flags",
      approx_rows: 28,
      columns: [
        { name: "name", type: "text", nullable: false, is_pk: false },
        { name: "enabled", type: "boolean", nullable: false, is_pk: false, default: "false" },
        {
          name: "updated_at",
          type: "timestamptz",
          nullable: false,
          is_pk: false,
          default: "now()",
        },
      ],
    },
  ],
  foreignKeys: [
    {
      name: "orders_user_id_fkey",
      from: { schema: "public", table: "orders", column: "user_id" },
      to: { schema: "public", table: "users", column: "id" },
      on_delete: "RESTRICT",
      on_update: "NO ACTION",
    },
    {
      name: "order_items_order_id_fkey",
      from: { schema: "public", table: "order_items", column: "order_id" },
      to: { schema: "public", table: "orders", column: "id" },
      on_delete: "CASCADE",
      on_update: "NO ACTION",
    },
    {
      name: "order_items_product_id_fkey",
      from: { schema: "public", table: "order_items", column: "product_id" },
      to: { schema: "public", table: "products", column: "id" },
      on_delete: "RESTRICT",
      on_update: "NO ACTION",
    },
  ],
  indexes: [
    {
      name: "users_email_idx",
      table: "users",
      columns: ["email"],
      unique: true,
      primary: false,
      method: "btree",
    },
    {
      name: "products_sku_idx",
      table: "products",
      columns: ["sku"],
      unique: true,
      primary: false,
      method: "btree",
    },
  ],
  constraints: [],
};
