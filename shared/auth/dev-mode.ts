/**
 * Authentication-mode detection.
 *
 * Clerk is wired conditionally: when env keys are missing we fall back to
 * a "preview mode" in dev so the app can be exercised without setting up
 * Clerk + Neon. Preview mode never persists anything — schemas live in
 * the browser's sessionStorage only.
 *
 * In production, missing Clerk env is fatal (middleware returns 503).
 */

export function isClerkConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  return /^pk_(test|live)_[A-Za-z0-9+/=]{8,}$/.test(key);
}

export function isProduction(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV)
  );
}

/**
 * True when we're running in dev / preview without a configured Clerk.
 * API routes should short-circuit DB writes and return inline payloads
 * for the client to stash in sessionStorage.
 */
export function isPreviewMode(): boolean {
  return !isClerkConfigured() && !isProduction();
}
