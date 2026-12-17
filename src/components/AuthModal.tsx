import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  User as UserIcon,
  X,
} from 'lucide-react';
import {mapAuthErrorMessage, useAuth} from '../context/AuthContext';
import {useApp} from '../context/AppContext';
import {JolChhobiLogo} from './Logo';

type Mode = 'signin' | 'signup' | 'reset';

export const AuthModal: React.FC = () => {
  const {lang, notify} = useApp();
  const {
    authModalOpen,
    closeAuthModal,
    authModalTab,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendResetEmail,
  } = useAuth();

  const [mode, setMode] = useState<Mode>(authModalTab);
  const [name, setName] = useState('');
  const [villageBlock, setVillageBlock] = useState('Tapan Block');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showProviderHelp, setShowProviderHelp] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalTab);
      setErrorMsg('');
      setShowProviderHelp(false);
      setInfoMsg('');
    }
  }, [authModalOpen, authModalTab]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  const isBn = lang === 'bn';

  const handleGoogle = async () => {
    setErrorMsg('');
    setShowProviderHelp(false);
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      notify(isBn ? 'গুগল অ্যাকাউন্টে সাইন ইন সম্পন্ন হয়েছে।' : 'Signed in with Google.', 'success');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err, lang));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setShowProviderHelp(false);
    setInfoMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg(isBn ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendResetEmail(trimmedEmail);
        setInfoMsg(
          isBn
            ? 'পাসওয়ার্ড রিসেট লিঙ্ক আপনার ইমেইলে পাঠানো হয়েছে।'
            : 'Password reset email sent. Check your inbox.'
        );
      } catch (err) {
        setErrorMsg(mapAuthErrorMessage(err, lang));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        isBn ? 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.'
      );
      return;
    }

    if (mode === 'signup' && name.trim().length < 1) {
      setErrorMsg(isBn ? 'আপনার নাম লিখুন।' : 'Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(name.trim(), trimmedEmail, password, villageBlock);
        notify(
          isBn
            ? 'অ্যাকাউন্ট তৈরি হয়েছে! যাচাইকরণ লিঙ্ক ইমেইলে পাঠানো হয়েছে।'
            : 'Account created! A verification link has been sent to your email.',
          'success'
        );
      } else {
        await signInWithEmail(trimmedEmail, password);
        notify(isBn ? 'সফলভাবে সাইন ইন সম্পন্ন হয়েছে।' : 'Signed in successfully.', 'success');
      }
      setPassword('');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setShowProviderHelp(true);
      }
      setErrorMsg(mapAuthErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.16}}
          onClick={closeAuthModal}
          className="fixed inset-0 z-50 bg-[#0A2517]/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isBn ? 'জলছবি অ্যাকাউন্ট সাইন ইন' : 'JolChhobi Account Sign In'}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.95, y: 12}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: 8}}
            transition={{type: 'spring', stiffness: 300, damping: 28}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] overflow-hidden border border-[#CFE3D2] dark:border-[#244233] bg-white dark:bg-[#13221B] shadow-2xl"
          >
            {/* Lush Forest Emerald Modal Header */}
            <div className="relative bg-gradient-to-r from-[#0E4D2F] via-[#13613B] to-[#1D7A47] px-6 py-5 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-2xl bg-white/95 p-1 shadow-xs shrink-0">
                  <JolChhobiLogo size={34} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold leading-tight truncate">
                    {mode === 'signup'
                      ? isBn
                        ? 'নতুন জলছবি অ্যাকাউন্ট'
                        : 'Create JolChhobi Account'
                      : mode === 'reset'
                        ? isBn
                          ? 'পাসওয়ার্ড রিসেট'
                          : 'Reset Password'
                        : isBn
                          ? 'জলছবিতে সাইন ইন করুন'
                          : 'Sign In to JolChhobi'}
                  </h2>
                  <p className="text-xs text-[#CBEBD6] truncate">
                    {isBn
                      ? 'গুগল অথবা ইমেইল ও পাসওয়ার্ড ব্যবহার করুন'
                      : 'Sign in with Google or Email & Password'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/12 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Segmented Sign In / Sign Up Switch */}
              {mode !== 'reset' && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EEF6F0] dark:bg-[#1A2F25]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-white dark:bg-[#244032] text-[#0E4D2F] dark:text-[#6EE7B7] shadow-xs'
                        : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#103824]'
                    }`}
                  >
                    {isBn ? 'সাইন ইন' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-white dark:bg-[#244032] text-[#0E4D2F] dark:text-[#6EE7B7] shadow-xs'
                        : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#103824]'
                    }`}
                  >
                    {isBn ? 'নতুন অ্যাকাউন্ট' : 'Create Account'}
                  </button>
                </div>
              )}

              {/* Google Sign-In Button */}
              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={googleLoading || submitting}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl border border-[#D4E4D6] dark:border-[#2C4738] bg-white dark:bg-[#1A2E24] hover:bg-[#F5FBF6] dark:hover:bg-[#21392D] text-[#103824] dark:text-[#F6F2E7] text-sm font-semibold flex items-center justify-center gap-3 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#146B3A]" />
                    ) : (
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                    )}
                    <span>
                      {isBn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="relative flex items-center">
                    <div className="flex-1 border-t border-[#E2EDE4] dark:border-[#243C30]" />
                    <span className="px-3 text-[11px] font-medium text-[#607368] dark:text-[#8FA398]">
                      {isBn ? 'অথবা ইমেইল ব্যবহার করুন' : 'or continue with email'}
                    </span>
                    <div className="flex-1 border-t border-[#E2EDE4] dark:border-[#243C30]" />
                  </div>
                </>
              )}

              {/* Error / Info Alerts */}
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-2xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1214] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5] space-y-1.5"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{errorMsg}</span>
                  </div>
                  {showProviderHelp && (
                    <a
                      href="https://console.firebase.google.com/project/elated-plate-znm8c/authentication/providers"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline ml-6"
                    >
                      <span>
                        {isBn
                          ? 'Firebase Console-এ Email/Password চালু করুন'
                          : 'Enable Email/Password in Firebase Console'}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {infoMsg && (
                <div className="rounded-2xl border border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#10291B] px-3.5 py-2.5 text-xs text-[#166534] dark:text-[#86EFAC] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{infoMsg}</span>
                </div>
              )}

              {/* Email & Password Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#2E4638] dark:text-[#C5D8CD] mb-1">
                        {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[#6B8073] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={isBn ? 'যেমন: রোহিত রায়' : 'e.g., Rohit Roy'}
                          className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl border border-[#D4E4D6] dark:border-[#2C4738] bg-[#FAFDFB] dark:bg-[#182921] text-sm text-[#103824] dark:text-[#F6F2E7] focus:border-[#146B3A] outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#2E4638] dark:text-[#C5D8CD] mb-1">
                        {isBn ? 'গ্রাম / ব্লক' : 'Village / Block'}
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-[#6B8073] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          maxLength={80}
                          value={villageBlock}
                          onChange={(e) => setVillageBlock(e.target.value)}
                          placeholder="Tapan Block"
                          className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl border border-[#D4E4D6] dark:border-[#2C4738] bg-[#FAFDFB] dark:bg-[#182921] text-sm text-[#103824] dark:text-[#F6F2E7] focus:border-[#146B3A] outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#2E4638] dark:text-[#C5D8CD] mb-1">
                    {isBn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B8073] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      maxLength={160}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="farmer@example.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-[#D4E4D6] dark:border-[#2C4738] bg-[#FAFDFB] dark:bg-[#182921] text-sm text-[#103824] dark:text-[#F6F2E7] focus:border-[#146B3A] outline-none"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-[#2E4638] dark:text-[#C5D8CD]">
                        {isBn ? 'পাসওয়ার্ড' : 'Password'}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setErrorMsg('');
                            setInfoMsg('');
                          }}
                          className="text-[11px] font-semibold text-[#146B3A] dark:text-[#4ADE80] hover:underline cursor-pointer"
                        >
                          {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B8073] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] pl-10 pr-11 rounded-2xl border border-[#D4E4D6] dark:border-[#2C4738] bg-[#FAFDFB] dark:bg-[#182921] text-sm text-[#103824] dark:text-[#F6F2E7] focus:border-[#146B3A] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6B8073] hover:text-[#103824] dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#146B3A] to-[#46A535] hover:from-[#0F542D] hover:to-[#3A8E2B] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-[transform,opacity] cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {mode === 'signup'
                      ? isBn
                        ? 'অ্যাকাউন্ট তৈরি করুন'
                        : 'Create Account'
                      : mode === 'reset'
                        ? isBn
                          ? 'রিসেট লিঙ্ক পাঠান'
                          : 'Send Reset Link'
                        : isBn
                          ? 'ইমেইল দিয়ে সাইন ইন'
                          : 'Sign In with Email'}
                  </span>
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="w-full text-xs font-semibold text-[#146B3A] dark:text-[#4ADE80] hover:underline py-1 cursor-pointer"
                  >
                    {isBn ? '← সাইন ইনে ফিরে যান' : '← Back to Sign In'}
                  </button>
                )}
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
