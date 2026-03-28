"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { Button } from "@/components/ui/Button";
import { RepoBrowser } from "@/components/github/RepoBrowser";

export default function HomePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [repo, setRepo] = useState("");
  const [path, setPath] = useState("");
  const [showBrowser, setShowBrowser] = useState(false);

  const handleOpen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo.trim() || !path.trim()) return;
    const params = new URLSearchParams({ repo: repo.trim(), path: path.trim() });
    router.push(`/review?${params}`);
  };

  // Also accept a full GitHub URL and parse it
  const handleUrlPaste = (url: string) => {
    const match = url.match(/github\.com\/([^/]+\/[^/]+)\/blob\/[^/]+\/(.+)/);
    if (match) {
      setRepo(match[1]);
      setPath(match[2]);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 bg-gray-50 dark:bg-gray-950">
      <div className="w-full max-w-md">
        {/* Hero */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="text-blue-600 dark:text-blue-400">
              <rect x="2" y="2" width="22" height="20" rx="4" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M2 18 L8 24 L8 18" fill="currentColor"/>
              <circle cx="25" cy="25" r="6" fill="currentColor"/>
              <path d="M22.5 25 L24.2 26.7 L27.5 23.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Feedback Studio</h1>
          </div>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
            Review markdown docs and HTML prototypes with inline comments.
            <br />
            Save feedback back to GitHub — ready for Claude Code.
          </p>
        </div>

        {/* Browse repos (GitHub users) */}
        {session ? (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm mb-4">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Signed in as{" "}
              <span className="font-medium text-gray-800">{session.githubLogin}</span>
            </p>
            <Button className="w-full" onClick={() => setShowBrowser(true)}>
              Browse my GitHub files
            </Button>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm mb-4 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
              Sign in to browse your repos directly
            </p>
            <Button className="w-full" onClick={() => signIn("github")}>
              Sign in with GitHub
            </Button>
          </div>
        )}

        {/* Manual URL entry (always available) */}
        <details className="group">
          <summary className="text-sm text-gray-400 dark:text-gray-500 cursor-pointer hover:text-gray-600 dark:hover:text-gray-300 text-center list-none mb-3">
            Or enter a URL manually ›
          </summary>
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
            <form onSubmit={handleOpen} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  GitHub File URL (paste to auto-fill)
                </label>
                <input
                  type="url"
                  placeholder="https://github.com/owner/repo/blob/main/docs/prd.md"
                  className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  style={{ fontSize: "16px" }}
                  onChange={(e) => handleUrlPaste(e.target.value)}
                />
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Repo (owner/name)
                  </label>
                  <input
                    type="text"
                    placeholder="hokiescottyp/my-cc"
                    value={repo}
                    onChange={(e) => setRepo(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    style={{ fontSize: "16px" }}
                    required
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    File path
                  </label>
                  <input
                    type="text"
                    placeholder="docs/prd.md"
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    style={{ fontSize: "16px" }}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full">
                Open for Review
              </Button>
            </form>
          </div>
        </details>

        {/* Sign-out link */}
        {session && (
          <div className="mt-4 text-center text-sm text-gray-400 dark:text-gray-500">
            <button
              className="hover:underline"
              onClick={() => signIn("github")}
            >
              Switch account
            </button>
          </div>
        )}
      </div>

      {showBrowser && <RepoBrowser onClose={() => setShowBrowser(false)} />}
    </main>
  );
}
