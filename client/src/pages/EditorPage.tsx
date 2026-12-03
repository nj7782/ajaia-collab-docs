import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import TurndownService from 'turndown';
import { useAuth } from '../context/AuthContext';
import { auth as authApi, documents as docsApi, ApiError } from '../api';
import { Document, ShareInfo, User } from '../types';
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  ChevronDown,
  Download,
  Eye,
  Italic,
  List,
  ListOrdered,
  Share2,
  Trash2,
  Type,
  UnderlineIcon,
  X,
} from 'lucide-react';

const turndown = new TurndownService({
  headingStyle: 'atx',
  bulletListMarker: '-',
});

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [document, setDocument] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [title, setTitle] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showShareModal, setShowShareModal] = useState(false);
  const [shares, setShares] = useState<ShareInfo[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [shareEmail, setShareEmail] = useState('');
  const [shareRole, setShareRole] = useState<'editor' | 'viewer'>('editor');
  const [shareError, setShareError] = useState('');
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);

  const canEdit = document?.accessType === 'owner' || document?.accessType === 'editor';
  const isOwner = document?.accessType === 'owner';

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Placeholder.configure({
        placeholder: canEdit ? 'Start writing…' : 'This document is read-only',
      }),
    ],
    editable: canEdit,
    content: '',
    onUpdate: ({ editor: ed }) => {
      if (!canEdit) return;
      setSaveStatus('unsaved');
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        saveContent(ed.getJSON());
      }, 1000);
    },
  });

  useEffect(() => {
    if (!id) return;
    loadDocument(parseInt(id, 10));
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [id]);

  useEffect(() => {
    if (editor && document) editor.setEditable(canEdit);
  }, [editor, document, canEdit]);

  const loadDocument = async (docId: number) => {
    try {
      const doc = await docsApi.get(docId);
      setDocument(doc);
      setTitle(doc.title);
      if (doc.content) {
        try {
          editor?.commands.setContent(JSON.parse(doc.content));
        } catch {
          editor?.commands.setContent(doc.content);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load document');
    } finally {
      setLoading(false);
    }
  };

  const saveContent = async (content: object) => {
    if (!document || !canEdit) return;
    setSaveStatus('saving');
    try {
      await docsApi.update(document.id, { content: JSON.stringify(content) });
      setSaveStatus('saved');
    } catch {
      setSaveStatus('unsaved');
    }
  };

  const saveTitle = async () => {
    if (!document || !canEdit || !title.trim()) {
      setTitle(document?.title || '');
      setIsEditingTitle(false);
      return;
    }
    if (title === document.title) {
      setIsEditingTitle(false);
      return;
    }
    setSaveStatus('saving');
    try {
      const updated = await docsApi.update(document.id, { title: title.trim() });
      setDocument(updated);
      setSaveStatus('saved');
    } catch {
      setTitle(document.title);
      setSaveStatus('unsaved');
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveTitle();
    } else if (e.key === 'Escape') {
      setTitle(document?.title || '');
      setIsEditingTitle(false);
    }
  };

  const loadShares = async () => {
    if (!document || !isOwner) return;
    try {
      const [shareList, userList] = await Promise.all([
        docsApi.getShares(document.id),
        authApi.getUsers(),
      ]);
      setShares(shareList);
      setUsers(userList);
    } catch {
      /* ignore */
    }
  };

  const handleShare = async () => {
    if (!document || !shareEmail) return;
    setShareError('');
    try {
      const updatedShares = await docsApi.share(document.id, shareEmail, shareRole);
      setShares(updatedShares);
      setShareEmail('');
    } catch (err) {
      if (err instanceof ApiError) setShareError(err.message);
    }
  };

  const handleUpdateShare = async (shareId: number, role: 'editor' | 'viewer') => {
    if (!document) return;
    try {
      setShares(await docsApi.updateShare(document.id, shareId, role));
    } catch {
      /* ignore */
    }
  };

  const handleRevokeShare = async (shareId: number) => {
    if (!document) return;
    try {
      setShares(await docsApi.revokeShare(document.id, shareId));
    } catch {
      /* ignore */
    }
  };

  const exportAsMarkdown = useCallback(() => {
    if (!editor || !document) return;
    const markdown = turndown.turndown(editor.getHTML());
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${document.title.replace(/[^a-z0-9]/gi, '_')}.md`;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [editor, document]);

  const getCurrentHeading = () => {
    if (!editor) return 'Normal';
    if (editor.isActive('heading', { level: 1 })) return 'Heading 1';
    if (editor.isActive('heading', { level: 2 })) return 'Heading 2';
    if (editor.isActive('heading', { level: 3 })) return 'Heading 3';
    return 'Normal';
  };

  const toolBtn = (active: boolean) =>
    `rounded-[8px] p-2 transition ${
      active ? 'bg-paper-stone text-ink' : 'text-ink-secondary hover:bg-paper-stone hover:text-ink'
    }`;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-hairline border-t-ink" />
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4">
        <div className="paper-sheet max-w-md rounded-2xl p-8 text-center">
          <AlertCircle className="mx-auto mb-4 h-8 w-8 text-ink-muted" />
          <h2 className="font-display text-xl tracking-display text-ink">Access denied</h2>
          <p className="mt-2 text-sm text-ink-secondary">{error || 'Document not found'}</p>
          <button onClick={() => navigate('/')} className="btn-primary mt-6">
            Back to documents
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="sticky top-0 z-20 border-b border-hairline bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[960px] items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => navigate('/')}
              className="rounded-full p-2 text-ink-secondary transition hover:bg-paper-stone hover:text-ink"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            {isEditingTitle && canEdit ? (
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={handleTitleKeyDown}
                className="min-w-0 flex-1 border-b border-accent bg-transparent font-display text-lg tracking-display text-ink outline-none"
                autoFocus
              />
            ) : (
              <h1
                onClick={() => canEdit && setIsEditingTitle(true)}
                className={`truncate font-display text-lg tracking-display text-ink ${
                  canEdit ? 'cursor-text rounded px-1.5 py-0.5 hover:bg-paper-stone' : ''
                }`}
              >
                {document.title}
              </h1>
            )}

            <div className="ml-1 hidden items-center gap-1.5 sm:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  saveStatus === 'saved'
                    ? 'bg-accent'
                    : saveStatus === 'saving'
                      ? 'animate-pulse bg-ink-muted'
                      : 'bg-ink-muted'
                }`}
              />
              <span className="text-[12px] text-ink-muted">
                {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : 'Unsaved'}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!canEdit && (
              <span className="role-chip">
                <Eye className="mr-1 h-3 w-3" />
                View only
              </span>
            )}
            <button onClick={exportAsMarkdown} className="btn-ghost" title="Export as Markdown">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export .md</span>
            </button>
            {isOwner && (
              <button
                onClick={() => {
                  loadShares();
                  setShowShareModal(true);
                }}
                className="btn-primary"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            )}
          </div>
        </div>
      </header>

      {canEdit && (
        <div className="sticky top-14 z-10 border-b border-hairline bg-paper/90 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[780px] items-center gap-0.5 overflow-x-auto px-4 py-2">
            <div className="relative">
              <button
                onClick={() => setShowHeadingMenu((v) => !v)}
                className="flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[13px] text-ink-secondary transition hover:bg-paper-stone hover:text-ink"
              >
                <Type className="h-3.5 w-3.5" />
                {getCurrentHeading()}
                <ChevronDown className="h-3 w-3" />
              </button>
              {showHeadingMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowHeadingMenu(false)} />
                  <div className="absolute left-0 top-full z-20 mt-1 min-w-[150px] overflow-hidden rounded-[10px] border border-hairline bg-white py-1 shadow-modal">
                    {[
                      { label: 'Normal text', action: () => editor?.chain().focus().setParagraph().run(), active: !editor?.isActive('heading') },
                      { label: 'Heading 1', action: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(), active: editor?.isActive('heading', { level: 1 }) },
                      { label: 'Heading 2', action: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), active: editor?.isActive('heading', { level: 2 }) },
                      { label: 'Heading 3', action: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(), active: editor?.isActive('heading', { level: 3 }) },
                    ].map((item) => (
                      <button
                        key={item.label}
                        onClick={() => {
                          item.action();
                          setShowHeadingMenu(false);
                        }}
                        className={`block w-full px-3 py-2 text-left text-sm transition hover:bg-paper-stone ${
                          item.active ? 'text-ink' : 'text-ink-secondary'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="mx-1 h-5 w-px bg-hairline" />

            <button onClick={() => editor?.chain().focus().toggleBold().run()} className={toolBtn(!!editor?.isActive('bold'))} title="Bold">
              <Bold className="h-4 w-4" />
            </button>
            <button onClick={() => editor?.chain().focus().toggleItalic().run()} className={toolBtn(!!editor?.isActive('italic'))} title="Italic">
              <Italic className="h-4 w-4" />
            </button>
            <button onClick={() => editor?.chain().focus().toggleUnderline().run()} className={toolBtn(!!editor?.isActive('underline'))} title="Underline">
              <UnderlineIcon className="h-4 w-4" />
            </button>

            <div className="mx-1 h-5 w-px bg-hairline" />

            <button onClick={() => editor?.chain().focus().toggleBulletList().run()} className={toolBtn(!!editor?.isActive('bulletList'))} title="Bullet list">
              <List className="h-4 w-4" />
            </button>
            <button onClick={() => editor?.chain().focus().toggleOrderedList().run()} className={toolBtn(!!editor?.isActive('orderedList'))} title="Numbered list">
              <ListOrdered className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[780px] flex-1 px-4 py-8">
        <div className="paper-sheet min-h-[560px] rounded-2xl">
          <div className="px-8 py-10 sm:px-14 sm:py-12">
            <EditorContent editor={editor} />
          </div>
        </div>
      </main>

      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-sm">
          <div
            data-testid="share-modal"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-hairline bg-white p-6 shadow-modal"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl tracking-display text-ink">Share document</h3>
                <p className="mt-1 text-sm text-ink-secondary">Invite collaborators by email.</p>
              </div>
              <button
                onClick={() => {
                  setShowShareModal(false);
                  setShareError('');
                  setShareEmail('');
                }}
                className="rounded-full p-1.5 text-ink-muted transition hover:bg-paper-stone hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {shareError && (
              <div className="mb-4 flex items-start gap-2 rounded-[10px] border border-[rgba(185,28,28,0.15)] bg-[#FDF2F2] px-3 py-2.5 text-sm text-[#9B1C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {shareError}
              </div>
            )}

            <div className="mb-6 flex w-full items-center gap-2">
              <input
                type="email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                placeholder="Enter email address"
                className="field min-w-0 flex-1"
                list="user-emails"
              />
              <datalist id="user-emails">
                {users.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.name}
                  </option>
                ))}
              </datalist>
              <select
                value={shareRole}
                onChange={(e) => setShareRole(e.target.value as 'editor' | 'viewer')}
                className="field w-28 shrink-0"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                data-testid="share-submit"
                onClick={handleShare}
                disabled={!shareEmail}
                className="btn-primary shrink-0 px-4"
              >
                Share
              </button>
            </div>

            <div>
              <h4 className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">
                People with access
              </h4>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-3 rounded-[10px] px-2 py-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-obsidian text-[12px] font-medium text-white">
                      {user?.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{user?.name} (you)</p>
                      <p className="truncate font-mono text-[11px] text-ink-muted">{user?.email}</p>
                    </div>
                  </div>
                  <span className="role-chip shrink-0">Owner</span>
                </div>

                {shares.map((share) => (
                  <div key={share.id} className="flex items-center justify-between gap-3 rounded-[10px] px-2 py-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-obsidian text-[12px] font-medium text-white">
                        {share.userName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{share.userName}</p>
                        <p className="truncate font-mono text-[11px] text-ink-muted">{share.userEmail}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        value={share.role}
                        onChange={(e) => handleUpdateShare(share.id, e.target.value as 'editor' | 'viewer')}
                        className="field w-[5.5rem] py-1.5 text-[12px]"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        onClick={() => handleRevokeShare(share.id)}
                        className="rounded-full p-1.5 text-ink-muted transition hover:bg-paper-stone hover:text-ink"
                        title="Remove access"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {shares.length === 0 && (
                  <p className="px-2 py-4 text-center text-sm text-ink-muted">No one else has access yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
