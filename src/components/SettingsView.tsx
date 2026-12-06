import React from 'react';
import { LogOut, Monitor, Moon, Sparkles, Sun, UserPen } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ThemePreference } from '../hooks/useTheme';
import { logoutUser } from '../services/auth';
import { RouteName } from '../types/connectly';
import { Avatar } from './Avatar';

interface SettingsViewProps {
  preference: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  onNavigate: (name: RouteName, param?: string) => void;
}

export function SettingsView({
  preference,
  onChangeTheme,
  onNavigate,
}: SettingsViewProps) {
  const { profile, demoEnabled, setDemoEnabledState } = useAuth();
  const { showToast } = useToast();

  const handleSignOut = async () => {
    try {
      await logoutUser();
      showToast('Signed out of Prevora.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sign out.', 'error');
    }
  };

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'auto', label: 'Auto', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Customize how Prevora looks and feels for you
        </p>
      </div>

      {/* Profile Shortcut */}
      {profile && (
        <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar src={profile.avatarUrl} name={profile.name} size="md" ring />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{profile.name}</p>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {profile.vibeEmoji ? `${profile.vibeEmoji} ` : ''}@{profile.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('edit-profile')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <UserPen className="w-4 h-4" />
            Edit profile
          </button>
        </section>
      )}

      {/* Appearance */}
      <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold">Appearance</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Choose Dark, Light, or match your device automatically.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTheme(opt.id)}
                className={`py-3 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-2 transition-all ${
                  active
                    ? 'brand-gradient brand-glow text-white border-transparent'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Feed Preferences */}
      <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pink-500" />
              Show sample content
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-md">
              Include curated creators and inspiration posts in your Home and Explore feeds alongside people you follow.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={demoEnabled}
            aria-label="Show sample content"
            onClick={() => {
              const next = !demoEnabled;
              setDemoEnabledState(next);
              showToast(
                next ? 'Sample content is now shown.' : 'Sample content hidden.',
                'info'
              );
            }}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              demoEnabled
                ? 'brand-gradient'
                : 'bg-[var(--bg-subtle)] border border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                demoEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Account Actions */}
      <section className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold">Account session</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Sign out of Prevora on this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </section>
    </div>
  );
}
