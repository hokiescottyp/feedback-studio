import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { authOptions } from "@/lib/auth";
import { verifyReviewerToken, REVIEWER_COOKIE } from "@/lib/reviewer-session";
import type { RequestUser } from "@/types";

/**
 * Returns the authenticated user from either NextAuth session (developer)
 * or reviewer JWT cookie (non-GitHub reviewer). Returns null if unauthenticated.
 */
export async function getRequestUser(): Promise<RequestUser | null> {
  // 1. Check for NextAuth (GitHub) session first
  const session = await getServerSession(authOptions);
  if (session?.user) {
    return {
      uid: session.githubLogin,
      displayName: session.user.name ?? session.githubLogin,
      avatarUrl: session.user.image ?? null,
      isGitHubUser: true,
      accessToken: session.accessToken,
    };
  }

  // 2. Fall back to reviewer JWT cookie
  const cookieStore = cookies();
  const token = cookieStore.get(REVIEWER_COOKIE)?.value;
  if (token) {
    const reviewer = await verifyReviewerToken(token);
    if (reviewer) {
      return {
        uid: reviewer.uid,
        displayName: reviewer.displayName,
        avatarUrl: null,
        isGitHubUser: false,
      };
    }
  }

  return null;
}
