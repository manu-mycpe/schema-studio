import Link from "next/link";
import type { Route } from "next";
import { Button } from "@/features/shared/ui/Button";
import { Glow } from "@/features/shared/components/Glow";
import { CodeWindow } from "@/features/shared/components/CodeWindow";

const SAMPLE_SQL = `-- Schema Studio · Path C (zero credentials)
-- Run this in psql, paste the JSON. We never see row data.
WITH t AS (...)
SELECT json_build_object(
  'tables',        ...,
  'columns',       ...,
  'primary_keys',  ...,
  'foreign_keys',  ...,
  'indexes',       ...,
  'checks',        ...
) AS schema_studio_payload;`;

const SAMPLE_MIGRATION = `-- 003_extract_customer_from_orders.sql
-- Source: NORM-3NF-orders.customer_*
-- Classification: additive, locking, two-phase

BEGIN;
CREATE TABLE customers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email        varchar(255) NOT NULL UNIQUE,
  name         text,
  phone        text,
  address      text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE orders ADD COLUMN customer_id uuid REFERENCES customers(id);
-- Backfill in app code, then drop the denormalized columns
-- in a second migration. See pr_body.md for the playbook.
COMMIT;`;

export default function LandingPage() {
  return (
    <main className="relative isolate">
      <Glow color="blue" />

      {/* ─────────── Hero ─────────── */}
      <section className="mx-auto max-w-[1200px] px-8 pt-32 pb-28">
        <p className="mb-8 inline-flex items-center gap-2 rounded-full border border-[var(--color-hairline)] bg-[var(--color-surface-card)] px-3 py-1 text-[12px] text-[var(--color-charcoal)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent-green)] shadow-[0_0_8px_var(--color-accent-green-glow)]" />
          Schema Studio · alpha · read-only
        </p>
        <h1 className="font-display text-[96px] leading-[0.95] tracking-[-0.045em] max-w-[1000px]">
          See your schema.
          <br />
          Find the normalization debt.
          <br />
          <span className="text-[var(--color-charcoal)]">Ship the migration.</span>
        </h1>
        <p className="mt-12 max-w-[640px] text-[18px] leading-[1.55] text-[var(--color-body)]">
          A read-only Postgres analyzer with three readings —{" "}
          <span className="text-[var(--color-ink)]">formal normalization</span>,{" "}
          <span className="text-[var(--color-ink)]">deterministic linter</span>, and{" "}
          <span className="text-[var(--color-ink)]">Claude Opus 4.7</span> — exporting
          clean migrations into Alembic, Flyway, Prisma, Drizzle, or raw SQL.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/projects">
            <Button variant="primary">Open Schema Studio</Button>
          </Link>
          <Link href={"/sign-in" as Route}>
            <Button variant="outline">Sign in</Button>
          </Link>
          <span className="ml-2 font-mono text-[12px] text-[var(--color-mute)]">
            Postgres only · zero database credentials · 14-day trial
          </span>
        </div>
      </section>

      {/* ─────────── Problem framing ─────────── */}
      <section className="border-t border-[var(--color-hairline)]">
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
            The debt nobody owns
          </p>
          <h2 className="mt-4 max-w-[920px] font-display text-[68px] leading-[1.02] tracking-[-0.035em]">
            Every Postgres database accumulates the{" "}
            <span className="italic text-[var(--color-charcoal)]">
              same five mistakes.
            </span>
          </h2>
          <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {[
              {
                label: "01",
                title: "Denormalized customer columns on orders.",
                body: "Customer name, email, phone copied across every order row. The orders table is now 14 columns wide and three of them are stale.",
              },
              {
                label: "02",
                title: "Foreign keys without indexes.",
                body: "Cascade deletes scan the whole child table. Joins to the parent are seq-scans. Postgres won't tell you — pg_stat_user_indexes will, eventually.",
              },
              {
                label: "03",
                title: "Identity that should've been a UUID.",
                body: "Or the other way around. The choice was made when the table was empty; it's load-bearing now.",
              },
              {
                label: "04",
                title: "Orphan tables.",
                body: "Nobody references them. Nobody dares delete them. They show up in every backup.",
              },
              {
                label: "05",
                title: "Schemas that drifted from the docs.",
                body: "The schema file in the repo is from last year. Production has six extra columns and a comment that says \"TODO: rename\".",
              },
              {
                label: "—",
                title: "And nobody owns finding them.",
                body: "Most teams discover these at 2am, in production, in a Slack thread that starts with \"we have a problem.\"",
                accent: true,
              },
            ].map((row) => (
              <div key={row.label} className="flex gap-5">
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
                  {row.label}
                </span>
                <div>
                  <p
                    className={`font-display text-[24px] leading-[1.15] tracking-[-0.015em] ${
                      row.accent
                        ? "text-[var(--color-accent-orange)]"
                        : "text-[var(--color-ink)]"
                    }`}
                  >
                    {row.title}
                  </p>
                  <p className="mt-2 text-[14.5px] leading-[1.6] text-[var(--color-charcoal)]">
                    {row.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────── Three readings ─────────── */}
      <section
        id="how"
        className="relative isolate border-t border-[var(--color-hairline)]"
      >
        <Glow color="orange" />
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
            How it reads your schema
          </p>
          <h2 className="mt-4 max-w-[840px] font-display text-[60px] leading-[1.05] tracking-[-0.03em]">
            Three readings.{" "}
            <span className="italic text-[var(--color-charcoal)]">One verdict.</span>
          </h2>
          <p className="mt-6 max-w-[640px] text-[16.5px] leading-[1.6] text-[var(--color-body)]">
            Each schema gets read three independent ways. When all three agree,
            the score drops fast. When they disagree, you see the conflict — and
            decide.
          </p>

          <div className="mt-16 grid gap-5 md:grid-cols-3">
            {[
              {
                chapter: "I",
                title: "Formal normalization",
                body: "Heuristic functional-dependency inference, then 2NF / 3NF / BCNF checkers. The math — applied to the actual shape of your schema, not a textbook example.",
                meta: "Deterministic · explainable",
              },
              {
                chapter: "II",
                title: "Deterministic linter",
                body: "Ten rules borrowed from pg_lint, schemaspy, azimutt, and bytebase — plus our own. Missing PKs, unindexed FKs, naming inconsistency, wide tables. Same answer every run.",
                meta: "Rule-based · reproducible",
              },
              {
                chapter: "III",
                title: "Claude critique",
                body: "Opus 4.7 reviews the whole schema for things the rules don't see — design choices, framework smells, future scaling risks. Confidence labels on every finding.",
                meta: "AI · probabilistic",
              },
            ].map((c) => (
              <div
                key={c.title}
                className="flex flex-col rounded-[14px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] p-8"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
                  Chapter {c.chapter}
                </span>
                <p className="mt-4 font-display text-[26px] leading-[1.15] tracking-[-0.015em] text-[var(--color-ink)]">
                  {c.title}
                </p>
                <p className="mt-3 grow text-[14px] leading-[1.6] text-[var(--color-charcoal)]">
                  {c.body}
                </p>
                <p className="mt-6 font-mono text-[11px] text-[var(--color-ash)]">
                  {c.meta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────── Canvas showcase ─────────── */}
      <section className="border-t border-[var(--color-hairline)]">
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
                The canvas
              </p>
              <h2 className="mt-4 font-display text-[56px] leading-[1.0] tracking-[-0.03em]">
                A canvas you actually{" "}
                <span className="italic text-[var(--color-charcoal)]">
                  want to look at.
                </span>
              </h2>
              <p className="mt-6 max-w-[440px] text-[15.5px] leading-[1.6] text-[var(--color-body)]">
                Auto-layouted with ELK. Foreign-key edges anchor to specific
                column rows. Glyphs for primary key, identity, unique, nullable
                and non-nullable. Click any table in the side panel and the
                viewport flies to it.
              </p>
              <ul className="mt-8 space-y-2.5 font-mono text-[12px] text-[var(--color-ash)]">
                <li>· Per-column foreign-key handles (not table-to-table)</li>
                <li>· Auto layout · Copy as SQL · PNG export</li>
                <li>· Linter findings highlighted in-line</li>
                <li>· Orphan tables · flagged · clean — all visible</li>
              </ul>
            </div>
            <CanvasMock />
          </div>
        </div>
      </section>

      {/* ─────────── Findings narrative ─────────── */}
      <section className="border-t border-[var(--color-hairline)] bg-[var(--color-surface-card)]/30">
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <ScoreMock />
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
                Findings, scored
              </p>
              <h2 className="mt-4 font-display text-[56px] leading-[1.0] tracking-[-0.03em]">
                Every finding has a{" "}
                <span className="italic text-[var(--color-charcoal)]">
                  source, a severity, and a fix.
                </span>
              </h2>
              <p className="mt-6 max-w-[480px] text-[15.5px] leading-[1.6] text-[var(--color-body)]">
                We merge across the three readings into a single bucketed list
                so the same issue from three sources doesn't pollute your
                inbox. A schema score comes out the other side, with a letter
                grade and a clear penalty breakdown.
              </p>
              <p className="mt-8 max-w-[480px] text-[14px] leading-[1.6] text-[var(--color-charcoal)]">
                Want to argue with a finding? Open it, ask Claude a follow-up
                in the same drawer. Streaming responses, schema context
                pre-cached.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── Migrations narrative ─────────── */}
      <section className="border-t border-[var(--color-hairline)]">
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
            Hand-off, never hand-in
          </p>
          <h2 className="mt-4 max-w-[920px] font-display text-[60px] leading-[1.02] tracking-[-0.03em]">
            Drafted migrations. Your tooling.{" "}
            <span className="italic text-[var(--color-charcoal)]">Your call.</span>
          </h2>

          <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <p className="max-w-[520px] text-[15.5px] leading-[1.6] text-[var(--color-body)]">
                Every finding can be exported as a migration draft. Pick a
                target framework and we hand you a folder of files — with
                safety classification, lock estimates, and a PR body that
                explains the change to your reviewer.
              </p>
              <div className="mt-8 flex flex-wrap gap-2">
                {["Alembic", "Flyway", "Prisma", "Drizzle", "Raw SQL"].map(
                  (f) => (
                    <span
                      key={f}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] px-3 py-1 font-mono text-[11.5px] text-[var(--color-ink)]"
                    >
                      <span className="inline-block h-1 w-1 rounded-full bg-[var(--color-accent-green)]" />
                      {f}
                    </span>
                  ),
                )}
              </div>
              <ul className="mt-8 space-y-3 text-[13.5px] leading-[1.5] text-[var(--color-charcoal)]">
                <li>
                  <span className="font-mono text-[var(--color-accent-orange)]">
                    destructive
                  </span>{" "}
                  · two-phase deploy recommended
                </li>
                <li>
                  <span className="font-mono text-[var(--color-accent-blue)]">
                    concurrent
                  </span>{" "}
                  · safe under load, runs outside a transaction
                </li>
                <li>
                  <span className="font-mono text-[var(--color-accent-yellow)]">
                    locking
                  </span>{" "}
                  · takes ACCESS EXCLUSIVE briefly — schedule it
                </li>
                <li>
                  <span className="font-mono text-[var(--color-accent-red)]">
                    irreversible
                  </span>{" "}
                  · restore from backup if you change your mind
                </li>
              </ul>
            </div>
            <CodeWindow language="sql" code={SAMPLE_MIGRATION} />
          </div>
        </div>
      </section>

      {/* ─────────── Zero-credentials ─────────── */}
      <section className="relative isolate border-t border-[var(--color-hairline)]">
        <Glow color="green" />
        <div className="mx-auto grid max-w-[1200px] gap-12 px-8 py-32 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
              The killer ingest path
            </p>
            <h2 className="mt-4 font-display text-[60px] leading-[1.0] tracking-[-0.03em]">
              Zero credentials.{" "}
              <span className="italic text-[var(--color-charcoal)]">Forever.</span>
            </h2>
            <p className="mt-6 max-w-[480px] text-[16px] leading-[1.55] text-[var(--color-body)]">
              Run one SQL block in your existing tool. Paste the JSON back. We
              get your schema; you keep your DSN. Sample-data mode is opt-in
              only and scrubbed in your browser before upload.
            </p>
            <ul className="mt-6 space-y-2 text-[13.5px] text-[var(--color-charcoal)]">
              <li>· The SQL is readable. Inspect it before running.</li>
              <li>· Outputs a single JSON column. No row data, ever.</li>
              <li>· Works in psql, pgAdmin, DataGrip, Supabase, Neon.</li>
            </ul>
          </div>
          <CodeWindow language="postgres" code={SAMPLE_SQL} />
        </div>
      </section>

      {/* ─────────── Security ─────────── */}
      <section
        id="security"
        className="border-t border-[var(--color-hairline)] bg-[var(--color-surface-card)]/30"
      >
        <div className="mx-auto max-w-[1200px] px-8 py-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
            Engineered to be untrusted
          </p>
          <h2 className="mt-4 max-w-[920px] font-display text-[60px] leading-[1.02] tracking-[-0.03em]">
            What we{" "}
            <span className="italic text-[var(--color-charcoal)]">never hold.</span>
          </h2>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Row data",
                body: "We read schema metadata. Tables, columns, types, constraints. Never a row. Never a value from a row.",
              },
              {
                title: "Database credentials",
                body: "No DSN, no password, no read-only role in our database. The ingest path runs in your tooling and emits JSON.",
              },
              {
                title: "Write access",
                body: "We never auto-apply a migration. We never connect to your database. Every export is a file you run yourself.",
              },
            ].map((c) => (
              <div
                key={c.title}
                className="rounded-[14px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] p-8"
              >
                <p className="font-display text-[26px] leading-[1.15] tracking-[-0.015em] text-[var(--color-ink)]">
                  {c.title}
                </p>
                <p className="mt-3 text-[14px] leading-[1.6] text-[var(--color-charcoal)]">
                  {c.body}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-12 max-w-[720px] text-[13.5px] leading-[1.65] text-[var(--color-ash)]">
            Snapshots are content-addressed and stored encrypted at rest.
            Anthropic keys are rotated quarterly. Logging excludes paste-text
            bodies. Read the full{" "}
            <a
              href="https://github.com/anthropics/claude-code"
              className="underline decoration-[var(--color-stone)] underline-offset-4 hover:text-[var(--color-ink)]"
            >
              threat model
            </a>{" "}
            for the complete invariant list.
          </p>
        </div>
      </section>

      {/* ─────────── Final CTA ─────────── */}
      <section className="border-t border-[var(--color-hairline)]">
        <div className="mx-auto max-w-[1100px] px-8 py-40 text-center">
          <h2 className="font-display text-[80px] leading-[0.98] tracking-[-0.035em]">
            Built for hand-off.
            <br />
            <span className="italic text-[var(--color-charcoal)]">
              Never auto-apply.
            </span>
          </h2>
          <p className="mx-auto mt-8 max-w-[560px] text-[17px] leading-[1.55] text-[var(--color-body)]">
            Every migration draft exports cleanly into the tool you already
            use. You run them, you review them, you ship.
          </p>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            <Link href="/projects">
              <Button variant="primary">Open Schema Studio</Button>
            </Link>
            <Link href={"/sign-in" as Route}>
              <Button variant="outline">Sign in</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────── Footer ─────────── */}
      <footer className="border-t border-[var(--color-hairline)] py-14">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-3 w-3 bg-[var(--color-ink)]" />
            <span className="font-display text-[15px] text-[var(--color-ink)]">
              Schema Studio
            </span>
            <span className="font-mono text-[11px] text-[var(--color-ash)]">
              · Read-only by design
            </span>
          </div>
          <div className="flex flex-wrap gap-5 text-[12.5px] text-[var(--color-ash)]">
            <Link href="/pricing" className="hover:text-[var(--color-ink)]">
              Pricing
            </Link>
            <Link href={"/sign-in" as Route} className="hover:text-[var(--color-ink)]">
              Sign in
            </Link>
            <a href="#how" className="hover:text-[var(--color-ink)]">
              How it works
            </a>
            <a href="#security" className="hover:text-[var(--color-ink)]">
              Security
            </a>
          </div>
          <p className="font-mono text-[11px] text-[var(--color-ash)]">
            © 2026 Schema Studio
          </p>
        </div>
      </footer>
    </main>
  );
}

/* ────────────────────────────────────────────────────────────
 * Visual mocks — hand-built, no live data, no React Flow.
 * Purpose: hint at the real canvas / score card without
 * shipping a full simulation. Static markup, no client JS.
 * ────────────────────────────────────────────────────────── */

function CanvasMock() {
  return (
    <div
      className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-deep)]"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px)",
        backgroundSize: "16px 16px",
      }}
    >
      {/* Toolbar */}
      <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/90 px-2 py-1 font-mono text-[10px] text-[var(--color-charcoal)] backdrop-blur">
        <span>☰ Tables</span>
        <span className="mx-1 text-[var(--color-stone)]">·</span>
        <span>Auto layout</span>
        <span className="mx-1 text-[var(--color-stone)]">·</span>
        <span>Copy as SQL</span>
        <span className="mx-1 text-[var(--color-stone)]">·</span>
        <span>PNG</span>
      </div>

      {/* FK edges */}
      <svg
        viewBox="0 0 800 500"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <marker
            id="cm-arrow-blue"
            viewBox="0 0 6 6"
            refX="5"
            refY="3"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 L6 3 L0 6 z" fill="rgba(59,158,255,0.6)" />
          </marker>
        </defs>
        <path
          d="M 220 200 C 320 200, 320 270, 420 270"
          stroke="rgba(59,158,255,0.5)"
          strokeWidth={1.5}
          fill="none"
          markerEnd="url(#cm-arrow-blue)"
        />
        <path
          d="M 580 200 C 520 200, 520 295, 460 295"
          stroke="rgba(59,158,255,0.5)"
          strokeWidth={1.5}
          fill="none"
          markerEnd="url(#cm-arrow-blue)"
        />
      </svg>

      {/* Table cards */}
      <MockTableCard
        title="users"
        pill="public"
        rows={[
          { key: "pk", glyph: "◇", name: "id", type: "uuid", color: "yellow" },
          { glyph: "◆", name: "email", type: "varchar", extra: "≈" },
          { glyph: "◆", name: "name", type: "text" },
        ]}
        style={{ top: "13%", left: "5%", width: "22%" }}
      />
      <MockTableCard
        title="orders"
        pill="flagged"
        flagged
        rows={[
          { key: "pk", glyph: "◇", name: "id", type: "uuid", color: "yellow" },
          { glyph: "→", name: "user_id", type: "uuid", color: "blue" },
          { glyph: "◆", name: "customer_email", type: "varchar", flagged: true },
          { glyph: "◆", name: "customer_name", type: "text", flagged: true },
          { glyph: "◆", name: "total_cents", type: "integer" },
        ]}
        style={{ top: "32%", left: "44%", width: "26%" }}
      />
      <MockTableCard
        title="audit_log"
        pill="public"
        rows={[
          { key: "pk", glyph: "◆", name: "id", type: "bigint", extra: "#" },
          { glyph: "◆", name: "message", type: "text" },
        ]}
        style={{ top: "12%", right: "5%", width: "22%" }}
      />

      {/* Legend */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/85 px-3 py-1 font-mono text-[10px] text-[var(--color-charcoal)] backdrop-blur">
        <span className="text-[var(--color-accent-yellow)]">◇</span> PK ·{" "}
        <span className="text-[var(--color-accent-blue)]">→</span> FK ·{" "}
        <span>#</span> identity · <span>≈</span> unique · ◆ non-null
      </div>
    </div>
  );
}

