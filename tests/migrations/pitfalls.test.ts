import { describe, it, expect } from "vitest";
import { pitfallsFor } from "@/features/migrations/lib/pitfalls";
import type { Migration } from "@/features/migrations/lib/types";

function mig(classification: Migration["classification"]): Migration {
  return {
    id: "M1",
    source_finding_id: "F",
    title: "t",
    sequence: 1,
    status: "pending",
    classification,
    depends_on: [],
    sql: { up: "SELECT 1;" },
  };
}

describe("pitfallsFor", () => {
  it("returns Alembic-specific + universal destructive entries for an Alembic destructive migration", () => {
    const out = pitfallsFor({
      framework: "alembic",
      migration: mig(["destructive"]),
    });
    const bodies = out.map((p) => p.body);
    expect(bodies.some((b) => b.includes("alembic heads"))).toBe(true);
    expect(bodies.some((b) => b.includes("Two-phase deploy"))).toBe(true);
  });

  it("returns Flyway-specific destructive + concurrent entries", () => {
    const out = pitfallsFor({
      framework: "flyway",
      migration: mig(["destructive", "concurrent"]),
    });
    const bodies = out.map((p) => p.body);
    expect(bodies.some((b) => b.includes("V-migrations"))).toBe(true);
    expect(bodies.some((b) => b.includes("CONCURRENTLY"))).toBe(true);
  });

  it("returns nothing destructive-specific for an additive migration", () => {
    const out = pitfallsFor({
      framework: "alembic",
      migration: mig(["additive"]),
    });
    const bodies = out.map((p) => p.body);
    expect(bodies.some((b) => b.includes("Two-phase deploy"))).toBe(false);
  });
});
