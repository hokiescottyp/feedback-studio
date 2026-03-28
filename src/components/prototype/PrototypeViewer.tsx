"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useGitHubDoc } from "@/hooks/useGitHubDoc";
import { usePrototypeComments } from "@/hooks/usePrototypeComments";
import { PinMarker } from "./PinMarker";
import { ClickOverlay } from "./ClickOverlay";
import { ModeToggle } from "./ModeToggle";
import { PrototypeSidebar } from "./PrototypeSidebar";
import { PinCommentForm } from "@/components/comments/PinCommentForm";
import { Button } from "@/components/ui/Button";
import { makeProtoId } from "@/lib/prototype-id";
import { parseRepoParam } from "@/lib/prototype-id";
import type { PinData, PrototypeCommentNode } from "@/types/prototype";
import type { RequestUser } from "@/types";

interface PrototypeViewerProps {
  repo: string;
  path: string;
  ref_: string;
  user: RequestUser | null;
  onExport?: () => void;
}

/**
 * Build root comment nodes with replies for pin numbering.
 */
function buildRootThreads(
  comments: ReturnType<typeof usePrototypeComments>["comments"]
): PrototypeCommentNode[] {
  const map = new Map<string, PrototypeCommentNode>();
  for (const c of comments) {
    map.set(c.id, { ...c, replies: [] });
  }
  const roots: PrototypeCommentNode[] = [];
  for (const node of Array.from(map.values())) {
    if (node.parentId) {
      map.get(node.parentId)?.replies.push(node);
    } else {
      roots.push(node);
    }
  }
  roots.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  return roots;
}

export function PrototypeViewer({ repo, path, ref_, user, onExport }: PrototypeViewerProps) {
  const { data: session } = useSession();
  const isOwner = !!session;

  const { content, isLoading, error } = useGitHubDoc(repo, path, ref_);
  const { comments, refresh, removeComment, updateComment, resolveComment } =
    usePrototypeComments(repo, path, ref_);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeHeight, setIframeHeight] = useState(600);
  const [mode, setMode] = useState<"browse" | "comment">("browse");
  const [pendingPin, setPendingPin] = useState<PinData | null>(null);
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);
  const [focusedPinIndex, setFocusedPinIndex] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const parsed = parseRepoParam(repo);
  const protoId = parsed
    ? makeProtoId(parsed.owner, parsed.name, path, ref_)
    : "";

  const measureHeight = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;
    const h = iframe.contentDocument.documentElement.scrollHeight;
    if (h > 0) setIframeHeight(h);
  }, []);

  const handleLoad = useCallback(() => {
    measureHeight();
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument?.body) return;
    // Re-measure when content changes (images loading, etc.)
    const ro = new ResizeObserver(() => measureHeight());
    ro.observe(iframe.contentDocument.body);
    // Cleanup handled by unmount — ResizeObserver is GC'd when iframe unloads
  }, [measureHeight]);

  const handlePinDrop = useCallback((pin: PinData) => {
    setPendingPin(pin);
    setMode("browse"); // Exit comment mode while form is open
  }, []);

  const handleExportClick = async () => {
    if (!repo || !path) return;
    setExporting(true);
    setExportError(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, path, ref: ref_, mode: "file", fileType: "html" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExportError(data.error ?? "Export failed");
        return;
      }
      if (data.url) window.open(data.url, "_blank");
      onExport?.();
    } catch {
      setExportError("Export failed — please try again");
    } finally {
      setExporting(false);
    }
  };

  const rootThreads = buildRootThreads(comments);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center text-gray-400 text-sm">
        Loading prototype…
      </div>
    );
  }

  if (error || !content) {
    return (
      <div className="flex flex-1 items-center justify-center text-gray-400 text-sm">
        {error ?? "Failed to load prototype"}
      </div>
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Left: prototype + controls */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Sticky toolbar */}
        <div className="flex items-center gap-3 px-4 py-2 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shrink-0">
          <ModeToggle mode={mode} onToggle={() => setMode(m => m === "browse" ? "comment" : "browse")} />
          {mode === "comment" && (
            <span className="text-xs text-gray-400 dark:text-gray-500">
              Click anywhere on the prototype to place a pin
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {exportError && (
              <span className="text-xs text-red-600">{exportError}</span>
            )}
            {session && (
              <Button size="sm" onClick={handleExportClick} disabled={exporting}>
                {exporting ? "Saving…" : "Save Feedback to GitHub"}
              </Button>
            )}
          </div>
        </div>

        {/* Scrollable prototype area */}
        <div className="flex-1 overflow-y-auto relative">
          <div className="relative" style={{ height: iframeHeight }}>
            <iframe
              ref={iframeRef}
              srcDoc={content}
              sandbox="allow-scripts allow-same-origin"
              className="absolute inset-0 w-full h-full border-0 overflow-hidden"
              onLoad={handleLoad}
              title="Prototype preview"
            />
            {/* Pin layer — pointer-events: none so clicks fall through to ClickOverlay */}
            <div className="absolute inset-0 pointer-events-none">
              {rootThreads.map((thread, index) => (
                <PinMarker
                  key={thread.id}
                  number={index + 1}
                  xPct={thread.xPct}
                  yPct={thread.yPct}
                  resolved={thread.resolved}
                  focused={focusedPinIndex === index}
                  onClick={() => {
                    setFocusedCommentId(thread.id);
                    setFocusedPinIndex(index);
                  }}
                />
              ))}
              {pendingPin && (
                <PinMarker
                  number="?"
                  xPct={pendingPin.xPct}
                  yPct={pendingPin.yPct}
                  pending
                />
              )}
            </div>
            <ClickOverlay
              mode={mode}
              iframeRef={iframeRef}
              onPinDrop={handlePinDrop}
            />
          </div>
        </div>
      </div>

      {/* Pending pin form panel */}
      {pendingPin && (
        <div className="hidden md:flex flex-col w-80 border-l border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">New Pin</h2>
          </div>
          <div className="p-3">
            <PinCommentForm
              pin={pendingPin}
              protoId={protoId}
              repo={repo}
              path={path}
              ref_={ref_}
              onSubmitted={() => {
                setPendingPin(null);
                refresh();
              }}
              onCancel={() => setPendingPin(null)}
            />
          </div>
        </div>
      )}

      {/* Right: sidebar (hidden when pendingPin form is showing) */}
      {!pendingPin && (
        <PrototypeSidebar
          comments={comments}
          repo={repo}
          path={path}
          ref_={ref_}
          currentUid={user?.uid ?? null}
          isOwner={isOwner}
          focusedCommentId={focusedCommentId}
          onFocusComment={setFocusedCommentId}
          onPinFocus={setFocusedPinIndex}
          onCommentSubmitted={refresh}
          onCommentDeleted={removeComment}
          onCommentUpdated={updateComment}
          onCommentResolved={resolveComment}
        />
      )}
    </div>
  );
}
