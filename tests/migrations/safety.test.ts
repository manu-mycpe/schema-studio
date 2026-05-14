import { describe, it, expect } from "vitest";
import { analyzeSafety } from "@/features/migrations/lib/safety";

describe("analyzeSafety", () => {
  it("flags DROP COLUMN as destructive + locking (irreversibility decided later)", () => {
    const r = analyzeSafety({
      sql: "ALTER TABLE orders DROP COLUMN customer_email;",
      affectedRows: 50_000,
    });
    expect(r.classification).toEqual(
      expect.arrayContaining(["destructive", "locking"]),
    );
    expect(r.classification).not.toContain("irreversible");
  });

  it("flags CREATE INDEX CONCURRENTLY as concurrent + additive with no lock", () => {
    const r = analyzeSafety({
      sql: "CREATE INDEX CONCURRENTLY orders_user_id_idx ON orders (user_id);",
    });
    expect(r.classification).toContain("concurrent");
    expect(r.classification).toContain("additive");
    expect(r.est_lock_ms).toBe(0);
  });

  it("warns on ADD COLUMN NOT NULL without DEFAULT", () => {
    const r = analyzeSafety({
      sql: "ALTER TABLE users ADD COLUMN tenant_id uuid NOT NULL;",
    });
    expect(r.warnings.some((w) => w.includes("ADD COLUMN NOT NULL"))).toBe(true);
  });

  it("treats pure CREATE TABLE as additive", () => {
    const r = analyzeSafety({
      sql: "CREATE TABLE foo (id uuid PRIMARY KEY);",
    });
    expect(r.classification).toEqual(["additive"]);
  });
});
