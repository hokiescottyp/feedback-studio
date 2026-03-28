"use client";

import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { signInAnonymously } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import { Header } from "@/components/layout/Header";
import { DocumentViewer } from "@/components/document/DocumentViewer";
import { PrototypeViewer } from "@/components/prototype/PrototypeViewer";
import { Button } from "@/components/ui/Button";
import type { RequestUser } from "@/types";

function ReviewPageInner() {
  const searchParams = useSearchParams();
  const repo = searchParams.get("repo") ?? "";
  const path = searchParams.get("path") ?? "";
  const ref_ = searchParams.get("ref") ?? "HEAD";

  const { data: session } = useSession();

  // Reviewer state: null = unknown, "" = needs name, "Name" = identified
  const [reviewerName, setReviewerName] = useState<string | null>(null);
  const [docVersion, setDocVersion] = useState<string | null>(null);
  const [reviewerUid, setReviewerUid] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");

  // Sign into Firebase anonymously on mount so the Firestore client SDK has
  // auth credentials. GitHub users authenticate via NextAuth (not Firebase),
  // so without this the onSnapshot listener is blocked by security rules.
  useEffect(() => {
    signInAnonymously(getClientAuth()).catch(() => {});
  }, []);

  // Check for existing reviewer cookie on mount
  useEffect(() => {
    // The cookie is HttpOnly, so we can't read it from JS.
    // We probe the API to see if we're authenticated as a reviewer.
    fetch("/api/reviewer/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.displayName) {
          setReviewerName(data.displayName);
          setReviewerUid(data.uid ?? null);
        } else {
          setReviewerName(""); // needs name entry
        }
      })
      .catch(() => setReviewerName(""));
  }, []);

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSavingName(true);
    setNameError("");
    try {
      // Sign in anonymously with Firebase to get a verifiable ID token
      const credential = await signInAnonymously(getClientAuth());
      const idToken = await credential.user.getIdToken();

      const res = await fetch("/api/reviewer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: nameInput.trim(), idToken }),
      });

      if (!res.ok) {
        const err = await res.json();
        setNameError(err.error ?? "Failed to save name");
        return;
      }

      const data = await res.json();
      setReviewerName(nameInput.trim());
      setReviewerUid(data.uid ?? null);
    } catch (err) {
      setNameError("Something went wrong. Please try again.");
    } finally {
      setSavingName(false);
    }
  };

  const currentUid = session?.githubLogin ?? reviewerUid ?? null;
  const isIdentified = !!session || (reviewerName !== null && reviewerName !== "");
  const isOwner = !!session;

  const fileType = path?.endsWith(".html") ? "html" : "md";

  const requestUser: RequestUser | null = isIdentified
    ? {
        uid: currentUid ?? "",
        displayName: session?.user?.name ?? reviewerName ?? "",
        avatarUrl: session?.user?.image ?? null,
        isGitHubUser: isOwner,
        accessToken: (session as { accessToken?: string } | null)?.accessToken,
      }
    : null;

  if (!repo || !path) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400 text-sm">
        No document specified. <a href="/" className="text-blue-600 underline ml-1">Go back</a>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <Header
        repo={repo}
        path={path}
        ref_={ref_}
        docVersion={docVersion}
        reviewerName={reviewerName ?? undefined}
        onIdentityClick={!session && reviewerName === "__view_only__" ? () => setReviewerName("") : undefined}
        onSignInClick={!session ? () => setReviewerName("") : undefined}
      />

      {/* Name entry modal — shown to unauthenticated visitors */}
      {!session && reviewerName === "" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Who are you?</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Enter your name to add comments. No account needed.
            </p>
            <form onSubmit={handleNameSubmit} className="flex flex-col gap-3">
              <input
                type="text"
                placeholder="e.g. Dad, Alice, Marketing Team…"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                style={{ fontSize: "16px" }}
                autoFocus
                required
              />
              {nameError && <p className="text-xs text-red-600">{nameError}</p>}
              <Button type="submit" disabled={savingName || !nameInput.trim()}>
                {savingName ? "Joining…" : "Start Reviewing"}
              </Button>
              <div className="relative flex items-center gap-2 my-1">
                <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
                <span className="text-xs text-gray-400 dark:text-gray-500">or</span>
                <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => signIn("github")}
              >
                Sign in with GitHub
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReviewerName("__view_only__")}
              >
                Just viewing (no comments)
              </Button>
            </form>
          </div>
        </div>
      )}

      {fileType === "html" ? (
        <PrototypeViewer
          repo={repo}
          path={path}
          ref_={ref_}
          user={requestUser}
        />
      ) : (
        <DocumentViewer
          repo={repo}
          path={path}
          ref_={ref_}
          currentUid={isIdentified ? currentUid : null}
          isOwner={isOwner}
          onVersionDetected={setDocVersion}
        />
      )}
    </div>
  );
}

export default function ReviewClient() {
  return (
    <Suspense>
      <ReviewPageInner />
    </Suspense>
  );
}
