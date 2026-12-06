import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Loader2, LogOut, RefreshCw, WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { useRouter } from './hooks/useRouter';
import { useTheme } from './hooks/useTheme';
import { logoutUser } from './services/auth';
import { Post } from './types/connectly';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  AuthScreen,
  EmailVerificationGate,
  UsernameOnboarding,
} from './components/AuthViews';
import { PrevoraLogo } from './components/PrevoraLogo';
import { SidebarLayout } from './components/SidebarLayout';
import { SuggestedPanel } from './components/SuggestedPanel';
import { FeedView } from './components/FeedView';
import { CreatePostModal } from './components/CreatePostModal';
import { PostDetailModal } from './components/PostDetailModal';
import { SaveCollectionModal } from './components/SaveCollectionModal';

const OnboardingFlow = lazy(() =>
  import('./components/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow }))
);
const ExploreView = lazy(() =>
  import('./components/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const NotificationsView = lazy(() =>
  import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const EditProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.EditProfileView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function RouteLoadingFallback() {
  return (
    <div className="space-y-4 animate-pulse py-4" aria-label="Loading view">
      <div className="h-8 w-44 rounded-xl bg-[var(--bg-subtle)]" />
      <div className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-4">
        <div className="h-48 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-4 w-3/4 rounded bg-[var(--bg-subtle)]" />
        <div className="h-4 w-1/2 rounded bg-[var(--bg-subtle)]" />
      </div>
    </div>
  );
}

function PrevoraShell() {
  const {
    authReady,
    firebaseUser,
    profile,
    needsVerification,
    needsOnboarding,
    needsWelcomeSteps,
    connectionError,
    retryConnection,
  } = useAuth();
  const { showToast } = useToast();
  const { route, navigate } = useRouter();
  const { theme, preference, setThemePreference, toggleTheme } = useTheme();

  const [createOpen, setCreateOpen] = useState(false);
  const [createWithPrompt, setCreateWithPrompt] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [collectionTargetPost, setCollectionTargetPost] = useState<Post | null>(null);
  const [retryingConn, setRetryingConn] = useState(false);

  useEffect(() => {
    const onOffline = () => {
      showToast('You are offline. Changes will sync once connection returns.', 'error');
    };
    const onOnline = () => {
      showToast('Back online!', 'success');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [showToast]);

  const handleOpenCreate = (withPrompt = false) => {
    setCreateWithPrompt(Boolean(withPrompt));
    setCreateOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] text-[var(--text-primary)] px-6 text-center">
        <PrevoraLogo variant={theme === 'light' ? 'mono' : 'full'} size="lg" shimmer />
        <p className="text-xs font-medium text-[var(--text-secondary)] tracking-wide">
          Connect. Create. Explore.
        </p>
        <Loader2 className="w-5 h-5 animate-spin text-pink-500 mt-2" />
      </div>
    );
  }

  // Protected route gate: unauthenticated users see Login or Register
  if (!firebaseUser) {
    const authMode = route.name === 'register' ? 'register' : 'login';
    return (
      <AuthScreen
        mode={authMode}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (needsVerification) {
    return <EmailVerificationGate />;
  }

  if (connectionError && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="max-w-md w-full rounded-[var(--radius-card)] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl brand-gradient brand-glow text-white flex items-center justify-center mx-auto">
            <WifiOff className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold">Connection paused</h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {connectionError}
          </p>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={retryingConn}
              onClick={async () => {
                setRetryingConn(true);
                await retryConnection();
                setRetryingConn(false);
              }}
              className="w-full py-2.5 px-4 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${retryingConn ? 'animate-spin' : ''}`} />
              {retryingConn ? 'Reconnecting...' : 'Retry connection'}
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="w-full py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsOnboarding || !profile) {
    return <UsernameOnboarding />;
  }

  if (needsWelcomeSteps) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
            <Loader2 className="w-6 h-6 animate-spin text-pink-500" />
          </div>
        }
      >
        <OnboardingFlow />
      </Suspense>
    );
  }

  const renderPage = () => {
    switch (route.name) {
      case 'explore':
      case 'search':
        return (
          <ExploreView
            initialFilter={route.param}
            onNavigate={navigate}
            onOpenDetail={(post) => setSelectedPost(post)}
            onOpenCreate={handleOpenCreate}
            onSaveToCollection={(post) => setCollectionTargetPost(post)}
          />
        );
      case 'notifications':
        return (
          <NotificationsView
            onNavigate={navigate}
            onOpenPostDetail={(post) => setSelectedPost(post)}
          />
        );
      case 'profile':
        return (
          <ProfileView
            targetUid={route.param}
            onNavigate={navigate}
            onOpenDetail={(post) => setSelectedPost(post)}
            onOpenCreate={handleOpenCreate}
          />
        );
      case 'edit-profile':
        return <EditProfileView onNavigate={navigate} />;
      case 'settings':
        return (
          <SettingsView
            preference={preference}
            onChangeTheme={setThemePreference}
            onNavigate={navigate}
          />
        );
      case 'feed':
      case 'login':
      case 'register':
      default:
        return (
          <FeedView
            onNavigate={navigate}
            onOpenDetail={(post) => setSelectedPost(post)}
            onOpenCreate={handleOpenCreate}
            onSaveToCollection={(post) => setCollectionTargetPost(post)}
          />
        );
    }
  };

  return (
    <>
      <SidebarLayout
        route={route}
        onNavigate={navigate}
        onOpenCreate={handleOpenCreate}
        theme={theme}
        rightColumn={
          route.name === 'feed' || route.name === 'login' || route.name === 'register' ? (
            <SuggestedPanel onNavigate={navigate} />
          ) : undefined
        }
      >
        <Suspense fallback={<RouteLoadingFallback />}>{renderPage()}</Suspense>
      </SidebarLayout>

      <CreatePostModal
        open={createOpen}
        initialPrompt={createWithPrompt}
        onClose={() => setCreateOpen(false)}
      />

      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onNavigate={navigate}
        onSaveToCollection={(post) => setCollectionTargetPost(post)}
      />

      <SaveCollectionModal
        post={collectionTargetPost}
        onClose={() => setCollectionTargetPost(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <PrevoraShell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
