"use client";

import { PinCommentThread } from "@/components/comments/PinCommentThread";
import type { PrototypeComment, PrototypeCommentNode } from "@/types/prototype";

interface PrototypeSidebarProps {
  comments: PrototypeComment[];
  repo: string;
  path: string;
  ref_: string;
  currentUid: string | null;
  isOwner?: boolean;
  focusedCommentId: string | null;
  onFocusComment: (id: string) => void;
  onPinFocus?: (pinIndex: number) => void;
  onCommentSubmitted?: () => void;
  onCommentDeleted?: (id: string) => void;
  onCommentUpdated?: (id: string, body: string) => void;
  onCommentResolved?: (id: string, resolved: boolean) => void;
}

/**
 * Build a flat tree of root PrototypeCommentNodes (with replies nested).
 * Only returns root comments (parentId === null), sorted by createdAt.
 */
function buildRootThreads(comments: PrototypeComment[]): PrototypeCommentNode[] {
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
  const byDate = (a: PrototypeCommentNode, b: PrototypeCommentNode) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  const sortTree = (nodes: PrototypeCommentNode[]) => {
    nodes.sort(byDate);
    for (const n of nodes) sortTree(n.replies);
  };
  sortTree(roots);
  return roots;
}

export function PrototypeSidebar({
  comments,
  repo,
  path,
  ref_,
  currentUid,
  isOwner,
  focusedCommentId,
  onFocusComment,
  onPinFocus,
  onCommentSubmitted,
  onCommentDeleted,
  onCommentUpdated,
  onCommentResolved,
}: PrototypeSidebarProps) {
  const roots = buildRootThreads(comments);
  const activeCount = roots.filter((n) => !n.resolved).length;

  return (
    <aside className="hidden md:flex flex-col w-80 border-l border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          Feedback
          {activeCount > 0 && (
            <span className="ml-2 bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 text-xs">
              {activeCount}
            </span>
          )}
        </h2>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        {roots.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center mt-8">
            No feedback yet.
            <br />
            Toggle Comment Mode and click anything to leave feedback.
          </p>
        ) : (
          roots.map((node, index) => (
            <PinCommentThread
              key={node.id}
              node={node}
              pinNumber={index + 1}
              repo={repo}
              path={path}
              ref_={ref_}
              currentUid={currentUid}
              isOwner={isOwner}
              focused={focusedCommentId === node.id}
              onFocus={() => {
                onFocusComment(node.id);
                onPinFocus?.(index);
              }}
              onCommentSubmitted={onCommentSubmitted}
              onCommentDeleted={onCommentDeleted}
              onCommentUpdated={onCommentUpdated}
              onCommentResolved={onCommentResolved}
            />
          ))
        )}
      </div>
    </aside>
  );
}
