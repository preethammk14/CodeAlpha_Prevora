import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Check, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  completeUserOnboarding,
  getSuggestedUsers,
  toggleFollowUser,
  uploadImageToStorage,
} from '../services/db';
import { DEMO_USERS } from '../services/demoData';
import { INTEREST_OPTIONS, VIBE_PRESETS } from '../services/prompts';
import { compressImageFile } from '../services/utils';
import { UserProfile } from '../types/connectly';
import { Avatar } from './Avatar';
import { PrevoraLogo } from './PrevoraLogo';

export function OnboardingFlow() {
  const { profile, demoEnabled, demoFollowedIds, toggleDemoFollow, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [vibeEmoji, setVibeEmoji] = useState(profile?.vibeEmoji || '✨');
  const [vibeText, setVibeText] = useState(profile?.vibeText || 'Creating something new');
  const [interests, setInterests] = useState<string[]>(profile?.interests || []);
  const [suggested, setSuggested] = useState<UserProfile[]>([]);
  const [followedSet, setFollowedSet] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!profile) return;
    getSuggestedUsers(profile.uid, new Set(), 6)
      .then((users) => {
        const list = demoEnabled ? [...users, ...DEMO_USERS] : users;
        setSuggested(list.slice(0, 6));
      })
      .catch(() => {
        if (demoEnabled) setSuggested(DEMO_USERS);
      });
  }, [profile, demoEnabled]);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  if (!profile) return null;

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await compressImageFile(file, 512, 0.85, '1:1');
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarBlob(res.blob);
      setAvatarPreview(res.previewUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process image.', 'error');
    }
  };

  const toggleInterest = (topic: string) => {
    setInterests((prev) =>
      prev.includes(topic)
        ? prev.filter((item) => item !== topic)
        : prev.length < 12
        ? [...prev, topic]
        : prev
    );
  };

  const handleFollowCreator = async (target: UserProfile) => {
    if (target.isDemo) {
      toggleDemoFollow(target.uid);
      return;
    }
    const already = followedSet.has(target.uid);
    try {
      await toggleFollowUser({
        currentUser: profile,
        targetUser: target,
        currentlyFollowing: already,
      });
      setFollowedSet((prev) => {
        const next = new Set(prev);
        if (already) next.delete(target.uid);
        else next.add(target.uid);
        return next;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not follow user.', 'error');
    }
  };

  const handleFinish = async (skip = false) => {
    setSaving(true);
    try {
      let finalAvatar = avatarUrl;
      if (!skip && avatarBlob) {
        finalAvatar = await uploadImageToStorage('avatars', profile.uid, avatarBlob);
      }
      await completeUserOnboarding({
        currentProfile: profile,
        avatarUrl: finalAvatar,
        vibeEmoji: skip ? profile.vibeEmoji : vibeEmoji,
        vibeText: skip ? profile.vibeText : vibeText,
        interests: skip ? profile.interests : interests,
      });
      await refreshProfile();
      showToast(`Welcome to Prevora, ${profile.name.split(' ')[0]}!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-[20px] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] p-6 sm:p-8 animate-page-in">
        <div className="flex items-center justify-between mb-6">
          <PrevoraLogo variant="full" size="sm" />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleFinish(true)}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            Skip for now
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 mb-6" aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                n <= step ? 'brand-gradient' : 'bg-[var(--bg-subtle)]'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Make it yours, {profile.name.split(' ')[0]} 👋
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Step 1 of 3 · Add a profile photo and set your current vibe.
              </p>
            </div>

            <div className="flex items-center gap-5">
              <Avatar src={avatarPreview || avatarUrl} name={profile.name} size="xl" ring />
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Upload photo
                </button>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Square crop applied automatically
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleAvatarFile(e.target.files?.[0])}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Current vibe
              </label>
              <div className="flex flex-wrap gap-2">
                {VIBE_PRESETS.map((preset) => {
                  const active = vibeEmoji === preset.emoji && vibeText === preset.text;
                  return (
                    <button
                      key={preset.text}
                      type="button"
                      onClick={() => {
                        setVibeEmoji(preset.emoji);
                        setVibeText(preset.text);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                        active
                          ? 'brand-gradient text-white border-transparent'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {preset.emoji} {preset.text}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  maxLength={8}
                  value={vibeEmoji}
                  onChange={(e) => setVibeEmoji(e.target.value)}
                  aria-label="Vibe emoji"
                  className="w-14 text-center px-2 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={vibeText}
                  onChange={(e) => setVibeText(e.target.value)}
                  placeholder="What are you into today?"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                What sparks your curiosity?
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Step 2 of 3 · Pick at least 3 topics to tailor your Explore feed ({interests.length} selected).
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {INTEREST_OPTIONS.map((topic) => {
                const active = interests.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleInterest(topic)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
                      active
                        ? 'brand-gradient text-white border-transparent brand-glow'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {topic}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95"
              >
                {interests.length >= 3 ? 'Continue' : 'Continue anyway'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Build your first Orbit
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Step 3 of 3 · Follow a few creators to bring your Home feed to life.
              </p>
            </div>

            <ul className="divide-y divide-[var(--border-hairline)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
              {suggested.map((user) => {
                const isFollowing = user.isDemo
                  ? demoFollowedIds.includes(user.uid)
                  : followedSet.has(user.uid);
                return (
                  <li key={user.uid} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={user.avatarUrl} name={user.name} size="sm" ring />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{user.name}</p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          @{user.username}
                          {user.vibeText ? ` · ${user.vibeEmoji || ''} ${user.vibeText}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleFollowCreator(user)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                        isFollowing
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                          : 'brand-gradient text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish(false)}
                className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Enter Prevora
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
