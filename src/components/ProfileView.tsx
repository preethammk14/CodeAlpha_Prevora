import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  ExternalLink,
  FolderPlus,
  Grid,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  checkIsFollowing,
  createUserCollection,
  deleteUserCollection,
  getFollowersList,
  getFollowingList,
  getPostById,
  getUserProfile,
  listenUserPosts,
  toggleFollowUser,
  togglePostInCollection,
  updateUserProfile,
  uploadImageToStorage,
} from '../services/db';
import { DEMO_POSTS, DEMO_USERS } from '../services/demoData';
import {
  ACCENT_THEMES,
  COVER_PRESETS,
  getAccentTheme,
  getCoverStyle,
  getMoodConfig,
  VIBE_PRESETS,
} from '../services/prompts';
import { compressImageFile, sanitizeExternalUrl, validateUsername } from '../services/utils';
import {
  AccentTheme,
  FollowEdge,
  Post,
  RouteName,
  UserCollection,
  UserProfile,
} from '../types/connectly';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface ProfileViewProps {
  targetUid?: string;
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenDetail: (post: Post) => void;
  onOpenCreate: (withPrompt?: boolean) => void;
}

function ProfileTileImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div className="w-full h-full brand-gradient flex items-center justify-center p-3 text-white/90">
        <Sparkles className="w-5 h-5" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[var(--bg-subtle)] overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-violet-500/20 via-pink-500/15 to-orange-400/20 animate-pulse"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        className={`w-full h-full object-cover transition-all duration-300 ${
          loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-sm'
        } ${className}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
      />
    </div>
  );
}

