"use client";

import { useRef, useState } from "react";
import React from "react";
import { useGitHubDoc } from "@/hooks/useGitHubDoc";
import { useComments } from "@/hooks/useComments";
import { useTextSelection } from "@/hooks/useTextSelection";
import { useHighlights } from "@/hooks/useHighlights";
import { makeDocumentId } from "@/lib/document-id";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { SelectionPopover } from "./SelectionPopover";
import { CommentsSidebar } from "@/components/comments/CommentsSidebar";
import { MobileBottomSheet } from "@/components/layout/MobileBottomSheet";
import { CommentForm } from "@/components/comments/CommentForm";

interface DocumentViewerProps {
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
}

export function DocumentViewer({ repo, path, ref_, currentUid }: DocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const { content, isLoading, error } = useGitHubDoc(repo, path, ref_);
  const documentId = repo && path ? makeDocumentId(
    repo.split("/")[0],
    repo.split("/")[1],
    path,
    ref_
  ) : null;
  const { comments } = useComments(documentId);

  const { anchor, rect, clear: clearSelection } = useTextSelection(containerRef);

  const [showCommentForm, setShowCommentForm] = useState(false);
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);

  useHighlights(containerRef, comments, content);

  const handleAddComment = () => {
    if (!currentUid) {
      alert("Please enter your name first to add comments.");
      return;
    }
    setShowCommentForm(true);
  };

  const handleCommentSubmitted = () => {
    setShowCommentForm(false);
    clearSelection();
    window.getSelection()?.removeAllRanges();
  };

  const handleHighlightClick = (commentId: string) => {
    setFocusedCommentId(commentId);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
        Loading…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center text-red-600">
          <p className="font-semibold">Could not load document</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (!content) return null;

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Document column */}
      <main className="flex-1 overflow-y-auto">
        {/* Suppress native iOS callout so our + Comment button is the only action */}
        <div className="max-w-3xl mx-auto px-4 py-8 pb-64 md:pb-8" style={{ WebkitTouchCallout: "none" } as React.CSSProperties}>
          <MarkdownRenderer
            ref={containerRef}
            content={content}
            onHighlightClick={handleHighlightClick}
          />
        </div>
      </main>

      {/* Desktop sidebar */}
      <CommentsSidebar
        comments={comments}
        repo={repo}
        path={path}
        ref_={ref_}
        currentUid={currentUid}
        focusedCommentId={focusedCommentId}
        onFocusComment={setFocusedCommentId}
      />

      {/* Mobile bottom sheet */}
      <MobileBottomSheet
        comments={comments}
        repo={repo}
        path={path}
        ref_={ref_}
        currentUid={currentUid}
        focusedCommentId={focusedCommentId}
        onFocusComment={setFocusedCommentId}
      />

      {/* Selection popover */}
      {!showCommentForm && (
        <SelectionPopover rect={rect} onAddComment={handleAddComment} />
      )}

      {/* Inline comment form (appears near selection) */}
      {showCommentForm && anchor && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-xl shadow-xl p-4 w-80"
          style={{
            top: Math.min(
              (rect?.bottom ?? 0) + window.scrollY + 8,
              window.innerHeight - 200
            ),
            left: Math.max(
              8,
              Math.min(
                (rect?.left ?? 0) + (rect?.width ?? 0) / 2 - 160,
                window.innerWidth - 328
              )
            ),
          }}
        >
          <CommentForm
            anchor={anchor}
            repo={repo}
            path={path}
            ref_={ref_}
            onSubmitted={handleCommentSubmitted}
            onCancel={() => {
              setShowCommentForm(false);
              clearSelection();
            }}
          />
        </div>
      )}
    </div>
  );
}
