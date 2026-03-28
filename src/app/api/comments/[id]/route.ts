import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getRequestUser } from "@/lib/get-request-user";

interface Params {
  params: { id: string };
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = params;
  const body = await req.json();
  const { commentBody, resolved, documentId, protoId, fileType = "md" } = body;

  if (fileType === "html") {
    if (!protoId) {
      return NextResponse.json({ error: "protoId is required" }, { status: 400 });
    }

    const commentRef = adminDb
      .collection("prototypes")
      .doc(protoId)
      .collection("comments")
      .doc(id);

    const snap = await commentRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const data = snap.data()!;

    // Body edits: author only
    if (commentBody !== undefined && data.authorUid !== user.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (commentBody !== undefined) updates.body = commentBody.trim();
    if (resolved !== undefined) updates.resolved = Boolean(resolved);

    await commentRef.update(updates);
    return NextResponse.json({ ok: true });
  } else {
    // Markdown path (existing behavior — untouched)
    if (!documentId) {
      return NextResponse.json({ error: "documentId is required" }, { status: 400 });
    }

    const commentRef = adminDb
      .collection("documents")
      .doc(documentId)
      .collection("comments")
      .doc(id);

    const snap = await commentRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const data = snap.data()!;

    // Body edits: author only
    if (commentBody !== undefined && data.authorUid !== user.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (commentBody !== undefined) updates.body = commentBody.trim();
    if (resolved !== undefined) updates.resolved = Boolean(resolved);

    await commentRef.update(updates);
    return NextResponse.json({ ok: true });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = params;
  const { searchParams } = new URL(req.url);
  const fileType = searchParams.get("fileType") ?? "md";

  if (fileType === "html") {
    const protoId = searchParams.get("protoId");
    if (!protoId) {
      return NextResponse.json({ error: "protoId is required" }, { status: 400 });
    }

    const commentsCol = adminDb
      .collection("prototypes")
      .doc(protoId)
      .collection("comments");

    const commentRef = commentsCol.doc(id);
    const snap = await commentRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    if (snap.data()!.authorUid !== user.uid && !user.isGitHubUser) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Cascade-delete all descendants (BFS)
    const toDelete: FirebaseFirestore.DocumentReference[] = [commentRef];
    const queue: string[] = [id];
    while (queue.length) {
      const parentId = queue.shift()!;
      const childSnaps = await commentsCol.where("parentId", "==", parentId).get();
      for (const child of childSnaps.docs) {
        toDelete.push(child.ref);
        queue.push(child.id);
      }
    }

    const BATCH_SIZE = 500;
    for (let i = 0; i < toDelete.length; i += BATCH_SIZE) {
      const batch = adminDb.batch();
      for (const ref of toDelete.slice(i, i + BATCH_SIZE)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return NextResponse.json({ ok: true, deleted: toDelete.length });
  } else {
    // Markdown path (existing behavior — untouched)
    const documentId = searchParams.get("documentId");

    if (!documentId) {
      return NextResponse.json({ error: "documentId is required" }, { status: 400 });
    }

    const commentsCol = adminDb
      .collection("documents")
      .doc(documentId)
      .collection("comments");

    const commentRef = commentsCol.doc(id);
    const snap = await commentRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    if (snap.data()!.authorUid !== user.uid && !user.isGitHubUser) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Cascade-delete all descendants (BFS)
    const toDelete: FirebaseFirestore.DocumentReference[] = [commentRef];
    const queue: string[] = [id];
    while (queue.length) {
      const parentId = queue.shift()!;
      const childSnaps = await commentsCol.where("parentId", "==", parentId).get();
      for (const child of childSnaps.docs) {
        toDelete.push(child.ref);
        queue.push(child.id);
      }
    }

    // Firestore batch supports up to 500 ops; chunk if needed
    const BATCH_SIZE = 500;
    for (let i = 0; i < toDelete.length; i += BATCH_SIZE) {
      const batch = adminDb.batch();
      for (const ref of toDelete.slice(i, i + BATCH_SIZE)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return NextResponse.json({ ok: true, deleted: toDelete.length });
  }
}
