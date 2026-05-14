"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { cn } from "@/lib/cn";
import { ConnectionStatus } from "./ConnectionStatus";

const TABS = [
  { href: "canvas", label: "Canvas" },
  { href: "solutions", label: "Solutions" },
  { href: "migrations", label: "Migrations" },
] as const;

export function NavBar({ projectId }: { projectId: string }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/90 backdrop-blur">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-6">
        {/* Logo + wordmark */}
        <Link
          href="/projects"
          className="flex items-center gap-2.5 text-[var(--color-ink)]"
        >
          <span className="grid h-[22px] w-[22px] place-items-center rounded-[5px] bg-[var(--color-ink)] text-[13px] font-semibold text-[var(--color-canvas)]">
            ◫
          </span>
          <span className="font-display text-[18px] leading-none">Schema</span>
          <span className="font-display text-[18px] leading-none text-[var(--color-charcoal)]">
            Studio
          </span>
        </Link>

        {/* Tab pills */}
        <nav className="flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-elevated)] p-1">
          {TABS.map((tab) => {
            const href = `/projects/${projectId}/${tab.href}` as const;
            const active = pathname?.startsWith(href);
            return (
              <Link
                key={tab.href}
                href={href}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-[var(--color-ink)] text-[var(--color-primary-on)]"
                    : "text-[var(--color-charcoal)] hover:text-[var(--color-ink)]",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-4">
          <ConnectionStatus status="live" label="Schema synced" />
          <UserSlot />
        </div>
      </div>
    </header>
  );
}

function UserSlot() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <span className="h-8 w-8 rounded-full border border-[var(--color-hairline)] bg-[var(--color-surface-card)]" />
    );
  }
  return <UserButton afterSignOutUrl="/" />;
}
