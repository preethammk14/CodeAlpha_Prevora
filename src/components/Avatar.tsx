import React, { useState } from 'react';
import { getMonogramStyle } from '../services/utils';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export function Avatar({
  src,
  name,
  size = 'md',
  ring = false,
  className = '',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (name || 'P')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const monogram = getMonogramStyle(name || 'Prevora');
  const sizeClass = SIZE_CLASSES[size];

  const inner =
    src && !imgFailed ? (
      <img
        src={src}
        alt={`${name}'s avatar`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover rounded-full bg-[var(--bg-subtle)]"
      />
    ) : (
      <div
        aria-label={`${name}'s avatar`}
        className={`w-full h-full rounded-full flex items-center justify-center font-display font-semibold select-none ${monogram.bg} ${monogram.fg}`}
      >
        {initials || 'P'}
      </div>
    );

  if (ring) {
    return (
      <div
        className={`rounded-full story-ring shrink-0 ${sizeClass} ${className}`}
      >
        <div className="w-full h-full rounded-full bg-[var(--bg-surface)] p-[2px]">
          {inner}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 border border-[var(--border-hairline)] ${sizeClass} ${className}`}
    >
      {inner}
    </div>
  );
}
