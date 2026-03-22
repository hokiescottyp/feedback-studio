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
        (prev: SWRData | undefined) => {
          if (!prev) return prev;
          // Collect all descendant IDs so they're removed from cache too
          const removed = new Set<string>();
          const queue = [id];
          while (queue.length) {
            const cur = queue.shift()!;
            removed.add(cur);
            prev.comments
              .filter((c: Comment) => c.parentId === cur)
              .forEach((c: Comment) => queue.push(c.id));
          }
          return { ...prev, comments: prev.comments.filter((c: Comment) => !removed.has(c.id)) };
        },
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
