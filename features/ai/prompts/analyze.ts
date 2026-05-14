/**
 * Analyze pass. Asks Claude to return findings as structured JSON via
 * a `tool_use` schema, so we never have to parse free-form prose.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import { client, MODELS, cachedSystemBlock } from "../client";
import { SYSTEM_BASE, schemaContextBlock } from "./system";
import { aiFindingsFromToolUse } from "../findings";

export const ANALYZE_INSTRUCTIONS = `
${SYSTEM_BASE}

For each issue you identify, call the \`record_finding\` tool. Issue the
calls in order of decreasing severity (critical first). Stop when you've
exhausted what you can say with reasonable confidence.

Cover at least these dimensions if relevant:
- Normalization (1NF, 2NF, 3NF, BCNF).
- Constraint gaps (missing NOT NULL, missing FK, weak CHECKs).
- Index health (missing on FK / on commonly-filtered columns, unused).
- Naming / casing inconsistencies.
- Wide tables that mix concerns.
- Tables that look like they should be partitioned or rotated.
`.trim();

const RECORD_FINDING_TOOL: Anthropic.Tool = {
  name: "record_finding",
  description:
    "Record one normalization/quality finding about the schema. Call once per distinct finding.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "One-line summary." },
      body: {
        type: "string",
        description:
          "Detailed explanation in markdown. Reference identifiers in backticks. Include a SQL sketch when relevant.",
      },
      severity: { type: "string", enum: ["critical", "warning", "info"] },
      category: {
        type: "string",
        enum: [
          "normalization",
          "redundancy",
          "index",
          "naming",
          "safety",
          "orphan",
          "performance",
          "constraint",
        ],
      },
      normal_form: {
        type: "string",
        enum: ["1NF", "2NF", "3NF", "BCNF"],
        description: "Only set when category is 'normalization'.",
      },
      affected_tables: { type: "array", items: { type: "string" } },
      affected_columns: {
        type: "array",
        items: { type: "string" },
        description: "Fully-qualified `table.column` names.",
      },
      confidence: {
        type: "number",
        description:
          "0..1 — your subjective confidence the finding is real and worth fixing.",
      },
      impact: {
        type: "object",
        description:
          "Optional. Free-form impact estimate (rows_affected, storage_reclaimed, lock_estimate, etc.).",
      },
    },
    required: ["title", "body", "severity", "category", "affected_tables", "confidence"],
  },
};

export async function analyzeWithAI(args: {
  schema: Schema;
  extraContext?: string;
  signal?: AbortSignal;
}): Promise<Finding[]> {
  const c = client();
  const res = await c.messages.create(
    {
      model: MODELS.analysis,
      max_tokens: 8000,
      system: [cachedSystemBlock(ANALYZE_INSTRUCTIONS)],
      tools: [RECORD_FINDING_TOOL],
      messages: [
        {
          role: "user",
          content: [
            cachedSystemBlock(schemaContextBlock(args.schema)),
            ...(args.extraContext
              ? [{ type: "text", text: args.extraContext } as const]
              : []),
            {
              type: "text",
              text:
                "Analyze this schema and call `record_finding` for each issue. " +
                "Be specific. Reference real identifiers. Output ONLY tool calls, no prose.",
            },
          ],
        },
      ],
    },
    { signal: args.signal },
  );
  return aiFindingsFromToolUse(res);
}
