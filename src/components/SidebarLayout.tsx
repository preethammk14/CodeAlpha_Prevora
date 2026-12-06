import React from 'react';
import {
  Bell,
  Compass,
  Home,
  Plus,
  PlusSquare,
  Settings,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getTodayPrompt } from '../services/prompts';
import { RouteName, RouteState } from '../types/connectly';
import { Avatar } from './Avatar';
import { PrevoraLogo } from './PrevoraLogo';

interface SidebarLayoutProps {
  route: RouteState;
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenCreate: (withPrompt?: boolean) => void;
  theme: 'light' | 'dark';
  rightColumn?: React.ReactNode;
  children: React.ReactNode;
}

export function SidebarLayout({
  route,
  onNavigate,
  onOpenCreate,
  theme,
  rightColumn,
  children,
}: SidebarLayoutProps) {
  const { profile, unreadCount } = useAuth();
  const dailyPrompt = getTodayPrompt();

  const isProfileSelf =
    route.name === 'profile' && (!route.param || route.param === profile?.uid);

  const navItems = [
    {
      id: 'feed',
      label: 'Home',
      tooltip: 'Your home feed',
      icon: Home,
      active: route.name === 'feed',
      onClick: () => onNavigate('feed'),
    },
    {
      id: 'explore',
      label: 'Explore',
      tooltip: 'Discover posts, people & prompts',
      icon: Compass,
      active: route.name === 'explore' || route.name === 'search',
      onClick: () => onNavigate('explore'),
    },
    {
      id: 'notifications',
      label: 'Notifications',
      tooltip: 'Sparks, comments & new followers',
      icon: Bell,
      active: route.name === 'notifications',
      badge: unreadCount,
      onClick: () => onNavigate('notifications'),
    },
    {
      id: 'create',
      label: 'Create',
      tooltip: 'Share a new post or mood',
      icon: PlusSquare,
      active: false,
      onClick: () => onOpenCreate(false),
    },
    {
      id: 'profile',
      label: 'Profile',
      tooltip: 'Your profile, orbit & collections',
      icon: UserIcon,
      active: isProfileSelf || route.name === 'edit-profile',
      onClick: () => onNavigate('profile', profile?.uid),
    },
    {
      id: 'settings',
      label: 'Settings',
      tooltip: 'Theme, preferences & account',
      icon: Settings,
      active: route.name === 'settings',
      onClick: () => onNavigate('settings'),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:flex-col md:w-64 lg:w-[272px] md:fixed md:inset-y-0 md:left-0 glass-surface border-r border-[var(--border-hairline)] px-4 py-6 z-30"
      >
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          className="px-2.5 mb-7 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded-xl"
          title="Prevora Home"
        >
          <PrevoraLogo variant={theme === 'light' ? 'mono' : 'full'} size="md" shimmer />
        </button>

        <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar pr-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={item.tooltip}
                aria-current={item.active ? 'page' : undefined}
                className={`relative group w-full flex items-center justify-between px-3.5 py-2.5 rounded-[14px] text-sm transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] ${
                  item.active
                    ? 'bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]'
                    : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full brand-gradient"
                  />
                )}
                <span className="flex items-center gap-3.5">
                  {item.id === 'profile' && profile ? (
                    <Avatar src={profile.avatarUrl} name={profile.name} size="xs" ring={item.active} />
                  ) : (
                    <Icon
                      className={`w-5 h-5 transition-transform group-hover:scale-105 ${
                        item.active ? 'text-pink-500 dark:text-pink-400' : ''
                      }`}
                    />
                  )}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-num font-semibold brand-gradient text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Compact Daily Prompt Card inside Sidebar */}
          <div className="pt-4">
            <div className="rounded-2xl bg-[var(--bg-subtle)]/90 border border-[var(--border-hairline)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold brand-gradient-text">
                  <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                  Today&apos;s Prompt
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('explore', 'prompt')}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  View all
                </button>
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                {dailyPrompt.title}
              </p>
              <button
                type="button"
                onClick={() => onOpenCreate(true)}
                className="w-full py-2 px-3 rounded-xl brand-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all"
              >
                Post for #DailyPrompt
              </button>
            </div>
          </div>
        </nav>

        {/* Bottom Current Profile Pill */}
        {profile && (
          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => onNavigate('profile', profile.uid)}
              className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors text-left"
            >
              <Avatar src={profile.avatarUrl} name={profile.name} size="sm" ring />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{profile.name}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {profile.vibeEmoji ? `${profile.vibeEmoji} ` : ''}@{profile.username}
                </p>
              </div>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Compact Sticky Top Bar (<768px): icon logo only */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 glass-surface border-b border-[var(--border-hairline)] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          aria-label="Prevora Home"
          className="min-w-[44px] min-h-[44px] flex items-center justify-start"
        >
          <PrevoraLogo variant="icon" size="sm" shimmer />
        </button>

        <span className="font-display text-base font-semibold tracking-tight">
          {route.name === 'explore' || route.name === 'search'
            ? 'Explore'
            : route.name === 'notifications'
            ? 'Notifications'
            : route.name === 'settings'
            ? 'Settings'
            : route.name === 'edit-profile'
            ? 'Edit Profile'
            : route.name === 'profile'
            ? 'Profile'
            : 'Home'}
        </span>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Open Settings"
          className="min-w-[44px] min-h-[44px] flex items-center justify-end text-[var(--text-secondary)]"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Main Viewport + Optional Right Column */}
      <main className="flex-1 md:pl-64 lg:pl-[272px] pb-24 md:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex justify-center gap-8 items-start">
          <div className="w-full max-w-[610px] min-w-0 animate-page-in">{children}</div>
          {rightColumn && (
            <aside className="hidden xl:block w-[300px] shrink-0 sticky top-8">
              {rightColumn}
            </aside>
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (56px, thumb-friendly 44px+ hitboxes, center gradient + Create button) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 glass-surface border-t border-[var(--border-hairline)] grid grid-cols-5 items-center px-2"
      >
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          aria-label="Home"
          aria-current={route.name === 'feed' ? 'page' : undefined}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
            route.name === 'feed' ? 'text-pink-500' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Home className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('explore')}
          aria-label="Explore"
          aria-current={route.name === 'explore' || route.name === 'search' ? 'page' : undefined}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
            route.name === 'explore' || route.name === 'search'
              ? 'text-pink-500'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <Compass className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            aria-label="Create post"
            className="w-11 h-11 rounded-2xl brand-gradient brand-glow text-white flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          aria-label="Notifications"
          aria-current={route.name === 'notifications' ? 'page' : undefined}
          className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
            route.name === 'notifications' ? 'text-pink-500' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono-num font-bold brand-gradient text-white flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile', profile?.uid)}
          aria-label="Profile"
          aria-current={isProfileSelf ? 'page' : undefined}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
            isProfileSelf ? 'text-pink-500' : 'text-[var(--text-secondary)]'
          }`}
        >
          {profile ? (
            <Avatar src={profile.avatarUrl} name={profile.name} size="xs" ring={isProfileSelf} />
          ) : (
            <UserIcon className="w-5 h-5" />
          )}
        </button>
      </nav>
    </div>
  );
}
