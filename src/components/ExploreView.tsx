import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Compass,
  Flame,
  Hash,
  Heart,
  MessageCircle,
  Search as SearchIcon,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchExplorePosts, getSuggestedUsers, searchUsers, toggleFollowUser } from '../services/db';
import { DEMO_POSTS, DEMO_USERS } from '../services/demoData';
import { getMoodConfig, getTodayPrompt, MOODS } from '../services/prompts';
import { formatRelativeTime, toMillis } from '../services/utils';
import { MoodType, Post, RouteName, UserProfile } from '../types/connectly';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface ExploreViewProps {
  initialFilter?: string;
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenDetail: (post: Post) => void;
  onOpenCreate: (withPrompt?: boolean) => void;
  onSaveToCollection: (post: Post) => void;
}

type ExploreTab = 'for-you' | 'trending' | 'people' | 'prompt';

const FALLBACK_TAGS = [
  'goldenhour',
  'workspace',
  'coastal',
  'architecture',
  'streetfood',
  'morningrun',
  'sketchbook',
  'wanderlust',
  'cozyvibes',
  'dailyprompt',
  'petlife',
  'booknook',
];

export function ExploreView({
  initialFilter,
  onNavigate,
  onOpenDetail,
  onOpenCreate,
  onSaveToCollection,
}: ExploreViewProps) {
  const {
    profile,
    followingIds,
    collections,
    demoEnabled,
    demoFollowedIds,
    toggleDemoFollow,
    refreshProfile,
  } = useAuth();
  const { showToast } = useToast();
  const dailyPrompt = getTodayPrompt();

  const [tab, setTab] = useState<ExploreTab>('for-you');
  const [moodFilter, setMoodFilter] = useState<'all' | Exclude<MoodType, ''>>('all');
  const [queryText, setQueryText] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [suggestedPeople, setSuggestedPeople] = useState<UserProfile[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(true);
  const [userResults, setUserResults] = useState<UserProfile[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [imgLoadedMap, setImgLoadedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!initialFilter) return;
    if (initialFilter === 'prompt') {
      setTab('prompt');
      setSelectedTag('');
      setQueryText('');
    } else if (initialFilter === 'people') {
      setTab('people');
      setSelectedTag('');
      setQueryText('');
    } else if (initialFilter.startsWith('tag:')) {
      setTab('trending');
      setSelectedTag(initialFilter.slice(4).toLowerCase());
      setQueryText('');
    } else if (initialFilter.startsWith('user:')) {
      setTab('people');
      setQueryText(initialFilter.slice(5));
      setSelectedTag('');
    }
  }, [initialFilter]);

  useEffect(() => {
    let active = true;
    setLoadingPosts(true);
    fetchExplorePosts(45)
      .then((posts) => {
        if (active) setLivePosts(posts);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPosts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!profile) {
      setLoadingPeople(false);
      return;
    }
    const followingSet = new Set(followingIds);
    getSuggestedUsers(profile.uid, followingSet, 18)
      .then((users) => {
        if (active) setSuggestedPeople(users);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPeople(false);
      });
    return () => {
      active = false;
    };
  }, [profile, followingIds]);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setUserResults([]);
      setSearchingUsers(false);
      return;
    }

    setSearchingUsers(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchUsers(trimmed);
        const lower = trimmed.toLowerCase();
        const demoMatches = demoEnabled
          ? DEMO_USERS.filter(
              (u) => u.usernameLower.includes(lower) || u.nameLower.includes(lower)
            )
          : [];
        const map = new Map<string, UserProfile>();
        [...found, ...demoMatches].forEach((u) => map.set(u.uid, u));
        setUserResults(Array.from(map.values()));
      } catch {
        setUserResults([]);
      } finally {
        setSearchingUsers(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [queryText, demoEnabled]);

  const allPosts = useMemo(() => {
    const combined = demoEnabled ? [...livePosts, ...DEMO_POSTS] : [...livePosts];
    const dedup = new Map<string, Post>();
    combined.forEach((p) => dedup.set(p.id, p));
    return Array.from(dedup.values());
  }, [livePosts, demoEnabled]);

  const trendingHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    allPosts.forEach((post) => {
      (post.hashtags || []).forEach((t) => {
        const norm = t.toLowerCase();
        counts.set(norm, (counts.get(norm) || 0) + 1);
      });
    });
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
    const merged = Array.from(new Set([...sorted, ...FALLBACK_TAGS]));
    return merged.slice(0, 12);
  }, [allPosts]);

  const availableCarouselPeople = useMemo(() => {
    const demoPeople = demoEnabled
      ? DEMO_USERS.filter((u) => !demoFollowedIds.includes(u.uid))
      : [];
    return [...suggestedPeople, ...demoPeople].slice(0, 12);
  }, [suggestedPeople, demoEnabled, demoFollowedIds]);

  const displayedPosts = useMemo(() => {
    let list = [...allPosts];

    if (tab === 'prompt') {
      list = list.filter(
        (p) =>
          p.promptTag === 'DailyPrompt' ||
          (p.hashtags || []).some((t) => t.toLowerCase() === 'dailyprompt')
      );
    }

    if (moodFilter !== 'all') {
      list = list.filter((p) => p.mood === moodFilter);
    }

    if (selectedTag) {
      const target = selectedTag.toLowerCase();
      list = list.filter(
        (p) =>
          (p.hashtags || []).some((t) => t.toLowerCase() === target) ||
          p.caption.toLowerCase().includes(`#${target}`)
      );
    }

    const term = queryText.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (p) =>
          p.caption.toLowerCase().includes(term) ||
          p.authorName.toLowerCase().includes(term) ||
          p.authorUsername.toLowerCase().includes(term) ||
          (p.hashtags || []).some((t) => t.toLowerCase().includes(term.replace(/^#/, '')))
      );
    }

    if (tab === 'trending') {
      return list.sort(
        (a, b) => b.likesCount + b.commentsCount * 2 - (a.likesCount + a.commentsCount * 2)
      );
    }

    if (tab === 'for-you' && profile?.interests && profile.interests.length > 0) {
      const interestWords = profile.interests.map((i) => i.toLowerCase().split(' ')[0]);
      return list.sort((a, b) => {
        const score = (post: Post) => {
          const text = `${post.caption} ${(post.hashtags || []).join(' ')}`.toLowerCase();
          return interestWords.reduce((acc, w) => acc + (text.includes(w) ? 10 : 0), 0);
        };
        const diff = score(b) - score(a);
        return diff !== 0 ? diff : toMillis(b.createdAt) - toMillis(a.createdAt);
      });
    }

    return list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }, [allPosts, tab, moodFilter, selectedTag, queryText, profile]);

  const handleToggleFollow = async (target: UserProfile) => {
    if (target.isDemo) {
      toggleDemoFollow(target.uid);
      const nowFollowing = !demoFollowedIds.includes(target.uid);
      showToast(nowFollowing ? `Following @${target.username}` : `Unfollowed @${target.username}`, 'info');
      return;
    }
    if (!profile || target.uid === profile.uid) return;
    const isFollowing = followingIds.includes(target.uid);
    setBusyUid(target.uid);
    try {
      await toggleFollowUser({
        currentUser: profile,
        targetUser: target,
        currentlyFollowing: isFollowing,
      });
      await refreshProfile();
      showToast(isFollowing ? `Unfollowed @${target.username}` : `Following @${target.username}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update follow status.', 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const tabs: Array<{ id: ExploreTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'for-you', label: 'For You', icon: Compass },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'people', label: 'People', icon: Users },
    { id: 'prompt', label: "Today's Prompt", icon: Sparkles },
  ];

  const peopleList = queryText.trim()
    ? userResults
    : demoEnabled
    ? [...suggestedPeople, ...DEMO_USERS]
    : suggestedPeople;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Explore</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Discover creators, moods, trending hashtags, and today&apos;s creative prompt
        </p>
      </div>

      {/* Instant Search Bar */}
      <div className="relative">
        <SearchIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search people, @handles, captions, or #hashtags..."
          aria-label="Search Prevora"
          className="w-full pl-11 pr-10 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
        />
        {queryText && (
          <button
            type="button"
            onClick={() => setQueryText('')}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 4 Tabs — Explicit high-contrast white text on active gradient pill */}
      <div
        role="tablist"
        aria-label="Explore sections"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#F97316] !text-white shadow-[0_6px_20px_-4px_rgba(236,72,153,0.45)]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : ''}`} />
              <span className={active ? 'text-white' : ''}>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mood Filter Chips & Trending Hashtags */}
      {tab !== 'people' && (
        <div className="space-y-2.5">
          {/* Mood filter bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => setMoodFilter('all')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                moodFilter === 'all'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              All
            </button>
            {MOODS.map((m) => {
              const active = moodFilter === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMoodFilter(active ? 'all' : m.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
                    active
                      ? `${m.chipClass} ring-1 ring-pink-500/30`
                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.emoji} {m.label}
                </button>
              );
            })}
          </div>

          {/* Hashtag chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] shrink-0 pr-1">
              <Hash className="w-3.5 h-3.5" />
              Trending
            </span>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag('')}
                className="px-2.5 py-1 rounded-lg bg-pink-500/15 text-pink-500 border border-pink-500/30 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                Clear #{selectedTag}
                <X className="w-3 h-3" />
              </button>
            )}
            {trendingHashtags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(active ? '' : tag)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Instant People Matches */}
      {queryText.trim() && tab !== 'people' && (userResults.length > 0 || searchingUsers) && (
        <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Matching people
            </h2>
            <button
              type="button"
              onClick={() => setTab('people')}
              className="text-xs font-semibold text-pink-500 hover:underline"
            >
              See all
            </button>
          </div>
          {searchingUsers ? (
            <div className="flex gap-3 overflow-x-auto no-scrollbar">
              {[1, 2, 3].map((n) => (
                <div key={n} className="w-40 h-14 rounded-xl bg-[var(--bg-subtle)] animate-pulse shrink-0" />
              ))}
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {userResults.slice(0, 6).map((user) => (
                <button
                  key={user.uid}
                  type="button"
                  onClick={() => onNavigate('profile', user.uid)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] transition-colors shrink-0 max-w-[200px]"
                >
                  <Avatar src={user.avatarUrl} name={user.name} size="sm" ring />
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-semibold truncate">{user.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">@{user.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Today's Prompt Hero Card */}
      {tab === 'prompt' && (
        <section className="rounded-[var(--radius-card)] brand-gradient p-[1px] shadow-[var(--shadow-soft)]">
          <div className="rounded-[calc(var(--radius-card)-1px)] bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold brand-gradient-text">
                <Sparkles className="w-4 h-4 text-pink-500" />
                Today&apos;s Creative Prompt · #{dailyPrompt.tag}
              </span>
              <h2 className="font-display text-xl font-bold">{dailyPrompt.title}</h2>
              <p className="text-xs text-[var(--text-secondary)] max-w-md leading-relaxed">
                {dailyPrompt.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenCreate(true)}
              className="px-4 py-2.5 rounded-xl brand-gradient brand-glow text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95 active:scale-[0.98] transition-all"
            >
              Respond to prompt
            </button>
          </div>
        </section>
      )}

      {/* People You May Like Carousel */}
      {(tab === 'for-you' || tab === 'trending') && !queryText.trim() && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="font-display text-sm font-semibold">People you may like</h2>
            <button
              type="button"
              onClick={() => setTab('people')}
              className="text-xs font-medium text-pink-500 hover:underline"
            >
              Browse all
            </button>
          </div>

          {loadingPeople ? (
            <div className="flex gap-3 overflow-x-auto no-scrollbar">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="w-44 h-40 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse shrink-0"
                />
              ))}
            </div>
          ) : availableCarouselPeople.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-pink-500 shrink-0" />
                You&apos;re all caught up. Try a hashtag below!
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FALLBACK_TAGS.slice(0, 4).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-xs font-medium hover:text-pink-500"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {availableCarouselPeople.map((user) => (
                <div
                  key={user.uid}
                  className="w-44 shrink-0 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 flex flex-col items-center text-center gap-2.5 shadow-[var(--shadow-soft)]"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate('profile', user.uid)}
                    className="flex flex-col items-center gap-2 min-w-0 w-full group"
                  >
                    <Avatar src={user.avatarUrl} name={user.name} size="md" ring />
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-semibold truncate group-hover:underline">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        @{user.username}
                      </p>
                    </div>
                  </button>
                  <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1 min-h-[16px]">
                    {user.vibeText ? `${user.vibeEmoji || ''} ${user.vibeText}` : user.bio || 'Creator on Prevora'}
                  </p>
                  <button
                    type="button"
                    disabled={busyUid === user.uid}
                    onClick={() => void handleToggleFollow(user)}
                    className="w-full py-1.5 rounded-xl brand-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {busyUid === user.uid ? '...' : 'Follow'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Content Area: People List vs Varied-Height Masonry Posts Grid */}
      {tab === 'people' ? (
        searchingUsers ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex items-center gap-3 animate-pulse"
              >
                <div className="w-11 h-11 rounded-full bg-[var(--bg-subtle)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 bg-[var(--bg-subtle)] rounded" />
                  <div className="h-3 w-48 bg-[var(--bg-subtle)] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : peopleList.length === 0 ? (
          <EmptyState
            illustration="search"
            title={queryText.trim() ? `No creators matched "${queryText}"` : "You're all caught up"}
            description={
              queryText.trim()
                ? 'Try a different name or username, or browse trending hashtags.'
                : 'Try exploring trending hashtags to discover more creators.'
            }
            actionLabel="Browse Trending"
            onAction={() => {
              setQueryText('');
              setTab('trending');
            }}
          />
        ) : (
          <ul className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden shadow-[var(--shadow-soft)]">
            {peopleList.map((user) => {
              const isSelf = profile?.uid === user.uid;
              const isFollowing = user.isDemo
                ? demoFollowedIds.includes(user.uid)
                : followingIds.includes(user.uid);
              return (
                <li key={user.uid} className="p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('profile', user.uid)}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <Avatar src={user.avatarUrl} name={user.name} size="md" ring />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold truncate group-hover:underline">
                          {user.name}
                        </p>
                        {user.isDemo && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-medium text-[var(--text-muted)]">
                            Sample
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        @{user.username}
                        {user.vibeText ? ` · ${user.vibeEmoji || ''} ${user.vibeText}` : ''}
                      </p>
                      {user.bio && (
                        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                          {user.bio}
                        </p>
                      )}
                    </div>
                  </button>
                  {!isSelf && (
                    <button
                      type="button"
                      disabled={busyUid === user.uid}
                      onClick={() => void handleToggleFollow(user)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                        isFollowing
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-hairline)]'
                          : 'brand-gradient text-white hover:opacity-95'
                      }`}
                    >
                      {busyUid === user.uid ? '...' : isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : loadingPosts ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-[4/5] rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse"
            />
          ))}
        </div>
      ) : displayedPosts.length === 0 ? (
        <EmptyState
          illustration="search"
          title="Nothing here yet. Be the first to spark something."
          description={
            selectedTag
              ? `No posts found with #${selectedTag} yet.`
              : moodFilter !== 'all'
              ? 'No posts match that mood yet—try another mood or create your own.'
              : tab === 'prompt'
              ? 'No responses for today’s prompt yet—share yours to kick it off!'
              : 'Try clearing your search filter or share a new post.'
          }
          actionLabel={tab === 'prompt' ? 'Post for #DailyPrompt' : 'Create a post'}
          onAction={() => onOpenCreate(tab === 'prompt')}
          secondaryLabel={
            selectedTag || queryText || moodFilter !== 'all' ? 'Reset filters' : undefined
          }
          onSecondaryAction={
            selectedTag || queryText || moodFilter !== 'all'
              ? () => {
                  setSelectedTag('');
                  setQueryText('');
                  setMoodFilter('all');
                }
              : undefined
          }
        />
      ) : (
        /* Varied-Height Responsive Masonry Layout */
        <div className="columns-1 sm:columns-2 gap-4 space-y-4">
          {displayedPosts.map((post) => {
            const moodCfg = getMoodConfig(post.mood);
            const isSaved = collections.some((c) => c.postIds.includes(post.id));
            const tileAspect = post.aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/5]';
            const imgFailed = Boolean(imgErrors[post.id]);
            const imgLoaded = Boolean(imgLoadedMap[post.id]);

            return (
              <article
                key={post.id}
                className={`animate-page-in break-inside-avoid rounded-[var(--radius-card)] bg-[var(--bg-surface)] border shadow-[var(--shadow-soft)] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
                  moodCfg ? moodCfg.borderClass : 'border-[var(--border-hairline)]'
                }`}
              >
                {post.imageUrl && (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(post)}
                    className={`w-full ${tileAspect} block relative overflow-hidden bg-[var(--bg-subtle)] group`}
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
                          alt={post.caption || `Post by ${post.authorName}`}
                          width={1080}
                          height={post.aspectRatio === '1:1' ? 1080 : 1350}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onLoad={() =>
                            setImgLoadedMap((prev) => ({ ...prev, [post.id]: true }))
                          }
                          onError={() => {
                            setImgErrors((prev) => ({ ...prev, [post.id]: true }));
                            setImgLoadedMap((prev) => ({ ...prev, [post.id]: true }));
                          }}
                          className={`w-full h-full object-cover block group-hover:scale-[1.02] transition-all duration-300 ${
                            imgLoaded ? 'blur-0 opacity-100' : 'blur-md opacity-0'
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
                        />
                      </>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#7C3AED]/30 via-[#EC4899]/25 to-[#F97316]/30 flex flex-col items-center justify-center gap-2 p-5 text-center">
                        <Sparkles className="w-6 h-6 text-pink-500" />
                        <p className="text-xs font-medium text-[var(--text-primary)] line-clamp-2">
                          {post.caption}
                        </p>
                      </div>
                    )}

                    {moodCfg && (
                      <span
                        className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border ${moodCfg.chipClass}`}
                      >
                        {moodCfg.emoji} {moodCfg.label}
                      </span>
                    )}
                    {post.isDemo && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/50 backdrop-blur-sm text-[10px] font-medium text-white/90">
                        Sample
                      </span>
                    )}
                  </button>
                )}

                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('profile', post.authorId)}
                      className="flex items-center gap-2 min-w-0 text-left group"
                    >
                      <Avatar src={post.authorAvatarUrl} name={post.authorName} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate group-hover:underline">
                          @{post.authorUsername}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {formatRelativeTime(post.createdAt)}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {!post.imageUrl && post.isDemo && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-medium text-[var(--text-muted)]">
                          Sample
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onSaveToCollection(post)}
                        aria-label="Save post to collection"
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${isSaved ? 'fill-pink-500 text-pink-500' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {post.caption && (
                    <button
                      type="button"
                      onClick={() => onOpenDetail(post)}
                      className="text-left block w-full"
                    >
                      <p
                        className={`text-xs text-[var(--text-primary)] leading-relaxed ${
                          post.imageUrl ? 'line-clamp-3' : 'line-clamp-6 text-sm font-medium py-1'
                        }`}
                      >
                        {post.caption}
                      </p>
                    </button>
                  )}

                  <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)] font-mono-num">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(post)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        {post.likesCount.toLocaleString()}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(post)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {post.commentsCount}
                      </button>
                    </div>
                    {post.promptTag && (
                      <span className="text-[10px] font-sans font-semibold text-pink-500">
                        #DailyPrompt
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
