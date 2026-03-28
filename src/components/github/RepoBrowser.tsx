"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

interface Repo {
  fullName: string;
  description: string | null;
  private: boolean;
  defaultBranch: string;
}

interface TreeEntry {
  name: string;
  path: string;
  type: "file" | "dir";
}

interface RepoBrowserProps {
  onClose: () => void;
}

export function RepoBrowser({ onClose }: RepoBrowserProps) {
  const router = useRouter();
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);

  const [breadcrumbs, setBreadcrumbs] = useState<string[]>([]);
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [loadingTree, setLoadingTree] = useState(false);

  // Fetch repos on mount
  useEffect(() => {
    fetch("/api/github/repos")
      .then((r) => r.json())
      .then((data) => setRepos(data.repos ?? []))
      .finally(() => setLoadingRepos(false));
  }, []);

  // Focus search on open
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Fetch branches when repo selected
  useEffect(() => {
    if (!selectedRepo) return;
    setLoadingBranches(true);
    fetch(`/api/github/branches?repo=${encodeURIComponent(selectedRepo.fullName)}`)
      .then((r) => r.json())
      .then((data) => setBranches(data.branches ?? []))
      .finally(() => setLoadingBranches(false));
  }, [selectedRepo]);

  // Fetch tree when branch or path changes
  useEffect(() => {
    if (!selectedRepo || !selectedBranch) return;
    setLoadingTree(true);
    const path = breadcrumbs.join("/");
    const params = new URLSearchParams({
      repo: selectedRepo.fullName,
      ref: selectedBranch,
      ...(path ? { path } : {}),
    });
    fetch(`/api/github/tree?${params}`)
      .then((r) => r.json())
      .then((data) => setEntries(data.entries ?? []))
      .finally(() => setLoadingTree(false));
  }, [selectedRepo, selectedBranch, breadcrumbs]);

  const filteredRepos = repos.filter(
    (r) =>
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (r.description ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectRepo = (repo: Repo) => {
    setSelectedRepo(repo);
    setSelectedBranch(null);
    setBranches([]);
    setBreadcrumbs([]);
    setEntries([]);
  };

  const handleSelectBranch = (branch: string) => {
    setSelectedBranch(branch);
    setBreadcrumbs([]);
    setEntries([]);
  };

  const handleEntry = (entry: TreeEntry) => {
    if (entry.type === "dir") {
      setBreadcrumbs((prev) => [...prev, entry.name]);
    } else {
      const params = new URLSearchParams({
        repo: selectedRepo!.fullName,
        path: entry.path,
        ref: selectedBranch!,
      });
      router.push(`/review?${params}`);
      onClose();
    }
  };

  const handleBreadcrumb = (index: number) => {
    setBreadcrumbs((prev) => prev.slice(0, index));
  };

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Breadcrumb nav label
  const navLabel = selectedRepo ? (
    <span className="text-sm font-medium text-gray-900 flex items-center gap-1 flex-wrap">
      <button className="text-blue-600 hover:underline font-normal" onClick={() => setSelectedRepo(null)}>
        Repos
      </button>
      <span className="text-gray-400">/</span>
      <button
        className="hover:underline"
        onClick={() => { setSelectedBranch(null); setBreadcrumbs([]); }}
      >
        {selectedRepo.fullName}
      </button>
      {selectedBranch && (
        <>
          <span className="text-gray-400">/</span>
          <button className="hover:underline" onClick={() => handleBreadcrumb(0)}>
            {selectedBranch}
          </button>
        </>
      )}
      {breadcrumbs.map((crumb, i) => (
        <span key={i} className="flex items-center gap-1">
          <span className="text-gray-400">/</span>
          <button className="hover:underline" onClick={() => handleBreadcrumb(i + 1)}>
            {crumb}
          </button>
        </span>
      ))}
    </span>
  ) : (
    <span className="font-semibold text-gray-900">Choose a repo</span>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 gap-3">
          {navLabel}
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none shrink-0"
          >
            ×
          </button>
        </div>

        {/* Repo list */}
        {!selectedRepo && (
          <>
            <div className="px-4 pt-3 pb-2">
              <input
                ref={searchRef}
                type="text"
                placeholder="Filter repos…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{ fontSize: "16px" }}
              />
            </div>
            <div className="overflow-y-auto flex-1">
              {loadingRepos ? (
                <div className="px-5 py-8 text-center text-sm text-gray-400">Loading repos…</div>
              ) : filteredRepos.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-gray-400">No repos found</div>
              ) : (
                filteredRepos.map((repo) => (
                  <button
                    key={repo.fullName}
                    className="w-full text-left px-5 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-0"
                    onClick={() => handleSelectRepo(repo)}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-800">{repo.fullName}</span>
                      {repo.private && (
                        <span className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                          private
                        </span>
                      )}
                    </div>
                    {repo.description && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{repo.description}</p>
                    )}
                  </button>
                ))
              )}
            </div>
          </>
        )}

        {/* Branch list */}
        {selectedRepo && !selectedBranch && (
          <div className="overflow-y-auto flex-1">
            {loadingBranches ? (
              <div className="px-5 py-8 text-center text-sm text-gray-400">Loading branches…</div>
            ) : branches.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-gray-400">No branches found</div>
            ) : (
              branches.map((branch) => (
                <button
                  key={branch}
                  className="w-full text-left px-5 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-0 flex items-center gap-3"
                  onClick={() => handleSelectBranch(branch)}
                >
                  <span className="text-base shrink-0">🌿</span>
                  <span className="text-sm text-gray-800">{branch}</span>
                  {branch === selectedRepo.defaultBranch && (
                    <span className="text-xs bg-blue-50 text-blue-500 px-1.5 py-0.5 rounded ml-auto">
                      default
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        {/* File tree */}
        {selectedRepo && selectedBranch && (
          <div className="overflow-y-auto flex-1">
            {loadingTree ? (
              <div className="px-5 py-8 text-center text-sm text-gray-400">Loading…</div>
            ) : entries.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-gray-400">
                No markdown or HTML files found here
              </div>
            ) : (
              entries.map((entry) => (
                <button
                  key={entry.path}
                  className="w-full text-left px-5 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-0 flex items-center gap-3"
                  onClick={() => handleEntry(entry)}
                >
                  <span className="text-base shrink-0">
                    {entry.type === "dir" ? "📁" : "📄"}
                  </span>
                  <span className="text-sm text-gray-800">{entry.name}</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
