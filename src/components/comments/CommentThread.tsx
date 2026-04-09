"use client";

import { useState } from "react";
import { CommentForm } from "./CommentForm";
import { Button } from "@/components/ui/Button";
import type { CommentNode } from "@/types";

// Border colors per depth level (lightens as it deepens)
const DEPTH_BORDER = [
  "border-gray-200 dark:border-gray-700",
  "border-blue-200 dark:border-blue-800",
  "border-purple-200 dark:border-purple-800",
  "border-green-200 dark:border-green-800",
];

function depthBorder(depth: number) {
  return DEPTH_BORDER[Math.min(depth, DEPTH_BORDER.length - 1)];
}

interface CommentThreadProps {
  node: CommentNode;
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  isOwner?: boolean;
  focused: boolean;
  onFocus: () => void;
  onCommentSubmitted?: () => void;
  onCommentDeleted?: (id: string) => void;
  onCommentUpdated?: (id: string, body: string) => void;
  onCommentResolved?: (id: string, resolved: boolean) => void;
  /** Internal: nesting depth (0 = root comment) */
  depth?: number;
  /** Internal: total descendant count for delete confirmation */
  allDescendantCount?: number;
}

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function countDescendants(node: CommentNode): number {
  return node.children.reduce((sum, c) => sum + 1 + countDescendants(c), 0);
}

