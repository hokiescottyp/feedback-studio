import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { makeOctokit } from "@/lib/octokit";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1", 10);

  const octokit = makeOctokit(session.accessToken);

  try {
    const { data } = await octokit.repos.listForAuthenticatedUser({
      sort: "pushed",
      per_page: 50,
      page,
    });

    const repos = data.map((r) => ({
      fullName: r.full_name,
      description: r.description ?? null,
      private: r.private,
      defaultBranch: r.default_branch,
    }));

    return NextResponse.json({ repos });
  } catch (err) {
    console.error("GitHub repos error:", err);
    return NextResponse.json({ error: "Failed to fetch repos" }, { status: 500 });
  }
}
