import React, { useState, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { auth, googleProvider } from './firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from 'firebase/auth';
import { Sun, Moon, ArrowRight, Eye, EyeOff, Mail, Lock, Volume2, VolumeX } from 'lucide-react';
import ThemeBackground from './components/ThemeBackground';
import { useSound } from './hooks/useSound';
import { sound } from './utils/soundEngine';

const LoginSoundButton = React.memo(function LoginSoundButton() {
  const { isMuted, toggleMute } = useSound();
  return (
    <button
      type="button"
      onClick={toggleMute}
      data-sound="none"
      aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
      aria-pressed={isMuted}
      className="text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors"
    >
      {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-orange-500" />}
    </button>
  );
});

export default function LoginScreen({ theme: controlledTheme, setTheme: setControlledTheme, onToggleTheme } = {}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  const [localTheme, setLocalTheme] = useState(() => {
    return localStorage.getItem('theme') || 'dark';
  });
  const theme = controlledTheme ?? localTheme;
  const setTheme = setControlledTheme ?? setLocalTheme;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Handle Persistence reactively
  useEffect(() => {
    const persistenceType = rememberMe ? browserLocalPersistence : browserSessionPersistence;
    setPersistence(auth, persistenceType).catch(err => console.error("Failed to set persistence:", err));
  }, [rememberMe]);

  // Theme Logic (when rendered standalone without parent theme control)
  useLayoutEffect(() => {
    if (controlledTheme !== undefined) return;
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try { localStorage.setItem('theme', theme); } catch {}
  }, [theme, controlledTheme]);

  const toggleTheme = () => {
    if (onToggleTheme) {
      onToggleTheme();
      return;
    }
    sound.play('toggle');
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      flushSync(() => setTheme(nextTheme));
      const root = window.document.documentElement;
      if (nextTheme === 'dark') root.classList.add('dark');
      else root.classList.remove('dark');
      try { localStorage.setItem('theme', nextTheme); } catch {}
    };
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || prefersReducedMotion) {
      apply();
      return;
    }
    document.documentElement.classList.add('theme-transitioning');
    const transition = document.startViewTransition(apply);
    transition.finished.finally(() => {
      document.documentElement.classList.remove('theme-transitioning');
    });
  };

  // Auth Handlers
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setIsSubmitting(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        setAuthError("Invalid email or password.");
      } else if (error.code === 'auth/email-already-in-use') {
        setAuthError("An account with this email already exists. Please sign in.");
      } else if (error.code === 'auth/weak-password') {
        setAuthError("Password must be at least 6 characters.");
      } else if (error.code === 'auth/invalid-email') {
        setAuthError("Please enter a valid email address.");
      } else if (error.code === 'auth/too-many-requests') {
        setAuthError("Too many attempts. Please try again later.");
      } else {
        setAuthError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!email) {
      setAuthError("Please enter your email address first.");
      return;
    }
    setAuthError('');
    setAuthMessage('');
    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthMessage('Password reset email sent! Check your inbox.');
      setIsResettingPassword(false);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        setAuthError("No account found with that email address.");
      } else if (error.code === 'auth/invalid-email') {
        setAuthError("Please enter a valid email address.");
      } else {
        setAuthError("Failed to send reset email. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user') return;
      if (error.code === 'auth/popup-blocked') {
        setAuthError("Popup was blocked. Please allow popups for this site.");
      } else {
        setAuthError("Authentication failed. Please try again.");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative font-sans selection:bg-orange-500/30 overflow-y-auto bg-white dark:bg-black transition-colors duration-150">
      
      {/* GPU-cached Blurred Background Image */}
      <ThemeBackground theme={theme} zClass="z-0" />

      {/* Main Content Container */}
      <div className="relative z-10 min-h-screen flex flex-col md:flex-row">
        
        {/* Left Column: Brand & Copy */}
        <div className="w-full md:w-5/12 text-stone-900 dark:text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-r border-stone-200 dark:border-white/10 min-h-[50vh] md:min-h-screen">
          <div>
            <div className="font-extrabold text-xl tracking-tight mb-16 md:mb-32 text-stone-900 dark:text-stone-100">
              USAF's Tracker
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight mb-6 font-serif text-stone-900 dark:text-white">
              Build the life you actually want.
            </h1>
            <p className="text-stone-600 dark:text-stone-300 text-lg font-medium leading-relaxed max-w-sm">
              Whether you're shipping code, pushing heavier weights, or grinding through algorithms, keep your logs in one quiet workspace built to stay out of your way.
            </p>
          </div>

          <div className="mt-16 md:mt-0">
            <div className="text-xs font-mono text-stone-500 dark:text-stone-300 uppercase tracking-widest mb-4 leading-relaxed block overflow-visible">
              How it works
            </div>
            <ul className="space-y-4 text-stone-900 dark:text-white text-base font-medium">
              <li className="flex items-start gap-3">
                <ArrowRight className="w-5 h-5 mt-0.5 shrink-0 text-stone-900 dark:text-white"/>
                <span><strong className="font-bold">Fast logging:</strong> <span className="text-stone-600 dark:text-stone-300">Record a session in seconds, not menus.</span></span>
              </li>
              <li className="flex items-start gap-3">
                <ArrowRight className="w-5 h-5 mt-0.5 shrink-0 text-stone-900 dark:text-white"/>
                <span><strong className="font-bold">Streaks that hold:</strong> <span className="text-stone-600 dark:text-stone-300">Keep momentum going without guilt over a single off day.</span></span>
              </li>
              <li className="flex items-start gap-3">
                <ArrowRight className="w-5 h-5 mt-0.5 shrink-0 text-stone-900 dark:text-white"/>
                <span><strong className="font-bold">Real patterns:</strong> <span className="text-stone-600 dark:text-stone-300">Spot where your time and energy actually go.</span></span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Auth Form */}
        <div className="flex-1 flex items-center justify-center p-8 sm:p-12 relative min-h-[50vh] md:min-h-screen">
          
          {/* Top Right Controls */}
          <div className="absolute top-6 right-6 flex items-center gap-6">
            <a href="https://github.com/uusaff" target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors flex items-center gap-2">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
              </svg>
              GitHub
            </a>
            <LoginSoundButton />
            <button onClick={toggleTheme} data-sound="none" aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} className="text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors">
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
          </div>

          <div className="w-full max-w-[380px] mx-auto">
            <div className="mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-white mb-2 tracking-tight transition-colors">
                {isResettingPassword ? 'Reset Password.' : isLogin ? 'Welcome back.' : 'Create an account.'}
              </h2>
              <p className="text-stone-600 dark:text-stone-300 text-sm font-medium transition-colors">
                {isResettingPassword ? 'Enter your email to receive a reset link.' : isLogin ? 'Enter your details to continue.' : 'Start building better habits today.'}
              </p>
            </div>
            
            <form onSubmit={isResettingPassword ? handleResetPassword : handleAuth} className="space-y-4">
              {authError && (
                <div className="bg-red-50 border border-red-200 text-red-600 dark:bg-red-500/20 dark:border-red-500/50 dark:text-red-200 text-sm font-medium px-4 py-3 rounded-lg transition-colors">
                  {authError}
                </div>
              )}
              {authMessage && (
                <div className="bg-orange-50 border border-orange-200 text-orange-700 dark:bg-orange-500/20 dark:border-orange-500/50 dark:text-orange-200 text-sm font-medium px-4 py-3 rounded-lg transition-colors">
                  {authMessage}
                </div>
              )}
              
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 uppercase tracking-wide mb-1.5 transition-colors">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Mail className="w-5 h-5 text-stone-400 dark:text-stone-500 transition-colors" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full pl-11 pr-4 py-3 rounded-lg border border-stone-300 dark:border-white/10 bg-white/80 dark:bg-[#2a2a2a] focus:bg-white dark:focus:bg-[#333333] focus:outline-none focus:border-orange-500 dark:focus:border-orange-400 transition-colors font-medium text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              {!isResettingPassword && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 uppercase tracking-wide transition-colors">
                      Password
                    </label>
                    {isLogin && (
                      <button type="button" onClick={() => { setIsResettingPassword(true); setAuthError(''); setAuthMessage(''); }} className="text-xs font-bold text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300 transition-colors">
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Lock className="w-5 h-5 text-stone-400 dark:text-stone-500 transition-colors" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full pl-11 pr-11 py-3 rounded-lg border border-stone-300 dark:border-white/10 bg-white/80 dark:bg-[#2a2a2a] focus:bg-white dark:focus:bg-[#333333] focus:outline-none focus:border-orange-500 dark:focus:border-orange-400 transition-colors font-medium text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600 dark:hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              )}

              {(isLogin && !isResettingPassword) && (
                <div className="flex items-center gap-2 mt-2">
                  <input 
                    type="checkbox" 
                    id="rememberMe" 
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 dark:border-white/10 bg-white dark:bg-[#2a2a2a] text-orange-500 focus:ring-orange-500/30 focus:ring-offset-0 cursor-pointer transition-colors"
                  />
                  <label htmlFor="rememberMe" className="text-sm font-medium text-stone-600 dark:text-stone-300 cursor-pointer select-none transition-colors">
                    Remember Me
                  </label>
                </div>
              )}
              
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 font-bold py-3.5 rounded-lg hover:bg-stone-800 dark:hover:bg-stone-200 transition-colors flex justify-center items-center mt-6 shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className={`w-5 h-5 border-2 border-t-transparent rounded-full animate-spin ${theme === 'dark' ? 'border-stone-800' : 'border-white'}`} />
                ) : (
                  isResettingPassword ? 'Send Reset Link' : isLogin ? 'Sign In' : 'Create Account'
                )}
              </button>
              
              {isResettingPassword && (
                <button
                  type="button"
                  onClick={() => { setIsResettingPassword(false); setAuthError(''); setAuthMessage(''); }}
                  className="w-full text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200 font-bold py-2 transition-colors flex justify-center items-center text-sm"
                >
                  Back to login
                </button>
              )}
            </form>
            
            {!isResettingPassword && (
              <>
                <div className="flex items-center gap-4 my-6">
              <div className="h-px bg-stone-300 dark:bg-white/60 flex-1 transition-colors"></div>
              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-300 uppercase tracking-widest transition-colors">Or</span>
              <div className="h-px bg-stone-300 dark:bg-white/60 flex-1 transition-colors"></div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
              className="w-full flex items-center justify-center gap-3 bg-white/50 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/20 border border-stone-300 dark:border-white/20 py-3.5 rounded-lg font-bold text-stone-900 dark:text-white transition-colors shadow-sm disabled:opacity-50"
            >
              {googleLoading ? (
                 <div className={`w-5 h-5 border-2 border-t-transparent rounded-full animate-spin ${theme === 'dark' ? 'border-white/30 border-t-white' : 'border-stone-400 border-t-stone-800'}`} />
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </>
              )}
            </button>

              <p className="text-center mt-8 text-sm text-stone-500 dark:text-stone-400 font-medium transition-colors">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button
                  onClick={() => { setIsLogin(!isLogin); setAuthError(''); setAuthMessage(''); setIsResettingPassword(false); }}
                  className="text-stone-900 dark:text-white font-bold hover:underline transition-colors"
                >
                  {isLogin ? 'Create one' : 'Sign in'}
                </button>
              </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}