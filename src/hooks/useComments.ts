"use client";

import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { Comment } from "@/types";

function toComment(id: string, data: Record<string, unknown>): Comment {
  const toISO = (v: unknown) =>
    v instanceof Timestamp
      ? v.toDate().toISOString()
      : typeof v === "string"
      ? v
      : new Date().toISOString();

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
    createdAt: toISO(data.createdAt),
    updatedAt: toISO(data.updatedAt),
  };
}

export function useComments(documentId: string | null) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!documentId) {
      setComments([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const commentsRef = collection(getDb(), "documents", documentId, "comments");
    const q = query(commentsRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) =>
          toComment(d.id, d.data() as Record<string, unknown>)
        );
        setComments(docs);
        setIsLoading(false);
      },
      (error) => {
        console.error("useComments: Firestore listener error", error);
        setIsLoading(false);
      }
    );

    return unsubscribe;
  }, [documentId]);

  return { comments, isLoading };
}
