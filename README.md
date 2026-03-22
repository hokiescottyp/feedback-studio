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

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/hokiescottyp/markdown-docs.git
cd markdown-docs
npm install
```

### 2. Set up environment variables

Copy the example file and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `NEXTAUTH_URL` | Your app's base URL (e.g. `http://localhost:3000`) |
| `NEXTAUTH_SECRET` | Random secret — `openssl rand -base64 32` |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app client secret |
| `REVIEWER_JWT_SECRET` | Secret for signing reviewer session cookies — `openssl rand -base64 32` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase project API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |
| `FIREBASE_ADMIN_PROJECT_ID` | Firebase Admin project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Firebase Admin service account email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Firebase Admin private key |

**GitHub OAuth app** — create one at github.com/settings/developers. Set the callback URL to `{NEXTAUTH_URL}/api/auth/callback/github`. The app requests `repo` and `read:user` scopes.

**Firebase** — create a project at console.firebase.google.com. Enable Firestore and Anonymous Authentication. Download a service account key for the Admin SDK variables.

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage

### Reviewing a document

1. Enter a GitHub repo (`owner/repo`) and file path on the home page, or browse your repos after signing in
2. Select any text in the rendered document — an **Add Comment** button appears
3. Type your comment and submit; the selected text is highlighted in the document and your comment appears in the sidebar
4. Click a comment in the sidebar to focus it (the highlight in the document brightens); click the highlight in the document to focus the sidebar card

### Exporting comments

Sign in with GitHub, then click **Save to GitHub**. Choose between:

- **Direct commit** — writes `filename.reviewed.md` to the same branch
- **Pull request** — creates a dated branch, commits the file, and opens a PR

The exported file preserves the original content above a divider, followed by a structured `## Review Comments` section with each comment attributed to its author, timestamp, anchor quote, and body. Replies are nested. The section is wrapped in HTML comment delimiters so Claude Code can parse it.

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

## Deployment

The app is designed for Vercel. Set all environment variables in the Vercel project settings and deploy from the main branch. The GitHub OAuth callback URL should be updated to match your production domain.

---

<!-- REVIEW COMMENTS — generated by markdown-docs on 2026-03-21 -->
<!-- Feed this file back to Claude Code: reviewer feedback is in the section below -->

## Review Comments

### [hokiescottyp] — 2026-03-21T23:17:35.601Z
> **On:** "Getting Started"

Eliminate this getting started section

---

### [hokiescottyp] — 2026-03-21T23:19:00.758Z
> **On:** "Reviewing a document"

Add something about edit, reply, resolve and delete features.

---

### [hokiescottyp] — 2026-03-21T23:19:25.227Z
> **On:** "Deployment"

Remove the deployment section

---

<!-- END REVIEW COMMENTS -->

---

<!-- REVIEW COMMENTS — generated by markdown-docs on 2026-03-22 -->
<!-- Feed this file back to Claude Code: reviewer feedback is in the section below -->

## Review Comments

### [hokiescottyp] — 2026-03-21T23:17:35.601Z
> **On:** "Getting Started"

Eliminate the getting started section

---

### [hokiescottyp] — 2026-03-21T23:19:00.758Z
> **On:** "Reviewing a document"

Add something about edit, reply, resolve and delete features.

---

### [hokiescottyp] — 2026-03-21T23:19:25.227Z
> **On:** "Deployment"

Remove the deployment section

---

<!-- END REVIEW COMMENTS -->