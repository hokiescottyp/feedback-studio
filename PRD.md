# PRD: markdown-docs — Markdown Review & Annotation Tool

**Version:** 1.0
**Date:** 2026-03-20
**Author:** Claude Code
**Project:** markdown-docs
**Status:** Draft — Pending Review

---

## 1. Problem Statement

AI-assisted development (with tools like Claude Code) generates a lot of documents — PRDs, architecture designs, feature specs — stored as markdown in GitHub. When these need review from a non-technical stakeholder (e.g., a family member, a domain expert, a client), the current workflow is broken:

- Export to Google Docs → lose the GitHub connection
- Reviewer adds comments in Google Docs → manually copy feedback back to a file
- Feed back to Claude Code → lossy, error-prone, disconnected

**The result:** reviewer feedback is disconnected from the AI development loop.

---

## 2. Goal

Create a lightweight web app that lets any person with a browser annotate a markdown file stored in GitHub — and write their comments back to GitHub in a format that Claude Code can immediately consume as context.

**The loop:**

```
Claude Code writes docs/prd.md
    → committed to GitHub
    → developer shares /review?repo=... link with reviewer
    → reviewer highlights text and adds comments (no GitHub account needed)
    → developer clicks "Save to GitHub"
    → docs/prd.reviewed.md written to repo with all comments embedded
    → developer feeds prd.reviewed.md to Claude Code
    → Claude reads structured feedback and acts on it
```

---

## 3. Users

| User | Description | Technical Level |
|---|---|---|
| Developer | Creates docs via Claude Code. Shares review links. Exports annotated files to GitHub. | Technical |
| Reviewer | Opens a shared link, reads the doc, adds inline comments. Typically a non-technical collaborator (family, client, domain expert). | Non-technical |

---

## 4. Core Features

### 4.1 Open Any GitHub Markdown File
- Developer enters a repo + file path on the landing page (or navigates directly via URL)
- App fetches and renders the markdown with full GitHub Flavored Markdown support
- Shareable review URL: `/review?repo=owner/repo&path=docs/prd.md`
- Public repos: no login required to view
- Private repos: developer must be signed in with GitHub

### 4.2 Reviewer Login (Name-Only, No GitHub Account)
- Reviewer opens the shared URL
- If not yet identified, a prompt appears: "Enter your name to add comments"
- Reviewer enters display name (e.g., "Dad") and taps Continue
- Firebase Anonymous Auth creates a session; display name stored in Firestore
- Reviewer can now add comments; their name appears on all their comments
- Session persists for 7 days in a signed cookie

### 4.3 Inline Comments (Google Docs Style)
- Reviewer selects text in the rendered document (click-drag on desktop, long-press on mobile)
- A floating "Add Comment" button appears near the selection
- Reviewer types their comment and submits
- The selected text is highlighted in the document
- Comment appears in the sidebar (desktop) or bottom sheet (mobile)
- Comments are persisted to Firestore

### 4.4 Multi-User Real-Time Viewing
- Multiple reviewers can have the document open simultaneously
- When one person adds a comment, it appears for all others in real-time via Firestore `onSnapshot`
- All highlights and comments are visible to everyone viewing the same URL

### 4.5 Comment Management
- View all comments in the sidebar / bottom sheet
- Reply to a comment (one level of threading)
- Mark a comment as resolved (collapses it in the sidebar)
- Delete own comments

### 4.6 Save to GitHub
- Developer clicks "Save to GitHub" in the header
- App builds an annotated markdown file:
  - **Original document content unchanged** above a horizontal divider
  - All unresolved comments in a structured `## Review Comments` section below
  - Each comment: reviewer name, ISO timestamp, quoted anchor text, comment body
  - Delimited by HTML comment markers Claude Code can reliably detect
- Developer chooses export mode: direct file commit or Pull Request
- Returns a link to the new GitHub file or PR

### 4.7 Mobile Support (iPhone + iPad)
- Full functionality on iOS Safari
- Text selection via long-press with native iOS selection handles
- "Add Comment" popover appears above the selection
- Comments accessible via a slide-up bottom sheet
- Responsive layout: single column on mobile, two-column on desktop

---

## 5. Non-Goals (v1.0)

- No real-time collaborative editing of the document text itself
- No document version history or diff view
- No email or push notifications to reviewers
- No non-markdown file types
- No user management or admin dashboard
- No billing or subscriptions

---

## 6. User Flows

### Flow A: Developer Shares a Doc for Review
1. Developer signs in with GitHub on the landing page
2. Pastes a GitHub repo + file path (e.g., `hokiescottyp/my-cc` + `docs/prd.md`)
3. Document renders in two-column layout
4. Developer copies the URL and sends it to the reviewer (text, email, etc.)

