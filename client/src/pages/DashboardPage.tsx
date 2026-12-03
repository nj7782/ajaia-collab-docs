import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { documents as docsApi, ApiError } from '../api';
import { Document } from '../types';
import {
  AlertCircle,
  ChevronDown,
  FileUp,
  LogOut,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const DEMO_ACCOUNTS = [
  { email: 'alice@ajaia.dev', name: 'Alice Johnson' },
  { email: 'bob@ajaia.dev', name: 'Bob Smith' },
  { email: 'carol@ajaia.dev', name: 'Carol Williams' },
];

type FilterTab = 'all' | 'owned' | 'shared';

function parseUtcDate(dateStr: string): Date {
  // Prefer ISO with Z; if SQLite-style "YYYY-MM-DD HH:MM:SS" slips through, treat as UTC.
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(dateStr.trim())) return new Date(dateStr);
  const normalized = dateStr.trim().includes('T') ? dateStr.trim() : dateStr.trim().replace(' ', 'T');
  return new Date(`${normalized}Z`);
}

function relativeTime(dateStr: string) {
  const date = parseUtcDate(dateStr);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (Number.isNaN(date.getTime()) || mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function previewText(content: string) {
  try {
    const doc = JSON.parse(content);
    const chunks: string[] = [];
    const walk = (nodes: unknown[]) => {
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        const n = node as { type?: string; text?: string; content?: unknown[] };
        if (n.type === 'text' && n.text) chunks.push(n.text);
        if (Array.isArray(n.content)) walk(n.content);
      }
    };
    if (Array.isArray(doc.content)) walk(doc.content);
    return chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, 140);
  } catch {
    return '';
  }
}

function BrandMark() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-obsidian text-white">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M7 4h7l4 4v12H7V4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14 4v4h4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M10 12h6M10 15.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function RoleLabel({ accessType }: { accessType: Document['accessType'] }) {
  const label = accessType === 'owner' ? 'Owner' : accessType === 'editor' ? 'Editor' : 'Viewer';
  return <span className="role-chip">{label}</span>;
}

