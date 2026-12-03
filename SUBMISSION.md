# AJAIA Full Stack Assessment Submission

## Project

**CollabDocs** - A Google-Docs-inspired collaborative document editor

## Links

- **Live URL**: [LIVE_URL]
- **Source Code**: [DRIVE_FOLDER_URL]
- **Demo Video**: [VIDEO_URL]

## Demo Credentials

| Email              | Password      | Name           |
|--------------------|---------------|----------------|
| alice@ajaia.dev    | password123   | Alice Johnson  |
| bob@ajaia.dev      | password123   | Bob Smith      |
| carol@ajaia.dev    | password123   | Carol Williams |

Use the **Switch Demo Account** dropdown in the top-right header to quickly switch between accounts and verify sharing flows.

## What Works End-to-End

### Core Features (All Implemented)

| Feature                          | Status |
|----------------------------------|--------|
| Create new documents             | ✅      |
| Inline title editing             | ✅      |
| Rich-text formatting toolbar     | ✅      |
| Bold, Italic, Underline          | ✅      |
| Headings (H1, H2, H3, Normal)    | ✅      |
| Bulleted and numbered lists      | ✅      |
| Autosave with debounce           | ✅      |
| Save status indicator            | ✅      |
| Delete documents (owner only)    | ✅      |
| File upload (.txt, .md, .docx)   | ✅      |
| Client + server validation       | ✅      |
| Share with Editor role           | ✅      |
| Share with Viewer role           | ✅      |
| Update share role                | ✅      |
| Revoke share access              | ✅      |
| Server-enforced access control   | ✅      |
| Viewer read-only mode            | ✅      |
| Owned vs Shared document views   | ✅      |
| Owner and role badges            | ✅      |
| One-click demo account switcher  | ✅      |
| Export as Markdown               | ✅      |
| SQLite persistence               | ✅      |
| Seeded demo data                 | ✅      |
| Automated test suite (36 tests)  | ✅      |
| Dockerfile                       | ✅      |
| render.yaml                      | ✅      |

### Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, TipTap
- **Backend**: Node.js, Express, TypeScript
- **Database**: SQLite (better-sqlite3)
- **Testing**: Vitest, Supertest

## Test Results

```
✓ src/tests/api.test.ts (36 tests) 162ms

Test Files  1 passed (1)
     Tests  36 passed (36)
```

Tests cover:
- Authentication (login, logout, session validation)
- Document CRUD and persistence
- File upload for all supported types
- Rejection of unsupported file types (.exe, .png, .pdf)
- Sharing and server-side authorization enforcement

## What Was Deprioritized

| Feature                     | Reason                                      |
|-----------------------------|---------------------------------------------|
| Real-time collaboration     | Requires WebSocket + CRDT; exceeds scope    |
| User registration           | Demo uses seeded accounts per requirements  |
| Document version history    | Would need revision table; complexity       |
| Full-text search            | Would need FTS5; not in requirements        |
| Image embedding             | Added complexity; not in requirements       |
| Keyboard shortcuts          | Nice-to-have; standard browser shortcuts work |

## Next Steps (If Given 2–4 More Hours)

1. **Real-time collaboration**: Add Y.js or Hocuspocus for live cursors and sync
2. **Document versioning**: Store snapshots, enable revert to previous versions
3. **Full-text search**: Add SQLite FTS5 for searching document content
4. **Comments & suggestions**: Inline annotations with resolution workflow

## Running Locally

```bash
# Install dependencies
npm run install:all

# Run tests
npm test

# Build for production
npm run build

# Start server
npm start
# → http://localhost:3000
```

## Deployment

### Docker

```bash
docker build -t collab-docs .
docker run -p 3000:3000 -v $(pwd)/data:/app/data collab-docs
```

### Render.com

The included `render.yaml` configures everything automatically. Connect the repository and deploy.

## Supported File Types

| Extension | Description              | Max Size |
|-----------|--------------------------|----------|
| `.txt`    | Plain text               | 5 MB     |
| `.md`     | Markdown                 | 5 MB     |
| `.docx`   | Microsoft Word           | 5 MB     |

## Architecture Highlights

- **Monorepo**: Single repo with client/, server/, shared/ for easy development
- **Type Safety**: End-to-end TypeScript with shared type definitions
- **Access Control**: Server-side permission checks on every protected endpoint
- **HTML Sanitization**: All uploaded content sanitized before storage
- **Session Security**: HTTP-only cookies, secure flag in production

## AI Workflow Summary

Claude (via Cursor) accelerated development by ~65%, reducing estimated time from ~9 hours to ~3 hours. Key assists:
- Project scaffolding and configuration
- Database schema with realistic seed data
- TipTap integration and file parsing
- Comprehensive test suite generation

See `AI_WORKFLOW.md` for detailed examples of AI output that was edited/rejected and verification methods used.

---

*Built for the AJAIA Full Stack Product Engineer AI-Native Assessment*
