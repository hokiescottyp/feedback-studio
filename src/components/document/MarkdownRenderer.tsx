"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { forwardRef, useRef } from "react";
import dynamic from "next/dynamic";
import type { Comment } from "@/types";

const MermaidDiagram = dynamic(
  () => import("./MermaidDiagram").then((m) => ({ default: m.MermaidDiagram })),
  { ssr: false, loading: () => <div className="my-4 h-[480px] rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 animate-pulse" /> }
);

interface MarkdownRendererProps {
  content: string;
  onHighlightClick?: (commentId: string) => void;
  comments?: Comment[];
  diagramMode?: "browse" | "comment";
  onDiagramNodeClick?: (diagramIndex: number, nodeId: string, nodeLabel: string) => void;
  onDiagramPinClick?: (commentId: string) => void;
  focusedCommentId?: string | null;
}

export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  ({ content, onHighlightClick, comments = [], diagramMode = "browse", onDiagramNodeClick, onDiagramPinClick, focusedCommentId }, ref) => {
    // Counter reset each render so mermaid blocks get stable 0-based indices
    const diagramCounterRef = useRef(0);
    diagramCounterRef.current = 0;

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const mark = (e.target as Element).closest("mark[data-comment-id]");
      if (mark && onHighlightClick) {
        onHighlightClick((mark as HTMLElement).dataset.commentId!);
      }
    };

    return (
      <div
        ref={ref}
        className="prose prose-gray dark:prose-invert max-w-none prose-headings:scroll-mt-20
          prose-code:before:content-none prose-code:after:content-none
          prose-code:bg-gray-100 dark:prose-code:bg-gray-800 prose-code:px-1 prose-code:py-0.5 prose-code:rounded
          prose-pre:bg-gray-900 prose-pre:text-gray-100
          [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:rounded-none"
        onClick={handleClick}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSlug]}
          components={{
            code({ className, children, ...props }) {
              const lang = /language-(\w+)/.exec(className ?? "")?.[1];
              if (lang === "mermaid") {
                const index = diagramCounterRef.current++;
                return (
                  <MermaidDiagram
                    code={String(children).trim()}
                    diagramIndex={index}
                    comments={comments}
                    mode={diagramMode}
                    onNodeClick={(nodeId, nodeLabel) => onDiagramNodeClick?.(index, nodeId, nodeLabel)}
                    onPinClick={(commentId) => onDiagramPinClick?.(commentId)}
                    focusedCommentId={focusedCommentId ?? null}
                  />
                );
              }
              // Default code rendering
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
    );
  }
);

MarkdownRenderer.displayName = "MarkdownRenderer";
