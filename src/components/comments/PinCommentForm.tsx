"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import type { PinData } from "@/types/prototype";

interface PinCommentFormProps {
  pin: PinData;
  protoId: string;
  repo: string;
  path: string;
  ref_: string;
  parentId?: string;
  initialBody?: string;
  onSubmitted: () => void;
  onCancel: () => void;
}

export function PinCommentForm({
  pin,
  protoId,
  repo,
  path,
  ref_,
  parentId,
  initialBody,
  onSubmitted,
  onCancel,
}: PinCommentFormProps) {
  const [body, setBody] = useState(initialBody ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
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
          fileType: "html",
          repo,
          path,
          ref: ref_,
          protoId,
          selector: pin.selector,
          xPct: pin.xPct,
          yPct: pin.yPct,
          elementText: pin.elementText,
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
      {!parentId && (
        <p className="text-xs font-mono text-gray-400 truncate mb-1">
          Pin — {pin.elementText || pin.selector}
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
