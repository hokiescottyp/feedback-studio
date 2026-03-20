# Implementation Plan: markdown-docs

## What This Is

A web app that lets you share a GitHub markdown file (PRD, design doc, etc.) with a reviewer (e.g., a non-technical collaborator), collect their inline comments, and write the annotated result back to GitHub as native markdown — so you can immediately feed it back to Claude Code.

**The loop:**
1. Claude Code generates `docs/prd.md` → committed to GitHub
2. You share a review link: `https://app.com/review?repo=you/my-cc&path=docs/prd.md`
3. Reviewer opens link, enters their name, highlights text, adds comments
4. You click "Save to GitHub" → writes `docs/prd.reviewed.md` to the same repo
5. You pass `prd.reviewed.md` to Claude Code as context → Claude reads reviewer feedback and acts on it

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 14 (App Router) + TypeScript | |
| Hosting | Vercel (Hobby — free) | Best Next.js 14 support |
| Styling | Tailwind CSS + `@tailwindcss/typography` | |
| Auth (developer) | NextAuth.js + GitHub OAuth | Keeps GitHub access token for file writes |
| Auth (reviewer) | Firebase Anonymous Auth + display name | No GitHub account needed |
| GitHub API | `@octokit/rest` | Uses developer's OAuth token server-side |
| Markdown render | `react-markdown` + `remark-gfm` + `rehype-slug` | Full GFM support |
| Database + Realtime | Firestore (Firebase Spark — free) | Built-in `onSnapshot` real-time |

---

## Architecture

```
[Developer] --GitHub OAuth--> NextAuth.js
[Reviewer]  --display name--> Firebase Anonymous Auth

[Both] --> /review page
  --> useGitHubDoc (SWR) --> /api/documents --> Octokit --> GitHub Contents API
  --> useComments (Firestore onSnapshot) --> live comment updates
  --> SelectionPopover --> /api/comments (POST) --> Firestore

[Developer] --> Export button --> /api/export
  --> exportFormat.ts (build annotated markdown)
  --> Octokit --> GitHub API (commit or PR)
```

---

## Directory Structure

```
markdown-docs/
├── .env.example
├── .gitignore
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx                    # Landing: enter GitHub file URL
    │   ├── globals.css
    │   ├── review/
    │   │   └── page.tsx               # /review?repo=owner/repo&path=file.md
    │   └── api/
    │       ├── auth/[...nextauth]/route.ts   # NextAuth handler
    │       ├── reviewer/route.ts             # POST: create reviewer session
    │       ├── documents/route.ts            # GET: fetch markdown via Octokit
    │       ├── comments/
    │       │   ├── route.ts                  # POST create, GET list
    │       │   └── [id]/route.ts             # PATCH, DELETE
    │       └── export/route.ts               # POST: write to GitHub
    ├── components/
    │   ├── layout/
    │   │   ├── Header.tsx
    │   │   └── MobileBottomSheet.tsx
    │   ├── document/
    │   │   ├── DocumentViewer.tsx
    │   │   ├── MarkdownRenderer.tsx
    │   │   └── SelectionPopover.tsx
    │   ├── comments/
    │   │   ├── CommentsSidebar.tsx
    │   │   ├── CommentThread.tsx
    │   │   └── CommentForm.tsx
    │   └── ui/
    │       ├── Button.tsx
    │       └── Toast.tsx
    ├── hooks/
    │   ├── useTextSelection.ts        # Serialize DOM selection → AnchorData
    │   ├── useComments.ts             # Firestore onSnapshot subscription
    │   ├── useHighlights.ts           # Inject <mark> spans after render
    │   └── useGitHubDoc.ts            # SWR fetch via /api/documents
    ├── lib/
    │   ├── auth.ts                    # NextAuth config (GitHub provider)
    │   ├── firebase.ts                # Firebase app + Firestore client init
    │   ├── firebase-admin.ts          # Firebase Admin SDK (server-side)
    │   ├── octokit.ts                 # Octokit factory using session token
    │   ├── anchoring/
    │   │   ├── serialize.ts           # DOM selection → AnchorData
    │   │   └── restore.ts             # AnchorData → inject highlight spans
    │   └── exportFormat.ts            # Build annotated markdown for GitHub
    ├── types/
    │   └── index.ts
    └── middleware.ts                  # Protect /review; validate reviewer JWT
```

---

## Firestore Data Model

```
/documents/{documentId}           documentId = base64(owner/repo::path::ref)
  repoOwner: string
  repoName: string
  filePath: string
  ref: string                      branch or "HEAD"
  fileSha: string | null
  createdAt: Timestamp

/documents/{documentId}/comments/{commentId}
  authorName: string               GitHub login or reviewer display name
  authorAvatar: string | null
  authorUid: string                Firebase UID (anonymous or GitHub-linked)
  anchorText: string               The selected text
  anchorBefore: string             Up to 100 chars before selection
  anchorAfter: string              Up to 100 chars after selection
  body: string
  parentId: string | null
  resolved: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
```

