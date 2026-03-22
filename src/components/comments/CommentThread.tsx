"use client";

import { useState } from "react";
import { CommentForm } from "./CommentForm";
import { Button } from "@/components/ui/Button";
import type { Comment } from "@/types";

interface CommentThreadProps {
  comment: Comment;
  replies: Comment[];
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

interface ReplyItemProps {
  reply: Comment;
  currentUid: string | null;
  onReply: (replyingTo: string) => void;
  onDeleted?: (id: string) => void;
  onUpdated?: (id: string, body: string) => void;
}

function ReplyItem({ reply, currentUid, onReply, onDeleted, onUpdated }: ReplyItemProps) {
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(reply.body);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const isAuthor = currentUid === reply.authorUid;

  const handleEditSave = async () => {
    if (!editBody.trim() || editBody.trim() === reply.body) {
      setEditing(false);
      return;
    }
    setEditSaving(true);
    setEditError("");
    try {
      const res = await fetch(`/api/comments/${reply.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentBody: editBody.trim(), documentId: reply.documentId }),
      });
      if (!res.ok) {
        const err = await res.json();
        setEditError(err.error ?? "Failed to save");
        return;
      }
      onUpdated?.(reply.id, editBody.trim());
      setEditing(false);
    } catch {
      setEditError("Network error — please try again");
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this reply?")) return;
    setDeleting(true);
    const res = await fetch(
      `/api/comments/${reply.id}?documentId=${encodeURIComponent(reply.documentId)}`,
      { method: "DELETE" }
    );
    setDeleting(false);
    if (res.ok) onDeleted?.(reply.id);
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{reply.authorName}</span>
        <span className="text-xs text-gray-400 dark:text-gray-500">{formatDate(reply.createdAt)}</span>
      </div>

      {editing ? (
        <div className="flex flex-col gap-1 mt-1">
          <textarea
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            rows={2}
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
              onClick={() => { setEditing(false); setEditBody(reply.body); setEditError(""); }}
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
        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{reply.body}</p>
      )}

      {!editing && (
        <div className="flex gap-2 mt-1">
          <button
            className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
            onClick={() => onReply(reply.authorName)}
          >
            Reply
          </button>
          {isAuthor && (
            <>
              <button
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
                onClick={() => { setEditBody(reply.body); setEditError(""); setEditing(true); }}
              >
                Edit
              </button>
              <button
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function CommentThread({
  comment,
  replies,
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
}: CommentThreadProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  // replyingToName stores the @mention prefix when replying to a specific reply
  const [replyingToName, setReplyingToName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(comment.body);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [resolving, setResolving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isAuthor = currentUid === comment.authorUid;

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
    if (!confirm("Delete this comment?")) return;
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
        body: JSON.stringify({ commentBody: editBody.trim(), documentId: comment.documentId }),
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

  const handleReplyToReply = (authorName: string) => {
    setReplyingToName(authorName);
    setShowReplyForm(true);
  };

  const cardClass = `border rounded-lg p-3 transition-colors cursor-pointer ${
    comment.resolved
      ? "border-gray-200 dark:border-gray-700 opacity-60"
      : focused
        ? "border-stone-400 dark:border-stone-500 bg-stone-100 dark:bg-stone-800/60"
        : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
  }`;

  return (
    <div className={cardClass} onClick={onFocus}>
      {/* Resolved badge */}
      {comment.resolved && (
        <p className="text-xs text-green-600 dark:text-green-400 font-medium mb-2">✓ Resolved</p>
      )}

      {/* Anchor quote */}
      {comment.anchorText && (
        <p className="text-xs text-gray-500 dark:text-gray-400 italic border-l-2 border-amber-400 pl-2 mb-2 line-clamp-2">
          &ldquo;{comment.anchorText}&rdquo;
        </p>
      )}

      {/* Author + time */}
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{comment.authorName}</span>
        <span className="text-xs text-gray-400 dark:text-gray-500">{formatDate(comment.createdAt)}</span>
      </div>

      {/* Body or edit form */}
      {editing ? (
        <div className="flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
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
              onClick={() => { setEditing(false); setEditBody(comment.body); setEditError(""); }}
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
        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{comment.body}</p>
      )}

      {/* Actions */}
      {!editing && (
        <div className="flex gap-2 mt-2">
          {comment.resolved ? (
            <>
              {isOwner && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50"
                  onClick={(e) => { e.stopPropagation(); handleResolve(false); }}
                  disabled={resolving}
                >
                  {resolving ? "Reopening…" : "Reopen"}
                </button>
              )}
              {isAuthor && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                  onClick={(e) => { e.stopPropagation(); handleDelete(); }}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
                onClick={(e) => {
                  e.stopPropagation();
                  setReplyingToName(null);
                  setShowReplyForm((v) => !v);
                }}
              >
                Reply
              </button>
              {isOwner && (
                <button
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 disabled:opacity-50"
                  onClick={(e) => { e.stopPropagation(); handleResolve(true); }}
                  disabled={resolving}
                >
                  {resolving ? "Resolving…" : "Resolve"}
                </button>
              )}
              {isAuthor && (
                <>
                  <button
                    className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditBody(comment.body);
                      setEditError("");
                      setEditing(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                    onClick={(e) => { e.stopPropagation(); handleDelete(); }}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Replies */}
      {replies.length > 0 && (
        <div className="mt-3 pl-3 border-l-2 border-gray-200 dark:border-gray-700 flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
          {replies.map((r) => (
            <ReplyItem
              key={r.id}
              reply={r}
              currentUid={currentUid}
              onReply={handleReplyToReply}
              onDeleted={onCommentDeleted}
              onUpdated={onCommentUpdated}
            />
          ))}
        </div>
      )}

      {/* Reply form */}
      {showReplyForm && (
        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
          <CommentForm
            anchor={null}
            repo={repo}
            path={path}
            ref_={ref_}
            parentId={comment.id}
            initialBody={replyingToName ? `@${replyingToName} ` : undefined}
            onSubmitted={() => { setShowReplyForm(false); setReplyingToName(null); onCommentSubmitted?.(); }}
            onCancel={() => { setShowReplyForm(false); setReplyingToName(null); }}
          />
        </div>
      )}
    </div>
  );
}
