# AI-Native Workflow Note

## AI Tools Used

- **Claude (Cursor Agent)**: Primary AI assistant for architecture design, code generation, and iterative debugging

## Where AI Accelerated Development

### 1. Project Scaffolding (~15 minutes saved)
AI generated the initial monorepo structure with proper `package.json` files, TypeScript configs, and Vite/Tailwind setup. Without AI, manual configuration of ESM modules, TypeScript paths, and build scripts would have taken significantly longer.

### 2. Database Schema & Seeding (~20 minutes saved)
AI produced the SQLite schema with proper foreign keys, indexes, and realistic seed data (formatted TipTap JSON) in one pass. The seeded documents include proper formatting (headings, lists, bold/italic) that would have required manual JSON authoring.

### 3. TipTap Integration (~30 minutes saved)
AI correctly configured TipTap extensions (StarterKit, Underline, Placeholder), handled the editor state management with React hooks, and implemented the HTML-to-TipTap JSON conversion for file imports. The ProseMirror ecosystem has complex schemas; AI navigated this effectively.

### 4. Test Suite (~25 minutes saved)
AI generated 36 comprehensive tests covering authentication, CRUD, file upload validation, and access control edge cases. The test structure with proper session handling (extracting cookies, maintaining state) would have been tedious to write manually.

## AI Output That Was Edited/Rejected

### 1. File Parser (Rejected First Approach)
**Initial AI output**: Tried to use `jsdom` to parse HTML from mammoth/marked output.
**Problem**: `jsdom` is heavy and unnecessary; the HTML structure is simple.
**Fix**: Rewrote to use regex-based tokenization with custom markers (`|||H1|||`, `|||BOLD|||`, etc.) to build TipTap JSON directly. This is faster and avoids a large dependency.

### 2. Session Type Declaration (Edited)
**AI output**: Used `declare module 'express-session'` inline in `auth.ts`.
**Edit**: This worked but could cause issues with module resolution. Kept it but noted it's acceptable for a demo scope.

### 3. NodeJS.Timeout Type (Edited)
**AI output**: Used `NodeJS.Timeout` for the debounce timer ref type.
**Problem**: This isn't available in the browser TypeScript lib.
**Fix**: Changed to `ReturnType<typeof setTimeout>` for portability.

### 4. Lucide Import Warnings (Edited)
**AI output**: Imported all heading icons (Heading1, Heading2, Heading3) plus Edit3.
**Problem**: TypeScript strict mode flagged unused imports.
**Fix**: Removed unused icons and simplified the heading menu implementation.

### 5. Database Export Type (Edited)
**AI output**: `export const db = new Database(dbPath);`
**Problem**: TypeScript couldn't infer the exported type correctly.
**Fix**: Added explicit type annotation: `export const db: DatabaseType = new Database(dbPath);`

## Design Feedback Loop (v1 → editorial redesign)

After the first screenshot pass, review feedback called out two concrete issues:

1. **Share modal overflow** — the invite row (`email` + role `select` + `Share` button) overflowed the modal. Fix was layout, not styling: `flex w-full items-center gap-2` with `min-w-0 flex-1` on the input, `w-28 shrink-0` on the select, and `shrink-0` on the button. Playwright then asserted `shareButton.right <= modal.right - 16` before capturing screenshot #2 (measured margin: **25px**).
2. **"Vibecoded" UI** — generic blue CTAs, yellow crown badges, and gray chrome. Redesigned to a warm paper / monochrome editorial system (`Newsreader` + `Inter` + `JetBrains Mono`, hairline borders, obsidian CTAs). Backend left untouched; only client visual layer changed.

## Verification Methods

### 1. Automated Test Suite
```bash
npm test
# 36 tests passing
# - Auth flows (login/logout/session)
# - Document CRUD + persistence
# - File upload (.txt, .md, .docx)
# - Rejection of unsupported types (.exe, .png, .pdf)
# - Sharing permissions (viewer cannot edit, 403 for non-shared)
```

### 2. Build Validation
```bash
npm run build
# TypeScript compilation (strict mode)
# Vite production bundle
# No type errors
```

### 3. Manual End-to-End Verification
- Logged in as each demo account
- Created, edited, renamed, deleted documents
- Shared documents with different roles
- Verified viewer cannot edit (UI disabled + API returns 403)
- Uploaded test files in all three formats
- Exported document as Markdown
- Restarted server, verified persistence

### 4. Screenshot Automation + Layout Assertions
`scripts/capture-screenshots.ts` (Playwright, 1440×900) captures:
1. Dashboard with Owned / Shared views + account switcher
2. Editor + Share modal (with Share-button bounding-box assertion)
3. Import modal showing `.txt` / `.md` / `.docx`

Also asserts `document.documentElement.scrollWidth <= window.innerWidth` on every screen.

## Time Breakdown

| Task                                  | Estimated Without AI | With AI |
|---------------------------------------|----------------------|---------|
| Project setup & config                | 45 min               | 15 min  |
| Database layer                        | 40 min               | 15 min  |
| Auth system                           | 30 min               | 10 min  |
| Document CRUD API                     | 45 min               | 15 min  |
| File upload & parsing                 | 60 min               | 25 min  |
| Sharing system                        | 45 min               | 20 min  |
| TipTap editor integration             | 90 min               | 30 min  |
| Dashboard & UI components             | 60 min               | 25 min  |
| Test suite                            | 60 min               | 20 min  |
| Deployment config                     | 20 min               | 5 min   |
| Documentation                         | 40 min               | 15 min  |
| **Total**                             | **~9 hours**         | **~3 hours** |

AI reduced total development time by approximately 65%.
