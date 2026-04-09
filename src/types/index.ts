export interface AnchorData {
  anchorText: string;
  anchorBefore: string;
  anchorAfter: string;
  // Present only for diagram node comments
  diagramNodeId?: string | null;
  diagramIndex?: number | null;
  diagramNodeLabel?: string | null;
}

export interface Comment {
  id: string;
  documentId: string;
  authorName: string;
  authorAvatar: string | null;
  authorUid: string;
  anchorText: string;
  anchorBefore: string;
  anchorAfter: string;
  body: string;
  parentId: string | null;
  resolved: boolean;
  anchorLost?: boolean;
  // Present only for diagram node comments
  diagramNodeId?: string | null;
  diagramIndex?: number | null;
  diagramNodeLabel?: string | null;
  createdAt: string; // ISO string
  updatedAt: string;
}

export interface CommentNode {
  comment: Comment;
  children: CommentNode[];
}

export interface DocumentMeta {
  id: string;
  repoOwner: string;
  repoName: string;
  filePath: string;
  ref: string;
  fileSha: string | null;
}

export interface ReviewerSession {
  uid: string;
  displayName: string;
}

export interface RequestUser {
  uid: string;
  displayName: string;
  avatarUrl: string | null;
  isGitHubUser: boolean;
  accessToken?: string; // GitHub OAuth token (developer only)
}

export interface ExportOptions {
  repo: string;        // "owner/name"
  path: string;
  ref: string;
  mode: "file" | "pr";
  targetPath?: string; // override output path
}
