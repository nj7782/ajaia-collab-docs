export interface User {
  id: number;
  email: string;
  name: string;
}

export interface Document {
  id: number;
  title: string;
  content: string;
  ownerId: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentShare {
  id: number;
  documentId: number;
  userId: number;
  role: 'editor' | 'viewer';
  createdAt: string;
}

export interface DocumentWithAccess extends Document {
  ownerName: string;
  ownerEmail: string;
  accessType: 'owner' | 'editor' | 'viewer';
}

export interface ShareInfo {
  id: number;
  userId: number;
  userEmail: string;
  userName: string;
  role: 'editor' | 'viewer';
}

export interface ApiError {
  error: string;
  details?: string;
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
}

export interface CreateDocumentRequest {
  title: string;
  content?: string;
}

export interface UpdateDocumentRequest {
  title?: string;
  content?: string;
}

export interface ShareDocumentRequest {
  email: string;
  role: 'editor' | 'viewer';
}

export interface UpdateShareRequest {
  role: 'editor' | 'viewer';
}
