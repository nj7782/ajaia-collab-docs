# CollabDocs - Collaborative Document Editor

A Google-Docs-inspired collaborative document editor built for the AJAIA Full Stack Product Engineer AI-Native Assessment.

## Features

- **Rich-Text Editing**: Full formatting toolbar with Bold, Italic, Underline, Headings (H1/H2/H3), and lists (bulleted/numbered) powered by TipTap
- **Document Management**: Create, rename (inline), edit, save (autosave + status indicator), and delete documents
- **File Import**: Upload `.txt`, `.md`, or `.docx` files (max 5 MB) to create editable documents
- **Sharing & Access Control**: Share documents with Editor or Viewer roles; server-enforced permissions
- **Export**: One-click export to Markdown (`.md`)
- **Persistence**: SQLite database survives page refresh and server restart

## Quick Start

```bash
# Install all dependencies
npm run install:all

# Run tests
npm test

# Start development (frontend + backend hot reload)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

The app runs at `http://localhost:3000` (production) or `http://localhost:5173` (development with Vite proxy).

## Demo Accounts

Three seeded accounts for testing (password for all: `password123`):

| Email              | Name           |
|--------------------|----------------|
| alice@ajaia.dev    | Alice Johnson  |
| bob@ajaia.dev      | Bob Smith      |
| carol@ajaia.dev    | Carol Williams |

**Switch Demo Account**: Use the dropdown in the top-right header to quickly switch between demo accounts and verify sharing flows.

**Seeded Documents**:
- Alice owns "Q3 Product Roadmap" (shared with Bob as Editor)
- Alice owns "Meeting Notes - Team Sync" (shared with Bob as Viewer)
- Bob owns "API Design Guidelines" (shared with Alice as Editor)

## Supported File Types

| Extension | Description                     | Max Size |
|-----------|---------------------------------|----------|
| `.txt`    | Plain text files                | 5 MB     |
| `.md`     | Markdown files                  | 5 MB     |
| `.docx`   | Microsoft Word documents        | 5 MB     |

Both client and server validate file type and size. Invalid files receive clear error messages.

## Project Structure

```
├── client/               # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── pages/        # Login, Dashboard, Editor pages
│   │   ├── context/      # Auth context provider
│   │   └── api.ts        # API client
├── server/               # Express + TypeScript backend
│   ├── src/
│   │   ├── routes/       # Auth and document API routes
│   │   ├── db.ts         # SQLite database layer
│   │   └── fileParser.ts # File upload parsing
├── shared/               # Shared TypeScript types
├── data/                 # SQLite database (created at runtime)
├── Dockerfile            # Production container
└── render.yaml           # Render.com deployment config
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/logout` - Logout current session
- `GET /api/auth/me` - Get current user
- `GET /api/auth/users` - List other users (for sharing)

### Documents
- `GET /api/documents` - List user's documents (owned + shared)
- `GET /api/documents/:id` - Get single document
- `POST /api/documents` - Create new document
- `POST /api/documents/upload` - Upload file to create document
- `PATCH /api/documents/:id` - Update document (title/content)
- `DELETE /api/documents/:id` - Delete document (owner only)

### Sharing
- `GET /api/documents/:id/shares` - List shares (owner only)
- `POST /api/documents/:id/shares` - Share with user
- `PATCH /api/documents/:id/shares/:shareId` - Update role
- `DELETE /api/documents/:id/shares/:shareId` - Revoke access

## Deployment

### Docker

```bash
docker build -t collab-docs .
docker run -p 3000:3000 -v $(pwd)/data:/app/data collab-docs
```

### Render.com

1. Connect your repository to Render
2. The included `render.yaml` configures everything automatically
3. A persistent disk is provisioned for the SQLite database

### Environment Variables

| Variable        | Default                              | Description          |
|-----------------|--------------------------------------|----------------------|
| `PORT`          | 3000                                 | Server port          |
| `SESSION_SECRET`| (random in dev)                      | Session encryption   |
| `NODE_ENV`      | development                          | Environment mode     |
| `DATABASE_PATH` | data/app.db                          | SQLite database path |

## Testing

The test suite covers:
- Authentication (login, logout, session management)
- Document CRUD operations and persistence
- File upload for `.txt`, `.md`, `.docx`
- Rejection of unsupported file types (`.exe`, `.png`, `.pdf`)
- Sharing & authorization (viewer cannot edit, non-shared user gets 403)

```bash
npm test
```

## License

MIT
