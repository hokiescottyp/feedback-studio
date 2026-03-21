/**
 * Creates a stable Firestore document ID from repo/path/ref.
 * Uses base64url to avoid forward slashes (invalid in Firestore IDs).
 */
export function makeDocumentId(
  repoOwner: string,
  repoName: string,
  filePath: string,
  ref: string
): string {
  const key = `${repoOwner}/${repoName}:${filePath}:${ref}`;
  // btoa works in both Node.js 18+ and browsers; Buffer.toString("base64url") is Node-only
  return btoa(key).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export function parseRepoParam(repo: string): { owner: string; name: string } | null {
  const parts = repo.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { owner: parts[0], name: parts[1] };
}
