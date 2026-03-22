import type { Comment, CommentNode } from "@/types";

export function buildCommentTree(comments: Comment[]): CommentNode[] {
  const nodeMap = new Map<string, CommentNode>();

  // Build a node for every comment
  for (const c of comments) {
    nodeMap.set(c.id, { comment: c, children: [] });
  }

  const roots: CommentNode[] = [];

  for (const node of Array.from(nodeMap.values())) {
    const { parentId } = node.comment;
    if (!parentId) {
      roots.push(node);
    } else {
      const parent = nodeMap.get(parentId);
      if (parent) {
        parent.children.push(node);
      } else {
        // Orphan (parent was deleted) — surface as root
        roots.push(node);
      }
    }
  }

  const byDate = (a: CommentNode, b: CommentNode) =>
    a.comment.createdAt.localeCompare(b.comment.createdAt);

  const sortTree = (nodes: CommentNode[]) => {
    nodes.sort(byDate);
    for (const n of nodes) sortTree(n.children);
  };

  sortTree(roots);
  return roots;
}

/** Collect all descendant IDs of a node (not including the node itself). */
export function collectDescendantIds(
  commentId: string,
  allComments: Comment[]
): string[] {
  const result: string[] = [];
  const queue = [commentId];
  while (queue.length) {
    const current = queue.shift()!;
    const children = allComments.filter((c) => c.parentId === current);
    for (const child of children) {
      result.push(child.id);
      queue.push(child.id);
    }
  }
  return result;
}
