import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Translates Firebase Auth error codes into clean, actionable messages.
 */
export function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method). Use Google sign-in or enable Email/Password in your project console.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function registerWithEmail(params: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<User> {
  const { name, username, email, password } = params;
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, { displayName: name.trim() });

  // Stash pending registration handle so it can be claimed upon email verification
  try {
    sessionStorage.setItem(
      `prevora_pending_profile_${credential.user.uid}`,
      JSON.stringify({ name: name.trim(), username: username.trim() })
    );
  } catch {
    // Ignore storage restriction
  }

  await sendEmailVerification(credential.user);
  return credential.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function sendResetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function getPendingRegistrationProfile(
  uid: string
): { name: string; username: string } | null {
  try {
    const raw =
      sessionStorage.getItem(`prevora_pending_profile_${uid}`) ||
      sessionStorage.getItem(`connectly_pending_profile_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string; username?: string };
    if (parsed.name && parsed.username) {
      return { name: parsed.name, username: parsed.username };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingRegistrationProfile(uid: string): void {
  try {
    sessionStorage.removeItem(`prevora_pending_profile_${uid}`);
    sessionStorage.removeItem(`connectly_pending_profile_${uid}`);
  } catch {
    // Ignore
  }
}
