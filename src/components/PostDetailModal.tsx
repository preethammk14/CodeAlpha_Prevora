import React, { useEffect, useState } from 'react';
import { Bookmark, Heart, Loader2, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addComment,
  deleteComment,
  getUserPostReaction,
  listenPostComments,
  setPostReaction,
} from '../services/db';
import { DEMO_COMMENTS } from '../services/demoData';
import { getMoodConfig, getReactionConfig, REACTIONS } from '../services/prompts';
import { formatRelativeTime } from '../services/utils';
import { Post, PostComment, ReactionType, RouteName } from '../types/connectly';
import { Avatar } from './Avatar';

interface PostDetailModalProps {
  post: Post | null;
  onClose: () => void;
  onNavigate: (name: RouteName, param?: string) => void;
  onSaveToCollection: (post: Post) => void;
}

export function PostDetailModal({
  post,
  onClose,
  onNavigate,
  onSaveToCollection,
}: PostDetailModalProps) {
  const { profile, collections } = useAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [myReaction, setMyReaction] = useState<ReactionType | null>(null);
  const [likesCount, setLikesCount] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [post, onClose]);

  useEffect(() => {
    if (!post) return;
    setImgLoaded(false);
    setImgError(false);
    setLikesCount(post.likesCount);
    setMyReaction(null);
    if (post.isDemo) {
      setComments(DEMO_COMMENTS[post.id] || []);
      setLoadingComments(false);
      return;
    }

    setLoadingComments(true);
    const unsub = listenPostComments(post.id, (items) => {
      setComments(items);
      setLoadingComments(false);
    });

    if (profile) {
      getUserPostReaction(post.id, profile.uid)
        .then(setMyReaction)
        .catch(() => {});
    }

    return () => unsub();
  }, [post, profile]);

  if (!post) return null;

  const moodCfg = getMoodConfig(post.mood);
  const isSaved = collections.some((c) => c.postIds.includes(post.id));
  const activeReactionCfg = myReaction ? getReactionConfig(myReaction) : null;

  const handleReact = async (chosen: ReactionType) => {
    const next = myReaction === chosen ? null : chosen;
    if (post.isDemo) {
      const delta = (next ? 1 : 0) - (myReaction ? 1 : 0);
      setMyReaction(next);
      setLikesCount((c) => Math.max(0, c + delta));
      return;
    }
    if (!profile) return;
    const prevReaction = myReaction;
    const prevCount = likesCount;
    const delta = (next ? 1 : 0) - (prevReaction ? 1 : 0);
    setMyReaction(next);
    setLikesCount(Math.max(0, prevCount + delta));
    try {
      await setPostReaction({
        post,
        currentUser: profile,
        previousReaction: prevReaction,
        nextReaction: next,
      });
    } catch (err) {
      setMyReaction(prevReaction);
      setLikesCount(prevCount);
      showToast(err instanceof Error ? err.message : 'Unable to save reaction.', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    if (post.isDemo) {
      if (!profile) return;
      const localComment: PostComment = {
        id: `local_${Date.now()}`,
        postId: post.id,
        authorId: profile.uid,
        authorUsername: profile.username,
        authorAvatarUrl: profile.avatarUrl,
        text: commentText.trim(),
        createdAt: new Date(),
      };
      setComments((prev) => [...prev, localComment]);
      setCommentText('');
      return;
    }

    if (!profile) return;
    setSending(true);
    try {
      await addComment({ post, author: profile, text: commentText });
      setCommentText('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteComment = async (comment: PostComment) => {
    if (post.isDemo) {
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      return;
    }
    try {
      await deleteComment(post.id, comment.id);
      showToast('Comment removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete comment.', 'error');
    }
  };

  const renderCaptionTokens = (caption: string) => {
    const parts = caption.split(/(\s+)/);
    return parts.map((part, idx) => {
      if (part.startsWith('#') && part.length > 1) {
        const tag = part.slice(1).replace(/[^a-zA-Z0-9_]/g, '');
        if (!tag) return part;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => {
              onClose();
              onNavigate('explore', `tag:${tag.toLowerCase()}`);
            }}
            className="font-medium text-pink-500 dark:text-pink-400 hover:underline"
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('@') && part.length > 1) {
        const handle = part.slice(1).replace(/[^a-zA-Z0-9_.]/g, '');
        if (!handle) return part;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => {
              onClose();
              onNavigate('explore', handle.toLowerCase());
            }}
            className="font-medium text-violet-500 dark:text-violet-400 hover:underline"
          >
            {part}
          </button>
        );
      }
      return part;
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post details"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          post.imageUrl ? 'max-w-4xl md:grid md:grid-cols-12' : 'max-w-lg'
        } max-h-[90vh] rounded-[20px] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] overflow-hidden flex flex-col`}
      >
        {post.imageUrl && (
          <div className="md:col-span-7 relative bg-[#0B0B14] flex items-center justify-center max-h-[45vh] md:max-h-[90vh] min-h-[240px] overflow-hidden">
            {!imgLoaded && !imgError && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-violet-950/60 via-[#14142B] to-pink-950/50 animate-pulse"
              />
            )}
            {imgError ? (
              <div className="w-full h-full min-h-[280px] brand-gradient flex flex-col items-center justify-center gap-2 p-8 text-center text-white">
                <Sparkles className="w-7 h-7 opacity-90" />
                <p className="font-display text-lg font-bold">@{post.authorUsername}</p>
                {post.caption && (
                  <p className="text-xs text-white/85 max-w-sm line-clamp-3">{post.caption}</p>
                )}
              </div>
            ) : (
              <img
                src={post.imageUrl}
                alt={post.caption || `Photo by ${post.authorName}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
                className={`w-full h-full object-contain transition-all duration-500 ${
                  imgLoaded ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-[1.02] blur-sm'
                }`}
              />
            )}
          </div>
        )}

        <div
          className={`${
            post.imageUrl ? 'md:col-span-5' : ''
          } flex flex-col max-h-[55vh] md:max-h-[90vh] min-h-0`}
        >
          <header className="px-4 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('profile', post.authorId);
              }}
              className="flex items-center gap-2.5 min-w-0 text-left group"
            >
              <Avatar src={post.authorAvatarUrl} name={post.authorName} size="sm" ring />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold truncate group-hover:underline">
                    @{post.authorUsername}
                  </p>
                  {post.isDemo && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                      Sample
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {formatRelativeTime(post.createdAt)}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onSaveToCollection(post)}
                aria-label="Save to collection"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-pink-500 text-pink-500' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close post details"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {(moodCfg || post.promptTag) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {moodCfg && (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${moodCfg.chipClass}`}>
                    {moodCfg.emoji} {moodCfg.label}
                  </span>
                )}
                {post.promptTag && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-pink-500/12 text-pink-500 border border-pink-500/25">
                    <Sparkles className="w-3 h-3" />
                    #DailyPrompt
                  </span>
                )}
              </div>
            )}

            {post.caption && (
              <div className="flex items-start gap-2.5 pb-3 border-b border-[var(--border-hairline)]">
                <Avatar src={post.authorAvatarUrl} name={post.authorName} size="xs" />
                <div className="text-sm leading-relaxed min-w-0">
                  <span className="font-semibold mr-1.5">@{post.authorUsername}</span>
                  <span className="whitespace-pre-wrap break-words">
                    {renderCaptionTokens(post.caption)}
                  </span>
                </div>
              </div>
            )}

            {loadingComments ? (
              <div className="flex items-center justify-center py-8 text-[var(--text-muted)]">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-muted)] py-8">
                Nothing here yet. Start the conversation below.
              </p>
            ) : (
              <ul className="space-y-3.5">
                {comments.map((comment) => {
                  const canDelete =
                    profile &&
                    (comment.authorId === profile.uid || post.authorId === profile.uid);
                  return (
                    <li key={comment.id} className="flex items-start justify-between gap-2 group">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Avatar
                          src={comment.authorAvatarUrl}
                          name={comment.authorUsername}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="text-sm leading-snug break-words">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onNavigate('profile', comment.authorId);
                              }}
                              className="font-semibold mr-1.5 hover:underline"
                            >
                              @{comment.authorUsername}
                            </button>
                            {comment.text}
                          </p>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteComment(comment)}
                          aria-label="Delete comment"
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 opacity-80 hover:opacity-100 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <footer className="border-t border-[var(--border-hairline)] p-3.5 space-y-2.5 shrink-0 bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {REACTIONS.map((r) => {
                  const active = myReaction === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      title={r.label}
                      aria-label={`React with ${r.label}`}
                      onClick={() => void handleReact(r.id)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-transform hover:scale-110 active:scale-95 ${
                        active ? 'bg-pink-500/20 ring-1 ring-pink-500/40' : 'hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {r.emoji}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-mono-num">
                {activeReactionCfg ? (
                  <span>{activeReactionCfg.emoji}</span>
                ) : (
                  <Heart className="w-3.5 h-3.5" />
                )}
                <span>{likesCount}</span>
                <span aria-hidden="true">·</span>
                <span>{comments.length} comments</span>
              </div>
            </div>

            <form onSubmit={handleAddComment} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={500}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
              />
              <button
                type="submit"
                disabled={sending || !commentText.trim()}
                aria-label="Send comment"
                className="min-w-[40px] min-h-[40px] rounded-xl brand-gradient text-white flex items-center justify-center hover:opacity-95 disabled:opacity-40 transition-opacity"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </footer>
        </div>
      </div>
    </div>
  );
}