export function ProfileView({
  targetUid,
  onNavigate,
  onOpenDetail,
  onOpenCreate,
}: ProfileViewProps) {
  const {
    profile: currentProfile,
    collections,
    demoFollowedIds,
    toggleDemoFollow,
    refreshProfile,
  } = useAuth();
  const { showToast } = useToast();

  const uid = targetUid || currentProfile?.uid || '';
  const isSelf = Boolean(currentProfile && uid === currentProfile.uid);

  const [viewedUser, setViewedUser] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [orbitFollowers, setOrbitFollowers] = useState<FollowEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'posts' | 'collections'>('posts');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [collectionPosts, setCollectionPosts] = useState<Post[]>([]);
  const [loadingColPosts, setLoadingColPosts] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [creatingCol, setCreatingCol] = useState(false);

  const [listModal, setListModal] = useState<'followers' | 'following' | null>(null);
  const [edgeList, setEdgeList] = useState<FollowEdge[]>([]);
  const [loadingEdges, setLoadingEdges] = useState(false);

  useEffect(() => {
    setActiveTab('posts');
    setSelectedCollectionId(null);
  }, [uid]);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }

    const demoUser = DEMO_USERS.find((u) => u.uid === uid);
    if (demoUser) {
      setViewedUser(demoUser);
      setPosts(DEMO_POSTS.filter((p) => p.authorId === uid));
      setIsFollowing(demoFollowedIds.includes(uid));
      setOrbitFollowers(
        DEMO_USERS.filter((u) => u.uid !== uid).map((u) => ({
          followerUid: u.uid,
          targetUid: uid,
          username: u.username,
          name: u.name,
          avatarUrl: u.avatarUrl,
          createdAt: new Date(),
        }))
      );
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setErrorMsg(null);

    getUserProfile(uid)
      .then((user) => {
        if (!active) return;
        if (!user) {
          setErrorMsg('This profile could not be found.');
        }
        setViewedUser(user);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load profile.');
        setLoading(false);
      });

    getFollowersList(uid)
      .then((edges) => {
        if (active) setOrbitFollowers(edges.slice(0, 8));
      })
      .catch(() => {
        if (active) setOrbitFollowers([]);
      });

    if (currentProfile && !isSelf) {
      checkIsFollowing(currentProfile.uid, uid)
        .then((res) => {
          if (active) setIsFollowing(res);
        })
        .catch(() => {});
    }

    const unsubPosts = listenUserPosts(uid, (items) => {
      if (active) setPosts(items);
    });

    return () => {
      active = false;
      unsubPosts();
    };
  }, [uid, currentProfile, isSelf, demoFollowedIds]);

  const activeCollection: UserCollection | null =
    collections.find((c) => c.id === selectedCollectionId) || null;

  useEffect(() => {
    if (!activeCollection) {
      setCollectionPosts([]);
      return;
    }
    let active = true;
    setLoadingColPosts(true);
    Promise.all(
      activeCollection.postIds.map(async (pid) => {
        const demo = DEMO_POSTS.find((p) => p.id === pid);
        if (demo) return demo;
        try {
          return await getPostById(pid);
        } catch {
          return null;
        }
      })
    )
      .then((results) => {
        if (active) {
          setCollectionPosts(results.filter((p): p is Post => Boolean(p)));
        }
      })
      .finally(() => {
        if (active) setLoadingColPosts(false);
      });

    return () => {
      active = false;
    };
  }, [activeCollection]);

  const handleToggleFollow = async () => {
    if (!viewedUser) return;
    if (viewedUser.isDemo) {
      toggleDemoFollow(viewedUser.uid);
      return;
    }
    if (!currentProfile || isSelf) return;

    setFollowBusy(true);
    try {
      const next = await toggleFollowUser({
        currentUser: currentProfile,
        targetUser: viewedUser,
        currentlyFollowing: isFollowing,
      });
      setIsFollowing(next);
      setViewedUser((prev) =>
        prev
          ? {
              ...prev,
              followersCount: Math.max(0, prev.followersCount + (next ? 1 : -1)),
            }
          : prev
      );
      const updatedFollowers = await getFollowersList(viewedUser.uid).catch(() => []);
      setOrbitFollowers(updatedFollowers.slice(0, 8));
      await refreshProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update follow status.', 'error');
    } finally {
      setFollowBusy(false);
    }
  };

  const openFollowModal = async (type: 'followers' | 'following') => {
    if (!viewedUser) return;
    setListModal(type);
    if (viewedUser.isDemo) {
      setEdgeList(
        type === 'followers'
          ? DEMO_USERS.filter((u) => u.uid !== viewedUser.uid).map((u) => ({
              followerUid: u.uid,
              targetUid: viewedUser.uid,
              username: u.username,
              name: u.name,
              avatarUrl: u.avatarUrl,
              createdAt: new Date(),
            }))
          : []
      );
      setLoadingEdges(false);
      return;
    }
    setLoadingEdges(true);
    try {
      const items =
        type === 'followers'
          ? await getFollowersList(viewedUser.uid)
          : await getFollowingList(viewedUser.uid);
      setEdgeList(items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load list.', 'error');
    } finally {
      setLoadingEdges(false);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProfile || !newColName.trim()) return;
    setCreatingCol(true);
    try {
      await createUserCollection({ uid: currentProfile.uid, name: newColName });
      setNewColName('');
      showToast('Collection created!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create collection.', 'error');
    } finally {
      setCreatingCol(false);
    }
  };

  const handleDeleteCollection = async (col: UserCollection) => {
    if (!currentProfile) return;
    try {
      await deleteUserCollection(currentProfile.uid, col.id);
      if (selectedCollectionId === col.id) setSelectedCollectionId(null);
      showToast(`Deleted "${col.name}".`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete collection.', 'error');
    }
  };

  const handleRemoveFromCollection = async (col: UserCollection, post: Post) => {
    if (!currentProfile) return;
    try {
      await togglePostInCollection({ uid: currentProfile.uid, col, post });
      showToast(`Removed from "${col.name}".`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update collection.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-4">
          <div className="flex items-center gap-5">
            <div className="w-24 h-24 rounded-full bg-[var(--bg-subtle)]" />
            <div className="flex-1 space-y-2.5">
              <div className="h-5 w-40 bg-[var(--bg-subtle)] rounded" />
              <div className="h-3.5 w-28 bg-[var(--bg-subtle)] rounded" />
              <div className="h-3 w-64 bg-[var(--bg-subtle)] rounded" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="aspect-square rounded-xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMsg || !viewedUser) {
    return (
      <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-10 text-center">
        <p className="text-sm font-semibold mb-2">{errorMsg || 'Profile not found'}</p>
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          className="px-4 py-2 rounded-xl brand-gradient text-white text-xs font-semibold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const safeWebsite = sanitizeExternalUrl(viewedUser.website);
  const accent = getAccentTheme(viewedUser.accentTheme);
  const coverStyle = getCoverStyle(viewedUser.coverUrl);
  const orbitDots = orbitFollowers.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] overflow-hidden">
        {/* Customizable Cover */}
        <div className="h-32 sm:h-40 w-full brand-gradient relative" style={coverStyle} />

        <div className="px-5 sm:px-7 pb-6 -mt-14 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {/* Avatar surrounded by animated Orbit Ring */}
            <button
              type="button"
              onClick={() => void openFollowModal('followers')}
              title="View followers in orbit"
              aria-label={`View ${viewedUser.name}'s orbit followers`}
              className="relative w-32 h-32 flex items-center justify-center group focus:outline-none"
            >
              {/* Orbit track */}
              <span
                aria-hidden="true"
                className={`absolute inset-0 rounded-full border border-dashed border-[var(--border-strong)] ${
                  orbitDots.length > 0 ? 'animate-orbit-slow' : ''
                }`}
              >
                {orbitDots.map((edge, idx) => {
                  const angle = (idx / orbitDots.length) * 2 * Math.PI;
                  const radiusPct = 50;
                  const left = 50 + radiusPct * Math.cos(angle);
                  const top = 50 + radiusPct * Math.sin(angle);
                  return (
                    <span
                      key={edge.followerUid}
                      style={{ left: `${left}%`, top: `${top}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full ring-2 ring-[var(--bg-surface)] bg-[var(--bg-subtle)] overflow-hidden shadow-md flex items-center justify-center"
                    >
                      <span className="animate-orbit-counter w-full h-full flex items-center justify-center">
                        {edge.avatarUrl ? (
                          <img
                            src={edge.avatarUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-[var(--text-primary)]">
                            {edge.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </span>
                    </span>
                  );
                })}
                {orbitDots.length === 0 && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full brand-gradient"
                  />
                )}
              </span>

              <div className="relative z-10 rounded-full ring-4 ring-[var(--bg-surface)]">
                <Avatar src={viewedUser.avatarUrl} name={viewedUser.name} size="xl" ring />
              </div>
            </button>

            <div className="flex items-center gap-2.5">
              {isSelf ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('edit-profile')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: accent.swatch }} />
                    Edit profile & vibe
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    aria-label="Settings"
                    className="p-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={followBusy}
                  onClick={() => void handleToggleFollow()}
                  className={`px-5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isFollowing
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-hairline)]'
                      : 'brand-gradient brand-glow text-white hover:opacity-95'
                  }`}
                >
                  {followBusy ? 'Updating...' : isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  {viewedUser.name}
                </h1>
                {viewedUser.isDemo && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                    Sample creator
                  </span>
                )}
              </div>
              <p className="text-sm text-[var(--text-muted)]">@{viewedUser.username}</p>
            </div>

            {/* Current Vibe */}
            {(viewedUser.vibeText || viewedUser.vibeEmoji) && (
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                style={{ borderColor: `${accent.swatch}40` }}
              >
                <span>{viewedUser.vibeEmoji || '✨'}</span>
                <span className="text-[var(--text-primary)]">
                  {viewedUser.vibeText || 'Creating on Prevora'}
                </span>
              </div>
            )}

            {viewedUser.bio && (
              <p className="text-sm text-[var(--text-primary)] leading-relaxed max-w-xl whitespace-pre-wrap">
                {viewedUser.bio}
              </p>
            )}

            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 text-xs font-medium hover:underline ${accent.textClass}`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {safeWebsite.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>

          {/* Large Readable Stats */}
          <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] grid grid-cols-3 gap-4 max-w-md">
            <div>
              <p className="font-mono-num text-xl font-bold leading-tight">
                {posts.length || viewedUser.postsCount}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">posts</p>
            </div>
            <button
              type="button"
              onClick={() => void openFollowModal('followers')}
              className="text-left hover:opacity-80 transition-opacity"
            >
              <p className="font-mono-num text-xl font-bold leading-tight">
                {viewedUser.followersCount}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">followers</p>
            </button>
            <button
              type="button"
              onClick={() => void openFollowModal('following')}
              className="text-left hover:opacity-80 transition-opacity"
            >
              <p className="font-mono-num text-xl font-bold leading-tight">
                {viewedUser.followingCount}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">following</p>
            </button>
          </div>
        </div>
      </section>

      {/* Tabs: Posts | Collections */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('posts');
              setSelectedCollectionId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'posts'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Posts
          </button>
          {isSelf && (
            <button
              type="button"
              onClick={() => setActiveTab('collections')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'collections'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Collections ({collections.length})
            </button>
          )}
        </div>

        {activeTab === 'posts' ? (
          posts.length === 0 ? (
            <EmptyState
              illustration="posts"
              title="Nothing here yet."
              description={
                isSelf
                  ? 'Share a photo, mood, or Daily Prompt answer to build your grid.'
                  : `@${viewedUser.username} has not shared any posts yet.`
              }
              actionLabel={isSelf ? 'Create your first post' : undefined}
              onAction={isSelf ? () => onOpenCreate(false) : undefined}
            />
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
              {posts.map((post) => {
                const moodCfg = getMoodConfig(post.mood);
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onOpenDetail(post)}
                    className="group relative aspect-square rounded-xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                  >
                    {post.imageUrl ? (
                      <ProfileTileImage
                        src={post.imageUrl}
                        alt={post.caption || `Post by ${post.authorUsername}`}
                        className="group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full p-3 flex items-center justify-center bg-[var(--bg-subtle)]">
                        <p className="text-xs text-[var(--text-primary)] line-clamp-4 text-center">
                          {post.caption}
                        </p>
                      </div>
                    )}

                    {moodCfg && (
                      <span
                        title={moodCfg.label}
                        className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-xs flex items-center justify-center"
                      >
                        {moodCfg.emoji}
                      </span>
                    )}

                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs font-mono-num font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-4 h-4 fill-white" />
                        {post.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-4 h-4 fill-white" />
                        {post.commentsCount}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : activeCollection ? (
          /* Inside a Single Collection */
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedCollectionId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="w-4 h-4" />
                All collections
              </button>
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                {activeCollection.postIds.length} saved
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">{activeCollection.name}</h2>
              <button
                type="button"
                onClick={() => void handleDeleteCollection(activeCollection)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-semibold hover:bg-rose-500/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete collection
              </button>
            </div>

            {loadingColPosts ? (
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="aspect-square rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
                ))}
              </div>
            ) : collectionPosts.length === 0 ? (
              <EmptyState
                illustration="collections"
                title="This collection is empty"
                description="Tap the bookmark icon on any post across Home or Explore to save it here."
                actionLabel="Explore posts"
                onAction={() => onNavigate('explore')}
              />
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {collectionPosts.map((post) => (
                  <div
                    key={post.id}
                    className="group relative aspect-square rounded-xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(post)}
                      className="w-full h-full block text-left"
                    >
                      {post.imageUrl ? (
                        <ProfileTileImage
                          src={post.imageUrl}
                          alt={post.caption || 'Saved post'}
                        />
                      ) : (
                        <div className="w-full h-full p-3 flex items-center justify-center bg-[var(--bg-subtle)]">
                          <p className="text-xs line-clamp-4 text-center">{post.caption}</p>
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveFromCollection(activeCollection, post)}
                      aria-label="Remove from collection"
                      title="Remove from collection"
                      className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/65 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity hover:bg-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Collections Grid */
          <div className="space-y-4">
            <form
              onSubmit={handleCreateCollection}
              className="flex items-center gap-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 shadow-[var(--shadow-soft)]"
            >
              <input
                type="text"
                maxLength={60}
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New private collection name (e.g. Color Inspiration)..."
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
              />
              <button
                type="submit"
                disabled={creatingCol || !newColName.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gradient text-white text-xs font-semibold disabled:opacity-50"
              >
                {creatingCol ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FolderPlus className="w-3.5 h-3.5" />
                )}
                Create
              </button>
            </form>

            {collections.length === 0 ? (
              <EmptyState
                illustration="collections"
                title="No collections yet"
                description="Save inspiring photos and captions into private boards only you can see."
                actionLabel="Explore posts to save"
                onAction={() => onNavigate('explore')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] overflow-hidden flex items-center justify-between gap-3 p-3 hover:border-[var(--border-strong)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCollectionId(col.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--bg-subtle)] shrink-0 flex items-center justify-center">
                        {col.coverImageUrl ? (
                          <ProfileTileImage src={col.coverImageUrl} alt="" />
                        ) : (
                          <Bookmark className="w-5 h-5 text-pink-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{col.name}</p>
                        <p className="text-xs text-[var(--text-muted)] font-mono-num">
                          {col.postIds.length} saved · Private
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCollection(col)}
                      aria-label={`Delete ${col.name}`}
                      className="p-2 rounded-xl text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Followers / Following Modal */}
      {listModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={listModal === 'followers' ? 'Followers' : 'Following'}
          onClick={() => setListModal(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] overflow-hidden"
          >
            <header className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h2 className="font-display text-base font-bold capitalize">{listModal}</h2>
              <button
                type="button"
                onClick={() => setListModal(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="max-h-80 overflow-y-auto">
              {loadingEdges ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[var(--text-muted)]" />
                </div>
              ) : edgeList.length === 0 ? (
                <p className="py-10 px-6 text-center text-xs text-[var(--text-muted)]">
                  {viewedUser.isDemo
                    ? 'Follow lists are live for registered Prevora creators.'
                    : `No ${listModal} to show yet.`}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)]">
                  {edgeList.map((edge) => {
                    const navUid =
                      listModal === 'followers' ? edge.followerUid : edge.targetUid;
                    return (
                      <li key={navUid}>
                        <button
                          type="button"
                          onClick={() => {
                            setListModal(null);
                            onNavigate('profile', navUid);
                          }}
                          className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <Avatar src={edge.avatarUrl} name={edge.name} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{edge.name}</p>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              @{edge.username}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface EditProfileViewProps {
  onNavigate: (name: RouteName, param?: string) => void;
}

export function EditProfileView({ onNavigate }: EditProfileViewProps) {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(profile?.name || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [vibeEmoji, setVibeEmoji] = useState(profile?.vibeEmoji || '✨');
  const [vibeText, setVibeText] = useState(profile?.vibeText || '');
  const [accentTheme, setAccentTheme] = useState<AccentTheme>(profile?.accentTheme || 'pink');

  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');

  const [coverUrl, setCoverUrl] = useState(profile?.coverUrl || 'preset:aurora');
  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);
  const [coverPreview, setCoverPreview] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const coverFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [avatarPreview, coverPreview]);

  if (!profile) return null;

  const handleAvatarPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 512, 0.85, '1:1');
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarBlob(compressed.blob);
      setAvatarPreview(compressed.previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process avatar.');
    }
  };

  const handleCoverPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 1400, 0.84, 'original');
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverBlob(compressed.blob);
      setCoverPreview(compressed.previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process cover image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Display name is required.');
      return;
    }
    const handleErr = validateUsername(username);
    if (handleErr) {
      setError(handleErr);
      return;
    }

    setSaving(true);
    try {
      let finalAvatar = avatarUrl;
      if (avatarBlob) {
        finalAvatar = await uploadImageToStorage('avatars', profile.uid, avatarBlob);
      }

      let finalCover = coverUrl;
      if (coverBlob) {
        finalCover = await uploadImageToStorage('avatars', profile.uid, coverBlob);
      }

      await updateUserProfile({
        currentProfile: profile,
        name,
        username,
        bio,
        website,
        avatarUrl: finalAvatar,
        coverUrl: finalCover,
        vibeEmoji,
        vibeText,
        accentTheme,
      });

      await refreshProfile();
      showToast('Profile & vibe updated!', 'success');
      onNavigate('profile', profile.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const previewCoverStyle = coverPreview
    ? {
        backgroundImage: `url(${coverPreview})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : getCoverStyle(coverUrl);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Edit profile</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Customize your Prevora look, cover, and current vibe
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('profile', profile.uid)}
          className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold"
        >
          Back
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-6 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs"
          >
            {error}
          </div>
        )}

        {/* Cover Customizer */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Profile cover
            </span>
            <button
              type="button"
              onClick={() => coverFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-500 hover:underline"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Upload photo
            </button>
            <input
              ref={coverFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleCoverPick(e.target.files?.[0])}
              className="hidden"
            />
          </div>
          <div
            className="h-24 w-full rounded-2xl brand-gradient border border-[var(--border-hairline)]"
            style={previewCoverStyle}
          />
          <div className="flex flex-wrap gap-2">
            {COVER_PRESETS.map((preset) => {
              const active = !coverPreview && coverUrl === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    if (coverPreview) URL.revokeObjectURL(coverPreview);
                    setCoverPreview('');
                    setCoverBlob(null);
                    setCoverUrl(preset.id);
                  }}
                  title={preset.label}
                  className={`h-7 px-3 rounded-lg text-[11px] font-semibold text-white transition-transform ${
                    active ? 'ring-2 ring-white scale-105' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundImage: preset.css }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Avatar Picker */}
        <div className="flex items-center gap-4">
          <Avatar src={avatarPreview || avatarUrl} name={name || profile.name} size="lg" ring />
          <div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
            >
              <Camera className="w-4 h-4" />
              Change photo
            </button>
            <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
              JPEG, PNG, or WebP · automatically cropped
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarPick(e.target.files?.[0])}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Display name
            </label>
            <input
              id="edit-name"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
          </div>

          <div>
            <label htmlFor="edit-username" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Username
            </label>
            <input
              id="edit-username"
              type="text"
              required
              maxLength={30}
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
          </div>
        </div>

        {/* Current Vibe */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Current vibe
          </span>
          <div className="flex flex-wrap gap-1.5">
            {VIBE_PRESETS.map((preset) => (
              <button
                key={preset.text}
                type="button"
                onClick={() => {
                  setVibeEmoji(preset.emoji);
                  setVibeText(preset.text);
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[11px] font-medium"
              >
                {preset.emoji} {preset.text}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={8}
              value={vibeEmoji}
              onChange={(e) => setVibeEmoji(e.target.value)}
              aria-label="Vibe emoji"
              className="w-14 text-center px-2 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
            />
            <input
              type="text"
              maxLength={60}
              value={vibeText}
              onChange={(e) => setVibeText(e.target.value)}
              placeholder="What's your vibe right now?"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
          </div>
        </div>

        {/* Accent Color Theme */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Profile accent color
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_THEMES.map((item) => {
              const active = accentTheme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAccentTheme(item.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[var(--bg-subtle)] border-[var(--border-strong)] ring-2 ring-pink-500/30'
                      : 'bg-[var(--bg-subtle)]/50 border-[var(--border-hairline)] opacity-80 hover:opacity-100'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-white"
                    style={{ backgroundColor: item.swatch }}
                  >
                    {active && <Check className="w-2.5 h-2.5" />}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="edit-bio" className="text-xs font-medium text-[var(--text-secondary)]">
              Bio
            </label>
            <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
              {bio.length}/240
            </span>
          </div>
          <textarea
            id="edit-bio"
            rows={3}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell people a bit about yourself..."
            className="w-full p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
          />
        </div>

        <div>
          <label htmlFor="edit-website" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Website
          </label>
          <input
            id="edit-website"
            type="text"
            maxLength={200}
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://yourportfolio.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => onNavigate('profile', profile.uid)}
            className="px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
