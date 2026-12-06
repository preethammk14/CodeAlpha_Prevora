import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { DEFAULT_FOLLOWED_DEMO_UIDS } from '../services/demoData';
import {
  auth,
  isOfflineFirestoreError,
  reconnectFirestore,
  testConnection,
} from '../services/firebase';
import {
  clearPendingRegistrationProfile,
  getPendingRegistrationProfile,
} from '../services/auth';
import {
  createUserProfile,
  getUserProfile,
  listenFollowingIds,
  listenNotifications,
  listenUserCollections,
} from '../services/db';
import { NotificationItem, UserCollection, UserProfile } from '../types/connectly';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  needsVerification: boolean;
  needsOnboarding: boolean;
  needsWelcomeSteps: boolean;
  connectionError: string | null;
  retryConnection: () => Promise<void>;
  followingIds: string[];
  notifications: NotificationItem[];
  collections: UserCollection[];
  unreadCount: number;
  demoEnabled: boolean;
  toggleDemo: () => void;
  setDemoEnabledState: (val: boolean) => void;
  demoFollowedIds: string[];
  toggleDemoFollow: (uid: string) => void;
  refreshProfile: () => Promise<void>;
  refreshAuthVerification: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [collections, setCollections] = useState<UserCollection[]>([]);

  const [demoEnabled, setDemoEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('prevora_sample_content');
      if (saved !== null) return saved === 'true';
      const legacy = localStorage.getItem('connectly_demo_enabled');
      return legacy === null ? true : legacy === 'true';
    } catch {
      return true;
    }
  });

  const [demoFollowedIds, setDemoFollowedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('prevora_demo_follows_v2');
      if (raw) return JSON.parse(raw) as string[];
      return DEFAULT_FOLLOWED_DEMO_UIDS;
    } catch {
      return DEFAULT_FOLLOWED_DEMO_UIDS;
    }
  });

  const setDemoEnabledState = useCallback((val: boolean) => {
    setDemoEnabled(val);
    try {
      localStorage.setItem('prevora_sample_content', String(val));
    } catch {
      // Ignore
    }
  }, []);

  const toggleDemo = useCallback(() => {
    setDemoEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('prevora_sample_content', String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleDemoFollow = useCallback((uid: string) => {
    setDemoFollowedIds((prev) => {
      const exists = prev.includes(uid);
      const next = exists ? prev.filter((id) => id !== uid) : [...prev, uid];
      try {
        localStorage.setItem('prevora_demo_follows_v2', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const loadUserProfile = useCallback(async (user: User) => {
    setConnectionError(null);
    if (!user.emailVerified) {
      setNeedsVerification(true);
      setNeedsOnboarding(false);
      setProfile(null);
      return;
    }
    setNeedsVerification(false);

    let existing = await getUserProfile(user.uid);
    if (!existing) {
      const pending = getPendingRegistrationProfile(user.uid);
      if (pending) {
        try {
          existing = await createUserProfile({
            uid: user.uid,
            email: user.email || '',
            name: pending.name,
            username: pending.username,
            avatarUrl: user.photoURL || '',
          });
          clearPendingRegistrationProfile(user.uid);
        } catch {
          // Handle fallback onboarding
        }
      }
    }

    if (existing) {
      setProfile(existing);
      setNeedsOnboarding(false);
    } else {
      setProfile(null);
      setNeedsOnboarding(true);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setNeedsVerification(false);
        setNeedsOnboarding(false);
        setConnectionError(null);
        setFollowingIds([]);
        setNotifications([]);
        setCollections([]);
        setAuthReady(true);
        return;
      }

      try {
        await loadUserProfile(user);
        void testConnection();
      } catch (err) {
        console.error('Error loading user profile:', err);
        setConnectionError(
          isOfflineFirestoreError(err)
            ? 'Could not reach Prevora servers. Please check your internet connection and retry.'
            : err instanceof Error
            ? err.message
            : 'Unable to load your profile right now.'
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadUserProfile]);

  const retryConnection = useCallback(async () => {
    if (!auth.currentUser) return;
    setConnectionError(null);
    await reconnectFirestore();
    try {
      await loadUserProfile(auth.currentUser);
    } catch (err) {
      setConnectionError(
        isOfflineFirestoreError(err)
          ? 'Still unable to reach Prevora servers. Please check your connection and try again.'
          : err instanceof Error
          ? err.message
          : 'Unable to load your profile right now.'
      );
    }
  }, [loadUserProfile]);

  useEffect(() => {
    const handleOnline = () => {
      if (connectionError && auth.currentUser) {
        void retryConnection();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [connectionError, retryConnection]);

  const activeUid = profile?.uid;
  useEffect(() => {
    if (!authReady || !activeUid) {
      setFollowingIds([]);
      setNotifications([]);
      setCollections([]);
      return;
    }
    const unsubFollows = listenFollowingIds(activeUid, setFollowingIds);
    const unsubNotifs = listenNotifications(activeUid, setNotifications);
    const unsubCols = listenUserCollections(activeUid, setCollections);
    return () => {
      unsubFollows();
      unsubNotifs();
      unsubCols();
    };
  }, [authReady, activeUid]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadUserProfile(auth.currentUser);
  }, [loadUserProfile]);

  const refreshAuthVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed.emailVerified) {
      await loadUserProfile(refreshed);
      return true;
    }
    return false;
  }, [loadUserProfile]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  // Trigger 3-step welcome onboarding only for brand-new accounts that explicitly have onboardingDone === false
  const needsWelcomeSteps = Boolean(profile && profile.onboardingDone === false);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        needsVerification,
        needsOnboarding,
        needsWelcomeSteps,
        connectionError,
        retryConnection,
        followingIds,
        notifications,
        collections,
        unreadCount,
        demoEnabled,
        toggleDemo,
        setDemoEnabledState,
        demoFollowedIds,
        toggleDemoFollow,
        refreshProfile,
        refreshAuthVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
