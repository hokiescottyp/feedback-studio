"use client";

import { useRef, useState, useMemo, useEffect } from "react";
import React from "react";
import { parseEmbeddedComments } from "@/lib/parse-embedded-comments";
import { useGitHubDoc } from "@/hooks/useGitHubDoc";
import { useComments } from "@/hooks/useComments";
import { useTextSelection } from "@/hooks/useTextSelection";
import { useHighlights } from "@/hooks/useHighlights";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { SelectionPopover } from "./SelectionPopover";
import { CommentsSidebar } from "@/components/comments/CommentsSidebar";
import { MobileBottomSheet } from "@/components/layout/MobileBottomSheet";
import type { AnchorData } from "@/types";

interface DocumentViewerProps {
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  isOwner?: boolean;
}

export function DocumentViewer({ repo, path, ref_, currentUid, isOwner }: DocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const { content, sha, isLoading, error } = useGitHubDoc(repo, path, ref_);

  const embeddedComments = useMemo(
    () => (content ? parseEmbeddedComments(content) : []),
    [content]
  );
  const hasEmbeddedComments = content != null ? embeddedComments.length > 0 : undefined;

  const { comments, storedFileSha, refresh: refreshComments, removeComment, updateComment, resolveComment } =
    useComments(null, repo, path, ref_, sha ?? undefined, hasEmbeddedComments);

  // When the file SHA has changed and embedded comments are present, reconcile
  // the DB against the embedded section (add new, remove deleted, update changed).
  useEffect(() => {
    if (!sha || !content || embeddedComments.length === 0) return;
    if (sha === storedFileSha) return; // already in sync
    fetch("/api/comments/reconcile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repo, path, ref: ref_, fileSha: sha, embeddedComments }),
    }).then(() => refreshComments());
  }, [sha, storedFileSha]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sort root comments by their position in the document text.
  // Use anchorBefore+anchorText to find the character offset in the raw markdown,
  // falling back to anchorText alone, then Infinity for unlocatable anchors.
  const sortedComments = content
    ? (() => {
        const getPos = (anchorBefore: string, anchorText: string) => {
          if (!anchorText) return Infinity;
          const withCtx = content.indexOf(anchorBefore + anchorText);
          if (withCtx !== -1) return withCtx + anchorBefore.length;
          const bare = content.indexOf(anchorText);
          return bare !== -1 ? bare : Infinity;
        };
        const roots = comments
          .filter((c) => !c.parentId)
          .slice()
          .sort((a, b) => getPos(a.anchorBefore, a.anchorText) - getPos(b.anchorBefore, b.anchorText));
        const replies = comments.filter((c) => !!c.parentId);
        return [...roots, ...replies];
      })()
    : comments;

  const { anchor, rect, clear: clearSelection } = useTextSelection(containerRef);

  const [showCommentForm, setShowCommentForm] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<AnchorData | null>(null);
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);

  useHighlights(containerRef, comments, content, pendingAnchor, focusedCommentId);

  const handleAddComment = () => {
    if (!currentUid) {
      alert("Please enter your name first to add comments.");
      return;
    }
    setPendingAnchor(anchor);
    setShowCommentForm(true);
  };

  const handleCommentSubmitted = () => {
    refreshComments();
    setShowCommentForm(false);
    setPendingAnchor(null);
    clearSelection();
    window.getSelection()?.removeAllRanges();
  };

  const handleHighlightClick = (commentId: string) => {
    setFocusedCommentId(commentId);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 dark:text-gray-500 text-sm">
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

      {/* Desktop sidebar — hosts the new comment form when composing */}
      <CommentsSidebar
        comments={sortedComments}
        repo={repo}
        path={path}
        ref_={ref_}
        currentUid={currentUid}
        isOwner={isOwner}
        focusedCommentId={focusedCommentId}
        onFocusComment={setFocusedCommentId}
        pendingAnchor={pendingAnchor}
        onCommentSubmitted={handleCommentSubmitted}
        onCommentCancel={() => {
          setShowCommentForm(false);
          setPendingAnchor(null);
          clearSelection();
        }}
        onCommentDeleted={(id) => removeComment(id)}
        onCommentUpdated={(id, body) => updateComment(id, body)}
        onCommentResolved={(id, resolved) => resolveComment(id, resolved)}
      />

      {/* Mobile bottom sheet — hosts the new comment form above the keyboard */}
      <MobileBottomSheet
        comments={sortedComments}
        repo={repo}
        path={path}
        ref_={ref_}
        currentUid={currentUid}
        isOwner={isOwner}
        focusedCommentId={focusedCommentId}
        onFocusComment={setFocusedCommentId}
        pendingAnchor={pendingAnchor}
        onCommentSubmitted={handleCommentSubmitted}
        onCommentCancel={() => {
          setShowCommentForm(false);
          setPendingAnchor(null);
          clearSelection();
        }}
        onCommentDeleted={(id) => removeComment(id)}
        onCommentUpdated={(id, body) => updateComment(id, body)}
        onCommentResolved={(id, resolved) => resolveComment(id, resolved)}
      />

      {/* Selection popover */}
      {!showCommentForm && (
        <SelectionPopover rect={rect} onAddComment={handleAddComment} />
      )}
    </div>
  );
}
