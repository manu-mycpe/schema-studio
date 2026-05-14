/**
 * Discuss prompt — scoped chat tied to a specific Finding. Streams.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import { client, MODELS, cachedSystemBlock } from "../client";
import { SYSTEM_BASE, schemaContextBlock } from "./system";

export const DISCUSS_INSTRUCTIONS = `
${SYSTEM_BASE}

You are discussing a specific finding with a developer. The finding is
provided below. Stay scoped to it. Be honest about uncertainty. Reference
the schema concretely. Keep replies tight — 4 short paragraphs at most
unless the user explicitly asks for more depth.
`.trim();

export type DiscussMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function* discussStream(args: {
  schema: Schema;
  finding: Finding;
  history: DiscussMessage[];
  signal?: AbortSignal;
}): AsyncGenerator<string> {
  const c = client();
  const stream = c.messages.stream(
    {
      model: MODELS.chat,
      max_tokens: 1500,
      system: [cachedSystemBlock(DISCUSS_INSTRUCTIONS)],
      messages: [
        {
          role: "user",
          content: [
            cachedSystemBlock(schemaContextBlock(args.schema)),
            {
              type: "text",
              text: findingContextBlock(args.finding),
            },
          ],
        },
        ...args.history.map(toAnthropicMessage),
      ],
    },
    { signal: args.signal },
  );

  for await (const evt of stream) {
    if (evt.type === "content_block_delta" && evt.delta.type === "text_delta") {
      yield evt.delta.text;
    }
  }
}

function findingContextBlock(f: Finding): string {
  return [
    `# Finding under discussion`,
    ``,
    `**ID:** ${f.id}`,
    `**Source:** ${f.source}${f.source_tool ? ` (${f.source_tool})` : ""}`,
    `**Severity:** ${f.severity}`,
    `**Category:** ${f.category}${f.normal_form ? ` (${f.normal_form})` : ""}`,
    `**Affected tables:** ${f.affected_tables.join(", ") || "—"}`,
    `**Affected columns:** ${f.affected_columns.join(", ") || "—"}`,
    `**Confidence:** ${(f.confidence * 100).toFixed(0)}%`,
    ``,
    `## ${f.title}`,
    ``,
    f.body,
  ].join("\n");
}

function toAnthropicMessage(m: DiscussMessage): Anthropic.MessageParam {
  return { role: m.role, content: m.content };
}
