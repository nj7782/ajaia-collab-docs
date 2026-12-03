import { Router, Request, Response } from 'express';
import multer from 'multer';
import {
  getDocumentsForUser,
  getDocumentById,
  getDocumentAccess,
  createDocument,
  updateDocument,
  deleteDocument,
  getDocumentShares,
  shareDocument,
  updateShare,
  deleteShare,
  getShareById,
  getUserByEmail
} from '../db.js';
import { requireAuth } from './auth.js';
import { validateFile, parseFile, MAX_FILE_SIZE } from '../fileParser.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE }
});

router.use(requireAuth);

router.get('/', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documents = getDocumentsForUser(userId);
  res.json({ documents });
});

router.get('/:id', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);

  if (isNaN(documentId)) {
    res.status(400).json({ error: 'Invalid document ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (!access) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const document = getDocumentById(documentId);
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  res.json({ document: { ...document, accessType: access } });
});

router.post('/', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const { title, content } = req.body;

  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  const defaultContent = JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }]
  });

  const documentId = createDocument(title.trim(), content || defaultContent, userId);
  const document = getDocumentById(documentId);

  res.status(201).json({ document: { ...document, accessType: 'owner' } });
});

router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const { originalname, buffer, size, mimetype } = req.file;
  
  const validation = validateFile(originalname, size, mimetype);
  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const parseResult = await parseFile(originalname, buffer);
  if (!parseResult.success) {
    res.status(400).json({ error: parseResult.error });
    return;
  }

  const title = originalname.replace(/\.[^/.]+$/, '');
  const documentId = createDocument(title, parseResult.content!, userId);
  const document = getDocumentById(documentId);

  res.status(201).json({ document: { ...document, accessType: 'owner' } });
});

router.patch('/:id', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);

  if (isNaN(documentId)) {
    res.status(400).json({ error: 'Invalid document ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (!access) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  if (access === 'viewer') {
    res.status(403).json({ error: 'Viewers cannot edit documents' });
    return;
  }

  const { title, content } = req.body;
  
  if (title !== undefined && (typeof title !== 'string' || title.trim().length === 0)) {
    res.status(400).json({ error: 'Title cannot be empty' });
    return;
  }

  const updates: { title?: string; content?: string } = {};
  if (title !== undefined) updates.title = title.trim();
  if (content !== undefined) updates.content = content;

  const success = updateDocument(documentId, updates);
  if (!success) {
    res.status(500).json({ error: 'Failed to update document' });
    return;
  }

  const document = getDocumentById(documentId);
  res.json({ document: { ...document, accessType: access } });
});

router.delete('/:id', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);

  if (isNaN(documentId)) {
    res.status(400).json({ error: 'Invalid document ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (access !== 'owner') {
    res.status(403).json({ error: 'Only the owner can delete this document' });
    return;
  }

  const success = deleteDocument(documentId);
  if (!success) {
    res.status(500).json({ error: 'Failed to delete document' });
    return;
  }

  res.json({ success: true });
});

router.get('/:id/shares', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);

  if (isNaN(documentId)) {
    res.status(400).json({ error: 'Invalid document ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (access !== 'owner') {
    res.status(403).json({ error: 'Only the owner can view shares' });
    return;
  }

  const shares = getDocumentShares(documentId);
  res.json({ shares });
});

router.post('/:id/shares', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);

  if (isNaN(documentId)) {
    res.status(400).json({ error: 'Invalid document ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (access !== 'owner') {
    res.status(403).json({ error: 'Only the owner can share this document' });
    return;
  }

  const { email, role } = req.body;

  if (!email || typeof email !== 'string') {
    res.status(400).json({ error: 'Email is required' });
    return;
  }

  if (!role || !['editor', 'viewer'].includes(role)) {
    res.status(400).json({ error: 'Role must be "editor" or "viewer"' });
    return;
  }

  const targetUser = getUserByEmail(email);
  if (!targetUser) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  if (targetUser.id === userId) {
    res.status(400).json({ error: 'Cannot share document with yourself' });
    return;
  }

  const shareId = shareDocument(documentId, targetUser.id, role);
  if (shareId === null) {
    res.status(409).json({ error: 'Document is already shared with this user' });
    return;
  }

  const shares = getDocumentShares(documentId);
  res.status(201).json({ shares });
});

router.patch('/:id/shares/:shareId', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);
  const shareId = parseInt(req.params.shareId, 10);

  if (isNaN(documentId) || isNaN(shareId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (access !== 'owner') {
    res.status(403).json({ error: 'Only the owner can update shares' });
    return;
  }

  const share = getShareById(shareId);
  if (!share || share.documentId !== documentId) {
    res.status(404).json({ error: 'Share not found' });
    return;
  }

  const { role } = req.body;
  if (!role || !['editor', 'viewer'].includes(role)) {
    res.status(400).json({ error: 'Role must be "editor" or "viewer"' });
    return;
  }

  const success = updateShare(shareId, role);
  if (!success) {
    res.status(500).json({ error: 'Failed to update share' });
    return;
  }

  const shares = getDocumentShares(documentId);
  res.json({ shares });
});

router.delete('/:id/shares/:shareId', (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const documentId = parseInt(req.params.id, 10);
  const shareId = parseInt(req.params.shareId, 10);

  if (isNaN(documentId) || isNaN(shareId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const access = getDocumentAccess(documentId, userId);
  if (access !== 'owner') {
    res.status(403).json({ error: 'Only the owner can revoke shares' });
    return;
  }

  const share = getShareById(shareId);
  if (!share || share.documentId !== documentId) {
    res.status(404).json({ error: 'Share not found' });
    return;
  }

  const success = deleteShare(shareId);
  if (!success) {
    res.status(500).json({ error: 'Failed to revoke share' });
    return;
  }

  const shares = getDocumentShares(documentId);
  res.json({ shares });
});

export default router;
