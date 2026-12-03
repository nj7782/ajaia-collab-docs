import Database, { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { toIsoUtc, utcNow } from './time.js';

export { toIsoUtc, utcNow };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../../data');
const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'app.db');

export const db: DatabaseType = new Database(dbPath);
db.pragma('journal_mode = WAL');

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function withIsoTimestamps<T extends { createdAt?: string; updatedAt?: string }>(row: T): T {
  return {
    ...row,
    ...(row.createdAt !== undefined ? { createdAt: toIsoUtc(row.createdAt) } : {}),
    ...(row.updatedAt !== undefined ? { updatedAt: toIsoUtc(row.updatedAt) } : {}),
  };
}

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT DEFAULT '',
      owner_id INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS document_shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT CHECK(role IN ('editor', 'viewer')) NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(document_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
    CREATE INDEX IF NOT EXISTS idx_shares_document ON document_shares(document_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);
  `);

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  
  if (userCount.count === 0) {
    const passwordHash = hashPassword('password123');
    
    const insertUser = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)');
    insertUser.run('alice@ajaia.dev', 'Alice Johnson', passwordHash);
    insertUser.run('bob@ajaia.dev', 'Bob Smith', passwordHash);
    insertUser.run('carol@ajaia.dev', 'Carol Williams', passwordHash);

    const insertDoc = db.prepare('INSERT INTO documents (title, content, owner_id) VALUES (?, ?, ?)');
    
    const doc1Content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Q3 Product Roadmap' }]
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'This document outlines our strategic initiatives for the upcoming quarter.' }]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Key Priorities' }]
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'User Authentication:' },
                  { type: 'text', text: ' Implement OAuth 2.0 with multiple providers' }
                ]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'Real-time Collaboration:' },
                  { type: 'text', text: ' Add WebSocket support for live editing' }
                ]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'Mobile Experience:' },
                  { type: 'text', text: ' Responsive design improvements' }
                ]
              }]
            }
          ]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Timeline' }]
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Week 1-2: Design review and technical spec' }]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Week 3-6: Core implementation' }]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Week 7-8: Testing and QA' }]
              }]
            }
          ]
        }
      ]
    });

    const doc2Content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Meeting Notes - Team Sync' }]
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', marks: [{ type: 'italic' }], text: 'Date: November 2024' }
          ]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Attendees' }]
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Alice, Bob, Carol' }]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Discussion Points' }]
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Reviewed sprint progress - on track for release' }]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Discussed technical debt items to address' }]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Planned user research sessions for next week' }]
              }]
            }
          ]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Action Items' }]
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', marks: [{ type: 'underline' }], text: 'Alice:' },
            { type: 'text', text: ' Schedule design review meeting' }
          ]
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', marks: [{ type: 'underline' }], text: 'Bob:' },
            { type: 'text', text: ' Prepare technical documentation' }
          ]
        }
      ]
    });

    const doc3Content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'API Design Guidelines' }]
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'This document establishes our REST API design standards.' }]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Naming Conventions' }]
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Use plural nouns for resource collections: /users, /documents' }]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Use kebab-case for multi-word paths: /user-profiles' }]
              }]
            }
          ]
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'HTTP Methods' }]
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'GET' },
                  { type: 'text', text: ' - Retrieve resources' }
                ]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'POST' },
                  { type: 'text', text: ' - Create new resources' }
                ]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'PUT/PATCH' },
                  { type: 'text', text: ' - Update existing resources' }
                ]
              }]
            },
            {
              type: 'listItem',
              content: [{
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'DELETE' },
                  { type: 'text', text: ' - Remove resources' }
                ]
              }]
            }
          ]
        }
      ]
    });

    insertDoc.run('Q3 Product Roadmap', doc1Content, 1);
    insertDoc.run('Meeting Notes - Team Sync', doc2Content, 1);
    insertDoc.run('API Design Guidelines', doc3Content, 2);

    const insertShare = db.prepare('INSERT INTO document_shares (document_id, user_id, role) VALUES (?, ?, ?)');
    insertShare.run(1, 2, 'editor');
    insertShare.run(2, 2, 'viewer');
    insertShare.run(3, 1, 'editor');

    console.log('Database seeded with demo users and documents');
  }
}

export function verifyUser(email: string, password: string) {
  const passwordHash = hashPassword(password);
  const user = db.prepare('SELECT id, email, name FROM users WHERE email = ? AND password_hash = ?').get(email, passwordHash);
  return user as { id: number; email: string; name: string } | undefined;
}

export function getUserById(id: number) {
  return db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(id) as { id: number; email: string; name: string } | undefined;
}

export function getUserByEmail(email: string) {
  return db.prepare('SELECT id, email, name FROM users WHERE email = ?').get(email) as { id: number; email: string; name: string } | undefined;
}

export function getAllUsers() {
  return db.prepare('SELECT id, email, name FROM users').all() as { id: number; email: string; name: string }[];
}

export function getDocumentsForUser(userId: number) {
  const rows = db.prepare(`
    SELECT 
      d.id, d.title, d.content, d.owner_id as ownerId, d.created_at as createdAt, d.updated_at as updatedAt,
      u.name as ownerName, u.email as ownerEmail,
      CASE 
        WHEN d.owner_id = ? THEN 'owner'
        ELSE ds.role
      END as accessType
    FROM documents d
    JOIN users u ON d.owner_id = u.id
    LEFT JOIN document_shares ds ON d.id = ds.document_id AND ds.user_id = ?
    WHERE d.owner_id = ? OR ds.user_id = ?
    ORDER BY d.updated_at DESC
  `).all(userId, userId, userId, userId) as Array<{
    id: number;
    title: string;
    content: string;
    ownerId: number;
    createdAt: string;
    updatedAt: string;
    ownerName: string;
    ownerEmail: string;
    accessType: 'owner' | 'editor' | 'viewer';
  }>;

  return rows.map(withIsoTimestamps);
}

export function getDocumentById(documentId: number) {
  const row = db.prepare(`
    SELECT d.id, d.title, d.content, d.owner_id as ownerId, d.created_at as createdAt, d.updated_at as updatedAt,
           u.name as ownerName, u.email as ownerEmail
    FROM documents d
    JOIN users u ON d.owner_id = u.id
    WHERE d.id = ?
  `).get(documentId) as {
    id: number;
    title: string;
    content: string;
    ownerId: number;
    createdAt: string;
    updatedAt: string;
    ownerName: string;
    ownerEmail: string;
  } | undefined;

  return row ? withIsoTimestamps(row) : undefined;
}

export function getDocumentAccess(documentId: number, userId: number): 'owner' | 'editor' | 'viewer' | null {
  const doc = db.prepare('SELECT owner_id FROM documents WHERE id = ?').get(documentId) as { owner_id: number } | undefined;
  if (!doc) return null;
  if (doc.owner_id === userId) return 'owner';
  
  const share = db.prepare('SELECT role FROM document_shares WHERE document_id = ? AND user_id = ?').get(documentId, userId) as { role: 'editor' | 'viewer' } | undefined;
  return share?.role || null;
}

export function createDocument(title: string, content: string, ownerId: number) {
  const ts = utcNow();
  const result = db
    .prepare('INSERT INTO documents (title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(title, content, ownerId, ts, ts);
  return result.lastInsertRowid as number;
}

export function updateDocument(documentId: number, updates: { title?: string; content?: string }) {
  const setClauses: string[] = [];
  const values: (string | number)[] = [];
  
  if (updates.title !== undefined) {
    setClauses.push('title = ?');
    values.push(updates.title);
  }
  if (updates.content !== undefined) {
    setClauses.push('content = ?');
    values.push(updates.content);
  }
  
  if (setClauses.length === 0) return false;
  
  setClauses.push('updated_at = ?');
  values.push(utcNow());
  values.push(documentId);
  
  const sql = `UPDATE documents SET ${setClauses.join(', ')} WHERE id = ?`;
  const result = db.prepare(sql).run(...values);
  return result.changes > 0;
}

export function deleteDocument(documentId: number) {
  const result = db.prepare('DELETE FROM documents WHERE id = ?').run(documentId);
  return result.changes > 0;
}

export function getDocumentShares(documentId: number) {
  return db.prepare(`
    SELECT ds.id, ds.user_id as userId, u.email as userEmail, u.name as userName, ds.role
    FROM document_shares ds
    JOIN users u ON ds.user_id = u.id
    WHERE ds.document_id = ?
  `).all(documentId) as { id: number; userId: number; userEmail: string; userName: string; role: 'editor' | 'viewer' }[];
}

export function shareDocument(documentId: number, userId: number, role: 'editor' | 'viewer') {
  try {
    const result = db.prepare('INSERT INTO document_shares (document_id, user_id, role) VALUES (?, ?, ?)').run(documentId, userId, role);
    return result.lastInsertRowid as number;
  } catch (err) {
    if ((err as Error).message.includes('UNIQUE constraint failed')) {
      return null;
    }
    throw err;
  }
}

export function updateShare(shareId: number, role: 'editor' | 'viewer') {
  const result = db.prepare('UPDATE document_shares SET role = ? WHERE id = ?').run(role, shareId);
  return result.changes > 0;
}

export function deleteShare(shareId: number) {
  const result = db.prepare('DELETE FROM document_shares WHERE id = ?').run(shareId);
  return result.changes > 0;
}

export function getShareById(shareId: number) {
  return db.prepare(`
    SELECT ds.id, ds.document_id as documentId, ds.user_id as userId, ds.role
    FROM document_shares ds
    WHERE ds.id = ?
  `).get(shareId) as { id: number; documentId: number; userId: number; role: 'editor' | 'viewer' } | undefined;
}