export function CommentThread({
  node,
  repo,
  path,
  ref_,
  currentUid,
  isOwner,
  focused,
  onFocus,
  onCommentSubmitted,
  onCommentDeleted,
  onCommentUpdated,
  onCommentResolved,
  depth = 0,
}: CommentThreadProps) {
  const { comment, children } = node;
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyingToName, setReplyingToName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(comment.body);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [resolving, setResolving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isAuthor = currentUid === comment.authorUid;
  const isRoot = depth === 0;

  const handleResolve = async (resolved: boolean) => {
    setResolving(true);
    const res = await fetch(`/api/comments/${comment.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolved, documentId: comment.documentId }),
    });
    setResolving(false);
    if (res.ok) onCommentResolved?.(comment.id, resolved);
  };

  const handleDelete = async () => {
    const descendantCount = countDescendants(node);
    const msg =
      descendantCount > 0
        ? `Delete this comment and its ${descendantCount} ${descendantCount === 1 ? "reply" : "replies"}?`
        : "Delete this comment?";
    if (!confirm(msg)) return;
    setDeleting(true);
    const res = await fetch(
      `/api/comments/${comment.id}?documentId=${encodeURIComponent(comment.documentId)}`,
      { method: "DELETE" }
    );
    setDeleting(false);
    if (res.ok) onCommentDeleted?.(comment.id);
  };

  const handleEditSave = async () => {
    if (!editBody.trim() || editBody.trim() === comment.body) {
      setEditing(false);
      return;
    }
    setEditSaving(true);
    setEditError("");
    try {
      const res = await fetch(`/api/comments/${comment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commentBody: editBody.trim(),
          documentId: comment.documentId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setEditError(err.error ?? "Failed to save");
        return;
      }
      onCommentUpdated?.(comment.id, editBody.trim());
      setEditing(false);
    } catch {
      setEditError("Network error — please try again");
    } finally {
      setEditSaving(false);
    }
  };

  const openReplyForm = (mentionName?: string) => {
    setReplyingToName(mentionName ?? null);
    setShowReplyForm(true);
  };

  // Root comment gets card styling; nested replies get indented thread styling
  const wrapperClass = isRoot
    ? `border rounded-lg p-3 transition-colors cursor-pointer ${
        comment.resolved
          ? "border-gray-200 dark:border-gray-700 opacity-60"
          : focused
            ? "border-stone-400 dark:border-stone-500 bg-stone-100 dark:bg-stone-800/60"
            : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
      }`
    : "pt-2";

  const content = (
    <>
      {/* Resolved badge (root only) */}
      {isRoot && comment.resolved && (
        <p className="text-xs text-green-600 dark:text-green-400 font-medium mb-2">
          ✓ Resolved
        </p>
      )}

      {/* Anchor — diagram node label or quoted text (root only) */}
      {isRoot && comment.diagramNodeId && (
        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 border-l-2 border-blue-400 pl-2 mb-2 truncate">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="1" y="3" width="10" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
            <path d="M4 6h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          Node: <span className="font-medium text-gray-700 dark:text-gray-300">{comment.diagramNodeLabel || comment.diagramNodeId}</span>
        </p>
      )}
      {isRoot && comment.anchorText && !comment.diagramNodeId && (
        <p className="text-xs text-gray-500 dark:text-gray-400 italic border-l-2 border-amber-400 pl-2 mb-2 line-clamp-2">
          &ldquo;{comment.anchorText}&rdquo;
        </p>
      )}

      {/* Author + time */}
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
          {comment.authorName}
        </span>
        <span className="text-xs text-gray-400 dark:text-gray-500">
          {formatDate(comment.createdAt)}
        </span>
      </div>

      {/* Body or edit form */}
      {editing ? (
        <div
          className="flex flex-col gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <textarea
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            rows={3}
            style={{ fontSize: "16px" }}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            autoFocus
          />
          {editError && <p className="text-xs text-red-600">{editError}</p>}
          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditing(false);
                setEditBody(comment.body);
                setEditError("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={editSaving || !editBody.trim()}
              onClick={handleEditSave}
            >
              {editSaving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
          {comment.body}
        </p>
      )}

      {/* Actions */}
      {!editing && (
        <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
          {comment.resolved && isRoot ? (
            <>
              {isOwner && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50"
                  onClick={() => handleResolve(false)}
                  disabled={resolving}
                >
                  {resolving ? "Reopening…" : "Reopen"}
                </button>
              )}
              {(isAuthor || isOwner) && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              )}
            </>
          ) : (
            <>
              {/* Anyone can reply at any depth */}
              {!comment.resolved && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
                  onClick={() => openReplyForm()}
                >
                  Reply
                </button>
              )}
              {isOwner && isRoot && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 disabled:opacity-50"
                  onClick={() => handleResolve(true)}
                  disabled={resolving}
                >
                  {resolving ? "Resolving…" : "Resolve"}
                </button>
              )}
              {isAuthor && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
                  onClick={() => {
                    setEditBody(comment.body);
                    setEditError("");
                    setEditing(true);
                  }}
                >
                  Edit
                </button>
              )}
              {(isAuthor || isOwner) && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Nested children */}
      {children.length > 0 && (
        <div
          className={`mt-3 pl-3 border-l-2 ${depthBorder(depth + 1)} flex flex-col gap-3`}
          onClick={(e) => e.stopPropagation()}
        >
          {children.map((childNode) => (
            <CommentThread
              key={childNode.comment.id}
              node={childNode}
              repo={repo}
              path={path}
              ref_={ref_}
              currentUid={currentUid}
              isOwner={isOwner}
              focused={false}
              onFocus={onFocus}
              onCommentSubmitted={onCommentSubmitted}
              onCommentDeleted={onCommentDeleted}
              onCommentUpdated={onCommentUpdated}
              onCommentResolved={onCommentResolved}
              depth={depth + 1}
            />
          ))}
        </div>
      )}

      {/* Reply form — parentId is THIS comment's id */}
      {showReplyForm && (
        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
          <CommentForm
            anchor={null}
            repo={repo}
            path={path}
            ref_={ref_}
            parentId={comment.id}
            initialBody={replyingToName ? `@${replyingToName} ` : undefined}
            onSubmitted={() => {
              setShowReplyForm(false);
              setReplyingToName(null);
              onCommentSubmitted?.();
            }}
            onCancel={() => {
              setShowReplyForm(false);
              setReplyingToName(null);
            }}
          />
        </div>
      )}
    </>
  );

  if (isRoot) {
    return (
      <div className={wrapperClass} onClick={onFocus}>
        {content}
      </div>
    );
  }

  return <div className={wrapperClass}>{content}</div>;
}
