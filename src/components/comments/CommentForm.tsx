"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import type { AnchorData } from "@/types";

interface CommentFormProps {
  anchor: AnchorData | null;
  repo: string;
  path: string;
  ref_: string;
  parentId?: string;
  initialBody?: string;
  onSubmitted: () => void;
  onCancel: () => void;
}

export function CommentForm({
  anchor,
  repo,
  path,
  ref_,
  parentId,
  initialBody,
  onSubmitted,
  onCancel,
}: CommentFormProps) {
  const [body, setBody] = useState(initialBody ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    // Place cursor at end (after any initial body like @mention prefix)
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;

    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo,
          path,
          ref: ref_,
          anchorText: anchor?.anchorText ?? "",
          anchorBefore: anchor?.anchorBefore ?? "",
          anchorAfter: anchor?.anchorAfter ?? "",
          diagramNodeId: anchor?.diagramNodeId ?? null,
          diagramIndex: anchor?.diagramIndex ?? null,
          diagramNodeLabel: anchor?.diagramNodeLabel ?? null,
          commentBody: body,
          parentId: parentId ?? null,
        }),
      });

      if (!res.ok) {
        let message = `Error ${res.status}`;
        try {
          const err = await res.json();
          message = err.error ?? message;
        } catch {
          // non-JSON error body
        }
        setError(message);
        return;
      }

      setBody("");
      onSubmitted();
    } catch {
      setError("Network error — please try again");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      {!parentId && anchor?.diagramNodeId && (
        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 truncate">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="1" y="3" width="10" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
            <path d="M4 6h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          Node: <span className="font-medium text-gray-700 dark:text-gray-300">{anchor.diagramNodeLabel || anchor.diagramNodeId}</span>
        </p>
      )}
      {!parentId && anchor?.anchorText && !anchor.diagramNodeId && (
        <p className="text-xs text-gray-500 dark:text-gray-400 italic truncate">
          On: &ldquo;{anchor.anchorText}&rdquo;
        </p>
      )}
      <textarea
        ref={textareaRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={parentId ? "Reply…" : "Add a comment…"}
        className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
        rows={3}
        style={{ fontSize: "16px" }} // Prevent iOS auto-zoom
        required
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={saving || !body.trim()}>
          {saving ? "Saving…" : "Comment"}
        </Button>
      </div>
    </form>
  );
}
