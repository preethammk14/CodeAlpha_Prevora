import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import { ArrowUp, Compass, ImagePlus, PlusSquare, RefreshCw, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchNextFeedPage, listenHomeFeed } from '../services/db';
import { DEMO_POSTS } from '../services/demoData';
import { MOODS } from '../services/prompts';
import { toMillis } from '../services/utils';
import { MoodType, Post, ReactionType, RouteName } from '../types/connectly';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { PostCard } from './PostCard';
import { StoriesStrip } from './StoriesStrip';
import { SuggestedPanel } from './SuggestedPanel';

interface FeedViewProps {
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenDetail: (post: Post) => void;
  onOpenCreate: (withPrompt?: boolean) => void;
  onSaveToCollection: (post: Post) => void;
}

const PAGE_SIZE = 12;

export function FeedView({
  onNavigate,
  onOpenDetail,
  onOpenCreate,
  onSaveToCollection,
}: FeedViewProps) {
  const { profile, followingIds, demoEnabled, demoFollowedIds } = useAuth();
  const { showToast } = useToast();

  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [bufferedPosts, setBufferedPosts] = useState<Post[] | null>(null);
  const [lastCursor, setLastCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [moodFilter, setMoodFilter] = useState<'all' | Exclude<MoodType, ''>>('all');
  const [demoReactions, setDemoReactions] = useState<Record<string, ReactionType | null>>({});
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Mobile pull-to-refresh state
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshingPull, setRefreshingPull] = useState(false);
  const touchStartYRef = useRef<number | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedOnceRef = useRef(false);

  const authorScopeKey = useMemo(() => {
    if (!profile) return '';
    return Array.from(new Set([profile.uid, ...followingIds])).sort().join(',');
  }, [profile, followingIds]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }

    const authorIds = authorScopeKey.split(',').filter(Boolean);
    setLoading(true);
    setFeedError(null);
    hasLoadedOnceRef.current = false;

    const unsub = listenHomeFeed(
      authorIds,
      PAGE_SIZE,
      (incoming, cursor, more) => {
        setLastCursor(cursor);
        setHasMore(more);

        if (hasLoadedOnceRef.current && window.scrollY > 220) {
          setLivePosts((current) => {
            const topCurrentId = current[0]?.id;
            const topIncomingId = incoming[0]?.id;
            if (topIncomingId && topIncomingId !== topCurrentId) {
              setBufferedPosts(incoming);
              return current;
            }
            return incoming;
          });
        } else {
          setLivePosts(incoming);
          setBufferedPosts(null);
        }

        hasLoadedOnceRef.current = true;
        setLoading(false);
      },
      (err) => {
        setFeedError(err.message || 'Unable to load your feed.');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [profile, authorScopeKey]);

  const applyBufferedPosts = () => {
    if (bufferedPosts) {
      setLivePosts(bufferedPosts);
      setBufferedPosts(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadMore = useCallback(async () => {
    if (!lastCursor || loadingMore || !hasMore || !profile) return;
    setLoadingMore(true);
    try {
      const authorIds = authorScopeKey.split(',').filter(Boolean);
      const next = await fetchNextFeedPage(authorIds, lastCursor, PAGE_SIZE);
      setLivePosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const additions = next.posts.filter((p) => !seen.has(p.id));
        return [...prev, ...additions];
      });
      setLastCursor(next.lastDoc);
      setHasMore(next.hasMore);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load more posts.', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [lastCursor, loadingMore, hasMore, profile, authorScopeKey, showToast]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const followsNobody =
    followingIds.length === 0 && (!demoEnabled || demoFollowedIds.length === 0);

  const visibleDemoPosts = useMemo(() => {
    if (!demoEnabled) return [];
    if (demoFollowedIds.length === 0) {
      // Visitor follows no demo creators: show top curated seeded posts alongside banner
      return [...DEMO_POSTS]
        .sort((a, b) => b.likesCount - a.likesCount)
        .slice(0, 14);
    }
    return DEMO_POSTS.filter((p) => demoFollowedIds.includes(p.authorId));
  }, [demoEnabled, demoFollowedIds]);

  const combinedFeed = useMemo(() => {
    const all = [...livePosts, ...visibleDemoPosts].sort(
      (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
    );
    if (moodFilter === 'all') return all;
    return all.filter((p) => p.mood === moodFilter);
  }, [livePosts, visibleDemoPosts, moodFilter]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 2) {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? 0;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0 && window.scrollY <= 2) {
      setPullDistance(Math.min(84, delta * 0.45));
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 52) {
      setRefreshingPull(true);
      if (bufferedPosts) {
        setLivePosts(bufferedPosts);
        setBufferedPosts(null);
      }
      window.setTimeout(() => {
        setRefreshingPull(false);
        showToast('Feed refreshed!', 'info');
      }, 450);
    }
    setPullDistance(0);
    touchStartYRef.current = null;
  };

  const firstName = profile?.name.split(' ')[0] || 'friend';

  return (
    <div
      className="space-y-5"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Mobile Pull-to-Refresh Indicator */}
      {(pullDistance > 8 || refreshingPull) && (
        <div className="flex justify-center transition-all">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] shadow-[var(--shadow-soft)]">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingPull ? 'animate-spin text-pink-500' : ''}`} />
            {refreshingPull
              ? 'Refreshing feed...'
              : pullDistance >= 52
              ? 'Release to refresh'
              : 'Pull to refresh'}
          </span>
        </div>
      )}

      {/* Non-overlapping Home Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight truncate">
            Welcome back, {firstName} 👋
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Catch up with the people in your orbit
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenCreate(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl brand-gradient brand-glow text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          <PlusSquare className="w-4 h-4" />
          New post
        </button>
      </div>

      {/* Instagram-style Stories Strip + Full-Screen Story Viewer */}
      <StoriesStrip onNavigate={onNavigate} onOpenCreate={onOpenCreate} />

      {/* "What's on your mind?" Composer Card */}
      {profile && (
        <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 shadow-[var(--shadow-soft)] flex items-center gap-3">
          <Avatar src={profile.avatarUrl} name={profile.name} size="sm" />
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            className="flex-1 text-left px-4 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-sm text-[var(--text-muted)] transition-colors"
          >
            What&apos;s on your mind, {firstName}?
          </button>
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            aria-label="Add photo post"
            title="Add photo"
            className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-pink-500 flex items-center justify-center shrink-0 transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenCreate(true)}
            aria-label="Answer daily prompt"
            title="Answer Today's Prompt"
            className="hidden sm:flex w-10 h-10 rounded-xl bg-pink-500/12 text-pink-500 hover:bg-pink-500/20 items-center justify-center shrink-0 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Personalise Banner when Visitor Follows Nobody */}
      {followsNobody && (
        <div className="rounded-[var(--radius-card)] brand-gradient p-[1px] shadow-[var(--shadow-soft)]">
          <div className="rounded-[calc(var(--radius-card)-1px)] bg-[var(--bg-surface)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Follow people to personalise your feed
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Explore 18+ creators across photography, travel, design, and more.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explore', 'people')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gradient text-white text-xs font-semibold hover:opacity-95 shrink-0"
            >
              <Compass className="w-3.5 h-3.5" />
              Find people
            </button>
          </div>
        </div>
      )}

      {/* Mood Filter Chip Bar */}
      <div
        role="tablist"
        aria-label="Filter feed by mood"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={moodFilter === 'all'}
          onClick={() => setMoodFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
            moodFilter === 'all'
              ? 'bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#F97316] text-white shadow-sm'
              : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          All moods
        </button>
        {MOODS.map((m) => {
          const active = moodFilter === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMoodFilter(active ? 'all' : m.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
                active
                  ? `${m.chipClass} ring-1 ring-pink-500/30`
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m.emoji} {m.label}
            </button>
          );
        })}
      </div>

      {/* Floating "New posts ↑" Pill */}
      {bufferedPosts && (
        <div className="sticky top-16 md:top-4 z-20 flex justify-center">
          <button
            type="button"
            onClick={applyBufferedPosts}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full brand-gradient brand-glow text-white text-xs font-semibold shadow-[var(--shadow-float)] hover:opacity-95 transition-all"
          >
            <span>New posts</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedError && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-rose-500/30 p-6 text-center space-y-3"
        >
          <p className="text-sm text-rose-500">{feedError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[var(--bg-subtle)]" />
                <div className="space-y-1.5">
                  <div className="h-3 w-32 bg-[var(--bg-subtle)] rounded" />
                  <div className="h-2.5 w-20 bg-[var(--bg-subtle)] rounded" />
                </div>
              </div>
              <div className="aspect-[4/5] w-full rounded-xl bg-[var(--bg-subtle)]" />
              <div className="h-3 w-3/4 bg-[var(--bg-subtle)] rounded" />
            </div>
          ))}
        </div>
      ) : combinedFeed.length === 0 ? (
        <div className="space-y-6">
          <EmptyState
            illustration="feed"
            title={
              moodFilter !== 'all'
                ? 'No posts in this mood yet'
                : 'Nothing here yet. Be the first to spark something.'
            }
            description={
              moodFilter !== 'all'
                ? 'Try switching back to All moods or share a post capturing this vibe.'
                : 'Follow creators you admire or share a photo, mood, or Daily Prompt answer.'
            }
            actionLabel="Create your first post"
            onAction={() => onOpenCreate(false)}
            secondaryLabel={moodFilter !== 'all' ? 'Show all moods' : 'Find people to follow'}
            onSecondaryAction={() =>
              moodFilter !== 'all' ? setMoodFilter('all') : onNavigate('explore')
            }
          />
          <div className="xl:hidden">
            <SuggestedPanel onNavigate={onNavigate} compact />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {combinedFeed.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onNavigate={onNavigate}
              onOpenDetail={onOpenDetail}
              onSaveToCollection={onSaveToCollection}
              demoReaction={demoReactions[post.id] ?? null}
              onSetDemoReaction={(id, r) =>
                setDemoReactions((prev) => ({ ...prev, [id]: r }))
              }
              onPostDeleted={(id) =>
                setLivePosts((prev) => prev.filter((p) => p.id !== id))
              }
              onPostUpdated={(id, cap) =>
                setLivePosts((prev) =>
                  prev.map((p) => (p.id === id ? { ...p, caption: cap } : p))
                )
              }
            />
          ))}

          {hasMore && (
            <div ref={sentinelRef} className="py-4 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="px-5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {loadingMore ? 'Loading more...' : 'Load older posts'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Back-to-Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          title="Back to top"
          className="fixed bottom-20 md:bottom-8 right-5 z-30 w-11 h-11 rounded-full brand-gradient brand-glow text-white flex items-center justify-center shadow-[var(--shadow-float)] hover:opacity-95 active:scale-95 transition-all"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
