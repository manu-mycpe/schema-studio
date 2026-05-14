import { describe, it, expect } from "vitest";
import { lint } from "@/features/linter/engine";
import { DEMO_SCHEMA } from "@/features/canvas/lib/demo-schema";

describe("linter against the e-commerce demo schema", () => {
  const findings = lint(DEMO_SCHEMA);
  const idsByPrefix = (prefix: string) =>
    findings.filter((f) => f.id.startsWith(prefix));

  it("flags feature_flags as missing a PK", () => {
    const hits = idsByPrefix("LINT-NO-PK");
    expect(hits.map((h) => h.affected_tables[0])).toContain("feature_flags");
  });

  it("flags audit_log as an orphan table", () => {
    const hits = idsByPrefix("LINT-ORPHAN");
    expect(hits.map((h) => h.affected_tables[0])).toContain("audit_log");
  });

  it("flags unindexed FKs", () => {
    const hits = idsByPrefix("LINT-FK-UNIDX");
    // demo schema has orders.user_id, order_items.order_id, order_items.product_id
    // none have explicit indexes → 3 hits
    expect(hits).toHaveLength(3);
  });

  it("flags missing timestamps on tables without created_at", () => {
    const hits = idsByPrefix("LINT-TS");
    expect(hits.map((h) => h.affected_tables[0])).toContain("feature_flags");
    expect(hits.map((h) => h.affected_tables[0])).not.toContain("users");
  });

  it("produces stable, prefixed ids", () => {
    for (const f of findings) {
      expect(f.id).toMatch(/^LINT-[A-Z-]+-\d{2}$/);
      expect(f.source).toBe("linter");
    }
  });
});
