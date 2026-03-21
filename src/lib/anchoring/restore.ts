import type { Comment, AnchorData } from "@/types";

/**
 * Removes all existing highlight marks and re-injects them based on
 * stored comment anchors. Safe to call on every render.
 *
 * Processes nodes in reverse order so earlier DOM positions are not
 * invalidated when later text nodes are split.
 */
export function applyHighlights(
  container: HTMLElement,
  comments: Comment[],
  pendingAnchor?: AnchorData | null,
  focusedCommentId?: string | null
): void {
  // Remove all existing highlights (unwrap <mark> elements)
  container.querySelectorAll("mark[data-comment-id]").forEach((mark) => {
    const parent = mark.parentNode!;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });

  // Apply each comment's highlight
  for (const comment of comments) {
    if (!comment.resolved) {
      highlightComment(container, comment, comment.id === focusedCommentId);
    }
  }

  // Apply a temporary blue highlight for the in-progress comment
  if (pendingAnchor?.anchorText) {
    highlightAnchor(container, pendingAnchor, "__pending__", "bg-blue-200 rounded-sm");
  }
}

function highlightComment(container: HTMLElement, comment: Comment, focused: boolean): void {
  const { anchorText, anchorBefore, anchorAfter, id } = comment;
  if (!anchorText || !id) return;
  const cls = focused
    ? "bg-stone-400/70 dark:bg-stone-500/60 cursor-pointer rounded-sm transition-colors hover:bg-stone-500/70 dark:hover:bg-stone-400/60"
    : "bg-stone-200/80 dark:bg-stone-700/50 cursor-pointer rounded-sm transition-colors hover:bg-stone-300/80 dark:hover:bg-stone-600/50";
  highlightAnchor(container, { anchorText, anchorBefore, anchorAfter }, id, cls);
}

function highlightAnchor(
  container: HTMLElement,
  anchor: { anchorText: string; anchorBefore: string; anchorAfter: string },
  commentId: string,
  className: string
): void {
  const { anchorText, anchorBefore, anchorAfter } = anchor;

  // Build flat text map
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let allText = "";
  const nodes: Array<{ node: Text; start: number }> = [];

  let n: Node | null;
  while ((n = walker.nextNode())) {
    const t = n as Text;
    nodes.push({ node: t, start: allText.length });
    allText += t.textContent ?? "";
  }

  // Find text range: try with context first, then without
  let textStart: number;
  let textEnd: number;

  const fullSearch = anchorBefore + anchorText + anchorAfter;
  const fullIdx = allText.indexOf(fullSearch);

  if (fullIdx !== -1) {
    textStart = fullIdx + anchorBefore.length;
    textEnd = textStart + anchorText.length;
  } else {
    const idx = allText.indexOf(anchorText);
    if (idx === -1) return; // anchor lost — skip highlight
    textStart = idx;
    textEnd = idx + anchorText.length;
  }

  // Find all text nodes that overlap with [textStart, textEnd]
  const overlapping = nodes.filter(({ node, start }) => {
    const nodeEnd = start + (node.textContent?.length ?? 0);
    return nodeEnd > textStart && start < textEnd;
  });

  // Process in reverse so earlier nodes aren't affected by later splits
  for (const { node, start: nodeStart } of [...overlapping].reverse()) {
    const nodeLen = node.textContent?.length ?? 0;
    const nodeEnd = nodeStart + nodeLen;

    const localStart = Math.max(textStart, nodeStart) - nodeStart;
    const localEnd = Math.min(textEnd, nodeEnd) - nodeStart;

    const text = node.textContent!;
    const before = text.slice(0, localStart);
    const highlighted = text.slice(localStart, localEnd);
    const after = text.slice(localEnd);

    const mark = document.createElement("mark");
    mark.dataset.commentId = commentId;
    mark.className = className;
    mark.textContent = highlighted;

    const parent = node.parentNode!;
    if (before) parent.insertBefore(document.createTextNode(before), node);
    parent.insertBefore(mark, node);
    if (after) parent.insertBefore(document.createTextNode(after), node);
    parent.removeChild(node);
  }
}
