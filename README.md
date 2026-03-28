# markdown-docs

A markdown review tool for AI-assisted development workflows. Non-technical reviewers can read and annotate GitHub-hosted markdown files directly in the browser — no GitHub account required. Developers can export the structured feedback back to GitHub as a file or pull request for Claude Code (or any AI tool) to consume.

## Features

- **Render any GitHub markdown file** — public repos work immediately; private repos require GitHub sign-in
- **Inline commenting** — select any text to anchor a comment to it; comments are highlighted in the document
- **Replies and threads** — comments support nested replies
- **Resolve / reopen** — resolved comments stay visible with a gray highlight and a "Resolved" badge; only Delete and Reopen actions are offered
- **Instant UI updates** — create, edit, delete, and resolve comments update the sidebar immediately without a page refresh
- **Document-order sidebar** — comments appear in the order their anchors appear in the document, not the order they were added
- **Export to GitHub** — save all comments back to the repo as a structured markdown file, either as a direct commit or a pull request
- **No GitHub account needed for reviewers** — reviewers enter a display name and get a signed session cookie; GitHub OAuth is only required for private repos and exporting
- **Dark mode** — theme toggle with localStorage persistence
- **Mobile-friendly** — desktop sidebar collapses to a bottom sheet on small screens

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Comments storage:** Firebase Firestore (via Firebase Admin SDK server-side, Firebase client SDK for anonymous auth)
- **Auth:** NextAuth v4 (GitHub OAuth for developers) + signed JWT cookies (anonymous reviewers)
- **GitHub API:** Octokit 
- **Markdown rendering:** react-markdown + remark-gfm + rehype-slug
- **Styling:** Tailwind CSS + @tailwindcss/typography
- **Data fetching:** SWR

## Usage

### Reviewing a document

1. Enter a GitHub repo (`owner/repo`) and file path on the home page, or browse your repos after signing in
2. Select any text in the rendered document — an **Add Comment** button appears
3. Type your comment and submit; the selected text is highlighted in the document and your comment appears in the sidebar
4. Click a comment in the sidebar to focus it (the highlight in the document brightens); click the highlight in the document to focus the sidebar card
5. **Edit** your own comment using the edit action on the comment card
6. **Reply** to any comment to start a threaded discussion
7. **Resolve** a comment to mark it as addressed — it collapses with a gray "Resolved" badge and can be reopened at any time
8. **Delete** your own comment to remove it from the document

### Exporting comments

Sign in with GitHub, then click **Save to GitHub**. Choose between:

- **Direct commit** — writes `filename.reviewed.md` to the same branch
- **Pull request** — creates a dated branch, commits the file, and opens a PR

The exported file preserves the original content above a divider, followed by a structured `## Review Comments` section with each comment attributed to its author, timestamp, anchor quote, and body. Replies are nested. The section is wrapped in HTML comment delimiters so Claude Code can parse it.

### Processing feedback with Claude Code

Once a reviewed file is in your repo, open it in [Claude Code](https://claude.ai/code) and run:

```
/md-review path/to/filename.reviewed.md
```

Claude will:
1. Parse all review comments from the file
2. Show you a summary of what it found before making any changes
3. Apply each comment's feedback to the document
4. Strip the `## Review Comments` section from the output
5. Commit the changes to a new branch and open a pull request for your review

A `feedback_processed_*.md` summary is written alongside the updated file, recording what was changed and flagging any comments whose anchor text could not be located.

## Project Structure

```
src/
  app/
    page.tsx              # Home / repo browser
    review/page.tsx       # Document review page
    api/
      auth/               # NextAuth GitHub OAuth
      comments/           # GET, POST, PATCH, DELETE comments
      documents/          # Fetch markdown from GitHub
      export/             # Export comments to GitHub
      reviewer/           # Reviewer session (no GitHub needed)
      github/             # Repo, tree, and branch browsing
  components/
    comments/             # CommentThread, CommentsSidebar, CommentForm
    document/             # DocumentViewer, MarkdownRenderer, SelectionPopover
    layout/               # MobileBottomSheet
  hooks/                  # useComments, useGitHubDoc, useTextSelection, useHighlights
  lib/
    anchoring/            # Text selection serialization and highlight restoration
  types/                  # Shared TypeScript types
```
