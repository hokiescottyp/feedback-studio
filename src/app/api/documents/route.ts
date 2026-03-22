import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { makeOctokit } from "@/lib/octokit";
import { parseRepoParam } from "@/lib/document-id";

// Simple in-memory cache: key → { content, sha, fetchedAt }
const cache = new Map<string, { content: string; sha: string; fetchedAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");
  const path = searchParams.get("path");
  const ref = searchParams.get("ref") ?? "HEAD";

  if (!repo || !path) {
    return NextResponse.json({ error: "repo and path are required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo format. Use owner/name" }, { status: 400 });
  }

  const cacheKey = `${repo}:${path}:${ref}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json({ content: cached.content, sha: cached.sha });
  }

  const session = await getServerSession(authOptions);
  // Fall back to a server-side PAT so shared links work for private repos
  const token = session?.accessToken ?? process.env.GITHUB_SERVER_TOKEN;
  const octokit = makeOctokit(token);

  try {
    const { data } = await octokit.repos.getContent({
      owner: parsed.owner,
      repo: parsed.name,
      path,
      ref,
    });

    if (Array.isArray(data) || data.type !== "file") {
      return NextResponse.json({ error: "Path is not a file" }, { status: 400 });
    }

    const content = Buffer.from(data.content, "base64").toString("utf-8");
    cache.set(cacheKey, { content, sha: data.sha, fetchedAt: Date.now() });

    return NextResponse.json({ content, sha: data.sha });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 404) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    if (status === 401 || status === 403) {
      return NextResponse.json(
        { error: "Not authorized. Sign in with GitHub to access private repos." },
        { status: 403 }
      );
    }
    console.error("GitHub fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch file" }, { status: 500 });
  }
}
