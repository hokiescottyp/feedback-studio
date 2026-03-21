"use client";

import { useState, useEffect } from "react";
import { CommentThread } from "@/components/comments/CommentThread";
import { CommentForm } from "@/components/comments/CommentForm";
import type { Comment, AnchorData } from "@/types";

interface MobileBottomSheetProps {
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

export function MobileBottomSheet({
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
}: MobileBottomSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const rootComments = comments.filter((c) => !c.parentId);
  const replies = comments.filter((c) => !!c.parentId);
  const activeCount = rootComments.filter((c) => !c.resolved).length;

  // Auto-expand when composing a new comment
  useEffect(() => {
    if (pendingAnchor) setExpanded(true);
  }, [pendingAnchor]);

  // Track keyboard height so the sheet stays above it
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const offset = window.innerHeight - vv.height - (vv.offsetTop ?? 0);
      setKeyboardOffset(Math.max(0, offset));
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    update();
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div
      className="md:hidden fixed left-0 right-0 z-40 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 shadow-2xl rounded-t-2xl"
      style={{
        bottom: keyboardOffset,
        transform: expanded ? "translateY(0)" : "translateY(calc(100% - 56px))",
        maxHeight: "70vh",
        transition: "transform 0.3s cubic-bezier(0.32,0.72,0,1), bottom 0.15s ease-out",
      }}
    >
      {/* Drag handle / header */}
      <button
        className="w-full flex flex-col items-center px-4 pt-3 pb-2 gap-1"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? "Collapse comments" : "Expand comments"}
      >
        <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
        <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          Comments
          {activeCount > 0 && (
            <span className="ml-2 bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 text-xs">
              {activeCount}
            </span>
          )}
        </span>
      </button>

      {/* Content */}
      <div
        className="overflow-y-auto px-4 pb-8"
        style={{ maxHeight: "calc(70vh - 56px)" }}
      >
        {/* New comment form at top when composing */}
        {pendingAnchor && (
          <div className="mb-4 pb-4 border-b border-gray-100 dark:border-gray-700">
            <CommentForm
              anchor={pendingAnchor}
              repo={repo}
              path={path}
              ref_={ref_}
              onSubmitted={() => {
                setExpanded(false);
                onCommentSubmitted?.();
              }}
              onCancel={() => {
                setExpanded(false);
                onCommentCancel?.();
              }}
            />
          </div>
        )}

        {rootComments.length === 0 && !pendingAnchor ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center mt-4">
            No comments yet. Select text to add one.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {rootComments.map((comment) => (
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
                onFocus={() => {
                  onFocusComment(comment.id);
                  setExpanded(true);
                }}
                onCommentSubmitted={onCommentSubmitted}
                onCommentDeleted={onCommentDeleted}
                onCommentUpdated={onCommentUpdated}
                onCommentResolved={onCommentResolved}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
