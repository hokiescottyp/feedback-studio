"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Toast, useToast } from "@/components/ui/Toast";

interface HeaderProps {
  repo?: string;
  path?: string;
  ref_?: string;
  reviewerName?: string;
  onIdentityClick?: () => void;
  onSignInClick?: () => void;
}

export function Header({ repo, path, ref_ = "HEAD", reviewerName, onIdentityClick, onSignInClick }: HeaderProps) {
  const { data: session } = useSession();
  const { toast, show: showToast, dismiss: dismissToast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const handleExport = async (mode: "file" | "pr") => {
    if (!repo || !path) return;
    setExporting(true);
    setShowExportMenu(false);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, path, ref: ref_, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Export failed", "error");
        return;
      }
      showToast(
        mode === "file" ? "File saved to GitHub!" : "Pull request opened!",
        "success"
      );
      setTimeout(() => window.open(data.url, "_blank"), 500);
    } catch {
      showToast("Export failed", "error");
    } finally {
      setExporting(false);
    }
  };

  const [showShare, setShowShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  const shareUrl =
    typeof window !== "undefined" && repo && path
      ? `${window.location.origin}/review?${new URLSearchParams({ repo, path, ref: ref_ })}`
      : null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Close share popover on outside click
  useEffect(() => {
    if (!showShare) return;
    const handler = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShowShare(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showShare]);

  const isViewOnly = !session && reviewerName === "__view_only__";
  const displayName = session?.user?.name ?? (isViewOnly ? "Viewing only" : reviewerName);

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 h-14 flex items-center justify-between gap-4">
      {/* Left: brand + doc title */}
      <div className="flex items-center gap-3 min-w-0">
        <a
          href="/"
          title="markdown-docs"
          className="text-gray-800 dark:text-gray-100 shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <svg width="28" height="26" viewBox="0 0 28 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="1" y="1" width="26" height="18" rx="4" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M8 19 L11 24 L14 19" fill="currentColor"/>
            <text x="14" y="13.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fontFamily="ui-monospace,monospace" fill="currentColor">md</text>
          </svg>
        </a>
        {repo && path && (() => {
          const repoName = repo.split("/").pop() ?? repo;
          const fileName = (path.split("/").pop() ?? path).replace(/\.md$/i, "");
          return (
            <>
              {/* Mobile: [repo] filename */}
              <span className="text-sm text-gray-600 dark:text-gray-300 truncate sm:hidden">
                [{repoName}] {fileName}
              </span>
              {/* Desktop: full owner/repo/path */}
              <span className="text-gray-300 dark:text-gray-600 hidden sm:inline">/</span>
              <span className="text-sm text-gray-500 dark:text-gray-400 truncate hidden sm:inline">
                {repo}/{path}
              </span>
            </>
          );
        })()}
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>

        {displayName && (
          onIdentityClick ? (
            <button
              onClick={onIdentityClick}
              title="Change identity"
              className={`text-xs text-gray-500 dark:text-gray-400 underline underline-offset-2 hover:text-gray-800 dark:hover:text-gray-200 transition-colors ${isViewOnly ? "block" : "hidden sm:block"}`}
            >
              {displayName}
            </button>
          ) : (
            <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:block">
              {displayName}
            </span>
          )
        )}

        {/* Share button */}
        {repo && path && (
          <div className="relative" ref={shareRef}>
            <button
              onClick={() => setShowShare((v) => !v)}
              title="Share"
              className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                <polyline points="16 6 12 2 8 6" />
                <line x1="12" y1="2" x2="12" y2="15" />
              </svg>
            </button>
            {showShare && (
              <div className="absolute right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg p-4 w-80 z-50">
                <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-2">Share this review link</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={shareUrl ?? ""}
                    className="flex-1 border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-gray-700 focus:outline-none"
                    onFocus={(e) => e.target.select()}
                  />
                  <Button size="sm" onClick={handleCopy}>
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                  Anyone with this link can view and comment.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Export button (developer only — needs GitHub session) */}
        {session && repo && path && (
          <div className="relative">
            <Button
              size="sm"
              onClick={() => setShowExportMenu((v) => !v)}
              disabled={exporting}
            >
              {exporting ? "Saving…" : <><span className="sm:hidden">Save</span><span className="hidden sm:inline">Save to GitHub</span></>}
            </Button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 w-44 z-50">
                <button
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                  onClick={() => handleExport("file")}
                >
                  Commit file directly
                </button>
                <button
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                  onClick={() => handleExport("pr")}
                >
                  Open a Pull Request
                </button>
              </div>
            )}
          </div>
        )}

        {session ? (
          <button
            onClick={() => signOut()}
            title="Sign out"
            className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => onSignInClick ? onSignInClick() : signIn("github")}>
            Sign in
          </Button>
        )}
      </div>

      {toast && (
        <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />
      )}
    </header>
  );
}
