/**
 * Explain prompt — deep dive on a single finding. Non-streaming, used by
 * the "Explain in detail" affordance on a finding card.
 */

import type { Schema } from "@/shared/schema/types";
import type { Finding } from "@/shared/findings/types";
import { client, MODELS, cachedSystemBlock } from "../client";
import { SYSTEM_BASE, schemaContextBlock } from "./system";

export const EXPLAIN_INSTRUCTIONS = `
${SYSTEM_BASE}

Explain the provided finding in detail. Cover:
- What's wrong (the underlying principle).
- Why it matters for this schema specifically (cite real columns).
- A concrete migration sketch with up & down SQL.
- Trade-offs / when it might be intentional.

Use markdown. Keep it under 600 words.
`.trim();

export async function explainFinding(args: {
  schema: Schema;
  finding: Finding;
  signal?: AbortSignal;
}): Promise<string> {
  const c = client();
  const res = await c.messages.create(
    {
      model: MODELS.analysis,
      max_tokens: 2500,
      system: [cachedSystemBlock(EXPLAIN_INSTRUCTIONS)],
      messages: [
        {
          role: "user",
          content: [
            cachedSystemBlock(schemaContextBlock(args.schema)),
            {
              type: "text",
              text: `# Finding\n\n**${args.finding.title}**\n\n${args.finding.body}\n\nAffected: ${args.finding.affected_tables.join(", ")}`,
            },
            { type: "text", text: "Explain this in detail." },
          ],
        },
      ],
    },
    { signal: args.signal },
  );

  return res.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("\n");
}
