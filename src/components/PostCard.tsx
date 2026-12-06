import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Edit3,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  deletePost,
  getUserPostReaction,
  setPostReaction,
  updatePostCaption,
} from '../services/db';
import { getMoodConfig, getReactionConfig, REACTIONS } from '../services/prompts';
import { formatRelativeTime } from '../services/utils';
import { Post, ReactionCounts, ReactionType, RouteName } from '../types/connectly';
import { Avatar } from './Avatar';

interface PostCardProps {
  post: Post;
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenDetail: (post: Post) => void;
  onSaveToCollection: (post: Post) => void;
  onPostDeleted?: (postId: string) => void;
  onPostUpdated?: (postId: string, caption: string) => void;
  demoReaction?: ReactionType | null;
  onSetDemoReaction?: (postId: string, reaction: ReactionType | null) => void;
}

export function PostCard({
  post,
  onNavigate,
  onOpenDetail,
  onSaveToCollection,
  onPostDeleted,
  onPostUpdated,
  demoReaction = null,
  onSetDemoReaction,
}: PostCardProps) {
  const { profile, collections, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const isOwner = Boolean(profile && profile.uid === post.authorId);

  const [myReaction, setMyReaction] = useState<ReactionType | null>(demoReaction);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [reactionCounts, setReactionCounts] = useState<ReactionCounts>(
    post.reactionCounts || { love: post.likesCount }
  );
  const [trayOpen, setTrayOpen] = useState(false);
  const [likeAnimKey, setLikeAnimKey] = useState(0);
  const [heartOverlayKey, setHeartOverlayKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftCaption, setDraftCaption] = useState(post.caption);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const lastTapRef = useRef<number>(0);
  const longPressRef = useRef<number | null>(null);
  const hoverCloseRef = useRef<number | null>(null);

  const isSaved = collections.some((c) => c.postIds.includes(post.id));
  const moodCfg = getMoodConfig(post.mood);

  useEffect(() => {
    if (post.isDemo) {
      setMyReaction(demoReaction);
      setLikesCount(post.likesCount + (demoReaction ? 1 : 0));
      const base: ReactionCounts = { ...(post.reactionCounts || { love: post.likesCount }) };
      if (demoReaction) {
        base[demoReaction] = (base[demoReaction] || 0) + 1;
      }
      setReactionCounts(base);
    } else {
      setLikesCount(post.likesCount);
      setReactionCounts(post.reactionCounts || { love: post.likesCount });
    }
  }, [post.likesCount, post.reactionCounts, post.isDemo, demoReaction]);

  useEffect(() => {
    if (post.isDemo || !profile) return;
    let active = true;
    getUserPostReaction(post.id, profile.uid)
      .then((res) => {
        if (active) setMyReaction(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [post.id, post.isDemo, profile]);

  const applyReaction = async (chosen: ReactionType | null, triggerBurst = false) => {
    setTrayOpen(false);

    if (post.isDemo) {
      onSetDemoReaction?.(post.id, chosen);
      setLikeAnimKey((k) => k + 1);
      if (triggerBurst) setHeartOverlayKey((k) => k + 1);
      return;
    }

    if (!profile) return;
    const prevReaction = myReaction;
    const prevCount = likesCount;
    const prevMap = { ...reactionCounts };

    if (prevReaction === chosen) {
      if (triggerBurst) setHeartOverlayKey((k) => k + 1);
      return;
    }

    const nextMap = { ...prevMap };
    if (prevReaction) nextMap[prevReaction] = Math.max(0, (nextMap[prevReaction] || 0) - 1);
    if (chosen) nextMap[chosen] = (nextMap[chosen] || 0) + 1;

    const delta = (chosen ? 1 : 0) - (prevReaction ? 1 : 0);
    setMyReaction(chosen);
    setLikesCount(Math.max(0, prevCount + delta));
    setReactionCounts(nextMap);
    setLikeAnimKey((k) => k + 1);
    if (triggerBurst) setHeartOverlayKey((k) => k + 1);

    try {
      await setPostReaction({
        post,
        currentUser: profile,
        previousReaction: prevReaction,
        nextReaction: chosen,
      });
    } catch (err) {
      setMyReaction(prevReaction);
      setLikesCount(prevCount);
      setReactionCounts(prevMap);
      showToast(err instanceof Error ? err.message : 'Unable to save reaction.', 'error');
    }
  };

  const handleOneTapHeart = () => {
    const next = myReaction ? null : 'love';
    void applyReaction(next, false);
  };

  const handleImageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      void applyReaction(myReaction || 'love', true);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updatePostCaption(post.id, draftCaption);
      onPostUpdated?.(post.id, draftCaption.trim());
      setEditing(false);
      showToast('Post caption updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update caption.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      await deletePost(post.id, profile.uid);
      await refreshProfile();
      setConfirmDelete(false);
      onPostDeleted?.(post.id);
      showToast('Post removed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete post.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    try {
      const shareUrl = `${window.location.origin}/profile/${encodeURIComponent(post.authorId)}`;
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link copied to clipboard.', 'success');
    } catch {
      showToast('Link ready to share.', 'info');
    }
  };

  const renderRichCaption = (text: string) => {
    const tokens = text.split(/(\s+)/);
    return tokens.map((tok, idx) => {
      if (/^#[a-zA-Z0-9_]+$/.test(tok)) {
        const tag = tok.slice(1);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onNavigate('explore', `tag:${tag}`)}
            className="font-medium text-pink-500 dark:text-pink-400 hover:underline"
          >
            {tok}
          </button>
        );
      }
      if (/^@[a-zA-Z0-9_.]+$/.test(tok)) {
        const handle = tok.slice(1);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onNavigate('explore', `user:${handle}`)}
            className="font-medium text-violet-500 dark:text-violet-400 hover:underline"
          >
            {tok}
          </button>
        );
      }
      return <React.Fragment key={idx}>{tok}</React.Fragment>;
    });
  };

  const shouldTruncate =
    post.caption.length > 140 || post.caption.split('\n').length > 3;
  const visibleCaption =
    shouldTruncate && !captionExpanded
      ? post.caption.slice(0, 138).trimEnd()
      : post.caption;

  const topReactions = REACTIONS.filter((r) => (reactionCounts[r.id] || 0) > 0)
    .sort((a, b) => (reactionCounts[b.id] || 0) - (reactionCounts[a.id] || 0))
    .slice(0, 3);

  const activeReactionCfg = myReaction ? getReactionConfig(myReaction) : null;
  const aspectClass = post.aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/5]';
  const imgHeight = post.aspectRatio === '1:1' ? 1080 : 1350;

  return (
    <article
      className={`animate-page-in rounded-[var(--radius-card)] bg-[var(--bg-surface)] border shadow-[var(--shadow-soft)] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${
        moodCfg ? moodCfg.borderClass : 'border-[var(--border-hairline)]'
      }`}
    >
      {/* Header */}
      <header className="px-4 py-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate('profile', post.authorId)}
          className="flex items-center gap-3 min-w-0 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded-xl"
        >
          <Avatar src={post.authorAvatarUrl} name={post.authorName} size="sm" ring />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm">
              <span className="font-semibold truncate group-hover:underline">
                {post.authorName}
              </span>
              {post.isDemo && (
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[10px] font-medium text-[var(--text-muted)] shrink-0">
                  Sample
                </span>
              )}
              <span className="text-[var(--text-muted)]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] truncate">
              @{post.authorUsername}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {post.promptTag && (
            <button
              type="button"
              onClick={() => onNavigate('explore', 'prompt')}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-pink-500/12 text-pink-500 dark:text-pink-300 border border-pink-500/25 hover:bg-pink-500/20"
            >
              <Sparkles className="w-3 h-3" />
              #DailyPrompt
            </button>
          )}
          {moodCfg && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${moodCfg.chipClass}`}
            >
              <span>{moodCfg.emoji}</span>
              <span>{moodCfg.label}</span>
            </span>
          )}

          {isOwner && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Post options"
                aria-expanded={menuOpen}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1 w-44 rounded-xl glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] py-1.5 z-20"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDraftCaption(post.caption);
                      setEditing(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-[var(--bg-subtle)]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit caption
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-500 flex items-center gap-2.5 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete post
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Post Image (4:5 or 1:1) with Blur-Up Placeholder, Gradient Fallback, & Heart Burst */}
      {post.imageUrl && (
        <div
          onClick={handleImageTap}
          onDoubleClick={() => void applyReaction(myReaction || 'love', true)}
          className={`relative w-full ${aspectClass} max-h-[620px] bg-[var(--bg-subtle)] select-none cursor-pointer overflow-hidden`}
        >
          {!imgFailed ? (
            <>
              {!imgLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-violet-500/20 via-pink-500/15 to-orange-500/20 animate-pulse"
                />
              )}
              <img
                src={post.imageUrl}
                alt={post.caption ? post.caption.slice(0, 120) : `Photo by ${post.authorName}`}
                width={1080}
                height={imgHeight}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => setImgLoaded(true)}
                onError={() => {
                  setImgFailed(true);
                  setImgLoaded(true);
                }}
                className={`w-full h-full object-cover block transition-all duration-500 ${
                  imgLoaded ? 'blur-0 scale-100 opacity-100' : 'blur-md scale-105 opacity-0'
                }`}
              />
              {/* Subtle bottom gradient overlay to anchor light/bright frames */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 via-black/10 to-transparent"
              />
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#7C3AED]/30 via-[#EC4899]/25 to-[#F97316]/30 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
              <div className="w-12 h-12 rounded-2xl brand-gradient text-white flex items-center justify-center shadow-lg">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="font-display text-sm font-semibold text-[var(--text-primary)] max-w-xs line-clamp-2">
                {post.caption || `Shared by @${post.authorUsername}`}
              </p>
            </div>
          )}

          {heartOverlayKey > 0 && (
            <div
              key={heartOverlayKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <Heart className="w-20 h-20 text-white fill-pink-500 drop-shadow-2xl animate-heart-pop" />
            </div>
          )}
        </div>
      )}

      {/* Actions & Caption */}
      <div className="px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 relative">
            <div
              className="relative"
              onMouseEnter={() => {
                if (hoverCloseRef.current) window.clearTimeout(hoverCloseRef.current);
                setTrayOpen(true);
              }}
              onMouseLeave={() => {
                hoverCloseRef.current = window.setTimeout(() => setTrayOpen(false), 240);
              }}
            >
              <button
                type="button"
                onClick={handleOneTapHeart}
                onTouchStart={() => {
                  longPressRef.current = window.setTimeout(() => setTrayOpen(true), 380);
                }}
                onTouchEnd={() => {
                  if (longPressRef.current) window.clearTimeout(longPressRef.current);
                }}
                aria-label={myReaction ? `Remove ${myReaction} reaction` : 'React with Love'}
                aria-pressed={Boolean(myReaction)}
                className="min-h-[40px] px-2.5 -ml-2 rounded-xl flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] active:scale-95 transition-all"
              >
                {activeReactionCfg ? (
                  <span key={likeAnimKey} className="text-lg leading-none animate-like-bump">
                    {activeReactionCfg.emoji}
                  </span>
                ) : (
                  <Heart key={likeAnimKey} className="w-5 h-5 text-[var(--text-primary)] animate-like-bump" />
                )}
                <span className="text-xs font-mono-num font-semibold text-[var(--text-secondary)]">
                  {likesCount.toLocaleString()}
                </span>
              </button>

              {trayOpen && (
                <div
                  role="toolbar"
                  aria-label="Choose a reaction"
                  className="absolute bottom-full left-0 mb-1.5 px-2 py-1.5 rounded-2xl glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] flex items-center gap-1 z-30"
                >
                  {REACTIONS.map((reaction) => {
                    const active = myReaction === reaction.id;
                    return (
                      <button
                        key={reaction.id}
                        type="button"
                        title={reaction.label}
                        aria-label={reaction.label}
                        onClick={() => void applyReaction(active ? null : reaction.id, true)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-transform hover:scale-125 active:scale-95 ${
                          active ? 'bg-pink-500/20 ring-1 ring-pink-500/40' : 'hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        {reaction.emoji}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenDetail(post)}
              aria-label="View comments"
              className="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] active:scale-95 transition-all"
            >
              <MessageCircle className="w-5 h-5 text-[var(--text-primary)]" />
              <span className="text-xs font-mono-num font-semibold text-[var(--text-secondary)]">
                {post.commentsCount}
              </span>
            </button>

            {topReactions.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1 ml-1 text-xs text-[var(--text-muted)]">
                <span className="flex -space-x-1">
                  {topReactions.map((r) => (
                    <span key={r.id} title={`${r.label}: ${reactionCounts[r.id]}`} className="text-xs">
                      {r.emoji}
                    </span>
                  ))}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onSaveToCollection(post)}
              aria-label={isSaved ? 'Saved in collection' : 'Save to collection'}
              title="Save to collection"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-pink-500 text-pink-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Copy link"
              title="Share"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Caption with "... more" truncation or Inline Editor */}
        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
            <textarea
              value={draftCaption}
              onChange={(e) => setDraftCaption(e.target.value)}
              maxLength={2200}
              rows={3}
              className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg brand-gradient text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                {busy ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          post.caption && (
            <div
              className={
                !post.imageUrl
                  ? 'rounded-2xl bg-[var(--bg-subtle)]/75 border border-[var(--border-hairline)] p-4'
                  : ''
              }
            >
              <p className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                <button
                  type="button"
                  onClick={() => onNavigate('profile', post.authorId)}
                  className="font-semibold mr-1.5 hover:underline"
                >
                  @{post.authorUsername}
                </button>
                {renderRichCaption(visibleCaption)}
                {shouldTruncate && !captionExpanded && (
                  <>
                    {'... '}
                    <button
                      type="button"
                      onClick={() => setCaptionExpanded(true)}
                      className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      more
                    </button>
                  </>
                )}
              </p>
            </div>
          )
        )}

        <button
          type="button"
          onClick={() => onOpenDetail(post)}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          {post.commentsCount > 0
            ? `View all ${post.commentsCount} comment${post.commentsCount === 1 ? '' : 's'}`
            : 'Add a comment'}
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-title-${post.id}`}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] p-6 shadow-[var(--shadow-float)]">
            <h3 id={`delete-title-${post.id}`} className="font-display text-lg font-bold mb-1.5">
              Delete this post?
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              This will permanently remove the post and its comments from your profile and feed.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
