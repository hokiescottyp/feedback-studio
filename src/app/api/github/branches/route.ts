import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { makeOctokit } from "@/lib/octokit";
import { parseRepoParam } from "@/lib/document-id";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");

  if (!repo) {
    return NextResponse.json({ error: "repo is required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo format" }, { status: 400 });
  }

  const octokit = makeOctokit(session.accessToken);

  try {
    const { data } = await octokit.repos.listBranches({
      owner: parsed.owner,
      repo: parsed.name,
      per_page: 100,
    });

    const branches = data.map((b) => b.name);
    return NextResponse.json({ branches });
  } catch (err) {
    console.error("GitHub branches error:", err);
    return NextResponse.json({ error: "Failed to fetch branches" }, { status: 500 });
  }
}
