import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDbPath = path.join(__dirname, '../../data/test.db');

process.env.DATABASE_PATH = testDbPath;

import { initializeDatabase, db } from '../db.js';
import authRoutes from '../routes/auth.js';
import documentRoutes from '../routes/documents.js';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(session({
    secret: 'test-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }
  }));
  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);
  return app;
}

describe('API Tests', () => {
  let app: express.Application;
  let aliceCookie: string;
  let bobCookie: string;
  let carolCookie: string;

  beforeAll(() => {
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    initializeDatabase();
    app = createApp();
  });

  afterAll(() => {
    db.close();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('Authentication', () => {
    it('should reject login with invalid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@ajaia.dev', password: 'wrongpassword' });
      
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('should reject login with missing fields', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@ajaia.dev' });
      
      expect(res.status).toBe(400);
    });

    it('should login alice successfully', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@ajaia.dev', password: 'password123' });
      
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('alice@ajaia.dev');
      expect(res.body.user.name).toBe('Alice Johnson');
      
      aliceCookie = res.headers['set-cookie']?.[0] || '';
    });

    it('should login bob successfully', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'bob@ajaia.dev', password: 'password123' });
      
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('bob@ajaia.dev');
      
      bobCookie = res.headers['set-cookie']?.[0] || '';
    });

    it('should login carol successfully', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'carol@ajaia.dev', password: 'password123' });
      
      expect(res.status).toBe(200);
      carolCookie = res.headers['set-cookie']?.[0] || '';
    });

    it('should get current user when authenticated', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', aliceCookie);
      
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('alice@ajaia.dev');
    });

    it('should reject unauthenticated /me request', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('should logout successfully', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@ajaia.dev', password: 'password123' });
      
      const tempCookie = loginRes.headers['set-cookie']?.[0] || '';
      
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', tempCookie);
      
      expect(logoutRes.status).toBe(200);
    });
  });

  describe('Document CRUD', () => {
    it('should list documents for authenticated user', async () => {
      const res = await request(app)
        .get('/api/documents')
        .set('Cookie', aliceCookie);
      
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.documents)).toBe(true);
      expect(res.body.documents.length).toBeGreaterThan(0);
    });

    it('should reject document list for unauthenticated user', async () => {
      const res = await request(app).get('/api/documents');
      expect(res.status).toBe(401);
    });

    it('should create a new document', async () => {
      const res = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Test Document' });
      
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('Test Document');
      expect(res.body.document.accessType).toBe('owner');
    });

    it('should return ISO-8601 UTC timestamps ending in Z', async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Timestamp Check' });

      expect(createRes.status).toBe(201);
      const { createdAt, updatedAt } = createRes.body.document;

      expect(createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
      expect(updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
      expect(Number.isNaN(Date.parse(createdAt))).toBe(false);
      expect(Number.isNaN(Date.parse(updatedAt))).toBe(false);

      // Fresh documents must parse as "just now" even in UTC+5:30 (IST).
      const ageMs = Date.now() - Date.parse(updatedAt);
      expect(ageMs).toBeGreaterThanOrEqual(-5_000);
      expect(ageMs).toBeLessThan(60_000);

      const listRes = await request(app)
        .get('/api/documents')
        .set('Cookie', aliceCookie);
      const listed = listRes.body.documents.find((d: { id: number }) => d.id === createRes.body.document.id);
      expect(listed.updatedAt).toMatch(/Z$/);
    });

    it('should reject creating document with empty title', async () => {
      const res = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: '' });
      
      expect(res.status).toBe(400);
    });

    it('should get a specific document', async () => {
      const res = await request(app)
        .get('/api/documents/1')
        .set('Cookie', aliceCookie);
      
      expect(res.status).toBe(200);
      expect(res.body.document.id).toBe(1);
    });

    it('should update document title', async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Original Title' });
      
      const docId = createRes.body.document.id;
      
      const updateRes = await request(app)
        .patch(`/api/documents/${docId}`)
        .set('Cookie', aliceCookie)
        .send({ title: 'Updated Title' });
      
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.document.title).toBe('Updated Title');
    });

    it('should update document content', async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Content Test' });
      
      const docId = createRes.body.document.id;
      const newContent = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Updated content' }] }] });
      
      const updateRes = await request(app)
        .patch(`/api/documents/${docId}`)
        .set('Cookie', aliceCookie)
        .send({ content: newContent });
      
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.document.content).toBe(newContent);
    });

    it('should delete a document as owner', async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'To Be Deleted' });
      
      const docId = createRes.body.document.id;
      
      const deleteRes = await request(app)
        .delete(`/api/documents/${docId}`)
        .set('Cookie', aliceCookie);
      
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
    });

    it('should persist documents across requests', async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Persistent Doc', content: JSON.stringify({ type: 'doc', content: [] }) });
      
      const docId = createRes.body.document.id;
      
      const getRes = await request(app)
        .get(`/api/documents/${docId}`)
        .set('Cookie', aliceCookie);
      
      expect(getRes.status).toBe(200);
      expect(getRes.body.document.title).toBe('Persistent Doc');
    });
  });

  describe('File Upload', () => {
    it('should upload and parse .txt file', async () => {
      const txtContent = 'This is a test document.\n\nWith multiple paragraphs.';
      
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from(txtContent), 'test.txt');
      
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('test');
      expect(res.body.document.content).toContain('This is a test document');
    });

    it('should upload and parse .md file', async () => {
      const mdContent = '# Heading\n\nSome **bold** text and *italic* text.\n\n- List item 1\n- List item 2';
      
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from(mdContent), 'markdown-test.md');
      
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('markdown-test');
    });

    it('should reject unsupported file types (.exe)', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from('malicious content'), 'virus.exe');
      
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Unsupported file type');
    });

    it('should reject unsupported file types (.png)', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from('fake png data'), 'image.png');
      
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Unsupported file type');
    });

    it('should reject unsupported file types (.pdf)', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from('fake pdf data'), 'document.pdf');
      
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Unsupported file type');
    });

    it('should reject files without extension', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie)
        .attach('file', Buffer.from('some content'), 'noextension');
      
      expect(res.status).toBe(400);
    });

    it('should reject request without file', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Cookie', aliceCookie);
      
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No file uploaded');
    });
  });

  describe('Sharing & Access Control', () => {
    let sharedDocId: number;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/documents')
        .set('Cookie', aliceCookie)
        .send({ title: 'Sharing Test Doc' });
      
      sharedDocId = createRes.body.document.id;
    });

    it('should share document with another user as editor', async () => {
      const res = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      expect(res.status).toBe(201);
      expect(res.body.shares).toHaveLength(1);
      expect(res.body.shares[0].userEmail).toBe('bob@ajaia.dev');
      expect(res.body.shares[0].role).toBe('editor');
    });

    it('should share document with another user as viewer', async () => {
      const res = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'carol@ajaia.dev', role: 'viewer' });
      
      expect(res.status).toBe(201);
      expect(res.body.shares[0].role).toBe('viewer');
    });

    it('should allow editor to edit shared document', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const res = await request(app)
        .patch(`/api/documents/${sharedDocId}`)
        .set('Cookie', bobCookie)
        .send({ title: 'Edited by Bob' });
      
      expect(res.status).toBe(200);
      expect(res.body.document.title).toBe('Edited by Bob');
    });

    it('should prevent viewer from editing document (403)', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'carol@ajaia.dev', role: 'viewer' });
      
      const res = await request(app)
        .patch(`/api/documents/${sharedDocId}`)
        .set('Cookie', carolCookie)
        .send({ title: 'Attempted Edit' });
      
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Viewers cannot edit documents');
    });

    it('should prevent non-shared user from accessing document (403)', async () => {
      const res = await request(app)
        .get(`/api/documents/${sharedDocId}`)
        .set('Cookie', carolCookie);
      
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Access denied');
    });

    it('should prevent non-owner from deleting document (403)', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const res = await request(app)
        .delete(`/api/documents/${sharedDocId}`)
        .set('Cookie', bobCookie);
      
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Only the owner can delete this document');
    });

    it('should prevent non-owner from sharing document (403)', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const res = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', bobCookie)
        .send({ email: 'carol@ajaia.dev', role: 'viewer' });
      
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Only the owner can share this document');
    });

    it('should update share role', async () => {
      const shareRes = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const shareId = shareRes.body.shares[0].id;
      
      const updateRes = await request(app)
        .patch(`/api/documents/${sharedDocId}/shares/${shareId}`)
        .set('Cookie', aliceCookie)
        .send({ role: 'viewer' });
      
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.shares[0].role).toBe('viewer');
    });

    it('should revoke share access', async () => {
      const shareRes = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const shareId = shareRes.body.shares[0].id;
      
      const deleteRes = await request(app)
        .delete(`/api/documents/${sharedDocId}/shares/${shareId}`)
        .set('Cookie', aliceCookie);
      
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.shares).toHaveLength(0);
      
      const accessRes = await request(app)
        .get(`/api/documents/${sharedDocId}`)
        .set('Cookie', bobCookie);
      
      expect(accessRes.status).toBe(403);
    });

    it('should not allow sharing with self', async () => {
      const res = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'alice@ajaia.dev', role: 'editor' });
      
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Cannot share document with yourself');
    });

    it('should not allow duplicate shares', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'editor' });
      
      const res = await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'bob@ajaia.dev', role: 'viewer' });
      
      expect(res.status).toBe(409);
    });

    it('should allow viewer to read document', async () => {
      await request(app)
        .post(`/api/documents/${sharedDocId}/shares`)
        .set('Cookie', aliceCookie)
        .send({ email: 'carol@ajaia.dev', role: 'viewer' });
      
      const res = await request(app)
        .get(`/api/documents/${sharedDocId}`)
        .set('Cookie', carolCookie);
      
      expect(res.status).toBe(200);
      expect(res.body.document.accessType).toBe('viewer');
    });
  });
});
