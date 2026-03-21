"use client";

import { CommentThread } from "./CommentThread";
import { CommentForm } from "./CommentForm";
import type { Comment, AnchorData } from "@/types";

interface CommentsSidebarProps {
  comments: Comment[];
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  isOwner?: boolean;
  focusedCommentId: string | null;
  onFocusComment: (id: string) => void;
  pendingAnchor?: AnchorData | null;
  onCommentSubmitted?: () => void;
  onCommentCancel?: () => void;
  onCommentDeleted?: (id: string) => void;
  onCommentUpdated?: (id: string, body: string) => void;
  onCommentResolved?: (id: string, resolved: boolean) => void;
}

export function CommentsSidebar({
  comments,
  repo,
  path,
  ref_,
  currentUid,
  isOwner,
  focusedCommentId,
  onFocusComment,
  pendingAnchor,
  onCommentSubmitted,
  onCommentCancel,
  onCommentDeleted,
  onCommentUpdated,
  onCommentResolved,
}: CommentsSidebarProps) {
  const rootComments = comments.filter((c) => !c.parentId);
  const replies = comments.filter((c) => !!c.parentId);
  const activeCount = rootComments.filter((c) => !c.resolved).length;

  return (
    <aside className="hidden md:flex flex-col w-80 border-l border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          Comments
          {activeCount > 0 && (
            <span className="ml-2 bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 text-xs">
              {activeCount}
            </span>
          )}
        </h2>
      </div>

      {/* Comment list */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        {/* New comment form at top when composing */}
        {pendingAnchor && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-3">
            <CommentForm
              anchor={pendingAnchor}
              repo={repo}
              path={path}
              ref_={ref_}
              onSubmitted={() => onCommentSubmitted?.()}
              onCancel={() => onCommentCancel?.()}
            />
          </div>
        )}

        {rootComments.length === 0 && !pendingAnchor ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center mt-8">
            No comments yet.
            <br />
            Select text to add one.
          </p>
        ) : (
          rootComments.map((comment) => (
            <CommentThread
              key={comment.id}
              comment={comment}
              replies={replies.filter((r) => r.parentId === comment.id)}
              repo={repo}
              path={path}
              ref_={ref_}
              currentUid={currentUid}
              isOwner={isOwner}
              focused={focusedCommentId === comment.id}
              onFocus={() => onFocusComment(comment.id)}
              onCommentSubmitted={onCommentSubmitted}
              onCommentDeleted={onCommentDeleted}
              onCommentUpdated={onCommentUpdated}
              onCommentResolved={onCommentResolved}
            />
          ))
        )}
      </div>
    </aside>
  );
}
