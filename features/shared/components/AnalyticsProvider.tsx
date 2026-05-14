"use client";

import { useEffect } from "react";

/**
 * Lightweight analytics provider. PostHog + Sentry are loaded lazily
 * only if env keys are present AND the packages are installed.
 * Keeps local dev / tests fast and the build green without those deps.
 */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Use a runtime-built specifier so webpack cannot statically resolve
    // these optional packages at build time.
    const dynImport = (m: string) =>
      (new Function("m", "return import(m)") as (m: string) => Promise<unknown>)(m);

    const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (phKey) {
      dynImport("posthog-js")
        .then((mod) => {
          const posthog = (mod as { default: { init: (k: string, o: unknown) => void } })
            .default;
          posthog.init(phKey, {
            api_host:
              process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
            person_profiles: "identified_only",
          });
        })
        .catch(() => {});
    }
    const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (sentryDsn) {
      dynImport("@sentry/nextjs")
        .then((mod) => {
          const Sentry = mod as { init: (o: { dsn: string; tracesSampleRate: number }) => void };
          Sentry.init({ dsn: sentryDsn, tracesSampleRate: 0.1 });
        })
        .catch(() => {});
    }
  }, []);

  return <>{children}</>;
}
