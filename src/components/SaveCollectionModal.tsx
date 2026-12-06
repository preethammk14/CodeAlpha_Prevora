import React, { useState } from 'react';
import { Bookmark, Check, FolderPlus, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createUserCollection, togglePostInCollection } from '../services/db';
import { Post, UserCollection } from '../types/connectly';

interface SaveCollectionModalProps {
  post: Post | null;
  onClose: () => void;
}

export function SaveCollectionModal({ post, onClose }: SaveCollectionModalProps) {
  const { profile, collections } = useAuth();
  const { showToast } = useToast();
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!post || !profile) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createUserCollection({
        uid: profile.uid,
        name: newName,
        initialPost: post,
      });
      setNewName('');
      showToast('Saved to new collection!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create collection.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (col: UserCollection) => {
    setBusyId(col.id);
    try {
      const added = await togglePostInCollection({
        uid: profile.uid,
        col,
        post,
      });
      showToast(
        added ? `Saved to "${col.name}"` : `Removed from "${col.name}"`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update collection.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save post to collection"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-pink-500" />
            <h2 className="font-display text-base font-bold">Save to collection</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 space-y-4">
          {collections.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] text-center py-3">
              Create your first private collection below to save this post.
            </p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto">
              {collections.map((col) => {
                const saved = col.postIds.includes(post.id);
                return (
                  <li key={col.id}>
                    <button
                      type="button"
                      disabled={busyId === col.id}
                      onClick={() => void handleToggle(col)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-left transition-all ${
                        saved
                          ? 'bg-pink-500/10 border-pink-500/35 text-[var(--text-primary)]'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{col.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                          {col.postIds.length} saved
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          saved ? 'brand-gradient text-white' : 'bg-[var(--bg-surface)] text-transparent border border-[var(--border-hairline)]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleCreate} className="pt-2 border-t border-[var(--border-hairline)] flex items-center gap-2">
            <input
              type="text"
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New collection name..."
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              aria-label="Create collection"
              className="px-3 py-2 rounded-xl brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderPlus className="w-3.5 h-3.5" />}
              Create
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
