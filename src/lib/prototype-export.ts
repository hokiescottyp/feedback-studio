import { PrototypeComment, PrototypeCommentNode } from '@/types/prototype';

/**
 * Builds a tree of PrototypeCommentNodes from a flat list.
 * PrototypeCommentNode has a `replies` array (flat shape), not the
 * `{ comment, children }` shape used by buildCommentTree for markdown.
 */
function buildProtoCommentTree(comments: PrototypeComment[]): PrototypeCommentNode[] {
  const map = new Map<string, PrototypeCommentNode>();
  for (const c of comments) {
    map.set(c.id, { ...c, replies: [] });
  }
  const roots: PrototypeCommentNode[] = [];
  for (const node of Array.from(map.values())) {
    if (node.parentId) {
      const parent = map.get(node.parentId);
      if (parent) {
        parent.replies.push(node);
      } else {
        // Orphan (parent was deleted) — surface as root
        roots.push(node);
      }
    } else {
      roots.push(node);
    }
  }
  // Sort roots and replies by createdAt ascending
  const byDate = (a: PrototypeCommentNode, b: PrototypeCommentNode) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  const sortTree = (nodes: PrototypeCommentNode[]) => {
    nodes.sort(byDate);
    for (const n of nodes) sortTree(n.replies);
  };
  sortTree(roots);
  return roots;
}

export function buildPinFeedbackMarkdown(
  comments: PrototypeComment[],
  meta: { filePath: string; date?: string }
): string {
  const date = meta.date ?? new Date().toISOString().split('T')[0];
  const rootComments = buildProtoCommentTree(comments).filter(c => !c.parentId);

  const lines: string[] = [
    `# Prototype Feedback: ${meta.filePath}`,
    `_Exported: ${date}_`,
    `_Note: Comments are scoped to this exact file path and ref. Use a new path for new prototype versions._`,
    '',
  ];

  rootComments.forEach((comment, index) => {
    const pinNum = index + 1;
    const status = comment.resolved ? 'RESOLVED' : 'OPEN';
    lines.push(`## Pin ${pinNum} — \`${comment.selector}\` [${status}]`);

    if (comment.elementText) {
      lines.push(`> "${comment.elementText}"`);
      lines.push('');
    }

    lines.push(`**${comment.authorName}**: ${comment.body}`);

    if (comment.replies?.length) {
      for (const reply of comment.replies) {
        lines.push(`> **${reply.authorName}**: ${reply.body}`);
      }
    }

    lines.push('');
  });

  return lines.join('\n');
}
