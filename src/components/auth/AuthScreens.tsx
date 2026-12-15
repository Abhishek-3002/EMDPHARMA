import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Send,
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
  onSwitchMode?: (nextMode: 'customer' | 'admin') => void;
  onAuthSuccess?: (target: 'customer' | 'admin') => void;
  siteContent?: SiteContent | null;
}

export function AuthScreen({
  mode,
  onBackHome,
  onSwitchMode,
  onAuthSuccess,
  siteContent,
}: AuthScreenProps) {
  const {
    user,
    resolvedEmail,
    isAdmin,
    pendingEmailLinkUrl,
    signInWithGoogle,
    signInWithEmail,
    sendEmailOtpLink,
    completeEmailOtpLink,
    sendSixDigitEmailOtp,
    verifySixDigitEmailOtp,
    registerCustomerWithEmail,
    requestPasswordReset,
    logout,
    authError,
    clearAuthError,
  } = useAuth();

  const [tab, setTab] = useState<'otp' | 'login' | 'register' | 'reset'>('otp');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(mode === 'admin' ? AUTHORIZED_ADMIN_EMAIL : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCodeSent, setOtpCodeSent] = useState(false);
  const [otpVerifiedEmail, setOtpVerifiedEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const isAdminMode = mode === 'admin';
  const activeSignedEmail = resolvedEmail || user?.email || '';

  useEffect(() => {
    setTab('otp');
    setEmail(mode === 'admin' ? AUTHORIZED_ADMIN_EMAIL : '');
    setPassword('');
    setShowPassword(false);
    setOtpCode('');
    setOtpCodeSent(false);
    setOtpVerifiedEmail(null);
    setFeedback(null);
    clearAuthError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleGoogle = async () => {
    setBusy(true);
    setFeedback(null);
    clearAuthError();
    const ok = await signInWithGoogle(mode);
    setBusy(false);
    if (ok && onAuthSuccess) {
      onAuthSuccess(mode);
    }
  };

  const handleCompletePendingLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    clearAuthError();
    const res = await completeEmailOtpLink(email.trim());
    setBusy(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok && onAuthSuccess) {
      onAuthSuccess(res.targetMode || mode);
    }
  };

  const handleSendInstantOtpLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    clearAuthError();
    const res = await sendEmailOtpLink(email.trim(), mode);
    setBusy(false);
    setFeedback(res);
  };

  const handleSendSixDigitOtp = async () => {
    setBusy(true);
    setFeedback(null);
    clearAuthError();
    setOtpVerifiedEmail(null);
    const res = await sendSixDigitEmailOtp(email.trim(), mode);
    setBusy(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setOtpCodeSent(true);
    }
  };

  const handleVerifySixDigitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    clearAuthError();
    const res = await verifySixDigitEmailOtp(email.trim(), otpCode, mode);
    setBusy(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok && res.verifiedEmail) {
      setOtpVerifiedEmail(res.verifiedEmail);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setFeedback(null);
    setBusy(true);
    try {
      if (tab === 'reset') {
        const res = await requestPasswordReset(
          isAdminMode ? email.trim() || AUTHORIZED_ADMIN_EMAIL : email
        );
        setFeedback(res);
      } else if (tab === 'register' && !isAdminMode) {
        const ok = await registerCustomerWithEmail(name, email, password);
        if (ok && onAuthSuccess) onAuthSuccess('customer');
      } else {
        const ok = await signInWithEmail(email.trim(), password, mode);
        if (ok && onAuthSuccess) onAuthSuccess(mode);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[82vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-5 shadow-xs">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Website
            </button>
            {onSwitchMode && (
              <button
                type="button"
                onClick={() => onSwitchMode(isAdminMode ? 'customer' : 'admin')}
                className="text-xs font-semibold text-[#1769AA] hover:underline"
              >
                {isAdminMode ? 'Switch to Customer Login' : 'Admin Login'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <EmdLogoMark logoUrl={siteContent?.logoUrl} size="md" />
            <div>
              <h1 className="text-lg font-bold text-[#0F1F2E]">
                {isAdminMode ? 'EMD DESK Admin Login' : 'Wholesale Customer Login'}
              </h1>
              <p className="text-xs text-slate-500">
                {isAdminMode
                  ? 'Google Sign-In, Email OTP, or Password access'
                  : 'Sign in with Google, Email OTP, or Password'}
              </p>
            </div>
          </div>
        </div>

        {/* Already signed-in session state helper */}
        {isAdminMode && isAdmin && user && (
          <div className="p-4 rounded-lg bg-[#EAF7EE] border border-[#159447]/30 space-y-2.5">
            <p className="text-xs font-semibold text-[#0F1F2E]">
              Signed in as authorized Admin ({activeSignedEmail || SUPPORT_EMAIL})
            </p>
            <button
              type="button"
              onClick={() => onAuthSuccess?.('admin')}
              className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
            >
              Open Admin Panel (EMD DESK)
            </button>
          </div>
        )}

        {isAdminMode && user && !isAdmin && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
            <p>
              Currently signed in as customer <strong>{activeSignedEmail || 'Customer Account'}</strong>. Sign out or click <strong>Continue with Google</strong> below to pick <strong>{SUPPORT_EMAIL}</strong>.
            </p>
            <button
              type="button"
              onClick={async () => {
                await logout();
                clearAuthError();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out Current Customer Account
            </button>
          </div>
        )}

        {/* Inline completion box if user opened an Email OTP Link on a new device/browser */}
        {pendingEmailLinkUrl && (
          <form
            onSubmit={handleCompletePendingLink}
            className="p-4 rounded-lg bg-[#EAF7EE] border border-[#159447]/40 space-y-3"
          >
            <div className="flex items-start gap-2 text-xs text-[#0F1F2E]">
              <Mail className="w-4 h-4 text-[#159447] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Complete Your Email OTP Sign-In</p>
                <p className="text-slate-600 mt-0.5">
                  Confirm the email address that received this sign-in link to finish logging in.
                </p>
              </div>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isAdminMode ? SUPPORT_EMAIL : 'your@email.com'}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#159447]/40 rounded-lg focus:outline-none focus:border-[#159447]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
            >
              {busy ? 'Completing Sign-In...' : 'Verify Email & Sign In Now'}
            </button>
          </form>
        )}

        {isAdminMode ? (
          <div className="p-3.5 rounded-lg bg-[#EEF5FC] border border-[#1769AA]/20 text-xs text-slate-700 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#1769AA] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F1F2E]">Admin Sign-In Options</p>
              <p className="mt-0.5 leading-relaxed">
                Sign in with{' '}
                <span className="font-mono font-semibold text-[#0F1F2E]">{SUPPORT_EMAIL}</span>{' '}
                (or an active staff account) using <strong>Google Sign-In</strong> or{' '}
                <strong>Email OTP</strong> below.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-[#EAF7EE] border border-[#159447]/20 text-xs text-slate-700 leading-relaxed">
            Sign in with Google, Email OTP, or Password to open your Customer Dashboard immediately — browse products, upload Drug Licence/GST, and raise Support tickets.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs border flex items-start gap-2 leading-relaxed ${
              feedback.ok
                ? 'bg-[#EAF7EE] border-[#159447]/30 text-[#0F1F2E]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-[#159447] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Primary Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-xs"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          {busy
            ? 'Opening Google Sign-In...'
            : isAdminMode
            ? `Continue with Google (${SUPPORT_EMAIL})`
            : 'Sign in with Google'}
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-xs text-slate-400">or Email OTP / Password</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('otp');
              clearAuthError();
              setFeedback(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              tab === 'otp' ? 'bg-white text-[#159447] shadow-xs' : 'text-slate-600'
            }`}
          >
            Email OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              clearAuthError();
              setFeedback(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              tab === 'login' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            Password
          </button>
          {!isAdminMode && (
            <button
              type="button"
              onClick={() => {
                setTab('register');
                clearAuthError();
                setFeedback(null);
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
              setFeedback(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              tab === 'reset' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            Reset
          </button>
        </div>

        {tab === 'otp' ? (
          <div className="space-y-4">
            <form onSubmit={handleSendInstantOtpLink} className="space-y-3">
              <div>
                <label
                  htmlFor="auth-otp-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Email Address for OTP Login
                </label>
                <input
                  id="auth-otp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setOtpVerifiedEmail(null);
                  }}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                  placeholder={isAdminMode ? SUPPORT_EMAIL : 'pharmacy@example.com'}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4 shrink-0" />
                {busy ? 'Sending Email OTP Link...' : 'Send Instant Email OTP Link'}
              </button>
            </form>

            {/* Secondary 6-Digit Email OTP Verification */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F1F2E]">6-Digit Email OTP Code</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSendSixDigitOtp}
                  className="text-xs font-semibold text-[#159447] hover:underline disabled:opacity-50"
                >
                  {otpCodeSent ? 'Resend 6-Digit Code' : 'Send 6-Digit Code'}
                </button>
              </div>

              {otpCodeSent && !otpVerifiedEmail && (
                <form onSubmit={handleVerifySixDigitOtp} className="flex items-center gap-2">
                  <input
                    id="auth-otp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 px-3 py-2 text-sm tracking-widest font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#159447]"
                  />
                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg shrink-0"
                  >
                    Verify OTP
                  </button>
                </form>
              )}

              {otpVerifiedEmail ? (
                <div className="text-xs text-[#159447] font-medium space-y-2">
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Email ownership verified for <strong>{otpVerifiedEmail}</strong>.
                  </p>
                  <p className="text-slate-600 font-normal">
                    Click <strong>Continue with Google</strong> or <strong>Send Instant Email OTP Link</strong> above to open your secured live database session.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  <strong>Instant Email OTP Link</strong> logs you directly into your live Firebase session without a password. 6-digit email codes require SMTP secrets configured on the server.
                </p>
              )}
            </div>
          </div>
        ) : (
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
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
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
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed">
          {isAdminMode
            ? `Recommended: Use "Continue with Google" with ${SUPPORT_EMAIL} or "Email OTP". Email OTP Link requires Email link (passwordless sign-in) enabled in Firebase Console.`
            : 'Google Sign-In works immediately. To use Email OTP Link or Password login, ensure Email/Password (and Email link) are enabled in Firebase Console under Authentication → Sign-in method.'}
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
