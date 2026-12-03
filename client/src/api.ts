import { User, Document, ShareInfo } from './types';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  const data = await res.json();

  if (!res.ok) {
    throw new ApiError(res.status, data.error || 'An error occurred');
  }

  return data;
}

export const auth = {
  async login(email: string, password: string): Promise<User> {
    const data = await fetchApi<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return data.user;
  },

  async logout(): Promise<void> {
    await fetchApi('/api/auth/logout', { method: 'POST' });
  },

  async getMe(): Promise<User | null> {
    try {
      const data = await fetchApi<{ user: User }>('/api/auth/me');
      return data.user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async getUsers(): Promise<User[]> {
    const data = await fetchApi<{ users: User[] }>('/api/auth/users');
    return data.users;
  },
};

export const documents = {
  async list(): Promise<Document[]> {
    const data = await fetchApi<{ documents: Document[] }>('/api/documents');
    return data.documents;
  },

  async get(id: number): Promise<Document> {
    const data = await fetchApi<{ document: Document }>(`/api/documents/${id}`);
    return data.document;
  },

  async create(title: string, content?: string): Promise<Document> {
    const data = await fetchApi<{ document: Document }>('/api/documents', {
      method: 'POST',
      body: JSON.stringify({ title, content }),
    });
    return data.document;
  },

  async update(id: number, updates: { title?: string; content?: string }): Promise<Document> {
    const data = await fetchApi<{ document: Document }>(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return data.document;
  },

  async delete(id: number): Promise<void> {
    await fetchApi(`/api/documents/${id}`, { method: 'DELETE' });
  },

  async upload(file: File): Promise<Document> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new ApiError(res.status, data.error || 'Upload failed');
    }

    return data.document;
  },

  async getShares(id: number): Promise<ShareInfo[]> {
    const data = await fetchApi<{ shares: ShareInfo[] }>(`/api/documents/${id}/shares`);
    return data.shares;
  },

  async share(id: number, email: string, role: 'editor' | 'viewer'): Promise<ShareInfo[]> {
    const data = await fetchApi<{ shares: ShareInfo[] }>(`/api/documents/${id}/shares`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
    return data.shares;
  },

  async updateShare(documentId: number, shareId: number, role: 'editor' | 'viewer'): Promise<ShareInfo[]> {
    const data = await fetchApi<{ shares: ShareInfo[] }>(`/api/documents/${documentId}/shares/${shareId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    return data.shares;
  },

  async revokeShare(documentId: number, shareId: number): Promise<ShareInfo[]> {
    const data = await fetchApi<{ shares: ShareInfo[] }>(`/api/documents/${documentId}/shares/${shareId}`, {
      method: 'DELETE',
    });
    return data.shares;
  },
};

export { ApiError };
