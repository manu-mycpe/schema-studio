import { describe, it, expect } from "vitest";
import { aiFindingsFromToolUse } from "@/features/ai/findings";

// Minimal shape of an Anthropic Message used by aiFindingsFromToolUse.
// We cast as `never` since the SDK's Message type is structurally large.
function msg(blocks: unknown[]) {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-4-7",
    content: blocks,
    stop_reason: "tool_use",
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  } as never;
}

describe("aiFindingsFromToolUse", () => {
  it("converts well-formed tool_use blocks into Findings", () => {
    const out = aiFindingsFromToolUse(
      msg([
        {
          type: "tool_use",
          id: "t1",
          name: "record_finding",
          input: {
            title: "Extract customer_* from orders",
            body: "Markdown body",
            severity: "critical",
            category: "normalization",
            normal_form: "3NF",
            affected_tables: ["orders", "users"],
            affected_columns: ["orders.customer_email", "orders.customer_name"],
            confidence: 0.9,
            impact: { rows_affected: 50_000 },
          },
        },
      ]),
    );
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("AI-NORMALIZATION-01");
    expect(out[0].source).toBe("ai");
    expect(out[0].source_tool).toBe("claude");
    expect(out[0].severity).toBe("critical");
    expect(out[0].normal_form).toBe("3NF");
    expect(out[0].confidence).toBe(0.9);
  });

  it("skips non-`record_finding` tool calls", () => {
    const out = aiFindingsFromToolUse(
      msg([
        {
          type: "tool_use",
          id: "t1",
          name: "some_other_tool",
          input: { whatever: 1 },
        },
        { type: "text", text: "ignore me" },
      ]),
    );
    expect(out).toHaveLength(0);
  });

  it("drops blocks with missing required fields", () => {
    const out = aiFindingsFromToolUse(
      msg([
        {
          type: "tool_use",
          id: "t1",
          name: "record_finding",
          input: {
            title: "no body",
            severity: "warning",
            category: "naming",
            affected_tables: [],
            confidence: 0.5,
          },
        },
      ]),
    );
    expect(out).toHaveLength(0);
  });

  it("clamps confidence to 0..1", () => {
    const out = aiFindingsFromToolUse(
      msg([
        {
          type: "tool_use",
          id: "t1",
          name: "record_finding",
          input: {
            title: "x",
            body: "y",
            severity: "info",
            category: "naming",
            affected_tables: ["t"],
            affected_columns: [],
            confidence: 1.7,
          },
        },
      ]),
    );
    expect(out[0].confidence).toBe(1);
  });

  it("rejects unknown severity / category enum values", () => {
    const out = aiFindingsFromToolUse(
      msg([
        {
          type: "tool_use",
          id: "t1",
          name: "record_finding",
          input: {
            title: "x",
            body: "y",
            severity: "totally-fake",
            category: "naming",
            affected_tables: ["t"],
            affected_columns: [],
            confidence: 0.5,
          },
        },
      ]),
    );
    expect(out).toHaveLength(0);
  });
});