### Flow B: Reviewer Adds Comments (Mobile)
1. Reviewer opens link on iPhone
2. Sees the rendered document; a name prompt appears
3. Enters "Dad" → taps Continue
4. Long-presses a sentence to select it
5. Taps "Add Comment" in the popover
6. Types comment, taps Submit
7. Text is highlighted; comment count badge appears
8. Taps the highlight → bottom sheet slides up showing the comment thread
9. Continues reading and adding more comments

### Flow C: Developer Exports to GitHub
1. Developer reviews comments in the sidebar, resolves addressed ones
2. Clicks "Save to GitHub" in the header
3. Chooses: "Commit file" or "Open PR"
4. Gets a GitHub link to `docs/prd.reviewed.md`
5. Opens Claude Code: _"Review the feedback in docs/prd.reviewed.md and update the implementation plan accordingly."_

---

## 7. Functional Requirements

### Authentication
- `FR-1`: Developer authenticates via GitHub OAuth (NextAuth.js). Required scope: `repo`.
- `FR-2`: Reviewer provides a display name; receives a Firebase Anonymous Auth session.
- `FR-3`: Reviewer session persists in a signed cookie for 7 days.
- `FR-4`: Unauthenticated users can view public repo documents but cannot add comments.

### Document Loading
- `FR-5`: App fetches raw markdown from the GitHub Contents API using the developer's OAuth token.
- `FR-6`: App renders GitHub Flavored Markdown (tables, task lists, strikethrough, code blocks).
- `FR-7`: The review URL is shareable — anyone with the link can view the document.

### Comments
- `FR-8`: Any named user can create comments on a document.
- `FR-9`: Comments are anchored by surrounding context text (anchorBefore + anchorText + anchorAfter), not character offsets.
- `FR-10`: Anchor restoration runs after every render to re-apply highlight spans.
- `FR-11`: If an anchor is not found in the current document, the comment is shown as "anchor lost" — never silently dropped.
- `FR-12`: New comments appear for all viewers within 2 seconds via Firestore real-time updates.
- `FR-13`: Only the comment author (`authorUid`) can edit or delete their comment.
- `FR-14`: Any signed-in user can mark a comment as resolved.

### Export
- `FR-15`: The exported markdown file preserves the original document content exactly above a divider.
- `FR-16`: All unresolved comments are embedded below the divider in a `## Review Comments` section.
- `FR-17`: Each comment entry includes: reviewer name, ISO 8601 timestamp, quoted anchor text, comment body.
- `FR-18`: The comments section is delimited by `<!-- REVIEW COMMENTS -->` and `<!-- END REVIEW COMMENTS -->` HTML comment markers.
- `FR-19`: Developer can choose between direct file commit and Pull Request.
- `FR-20`: File writes use the developer's GitHub OAuth access token (stored server-side in session).

### Mobile
- `FR-21`: Text selection and comment creation work on iOS Safari 16+ (iPhone and iPad).
- `FR-22`: On screens narrower than 768px, comments appear in a slide-up bottom sheet.
- `FR-23`: All form inputs use `font-size: 16px` minimum to prevent iOS auto-zoom.
- `FR-24`: Layout respects iOS safe area insets (`env(safe-area-inset-*)`).

---

## 8. Non-Functional Requirements

- `NFR-1`: Document renders within 2 seconds on standard broadband.
- `NFR-2`: Real-time comment delivery within 2 seconds.
- `NFR-3`: Works on iOS Safari 16+, Chrome 120+, Safari 17+.
- `NFR-4`: GitHub access token is never sent to the client — all Octokit calls are server-side only.
- `NFR-5`: Reviewer JWT is validated server-side on all comment write API calls.
- `NFR-6`: Document content is cached for 5 minutes to avoid GitHub API rate limit exhaustion.

---

## 9. Tech Stack Summary

| Concern | Technology | Notes |
|---|---|---|
| Framework | Next.js 14 (App Router) | Vercel Hobby (free) |
| Styling | Tailwind CSS + Typography plugin | |
| Dev Auth | NextAuth.js + GitHub OAuth | Preserves access token for Octokit |
| Reviewer Auth | Firebase Anonymous Auth | No account needed |
| Database + Realtime | Firestore (Firebase Spark — free) | `onSnapshot` for live updates |
| GitHub API | `@octokit/rest` | Server-side only |
| Markdown | `react-markdown` + `remark-gfm` | Full GFM |

---

## 10. Success Criteria

1. Developer can share a link to any GitHub markdown file and receive inline comments from a non-technical reviewer without that person needing a GitHub account.
2. Reviewer can add comments on iPhone Safari without installing anything.
3. Saving to GitHub produces a `.reviewed.md` file that Claude Code can interpret and act on without additional explanation.
4. The original document is preserved exactly — zero modifications to source content above the divider.
5. The full cycle (share → review → export → Claude Code) takes under 10 minutes for a typical PRD.