Firestore security rules:
- Anyone can read comments on a document
- Authenticated users (anonymous or otherwise) can create comments
- Only the comment's `authorUid` can update or delete it

---

## Text Anchoring

Comments are anchored by surrounding context text, not character offsets — resilient to React re-renders.

```ts
interface AnchorData {
  anchorText: string    // The selected text
  anchorBefore: string  // ≤100 chars before selection (disambiguation)
  anchorAfter: string   // ≤100 chars after selection (disambiguation)
}
```

**Serialize** (`lib/anchoring/serialize.ts`):
After `mouseup`/`touchend`, call `window.getSelection().getRangeAt(0)`, walk text nodes outward to collect context strings.

**Restore** (`lib/anchoring/restore.ts`):
After markdown renders (`useLayoutEffect`), walk all DOM text nodes via `TreeWalker`, concatenate to one string with offset map, search for `before+text+after`, inject `<mark data-comment-id="...">` spans at matching positions.

**Fallback**: Comment marked `anchorLost: true` if text not found — shown in sidebar without a highlight.

---

## GitHub Write-Back Format

Original document is **completely unchanged** above a divider. Comments appended below in a clearly delimited block Claude Code can parse:

```markdown
# Original PRD Title

[...full original document content, unchanged...]

---

<!-- REVIEW COMMENTS — generated by markdown-docs on 2026-03-20 -->
<!-- Feed this file back to Claude Code: reviewer feedback is below -->

## Review Comments

### [Dad] — 2026-03-20T14:32:00Z
> **On:** "The user authentication flow should use magic links"

This is confusing. Can we just use a password?

---

### [Dad] — 2026-03-20T14:35:00Z
> **On:** "PostgreSQL with Supabase for the database layer"

Why not use something simpler?

---
<!-- END REVIEW COMMENTS -->
```

**Export modes (developer chooses):**
- `file` — commits `docs/prd.reviewed.md` directly to the current branch
- `pr` — creates branch `review/prd-YYYYMMDD`, opens a PR

---

## Authentication Detail

### Developer (GitHub OAuth via NextAuth.js)
- Signs in with GitHub
- `callbacks.jwt` stores `accessToken` + `githubLogin` in the JWT
- `callbacks.session` exposes them on the server session
- Octokit is instantiated server-side with `accessToken` — never sent to the client
- Required GitHub scope: `repo` (read private repos + write files)

### Reviewer (Firebase Anonymous Auth + display name)
- Opens shared URL, enters display name (e.g., "Dad")
- Client calls Firebase `signInAnonymously()` → gets a Firebase UID
- Display name stored in Firestore alongside comments
- A reviewer-session cookie (signed JWT, 7-day TTL) stores `{ uid, displayName }`
- API routes validate this cookie to authorize comment writes

---

## Build Sequence

| Phase | What |
|---|---|
| 1 | Scaffold: `create-next-app`, Tailwind, Firebase init, env vars |
| 2 | Auth: NextAuth.js GitHub OAuth + Firebase Anonymous reviewer login |
| 3 | Document viewing: `/api/documents` → Octokit → `MarkdownRenderer` → `/review` page |
| 4 | Comments CRUD: Firestore writes, `CommentForm`, `CommentsSidebar` |
| 5 | Selection + highlights: `SelectionPopover`, `serialize.ts`, `restore.ts` |
| 6 | Real-time: `useComments` with Firestore `onSnapshot` |
| 7 | Export: `exportFormat.ts`, `/api/export`, Export button |
| 8 | Mobile: `MobileBottomSheet`, touch selection, safe-area polish, iPhone testing |

---

## Key Environment Variables

```env
# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=...

# GitHub OAuth App (create at github.com/settings/developers)
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# Reviewer session signing
REVIEWER_JWT_SECRET=...

# Firebase (client-side — safe to expose)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Firebase Admin (server-side only — keep secret)
FIREBASE_ADMIN_PROJECT_ID=...
FIREBASE_ADMIN_CLIENT_EMAIL=...
FIREBASE_ADMIN_PRIVATE_KEY=...
```

---

## Verification Checklist

1. Visit `/review?repo=you/my-cc&path=docs/prd.md` signed in → doc renders correctly
2. Open same URL incognito, enter name "Dad" → can view and add comments without GitHub account
3. Add a comment in one tab → appears in second tab within ~2s (Firestore `onSnapshot`)
4. Click "Save to GitHub" → `prd.reviewed.md` appears in repo with correct comments section
5. Feed `prd.reviewed.md` to Claude Code → Claude reads and acts on reviewer feedback
6. Test on iPhone Safari and iPad Safari → selection popover appears, bottom sheet works
