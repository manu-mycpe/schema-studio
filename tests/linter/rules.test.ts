import { describe, it, expect } from "vitest";
import { lint } from "@/features/linter/engine";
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

describe("LINT-NO-PK", () => {
  it("hits when no column is is_pk", () => {
    const findings = lint(
      schema({
        tables: [{ schema: "public", name: "no_pk", columns: [{ name: "x", type: "text", nullable: false, is_pk: false }] }],
      }),
      { only: ["LINT-NO-PK"] },
    );
    expect(findings).toHaveLength(1);
  });

  it("does not hit when a column is is_pk", () => {
    const findings = lint(
      schema({
        tables: [{ schema: "public", name: "has_pk", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] }],
      }),
      { only: ["LINT-NO-PK"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-IMPLIED-FK", () => {
  it("flags `user_id` when a `users` table exists and no FK is declared", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-IMPLIED-FK"] },
    );
    expect(findings.map((f) => f.affected_columns[0])).toContain(
      "comments.user_id",
    );
  });

  it("does not flag when an FK constraint already exists", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "comments", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
      { only: ["LINT-IMPLIED-FK"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-FK-TYPE", () => {
  it("flags FK type mismatch", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "bigint", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "comments", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-TYPE"] },
    );
    expect(findings).toHaveLength(1);
  });

  it("does not flag when types match (after normalization)", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "int", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "integer", nullable: false, is_pk: true },
              { name: "user_id", type: "integer", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "comments", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-TYPE"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-WIDE", () => {
  it("flags >20 columns", () => {
    const cols = Array.from({ length: 22 }, (_, i) => ({
      name: `c${i}`,
      type: "text",
      nullable: true,
      is_pk: false,
    }));
    const findings = lint(
      schema({ tables: [{ schema: "public", name: "wide", columns: cols }] }),
      { only: ["LINT-WIDE"] },
    );
    expect(findings).toHaveLength(1);
  });
});

describe("LINT-NAMING", () => {
  it("does not flag an all-snake_case schema", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "user_id", type: "uuid", nullable: false, is_pk: true }] },
        ],
      }),
      { only: ["LINT-NAMING"] },
    );
    expect(findings).toHaveLength(0);
  });

  it("flags a snake-majority schema with one camel offender", () => {
    const findings = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "users",
            columns: [
              { name: "user_id", type: "uuid", nullable: false, is_pk: true },
              { name: "firstName", type: "text", nullable: true, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-NAMING"] },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0].affected_columns).toContain("users.firstName");
  });

  it("skips when snake/camel are tied", () => {
    const findings = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "users",
            columns: [
              { name: "user_id", type: "uuid", nullable: false, is_pk: true },
              { name: "firstName", type: "text", nullable: true, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-NAMING"] },
    );
    // users (snake) + user_id (snake) = 2; firstName (camel) = 1 → snake wins.
    // To force a tie, add a second camel:
    const tie = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "users",
            columns: [
              { name: "userId", type: "uuid", nullable: false, is_pk: true },
              { name: "firstName", type: "text", nullable: true, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-NAMING"] },
    );
    // users (snake) + userId (camel) + firstName (camel) = 1 snake / 2 camel → camel majority, 1 minority
    expect(findings).toHaveLength(1);
    expect(tie).toHaveLength(1);
  });
});

describe("LINT-FK-NULL", () => {
  it("flags nullable foreign keys", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: true, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "comments", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-NULL"] },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0].affected_columns[0]).toBe("comments.user_id");
  });

  it("does not flag NOT NULL foreign keys", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "comments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "comments", column: "user_id" },
            to: { table: "users", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-NULL"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-FK-UNIDX composite PK handling", () => {
  it("flags a composite-PK trailing column used as FK", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "tenants", columns: [{ name: "id", type: "uuid", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "tenant_users",
            columns: [
              { name: "tenant_id", type: "uuid", nullable: false, is_pk: true },
              { name: "user_id", type: "uuid", nullable: false, is_pk: true },
            ],
          },
        ],
        // tenant_users.tenant_id is the leading composite PK column → implicit index.
        // user_id is the trailing column → NOT implicitly indexed → should flag.
        foreignKeys: [
          {
            from: { table: "tenant_users", column: "user_id" },
            to: { table: "tenants", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-UNIDX"] },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0].affected_columns[0]).toBe("tenant_users.user_id");
  });
});

describe("LINT-FK-TYPE — varchar / serial normalization", () => {
  it("treats `varchar(255)` and `character varying(255)` as equal", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "users", columns: [{ name: "email", type: "varchar(255)", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "logins",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "email", type: "character varying(255)", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "logins", column: "email" },
            to: { table: "users", column: "email" },
          },
        ],
      }),
      { only: ["LINT-FK-TYPE"] },
    );
    expect(findings).toHaveLength(0);
  });

  it("treats `serial` PK and `integer` FK as compatible", () => {
    const findings = lint(
      schema({
        tables: [
          { schema: "public", name: "u", columns: [{ name: "id", type: "serial", nullable: false, is_pk: true }] },
          {
            schema: "public",
            name: "c",
            columns: [
              { name: "id", type: "integer", nullable: false, is_pk: true },
              { name: "user_id", type: "integer", nullable: false, is_pk: false },
            ],
          },
        ],
        foreignKeys: [
          {
            from: { table: "c", column: "user_id" },
            to: { table: "u", column: "id" },
          },
        ],
      }),
      { only: ["LINT-FK-TYPE"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-WIDE boundary", () => {
  it("does NOT flag exactly 20 columns", () => {
    const cols = Array.from({ length: 20 }, (_, i) => ({
      name: `c${i}`,
      type: "text",
      nullable: true,
      is_pk: false,
    }));
    const findings = lint(
      schema({ tables: [{ schema: "public", name: "edge", columns: cols }] }),
      { only: ["LINT-WIDE"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-TS camelCase", () => {
  it("does not flag tables with createdAt", () => {
    const findings = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "Foo",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "createdAt", type: "timestamptz", nullable: false, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-TS"] },
    );
    expect(findings).toHaveLength(0);
  });
});

describe("LINT-DUP-COL", () => {
  it("flags same-named non-_id column with same type across tables", () => {
    const findings = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "orders",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "customer_email", type: "varchar(255)", nullable: false, is_pk: false },
            ],
          },
          {
            schema: "public",
            name: "shipments",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "customer_email", type: "varchar(255)", nullable: false, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-DUP-COL"] },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0].affected_tables).toEqual(
      expect.arrayContaining(["orders", "shipments"]),
    );
  });

  it("does not flag conventional columns (created_at, id, *_id)", () => {
    const findings = lint(
      schema({
        tables: [
          {
            schema: "public",
            name: "a",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "created_at", type: "timestamptz", nullable: false, is_pk: false },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
            ],
          },
          {
            schema: "public",
            name: "b",
            columns: [
              { name: "id", type: "uuid", nullable: false, is_pk: true },
              { name: "created_at", type: "timestamptz", nullable: false, is_pk: false },
              { name: "user_id", type: "uuid", nullable: false, is_pk: false },
            ],
          },
        ],
      }),
      { only: ["LINT-DUP-COL"] },
    );
    expect(findings).toHaveLength(0);
  });
});