function MockTableCard({
  title,
  pill,
  rows,
  flagged,
  style,
}: {
  title: string;
  pill: string;
  rows: {
    glyph: string;
    name: string;
    type: string;
    color?: "yellow" | "blue";
    flagged?: boolean;
    extra?: string;
    key?: string;
  }[];
  flagged?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`absolute overflow-hidden rounded-[10px] border bg-[var(--color-surface-card)] ${
        flagged
          ? "border-[rgba(255,128,31,0.45)]"
          : "border-[var(--color-hairline-strong)]"
      }`}
      style={style}
    >
      <div className="flex items-center justify-between border-b border-[var(--color-hairline)] px-3 py-2 font-mono text-[11px] text-[var(--color-ink)]">
        <span>{title}</span>
        <span
          className={`rounded-full border px-1.5 py-0 font-mono text-[9px] uppercase tracking-[0.06em] ${
            flagged
              ? "border-[rgba(255,128,31,0.4)] text-[var(--color-accent-orange)]"
              : "border-[var(--color-hairline)] text-[var(--color-mute)]"
          }`}
        >
          {pill}
        </span>
      </div>
      <div className="font-mono text-[10.5px]">
        {rows.map((r, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 border-b border-[var(--color-divider-soft)] px-3 py-[5px] last:border-b-0 ${
              r.flagged
                ? "border-l-2 border-l-[var(--color-accent-orange)] bg-[rgba(255,128,31,0.05)] pl-[10px] text-[var(--color-accent-orange)]"
                : ""
            }`}
          >
            <span
              className={`w-3 shrink-0 ${
                r.color === "yellow"
                  ? "text-[var(--color-accent-yellow)]"
                  : r.color === "blue"
                    ? "text-[var(--color-accent-blue)]"
                    : "text-[var(--color-ash)]"
              }`}
            >
              {r.glyph}
            </span>
            <span
              className={`flex-1 truncate ${
                r.flagged ? "" : "text-[var(--color-body)]"
              }`}
            >
              {r.name}
            </span>
            {r.extra && (
              <span className="text-[var(--color-ash)]">{r.extra}</span>
            )}
            <span className="text-[var(--color-ash)]">{r.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScoreMock() {
  return (
    <div className="rounded-[14px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] p-8">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
        Schema score
      </p>
      <div className="mt-3 flex items-end gap-4">
        <span className="font-display text-[68px] leading-none text-[var(--color-ink)]">
          72
        </span>
        <span className="mb-2 font-display text-[26px] text-[var(--color-accent-orange)]">
          C
        </span>
      </div>
      <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
        <div
          className="h-full rounded-full bg-[var(--color-accent-orange)]"
          style={{ width: "72%" }}
        />
      </div>
      <p className="mt-2 font-mono text-[11px] text-[var(--color-ash)]">
        −18 critical · −8 warning · −2 info
      </p>

      <ul className="mt-8 space-y-3">
        {[
          {
            chapter: "I",
            src: "Normalizer",
            tone: "var(--color-accent-orange)",
            title: "orders.customer_* is 3NF violation",
            sev: "critical",
          },
          {
            chapter: "II",
            src: "Linter",
            tone: "var(--color-accent-blue)",
            title: "orders.user_id missing supporting index",
            sev: "warning",
          },
          {
            chapter: "III",
            src: "Claude",
            tone: "var(--color-accent-green)",
            title: "orders.status should be an enum",
            sev: "info",
          },
        ].map((f) => (
          <li
            key={f.title}
            className="flex items-center gap-3 rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)] px-3 py-2.5"
          >
            <span
              className="font-mono text-[10px]"
              style={{ color: f.tone }}
            >
              {f.src}
            </span>
            <span className="flex-1 truncate font-mono text-[12px] text-[var(--color-ink)]">
              {f.title}
            </span>
            <span className="rounded-full border border-[var(--color-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--color-charcoal)]">
              {f.sev}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
