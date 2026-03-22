export interface EmbeddedComment {
  authorName: string;
  anchorText: string;
  body: string;
  /** ISO timestamp string from the embedded header */
  createdAt: string;
}

/**
 * Parse the <!-- REVIEW COMMENTS --> section appended by the markdown-docs
 * export feature and return the list of structured comments.
 */
export function parseEmbeddedComments(content: string): EmbeddedComment[] {
  const startMarker = "<!-- REVIEW COMMENTS";
  const endMarker = "<!-- END REVIEW COMMENTS -->";

  const start = content.indexOf(startMarker);
  if (start === -1) return [];

  const end = content.indexOf(endMarker, start);
  const section = end !== -1 ? content.slice(start, end) : content.slice(start);

  const comments: EmbeddedComment[] = [];

  // Split into candidate blocks on the --- separators
  const blocks = section.split(/\n---\n/);

  for (const block of blocks) {
    // ### [AuthorName] — ISO-timestamp  (em dash, en dash, or hyphen)
    const headerMatch = block.match(/###\s+\[([^\]]+)\]\s+[—–-]+\s+(\S+)/);
    if (!headerMatch) continue;

    // > **On:** "anchor text"
    const anchorMatch = block.match(/>\s+\*\*On:\*\*\s+"([^"]+)"/);
    if (!anchorMatch) continue;

    // Body: everything after the anchor line
    const anchorLineEnd = block.indexOf(anchorMatch[0]) + anchorMatch[0].length;
    const body = block.slice(anchorLineEnd).trim();
    if (!body) continue;

    comments.push({
      authorName: headerMatch[1].trim(),
      createdAt: headerMatch[2].trim(),
      anchorText: anchorMatch[1].trim(),
      body,
    });
  }

  return comments;
}
