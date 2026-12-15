import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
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
import {
  isAuthorizedAdminEmail,
  resolveFirebaseUserIdentity,
  staffDocIdFromEmail,
  type TokenClaimsLike,
} from '../lib/businessLogic';
import type { AdminModule, CustomerStatus, StaffAccount, StaffRole, UserProfile } from '../types/emd';

const EMAIL_OTP_STORAGE_KEY = 'emd_email_otp_address';
const EMAIL_OTP_MODE_KEY = 'emd_email_otp_mode';
const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthContextValue {
  user: User | null;
  resolvedEmail: string;
  resolvedEmailVerified: boolean;
  profile: UserProfile | null;
  staffAccount: StaffAccount | null;
  authReady: boolean;
  profileLoading: boolean;
  isSuperAdmin: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isApprovedCustomer: boolean;
  authError: string | null;
  pendingEmailLinkUrl: string | null;
  pendingEmailLinkMode: 'customer' | 'admin';
  clearAuthError: () => void;
  signInWithGoogle: (expectedMode: 'customer' | 'admin') => Promise<boolean>;
  signInWithEmail: (
    email: string,
    password: string,
    expectedMode: 'customer' | 'admin'
  ) => Promise<boolean>;
  sendEmailOtpLink: (
    email: string,
    expectedMode: 'customer' | 'admin'
  ) => Promise<{ ok: boolean; message: string }>;
  completeEmailOtpLink: (
    emailToConfirm?: string
  ) => Promise<{ ok: boolean; needsEmail?: boolean; message: string; targetMode?: 'customer' | 'admin' }>;
  sendSixDigitEmailOtp: (
    email: string,
    mode: 'customer' | 'admin'
  ) => Promise<{ ok: boolean; message: string; smtpConfigured?: boolean }>;
  verifySixDigitEmailOtp: (
    email: string,
    code: string,
    mode: 'customer' | 'admin'
  ) => Promise<{ ok: boolean; message: string; verifiedEmail?: string }>;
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

function buildFallbackCustomerProfile(firebaseUser: User, email: string): UserProfile {
  const safeEmail = email || firebaseUser.email || '';
  return {
    uid: firebaseUser.uid,
    displayName: (firebaseUser.displayName || safeEmail.split('@')[0] || 'Wholesale Customer').slice(0, 120),
    email: safeEmail.slice(0, 160),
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
      return 'Email/Password or Email Link sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Enable it there, or use "Continue with Google" right above.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This Email OTP sign-in link has expired or has already been used. Please request a fresh Email OTP link.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. For Admin access, click "Continue with Google (EMDPHARMATEAM@GMAIL.COM)" or use Email OTP.';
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

async function fetchActiveStaffDocForUser(
  firebaseUser: User,
  email: string,
  emailVerified: boolean
): Promise<StaffAccount | null> {
  if (!email || !emailVerified) return null;
  if (isAuthorizedAdminEmail(email)) return null;
  const key = staffDocIdFromEmail(email);
  try {
    const snap = await getDoc(doc(db, 'staff_accounts', key));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data.isActive) return null;
    return {
      id: snap.id,
      email: String(data.email ?? email),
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

async function ensureCustomerProfileDocument(
  firebaseUser: User,
  email: string,
  emailVerified: boolean
): Promise<void> {
  const effectiveEmail = (email || firebaseUser.email || '').trim();
  if (isAuthorizedAdminEmail(effectiveEmail)) return;
  if (!emailVerified || !effectiveEmail) return;

  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || effectiveEmail.split('@')[0] || 'Wholesale Customer').slice(0, 120),
        email: effectiveEmail.slice(0, 160),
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
  } catch (err) {
    console.warn('[EMD Auth] Customer profile auto-create deferred:', err);
  }
}

function cleanEmailLinkUrlFromHistory(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('apiKey');
    url.searchParams.delete('oobCode');
    url.searchParams.delete('mode');
    url.searchParams.delete('lang');
    url.searchParams.delete('continueUrl');
    url.searchParams.delete('emailOtp');
    const cleanSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
    window.history.replaceState({}, document.title, nextUrl);
  } catch {
    // Ignore history replace errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [resolvedEmail, setResolvedEmail] = useState('');
  const [resolvedEmailVerified, setResolvedEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [staffAccount, setStaffAccount] = useState<StaffAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingEmailLinkUrl, setPendingEmailLinkUrl] = useState<string | null>(null);
  const [pendingEmailLinkMode, setPendingEmailLinkMode] = useState<'customer' | 'admin'>('customer');

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!nextUser) {
        if (!active) return;
        setUser(null);
        setResolvedEmail('');
        setResolvedEmailVerified(false);
        setProfile(null);
        setStaffAccount(null);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      const syncId = resolveFirebaseUserIdentity(nextUser);
      setUser(nextUser);
      setResolvedEmail(syncId.email);
      setResolvedEmailVerified(syncId.emailVerified);

      nextUser
        .getIdTokenResult()
        .then((tokenRes) => {
          if (!active) return;
          const fullId = resolveFirebaseUserIdentity(
            nextUser,
            tokenRes.claims as TokenClaimsLike
          );
          setResolvedEmail(fullId.email);
          setResolvedEmailVerified(fullId.emailVerified);
          setAuthReady(true);
        })
        .catch(() => {
          if (!active) return;
          setAuthReady(true);
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const uid = user?.uid ?? null;
  const isSuperAdmin = Boolean(
    user && resolvedEmailVerified && isAuthorizedAdminEmail(resolvedEmail)
  );

  useEffect(() => {
    if (!authReady || !uid || !resolvedEmailVerified || !user) {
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
        setProfile((prev) => prev || buildFallbackCustomerProfile(user, resolvedEmail));
        setProfileLoading(false);
      }
    }, 3000);

    let unsubSnapshot: (() => void) | null = null;

    (async () => {
      try {
        const staffDoc = await fetchActiveStaffDocForUser(
          user,
          resolvedEmail,
          resolvedEmailVerified
        );
        if (cancelled) return;
        if (staffDoc) {
          setStaffAccount(staffDoc);
          setProfile(null);
          window.clearTimeout(maxWaitTimer);
          setProfileLoading(false);
          return;
        }
        setStaffAccount(null);

        await ensureCustomerProfileDocument(user, resolvedEmail, resolvedEmailVerified);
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
                email: String(data.email ?? resolvedEmail),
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
              setProfile(buildFallbackCustomerProfile(user, resolvedEmail));
            }
            setProfileLoading(false);
          },
          () => {
            window.clearTimeout(maxWaitTimer);
            setProfile((prev) => prev || buildFallbackCustomerProfile(user, resolvedEmail));
            setProfileLoading(false);
          }
        );
      } catch {
        if (!cancelled) {
          window.clearTimeout(maxWaitTimer);
          setProfile((prev) => prev || buildFallbackCustomerProfile(user, resolvedEmail));
          setProfileLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(maxWaitTimer);
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [authReady, uid, isSuperAdmin, resolvedEmail, resolvedEmailVerified, user]);

  const completeEmailOtpLink = useCallback(
    async (
      emailToConfirm?: string
    ): Promise<{
      ok: boolean;
      needsEmail?: boolean;
      message: string;
      targetMode?: 'customer' | 'admin';
    }> => {
      const linkUrl = pendingEmailLinkUrl || window.location.href;
      if (!isSignInWithEmailLink(auth, linkUrl)) {
        return { ok: false, message: 'No active Email OTP sign-in link detected.' };
      }

      const params = new URLSearchParams(window.location.search);
      const savedMode = window.localStorage.getItem(EMAIL_OTP_MODE_KEY);
      const targetMode: 'customer' | 'admin' =
        params.get('page') === 'admin-login' || savedMode === 'admin'
          ? 'admin'
          : pendingEmailLinkMode;

      const savedEmail = (
        emailToConfirm ||
        window.localStorage.getItem(EMAIL_OTP_STORAGE_KEY) ||
        ''
      ).trim();

      if (!savedEmail || !BASIC_EMAIL_REGEX.test(savedEmail)) {
        setPendingEmailLinkUrl(linkUrl);
        setPendingEmailLinkMode(targetMode);
        return {
          ok: false,
          needsEmail: true,
          targetMode,
          message: 'Please enter your email address to complete your Email OTP sign-in.',
        };
      }

      setAuthError(null);
      try {
        const cred = await signInWithEmailLink(auth, savedEmail, linkUrl);
        window.localStorage.removeItem(EMAIL_OTP_STORAGE_KEY);
        window.localStorage.removeItem(EMAIL_OTP_MODE_KEY);
        setPendingEmailLinkUrl(null);
        cleanEmailLinkUrlFromHistory();

        const tokenRes = await cred.user.getIdTokenResult().catch(() => null);
        const identity = resolveFirebaseUserIdentity(
          cred.user,
          (tokenRes?.claims as TokenClaimsLike) ?? null,
          savedEmail
        );
        const finalEmail = identity.email || savedEmail;
        const finalVerified = true; // Email link sign-in inherently verifies email ownership

        setResolvedEmail(finalEmail);
        setResolvedEmailVerified(finalVerified);

        const isSuper = isAuthorizedAdminEmail(finalEmail);
        if (targetMode === 'admin') {
          if (isSuper) {
            return { ok: true, targetMode: 'admin', message: `Signed in as Super Admin (${finalEmail}).` };
          }
          const staffDoc = await fetchActiveStaffDocForUser(cred.user, finalEmail, finalVerified);
          if (staffDoc) {
            setStaffAccount(staffDoc);
            return { ok: true, targetMode: 'admin', message: `Signed in as staff (${finalEmail}).` };
          }
          await signOut(auth);
          const deniedMsg = `Access Denied: "${finalEmail}" is not an authorized Super Admin (EMDPHARMATEAM@GMAIL.COM) or active staff account.`;
          setAuthError(deniedMsg);
          return { ok: false, targetMode: 'admin', message: deniedMsg };
        }

        if (!isSuper) {
          const staffDoc = await fetchActiveStaffDocForUser(cred.user, finalEmail, finalVerified);
          if (staffDoc) {
            setStaffAccount(staffDoc);
            return { ok: true, targetMode: 'admin', message: `Signed in as staff (${finalEmail}).` };
          }
          await ensureCustomerProfileDocument(cred.user, finalEmail, finalVerified);
        }
        return {
          ok: true,
          targetMode: isSuper ? 'admin' : 'customer',
          message: `Signed in successfully with Email OTP (${finalEmail}).`,
        };
      } catch (err) {
        const formatted = formatFirebaseAuthError(err);
        setAuthError(formatted);
        return { ok: false, targetMode, message: formatted };
      }
    },
    [pendingEmailLinkUrl, pendingEmailLinkMode]
  );

  // Auto-complete Firebase Passwordless Email OTP Link on landing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isSignInWithEmailLink(auth, window.location.href)) return;

    const params = new URLSearchParams(window.location.search);
    const savedMode = window.localStorage.getItem(EMAIL_OTP_MODE_KEY);
    const detectedMode: 'customer' | 'admin' =
      params.get('page') === 'admin-login' || savedMode === 'admin' ? 'admin' : 'customer';
    const savedEmail = window.localStorage.getItem(EMAIL_OTP_STORAGE_KEY);

    setPendingEmailLinkMode(detectedMode);
    if (savedEmail && BASIC_EMAIL_REGEX.test(savedEmail.trim())) {
      void completeEmailOtpLink(savedEmail.trim());
    } else {
      setPendingEmailLinkUrl(window.location.href);
    }
    // Run once on initial page mount for magic-link landing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithGoogle = async (expectedMode: 'customer' | 'admin'): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const tokenRes = await cred.user.getIdTokenResult().catch(() => null);
      const addInfo = getAdditionalUserInfo(cred);
      const profileEmail =
        addInfo?.profile && typeof addInfo.profile.email === 'string'
          ? addInfo.profile.email
          : null;

      const identity = resolveFirebaseUserIdentity(
        cred.user,
        (tokenRes?.claims as TokenClaimsLike) ?? null,
        profileEmail
      );
      const email = identity.email;
      const verified = identity.emailVerified;

      setResolvedEmail(email);
      setResolvedEmailVerified(verified);

      const isSuper = isAuthorizedAdminEmail(email);

      if (expectedMode === 'admin') {
        if (isSuper) return true;
        const staffDoc = await fetchActiveStaffDocForUser(cred.user, email, verified);
        if (staffDoc) {
          setStaffAccount(staffDoc);
          return true;
        }
        await signOut(auth);
        if (!email) {
          setAuthError(
            'Google Sign-In completed, but Google did not return an email address for this session. Please click "Continue with Google" again and select EMDPHARMATEAM@GMAIL.COM, or use the Email OTP tab right below.'
          );
        } else {
          setAuthError(
            `Access Denied: You signed in with "${email}". Please select the authorized Super Admin Google account (EMDPHARMATEAM@GMAIL.COM) or an active staff email configured in Staff Roles.`
          );
        }
        return false;
      }

      if (!isSuper) {
        const staffDoc = await fetchActiveStaffDocForUser(cred.user, email, verified);
        if (staffDoc) {
          setStaffAccount(staffDoc);
          return true;
        }
        await ensureCustomerProfileDocument(cred.user, email, verified);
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
      const tokenRes = await cred.user.getIdTokenResult().catch(() => null);
      const identity = resolveFirebaseUserIdentity(
        cred.user,
        (tokenRes?.claims as TokenClaimsLike) ?? null,
        trimmedEmail
      );
      const signedEmail = identity.email || trimmedEmail;
      const verified = identity.emailVerified;
      setResolvedEmail(signedEmail);
      setResolvedEmailVerified(verified);

      const isSuper = isAuthorizedAdminEmail(signedEmail);

      if (expectedMode === 'admin') {
        if (!verified) {
          try {
            await sendEmailVerification(cred.user);
          } catch {
            // Ignore rate limit on resend
          }
          setAuthError(
            `Email verification required for ${signedEmail}. Please verify your email from the link sent to your inbox, or use "Continue with Google" / "Email OTP" above.`
          );
          return false;
        }
        if (isSuper) return true;
        const staffDoc = await fetchActiveStaffDocForUser(cred.user, signedEmail, verified);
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
      if (!isSuper && verified) {
        await ensureCustomerProfileDocument(cred.user, signedEmail, verified);
      }
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const sendEmailOtpLink = async (
    email: string,
    expectedMode: 'customer' | 'admin'
  ): Promise<{ ok: boolean; message: string }> => {
    const trimmedEmail = email.trim();
    if (!BASIC_EMAIL_REGEX.test(trimmedEmail)) {
      return { ok: false, message: 'Please enter a valid email address first.' };
    }
    try {
      const targetPage = expectedMode === 'admin' ? 'admin-login' : 'customer-login';
      const actionCodeSettings = {
        url: `${window.location.origin}/?page=${targetPage}&emailOtp=1`,
        handleCodeInApp: true,
      };
      await sendSignInLinkToEmail(auth, trimmedEmail, actionCodeSettings);
      window.localStorage.setItem(EMAIL_OTP_STORAGE_KEY, trimmedEmail);
      window.localStorage.setItem(EMAIL_OTP_MODE_KEY, expectedMode);
      return {
        ok: true,
        message: `Instant Email OTP sign-in link sent to ${trimmedEmail}. Open your inbox (check Spam/Promotions too) and click the link to sign in without a password.`,
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          message:
            'Email Link (Passwordless) OTP is not yet toggled ON in Firebase Console. Go to Firebase Console -> Authentication -> Sign-in method -> Email/Password -> enable "Email link (passwordless sign-in)", or use "Continue with Google" right above.',
        };
      }
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const sendSixDigitEmailOtp = async (
    email: string,
    mode: 'customer' | 'admin'
  ): Promise<{ ok: boolean; message: string; smtpConfigured?: boolean }> => {
    const trimmedEmail = email.trim();
    if (!BASIC_EMAIL_REGEX.test(trimmedEmail)) {
      return { ok: false, message: 'Please enter a valid email address first.' };
    }
    try {
      const resp = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, mode }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        smtpConfigured?: boolean;
      } | null;
      return {
        ok: Boolean(resp.ok && data?.ok),
        smtpConfigured: data?.smtpConfigured,
        message:
          data?.message ||
          (resp.ok
            ? `6-digit verification OTP sent to ${trimmedEmail}.`
            : 'Unable to send 6-digit Email OTP right now.'),
      };
    } catch {
      return {
        ok: false,
        message: 'Could not reach the Email OTP server. Please use Instant Email OTP Link or Google Sign-In.',
      };
    }
  };

  const verifySixDigitEmailOtp = async (
    email: string,
    code: string,
    mode: 'customer' | 'admin'
  ): Promise<{ ok: boolean; message: string; verifiedEmail?: string }> => {
    const trimmedEmail = email.trim();
    const digits = code.replace(/[^0-9]/g, '');
    if (!BASIC_EMAIL_REGEX.test(trimmedEmail) || digits.length !== 6) {
      return { ok: false, message: 'Enter your email address and the 6-digit OTP code.' };
    }
    try {
      const resp = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, code: digits, mode }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        verifiedEmail?: string;
      } | null;
      return {
        ok: Boolean(resp.ok && data?.ok),
        verifiedEmail: data?.verifiedEmail,
        message:
          data?.message ||
          (resp.ok ? 'Email OTP verified.' : 'Invalid or expired 6-digit OTP code.'),
      };
    } catch {
      return {
        ok: false,
        message: 'Could not reach the OTP verification server. Please try again.',
      };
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
    setResolvedEmail('');
    setResolvedEmailVerified(false);
    setProfile(null);
    setStaffAccount(null);
  };

  const isStaff = Boolean(!isSuperAdmin && staffAccount?.isActive);
  const isAdmin = isSuperAdmin || isStaff;

  return (
    <AuthContext.Provider
      value={{
        user,
        resolvedEmail,
        resolvedEmailVerified,
        profile,
        staffAccount,
        authReady,
        profileLoading,
        isSuperAdmin,
        isStaff,
        isAdmin,
        isApprovedCustomer: Boolean(!isAdmin && profile?.status === 'APPROVED'),
        authError,
        pendingEmailLinkUrl,
        pendingEmailLinkMode,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        sendEmailOtpLink,
        completeEmailOtpLink,
        sendSixDigitEmailOtp,
        verifySixDigitEmailOtp,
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
