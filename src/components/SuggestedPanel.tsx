import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getSuggestedUsers, toggleFollowUser } from '../services/db';
import { DEMO_USERS } from '../services/demoData';
import { RouteName, UserProfile } from '../types/connectly';
import { Avatar } from './Avatar';

interface SuggestedPanelProps {
  onNavigate: (name: RouteName, param?: string) => void;
  compact?: boolean;
}

const CATCHUP_TAGS = ['DailyPrompt', 'photography', 'minimal', 'goldenhour', 'ceramics'];

export function SuggestedPanel({ onNavigate, compact = false }: SuggestedPanelProps) {
  const {
    profile,
    followingIds,
    demoEnabled,
    demoFollowedIds,
    toggleDemoFollow,
    refreshProfile,
  } = useAuth();
  const { showToast } = useToast();
  const [realSuggestions, setRealSuggestions] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!profile) {
      setLoading(false);
      return;
    }
    const followingSet = new Set(followingIds);
    getSuggestedUsers(profile.uid, followingSet, 5)
      .then((users) => {
        if (active) setRealSuggestions(users);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, followingIds]);

  const demoSuggestions = demoEnabled
    ? DEMO_USERS.filter((u) => !demoFollowedIds.includes(u.uid))
    : [];

  const combined = [...realSuggestions, ...demoSuggestions].slice(0, 5);

  const handleFollow = async (target: UserProfile) => {
    if (target.isDemo) {
      toggleDemoFollow(target.uid);
      showToast(`Following @${target.username}`, 'success');
      return;
    }
    if (!profile) return;
    setBusyUid(target.uid);
    try {
      await toggleFollowUser({
        currentUser: profile,
        targetUser: target,
        currentlyFollowing: false,
      });
      await refreshProfile();
      showToast(`Following @${target.username}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to follow user.', 'error');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {!compact && profile && (
        <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
          <button
            type="button"
            onClick={() => onNavigate('profile', profile.uid)}
            className="flex items-center gap-3 min-w-0 text-left group"
          >
            <Avatar src={profile.avatarUrl} name={profile.name} size="md" ring />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate group-hover:underline">
                {profile.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {profile.vibeEmoji ? `${profile.vibeEmoji} ` : ''}@{profile.username}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('edit-profile')}
            className="text-xs font-semibold text-pink-500 dark:text-pink-400 hover:underline whitespace-nowrap shrink-0"
          >
            Edit
          </button>
        </div>
      )}

      <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Suggested people
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Explore
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex items-center gap-3 animate-pulse">
                <div className="w-9 h-9 rounded-full bg-[var(--bg-subtle)]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-24 bg-[var(--bg-subtle)] rounded" />
                  <div className="h-2.5 w-16 bg-[var(--bg-subtle)] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : combined.length === 0 ? (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-pink-500 shrink-0" />
              You&apos;re all caught up. Try a hashtag below:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CATCHUP_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onNavigate('explore', `tag:${tag}`)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className="space-y-3.5">
            {combined.map((user) => (
              <li key={user.uid} className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('profile', user.uid)}
                  className="flex items-center gap-2.5 min-w-0 text-left group"
                >
                  <Avatar src={user.avatarUrl} name={user.name} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold truncate group-hover:underline">
                        {user.name}
                      </p>
                      {user.isDemo && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] shrink-0">
                          Sample
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      @{user.username}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busyUid === user.uid}
                  onClick={() => void handleFollow(user)}
                  className="px-3 py-1.5 rounded-xl brand-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {busyUid === user.uid ? '...' : 'Follow'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
