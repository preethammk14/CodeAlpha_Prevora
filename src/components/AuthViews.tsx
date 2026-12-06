import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, MailCheck, RefreshCw, LogOut, Sun, Moon } from 'lucide-react';
import {
  formatAuthError,
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  resendVerificationEmail,
  sendResetPassword,
  signInWithGoogle,
} from '../services/auth';
import { createUserProfile, isUsernameAvailable } from '../services/db';
import { validateUsername } from '../services/utils';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { RouteName } from '../types/connectly';
import { PrevoraLogo } from './PrevoraLogo';

interface AuthScreenProps {
  mode: 'login' | 'register';
  onNavigate: (route: RouteName) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function AuthScreen({
  mode,
  onNavigate,
  theme,
  onToggleTheme,
}: AuthScreenProps) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('Welcome to Prevora!', 'success');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      const userErr = validateUsername(username);
      if (userErr) {
        setErrorMsg(userErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
        showToast('Welcome back to Prevora!', 'success');
      } else {
        await registerWithEmail({ name, username, email, password });
        showToast('Account created! Check your inbox to verify your email.', 'success');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!resetEmail.trim() || !resetEmail.includes('@')) {
      setErrorMsg('Enter the email associated with your account.');
      return;
    }
    setSubmitting(true);
    try {
      await sendResetPassword(resetEmail);
      showToast('Password reset link sent to your email.', 'success');
      setForgotOpen(false);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex flex-col">
          <PrevoraLogo variant={theme === 'light' ? 'mono' : 'full'} size="md" shimmer />
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Showcase */}
        <section className="hidden lg:grid lg:col-span-7 grid-cols-12 gap-4 items-stretch">
          <div className="col-span-7 flex flex-col justify-between gap-4">
            <div className="pr-4">
              <p className="text-xs font-semibold tracking-wide brand-gradient-text mb-2">
                Connect. Create. Explore.
              </p>
              <h1 className="font-display text-4xl font-bold tracking-tight leading-tight text-balance mb-3">
                Share the moments and moods worth framing.
              </h1>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed max-w-md">
                Post your creative perspective, answer daily prompts, spark conversations, and build private collections on Prevora.
              </p>
            </div>
            <div className="rounded-[var(--radius-card)] overflow-hidden border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] aspect-[4/3] relative bg-[var(--bg-subtle)]">
              <img
                src="/src/assets/images/post_architecture_studio_1796563383919.jpg"
                alt="Sunlit architectural studio desk with 35mm camera and sketchbook"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover relative z-10"
              />
              <div className="absolute inset-0 brand-gradient opacity-80" aria-hidden="true" />
            </div>
          </div>
          <div className="col-span-5 flex flex-col gap-4 pt-8">
            <div className="rounded-[var(--radius-card)] overflow-hidden border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] aspect-square relative bg-[var(--bg-subtle)]">
              <img
                src="/src/assets/images/post_coastal_golden_hour_1796563384261.jpg"
                alt="Mediterranean coastline at golden hour"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover relative z-10"
              />
              <div className="absolute inset-0 brand-gradient opacity-75" aria-hidden="true" />
            </div>
            <div className="rounded-[var(--radius-card)] overflow-hidden border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] aspect-square relative bg-[var(--bg-subtle)]">
              <img
                src="/src/assets/images/post_artisan_ceramics_1796563384416.jpg"
                alt="Handmade stoneware ceramics on natural linen"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover relative z-10"
              />
              <div className="absolute inset-0 brand-gradient opacity-70" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-5 w-full max-w-md mx-auto">
          <div className="rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-7 sm:p-8">
            <div className="mb-6">
              <p className="lg:hidden text-xs font-semibold brand-gradient-text mb-1.5">
                Connect. Create. Explore.
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight mb-1">
                {forgotOpen
                  ? 'Reset your password'
                  : mode === 'login'
                  ? 'Welcome back 👋'
                  : 'Join Prevora'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {forgotOpen
                  ? 'We will send a recovery link to your inbox.'
                  : mode === 'login'
                  ? 'Sign in to catch up with your orbit.'
                  : 'Claim your handle and start sparking ideas.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            {forgotOpen ? (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {submitting ? 'Sending link...' : 'Send reset email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(false);
                    setErrorMsg(null);
                  }}
                  className="w-full py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] border border-[var(--border-hairline)] text-sm font-semibold flex items-center justify-center gap-2.5 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--border-hairline)]" />
                  <span className="text-xs text-[var(--text-muted)]">or with email</span>
                  <div className="h-px flex-1 bg-[var(--border-hairline)]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                  {mode === 'register' && (
                    <>
                      <div>
                        <label htmlFor="auth-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          Full name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          maxLength={60}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Maya Lin"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="auth-username" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          Username
                        </label>
                        <input
                          id="auth-username"
                          type="text"
                          required
                          maxLength={30}
                          value={username}
                          onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                          placeholder="maya.studio"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Email address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="text-xs font-medium text-[var(--text-secondary)]">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotOpen(true);
                            setResetEmail(email);
                            setErrorMsg(null);
                          }}
                          className="text-xs font-medium text-pink-500 dark:text-pink-400 hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-2 py-2.5 px-4 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60"
                  >
                    <span>
                      {submitting
                        ? 'Please wait...'
                        : mode === 'login'
                        ? 'Sign in'
                        : 'Create account'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
                  {mode === 'login' ? (
                    <>
                      New to Prevora?{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('register')}
                        className="font-semibold text-[var(--text-primary)] hover:underline"
                      >
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('login')}
                        className="font-semibold text-[var(--text-primary)] hover:underline"
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export function EmailVerificationGate() {
  const { firebaseUser, refreshAuthVerification } = useAuth();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const ok = await refreshAuthVerification();
      if (ok) {
        showToast('Email verified! Setting up your profile.', 'success');
      } else {
        showToast('Email not verified yet. Please check your inbox and spam folder.', 'info');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (!firebaseUser) return;
    try {
      await resendVerificationEmail(firebaseUser);
      showToast('Verification email sent again.', 'success');
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-md w-full rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-8 text-center">
        <div className="w-12 h-12 rounded-2xl brand-gradient brand-glow text-white flex items-center justify-center mx-auto mb-4">
          <MailCheck className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-bold mb-2">Verify your email</h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">
          We sent a verification link to <strong className="text-[var(--text-primary)]">{firebaseUser?.email}</strong>. Click the link in that email, then continue below.
        </p>
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="w-full py-2.5 px-4 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            I verified my email
          </button>
          <button
            type="button"
            onClick={handleResend}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg-subtle)] text-sm font-medium hover:bg-[var(--border-hairline)] transition-colors"
          >
            Resend verification email
          </button>
          <button
            type="button"
            onClick={() => logoutUser()}
            className="inline-flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] pt-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export function UsernameOnboarding() {
  const { firebaseUser, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const defaultName = firebaseUser?.displayName || 'Prevora Creator';
  const suggestedHandle =
    (
      firebaseUser?.email?.split('@')[0] ||
      defaultName.toLowerCase().replace(/[^a-z0-9_.]/g, '')
    ).slice(0, 20) || `creator_${Math.floor(100 + Math.random() * 900)}`;

  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState(suggestedHandle);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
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
      const available = await isUsernameAvailable(username);
      if (!available) {
        setError('That username is already taken. Try adding a number or period.');
        setSaving(false);
        return;
      }
      await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        name: name.trim(),
        username: username.trim(),
        avatarUrl: firebaseUser.photoURL || '',
      });
      await refreshProfile();
      showToast('Handle claimed! Welcome to Prevora.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-md w-full rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-8">
        <PrevoraLogo variant="full" size="md" />
        <h1 className="font-display text-2xl font-bold mt-4 mb-1">Claim your handle</h1>
        <p className="text-sm text-[var(--text-secondary)] mb-6">
          Choose how people will find and mention you across Prevora.
        </p>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleComplete} className="space-y-4">
          <div>
            <label htmlFor="onboard-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Display name
            </label>
            <input
              id="onboard-name"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
            />
          </div>
          <div>
            <label htmlFor="onboard-handle" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Username
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--text-muted)]">
                @
              </span>
              <input
                id="onboard-handle"
                type="text"
                required
                maxLength={30}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {saving ? 'Creating profile...' : 'Continue to Prevora'}
          </button>
          <button
            type="button"
            onClick={() => logoutUser()}
            className="w-full py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Use a different account
          </button>
        </form>
      </div>
    </div>
  );
}
