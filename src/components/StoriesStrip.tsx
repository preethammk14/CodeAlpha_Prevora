import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Sparkles, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { SEED_STORIES } from '../services/demoData';
import { formatRelativeTime } from '../services/utils';
import { RouteName, StoryItem } from '../types/connectly';
import { Avatar } from './Avatar';

interface StoriesStripProps {
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenCreate: (withPrompt?: boolean) => void;
}

const STORY_DURATION_MS = 5000;

export function StoriesStrip({ onNavigate, onOpenCreate }: StoriesStripProps) {
  const { profile, demoEnabled } = useAuth();
  const stories: StoryItem[] = demoEnabled ? SEED_STORIES : [];

  const [seenIds, setSeenIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('prevora_seen_stories');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imgErrorMap, setImgErrorMap] = useState<Record<string, boolean>>({});

  const markSeen = useCallback((storyId: string) => {
    setSeenIds((prev) => {
      if (prev.includes(storyId)) return prev;
      const next = [...prev, storyId];
      try {
        localStorage.setItem('prevora_seen_stories', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const activeStory = activeIndex !== null ? stories[activeIndex] || null : null;

  const goNext = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null) return null;
      if (idx + 1 >= stories.length) return null;
      return idx + 1;
    });
    setProgress(0);
  }, [stories.length]);

  const goPrev = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null) return null;
      return idx > 0 ? idx - 1 : 0;
    });
    setProgress(0);
  }, []);

  useEffect(() => {
    if (!activeStory) return;
    markSeen(activeStory.id);
    setProgress(0);
  }, [activeStory, markSeen]);

  // 5-second auto-advance timer with smooth progress bar
  useEffect(() => {
    if (activeIndex === null || paused) return;
    const intervalMs = 50;
    const step = (intervalMs / STORY_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          goNext();
          return 0;
        }
        return prev + step;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [activeIndex, paused, goNext]);

  // Keyboard navigation
  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, goNext, goPrev]);

  if (!profile && stories.length === 0) return null;

  return (
    <>
      <section
        aria-label="Stories"
        className="flex items-center gap-3.5 overflow-x-auto no-scrollbar pb-1"
      >
        {profile && (
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] group focus:outline-none"
          >
            <div className="relative p-[2.5px] rounded-full border border-dashed border-[var(--border-strong)] group-hover:border-pink-500 transition-colors">
              <Avatar src={profile.avatarUrl} name={profile.name} size="md" />
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full brand-gradient text-white flex items-center justify-center ring-2 ring-[var(--bg-canvas)]">
                <Plus className="w-3 h-3" />
              </span>
            </div>
            <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate w-full text-center">
              Your spark
            </span>
          </button>
        )}

        {stories.map((story, idx) => {
          const isSeen = seenIds.includes(story.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] group focus:outline-none"
            >
              <div
                className={`p-[2.5px] rounded-full transition-transform group-hover:scale-[1.03] ${
                  isSeen
                    ? 'bg-zinc-300 dark:bg-zinc-600/60'
                    : 'bg-gradient-to-tr from-[#7C3AED] via-[#EC4899] to-[#F97316]'
                }`}
              >
                <div className="p-[2px] rounded-full bg-[var(--bg-canvas)]">
                  <Avatar src={story.authorAvatarUrl} name={story.authorName} size="md" />
                </div>
              </div>
              <span
                className={`text-[11px] truncate w-full text-center ${
                  isSeen
                    ? 'text-[var(--text-muted)]'
                    : 'font-medium text-[var(--text-primary)]'
                }`}
              >
                {story.authorName.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </section>

      {/* Full-Screen Story Viewer */}
      {activeStory && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Story by ${activeStory.authorName}`}
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-0 sm:p-6 select-none"
        >
          {/* Desktop Left Navigation */}
          <button
            type="button"
            onClick={goPrev}
            disabled={activeIndex === 0}
            aria-label="Previous story"
            className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center mr-4 disabled:opacity-25 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <div
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
            className="relative w-full h-full sm:h-[86vh] sm:max-w-[420px] sm:rounded-[24px] overflow-hidden bg-[#14142B] shadow-2xl flex flex-col"
          >
            {/* Segmented Progress Bars */}
            <div className="absolute top-3 inset-x-3 z-30 flex items-center gap-1">
              {stories.map((s, i) => {
                const widthPct =
                  i < activeIndex ? 100 : i === activeIndex ? progress : 0;
                return (
                  <div
                    key={s.id}
                    className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"
                  >
                    <div
                      className="h-full bg-white transition-[width] duration-75 ease-linear"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Header */}
            <header className="absolute top-6 inset-x-3 z-30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveIndex(null);
                  onNavigate('profile', activeStory.authorId);
                }}
                className="flex items-center gap-2.5 min-w-0 text-left group"
              >
                <Avatar
                  src={activeStory.authorAvatarUrl}
                  name={activeStory.authorName}
                  size="sm"
                  ring
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-white truncate group-hover:underline drop-shadow">
                      @{activeStory.authorUsername}
                    </p>
                    {activeStory.isDemo && (
                      <span className="px-1.5 py-0.5 rounded bg-white/15 backdrop-blur-sm text-[9px] font-semibold text-white/90">
                        Sample
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/75 drop-shadow">
                    {formatRelativeTime(activeStory.createdAt)}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close story viewer"
                className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-sm"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* Story Image or Gradient Placeholder */}
            <div className="relative flex-1 w-full h-full bg-[#14142B]">
              {!imgErrorMap[activeStory.id] ? (
                <img
                  src={activeStory.imageUrl}
                  alt={activeStory.caption}
                  width={1080}
                  height={1920}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgErrorMap((prev) => ({ ...prev, [activeStory.id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#7C3AED] via-[#EC4899] to-[#F97316] flex flex-col items-center justify-center gap-3 p-8 text-center text-white">
                  <Sparkles className="w-10 h-10 opacity-90" />
                  <p className="font-display text-lg font-bold max-w-xs">
                    {activeStory.caption}
                  </p>
                </div>
              )}

              {/* Top & Bottom Scrims */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/65 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
              />

              {/* Tap Left / Right Navigation Hit Zones */}
              <button
                type="button"
                aria-label="Previous story"
                onClick={goPrev}
                className="absolute inset-y-20 left-0 w-1/3 z-20 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Next story"
                onClick={goNext}
                className="absolute inset-y-20 right-0 w-2/3 z-20 focus:outline-none"
              />
            </div>

            {/* Bottom Caption */}
            <footer className="absolute bottom-5 inset-x-4 z-30 pointer-events-none">
              <p className="text-sm font-medium text-white leading-relaxed drop-shadow-md">
                {activeStory.caption}
              </p>
            </footer>
          </div>

          {/* Desktop Right Navigation */}
          <button
            type="button"
            onClick={goNext}
            aria-label="Next story"
            className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center ml-4 transition-colors"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </>
  );
}
