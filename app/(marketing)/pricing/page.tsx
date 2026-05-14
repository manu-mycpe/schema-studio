import Link from "next/link";
import { Button } from "@/features/shared/ui/Button";
import { Glow } from "@/features/shared/components/Glow";

type Tier = {
  name: string;
  price: string;
  blurb: string;
  features: string[];
  cta: string;
  featured?: boolean;
};

const TIERS: Tier[] = [
  {
    name: "Solo",
    price: "Free",
    blurb: "Personal projects and small side-products.",
    features: [
      "1 project, 5 snapshots / month",
      "All linter + normalizer findings",
      "100 AI analyses / month (Claude Opus 4.7)",
      "Raw SQL export",
    ],
    cta: "Start free",
  },
  {
    name: "Team",
    price: "$24",
    blurb: "Per workspace · per month. For shipping teams.",
    features: [
      "Unlimited projects + snapshots",
      "1,000 AI analyses / month",
      "All exporters (Alembic, Prisma, Flyway, Drizzle)",
      "Snapshot diff + read-only share links",
      "Priority Claude routing",
    ],
    cta: "Start 14-day trial",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    blurb: "SSO, audit logs, regional hosting, BAA.",
    features: [
      "Everything in Team",
      "SAML SSO + SCIM",
      "BYO Anthropic key (zero AI markup)",
      "BYO region (EU / US / your VPC)",
      "Audit log export",
      "SLAs and dedicated support",
    ],
    cta: "Talk to us",
  },
];

export default function PricingPage() {
  return (
    <main className="relative isolate">
      <Glow color="orange" />
      <section className="mx-auto max-w-[1200px] px-8 pt-24 pb-24">
        <p className="mb-6 inline-block rounded-full border border-[var(--color-hairline)] bg-[var(--color-surface-card)] px-3 py-1 text-[12px] text-[var(--color-charcoal)]">
          Pricing · simple
        </p>
        <h1 className="font-display text-[72px] leading-[1.0] tracking-[-0.04em]">
          Pay for clarity,{" "}
          <span className="italic text-[var(--color-charcoal)]">not for SQL.</span>
        </h1>
        <p className="mt-6 max-w-[600px] text-[17px] leading-[1.55] text-[var(--color-body)]">
          Schema Studio never writes to your database. The whole price is for
          read-only analysis, the AI critique, and the hand-off into your
          existing migration tooling. No infrastructure to host.
        </p>

        <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-3">
          {TIERS.map((t) => (
            <article
              key={t.name}
              className={`flex flex-col rounded-[14px] border ${
                t.featured
                  ? "border-[var(--color-hairline-strong)] bg-[var(--color-surface-elevated)]"
                  : "border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]"
              } p-8`}
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-ash)]">
                {t.name}
              </p>
              <p className="mt-5 font-display text-[56px] leading-none tracking-[-0.025em] text-[var(--color-ink)]">
                {t.price}
                {t.price !== "Free" && t.price !== "Custom" && (
                  <span className="ml-2 font-sans text-[15px] text-[var(--color-charcoal)]">
                    /month
                  </span>
                )}
              </p>
              <p className="mt-4 text-[14px] leading-[1.55] text-[var(--color-charcoal)]">
                {t.blurb}
              </p>
              <ul className="mt-6 flex grow flex-col gap-3 text-[13.5px] text-[var(--color-body)]">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="mt-1 inline-block h-1 w-1 shrink-0 rounded-full bg-[var(--color-ink)]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Link href="/projects">
                  <Button
                    variant={t.featured ? "primary" : "outline"}
                    className="w-full"
                  >
                    {t.cta}
                  </Button>
                </Link>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-12 max-w-[700px] text-[13px] text-[var(--color-ash)]">
          Schema Studio is read-only. We never ask for write credentials,
          never run anything against your database, and never see row data.
          Cancel any time.
        </p>
      </section>
    </main>
  );
}
