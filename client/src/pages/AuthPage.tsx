import React, { useEffect, useRef, useState } from 'react';
import { Gavel, Mail, Lock, User, ArrowRight, ShieldAlert, Sparkles, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
            }
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export const AuthPage: React.FC = () => {
  const { login, signup, loginWithGoogle, googleClientId } = useAuth();
  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [showGoogleSetup, setShowGoogleSetup] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!googleClientId) {
      setGsiReady(false);
      return;
    }

    let attempts = 0;
    const initGsi = () => {
      const g = window.google?.accounts?.id;
      if (!g || !googleBtnRef.current) {
        if (attempts < 20) {
          attempts++;
          setTimeout(initGsi, 250);
        }
        return;
      }

      g.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setGoogleBusy(true);
          setError(null);
          try {
            await loginWithGoogle(response.credential);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
          } finally {
            setGoogleBusy(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = '';
      g.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 360,
        logo_alignment: 'center',
      });
      setGsiReady(true);
    };

    initGsi();
  }, [googleClientId, loginWithGoogle]);

  const handleFallbackGoogleClick = () => {
    setError(null);
    if (googleClientId && window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
      return;
    }
    setShowGoogleSetup((v) => !v);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'LOGIN') {
        await login(email, password);
      } else {
        await signup(email, displayName, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md navy-card-strong rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl gold-gradient flex items-center justify-center text-[#060D1E] shadow-xl shadow-[#D4AF37]/25">
            <Gavel className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold gold-text">IPL AUCTION SIMULATOR</h1>
          <p className="text-xs text-slate-400">
            Continue with Google or sign in with your email to enter the auction arena.
          </p>
        </div>

        {/* Google Sign-In Section */}
        <div className="space-y-2.5">
          {googleClientId ? (
            <div className="flex flex-col items-center gap-2">
              <div
                ref={googleBtnRef}
                className="w-full flex justify-center min-h-[44px]"
              />
              {!gsiReady && (
                <button
                  type="button"
                  onClick={handleFallbackGoogleClick}
                  disabled={googleBusy}
                  className="w-full py-3 px-4 rounded-full bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 shadow-md transition cursor-pointer"
                >
                  <GoogleLogoSvg />
                  {googleBusy ? 'Signing in with Google...' : 'Continue with Google'}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleFallbackGoogleClick}
              className="w-full py-3 px-4 rounded-full bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 shadow-md transition cursor-pointer"
            >
              <GoogleLogoSvg />
              Continue with Google
            </button>
          )}

          {showGoogleSetup && !googleClientId && (
            <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/35 text-[11px] text-sky-100 space-y-2">
              <div className="font-bold flex items-center gap-1.5 text-sky-200">
                <Info className="w-3.5 h-3.5 shrink-0" /> Enable Live Google Account Chooser (1-Time Setup)
              </div>
              <p className="text-slate-300 leading-relaxed">
                Real Google Sign-In requires a free OAuth 2.0 Web Client ID (no billing required):
              </p>
              <ol className="list-decimal list-inside space-y-1 text-slate-300">
                <li>
                  Open{' '}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-[#F6E27A] font-semibold"
                  >
                    Google Cloud Credentials
                  </a>{' '}
                  -&gt; <strong>Create Credentials</strong> -&gt; <strong>OAuth client ID</strong> -&gt;{' '}
                  <strong>Web application</strong>.
                </li>
                <li>
                  Under <strong>Authorized JavaScript origins</strong>, add{' '}
                  <code className="px-1 py-0.5 rounded bg-black/40 text-[#F6E27A]">http://localhost:5173</code> (and{' '}
                  <code className="px-1 py-0.5 rounded bg-black/40 text-[#F6E27A]">http://localhost</code>).
                </li>
                <li>
                  Paste <code className="px-1 py-0.5 rounded bg-black/40 text-[#F6E27A]">GOOGLE_CLIENT_ID=your-id.apps.googleusercontent.com</code> into{' '}
                  <code className="px-1 py-0.5 rounded bg-black/40">.env</code> and restart the server.
                </li>
              </ol>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/10" />
          <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            OR CONTINUE WITH EMAIL
          </span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#060D1E] border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('LOGIN');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'LOGIN' ? 'gold-gradient text-[#060D1E]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Log In with Email
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('SIGNUP');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'SIGNUP' ? 'gold-gradient text-[#060D1E]' : 'text-slate-300 hover:text-white'
            }`}
          >
            First-Time Sign Up
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'SIGNUP' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Display Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Rohit_MI"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'SIGNUP' ? 'At least 6 characters' : 'Enter your password'}
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/20 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? mode === 'LOGIN'
                ? 'Logging In...'
                : 'Creating Account...'
              : mode === 'LOGIN'
              ? 'Log In to Arena'
              : 'Sign Up & Enter Arena'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Official IPL 2022–2027 Auctions • Real-Time Multiplayer</span>
        </div>
      </div>
    </div>
  );
};

const GoogleLogoSvg: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);
