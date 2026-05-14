/**
 * POST /api/ai/explain — streams an AI explanation of a schema finding.
 *
 * Backed by NVIDIA Build's OpenAI-compatible endpoint (GPT-OSS-120B).
 * Plain fetch — no SDK dep. We pass through reasoning + content separately
 * so the frontend can show reasoning collapsed.
 *
 * Wire format to the browser is line-delimited JSON (NDJSON):
 *   {"type":"reasoning","text":"…"}\n
 *   {"type":"content","text":"…"}\n
 *   {"type":"done"}\n
 *   {"type":"error","text":"…"}\n
 *
 * The frontend reads the body as a stream, splits on \n, JSON.parses each
 * complete line, and updates UI state per chunk type.
 *
 * Called from the ExplainDrawer on every drawer open — one API call per
 * click, never preloaded. Costs are proportional to user engagement.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import type { Finding } from "@/shared/findings/types";
import type { Table } from "@/shared/schema/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const TableSchema = z.object({
  name: z.string(),
  schema: z.string().optional(),
  columns: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      nullable: z.boolean(),
      is_pk: z.boolean(),
      is_unique: z.boolean().optional(),
      is_identity: z.boolean().optional(),
      default: z.string().optional(),
    }),
  ),
});

const Body = z.object({
  finding: z.object({
    id: z.string(),
    source: z.string(),
    severity: z.string(),
    category: z.string(),
    normal_form: z.string().optional(),
    title: z.string(),
    body: z.string(),
    affected_tables: z.array(z.string()),
    affected_columns: z.array(z.string()),
  }),
  tables: z.array(TableSchema),
});

const SYSTEM_PROMPT = `You are a senior database engineer reviewing a schema finding for a working developer. The developer has already seen a one-line title and severity badge — your job is to go deeper, but not waste their time.

Given a finding (a problem flagged by a static schema analyzer) and the affected tables, explain in this order:

1. **What this actually is.** In plain language, what the analyzer saw and why it flagged it. Reference specific columns/tables by name.
2. **Why it matters.** Concrete consequences — what bugs, slow queries, data-integrity risks, or maintenance burdens this causes in real systems. Be specific, not generic.
3. **What the fix looks like.** Describe the after-state of the involved tables: which columns move, which constraints are added, which tables get created or split. Use a short SQL sketch if it helps.
4. **When to ignore this.** If there are legitimate reasons the current design might be intentional (denormalization for read perf, append-only audit tables, etc.), mention them. Be honest about uncertainty.

Rules:
- Under 280 words.
- Markdown headings/lists allowed. No filler like "Great question" or "Let me explain".
- Do not restate the title verbatim.
- Be concrete: name the columns and tables. Don't say "the affected columns" — say "\`customer_email\`, \`customer_name\`".
- If the finding looks like a false positive given the table shapes provided, say so clearly.`;

function buildUserMessage(finding: z.infer<typeof Body>["finding"], tables: Table[]): string {
  const lines: string[] = [];
  lines.push(`## Finding`);
  lines.push(`- id: ${finding.id}`);
  lines.push(`- source: ${finding.source}`);
  lines.push(`- severity: ${finding.severity}`);
  if (finding.normal_form) lines.push(`- normal form: ${finding.normal_form}`);
  lines.push(`- category: ${finding.category}`);
  lines.push(`- title: ${finding.title}`);
  lines.push(``);
  lines.push(`### Analyzer notes`);
  lines.push(finding.body);
  lines.push(``);
  lines.push(`### Affected tables`);
  for (const t of tables) {
    lines.push(`\n\`\`\`sql`);
    lines.push(`-- ${t.name}`);
    lines.push(`CREATE TABLE ${t.name} (`);
    const cols = t.columns.map((c) => {
      const bits = [`  ${c.name}`, c.type];
      if (c.is_pk) bits.push("PRIMARY KEY");
      if (!c.nullable && !c.is_pk) bits.push("NOT NULL");
      if (c.is_unique && !c.is_pk) bits.push("UNIQUE");
      if (c.is_identity) bits.push("GENERATED ALWAYS AS IDENTITY");
      if (c.default) bits.push(`DEFAULT ${c.default}`);
      return bits.join(" ");
    });
    lines.push(cols.join(",\n"));
    lines.push(`);`);
    lines.push("```");
  }
  lines.push(``);
  lines.push(`Now explain this finding for the developer.`);
  return lines.join("\n");
}

export async function POST(req: Request) {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "NVIDIA_API_KEY not configured" },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof Body>;
  try {
    parsed = Body.parse(await req.json());
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "bad body" },
      { status: 400 },
    );
  }

  const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      stream: true,
      temperature: 0.4,
      top_p: 0.95,
      max_tokens: 1500,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: buildUserMessage(
            parsed.finding,
            parsed.tables.map((t) => ({ schema: t.schema ?? "public", ...t })),
          ),
        },
      ],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "");
    return NextResponse.json(
      { ok: false, error: `upstream ${upstream.status}: ${text.slice(0, 200)}` },
      { status: 502 },
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      };

      // OpenAI SSE format: lines like `data: {...json...}` or `data: [DONE]`.
      // Chunks may arrive split across packets — we keep a buffer.
      let buffer = "";
      const reader = upstream.body!.getReader();

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // Process every complete line in the buffer.
          let nl;
          while ((nl = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line || !line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") continue;
            try {
              const json = JSON.parse(payload) as {
                choices?: Array<{
                  delta?: { content?: string; reasoning_content?: string };
                }>;
              };
              const delta = json.choices?.[0]?.delta;
              if (delta?.reasoning_content) {
                send({ type: "reasoning", text: delta.reasoning_content });
              }
              if (delta?.content) {
                send({ type: "content", text: delta.content });
              }
            } catch {
              // Ignore malformed lines — upstream sometimes emits comments.
            }
          }
        }
        send({ type: "done" });
      } catch (e) {
        send({
          type: "error",
          text: e instanceof Error ? e.message : "stream failed",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
