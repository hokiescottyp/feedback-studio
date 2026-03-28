export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import ReviewClient from "./ReviewClient";

interface Props {
  searchParams: { repo?: string; path?: string; ref?: string };
}

export function generateMetadata({ searchParams }: Props): Metadata {
  const { repo, path } = searchParams;
  if (!repo || !path) {
    return { title: "GitHub Markdown Review" };
  }
  const filename = path.split("/").pop() ?? path;
  const [owner, repoName] = repo.split("/");
  const title = `Feedback Studio: ${owner} wants your comments on: [${repoName}] ${filename}`;
  return {
    title,
    openGraph: {
      title,
      description: `Review ${filename} in ${repo} — add inline comments and save feedback.`,
    },
  };
}

export default function ReviewPage() {
  return <ReviewClient />;
}
