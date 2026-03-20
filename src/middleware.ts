import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// No hard redirect for /review — allow view-only access without auth.
// The review page itself handles the name-entry modal.
// This middleware is a placeholder for future route protection if needed.

export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/review/:path*"],
};
