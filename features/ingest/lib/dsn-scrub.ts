/**
 * Detect pasted connection strings — we never want to see credentials.
 * Per the threat model: if the user accidentally pastes a DSN, warn loudly
 * and refuse to persist anything until they confirm.
 *
 * Strategy: scan a COPY of the input with SQL string literals collapsed
 * (so `CHECK (password = 'literal')` doesn't false-trigger), then apply
 * a broad set of DSN patterns plus a high-entropy token check.
 */

/** Patterns that should always trip — they're unambiguous DSNs/credentials. */
const DSN_URI_PATTERNS: RegExp[] = [
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb|redis|mssql|sqlserver|cockroachdb)(?:\+\w+)?:\/\/[^\s'"]+/i,
  /\bjdbc:[a-z]+:\/\/[^\s'"]+/i,
];

/** Patterns that only trip *after* SQL string literals are collapsed. */
const DSN_KV_PATTERNS: RegExp[] = [
  /(?:^|[\s;])(?:host|server|hostaddr)\s*=\s*[^\s;'"]+/i,
  /(?:^|[\s;])(?:user|username|uid)\s*=\s*[^\s;'"]+\s+password\s*=\s*[^\s;'"]+/i,
  /(?:^|[\s;])password\s*=\s*[^\s;'"]{4,}/i,
];

/** Well-known credential prefixes (Stripe, GitHub, Slack, OpenAI, Anthropic, …). */
const SECRET_PREFIXES = ["sk_", "pk_", "ghp_", "gho_", "xoxb-", "xoxp-", "AIza", "AKIA"];

export type DsnScrubResult =
  | { ok: true }
  | { ok: false; reason: string; redacted: string };

export function scrubDsn(input: string): DsnScrubResult {
  // 1) Scan URI-style DSNs against the raw input (these don't false-positive in SQL literals).
  for (const p of DSN_URI_PATTERNS) {
    const m = input.match(p);
    if (m) return refuse("connection string", m[0], input.replace(p, "[REDACTED-CONNECTION-STRING]"));
  }

  // 2) Strip SQL literals before key=value checks so CHECK / DEFAULT bodies don't trigger.
  const stripped = stripStringsAndComments(input);
  for (const p of DSN_KV_PATTERNS) {
    const m = stripped.match(p);
    if (m) return refuse("libpq key/value credential", m[0], input);
  }

  // 3) High-entropy / known-prefix secrets.
  for (const prefix of SECRET_PREFIXES) {
    const idx = input.indexOf(prefix);
    if (idx === -1) continue;
    const token = input.slice(idx).match(/[A-Za-z0-9_\-]+/)?.[0] ?? "";
    if (token.length >= 16) {
      return refuse(`token starting with "${prefix}"`, token, input.replace(token, "[REDACTED-TOKEN]"));
    }
  }

  return { ok: true };
}

function refuse(kind: string, matched: string, redacted: string): DsnScrubResult {
  return {
    ok: false,
    reason: `Detected a ${kind} ("${shorten(matched)}"). Schema Studio never asks for or stores credentials — please remove it and try again.`,
    redacted,
  };
}

function stripStringsAndComments(s: string): string {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--.*$/gm, "")
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""');
}

function shorten(s: string): string {
  return s.length > 32 ? `${s.slice(0, 16)}…${s.slice(-8)}` : s;
}
