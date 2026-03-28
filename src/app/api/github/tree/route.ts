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
  const path = searchParams.get("path") ?? "";
  const ref = searchParams.get("ref") ?? "HEAD";

  if (!repo) {
    return NextResponse.json({ error: "repo is required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo format" }, { status: 400 });
  }

  const octokit = makeOctokit(session.accessToken);

  try {
    const { data } = await octokit.repos.getContent({
      owner: parsed.owner,
      repo: parsed.name,
      path,
      ref,
    });

    if (!Array.isArray(data)) {
      return NextResponse.json({ error: "Path is not a directory" }, { status: 400 });
    }

    const entries = data
      .filter((item) => item.type === "dir" || (item.type === "file" && (item.name.endsWith(".md") || item.name.endsWith(".html"))))
      .map((item) => ({
        name: item.name,
        path: item.path,
        type: item.type as "file" | "dir",
      }))
      .sort((a, b) => {
        // Dirs first, then files
        if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return NextResponse.json({ entries });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 404) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    console.error("GitHub tree error:", err);
    return NextResponse.json({ error: "Failed to fetch tree" }, { status: 500 });
  }
}
