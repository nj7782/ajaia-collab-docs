# AJAIA Full Stack Assessment Submission

## Project

**CollabDocs** — a Google-Docs-inspired collaborative document editor for creating, importing, editing, and sharing documents with role-based access.

## Links

- **Live Deployed Application:** https://ajaia-collab-docs-y795.onrender.com
- **GitHub Repository:** https://github.com/nj7782/ajaia-collab-docs
- **Walkthrough Video (4m 29s):** https://drive.google.com/file/d/1lV9AL0wPhiGkGT1ixOd3dgqdLbpN5_u6/view?usp=sharing
- **Google Drive Deliverables Folder:** https://drive.google.com/drive/folders/1VFqRS_0kUykiwGmwmKjGwn0J4xei053R

## Demo Accounts

All accounts use password `password123`. The login page also has one-click demo sign-in; after login, use **Switch demo account** in the header to move between users and verify sharing.

| Email           | Password    | Name           |
|-----------------|-------------|----------------|
| alice@ajaia.dev | password123 | Alice Johnson  |
| bob@ajaia.dev   | password123 | Bob Smith      |
| carol@ajaia.dev | password123 | Carol Williams |

## What Works End-to-End

| Feature                                      | Status |
|----------------------------------------------|--------|
| Create new documents                         | ✅     |
| Inline title editing                         | ✅     |
| Rich-text formatting toolbar                 | ✅     |
| Bold, Italic, Underline                      | ✅     |
| Headings (H1, H2, H3, Normal)                | ✅     |
| Bulleted and numbered lists                  | ✅     |
| Autosave with debounce                       | ✅     |
| Save status indicator                        | ✅     |
| Delete documents (owner only)                | ✅     |
| File upload (.txt, .md, .docx)               | ✅     |
| Client + server validation                   | ✅     |
| Share with Editor or Viewer role             | ✅     |
| Update share role / revoke access            | ✅     |
| Server-enforced access control               | ✅     |
| Viewer read-only mode                        | ✅     |
| Owned vs Shared document views               | ✅     |
| Owner and role badges                        | ✅     |
| One-click demo sign-in + account switcher    | ✅     |
| Export as Markdown                           | ✅     |
| SQLite persistence                           | ✅     |
| Seeded demo data                             | ✅     |
| UTC timestamp normalization (`…Z` suffixes)  | ✅     |
| Automated test suite (44 tests)              | ✅     |
| Dockerfile + render.yaml                     | ✅     |
| Live deploy on Render                        | ✅     |

### Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TipTap
- **Backend:** Node.js, Express, TypeScript
- **Database:** SQLite (better-sqlite3)
- **Testing:** Vitest, Supertest
- **Deploy:** Render (Node 20 web service) and Docker (`node:20-alpine`)

## Automated Tests

```
Test Files  3 passed (3)
     Tests  44 passed (44)
```

The 44 Vitest + Supertest tests cover:

- Authentication (login, logout, session validation)
- Document CRUD and persistence
- Sharing and server-side RBAC (editor write, viewer read-only, 403 for non-shared / non-owner actions)
- `.txt` / `.md` / `.docx` import parser edge cases (spacing after lists, inline mark spacing)
- Rejection of unsupported file types (`.exe`, `.png`, `.pdf`)
- UTC timestamp normalization so SQLite `CURRENT_TIMESTAMP` values are returned as ISO-8601 strings ending in `Z`

## Architecture Overview

Monorepo with `client/`, `server/`, and `shared/` types. The Express API serves the Vite production build and exposes session-authenticated REST routes:

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- Document CRUD plus `POST /api/documents/upload`
- Share create / update / revoke under `/api/documents/:id/shares`

Data model: `users`, `documents` (TipTap JSON content), and `document_shares` with a unique `(document_id, user_id)` and `editor` | `viewer` roles.

Access control is enforced on the server for every protected endpoint (owner can share/delete, editor can read/write, viewer can read only). Uploaded HTML is sanitized before storage. Sessions use HTTP-only cookies, `Secure` + `SameSite=Lax` in production, and `trust proxy` so cookies work behind Render’s TLS terminator.

## Key Engineering Decisions

1. **TipTap / ProseMirror** for a familiar, extensible rich-text surface without building an editor from scratch.
2. **SQLite** for a single-file, demo-friendly store with a persistent Render disk and a Dockerfile volume at `/app/data`.
3. **Shared TypeScript types** so client and server agree on document, user, and share shapes.
4. **Import pipeline that builds TipTap JSON directly** (rather than dragging in a heavy HTML DOM parser) from `.txt`, Markdown, and `.docx` (mammoth).
5. **Pin Node 20** for Render and Docker. `engines.node: ">=18"` resolved to Node 26 on Render, and `better-sqlite3` 11.x cannot compile against that V8 API.
6. **Install devDependencies during the Render build** (`npm install --include=dev`) because `NODE_ENV=production` would otherwise skip TypeScript, Vite, and `@types/react`.

## What Was Deprioritized

| Feature                 | Reason                                           |
|-------------------------|--------------------------------------------------|
| Real-time collaboration | Needs WebSockets + CRDT; exceeds assessment scope |
| User registration       | Demo uses seeded accounts per the brief          |
| Document version history| Would need a revision table and restore UX       |
| Full-text search        | Would need FTS5; not required                    |
| Image embedding         | Extra upload/storage complexity; not required    |
| Keyboard shortcuts      | Nice-to-have; standard browser shortcuts work    |

## Next Steps (If Given 2–4 More Hours)

1. **Real-time collaboration** with Y.js or Hocuspocus for live cursors and sync
2. **Document versioning** with snapshots and revert
3. **Full-text search** via SQLite FTS5
4. **Comments and suggestions** with an inline resolution workflow

## Running Locally

```bash
npm run install:all
npm test          # 44 tests
npm run build
npm start         # http://localhost:3000
```

### Docker

```bash
docker build -t collab-docs .
docker run -p 3000:3000 -v $(pwd)/data:/app/data collab-docs
```

## Supported File Types

| Extension | Description    | Max Size |
|-----------|----------------|----------|
| `.txt`    | Plain text     | 5 MB     |
| `.md`     | Markdown       | 5 MB     |
| `.docx`   | Microsoft Word | 5 MB     |

## AI-Native Workflow Summary

Claude (via Cursor) accelerated development by roughly 65%, bringing an estimated ~9 hour build down to about ~3 hours for scaffolding, schema and seed data, TipTap integration, and the first test pass.

The UI was then redesigned from a generic “vibecoded” look (bright blue CTAs, yellow badges, gray chrome) into a warm paper / monochrome editorial system inspired by [@uixhassan](https://x.com/uixhassan): Newsreader + Inter + JetBrains Mono, hairline borders, and obsidian CTAs. The Share modal overflow was fixed in layout (flex + `min-w-0`), not just styling.

Live QA after the first Render deploy turned up three production-only issues, all fixed and redeployed:

- Node 20 pin so `better-sqlite3` compiles
- DevDependency install under `NODE_ENV=production`
- `trust proxy` so Secure session cookies are set behind Render’s TLS proxy

Parser and timestamp bugs found during walkthrough recording (Markdown spacing after lists; SQLite UTC values showing as “5h ago” in IST) are covered by the additional tests that brought the suite from 36 to 44.

See `AI_WORKFLOW.md` for examples of AI output that was edited or rejected, and `ARCHITECTURE.md` for a deeper design note.

---

*Built for the AJAIA Full Stack Product Engineer AI-Native Assessment*
