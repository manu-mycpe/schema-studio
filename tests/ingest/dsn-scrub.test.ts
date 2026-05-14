import { describe, it, expect } from "vitest";
import { scrubDsn } from "@/features/ingest/lib/dsn-scrub";

describe("scrubDsn", () => {
  it("flags postgresql:// connection strings", () => {
    const r = scrubDsn("postgresql://u:p@host/db");
    expect(r.ok).toBe(false);
  });

  it("flags password=… key/value pairs", () => {
    const r = scrubDsn("host=db.example.com user=postgres password=hunter2hunter2");
    expect(r.ok).toBe(false);
  });

  it("passes a normal DDL block", () => {
    const r = scrubDsn(
      "CREATE TABLE users ( id uuid PRIMARY KEY, email varchar(255) );",
    );
    expect(r.ok).toBe(true);
  });

  it("flags an obvious sk_live secret", () => {
    const r = scrubDsn(
      // Synthetic fixture — uppercase/underscore-only so GitHub's secret
      // scanner doesn't flag it as a real Stripe key. The scrubber only
      // looks for the `sk_live_` prefix + ≥16 token chars.
      "CREATE TABLE secrets ( token text DEFAULT 'sk_live_REDACTED_TEST_FIXTURE_VALUE_NOT_A_REAL_KEY' );",
    );
    expect(r.ok).toBe(false);
  });

  it("does NOT flag password= inside a CHECK or column literal", () => {
    const r = scrubDsn(
      "CREATE TABLE accounts ( password_hash text NOT NULL, CHECK (status = 'active') );",
    );
    expect(r.ok).toBe(true);
  });

  it("flags JDBC connection strings", () => {
    const r = scrubDsn(
      "jdbc:postgresql://db.example.com:5432/app?user=u&password=p",
    );
    expect(r.ok).toBe(false);
  });

  it("flags mongodb:// and redis://", () => {
    expect(scrubDsn("mongodb://u:p@cluster0.example.net/test").ok).toBe(false);
    expect(scrubDsn("redis://default:hunter2@host:6379/0").ok).toBe(false);
  });

  it("does NOT flag a UUID-shaped DEFAULT", () => {
    const r = scrubDsn(
      "CREATE TABLE t ( id uuid PRIMARY KEY DEFAULT 'a4f2c19b8e21-1234-5678-9abc-def012345678' );",
    );
    expect(r.ok).toBe(true);
  });
});
