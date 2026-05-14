import { NextResponse, type NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/projects(.*)",
  "/api/ingest(.*)",
  "/api/analyze(.*)",
  "/api/ai/(.*)",
  "/api/export(.*)",
]);

function isClerkConfigured() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  return /^pk_(test|live)_[A-Za-z0-9+/=]{8,}$/.test(key);
}

function isProduction() {
  return (
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV)
  );
}

const clerk = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export default function middleware(req: NextRequest) {
  if (!isClerkConfigured()) {
    // Fail closed in production. Dev/preview/test get a passthrough.
    if (isProduction() && isProtectedRoute(req)) {
      return new NextResponse("Auth not configured", { status: 503 });
    }
    return NextResponse.next();
  }
  return clerk(req, { waitUntil: () => {} } as never);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
