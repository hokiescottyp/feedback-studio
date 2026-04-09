"use client";

import { useRef, useState, useMemo, useEffect } from "react";
import React from "react";
import { parseEmbeddedComments } from "@/lib/parse-embedded-comments";
import type { Comment } from "@/types";
import { useGitHubDoc } from "@/hooks/useGitHubDoc";
import { useComments } from "@/hooks/useComments";
import { useTextSelection } from "@/hooks/useTextSelection";
import { useHighlights } from "@/hooks/useHighlights";
import { stripExistingComments } from "@/lib/exportFormat";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { SelectionPopover } from "./SelectionPopover";
import { CommentsSidebar } from "@/components/comments/CommentsSidebar";
import { MobileBottomSheet } from "@/components/layout/MobileBottomSheet";
import { ModeToggle } from "@/components/prototype/ModeToggle";
import type { AnchorData } from "@/types";

interface DocumentViewerProps {
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  isOwner?: boolean;
  onVersionDetected?: (version: string | null) => void;
}

export function DocumentViewer({ repo, path, ref_, currentUid, isOwner, onVersionDetected }: DocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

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
          .filter((c: Comment) => !c.parentId)
          .slice()
          .sort((a: Comment, b: Comment) => getPos(a.anchorBefore, a.anchorText) - getPos(b.anchorBefore, b.anchorText));
        const replies = comments.filter((c: Comment) => !!c.parentId);
        return [...roots, ...replies];
      })()
    : comments;

  // Extract version from the top of the document and report it to the parent
  useEffect(() => {
    if (!onVersionDetected) return;
    if (!content) return;
    const top = content.slice(0, 500);
    const match = top.match(/v\d+(?:\.\d+)*/i);
    onVersionDetected(match ? match[0].toLowerCase() : null);
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  const { anchor, rect, clear: clearSelection } = useTextSelection(containerRef);

  const [showCommentForm, setShowCommentForm] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<AnchorData | null>(null);
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);
  const [diagramMode, setDiagramMode] = useState<"browse" | "comment">("browse");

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

  // Strip the embedded Review Comments section so it never renders in the document body
  const displayContent = content ? stripExistingComments(content) : null;

  // Detect whether this document has any mermaid blocks
  const hasMermaid = displayContent ? /```mermaid/i.test(displayContent) : false;

  const handleDiagramNodeClick = (diagramIndex: number, nodeId: string, nodeLabel: string) => {
    if (!currentUid) {
      alert("Please enter your name first to add comments.");
      return;
    }
    setPendingAnchor({
      anchorText: "",
      anchorBefore: "",
      anchorAfter: "",
      diagramNodeId: nodeId,
      diagramIndex,
      diagramNodeLabel: nodeLabel,
    });
    setShowCommentForm(true);
  };

  // When the document loads with an embedded comments section, import those comments into
  // Firestore (best-effort, silent on error, deduplication handled server-side).
  useEffect(() => {
    if (!content?.includes("<!-- REVIEW COMMENTS")) return;
    fetch("/api/import-comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repo, path, ref: ref_, content }),
    })
      .then((r) => r.json())
      .then(({ imported }: { imported: number }) => { if (imported > 0) refreshComments(); })
      .catch(() => {});
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  // When a sidebar comment is focused, scroll its highlight into the top half of the doc
  useEffect(() => {
    if (!focusedCommentId || !mainRef.current || !containerRef.current) return;
    const mark = containerRef.current.querySelector<HTMLElement>(
      `mark[data-comment-id="${focusedCommentId}"]`
    );
    if (!mark) return;
    const mainEl = mainRef.current;
    const markTop = mark.getBoundingClientRect().top - mainEl.getBoundingClientRect().top;
    // Already visible in the top half — nothing to do
    if (markTop >= 0 && markTop < mainEl.clientHeight * 0.5) return;
    // Scroll so the mark sits ~25% from the top of the viewport
    mainEl.scrollTo({
      top: mainEl.scrollTop + markTop - mainEl.clientHeight * 0.25,
      behavior: "smooth",
    });
  }, [focusedCommentId]);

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
          {error === "File not found" && (
            <p className="text-sm mt-3 text-gray-500 dark:text-gray-400">
              If this is a private repository,{" "}
              <a
                href="/api/auth/signin/github"
                className="text-blue-600 dark:text-blue-400 underline"
              >
                sign in with GitHub
              </a>{" "}
              to view it.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!content || !displayContent) return null;

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Document column */}
      <main ref={mainRef} className="flex-1 overflow-y-auto">
        {/* Suppress native iOS callout so our + Comment button is the only action */}
        <div className="max-w-3xl mx-auto px-4 py-8 pb-64 md:pb-8" style={{ WebkitTouchCallout: "none" } as React.CSSProperties}>
          <MarkdownRenderer
            ref={containerRef}
            content={displayContent}
            onHighlightClick={handleHighlightClick}
            comments={comments}
            diagramMode={diagramMode}
            onDiagramNodeClick={handleDiagramNodeClick}
            onDiagramPinClick={(commentId) => setFocusedCommentId(commentId)}
            focusedCommentId={focusedCommentId}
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

      {/* Selection popover — suppressed in diagram comment mode */}
      {!showCommentForm && diagramMode === "browse" && (
        <SelectionPopover rect={rect} onAddComment={handleAddComment} />
      )}

      {/* Diagram comment mode toggle — shown when document contains mermaid blocks */}
      {hasMermaid && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="pointer-events-auto">
            <ModeToggle
              mode={diagramMode}
              onToggle={() => setDiagramMode((m) => (m === "browse" ? "comment" : "browse"))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
