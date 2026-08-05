import React, { useState, useEffect } from 'react';
import { auth, googleProvider } from './firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { Sun, Moon, ArrowRight } from 'lucide-react';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Theme Logic
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };

  // Auth Handlers
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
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
    <div className="min-h-screen relative font-sans selection:bg-teal-500/30 overflow-y-auto bg-stone-950">
      
      {/* Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="fixed inset-0 w-full h-full object-cover z-0"
      >
        <source src="/cropped_video.mp4" type="video/mp4" />
      </video>

      {/* Main Content Container */}
      <div className="relative z-10 min-h-screen flex flex-col md:flex-row">
        
        {/* Left Column: Brand & Copy */}
        <div className="w-full md:w-5/12 bg-black/20 backdrop-blur-[20px] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-r border-white/10 min-h-[50vh] md:min-h-screen">
          <div>
            <div className="font-extrabold text-xl tracking-tight mb-16 md:mb-32 text-stone-100">
              USAF's Tracker
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight mb-6 font-serif text-white">
              Design your future.
            </h1>
            <p className="text-stone-300 text-lg font-medium leading-relaxed max-w-sm">
              Whether you're writing code, lifting weights, or studying algorithms, track it all in a workspace that respects your focus.
            </p>
          </div>

          <div className="mt-16 md:mt-0">
            <div className="text-xs font-mono text-stone-400 uppercase tracking-widest mb-4">
              Core Principles
            </div>
            <ul className="space-y-3 text-stone-200 text-sm font-medium">
              <li className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-teal-400"/>
                Frictionless Logging
              </li>
              <li className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-teal-400"/>
                Unbreakable Streaks
              </li>
              <li className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-teal-400"/>
                Deep Analytics
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Auth Form */}
        <div className="flex-1 flex items-center justify-center p-8 sm:p-12 relative bg-black/20 backdrop-blur-[20px] backdrop-grayscale min-h-[50vh] md:min-h-screen">
          
          {/* Top Right Controls */}
          <div className="absolute top-6 right-6 flex items-center gap-6">
            <a href="https://github.com/uusaff" target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-stone-300 hover:text-white transition-colors">
              GitHub
            </a>
            <button onClick={toggleTheme} className="text-stone-300 hover:text-white transition-colors">
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
          </div>

          <div className="w-full max-w-[380px]">
            <div className="mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 tracking-tight">
                {isLogin ? 'Welcome back.' : 'Create an account.'}
              </h2>
              <p className="text-stone-300 text-sm font-medium">
                {isLogin ? 'Enter your details to continue.' : 'Start building better habits today.'}
              </p>
            </div>
            
            <form onSubmit={handleAuth} className="space-y-4">
              {authError && (
                <div className="bg-rose-500/20 border border-rose-500/50 text-rose-200 text-sm font-medium px-4 py-3 rounded-lg">
                  {authError}
                </div>
              )}
              
              <div>
                <label className="block text-xs font-bold text-stone-200 uppercase tracking-wide mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-lg border border-white/20 bg-white/90 focus:bg-white focus:outline-none focus:border-teal-400 transition-colors font-medium text-stone-900 placeholder-stone-500"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-200 uppercase tracking-wide mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-lg border border-white/20 bg-white/90 focus:bg-white focus:outline-none focus:border-teal-400 transition-colors font-medium text-stone-900 placeholder-stone-500"
                  placeholder="••••••••"
                />
              </div>
              
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-white text-stone-900 font-bold py-3.5 rounded-lg hover:bg-stone-200 transition-colors flex justify-center items-center mt-6 shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-stone-800 border-t-transparent rounded-full animate-spin" />
                ) : (
                  isLogin ? 'Sign In' : 'Create Account'
                )}
              </button>
            </form>
            
            <div className="flex items-center gap-4 my-6">
              <div className="h-px bg-white/20 flex-1"></div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Or</span>
              <div className="h-px bg-white/20 flex-1"></div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
              className="w-full flex items-center justify-center gap-3 bg-stone-900/80 border border-white/10 py-3.5 rounded-lg font-bold text-white hover:bg-black transition-colors shadow-sm disabled:opacity-50"
            >
              {googleLoading ? (
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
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

            <p className="text-center mt-8 text-sm text-stone-400 font-medium">
              {isLogin ? "Don't have an account? " : "Already have an account? "}
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-white font-bold hover:underline"
              >
                {isLogin ? 'Create one' : 'Sign in'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}