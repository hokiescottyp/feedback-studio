import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyReviewerToken, REVIEWER_COOKIE } from "@/lib/reviewer-session";

export async function GET() {
  const cookieStore = cookies();
  const token = cookieStore.get(REVIEWER_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ displayName: null }, { status: 200 });
  }
  const session = await verifyReviewerToken(token);
  if (!session) {
    return NextResponse.json({ displayName: null }, { status: 200 });
  }
  return NextResponse.json({ uid: session.uid, displayName: session.displayName });
}
