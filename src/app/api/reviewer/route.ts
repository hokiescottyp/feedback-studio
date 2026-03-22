import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { signReviewerToken, REVIEWER_COOKIE } from "@/lib/reviewer-session";

export async function POST(req: NextRequest) {
  try {
    const { displayName, idToken } = await req.json();

    if (!displayName?.trim()) {
      return NextResponse.json({ error: "displayName is required" }, { status: 400 });
    }
    if (!idToken) {
      return NextResponse.json({ error: "idToken is required" }, { status: 400 });
    }

    // Verify the Firebase anonymous auth token (ensures the client has a valid
    // Firebase session, but we don't use its uid — we derive a stable uid from
    // the display name so the same name always maps to the same identity).
    await adminAuth.verifyIdToken(idToken);
    const uid = `name:${displayName.trim().toLowerCase()}`;

    // Issue our own signed reviewer session cookie
    const token = await signReviewerToken({ uid, displayName: displayName.trim() });

    const res = NextResponse.json({ ok: true, uid, displayName: displayName.trim() });
    res.cookies.set(REVIEWER_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return res;
  } catch (err) {
    console.error("reviewer auth error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 401 });
  }
}
