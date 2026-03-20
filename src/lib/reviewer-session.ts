import { SignJWT, jwtVerify } from "jose";
import type { ReviewerSession } from "@/types";

const secret = new TextEncoder().encode(
  process.env.REVIEWER_JWT_SECRET ?? "dev-secret-change-me"
);

export const REVIEWER_COOKIE = "reviewer-session";

export async function signReviewerToken(session: ReviewerSession): Promise<string> {
  return new SignJWT({ uid: session.uid, displayName: session.displayName })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyReviewerToken(
  token: string
): Promise<ReviewerSession | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return {
      uid: payload.uid as string,
      displayName: payload.displayName as string,
    };
  } catch {
    return null;
  }
}
