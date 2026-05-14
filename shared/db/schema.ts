/**
 * Drizzle schema for Schema Studio's own Postgres (Neon).
 * NOT the user's analyzed database — that one we never touch beyond DDL.
 */

import {
  pgTable,
  text,
  timestamp,
  jsonb,
  integer,
  primaryKey,
  uuid,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import type { Schema as InternalSchema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";

/* ── enums ───────────────────────────────────────────────── */

export const ingestSourceEnum = pgEnum("ingest_source", [
  "ddl-paste",
  "pg-dump",
  "json-query",
]);

export const migrationStatusEnum = pgEnum("migration_status", [
  "pending",
  "exported",
  "applied",
  "failed",
  "needs-review",
]);

export const frameworkEnum = pgEnum("migration_framework", [
  "raw-sql",
  "alembic",
  "flyway",
  "prisma",
  "drizzle",
]);

/* ── tables ──────────────────────────────────────────────── */

export const users = pgTable("users", {
  id: text("id").primaryKey(), // Clerk user id
  email: text("email").notNull(),
  name: text("name"),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(), // Clerk org id
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    ownerId: text("owner_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("projects_owner_idx").on(t.ownerId)],
);

/** Immutable, content-addressed schema captures. (project_id, hash) is the PK. */
export const snapshots = pgTable(
  "snapshots",
  {
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    hash: text("hash").notNull(), // sha-256
    pgVersion: text("pg_version").notNull(),
    source: ingestSourceEnum("source").notNull(),
    schema: jsonb("schema").$type<InternalSchema>().notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.hash] })],
);

/** User-saved positions of canvas nodes, per snapshot. */
export const nodeLayouts = pgTable(
  "node_layouts",
  {
    projectId: uuid("project_id").notNull(),
    snapshotHash: text("snapshot_hash").notNull(),
    /** map of fully-qualified table name → {x, y} */
    positions: jsonb("positions")
      .$type<Record<string, { x: number; y: number }>>()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.snapshotHash] })],
);

/** Merged output from linter + normalizer + AI. */
export const findings = pgTable(
  "findings",
  {
    id: text("id").primaryKey(), // 'NORM-3NF-01' etc.
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    snapshotHash: text("snapshot_hash").notNull(),
    body: jsonb("body").$type<Finding>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("findings_project_idx").on(t.projectId, t.snapshotHash)],
);

/** One row per accepted finding (or grouped). Sequenced, classified, SQL up/down. */
export const migrations = pgTable("migrations", {
  id: text("id").primaryKey(), // 'M-NORM-3NF-01'
  projectId: uuid("project_id")
    .references(() => projects.id, { onDelete: "cascade" })
    .notNull(),
  sourceFindingId: text("source_finding_id").notNull(),
  title: text("title").notNull(),
  sequence: integer("sequence").notNull(),
  status: migrationStatusEnum("status").default("pending").notNull(),
  /** ('destructive'|'additive'|'locking'|'concurrent'|'irreversible')[] */
  classification: jsonb("classification").$type<string[]>().notNull(),
  estTimeMs: integer("est_time_ms"),
  estLockMs: integer("est_lock_ms"),
  affectedRows: integer("affected_rows"),
  reclaimedBytes: integer("reclaimed_bytes"),
  dependsOn: jsonb("depends_on").$type<string[]>().default([]).notNull(),
  sqlUp: text("sql_up").notNull(),
  sqlDown: text("sql_down"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Per-framework generated export bundles cached by (migration_id, framework, hash). */
export const migrationFiles = pgTable(
  "migration_files",
  {
    migrationId: text("migration_id")
      .references(() => migrations.id, { onDelete: "cascade" })
      .notNull(),
    framework: frameworkEnum("framework").notNull(),
    bundleHash: text("bundle_hash").notNull(),
    files: jsonb("files")
      .$type<{ path: string; content: string }[]>()
      .notNull(),
    commitMessage: text("commit_message"),
    prBodyMd: text("pr_body_md"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.migrationId, t.framework] })],
);

/** Discuss-drawer chat history, scoped by finding. */
export const conversations = pgTable("conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .references(() => projects.id, { onDelete: "cascade" })
    .notNull(),
  findingId: text("finding_id"),
  userId: text("user_id").references(() => users.id),
  /** array of { role: 'user'|'assistant', content: string, ts: number } */
  messages: jsonb("messages")
    .$type<{ role: "user" | "assistant"; content: string; ts: number }[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Manual "I applied this" log. We never run anything ourselves. */
export const appliedLog = pgTable("applied_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  migrationId: text("migration_id")
    .references(() => migrations.id, { onDelete: "cascade" })
    .notNull(),
  userId: text("user_id").references(() => users.id),
  framework: frameworkEnum("framework").notNull(),
  note: text("note"),
  reportedAt: timestamp("reported_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
