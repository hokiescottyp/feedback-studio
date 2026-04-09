import type { Comment } from "@/types";

export type DocData = Record<string, unknown>;

export function toISOString(v: unknown): string {
  if (
    v &&
    typeof v === "object" &&
    "toDate" in v &&
    typeof (v as { toDate: () => Date }).toDate === "function"
  ) {
    return (v as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function toComment(id: string, data: DocData): Comment {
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
    diagramNodeId: (data.diagramNodeId as string) ?? null,
    diagramIndex: (data.diagramIndex as number) ?? null,
    diagramNodeLabel: (data.diagramNodeLabel as string) ?? null,
    createdAt: toISOString(data.createdAt),
    updatedAt: toISOString(data.updatedAt),
  };
}
