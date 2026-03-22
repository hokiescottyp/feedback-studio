"use client";

import useSWR from "swr";
import type { Comment } from "@/types";

type SWRData = { comments: Comment[]; storedFileSha: string | null };

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export function useComments(
  _documentId: string | null,
  repo?: string,
  path?: string,
  ref?: string,
  fileSha?: string,
  hasEmbeddedComments?: boolean,
) {
  const key =
    repo && path
      ? `/api/comments?repo=${encodeURIComponent(repo)}&path=${encodeURIComponent(path)}&ref=${encodeURIComponent(ref ?? "HEAD")}${fileSha ? `&fileSha=${encodeURIComponent(fileSha)}` : ""}${hasEmbeddedComments != null ? `&hasEmbeddedComments=${hasEmbeddedComments}` : ""}`
      : null;

  const { data, error, isLoading, mutate } = useSWR<SWRData>(key, fetcher);

  return {
    comments: data?.comments ?? [],
    storedFileSha: data?.storedFileSha ?? null,
    isLoading,
    error: error?.message ?? null,
    refresh: mutate,
    removeComment: (id: string) =>
      mutate(
        (prev: SWRData | undefined) =>
          prev ? { ...prev, comments: prev.comments.filter((c: Comment) => c.id !== id) } : prev,
        { revalidate: false }
      ),
    updateComment: (id: string, body: string) =>
      mutate(
        (prev: SWRData | undefined) =>
          prev
            ? { ...prev, comments: prev.comments.map((c: Comment) => (c.id === id ? { ...c, body } : c)) }
            : prev,
        { revalidate: false }
      ),
    resolveComment: (id: string, resolved: boolean) =>
      mutate(
        (prev: SWRData | undefined) =>
          prev
            ? { ...prev, comments: prev.comments.map((c: Comment) => (c.id === id ? { ...c, resolved } : c)) }
            : prev,
        { revalidate: false }
      ),
  };
}
