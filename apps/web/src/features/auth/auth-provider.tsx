import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { AuthContext, type AuthContextValue } from './auth-context';

const googleProvider = new GoogleAuthProvider();

function getAuthOrThrow(): Auth {
  if (!readFirebaseConfig().apiKey) {
    throw new Error('auth/not-configured');
  }
  return getFirebaseServices().auth;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [userState, setUserState] = useState<{ user: User | null; rev: number }>({
    user: null,
    rev: 0,
  });
  const [loading, setLoading] = useState<boolean>(() => Boolean(readFirebaseConfig().apiKey));

  const setUser = useCallback((nextUser: User | null) => {
    setUserState((prev) => ({ user: nextUser, rev: prev.rev + 1 }));
  }, []);

  useEffect(() => {
    if (!readFirebaseConfig().apiKey) {
      return;
    }
    const { auth } = getFirebaseServices();
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
  }, [setUser]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(getAuthOrThrow(), email, password);
      setUser(cred.user);
      return cred.user;
    },
    [setUser],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getAuthOrThrow();
      const current = auth.currentUser;
      const cred =
        current && current.isAnonymous
          ? await linkWithCredential(current, EmailAuthProvider.credential(email, password))
          : await createUserWithEmailAndPassword(auth, email, password);

      await sendEmailVerification(cred.user);
      setUser(cred.user);
      return cred.user;
    },
    [setUser],
  );

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(getAuthOrThrow(), googleProvider);
    setUser(cred.user);
    return cred.user;
  }, [setUser]);

  const upgradeGuestWithGoogle = useCallback(async () => {
    const current = getAuthOrThrow().currentUser;
    if (!current) {
      throw new Error('auth/no-user');
    }
    const cred = await linkWithPopup(current, googleProvider);
    setUser(cred.user);
    return cred.user;
  }, [setUser]);

  const continueAsGuest = useCallback(async () => {
    const cred = await signInAnonymously(getAuthOrThrow());
    setUser(cred.user);
    return cred.user;
  }, [setUser]);

  const sendVerificationEmail = useCallback(async () => {
    const current = getAuthOrThrow().currentUser;
    if (!current) {
      throw new Error('auth/no-user');
    }
    await sendEmailVerification(current);
  }, []);

  const refreshUser = useCallback(async () => {
    const current = getAuthOrThrow().currentUser;
    if (!current) {
      setUser(null);
      return null;
    }
    await reload(current);
    const refreshed = getAuthOrThrow().currentUser;
    setUser(refreshed);
    return refreshed;
  }, [setUser]);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(getAuthOrThrow(), email);
  }, []);

  const signOut = useCallback(async () => {
    const auth = getAuthOrThrow();
    const uid = auth.currentUser?.uid;
    if (uid) {
      // Offline this can hang, so signing out waits at most 3 seconds for it.
      await Promise.race([
        import('@/lib/push').then(({ removePushToken }) => removePushToken(uid)).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    }
    await firebaseSignOut(auth);
    setUser(null);
  }, [setUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: userState.user,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      upgradeGuestWithGoogle,
      continueAsGuest,
      sendVerificationEmail,
      refreshUser,
      resetPassword,
      signOut,
    }),
    [
      userState,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      upgradeGuestWithGoogle,
      continueAsGuest,
      sendVerificationEmail,
      refreshUser,
      resetPassword,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
