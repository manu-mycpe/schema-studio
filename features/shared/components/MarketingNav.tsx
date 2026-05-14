"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-colors duration-300",
        scrolled
          ? "border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/80 backdrop-blur"
          : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-6 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-block h-3.5 w-3.5 bg-[var(--color-ink)]" />
          <span className="font-display text-[18px] leading-none tracking-[-0.01em] text-[var(--color-ink)]">
            Schema Studio
          </span>
          <span className="ml-1 rounded-full border border-[var(--color-hairline)] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--color-mute)]">
            alpha
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-[13px]">
          <Link
            href="/pricing"
            className="rounded-md px-3 py-1.5 text-[var(--color-charcoal)] transition-colors hover:bg-[var(--color-surface-card)] hover:text-[var(--color-ink)]"
          >
            Pricing
          </Link>
          <a
            href="#how"
            className="rounded-md px-3 py-1.5 text-[var(--color-charcoal)] transition-colors hover:bg-[var(--color-surface-card)] hover:text-[var(--color-ink)]"
          >
            How it works
          </a>
          <a
            href="#security"
            className="rounded-md px-3 py-1.5 text-[var(--color-charcoal)] transition-colors hover:bg-[var(--color-surface-card)] hover:text-[var(--color-ink)]"
          >
            Security
          </a>
          <Link
            href={"/sign-in" as Route}
            className="ml-2 rounded-md px-3 py-1.5 text-[var(--color-charcoal)] transition-colors hover:bg-[var(--color-surface-card)] hover:text-[var(--color-ink)]"
          >
            Sign in
          </Link>
          <Link
            href="/projects"
            className="ml-1 inline-flex h-8 items-center rounded-[8px] bg-[var(--color-primary)] px-3 font-medium text-[var(--color-primary-on)] transition-colors hover:bg-[var(--color-surface-light)]"
          >
            Open Studio
          </Link>
        </nav>
      </div>
    </header>
  );
}
