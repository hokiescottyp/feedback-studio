import type { AnchorData } from "@/types";

const CONTEXT_LENGTH = 100;

/**
 * Serializes the current window selection into an AnchorData object
 * suitable for storing as a comment anchor.
 *
 * Uses surrounding text context (not character offsets) so the anchor
 * remains valid across React re-renders.
 */
export function serializeSelection(
  selection: Selection,
  container: HTMLElement
): AnchorData | null {
  if (!selection || selection.isCollapsed) return null;

  const range = selection.getRangeAt(0);
  const anchorText = range.toString().trim();
  if (!anchorText) return null;

  // Collect all text nodes in the container in order
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let allText = "";
  const nodeMap: Array<{ node: Text; start: number }> = [];

  let n: Node | null;
  while ((n = walker.nextNode())) {
    const textNode = n as Text;
    nodeMap.push({ node: textNode, start: allText.length });
    allText += textNode.textContent ?? "";
  }

  // Find absolute character positions of the selection start/end
  const startEntry = nodeMap.find((e) => e.node === range.startContainer);
  const endEntry = nodeMap.find((e) => e.node === range.endContainer);

  if (!startEntry || !endEntry) {
    // Fallback: no context
    return { anchorText, anchorBefore: "", anchorAfter: "" };
  }

  const absStart = startEntry.start + range.startOffset;
  const absEnd = endEntry.start + range.endOffset;

  const anchorBefore = allText.slice(Math.max(0, absStart - CONTEXT_LENGTH), absStart);
  const anchorAfter = allText.slice(absEnd, absEnd + CONTEXT_LENGTH);

  return { anchorText, anchorBefore, anchorAfter };
}
