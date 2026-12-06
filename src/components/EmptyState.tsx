import React from 'react';

interface EmptyStateProps {
  illustration: 'feed' | 'notifications' | 'posts' | 'collections' | 'search';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  illustration,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  const renderGraphic = () => {
    switch (illustration) {
      case 'notifications':
        return (
          <svg viewBox="0 0 120 96" className="w-28 h-24 mx-auto mb-3" fill="none" aria-hidden="true">
            <circle cx="60" cy="48" r="34" className="fill-violet-500/10" />
            <circle cx="60" cy="48" r="24" className="stroke-pink-500/30" strokeWidth="1.5" strokeDasharray="4 4" />
            <path
              d="M60 28c-8.3 0-15 6.7-15 15v9l-3.5 5.5h37L75 52v-9c0-8.3-6.7-15-15-15z"
              className="fill-[var(--bg-subtle)] stroke-[var(--text-secondary)]"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M54 61a6 6 0 0 0 12 0" className="stroke-[var(--text-secondary)]" strokeWidth="2" strokeLinecap="round" />
            <circle cx="84" cy="28" r="5" className="fill-pink-500" />
            <circle cx="34" cy="64" r="3" className="fill-orange-400" />
          </svg>
        );
      case 'posts':
      case 'collections':
        return (
          <svg viewBox="0 0 120 96" className="w-28 h-24 mx-auto mb-3" fill="none" aria-hidden="true">
            <rect x="24" y="20" width="52" height="58" rx="12" transform="rotate(-6 24 20)" className="fill-violet-500/15 stroke-violet-400/40" strokeWidth="1.5" />
            <rect x="38" y="18" width="56" height="60" rx="14" className="fill-[var(--bg-subtle)] stroke-[var(--border-strong)]" strokeWidth="2" />
            <circle cx="56" cy="38" r="6" className="fill-pink-500/75" />
            <path d="M46 66l13-14 9 9 7-6 11 11H46z" className="fill-violet-500/35" />
            <circle cx="94" cy="22" r="4" className="fill-orange-400" />
          </svg>
        );
      case 'search':
        return (
          <svg viewBox="0 0 120 96" className="w-28 h-24 mx-auto mb-3" fill="none" aria-hidden="true">
            <circle cx="55" cy="44" r="24" className="fill-violet-500/10 stroke-[var(--text-secondary)]" strokeWidth="2.2" />
            <path d="M72 61l15 15" className="stroke-pink-500" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="48" cy="39" r="3.5" className="fill-orange-400" />
            <circle cx="62" cy="49" r="2.5" className="fill-violet-400" />
          </svg>
        );
      case 'feed':
      default:
        return (
          <svg viewBox="0 0 120 96" className="w-28 h-24 mx-auto mb-3" fill="none" aria-hidden="true">
            <circle cx="60" cy="48" r="36" className="stroke-violet-500/25" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="60" cy="48" r="22" className="fill-pink-500/12" />
            <path
              d="M60 29l4.2 12.6L77 46l-12.8 4.4L60 63l-4.2-12.6L43 46l12.8-4.4L60 29z"
              className="fill-pink-500/80"
            />
            <circle cx="88" cy="28" r="4" className="fill-orange-400" />
            <circle cx="30" cy="64" r="3" className="fill-violet-400" />
          </svg>
        );
    }
  };

  return (
    <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-8 sm:p-10 text-center shadow-[var(--shadow-soft)]">
      {renderGraphic()}
      <h2 className="font-display text-lg font-bold tracking-tight mb-1.5">{title}</h2>
      <p className="text-sm text-[var(--text-secondary)] max-w-sm mx-auto leading-relaxed mb-5">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="px-4 py-2.5 rounded-xl brand-gradient brand-glow text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold hover:bg-[var(--border-hairline)] transition-colors"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
