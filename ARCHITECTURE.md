# Architecture

## Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | React 18, TypeScript, Vite, Tailwind CSS |
| Editor    | TipTap (ProseMirror-based)          |
| Backend   | Node.js, Express, TypeScript        |
| Database  | SQLite (better-sqlite3)             |
| Testing   | Vitest, Supertest                   |

## Data Model

```
┌──────────────┐       ┌─────────────────┐       ┌───────────────────┐
│    users     │       │    documents    │       │  document_shares  │
├──────────────┤       ├─────────────────┤       ├───────────────────┤
│ id (PK)      │◄──────│ owner_id (FK)   │       │ id (PK)           │
│ email        │       │ id (PK)         │◄──────│ document_id (FK)  │
│ name         │       │ title           │       │ user_id (FK)      │──────►│
│ password_hash│       │ content (JSON)  │       │ role (enum)       │       │
│ created_at   │       │ created_at      │       │ created_at        │       │
└──────────────┘       │ updated_at      │       └───────────────────┘       │
       ▲               └─────────────────┘                                   │
       │                                                                     │
       └─────────────────────────────────────────────────────────────────────┘
```

**Key Constraints:**
- `document_shares(document_id, user_id)` is UNIQUE (one share per user per doc)
- `role` enum: `'editor'` | `'viewer'`
- `documents.content` stores TipTap JSON (ProseMirror schema)

## API Design

RESTful routes with session-based auth:

```
POST /api/auth/login          → { user }
POST /api/auth/logout         → { success }
GET  /api/auth/me             → { user } | 401

GET    /api/documents         → { documents[] }
GET    /api/documents/:id     → { document }
POST   /api/documents         → { document }
POST   /api/documents/upload  → { document }
PATCH  /api/documents/:id     → { document }
DELETE /api/documents/:id     → { success }

GET    /api/documents/:id/shares     → { shares[] }
POST   /api/documents/:id/shares     → { shares[] }
PATCH  /api/documents/:id/shares/:s  → { shares[] }
DELETE /api/documents/:id/shares/:s  → { shares[] }
```

## Security & Sanitization

1. **Password Hashing**: SHA-256 (demo-grade; production would use bcrypt)
2. **Session Security**: HTTP-only cookies, secure in production
3. **HTML Sanitization**: `sanitize-html` strips dangerous tags/attributes from uploaded content
4. **Access Control**: Server-side checks on every protected endpoint:
   - Owner can share/delete
   - Editor can read/write
   - Viewer can read only
   - Non-shared users get 403

## File Upload Pipeline

```
Client validates extension + size
       │
       ▼
Multer receives multipart/form-data (5 MB limit)
       │
       ▼
Server validates extension + size again
       │
       ▼
├── .txt  → Split into paragraphs → TipTap JSON
├── .md   → marked → HTML → sanitize → TipTap JSON
└── .docx → mammoth → HTML → sanitize → TipTap JSON
       │
       ▼
INSERT INTO documents
```

## Key Trade-offs

| Decision                       | Rationale                                            |
|--------------------------------|------------------------------------------------------|
| SQLite over Postgres           | Zero-config, single-file, sufficient for demo scale  |
| Session cookies over JWT       | Simpler auth flow, secure HTTP-only storage          |
| TipTap over Slate/Draft        | Best DX, excellent docs, modern ProseMirror wrapper  |
| SHA-256 over bcrypt            | Demo simplicity; bcrypt for production               |
| Monorepo over separate repos   | Easier to run/test/deploy together                   |
| No real-time sync              | Out of scope for assessment; would add WebSocket/CRDT|

## Intentionally Out of Scope

- **Real-time collaboration**: Would require WebSocket + OT/CRDT
- **User registration**: Demo uses seeded accounts only
- **Email notifications**: No SMTP integration
- **Document versioning/history**: Would need revision table
- **Search**: Would need full-text index
- **Teams/organizations**: Single-tenant model only

## Next Steps (2–4 Hours)

1. **Real-time cursors & sync**: Add Y.js or Hocuspocus for CRDT-based collaboration
2. **Document versioning**: Store snapshots, enable revert
3. **Full-text search**: Add SQLite FTS5 extension
4. **Comments & suggestions**: Inline annotations with resolution workflow
5. **Keyboard shortcuts**: Standard formatting hotkeys (Ctrl+B, Ctrl+I, etc.)
6. **Image upload**: Drag-and-drop images into documents
