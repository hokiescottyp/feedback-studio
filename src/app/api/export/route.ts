import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/get-request-user";
import { adminDb } from "@/lib/firebase-admin";
import { makeOctokit } from "@/lib/octokit";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import { makeProtoId } from "@/lib/prototype-id";
import { buildAnnotatedMarkdown } from "@/lib/exportFormat";
import { buildPinFeedbackMarkdown } from "@/lib/prototype-export";
import type { Comment } from "@/types";
import type { ExportOptions } from "@/types";
import type { PrototypeComment } from "@/types/prototype";
import { toISOString } from "@/lib/comment-record";

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user?.isGitHubUser || !user.accessToken) {
    return NextResponse.json(
      { error: "Sign in with GitHub to export" },
      { status: 401 }
    );
  }

  const options: ExportOptions & { fileType?: string } = await req.json();
  const { repo, path, ref = "HEAD", mode = "file", targetPath, fileType = "md" } = options;

  if (!repo || !path) {
    return NextResponse.json({ error: "repo and path are required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const octokit = makeOctokit(user.accessToken);

  if (fileType === "html") {
    // HTML prototype export: build pin feedback markdown and commit to feedback/
    const protoId = makeProtoId(parsed.owner, parsed.name, path, ref);
    const snapshot = await adminDb
      .collection("prototypes")
      .doc(protoId)
      .collection("comments")
      .orderBy("createdAt", "asc")
      .get();

    const comments: PrototypeComment[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        protoId: data.protoId as string,
        authorName: data.authorName as string,
        authorAvatar: (data.authorAvatar as string) ?? null,
        authorUid: data.authorUid as string,
        selector: data.selector as string,
        xPct: data.xPct as number,
        yPct: data.yPct as number,
        elementText: data.elementText as string | undefined,
        body: data.body as string,
        parentId: (data.parentId as string) ?? null,
        resolved: (data.resolved as boolean) ?? false,
        createdAt: toISOString(data.createdAt),
        updatedAt: toISOString(data.updatedAt),
      };
    });

    const feedbackContent = buildPinFeedbackMarkdown(comments, { filePath: path });
    const baseName = path.split("/").pop()?.replace(".html", "") ?? "prototype";
    const outputPath = targetPath ?? `feedback/${baseName}-feedback.md`;

    try {
      // Check if output file already exists (need its SHA to update)
      let existingSha: string | undefined;
      try {
        const { data: existing } = await octokit.repos.getContent({
          owner: parsed.owner,
          repo: parsed.name,
          path: outputPath,
          ref,
        });
        if (!Array.isArray(existing) && existing.type === "file") {
          existingSha = existing.sha;
        }
      } catch {
        // File doesn't exist yet — that's fine
      }

      const { data } = await octokit.repos.createOrUpdateFileContents({
        owner: parsed.owner,
        repo: parsed.name,
        path: outputPath,
        message: `Add prototype feedback [feedback-studio]`,
        content: Buffer.from(feedbackContent).toString("base64"),
        ...(existingSha ? { sha: existingSha } : {}),
        branch: ref === "HEAD" ? undefined : ref,
      });

      const htmlUrl = data.content?.html_url ?? `https://github.com/${repo}/blob/${ref}/${outputPath}`;
      return NextResponse.json({ ok: true, url: htmlUrl, path: outputPath });
    } catch (err) {
      console.error("GitHub write error (html export):", err);
      return NextResponse.json({ error: "Failed to write file to GitHub" }, { status: 502 });
    }
  } else {
    // Markdown export (existing behavior — untouched)

    // 1. Fetch current file content + SHA
    let originalContent: string;
    let currentSha: string;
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
      originalContent = Buffer.from(data.content, "base64").toString("utf-8");
      currentSha = data.sha;
    } catch {
      return NextResponse.json({ error: "Failed to fetch file from GitHub" }, { status: 502 });
    }

    // 2. Fetch comments from Firestore
    const documentId = makeDocumentId(parsed.owner, parsed.name, path, ref);
    const snapshot = await adminDb
      .collection("documents")
      .doc(documentId)
      .collection("comments")
      .orderBy("createdAt", "asc")
      .get();

    const comments: Comment[] = snapshot.docs.map((d: { id: string; data: () => Record<string, unknown> }) => {
      const data = d.data();
      return {
        id: d.id,
        documentId,
        authorName: data.authorName as string,
        authorAvatar: (data.authorAvatar as string) ?? null,
        authorUid: data.authorUid as string,
        anchorText: data.anchorText as string,
        anchorBefore: data.anchorBefore as string,
        anchorAfter: data.anchorAfter as string,
        body: data.body as string,
        parentId: (data.parentId as string) ?? null,
        resolved: (data.resolved as boolean) ?? false,
        createdAt: (data.createdAt as { toDate?: () => Date })?.toDate?.()?.toISOString() ?? new Date().toISOString(),
        updatedAt: (data.updatedAt as { toDate?: () => Date })?.toDate?.()?.toISOString() ?? new Date().toISOString(),
      };
    });

    // 3. Build annotated markdown
    const annotated = buildAnnotatedMarkdown(originalContent, comments);

    // 4. Determine output path — overwrite the original file so the PR diff is clean
    const basePath = path.replace(/\.md$/, "");
    const outputPath = targetPath ?? path;

    // 5. Write to GitHub
    if (mode === "file") {
      // Direct commit on the same branch
      try {
        // Check if output file already exists (need its SHA to update)
        let existingSha: string | undefined;
        try {
          const { data: existing } = await octokit.repos.getContent({
            owner: parsed.owner,
            repo: parsed.name,
            path: outputPath,
            ref,
          });
          if (!Array.isArray(existing) && existing.type === "file") {
            existingSha = existing.sha;
          }
        } catch {
          // File doesn't exist yet — that's fine
        }

        const { data } = await octokit.repos.createOrUpdateFileContents({
          owner: parsed.owner,
          repo: parsed.name,
          path: outputPath,
          message: `Add review comments [markdown-docs]`,
          content: Buffer.from(annotated).toString("base64"),
          ...(existingSha ? { sha: existingSha } : {}),
          branch: ref === "HEAD" ? undefined : ref,
        });

        const htmlUrl = data.content?.html_url ?? `https://github.com/${repo}/blob/${ref}/${outputPath}`;
        return NextResponse.json({ ok: true, url: htmlUrl, path: outputPath });
      } catch (err) {
        console.error("GitHub write error:", err);
        return NextResponse.json({ error: "Failed to write file to GitHub" }, { status: 502 });
      }
    }

    // PR mode
    const dateSuffix = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const branchName = `review/${basePath.split("/").pop()}-${dateSuffix}-${user.uid.slice(0, 6)}`;

    try {
      // Get default branch name (for fallback)
      const { data: repoData } = await octokit.repos.get({
        owner: parsed.owner,
        repo: parsed.name,
      });
      const defaultBranch = repoData.default_branch;

      // Branch off the ref the document is on so the file already exists
      // and the PR diff only shows the appended comments, not the whole file.
      const sourceBranch = ref === "HEAD" ? defaultBranch : ref;
      const { data: refData } = await octokit.git.getRef({
        owner: parsed.owner,
        repo: parsed.name,
        ref: `heads/${sourceBranch}`,
      });
      const baseSha = refData.object.sha;

      // Create branch
      await octokit.git.createRef({
        owner: parsed.owner,
        repo: parsed.name,
        ref: `refs/heads/${branchName}`,
        sha: baseSha,
      });

      // Commit annotated file (include SHA since we're updating the existing file)
      await octokit.repos.createOrUpdateFileContents({
        owner: parsed.owner,
        repo: parsed.name,
        path: outputPath,
        message: `Add review comments [markdown-docs]`,
        content: Buffer.from(annotated).toString("base64"),
        sha: currentSha,
        branch: branchName,
      });

      // Open PR targeting the source branch so the diff is clean
      const { data: pr } = await octokit.pulls.create({
        owner: parsed.owner,
        repo: parsed.name,
        title: `Review feedback: ${path}`,
        body: `This PR was created by [markdown-docs] and contains inline reviewer comments on \`${path}\`.\n\nFeed \`${outputPath}\` back to Claude Code to act on the feedback.`,
        head: branchName,
        base: sourceBranch,
      });

      return NextResponse.json({ ok: true, url: pr.html_url, path: outputPath });
    } catch (err) {
      console.error("GitHub PR error:", err);
      return NextResponse.json({ error: "Failed to create PR on GitHub" }, { status: 502 });
    }
  }
}
