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
  focused: boolean;
  onFocus: () => void;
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

export function CommentThread({
  comment,
  replies,
  repo,
  path,
  ref_,
  currentUid,
  focused,
  onFocus,
}: CommentThreadProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleResolve = async () => {
    setResolving(true);
    await fetch(`/api/comments/${comment.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolved: true, documentId: comment.documentId }),
    });
    setResolving(false);
  };

  const handleDelete = async () => {
    if (!confirm("Delete this comment?")) return;
    setDeleting(true);
    await fetch(
      `/api/comments/${comment.id}?documentId=${encodeURIComponent(comment.documentId)}`,
      { method: "DELETE" }
    );
    setDeleting(false);
  };

  if (comment.resolved) {
    return (
      <div className="border border-gray-200 rounded-lg p-3 opacity-60 text-sm">
        <span className="text-gray-400 italic">
          ✓ Resolved by {comment.authorName}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`border rounded-lg p-3 transition-colors cursor-pointer ${
        focused ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300"
      }`}
      onClick={onFocus}
    >
      {/* Anchor quote */}
      {comment.anchorText && (
        <p className="text-xs text-gray-500 italic border-l-2 border-yellow-400 pl-2 mb-2 line-clamp-2">
          &ldquo;{comment.anchorText}&rdquo;
        </p>
      )}

      {/* Author + time */}
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-semibold text-gray-800">{comment.authorName}</span>
        <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
      </div>

      {/* Body */}
      <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.body}</p>

      {/* Actions */}
      <div className="flex gap-2 mt-2">
        <button
          className="text-xs text-gray-400 hover:text-blue-600"
          onClick={(e) => {
            e.stopPropagation();
            setShowReplyForm((v) => !v);
          }}
        >
          Reply
        </button>
        <button
          className="text-xs text-gray-400 hover:text-green-600 disabled:opacity-50"
          onClick={(e) => {
            e.stopPropagation();
            handleResolve();
          }}
          disabled={resolving}
        >
          {resolving ? "Resolving…" : "Resolve"}
        </button>
        {currentUid === comment.authorUid && (
          <button
            className="text-xs text-gray-400 hover:text-red-600 disabled:opacity-50"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete();
            }}
            disabled={deleting}
          >
            Delete
          </button>
        )}
      </div>

      {/* Replies */}
      {replies.length > 0 && (
        <div className="mt-3 pl-3 border-l-2 border-gray-200 flex flex-col gap-2">
          {replies.map((r) => (
            <div key={r.id}>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-700">{r.authorName}</span>
                <span className="text-xs text-gray-400">{formatDate(r.createdAt)}</span>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{r.body}</p>
            </div>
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
            onSubmitted={() => setShowReplyForm(false)}
            onCancel={() => setShowReplyForm(false)}
          />
        </div>
      )}
    </div>
  );
}
