import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getRequestUser } from "@/lib/get-request-user";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import type { Comment } from "@/types";

type DocData = Record<string, unknown>;

function toISOString(v: unknown): string {
  if (v && typeof v === "object" && "toDate" in v && typeof (v as { toDate: () => Date }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function toComment(id: string, data: DocData): Comment {
  const createdAt = toISOString(data.createdAt);
  const updatedAt = toISOString(data.updatedAt);

  return {
    id,
    documentId: data.documentId as string,
    authorName: data.authorName as string,
    authorAvatar: (data.authorAvatar as string) ?? null,
    authorUid: data.authorUid as string,
    anchorText: data.anchorText as string,
    anchorBefore: data.anchorBefore as string,
    anchorAfter: data.anchorAfter as string,
    body: data.body as string,
    parentId: (data.parentId as string) ?? null,
    resolved: (data.resolved as boolean) ?? false,
    createdAt,
    updatedAt,
  };
}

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

  // If the caller supplies a fileSha and it differs from the stored one,
  // the file has changed since comments were written (e.g. skill applied feedback).
  // Delete all comments so the fresh version starts with a clean slate.
  if (fileSha) {
    const docSnap = await docRef.get();
    const storedSha = docSnap.exists ? (docSnap.data()?.fileSha as string | null) : null;
    if (storedSha && storedSha !== fileSha) {
      if (hasEmbeddedComments) {
        // File was manually edited but still has the REVIEW COMMENTS section —
        // preserve existing DB comments and just update the stored SHA.
        await docRef.set({ fileSha }, { merge: true });
      } else {
        // Section was removed (e.g. skill applied feedback) — clear stale comments.
        const staleSnapshot = await docRef.collection("comments").get();
        if (!staleSnapshot.empty) {
          const batch = adminDb.batch();
          staleSnapshot.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
        await docRef.set({ fileSha }, { merge: true });
        return NextResponse.json({ comments: [], documentId });
      }
    }
    // Record SHA if not yet stored
    if (!storedSha && docSnap.exists) {
      await docRef.set({ fileSha }, { merge: true });
    }
  }

  const commentsRef = docRef.collection("comments");
  const snapshot = await commentsRef.orderBy("createdAt", "asc").get();
  const comments = snapshot.docs.map((d: { id: string; data: () => DocData }) =>
    toComment(d.id, d.data())
  );

  return NextResponse.json({ comments, documentId });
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
      { comment: toComment(commentRef.id, created.data()!) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/comments error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
