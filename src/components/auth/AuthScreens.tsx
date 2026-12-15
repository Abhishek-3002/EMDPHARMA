import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { EmdLogoMark } from '../BrandMark';
import { useAuth } from '../../context/AuthContext';
import {
  AUTHORIZED_ADMIN_EMAIL,
  buildWhatsAppSupportUrl,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
} from '../../lib/businessLogic';
import type { SiteContent, UserProfile } from '../../types/emd';

interface AuthScreenProps {
  mode: 'customer' | 'admin';
  onBackHome: () => void;
  siteContent?: SiteContent | null;
}

export function AuthScreen({ mode, onBackHome, siteContent }: AuthScreenProps) {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerCustomerWithEmail,
    requestPasswordReset,
    authError,
    clearAuthError,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(mode === 'admin' ? AUTHORIZED_ADMIN_EMAIL : '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const isAdminMode = mode === 'admin';

  const handleGoogle = async () => {
    setBusy(true);
    setResetFeedback(null);
    await signInWithGoogle(mode);
    setBusy(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setResetFeedback(null);
    setBusy(true);
    try {
      if (tab === 'reset') {
        const res = await requestPasswordReset(
          isAdminMode ? email.trim() || AUTHORIZED_ADMIN_EMAIL : email
        );
        setResetFeedback(res);
      } else if (tab === 'register' && !isAdminMode) {
        await registerCustomerWithEmail(name, email, password);
      } else {
        await signInWithEmail(email.trim(), password, mode);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[82vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6 shadow-xs">
        <div className="space-y-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to EMD PHARMA Website
          </button>

          <div className="flex items-center gap-3">
            <EmdLogoMark logoUrl={siteContent?.logoUrl} className="h-9 w-24 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#0F1F2E]">
                {isAdminMode ? 'EMD DESK Admin Access' : 'Wholesale Customer Login'}
              </h1>
              <p className="text-xs text-slate-500">
                {isAdminMode
                  ? 'Super Admin & authorized staff access only'
                  : 'Open your pharmacy dashboard immediately after sign-in'}
              </p>
            </div>
          </div>
        </div>

        {isAdminMode ? (
          <div className="p-3.5 rounded-lg bg-[#EEF5FC] border border-[#1769AA]/20 text-xs text-slate-700 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#1769AA] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F1F2E]">Authorized Admin & Staff Only</p>
              <p className="mt-0.5">
                Super Admin (<span className="font-mono font-semibold">{SUPPORT_EMAIL}</span>) or active staff accounts configured in EMD DESK may sign in here.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-[#EAF7EE] border border-[#159447]/20 text-xs text-slate-700">
            Sign in to access your Customer Dashboard right away — browse catalogue, upload Drug Licence/GST, and raise EMD CARE tickets. Admin approval unlocks wholesale order checkout, special rates, GST invoices, and ledger access.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {resetFeedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs border flex items-start gap-2 ${
              resetFeedback.ok
                ? 'bg-[#EAF7EE] border-[#159447]/30 text-[#0F1F2E]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {resetFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-[#159447] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{resetFeedback.message}</span>
          </div>
        )}

        {/* Primary Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <ShieldCheck className="w-4 h-4" />
          {isAdminMode
            ? 'Continue with Google (Admin / Staff)'
            : 'Sign in with Google'}
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-xs text-slate-400">or email & password</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              clearAuthError();
              setResetFeedback(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              tab === 'login' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          {!isAdminMode && (
            <button
              type="button"
              onClick={() => {
                setTab('register');
                clearAuthError();
                setResetFeedback(null);
              }}
              className={`flex-1 py-1.5 rounded-md transition-colors ${
                tab === 'register' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
              }`}
            >
              Register
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setTab('reset');
              clearAuthError();
              setResetFeedback(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              tab === 'reset' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            Forgot Password
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {tab === 'register' && !isAdminMode && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full Name / Pharmacy Contact
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                placeholder="Your full name"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
              placeholder={isAdminMode ? SUPPORT_EMAIL : 'pharmacy@example.com'}
            />
          </div>

          {tab !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                placeholder="Enter password"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {tab === 'reset' ? (
              <>
                <KeyRound className="w-4 h-4" />
                {busy ? 'Sending Reset Email...' : 'Send Password Reset Link'}
              </>
            ) : tab === 'register' ? (
              busy ? 'Creating Account...' : 'Create Customer Account'
            ) : busy ? (
              'Signing In...'
            ) : isAdminMode ? (
              'Sign In to EMD DESK'
            ) : (
              'Sign In with Email'
            )}
          </button>
        </form>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Google Sign-In works immediately. To use Email/Password or Password Reset, ensure the Email/Password provider is enabled in Firebase Console under Authentication → Sign-in method.
        </p>
      </div>
    </main>
  );
}

export function EmailVerificationGate({
  email,
  onBackHome,
}: {
  email: string;
  onBackHome: () => void;
}) {
  const { resendVerificationEmail, logout } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    setSending(true);
    const res = await resendVerificationEmail();
    setMsg(res.message);
    setSending(false);
  };

  return (
    <main className="min-h-[80vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-5">
        <div className="flex items-center gap-3 text-[#1769AA]">
          <Mail className="w-6 h-6 shrink-0" />
          <h1 className="text-xl font-bold text-[#0F1F2E]">Verify Your Email Address</h1>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          We sent a verification link to <strong>{email}</strong>. Please verify your email address to access your EMD PHARMA customer dashboard.
        </p>
        {msg && <p className="text-xs text-[#159447] bg-[#EAF7EE] p-3 rounded-lg">{msg}</p>}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
          >
            I Have Verified — Refresh
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={handleResend}
            className="px-4 py-2 text-sm font-medium text-[#1769AA] bg-[#EEF5FC] rounded-lg"
          >
            {sending ? 'Sending...' : 'Resend Link'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onBackHome();
            }}
            className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    </main>
  );
}

export function CustomerApprovalWaitingScreen({
  profile,
  onBackHome,
  siteContent,
}: {
  profile: UserProfile;
  onBackHome: () => void;
  siteContent?: SiteContent | null;
}) {
  const { logout } = useAuth();
  const isPending = profile.status === 'PENDING';
  const isRejected = profile.status === 'REJECTED';
  const whatsappNum = siteContent?.whatsappNumber || SUPPORT_WHATSAPP;

  return (
    <main className="min-h-[82vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-start gap-4">
          {isPending ? (
            <div className="p-3 rounded-xl bg-[#EAF7EE] text-[#159447] shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-red-50 text-red-700 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
          )}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">
              Account Status: {profile.status}
            </p>
            <h1 className="text-2xl font-bold text-[#0F1F2E]">
              {isPending
                ? 'Account Verification in Progress'
                : isRejected
                ? 'Account Verification Not Approved'
                : 'Account Access Restricted'}
            </h1>
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
          {isPending
            ? 'Thank you for connecting with EMD PHARMA. Your account is under verification.'
            : isRejected
            ? 'Your wholesale registration was not approved at this time. Please contact Emerald Medical Distributors with your valid Drug Licence details if you believe this is an error.'
            : 'Your customer portal access has been restricted by EMD PHARMA administration. Please contact our support desk for clarification.'}
        </p>

        {profile.adminNote && (
          <div className="text-xs text-slate-600">
            <strong>Administration Note:</strong> {profile.adminNote}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#EAF7EE] text-[#159447] flex items-center justify-center font-bold text-sm">
              {(profile.displayName || 'C').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="text-xs">
            <p className="font-semibold text-slate-900">{profile.displayName}</p>
            <p className="text-slate-500">{profile.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href={buildWhatsAppSupportUrl(
              `Hello EMD PHARMA, I need assistance with my wholesale account (${profile.email}, Status: ${profile.status}).`,
              whatsappNum
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
          >
            Contact WhatsApp ({whatsappNum})
          </a>
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            Return to Public Website
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onBackHome();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </main>
  );
}
