"use client";

import { useState, useRef } from "react";
import { CommentThread } from "@/components/comments/CommentThread";
import type { Comment } from "@/types";

interface MobileBottomSheetProps {
  comments: Comment[];
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  focusedCommentId: string | null;
  onFocusComment: (id: string) => void;
}

export function MobileBottomSheet({
  comments,
  repo,
  path,
  ref_,
  currentUid,
  focusedCommentId,
  onFocusComment,
}: MobileBottomSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const rootComments = comments.filter((c) => !c.parentId);
  const replies = comments.filter((c) => !!c.parentId);
  const activeCount = rootComments.filter((c) => !c.resolved).length;

  return (
    <div
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 shadow-2xl rounded-t-2xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]`}
      style={{
        transform: expanded ? "translateY(0)" : "translateY(calc(100% - 56px))",
        maxHeight: "70vh",
      }}
    >
      {/* Drag handle / header */}
      <button
        className="w-full flex flex-col items-center px-4 pt-3 pb-2 gap-1"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? "Collapse comments" : "Expand comments"}
      >
        <div className="w-10 h-1 bg-gray-300 rounded-full" />
        <span className="text-sm font-semibold text-gray-700">
          Comments
          {activeCount > 0 && (
            <span className="ml-2 bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 text-xs">
              {activeCount}
            </span>
          )}
        </span>
      </button>

      {/* Comment list */}
      <div
        className="overflow-y-auto px-4 pb-8"
        style={{ maxHeight: "calc(70vh - 56px)" }}
      >
        {rootComments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center mt-4">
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
                focused={focusedCommentId === comment.id}
                onFocus={() => {
                  onFocusComment(comment.id);
                  setExpanded(true);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
