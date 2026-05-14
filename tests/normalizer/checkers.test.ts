import { describe, it, expect } from "vitest";
import { normalize, check2NF, check3NF, checkBCNF } from "@/features/normalizer";
import { DEMO_SCHEMA } from "@/features/canvas/lib/demo-schema";
import type { Schema } from "@/shared/schema/types";

function schema(partial: Partial<Schema>): Schema {
  return {
    tables: [],
    foreignKeys: [],
    indexes: [],
    constraints: [],
    meta: {
      pg_version: "16.1",
      captured_at: "2026-05-14T00:00:00Z",
      hash: "test",
      source: "ddl-paste",
    },
    ...partial,
  };
}

describe("normalize against e-commerce demo", () => {
  const findings = normalize(DEMO_SCHEMA);

  it("flags 3NF violation on orders.customer_* (FK-named cluster)", () => {
    const hit = findings.find(
      (f) =>
        f.normal_form === "3NF" &&
        f.affected_tables.includes("orders") &&
        f.affected_columns.some((c) => c.includes("customer_email")),
    );
    expect(hit).toBeDefined();
    expect(hit?.severity).toBe("critical");
  });

  it("flags 3NF candidate on order_items.product_* (prefix cluster)", () => {
    const hit = findings.find(
      (f) =>
        f.affected_tables.includes("order_items") &&
        f.affected_columns.some((c) => c.includes("product_name")),
    );
    expect(hit).toBeDefined();
  });

  it("emits stable, prefixed ids", () => {
    for (const f of findings) {
      expect(f.id).toMatch(/^NORM-(2NF|3NF|BCNF)-\d{2}$/);
      expect(f.source).toBe("normalizer");
    }
  });

  it("sorts by confidence descending", () => {
    for (let i = 1; i < findings.length; i++) {
      expect(findings[i].confidence!).toBeLessThanOrEqual(findings[i - 1].confidence!);
    }
  });
});

describe("check2NF — composite PK partial dependency", () => {
  it("flags non-PK columns prefixed with one PK side", () => {
    const s = schema({
      tables: [
        {
          schema: "public",
          name: "tenant_users",
          columns: [
            { name: "tenant_id", type: "uuid", nullable: false, is_pk: true },
            { name: "user_id", type: "uuid", nullable: false, is_pk: true },
            { name: "tenant_name", type: "text", nullable: false, is_pk: false },
            { name: "user_email", type: "text", nullable: false, is_pk: false },
          ],
        },
      ],
    });
    const hits = check2NF(s);
    // Both tenant_name (depends only on tenant_id) and user_email (depends only on user_id)
    expect(hits.length).toBeGreaterThanOrEqual(1);
    const allDeps = hits.flatMap((h) => h.affected_columns);
    expect(allDeps).toContain("tenant_users.tenant_name");
  });

  it("does not flag a single-column PK", () => {
    const s = schema({
      tables: [
        {
          schema: "public",
          name: "single_pk",
          columns: [
            { name: "id", type: "uuid", nullable: false, is_pk: true },
            { name: "name", type: "text", nullable: false, is_pk: false },
          ],
        },
      ],
    });
    expect(check2NF(s)).toHaveLength(0);
  });
});

describe("check3NF — FK-named cluster", () => {
  it("does not fire when the cluster lives in the FK target table", () => {
    const s = schema({
      tables: [
        {
          schema: "public",
          name: "users",
          columns: [
            { name: "id", type: "uuid", nullable: false, is_pk: true },
            { name: "email", type: "text", nullable: false, is_pk: false },
            { name: "name", type: "text", nullable: true, is_pk: false },
          ],
        },
      ],
    });
    expect(check3NF(s)).toHaveLength(0);
  });
});

describe("normalize — false-positive mitigations", () => {
  it("skips generated columns when clustering", () => {
    const findings = normalize(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "events",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
              { name: "user_email", type: "text", nullable: true, is_pk: false, is_generated: true },
              { name: "user_country", type: "text", nullable: true, is_pk: false, is_generated: true },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "events", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
    );
    // Generated columns should not appear in any cluster.
    const eventsHits = findings.filter((f) => f.affected_tables.includes("events"));
    expect(eventsHits).toHaveLength(0);
  });

  it("downgrades audit/log/snapshot/history tables", () => {
    const findings = normalize(
      schema({
        tables: [
          { schema: "public", name: "products", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "order_snapshots",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "product_id", type: "uuid", nullable: false, is_pk: false },
              { name: "product_name", type: "text", nullable: false, is_pk: false },
              { name: "product_sku", type: "text", nullable: false, is_pk: false },
              { name: "product_price", type: "integer", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "order_snapshots", column: "product_id" },
            to: { table: "products", column: "id" },
          },
        ],
      }),
    );
    // Every finding on order_snapshots should be severity 'info' (downgraded).
    const snaps = findings.filter((f) =>
      f.affected_tables.includes("order_snapshots"),
    );
    for (const f of snaps) {
      expect(f.severity).toBe("info");
    }
  });

  it("does not cross-fire on unrelated FK + cluster prefix", () => {
    const findings = normalize(
      schema({
        tables: [
          {
            schema: "public",
            name: "vendors",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "email", type: "text", nullable: false, is_pk: false },
              { name: "name", type: "text", nullable: true, is_pk: false },
            ],
          },
          {
            schema: "public",
            name: "tickets",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "vendor_id", type: "uuid", nullable: false, is_pk: false },
              { name: "subject_email", type: "text", nullable: false, is_pk: false },
              { name: "subject_name", type: "text", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "tickets", column: "vendor_id" },
            to: { table: "vendors", column: "id" },
          },
        ],
      }),
    );
    // The subject_* cluster on tickets must NOT be attributed to vendors via the vendor_id FK.
    const offending = findings.find(
      (f) =>
        f.affected_tables.includes("tickets") &&
        f.affected_tables.includes("vendors"),
    );
    expect(offending).toBeUndefined();
  });
});

describe("checkBCNF — alternate-key cluster", () => {
  it("flags columns that depend on a UNIQUE non-PK column", () => {
    const s = schema({
      tables: [
        {
          schema: "public",
          name: "users",
          columns: [
            { name: "id", type: "uuid", nullable: false, is_pk: true },
            { name: "email", type: "text", nullable: false, is_pk: false },
            { name: "email_verified_at", type: "timestamptz", nullable: true, is_pk: false },
            { name: "email_subscribed", type: "boolean", nullable: false, is_pk: false },
          ],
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
      ],
    });
    const hits = checkBCNF(s);
    expect(hits).toHaveLength(1);
    expect(hits[0].affected_columns).toEqual(
      expect.arrayContaining([
        "users.email_verified_at",
        "users.email_subscribed",
      ]),
    );
  });
});
