import { describe, it, expect } from "vitest";
import { parseJsonQuery } from "@/features/ingest/lib/jsonquery";

const FIXTURE = {
  pg_version: "16.1",
  tables: [
    { schema_name: "public", table_name: "users", approx_rows: 1024, comment: null },
    { schema_name: "public", table_name: "orders", approx_rows: 50_000, comment: null },
  ],
  columns: [
    { schema_name: "public", table_name: "users", column_name: "id", data_type: "uuid", nullable: false, column_default: null, position: 1, is_generated: false, comment: null },
    { schema_name: "public", table_name: "users", column_name: "email", data_type: "varchar(255)", nullable: false, column_default: null, position: 2, is_generated: false, comment: null },
    { schema_name: "public", table_name: "orders", column_name: "id", data_type: "uuid", nullable: false, column_default: null, position: 1, is_generated: false, comment: null },
    { schema_name: "public", table_name: "orders", column_name: "user_id", data_type: "uuid", nullable: false, column_default: null, position: 2, is_generated: false, comment: null },
    { schema_name: "public", table_name: "orders", column_name: "customer_email", data_type: "varchar(255)", nullable: false, column_default: null, position: 3, is_generated: false, comment: null },
  ],
  primary_keys: [
    { schema_name: "public", table_name: "users", column_name: "id" },
    { schema_name: "public", table_name: "orders", column_name: "id" },
  ],
  foreign_keys: [
    {
      name: "orders_user_id_fkey",
      schema_name: "public", table_name: "orders", column_name: "user_id",
      ref_schema_name: "public", ref_table_name: "users", ref_column_name: "id",
      on_delete_code: "r", on_update_code: "a",
    },
  ],
  indexes: [
    { index_name: "users_pkey", schema_name: "public", table_name: "users", is_unique: true, is_primary: true, method: "btree", partial_where: null, columns: ["id"] },
  ],
  checks: [],
};

describe("parseJsonQuery", () => {
  it("maps the introspection payload to a Schema", () => {
    const schema = parseJsonQuery(FIXTURE);
    expect(schema.tables).toHaveLength(2);
    const users = schema.tables.find((t) => t.name === "users")!;
    expect(users.columns).toHaveLength(2);
    expect(users.columns[0].is_pk).toBe(true);
    expect(users.approx_rows).toBe(1024);
    expect(schema.foreignKeys).toHaveLength(1);
    expect(schema.foreignKeys[0].on_delete).toBe("RESTRICT");
    expect(schema.foreignKeys[0].on_update).toBe("NO ACTION");
    expect(schema.meta.source).toBe("json-query");
    expect(schema.meta.pg_version).toBe("16.1");
  });

  it("accepts the wrapped { schema_studio_payload } envelope", () => {
    const schema = parseJsonQuery({ schema_studio_payload: FIXTURE });
    expect(schema.tables).toHaveLength(2);
  });

  it("rejects payloads missing required keys", () => {
    expect(() =>
      parseJsonQuery({ pg_version: "16.1", tables: [], columns: [] }),
    ).not.toThrow();
    expect(() => parseJsonQuery({})).toThrow();
  });

  it("preserves composite PK column order via the `ord` field", () => {
    const composite = {
      pg_version: "16.1",
      tables: [{ schema_name: "public", table_name: "tenancy_users", approx_rows: 0, comment: null }],
      columns: [
        { schema_name: "public", table_name: "tenancy_users", column_name: "tenant_id", data_type: "uuid", nullable: false, position: 1, is_generated: false },
        { schema_name: "public", table_name: "tenancy_users", column_name: "user_id",   data_type: "uuid", nullable: false, position: 2, is_generated: false },
      ],
      // Intentionally out-of-order — parser should sort by ord.
      primary_keys: [
        { schema_name: "public", table_name: "tenancy_users", column_name: "user_id",   ord: 2 },
        { schema_name: "public", table_name: "tenancy_users", column_name: "tenant_id", ord: 1 },
      ],
      foreign_keys: [],
      indexes: [],
      checks: [],
    };
    const schema = parseJsonQuery(composite);
    const pkConstraint = schema.constraints.find((c) => c.kind === "primary")!;
    expect(pkConstraint.columns).toEqual(["tenant_id", "user_id"]);
  });

  it("maps every referential action code", () => {
    const codes = [
      ["a", "NO ACTION"],
      ["r", "RESTRICT"],
      ["c", "CASCADE"],
      ["n", "SET NULL"],
      ["d", "SET DEFAULT"],
    ] as const;
    for (const [code, expected] of codes) {
      const schema = parseJsonQuery({
        ...FIXTURE,
        foreign_keys: [
          {
            ...FIXTURE.foreign_keys[0],
            on_delete_code: code,
            on_update_code: code,
          },
        ],
      });
      expect(schema.foreignKeys[0].on_delete).toBe(expected);
      expect(schema.foreignKeys[0].on_update).toBe(expected);
    }
  });
});
