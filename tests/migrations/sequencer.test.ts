import { describe, it, expect } from "vitest";
import { sequence } from "@/features/migrations/lib/sequencer";
import type { Migration } from "@/features/migrations/lib/types";

function m(overrides: Partial<Migration> & { id: string }): Migration {
  return {
    source_finding_id: "F",
    title: overrides.id,
    sequence: 1,
    status: "pending",
    classification: [],
    depends_on: [],
    sql: { up: "SELECT 1;" },
    ...overrides,
  };
}

describe("sequencer", () => {
  it("respects depends_on order", () => {
    const out = sequence([
      m({ id: "A", depends_on: ["B"] }),
      m({ id: "B" }),
    ]);
    expect(out.map((x) => x.id)).toEqual(["B", "A"]);
  });

  it("puts destructive ahead of additive within same priority", () => {
    const out = sequence([
      m({ id: "A", classification: ["additive"] }),
      m({ id: "B", classification: ["destructive"] }),
    ]);
    expect(out[0].id).toBe("B");
  });

  it("marks cycle leftovers as needs-review", () => {
    const out = sequence([
      m({ id: "A", depends_on: ["B"] }),
      m({ id: "B", depends_on: ["A"] }),
    ]);
    expect(out.every((x) => x.status === "needs-review")).toBe(true);
    expect(out).toHaveLength(2);
  });

  it("renumbers sequence after sorting", () => {
    const out = sequence([
      m({ id: "A", depends_on: ["B"], sequence: 99 }),
      m({ id: "B", sequence: 1 }),
    ]);
    expect(out[0].sequence).toBe(1);
    expect(out[1].sequence).toBe(2);
  });
});
