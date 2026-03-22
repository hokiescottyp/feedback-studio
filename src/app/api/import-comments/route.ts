import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import { parseEmbeddedComments } from "@/lib/importFormat";

export async function POST(req: NextRequest) {
  try {
    const { repo, path, ref = "HEAD", content } = await req.json();

    if (!repo || !path || typeof content !== "string") {
      return NextResponse.json({ error: "repo, path, and content are required" }, { status: 400 });
    }

    const parsed = parseRepoParam(repo);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
    }

    const embeddedComments = parseEmbeddedComments(content);
    if (embeddedComments.length === 0) {
      return NextResponse.json({ imported: 0 });
    }

    const documentId = makeDocumentId(parsed.owner, parsed.name, path, ref);
    const docRef = adminDb.collection("documents").doc(documentId);

    // Ensure document record exists
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      await docRef.set({
        repoOwner: parsed.owner,
        repoName: parsed.name,
        filePath: path,
        ref,
        fileSha: null,
        createdAt: new Date(),
      });
    }

    // Build dedup set from existing comments: "authorName::createdAtISO"
    const commentsRef = docRef.collection("comments");
    const existing = await commentsRef.orderBy("createdAt", "asc").get();
    const dedupKeys = new Set<string>();
    for (const doc of existing.docs) {
      const d = doc.data();
      const authorName = d.authorName as string;
      const createdAt =
        d.createdAt && typeof d.createdAt === "object" && "toDate" in d.createdAt
          ? (d.createdAt as { toDate: () => Date }).toDate().toISOString()
          : new Date().toISOString();
      dedupKeys.add(`${authorName}::${createdAt}`);
    }

    let imported = 0;

    for (const comment of embeddedComments) {
      const key = `${comment.authorName}::${comment.createdAt}`;
      if (dedupKeys.has(key)) continue;

      const createdAtDate = new Date(comment.createdAt);
      const parentRef = await commentsRef.add({
        documentId,
        authorName: comment.authorName,
        authorAvatar: null,
        authorUid: `imported::${comment.authorName}`,
        anchorText: comment.anchorText,
        anchorBefore: "",
        anchorAfter: "",
        body: comment.body,
        parentId: null,
        resolved: false,
        createdAt: isNaN(createdAtDate.getTime()) ? new Date() : createdAtDate,
        updatedAt: new Date(),
      });
      imported++;
      dedupKeys.add(key);

      for (const reply of comment.replies) {
        const replyKey = `${reply.authorName}::reply-of::${key}`;
        if (dedupKeys.has(replyKey)) continue;
        await commentsRef.add({
          documentId,
          authorName: reply.authorName,
          authorAvatar: null,
          authorUid: `imported::${reply.authorName}`,
          anchorText: "",
          anchorBefore: "",
          anchorAfter: "",
          body: reply.body,
          parentId: parentRef.id,
          resolved: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        dedupKeys.add(replyKey);
        imported++;
      }
    }

    return NextResponse.json({ imported });
  } catch (err) {
    console.error("POST /api/import-comments error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
