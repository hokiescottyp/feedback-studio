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
  docVersion?: string | null;
  reviewerName?: string;
  onIdentityClick?: () => void;
  onSignInClick?: () => void;
}

export function Header({ repo, path, ref_ = "HEAD", docVersion, reviewerName, onIdentityClick, onSignInClick }: HeaderProps) {
  const { data: session } = useSession();
  const { toast, show: showToast, dismiss: dismissToast } = useToast();
  const [exporting, setExporting] = useState(false);

  const isHtml = path?.endsWith(".html") ?? false;

  const handleExport = async () => {
    if (!repo || !path) return;
    setExporting(true);
    try {
      const body = isHtml
        ? { repo, path, ref: ref_, fileType: "html", mode: "file" }
        : { repo, path, ref: ref_, mode: "pr" };
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Export failed", "error");
        return;
      }
      if (isHtml) {
        showToast("Feedback saved to GitHub!", "success");
      } else {
        showToast("Pull request opened!", "success");
        setTimeout(() => window.open(data.url, "_blank"), 500);
      }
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
          title="Feedback Studio"
          className="text-gray-800 dark:text-gray-100 shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="2" y="2" width="22" height="20" rx="4" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M2 18 L8 24 L8 18" fill="currentColor"/>
            <circle cx="25" cy="25" r="6" fill="currentColor"/>
            <path d="M22.5 25 L24.2 26.7 L27.5 23.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </a>
        {repo && path && (() => {
          const repoName = repo.split("/").pop() ?? repo;
          const fileName = (path.split("/").pop() ?? path).replace(/\.(md|html)$/i, "");
          const versionMatch = fileName.match(/v\d+(?:\.\d+)*/i);
          const version = versionMatch ? versionMatch[0].toLowerCase() : (docVersion ?? null);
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
              {version && (
                <span className="shrink-0 inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300 ring-1 ring-inset ring-blue-600/20 dark:ring-blue-500/30">
                  {version}
                </span>
              )}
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
          <Button size="sm" onClick={handleExport} disabled={exporting}>
            {exporting ? "Saving…" : <><span className="sm:hidden">Save</span><span className="hidden sm:inline">{isHtml ? "Save Feedback to GitHub" : "Save to GitHub"}</span></>}
          </Button>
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