export default function DashboardPage() {
  const { user, logout, switchAccount } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const docs = await docsApi.list();
      setDocuments(docs);
    } catch {
      setError('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  const createNewDocument = async () => {
    try {
      const doc = await docsApi.create('Untitled Document');
      navigate(`/document/${doc.id}`);
    } catch {
      setError('Failed to create document');
    }
  };

  const deleteDocument = async (docId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this document?')) return;
    try {
      await docsApi.delete(docId);
      setDocuments((docs) => docs.filter((d) => d.id !== docId));
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploadError('');
    setUploading(true);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['txt', 'md', 'docx'].includes(ext)) {
      setUploadError(`Unsupported file type: .${ext || 'unknown'}. Supported: .txt, .md, .docx`);
      setUploading(false);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File too large. Maximum size: 5 MB');
      setUploading(false);
      return;
    }
    try {
      const doc = await docsApi.upload(file);
      setShowUploadModal(false);
      navigate(`/document/${doc.id}`);
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      if (filter === 'owned' && doc.accessType !== 'owner') return false;
      if (filter === 'shared' && doc.accessType === 'owner') return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.ownerName.toLowerCase().includes(q) ||
        previewText(doc.content).toLowerCase().includes(q)
      );
    });
  }, [documents, filter, query]);

  const ownedCount = documents.filter((d) => d.accessType === 'owner').length;
  const sharedCount = documents.filter((d) => d.accessType !== 'owner').length;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-hairline border-t-ink" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-20 h-14 border-b border-hairline bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="font-display text-[1.2rem] font-medium tracking-display text-ink">CollabDocs</span>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowAccountMenu((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-hairline bg-white px-2 py-1.5 transition hover:bg-paper-stone"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-obsidian text-[11px] font-medium text-white">
                {user?.name.charAt(0)}
              </div>
              <span className="hidden pr-1 text-[13px] font-medium text-ink sm:inline">{user?.name}</span>
              <ChevronDown className="mr-1 h-3.5 w-3.5 text-ink-muted" />
            </button>

            {showAccountMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowAccountMenu(false)} />
                <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-2xl border border-hairline bg-white shadow-modal">
                  <div className="border-b border-hairline px-4 py-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">
                      Switch demo account
                    </p>
                  </div>
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      onClick={async () => {
                        setShowAccountMenu(false);
                        setLoading(true);
                        await switchAccount(account.email);
                        await loadDocuments();
                        setLoading(false);
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-paper-stone ${
                        user?.email === account.email ? 'bg-paper' : ''
                      }`}
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-[12px] font-medium text-white">
                        {account.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{account.name}</p>
                        <p className="truncate font-mono text-[11px] text-ink-muted">{account.email}</p>
                      </div>
                      {user?.email === account.email && (
                        <span className="text-[11px] font-medium text-accent">Current</span>
                      )}
                    </button>
                  ))}
                  <div className="border-t border-hairline">
                    <button
                      onClick={logout}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-ink-secondary transition hover:bg-paper-stone"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-[10px] border border-[rgba(185,28,28,0.15)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#9B1C1C]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError('')} className="rounded-full p-1 hover:bg-white/70">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-[2.35rem] font-medium tracking-display text-ink">Documents</h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              {ownedCount} owned · {sharedCount} shared with you
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search documents"
                className="field pl-9"
              />
            </div>
            <button onClick={() => setShowUploadModal(true)} className="btn-secondary">
              <Upload className="h-4 w-4" />
              Import
            </button>
            <button onClick={createNewDocument} className="btn-primary">
              <Plus className="h-4 w-4" />
              New document
            </button>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-1 border-b border-hairline">
          {(
            [
              { id: 'all', label: 'All', count: documents.length },
              { id: 'owned', label: 'Owned', count: ownedCount },
              { id: 'shared', label: 'Shared with me', count: sharedCount },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`relative px-4 py-2.5 text-[13px] font-medium transition ${
                filter === tab.id ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
              }`}
            >
              {tab.label}
              <span className="ml-1.5 font-mono text-[11px] text-ink-muted">{tab.count}</span>
              {filter === tab.id && (
                <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-obsidian" />
              )}
            </button>
          ))}
        </div>

        {filteredDocs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-hairline bg-white/60 px-6 py-16 text-center">
            <p className="font-display text-xl tracking-display text-ink">No documents here</p>
            <p className="mt-2 text-sm text-ink-secondary">
              Create a new document or import a .txt, .md, or .docx file.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {filteredDocs.map((doc) => {
              const preview = previewText(doc.content);
              return (
                <button
                  key={doc.id}
                  onClick={() => navigate(`/document/${doc.id}`)}
                  className="group flex w-full items-start gap-4 rounded-2xl border border-hairline bg-white px-5 py-4 text-left transition hover:bg-paper-stone/70"
                >
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-paper">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <path
                        d="M7 4h7l4 4v12H7V4Z"
                        stroke="#111110"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      <path d="M14 4v4h4" stroke="#111110" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-display text-[1.15rem] font-medium tracking-display text-ink">
                        {doc.title}
                      </h3>
                      <RoleLabel accessType={doc.accessType} />
                    </div>
                    {preview && (
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-secondary">{preview}</p>
                    )}
                    <p className="mt-2 font-mono text-[11px] text-ink-muted">
                      {doc.accessType === 'owner' ? 'You' : doc.ownerName} · Updated {relativeTime(doc.updatedAt)}
                    </p>
                  </div>
                  {doc.accessType === 'owner' && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => deleteDocument(doc.id, e)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') deleteDocument(doc.id, e as unknown as React.MouseEvent);
                      }}
                      className="rounded-full p-2 text-ink-muted opacity-0 transition hover:bg-white hover:text-ink group-hover:opacity-100"
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </main>

      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-sm">
          <div className="paper-sheet w-full max-w-lg rounded-2xl p-6 shadow-modal">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl tracking-display text-ink">Import file</h3>
                <p className="mt-1 text-sm text-ink-secondary">
                  Create an editable document from a supported file.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadError('');
                }}
                className="rounded-full p-1.5 text-ink-muted transition hover:bg-paper-stone hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {uploadError && (
              <div className="mb-4 flex items-start gap-2 rounded-[10px] border border-[rgba(185,28,28,0.15)] bg-[#FDF2F2] px-3 py-2.5 text-sm text-[#9B1C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {uploadError}
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files[0];
                if (file) handleFileUpload(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border border-dashed px-6 py-12 text-center transition ${
                dragOver ? 'border-accent bg-accent-soft' : 'border-hairline bg-paper hover:bg-paper-stone/60'
              }`}
            >
              <FileUp className="mx-auto mb-4 h-8 w-8 text-ink-muted" />
              <p className="text-sm font-medium text-ink">
                {uploading ? 'Uploading…' : 'Drop a file here, or click to browse'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="format-chip">.txt</span>
                <span className="format-chip">.md</span>
                <span className="format-chip">.docx</span>
              </div>
              <p className="mt-3 font-mono text-[11px] text-ink-muted">Max 5 MB</p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.docx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
