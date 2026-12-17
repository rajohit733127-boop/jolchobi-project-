import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {doc, getDoc, serverTimestamp, setDoc, updateDoc} from 'firebase/firestore';
import {auth, db, googleProvider, handleFirestoreError, OperationType} from '../firebase';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredLanguage?: 'en' | 'bn';
  villageBlock?: string;
  provider?: 'google' | 'email';
}

export interface AuthSessionUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  emailVerified: boolean;
  villageBlock?: string;
  provider: 'google' | 'email';
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  firebaseUser: User | null;
  profile: UserProfileRecord | null;
  authReady: boolean;
  authModalOpen: boolean;
  openAuthModal: (defaultTab?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  authModalTab: 'signin' | 'signup';
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    displayName: string,
    email: string,
    password: string,
    villageBlock?: string
  ) => Promise<void>;
  resetPasswordWithEmail: (email: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isGoogleAuthRestrictionError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/unauthorized-domain' ||
    code === 'auth/operation-not-allowed' ||
    msg.includes('access_denied') ||
    msg.includes('popup')
  );
}

export function mapAuthErrorMessage(err: unknown, lang: 'en' | 'bn' = 'en'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';

  if (lang === 'bn') {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'ইমেইল বা পাসওয়ার্ড মেলেনি। নতুন হলে "Create Account" ট্যাব থেকে যেকোনো ইমেইল দিয়ে অ্যাকাউন্ট তৈরি করুন।';
      case 'auth/email-already-in-use':
        return 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি আছে। অনুগ্রহ করে সাইন ইন করুন।';
      case 'auth/weak-password':
        return 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।';
      case 'auth/invalid-email':
        return 'সঠিক ইমেইল ঠিকানা লিখুন।';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
      case 'auth/popup-blocked':
      case 'auth/unauthorized-domain':
      case 'auth/operation-not-allowed':
        return 'গুগল পপআপ বা বহিরাগত অ্যাকাউন্ট প্রিভিউতে সীমাবদ্ধ হতে পারে — নিচের ইমেইল ও পাসওয়ার্ড দিয়ে যেকোনো Gmail বা ইমেইল আইডি থেকে সাথে সাথে লগইন করুন।';
      case 'auth/network-request-failed':
        return 'ইন্টারনেট সংযোগ নেই। অফলাইনেও আপনার স্থানীয় ডায়েরি কাজ করবে।';
      default:
        return err instanceof Error ? err.message : 'সাইন-ইন সম্পন্ন করা যায়নি।';
    }
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. New here? Switch to Create Account to sign up with any email ID.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please switch to Sign In.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/popup-blocked':
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
      return 'Google Sign-In was closed or restricted for external preview accounts. You can sign in or create an account immediately below using any Gmail or email ID.';
    case 'auth/network-request-failed':
      return 'Network unavailable. You can keep using JolChhobi offline while disconnected.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localSessionUser, setLocalSessionUser] = useState<AuthSessionUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [serverSessionReady, setServerSessionReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup'>('signin');

  const syncVerifiedUserProfile = useCallback(async (fbUser: User) => {
    if (!UID_PATTERN.test(fbUser.uid) || fbUser.uid.length > 128) return;
    const email = sanitizeString(fbUser.email ?? '', 160);
    if (email.length < 3) return;

    const displayName = sanitizeString(
      fbUser.displayName || email.split('@')[0] || 'JolChhobi User',
      80
    );
    const photoURL = fbUser.photoURL ? sanitizeString(fbUser.photoURL, 500) : undefined;

    const fallbackProfile: UserProfileRecord = {
      uid: fbUser.uid,
      displayName,
      email,
      ...(photoURL ? {photoURL} : {}),
      villageBlock: 'Tapan Block',
      provider: 'google',
    };

    const userDocPath = `users/${fbUser.uid}`;
    const ref = doc(db, 'users', fbUser.uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          uid: String(data.uid ?? fbUser.uid),
          displayName: String(data.displayName ?? displayName),
          email: String(data.email ?? email),
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : photoURL,
          preferredLanguage:
            data.preferredLanguage === 'en' || data.preferredLanguage === 'bn'
              ? data.preferredLanguage
              : undefined,
          villageBlock: typeof data.villageBlock === 'string' ? data.villageBlock : 'Tapan Block',
          provider: 'google',
        });

        if (fbUser.emailVerified && data.displayName !== displayName) {
          try {
            await updateDoc(ref, {
              displayName,
              ...(photoURL ? {photoURL} : {}),
              updatedAt: serverTimestamp(),
            });
          } catch (updateErr) {
            handleFirestoreError(updateErr, OperationType.UPDATE, userDocPath);
          }
        }
        return;
      }

      setProfile(fallbackProfile);
      if (!fbUser.emailVerified) return;

      const payload: Record<string, unknown> = {
        uid: fbUser.uid,
        displayName,
        email,
        villageBlock: 'Tapan Block',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        payload.photoURL = photoURL;
      }

      try {
        await setDoc(ref, payload);
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, userDocPath);
      }
    } catch (readErr) {
      setProfile(fallbackProfile);
      try {
        handleFirestoreError(readErr, OperationType.GET, userDocPath);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  }, []);

  // 1. Hydrate Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      setFirebaseReady(true);
      if (nextUser) {
        void syncVerifiedUserProfile(nextUser);
      }
    });
    return unsubscribe;
  }, [syncVerifiedUserProfile]);

  // 2. Hydrate JolChhobi Server Email Auth session (cookie-backed)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/session', {
          credentials: 'include',
          headers: authToken ? {Authorization: `Bearer ${authToken}`} : {},
        });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            user?: {uid: string; email: string; displayName: string; villageBlock?: string};
          };
          if (data.authenticated && data.user) {
            setLocalSessionUser({
              uid: data.user.uid,
              email: data.user.email,
              displayName: data.user.displayName,
              villageBlock: data.user.villageBlock || 'Tapan Block',
              emailVerified: true,
              provider: 'email',
            });
          }
        }
      } catch {
        // Offline — local diary keeps working smoothly
      } finally {
        if (active) setServerSessionReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [authToken]);

  const activeUser: AuthSessionUser | null = firebaseUser
    ? {
        uid: firebaseUser.uid,
        displayName:
          profile?.displayName ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'User',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || undefined,
        emailVerified: firebaseUser.emailVerified,
        villageBlock: profile?.villageBlock || 'Tapan Block',
        provider: 'google',
      }
    : localSessionUser;

  const activeProfile: UserProfileRecord | null = firebaseUser
    ? profile
    : localSessionUser
      ? {
          uid: localSessionUser.uid,
          displayName: localSessionUser.displayName,
          email: localSessionUser.email,
          villageBlock: localSessionUser.villageBlock,
          provider: 'email',
        }
      : null;

  const openAuthModal = useCallback((defaultTab: 'signin' | 'signup' = 'signin') => {
    setAuthModalTab(defaultTab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user) {
      void syncVerifiedUserProfile(cred.user);
    }
    setAuthModalOpen(false);
  }, [syncVerifiedUserProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = sanitizeString(email, 160).toLowerCase();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JolChhobi',
        },
        body: JSON.stringify({email: cleanEmail, password}),
      });
      const data = await res.json();

      if (res.ok && data?.user) {
        if (data.token) setAuthToken(String(data.token));
        setLocalSessionUser({
          uid: String(data.user.uid),
          email: String(data.user.email),
          displayName: String(data.user.displayName),
          villageBlock: String(data.user.villageBlock || 'Tapan Block'),
          emailVerified: true,
          provider: 'email',
        });
        setAuthModalOpen(false);
        return;
      }

      // Optional secondary check against Firebase if Email/Password is enabled there
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        if (cred.user) {
          void syncVerifiedUserProfile(cred.user);
          setAuthModalOpen(false);
          return;
        }
      } catch {
        // Surface our clean server response error
      }

      const err = new Error(data?.error || 'Incorrect email or password.') as Error & {code?: string};
      err.code = data?.code || 'auth/invalid-credential';
      throw err;
    },
    [syncVerifiedUserProfile]
  );

  const signUpWithEmail = useCallback(
    async (
      displayName: string,
      email: string,
      password: string,
      villageBlock = 'Tapan Block'
    ) => {
      const cleanName = sanitizeString(displayName, 80);
      const cleanEmail = sanitizeString(email, 160).toLowerCase();
      const cleanBlock = sanitizeString(villageBlock || 'Tapan Block', 80) || 'Tapan Block';

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JolChhobi',
        },
        body: JSON.stringify({
          displayName: cleanName,
          email: cleanEmail,
          password,
          villageBlock: cleanBlock,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.user) {
        const err = new Error(data?.error || 'Unable to create account.') as Error & {code?: string};
        err.code = data?.code || 'auth/invalid-credential';
        throw err;
      }

      if (data.token) setAuthToken(String(data.token));
      setLocalSessionUser({
        uid: String(data.user.uid),
        email: String(data.user.email),
        displayName: String(data.user.displayName),
        villageBlock: String(data.user.villageBlock || cleanBlock),
        emailVerified: true,
        provider: 'email',
      });
      setAuthModalOpen(false);
    },
    []
  );

  const resetPasswordWithEmail = useCallback(async (email: string, newPassword: string) => {
    const cleanEmail = sanitizeString(email, 160).toLowerCase();
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'JolChhobi',
      },
      body: JSON.stringify({email: cleanEmail, newPassword}),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Unable to update password.');
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return Boolean(localSessionUser);
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await syncVerifiedUserProfile(updatedUser);
      return true;
    }
    return false;
  }, [localSessionUser, syncVerifiedUserProfile]);

  const signOutUser = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {'X-Requested-With': 'JolChhobi'},
      });
    } catch {
      // Ignore network errors during logout
    }
    setAuthToken(null);
    setLocalSessionUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        firebaseUser,
        profile: activeProfile,
        authReady: firebaseReady && serverSessionReady,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        authModalTab,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPasswordWithEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
