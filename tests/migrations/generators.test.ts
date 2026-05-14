import { describe, it, expect } from "vitest";
import { generate } from "@/features/migrations/lib/generators";
import type { Migration } from "@/features/migrations/lib/types";

const CANONICAL: Migration = {
  id: "M-NORM-3NF-01",
  source_finding_id: "NORM-3NF-01",
  title: "Normalize orders to 3NF",
  sequence: 8,
  status: "pending",
  classification: ["destructive", "irreversible"],
  est_time_ms: 1200,
  est_lock_ms: 120,
  affected_rows: 50_000,
  reclaimed_bytes: 38_000_000,
  depends_on: [],
  sql: {
    up: `INSERT INTO users (email, name, phone)\nSELECT DISTINCT customer_email, customer_name, customer_phone\nFROM orders WHERE user_id IS NULL\nON CONFLICT (email) DO NOTHING;\n\nALTER TABLE orders DROP COLUMN customer_email;\nALTER TABLE orders DROP COLUMN customer_name;\nALTER TABLE orders DROP COLUMN customer_phone;\nALTER TABLE orders DROP COLUMN customer_address;`,
  },
};

describe("generators (snapshot-by-shape)", () => {
  for (const fw of ["raw-sql", "alembic", "flyway", "prisma", "drizzle"] as const) {
    it(`${fw} emits non-empty files + commit message`, () => {
      const bundle = generate(fw, CANONICAL);
      expect(bundle.files.length).toBeGreaterThanOrEqual(1);
      expect(bundle.files[0].content.length).toBeGreaterThan(50);
      expect(bundle.commit_message).toContain("Normalize orders to 3NF");
      expect(bundle.pr_body_md).toContain("Normalize orders to 3NF");
    });
  }

  it("raw-sql wraps in BEGIN/COMMIT and includes a down comment", () => {
    const b = generate("raw-sql", { ...CANONICAL, sql: { ...CANONICAL.sql, down: "ALTER TABLE orders ADD COLUMN customer_email text;" } });
    expect(b.files[0].content).toContain("BEGIN;");
    expect(b.files[0].content).toContain("COMMIT;");
    expect(b.files[0].content).toContain("-- DOWN MIGRATION");
  });

  it("alembic emits a Python file with upgrade/downgrade", () => {
    const b = generate("alembic", CANONICAL);
    expect(b.files[0].path).toMatch(/alembic\/versions\/.+\.py$/);
    expect(b.files[0].content).toContain("def upgrade() -> None:");
    expect(b.files[0].content).toContain("def downgrade() -> None:");
    expect(b.files[0].content).toContain("from alembic import op");
  });

  it("flyway names the file V{n}__name.sql", () => {
    const b = generate("flyway", CANONICAL);
    expect(b.files[0].path).toMatch(/V8__/);
  });

  it("prisma uses migrations/{stamp}_slug/migration.sql", () => {
    const b = generate("prisma", CANONICAL);
    expect(b.files[0].path).toMatch(/prisma\/migrations\/\d+_.+\/migration\.sql$/);
  });

  it("drizzle emits a sql file + journal entry", () => {
    const b = generate("drizzle", CANONICAL);
    const paths = b.files.map((f) => f.path);
    expect(paths.some((p) => p.startsWith("drizzle/"))).toBe(true);
    expect(paths.some((p) => p.endsWith("_journal-entry.json"))).toBe(true);
  });
});
