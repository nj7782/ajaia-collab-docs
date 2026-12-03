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
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  accessType: 'owner' | 'editor' | 'viewer';
}

export interface ShareInfo {
  id: number;
  userId: number;
  userEmail: string;
  userName: string;
  role: 'editor' | 'viewer';
}
