import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getRequestUser } from "@/lib/get-request-user";
import { makeDocumentId, parseRepoParam } from "@/lib/document-id";
import { makeProtoId } from "@/lib/prototype-id";
import { toComment, DocData, toISOString } from "@/lib/comment-record";
import type { PrototypeComment } from "@/types/prototype";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");
  const path = searchParams.get("path");
  const ref = searchParams.get("ref") ?? "HEAD";
  const fileType = searchParams.get("fileType") ?? "md";

  if (!repo || !path) {
    return NextResponse.json({ error: "repo and path are required" }, { status: 400 });
  }

  const parsed = parseRepoParam(repo);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  if (fileType === "html") {
    // Prototype comments path
    const protoId = makeProtoId(parsed.owner, parsed.name, path, ref);
    const protoRef = adminDb.collection("prototypes").doc(protoId);
    const snapshot = await protoRef.collection("comments").orderBy("createdAt", "asc").get();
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
    return NextResponse.json({ comments, protoId });
  } else {
    // Markdown comments path (existing behavior — untouched)
    const fileSha = searchParams.get("fileSha") ?? null;
    const hasEmbeddedComments = searchParams.get("hasEmbeddedComments") === "true";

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
}

export async function POST(req: NextRequest) {
  try {
    const user = await getRequestUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { fileType = "md", repo, path, ref = "HEAD", commentBody, parentId } = body;

    if (!repo || !path || !commentBody?.trim()) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const parsed = parseRepoParam(repo);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
    }

    if (fileType === "html") {
      // Prototype comment
      const { selector, xPct, yPct, elementText, protoId } = body;

      if (!selector || xPct == null || yPct == null || !protoId) {
        return NextResponse.json({ error: "Missing required prototype fields" }, { status: 400 });
      }

      const protoRef = adminDb.collection("prototypes").doc(protoId);
      const protoSnap = await protoRef.get();
      if (!protoSnap.exists) {
        await protoRef.set({
          repoOwner: parsed.owner,
          repoName: parsed.name,
          filePath: path,
          ref,
          createdAt: new Date(),
        });
      }

      const commentRef = await protoRef.collection("comments").add({
        protoId,
        authorName: user.displayName,
        authorAvatar: user.avatarUrl,
        authorUid: user.uid,
        selector,
        xPct,
        yPct,
        elementText: elementText ?? null,
        body: commentBody.trim(),
        parentId: parentId ?? null,
        resolved: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const created = await commentRef.get();
      const data = created.data()!;
      const comment: PrototypeComment = {
        id: commentRef.id,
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

      return NextResponse.json({ comment }, { status: 201 });
    } else {
      // Markdown comment (and diagram node comments within markdown docs)
      const { anchorText, anchorBefore, anchorAfter, diagramNodeId, diagramIndex, diagramNodeLabel } = body;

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
        diagramNodeId: diagramNodeId ?? null,
        diagramIndex: diagramIndex ?? null,
        diagramNodeLabel: diagramNodeLabel ?? null,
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
    }
  } catch (err) {
    console.error("POST /api/comments error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
