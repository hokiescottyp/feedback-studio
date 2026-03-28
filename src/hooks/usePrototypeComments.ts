"use client";

import useSWR from "swr";
import type { PrototypeComment } from "@/types/prototype";

type SWRData = { comments: PrototypeComment[] };

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export function usePrototypeComments(
  repo?: string,
  path?: string,
  ref?: string
) {
  const key =
    repo && path
      ? `/api/comments?repo=${encodeURIComponent(repo)}&path=${encodeURIComponent(path)}&ref=${encodeURIComponent(ref ?? "HEAD")}&fileType=html`
      : null;

  const { data, error, isLoading, mutate } = useSWR<SWRData>(key, fetcher);

  return {
    comments: data?.comments ?? [],
    isLoading,
    error: error?.message ?? null,
    refresh: mutate,
    removeComment: (id: string) =>
      mutate(
        (prev: SWRData | undefined) => {
          if (!prev) return prev;
          const removed = new Set<string>();
          const queue = [id];
          while (queue.length) {
            const cur = queue.shift()!;
            removed.add(cur);
            prev.comments
              .filter((c: PrototypeComment) => c.parentId === cur)
              .forEach((c: PrototypeComment) => queue.push(c.id));
          }
          return { ...prev, comments: prev.comments.filter((c: PrototypeComment) => !removed.has(c.id)) };
        },
        { revalidate: false }
      ),
    updateComment: (id: string, body: string) =>
      mutate(
        (prev: SWRData | undefined) =>
          prev
            ? { ...prev, comments: prev.comments.map((c: PrototypeComment) => (c.id === id ? { ...c, body } : c)) }
            : prev,
        { revalidate: false }
      ),
    resolveComment: (id: string, resolved: boolean) =>
      mutate(
        (prev: SWRData | undefined) =>
          prev
            ? { ...prev, comments: prev.comments.map((c: PrototypeComment) => (c.id === id ? { ...c, resolved } : c)) }
            : prev,
        { revalidate: false }
      ),
  };
}
