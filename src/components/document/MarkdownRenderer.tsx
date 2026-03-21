"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { forwardRef } from "react";

interface MarkdownRendererProps {
  content: string;
  onHighlightClick?: (commentId: string) => void;
}

export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  ({ content, onHighlightClick }, ref) => {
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
        >
          {content}
        </ReactMarkdown>
      </div>
    );
  }
);

MarkdownRenderer.displayName = "MarkdownRenderer";
