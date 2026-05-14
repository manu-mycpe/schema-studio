/**
 * Unified ingest entry point. Dispatches to the right parser based on
 * which path the user chose, returns a `Schema` ready to snapshot.
 */

import type { Schema } from "@/shared/schema/types";
import { parseJsonQuery } from "./jsonquery";
import { parseAgentMarkdown } from "./agent-export";
import { parseDDL } from "./parser";
import { scrubDsn, type DsnScrubResult } from "./dsn-scrub";

export type IngestInput =
  | { source: "ddl-paste"; text: string }
  | { source: "pg-dump"; text: string }
  | { source: "json-query"; payload: unknown }
  | { source: "agent-export"; markdown: string };

export type IngestResult =
  | { ok: true; schema: Schema }
  | { ok: false; error: string; details?: DsnScrubResult };

export function ingest(input: IngestInput): IngestResult {
  if (input.source === "json-query") {
    try {
      const schema = parseJsonQuery(input.payload);
      return { ok: true, schema };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        error: `Could not parse introspection payload: ${msg}`,
      };
    }
  }

  if (input.source === "agent-export") {
    // The markdown body shouldn't contain a DSN — but agents are unpredictable,
    // so scrub anyway. We pass the entire markdown through the scrub.
    const scrub = scrubDsn(input.markdown);
    if (!scrub.ok) {
      return { ok: false, error: scrub.reason, details: scrub };
    }
    try {
      const schema = parseAgentMarkdown(input.markdown);
      if (schema.tables.length === 0) {
        return {
          ok: false,
          error:
            "The agent's export contained no tables. Check that it actually found and read your schema source files.",
        };
      }
      return { ok: true, schema };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false, error: `Could not parse agent export: ${msg}` };
    }
  }

  // DDL / pg_dump paths — scrub for credentials first.
  const scrub = scrubDsn(input.text);
  if (!scrub.ok) {
    return { ok: false, error: scrub.reason, details: scrub };
  }
  try {
    const schema = parseDDL({ sql: input.text, source: input.source });
    if (schema.tables.length === 0) {
      return {
        ok: false,
        error:
          "No CREATE TABLE statements were found. If this is a JSON introspection payload, switch to the JSON-query path.",
      };
    }
    return { ok: true, schema };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: `Could not parse DDL: ${msg}` };
  }
}
