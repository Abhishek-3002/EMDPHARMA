import React, { createContext, useContext, useEffect, useState } from 'react';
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
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  toIsoString,
} from '../lib/firebase';
import { isAuthorizedAdminEmail, staffDocIdFromEmail } from '../lib/businessLogic';
import type { AdminModule, CustomerStatus, StaffAccount, StaffRole, UserProfile } from '../types/emd';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  staffAccount: StaffAccount | null;
  authReady: boolean;
  profileLoading: boolean;
  isSuperAdmin: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isApprovedCustomer: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (expectedMode: 'customer' | 'admin') => Promise<boolean>;
  signInWithEmail: (
    email: string,
    password: string,
    expectedMode: 'customer' | 'admin'
  ) => Promise<boolean>;
  registerCustomerWithEmail: (
    name: string,
    email: string,
    password: string
  ) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function buildFallbackCustomerProfile(firebaseUser: User): UserProfile {
  return {
    uid: firebaseUser.uid,
    displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Wholesale Customer').slice(0, 120),
    email: (firebaseUser.email || '').slice(0, 160),
    photoURL: (firebaseUser.photoURL || '').slice(0, 500),
    role: 'customer',
    status: 'PENDING',
    pharmacyName: '',
    ownerName: (firebaseUser.displayName || '').slice(0, 120),
    phone: '',
    city: '',
    address: '',
    drugLicenceNumber: '',
    gstNumber: '',
    businessType: '',
    drugLicenceDocUrl: '',
    gstCertificateUrl: '',
    creditLimit: 0,
    deletionRequested: false,
    adminNote: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing login. Please try again and pick EMDPHARMATEAM@GMAIL.COM for Admin access.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Please close extra popups and click Sign In once.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication (Firebase Console -> Authentication -> Settings -> Authorized domains).';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use "Continue with Google" right above — it works immediately.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. For Admin access, click "Continue with Google (EMDPHARMATEAM@GMAIL.COM)" above — no separate password is required.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in or reset your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

async function fetchActiveStaffDocForUser(firebaseUser: User): Promise<StaffAccount | null> {
  if (!firebaseUser.email || !firebaseUser.emailVerified) return null;
  if (isAuthorizedAdminEmail(firebaseUser.email)) return null;
  const key = staffDocIdFromEmail(firebaseUser.email);
  try {
    const snap = await getDoc(doc(db, 'staff_accounts', key));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data.isActive) return null;
    return {
      id: snap.id,
      email: String(data.email ?? firebaseUser.email),
      displayName: String(data.displayName ?? firebaseUser.displayName ?? 'Staff'),
      role: (data.role || 'SUPPORT_STAFF') as StaffRole,
      allowedModules: Array.isArray(data.allowedModules) ? (data.allowedModules as AdminModule[]) : [],
      isActive: Boolean(data.isActive),
      createdBy: String(data.createdBy ?? ''),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch {
    return null;
  }
}

async function ensureCustomerProfileDocument(firebaseUser: User): Promise<void> {
  if (isAuthorizedAdminEmail(firebaseUser.email)) return;
  if (!firebaseUser.emailVerified) return;

  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Wholesale Customer').slice(0, 120),
        email: (firebaseUser.email || '').slice(0, 160),
        photoURL: (firebaseUser.photoURL || '').slice(0, 500),
        role: 'customer',
        status: 'PENDING',
        pharmacyName: '',
        ownerName: (firebaseUser.displayName || '').slice(0, 120),
        phone: '',
        city: '',
        address: '',
        drugLicenceNumber: '',
        gstNumber: '',
        businessType: '',
        drugLicenceDocUrl: '',
        gstCertificateUrl: '',
        creditLimit: 0,
        deletionRequested: false,
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking: fallback profile keeps customer dashboard accessible
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [staffAccount, setStaffAccount] = useState<StaffAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setStaffAccount(null);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const isSuperAdmin = Boolean(user && emailVerified && isAuthorizedAdminEmail(user.email));

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !user) {
      setProfile(null);
      setStaffAccount(null);
      setProfileLoading(false);
      return;
    }

    if (isSuperAdmin) {
      setProfile(null);
      setStaffAccount(null);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);

    // Guarantee verification overlay NEVER exceeds 3 seconds
    const maxWaitTimer = window.setTimeout(() => {
      if (!cancelled) {
        setProfile((prev) => prev || buildFallbackCustomerProfile(user));
        setProfileLoading(false);
      }
    }, 3000);

    let unsubSnapshot: (() => void) | null = null;

    (async () => {
      try {
        const staffDoc = await fetchActiveStaffDocForUser(user);
        if (cancelled) return;
        if (staffDoc) {
          setStaffAccount(staffDoc);
          setProfile(null);
          window.clearTimeout(maxWaitTimer);
          setProfileLoading(false);
          return;
        }
        setStaffAccount(null);

        await ensureCustomerProfileDocument(user);
        if (cancelled) return;

        const userRef = doc(db, 'users', uid);
        unsubSnapshot = onSnapshot(
          userRef,
          (snap) => {
            window.clearTimeout(maxWaitTimer);
            if (snap.exists()) {
              const data = snap.data();
              setProfile({
                uid: String(data.uid ?? snap.id),
                displayName: String(data.displayName ?? ''),
                email: String(data.email ?? ''),
                photoURL: String(data.photoURL ?? ''),
                role: 'customer',
                status: (data.status || 'PENDING') as CustomerStatus,
                pharmacyName: String(data.pharmacyName ?? ''),
                ownerName: String(data.ownerName ?? ''),
                phone: String(data.phone ?? ''),
                city: String(data.city ?? ''),
                address: String(data.address ?? ''),
                drugLicenceNumber: String(data.drugLicenceNumber ?? ''),
                gstNumber: String(data.gstNumber ?? ''),
                businessType: String(data.businessType ?? ''),
                drugLicenceDocUrl: String(data.drugLicenceDocUrl ?? ''),
                gstCertificateUrl: String(data.gstCertificateUrl ?? ''),
                creditLimit: Number(data.creditLimit ?? 0),
                specialDiscountEnabled: Boolean(data.specialDiscountEnabled),
                specialDiscountPercent: Number(data.specialDiscountPercent ?? 0),
                deletionRequested: Boolean(data.deletionRequested),
                adminNote: String(data.adminNote ?? ''),
                createdAt: toIsoString(data.createdAt),
                updatedAt: toIsoString(data.updatedAt),
              });
            } else {
              setProfile(buildFallbackCustomerProfile(user));
            }
            setProfileLoading(false);
          },
          () => {
            window.clearTimeout(maxWaitTimer);
            setProfile((prev) => prev || buildFallbackCustomerProfile(user));
            setProfileLoading(false);
          }
        );
      } catch {
        if (!cancelled) {
          window.clearTimeout(maxWaitTimer);
          setProfile((prev) => prev || buildFallbackCustomerProfile(user));
          setProfileLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(maxWaitTimer);
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [authReady, uid, isSuperAdmin, emailVerified, user]);

  const signInWithGoogle = async (expectedMode: 'customer' | 'admin'): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email || '';
      const isSuper = isAuthorizedAdminEmail(email);

      if (expectedMode === 'admin') {
        if (isSuper) return true;
        const staffDoc = await fetchActiveStaffDocForUser(cred.user);
        if (staffDoc) {
          setStaffAccount(staffDoc);
          return true;
        }
        await signOut(auth);
        setAuthError(
          `Access Denied: You signed in with "${email || 'unknown account'}". Please select the authorized Super Admin Google account (EMDPHARMATEAM@GMAIL.COM) or an active staff email configured in Staff Roles.`
        );
        return false;
      }

      if (!isSuper) {
        const staffDoc = await fetchActiveStaffDocForUser(cred.user);
        if (staffDoc) {
          setStaffAccount(staffDoc);
          return true;
        }
        await ensureCustomerProfileDocument(cred.user);
      }
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    expectedMode: 'customer' | 'admin'
  ): Promise<boolean> => {
    setAuthError(null);
    const trimmedEmail = email.trim();
    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const signedEmail = cred.user.email || trimmedEmail;
      const isSuper = isAuthorizedAdminEmail(signedEmail);

      if (expectedMode === 'admin') {
        if (!cred.user.emailVerified) {
          try {
            await sendEmailVerification(cred.user);
          } catch {
            // Ignore rate limit on resend
          }
          setAuthError(
            `Email verification required for ${signedEmail}. Please verify your email from the link sent to your inbox, or click "Continue with Google" above for instant Admin login.`
          );
          return false;
        }
        if (isSuper) return true;
        const staffDoc = await fetchActiveStaffDocForUser(cred.user);
        if (staffDoc) {
          setStaffAccount(staffDoc);
          return true;
        }
        await signOut(auth);
        setAuthError(
          `Access Denied: "${signedEmail}" is not an authorized Admin or active staff account. Use EMDPHARMATEAM@GMAIL.COM or contact the Super Admin.`
        );
        return false;
      }
      if (!isSuper && cred.user.emailVerified) {
        await ensureCustomerProfileDocument(cred.user);
      }
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const registerCustomerWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    setAuthError(null);
    if (isAuthorizedAdminEmail(email)) {
      setAuthError('Please use the Admin Access login at the bottom of the website for the administrator account.');
      return false;
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const requestPasswordReset = async (
    email: string
  ): Promise<{ ok: boolean; message: string }> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { ok: false, message: 'Enter your registered email address first.' };
    }
    try {
      await sendPasswordResetEmail(auth, trimmed);
      return {
        ok: true,
        message: `If an email/password account exists for ${trimmed}, a password reset link has been sent to your inbox.`,
      };
    } catch (err) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const resendVerificationEmail = async (): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'No active session found.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: 'Verification link sent. Please check your inbox and reload after verifying.',
      };
    } catch (err) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const logout = async (): Promise<void> => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
    setStaffAccount(null);
  };

  const isStaff = Boolean(!isSuperAdmin && staffAccount?.isActive);
  const isAdmin = isSuperAdmin || isStaff;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        staffAccount,
        authReady,
        profileLoading,
        isSuperAdmin,
        isStaff,
        isAdmin,
        isApprovedCustomer: Boolean(!isAdmin && profile?.status === 'APPROVED'),
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        registerCustomerWithEmail,
        requestPasswordReset,
        resendVerificationEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
