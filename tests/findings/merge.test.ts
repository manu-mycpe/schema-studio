import { describe, it, expect } from "vitest";
import { mergeFindings } from "@/shared/findings/merge";
import { computeScores } from "@/shared/findings/score";
import type { Finding } from "@/shared/findings/types";

function f(overrides: Partial<Finding>): Finding {
  return {
    id: "X-1",
    source: "linter",
    severity: "warning",
    category: "normalization",
    title: "t",
    body: "b",
    affected_tables: ["orders"],
    affected_columns: ["orders.customer_email"],
    impact: {},
    confidence: 0.7,
    ...overrides,
  };
}

describe("mergeFindings", () => {
  it("merges findings with same tables/columns/normal_form, keeping highest severity", () => {
    const merged = mergeFindings(
      [f({ id: "L1", source: "linter", severity: "warning", normal_form: "3NF" })],
      [
        f({
          id: "N1",
          source: "normalizer",
          severity: "critical",
          normal_form: "3NF",
        }),
      ],
      [f({ id: "A1", source: "ai", severity: "info", normal_form: "3NF" })],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].severity).toBe("critical");
    expect(merged[0].source).toBe("normalizer");
    expect(merged[0].cited_by).toEqual(
      expect.arrayContaining(["linter", "normalizer", "ai"]),
    );
  });

  it("keeps separate buckets when normal_form differs", () => {
    const merged = mergeFindings([
      f({ id: "L1", normal_form: "3NF" }),
      f({ id: "L2", normal_form: "2NF" }),
    ]);
    expect(merged).toHaveLength(2);
  });

  it("orders by severity desc then confidence desc", () => {
    const merged = mergeFindings([
      f({ id: "A", severity: "warning", confidence: 0.6, affected_tables: ["a"], affected_columns: [] }),
      f({ id: "B", severity: "critical", confidence: 0.5, affected_tables: ["b"], affected_columns: [] }),
      f({ id: "C", severity: "warning", confidence: 0.9, affected_tables: ["c"], affected_columns: [] }),
    ]);
    expect(merged.map((m) => m.id)).toEqual(["B", "C", "A"]);
  });
});

describe("computeScores", () => {
  it("computes per-source grade with weighted penalties", () => {
    const scores = computeScores([
      f({ source: "linter", severity: "critical" }),
      f({ source: "linter", severity: "warning" }),
      f({ source: "normalizer", severity: "info" }),
    ]);
    const linter = scores.find((s) => s.source === "linter")!;
    expect(linter.score).toBe(100 - 30 - 10);
    expect(linter.grade).toBe("D");
    const norm = scores.find((s) => s.source === "normalizer")!;
    expect(norm.score).toBe(100 - 2);
    expect(norm.grade).toBe("A+");
  });

  it("caps score at 0", () => {
    const scores = computeScores(
      Array.from({ length: 10 }, (_, i) =>
        f({ id: `L${i}`, source: "linter", severity: "critical" }),
      ),
    );
    expect(scores.find((s) => s.source === "linter")!.score).toBe(0);
  });
});
