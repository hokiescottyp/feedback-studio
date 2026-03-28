/**
 * Creates a stable Firestore document ID for a prototype from repo/path/ref.
 * Uses base64url to avoid forward slashes (invalid in Firestore IDs).
 */
export function makeProtoId(
  repoOwner: string,
  repoName: string,
  filePath: string,
  ref: string
): string {
  const key = `${repoOwner}/${repoName}:${filePath}:${ref}`;
  return btoa(key).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export { parseRepoParam } from "./document-id";
