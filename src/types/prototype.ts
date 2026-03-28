export interface PinData {
  selector: string;
  xPct: number;      // 0.0–1.0 document-relative
  yPct: number;      // 0.0–1.0 document-relative
  elementText?: string; // first 60 chars of element innerText
}

export interface PrototypeComment {
  id: string;
  protoId: string;
  authorName: string;
  authorAvatar: string | null;
  authorUid: string;
  selector: string;
  xPct: number;
  yPct: number;
  elementText?: string;
  body: string;
  parentId: string | null;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PrototypeCommentNode extends PrototypeComment {
  replies: PrototypeCommentNode[];
}

export interface PrototypeMeta {
  id: string;
  repoOwner: string;
  repoName: string;
  filePath: string;
  ref: string;
  createdAt: string;
}
