export interface ParsedComment {
  authorName: string;
  createdAt: string; // ISO string preserved from the embedded section
  anchorText: string;
  body: string;
  replies: Array<{ authorName: string; body: string }>;
}

const START_MARKER = "<!-- REVIEW COMMENTS";
const END_MARKER = "<!-- END REVIEW COMMENTS -->";
const HEADER_RE = /^\[(.+?)\] — (.+)$/;
const ANCHOR_RE = /^> \*\*On:\*\* "(.+)"$/;
const REPLY_RE = /^> \*\*Reply from \[(.+?)\]:\*\* (.+)$/;

/**
 * Parses the embedded Review Comments section from a markdown file and
 * returns structured comment objects ready for Firestore ingestion.
 */
export function parseEmbeddedComments(content: string): ParsedComment[] {
  const startIdx = content.indexOf(START_MARKER);
  const endIdx = content.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return [];

  const block = content.slice(startIdx, endIdx);

  // Split into per-comment chunks on the ### heading delimiter
  const chunks = block.split(/\n(?=### )/).slice(1); // drop the header comment lines

  const results: ParsedComment[] = [];

  for (const chunk of chunks) {
    const lines = chunk.split("\n");

    // First line: ### [authorName] — createdAt
    const headerLine = lines[0].replace(/^### /, "").trim();
    const headerMatch = HEADER_RE.exec(headerLine);
    if (!headerMatch) continue;
    const authorName = headerMatch[1].trim();
    const createdAt = headerMatch[2].trim();

    let anchorText = "";
    const replies: ParsedComment["replies"] = [];
    const bodyLines: string[] = [];

    for (const line of lines.slice(1)) {
      const replyMatch = REPLY_RE.exec(line);
      if (replyMatch) {
        replies.push({ authorName: replyMatch[1].trim(), body: replyMatch[2].trim() });
        continue;
      }
      const anchorMatch = ANCHOR_RE.exec(line);
      if (anchorMatch) {
        anchorText = anchorMatch[1];
        continue;
      }
      // Skip dividers and blank trailing lines
      if (line.trim() === "---") continue;
      bodyLines.push(line);
    }

    const body = bodyLines.join("\n").trim();
    if (!body) continue; // malformed chunk — skip

    results.push({ authorName, createdAt, anchorText, body, replies });
  }

  return results;
}
