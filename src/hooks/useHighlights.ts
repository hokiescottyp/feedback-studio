"use client";

import { useLayoutEffect, RefObject } from "react";
import { applyHighlights } from "@/lib/anchoring/restore";
import type { Comment, AnchorData } from "@/types";

/**
 * Applies highlight <mark> spans to the document container after every render.
 * Uses useLayoutEffect so highlights appear before the browser paints.
 */
export function useHighlights(
  containerRef: RefObject<HTMLElement>,
  comments: Comment[],
  content: string | null,
  pendingAnchor?: AnchorData | null,
  focusedCommentId?: string | null
) {
  useLayoutEffect(() => {
    if (!containerRef.current || !content) return;
    applyHighlights(containerRef.current, comments, pendingAnchor, focusedCommentId);
  }, [containerRef, comments, content, pendingAnchor, focusedCommentId]);
}
