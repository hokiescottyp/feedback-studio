import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getRequestUser } from "@/lib/get-request-user";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import { toComment, DocData } from "@/lib/comment-record";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");
  const path = searchParams.get("path");
  const ref = searchParams.get("ref") ?? "HEAD";
  const fileSha = searchParams.get("fileSha") ?? null;
  const hasEmbeddedComments = searchParams.get("hasEmbeddedComments") === "true";

  if (!repo || !path) {
    return NextResponse.json({ error: "repo and path are required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const documentId = makeDocumentId(parsed.owner, parsed.name, path, ref);
  const docRef = adminDb.collection("documents").doc(documentId);

  let storedFileSha: string | null = null;

  if (fileSha) {
    const docSnap = await docRef.get();
    storedFileSha = docSnap.exists ? ((docSnap.data()?.fileSha as string | null) ?? null) : null;

    if (storedFileSha && storedFileSha !== fileSha) {
      if (hasEmbeddedComments) {
        // SHA changed but the REVIEW COMMENTS section is still present —
        // the client will call /api/comments/reconcile to sync.
        // Just return current comments; do NOT update storedFileSha here.
      } else {
        // Section was removed (skill processed the file) — clear stale comments.
        const staleSnapshot = await docRef.collection("comments").get();
        if (!staleSnapshot.empty) {
          const batch = adminDb.batch();
          staleSnapshot.docs.forEach((d: { id: string }) =>
            batch.delete(docRef.collection("comments").doc(d.id))
          );
          await batch.commit();
        }
        await docRef.set({ fileSha }, { merge: true });
        return NextResponse.json({ comments: [], documentId, storedFileSha: fileSha });
      }
    }

    // Record SHA on first view (no prior SHA stored)
    if (!storedFileSha && docSnap.exists) {
      await docRef.set({ fileSha }, { merge: true });
      storedFileSha = fileSha;
    }
  }

  const commentsRef = docRef.collection("comments");
  const snapshot = await commentsRef.orderBy("createdAt", "asc").get();
  const comments = snapshot.docs.map((d: { id: string; data: () => DocData }) =>
    toComment(d.id, d.data())
  );

  return NextResponse.json({ comments, documentId, storedFileSha });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getRequestUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { repo, path, ref = "HEAD", anchorText, anchorBefore, anchorAfter, commentBody, parentId } =
      body;

    if (!repo || !path || !commentBody?.trim()) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const parsed = parseRepoParam(repo);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
    }

    const documentId = makeDocumentId(parsed.owner, parsed.name, path, ref);

    // Ensure the document record exists
    const docRef = adminDb.collection("documents").doc(documentId);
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

    // Create the comment
    const commentRef = await docRef.collection("comments").add({
      documentId,
      authorName: user.displayName,
      authorAvatar: user.avatarUrl,
      authorUid: user.uid,
      anchorText: anchorText ?? "",
      anchorBefore: anchorBefore ?? "",
      anchorAfter: anchorAfter ?? "",
      body: commentBody.trim(),
      parentId: parentId ?? null,
      resolved: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await commentRef.get();
    return NextResponse.json(
      { comment: toComment(commentRef.id, created.data()! as DocData) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/comments error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
