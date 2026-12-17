import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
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
}

interface AuthContextValue {
  user: User | null;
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
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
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
        return 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।';
      case 'auth/email-already-in-use':
        return 'এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে। অনুগ্রহ করে সাইন ইন করুন।';
      case 'auth/weak-password':
        return 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।';
      case 'auth/invalid-email':
        return 'সঠিক ইমেইল ঠিকানা লিখুন।';
      case 'auth/popup-closed-by-user':
        return 'গুগল সাইন-ইন উইন্ডো বন্ধ করা হয়েছে। আবার চেষ্টা করুন।';
      case 'auth/popup-blocked':
        return 'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।';
      case 'auth/operation-not-allowed':
        return 'Firebase Console → Authentication → Sign-in method থেকে Email/Password চালু করুন।';
      case 'auth/network-request-failed':
        return 'ইন্টারনেট সংযোগ নেই। অফলাইনেও আপনার স্থানীয় ডায়েরি কাজ করবে।';
      case 'auth/too-many-requests':
        return 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
      default:
        return err instanceof Error ? err.message : 'সাইন-ইন সম্পন্ন করা যায়নি।';
    }
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). Google Sign-In works immediately.';
    case 'auth/network-request-failed':
      return 'Network unavailable. You can keep using JolChhobi offline while disconnected.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup'>('signin');

  const syncVerifiedUserProfile = useCallback(async (firebaseUser: User) => {
    if (!UID_PATTERN.test(firebaseUser.uid) || firebaseUser.uid.length > 128) return;
    const email = sanitizeString(firebaseUser.email ?? '', 160);
    if (email.length < 3) return;

    const displayName = sanitizeString(
      firebaseUser.displayName || email.split('@')[0] || 'JolChhobi User',
      80
    );
    const photoURL = firebaseUser.photoURL
      ? sanitizeString(firebaseUser.photoURL, 500)
      : undefined;

    const fallbackProfile: UserProfileRecord = {
      uid: firebaseUser.uid,
      displayName,
      email,
      ...(photoURL ? {photoURL} : {}),
      villageBlock: 'Tapan Block',
    };

    const userDocPath = `users/${firebaseUser.uid}`;
    const ref = doc(db, 'users', firebaseUser.uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          uid: String(data.uid ?? firebaseUser.uid),
          displayName: String(data.displayName ?? displayName),
          email: String(data.email ?? email),
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : photoURL,
          preferredLanguage:
            data.preferredLanguage === 'en' || data.preferredLanguage === 'bn'
              ? data.preferredLanguage
              : undefined,
          villageBlock: typeof data.villageBlock === 'string' ? data.villageBlock : 'Tapan Block',
        });

        // Only update verified users to satisfy security rules
        if (firebaseUser.emailVerified && data.displayName !== displayName) {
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

      // Firestore rules enforce request.auth.token.email_verified == true on create
      if (!firebaseUser.emailVerified) return;

      const payload: Record<string, unknown> = {
        uid: firebaseUser.uid,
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
      // Do not crash offline-first app if network/permissions momentarily fail; log structured error
      setProfile(fallbackProfile);
      try {
        handleFirestoreError(readErr, OperationType.GET, userDocPath);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void syncVerifiedUserProfile(nextUser);
      } else {
        setProfile(null);
      }
    });
    return unsubscribe;
  }, [syncVerifiedUserProfile]);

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
      const cleanEmail = sanitizeString(email, 160);
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (cred.user) {
        void syncVerifiedUserProfile(cred.user);
      }
      setAuthModalOpen(false);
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
      const cleanEmail = sanitizeString(email, 160);
      const cleanBlock = sanitizeString(villageBlock || 'Tapan Block', 80) || 'Tapan Block';
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      if (cleanName) {
        await updateProfile(cred.user, {displayName: cleanName});
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking verification email send
      }
      setProfile({
        uid: cred.user.uid,
        displayName: cleanName || cleanEmail.split('@')[0] || 'JolChhobi User',
        email: cleanEmail,
        villageBlock: cleanBlock,
      });
      setAuthModalOpen(false);
    },
    []
  );

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, sanitizeString(email, 160));
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setUser(updatedUser);
    if (updatedUser.emailVerified) {
      await syncVerifiedUserProfile(updatedUser);
      return true;
    }
    return false;
  }, [syncVerifiedUserProfile]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        authModalTab,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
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
