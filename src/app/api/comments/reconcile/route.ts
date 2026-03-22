import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import { toComment, DocData } from "@/lib/comment-record";
import type { EmbeddedComment } from "@/lib/parse-embedded-comments";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { repo, path, ref = "HEAD", fileSha, embeddedComments } = body as {
      repo: string;
      path: string;
      ref?: string;
      fileSha: string;
      embeddedComments: EmbeddedComment[];
    };

    if (!repo || !path || !fileSha || !Array.isArray(embeddedComments)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const parsed = parseRepoParam(repo);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
    }

    const documentId = makeDocumentId(parsed.owner, parsed.name, path, ref);
    const docRef = adminDb.collection("documents").doc(documentId);

    // Idempotency: skip reconcile if SHA already matches stored
    const docSnap = await docRef.get();
    const storedSha = docSnap.exists ? (docSnap.data()?.fileSha as string | null) : null;
    if (storedSha === fileSha) {
      const snapshot = await docRef.collection("comments").orderBy("createdAt", "asc").get();
      return NextResponse.json({
        comments: snapshot.docs.map((d: { id: string; data: () => DocData }) => toComment(d.id, d.data())),
        documentId,
      });
    }

    // Fetch existing DB comments
    const existingSnapshot = await docRef.collection("comments").get();
    const existing = existingSnapshot.docs.map((d: { id: string; data: () => DocData }) => {
      const data = d.data();
      return {
        id: d.id,
        authorName: data.authorName as string,
        anchorText: data.anchorText as string,
        body: data.body as string,
      };
    });

    const batch = adminDb.batch();
    const matchedEmbeddedIndices = new Set<number>();

    for (const dbComment of existing) {
      // Match by authorName + anchorText. If multiple comments share the same
      // author+anchor, also check createdAt (ISO string comparison).
      const idx = embeddedComments.findIndex((e, i) => {
        if (matchedEmbeddedIndices.has(i)) return false;
        if (e.authorName !== dbComment.authorName) return false;
        if (e.anchorText !== dbComment.anchorText) return false;
        return true;
      });

      if (idx === -1) {
        // No longer in the embedded section — remove from DB
        batch.delete(docRef.collection("comments").doc(dbComment.id as string));
      } else {
        matchedEmbeddedIndices.add(idx);
        // Update body if it changed
        if (embeddedComments[idx].body !== dbComment.body) {
          batch.update(docRef.collection("comments").doc(dbComment.id as string), {
            body: embeddedComments[idx].body,
            updatedAt: new Date(),
          });
        }
      }
    }

    // Add embedded comments that had no DB match
    for (let i = 0; i < embeddedComments.length; i++) {
      if (matchedEmbeddedIndices.has(i)) continue;
      const e = embeddedComments[i];
      const newRef = docRef.collection("comments").doc();
      const createdAt = (() => {
        const d = new Date(e.createdAt);
        return isNaN(d.getTime()) ? new Date() : d;
      })();
      batch.set(newRef, {
        documentId,
        authorName: e.authorName,
        authorAvatar: null,
        authorUid: `imported:${e.authorName}`,
        anchorText: e.anchorText,
        anchorBefore: "",
        anchorAfter: "",
        body: e.body,
        parentId: null,
        resolved: false,
        createdAt,
        updatedAt: new Date(),
      });
    }

    // Update stored SHA
    const docUpdate = { fileSha };
    if (!docSnap.exists) {
      batch.set(docRef, {
        repoOwner: parsed.owner,
        repoName: parsed.name,
        filePath: path,
        ref,
        ...docUpdate,
        createdAt: new Date(),
      });
    } else {
      batch.update(docRef, docUpdate);
    }

    await batch.commit();

    const updated = await docRef.collection("comments").orderBy("createdAt", "asc").get();
    return NextResponse.json({
      comments: updated.docs.map((d: { id: string; data: () => DocData }) => toComment(d.id, d.data())),
      documentId,
    });
  } catch (err) {
    console.error("POST /api/comments/reconcile error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
