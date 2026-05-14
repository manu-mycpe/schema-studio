import { describe, expect, it } from "vitest";
import { parseAgentMarkdown } from "@/features/ingest/lib/agent-export";

const VALID_PAYLOAD = {
  pg_version: "unknown",
  tables: [
    { schema_name: "public", table_name: "users", approx_rows: null, comment: null },
  ],
  columns: [
    {
      schema_name: "public",
      table_name: "users",
      column_name: "id",
      data_type: "uuid",
      nullable: false,
      column_default: null,
      position: 1,
      is_identity: false,
      is_generated: false,
      comment: null,
    },
  ],
  primary_keys: [
    { schema_name: "public", table_name: "users", column_name: "id", ord: 1 },
  ],
  foreign_keys: [],
  indexes: [],
  checks: [],
};

describe("agent-export", () => {
  it("extracts JSON from a ```json fenced block", () => {
    const md = `# Schema Studio export

Source: schema.sql

\`\`\`json
${JSON.stringify(VALID_PAYLOAD, null, 2)}
\`\`\`
`;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables).toHaveLength(1);
    expect(schema.tables[0].name).toBe("users");
    expect(schema.tables[0].columns[0].is_pk).toBe(true);
  });

  it("accepts varied language tags (JSON, jsonc, typescript, ts, none)", () => {
    for (const fence of ["JSON", "jsonc", "typescript", "ts", ""]) {
      const md = `\`\`\`${fence}\n${JSON.stringify(VALID_PAYLOAD)}\n\`\`\``;
      const schema = parseAgentMarkdown(md);
      expect(schema.tables).toHaveLength(1);
    }
  });

  it("strips trailing commas before parse", () => {
    const md = `\`\`\`json
{
  "pg_version": "unknown",
  "tables": [
    { "schema_name": "public", "table_name": "u",  }
  ],
  "columns": [
    {
      "schema_name": "public",
      "table_name": "u",
      "column_name": "id",
      "data_type": "uuid",
      "nullable": false,
      "position": 1,
    },
  ],
}
\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables[0].name).toBe("u");
  });

  it("defaults missing schema_name to 'public'", () => {
    const payload = {
      pg_version: "unknown",
      tables: [{ table_name: "u" }],
      columns: [
        { table_name: "u", column_name: "id", data_type: "uuid", nullable: false, position: 1 },
      ],
      primary_keys: [{ table_name: "u", column_name: "id", ord: 1 }],
    };
    const md = `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables[0].schema).toBe("public");
  });

  it("auto-numbers position when omitted by the agent", () => {
    const payload = {
      pg_version: "unknown",
      tables: [{ schema_name: "public", table_name: "u" }],
      columns: [
        { schema_name: "public", table_name: "u", column_name: "id", data_type: "uuid", nullable: false },
        { schema_name: "public", table_name: "u", column_name: "email", data_type: "text", nullable: true },
      ],
    };
    const md = `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables[0].columns.map((c) => c.name)).toEqual(["id", "email"]);
  });

  it("translates word-form on_delete_code to letter codes", () => {
    const payload = {
      pg_version: "unknown",
      tables: [
        { schema_name: "public", table_name: "u" },
        { schema_name: "public", table_name: "o" },
      ],
      columns: [
        { schema_name: "public", table_name: "u", column_name: "id", data_type: "uuid", nullable: false, position: 1 },
        { schema_name: "public", table_name: "o", column_name: "user_id", data_type: "uuid", nullable: false, position: 1 },
      ],
      foreign_keys: [
        {
          schema_name: "public",
          table_name: "o",
          column_name: "user_id",
          ref_schema_name: "public",
          ref_table_name: "u",
          ref_column_name: "id",
          on_delete_code: "CASCADE",
          on_update_code: "NO ACTION",
        },
      ],
    };
    const md = `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.foreignKeys[0].on_delete).toBe("CASCADE");
    expect(schema.foreignKeys[0].on_update).toBe("NO ACTION");
  });

  it("synthesises FK name when the agent omits it", () => {
    const payload = {
      pg_version: "unknown",
      tables: [
        { schema_name: "public", table_name: "u" },
        { schema_name: "public", table_name: "o" },
      ],
      columns: [
        { schema_name: "public", table_name: "u", column_name: "id", data_type: "uuid", nullable: false, position: 1 },
        { schema_name: "public", table_name: "o", column_name: "user_id", data_type: "uuid", nullable: false, position: 1 },
      ],
      foreign_keys: [
        {
          schema_name: "public",
          table_name: "o",
          column_name: "user_id",
          ref_schema_name: "public",
          ref_table_name: "u",
          ref_column_name: "id",
          on_delete_code: "a",
          on_update_code: "a",
        },
      ],
    };
    const md = `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.foreignKeys[0].name).toBe("o_user_id_fkey");
  });

  it("handles \\r\\n line endings (Windows clipboard)", () => {
    const md = `\`\`\`json\r\n${JSON.stringify(VALID_PAYLOAD)}\r\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables).toHaveLength(1);
  });

  it("strips a UTF-8 BOM", () => {
    const md = `﻿\`\`\`json\n${JSON.stringify(VALID_PAYLOAD)}\n\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables).toHaveLength(1);
  });

  it("falls back to later blocks if the first one isn't JSON", () => {
    const md = `\`\`\`sh
echo "hi"
\`\`\`

\`\`\`json
${JSON.stringify(VALID_PAYLOAD)}
\`\`\``;
    const schema = parseAgentMarkdown(md);
    expect(schema.tables).toHaveLength(1);
  });

  it("throws when no fenced block is present", () => {
    expect(() => parseAgentMarkdown("just some prose")).toThrow(
      /No code block found/,
    );
  });

  it("surfaces a clear error when every block fails to parse", () => {
    expect(() => parseAgentMarkdown("```json\n{ not valid,, }\n```")).toThrow(
      /Could not parse any JSON block/,
    );
  });

  it("rejects a payload that even normalization can't fix", () => {
    // A column row with no column_name — required by IntrospectionPayload.
    const md = `\`\`\`json
{
  "pg_version": "x",
  "tables": [{ "schema_name": "public", "table_name": "u" }],
  "columns": [{ "schema_name": "public", "table_name": "u", "data_type": "uuid", "nullable": false, "position": 1 }]
}
\`\`\``;
    expect(() => parseAgentMarkdown(md)).toThrow(/column_name/);
  });
});
