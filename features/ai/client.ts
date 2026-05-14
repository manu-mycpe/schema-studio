/**
 * Anthropic SDK wrapper. Cached schema context + structured output.
 *
 * Models:
 *   - Analysis pass: Claude Opus 4.7 (reliability for structured output)
 *   - Discuss / explain chat: Claude Sonnet 4.6 (fast, cheap, conversational)
 *
 * Prompt caching (60-90% cost reduction) is enabled on the schema JSON
 * which is the bulky context that doesn't change between calls in the same
 * snapshot session.
 */

import Anthropic from "@anthropic-ai/sdk";

export const MODELS = {
  analysis: "claude-opus-4-7",
  chat: "claude-sonnet-4-6",
} as const;

let _client: Anthropic | null = null;

export function client(): Anthropic {
  if (_client) return _client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY not set. Add it to your .env.local to enable AI analysis.",
    );
  }
  _client = new Anthropic({ apiKey });
  return _client;
}

/**
 * Build a cache-controlled system block. The Anthropic SDK marks blocks
 * with `cache_control: { type: "ephemeral" }` to participate in the
 * 5-minute (or 1-hour, beta) prompt cache.
 */
export function cachedSystemBlock(text: string): Anthropic.TextBlockParam {
  return {
    type: "text",
    text,
    cache_control: { type: "ephemeral" },
  } as Anthropic.TextBlockParam;
}
