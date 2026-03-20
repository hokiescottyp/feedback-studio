"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { Button } from "@/components/ui/Button";

export default function HomePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [repo, setRepo] = useState("");
  const [path, setPath] = useState("");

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
    <main className="min-h-screen flex flex-col items-center justify-center px-4 bg-gray-50">
      <div className="w-full max-w-md">
        {/* Hero */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">markdown-docs</h1>
          <p className="text-gray-500 mt-2 text-sm">
            Review GitHub markdown files with inline comments.
            <br />
            Save feedback back to GitHub — ready for Claude Code.
          </p>
        </div>

        {/* Open a file */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <form onSubmit={handleOpen} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                GitHub File URL (paste to auto-fill)
              </label>
              <input
                type="url"
                placeholder="https://github.com/owner/repo/blob/main/docs/prd.md"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{ fontSize: "16px" }}
                onChange={(e) => handleUrlPaste(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Repo (owner/name)
                </label>
                <input
                  type="text"
                  placeholder="hokiescottyp/my-cc"
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={{ fontSize: "16px" }}
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  File path
                </label>
                <input
                  type="text"
                  placeholder="docs/prd.md"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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

        {/* Auth status */}
        <div className="mt-4 text-center text-sm text-gray-500">
          {session ? (
            <span>
              Signed in as{" "}
              <span className="font-medium text-gray-700">{session.githubLogin}</span>
              {" · "}
              <button
                className="text-blue-600 hover:underline"
                onClick={() => signIn("github")}
              >
                Switch account
              </button>
            </span>
          ) : (
            <span>
              <button
                className="text-blue-600 hover:underline"
                onClick={() => signIn("github")}
              >
                Sign in with GitHub
              </button>{" "}
              to access private repos and export comments
            </span>
          )}
        </div>
      </div>
    </main>
  );
}
