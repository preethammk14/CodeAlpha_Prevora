import React, { useId } from 'react';

interface PrevoraLogoProps {
  variant?: 'full' | 'icon' | 'mono';
  size?: 'sm' | 'md' | 'lg';
  shimmer?: boolean;
  className?: string;
}

export function PrevoraLogo({
  variant = 'full',
  size = 'md',
  shimmer = false,
  className = '',
}: PrevoraLogoProps) {
  const gradId = useId();

  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-3xl',
  }[size];

  const isMono = variant === 'mono';

  const svgIcon = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${iconSizes} shrink-0 ${shimmer ? 'animate-logo-shimmer' : ''}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="52%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <rect
        width="64"
        height="64"
        rx="18"
        fill={isMono ? '#111122' : `url(#${gradId})`}
      />
      {/* Subtle orbital ring around the P bowl */}
      <ellipse
        cx="35"
        cy="28"
        rx="18"
        ry="12"
        transform="rotate(-18 35 28)"
        stroke="white"
        strokeOpacity="0.42"
        strokeWidth="2.2"
        strokeDasharray="4 4"
      />
      {/* Stylized bold P */}
      <path
        d="M21 47V18h13.5c7.2 0 12.5 4.4 12.5 10.7 0 6.4-5.3 10.8-12.5 10.8H27.6V47H21zm6.6-13.2h6.5c3.6 0 6.1-2 6.1-5s-2.5-5-6.1-5h-6.5v10z"
        fill="white"
      />
      {/* Orbiting Spark dot */}
      <circle cx="50" cy="18" r="4" fill="white" />
      <circle cx="50" cy="18" r="6.5" fill="white" fillOpacity="0.22" />
    </svg>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex items-center ${className}`}>{svgIcon}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {svgIcon}
      <span
        className={`font-display font-semibold tracking-tight leading-none ${textSizes} ${
          isMono ? 'text-[#111122]' : 'brand-gradient-text'
        }`}
      >
        Prevora
      </span>
    </span>
  );
}
