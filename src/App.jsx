import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import LoginScreen from './Login';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Footprints, BookOpen, Moon, Leaf, Dumbbell, Droplet, Brain, Heart,
  Music, Camera, Coffee, PenLine, Plus, Trash2, Check,
  Quote as QuoteIcon, Flame, User, Edit3, X,
  Award, Target, Sun, Printer, Minus, Settings, BarChart2,
  Zap, Trophy, Sparkles, ChevronRight, ChevronLeft, Activity, LogOut,
  Shield, Share2, Webhook, AlertCircle, ArrowRight, Volume2, VolumeX
} from 'lucide-react';
import { useFirestoreSync } from './hooks/useFirestoreSync';
import { usePatternDetection } from './hooks/usePatternDetection';
import { useWebhooks, exportToJSON, exportToICS } from './hooks/useWebhooks';
import { useSound } from './hooks/useSound';
import { sound } from './utils/soundEngine';
import QuantitativeCheckinCell from './components/QuantitativeCheckinCell';
import NegativeHabitCard from './components/NegativeHabitCard';
import ContributionHeatmap from './components/ContributionHeatmap';
import ProjectedStreak from './components/ProjectedStreak';
import HabitTrendMiniChart from './components/HabitTrendMiniChart';
import WeeklyChallenge from './components/WeeklyChallenge';
import AccountabilityScore from './components/AccountabilityScore';
import ShareCard from './components/ShareCard';
import WebhookSettings from './components/WebhookSettings';
import ThemeBackground from './components/ThemeBackground';

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================

const ICONS = { Footprints, BookOpen, Moon, Leaf, Dumbbell, Droplet, Brain, Heart, Music, Camera, Coffee, PenLine, Activity, Zap };
const ICON_KEYS = Object.keys(ICONS);

const COLORS = {
  orange: {
    solid: 'bg-orange-500 border-orange-500',
    swatch: 'bg-orange-500 border border-orange-600',
    light: 'bg-orange-50 dark:bg-orange-500/20',
    text: 'text-orange-600 dark:text-orange-400',
    border: 'border-orange-200 dark:border-orange-800',
    ring: 'focus:ring-orange-500/30',
    checkText: 'text-white',
  },
  red: {
    solid: 'bg-red-600 border-red-600',
    swatch: 'bg-red-600 border border-red-700',
    light: 'bg-red-50 dark:bg-red-500/20',
    text: 'text-red-600 dark:text-red-400',
    border: 'border-red-200 dark:border-red-800',
    ring: 'focus:ring-red-500/30',
    checkText: 'text-white',
  },
  green: {
    solid: 'bg-green-600 border-green-600',
    swatch: 'bg-green-600 border border-green-700',
    light: 'bg-green-50 dark:bg-green-500/20',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-200 dark:border-green-800',
    ring: 'focus:ring-green-500/30',
    checkText: 'text-white',
  },
  black: {
    solid: 'bg-black border-black dark:bg-stone-950 dark:border-stone-700',
    swatch: 'bg-black border border-stone-600',
    light: 'bg-stone-200 dark:bg-black/60',
    text: 'text-black dark:text-stone-200',
    border: 'border-stone-300 dark:border-stone-700',
    ring: 'focus:ring-black/30 dark:focus:ring-white/30',
    checkText: 'text-white',
  },
  white: {
    solid: 'bg-white border-stone-400 dark:bg-white dark:border-white',
    swatch: 'bg-white border border-stone-300',
    light: 'bg-stone-100 dark:bg-white/15',
    text: 'text-black dark:text-white',
    border: 'border-stone-300 dark:border-white/30',
    ring: 'focus:ring-stone-400/40',
    checkText: 'text-black',
  },
};
const COLOR_KEYS = ['orange', 'red', 'green', 'black', 'white'];
const LEGACY_COLOR_MAP = {
  teal: 'orange',
  sand: 'orange',
  rose: 'red',
  sky: 'black',
  purple: 'white',
};
const normalizeColorKey = (key) => (COLORS[key] ? key : (LEGACY_COLOR_MAP[key] || 'orange'));
const getHabitColor = (key) => COLORS[normalizeColorKey(key)];

const CATEGORIES = ['Morning', 'Anytime', 'Evening'];

const QUOTES = [
  { text: "We are what we repeatedly do. Excellence, then, is not an act but a habit.", author: "Aristotle" },
  { text: "Successful people are simply those with successful habits.", author: "Brian Tracy" },
  { text: "Motivation is what gets you started. Habit is what keeps you going.", author: "Jim Ryun" },
  { text: "Chains of habit are too weak to be felt until they are too strong to be broken.", author: "Samuel Johnson" },
  { text: "Discipline equals freedom.", author: "Jocko Willink" },
  { text: "Small daily improvements lead to staggering long-term results.", author: "John C. Maxwell" },
  { text: "Habits are the compound interest of self-improvement.", author: "James Clear" },
  { text: "Every action you take is a vote for the person you wish to become.", author: "James Clear" },
];

const ACHIEVEMENTS = [
  { id: 'a1', title: 'Beginner', desc: 'Complete your first 10 habits', req: 10, icon: '🌟', color: 'orange' },
  { id: 'a2', title: 'Consistent', desc: 'Reach a 7-day streak', req: 7, isStreak: true, icon: '🔥', color: 'red' },
  { id: 'a3', title: 'Discipline Master', desc: 'Reach a 30-day streak', req: 30, isStreak: true, icon: '👑', color: 'black' },
  { id: 'a4', title: 'Fire Starter', desc: '100 total check-ins', req: 100, icon: '⚡', color: 'red' },
  { id: 'a5', title: 'Habit Machine', desc: '500 total check-ins', req: 500, icon: '🤖', color: 'orange' },
];

// ============================================================================
// UTILITIES
// ============================================================================
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function dateKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function getWeekDates() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - 3 + i);
    return d;
  });
}
const dayNamesShort = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function daysInMonth(year, month) { return new Date(year, month + 1, 0).getDate(); }
function getMonthDates(year, month) {
  const total = daysInMonth(year, month);
  return Array.from({ length: total }, (_, i) => new Date(year, month, i + 1));
}
function sanitizeInput(input) {
  return input.replace(/[<>&"']/g, (char) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#x27;'
  }[char]));
}

function getEntry(checkins, dKey, habitId) {
  const v = checkins[dKey]?.[habitId];
  if (!v) return { status: 'unchecked', note: '', value: 0 };
  if (v === true) return { status: 'checked', note: '', value: 1 };
  return { status: v.status || 'unchecked', note: v.note || '', value: v.value != null ? v.value : (v.status === 'checked' ? 1 : 0) };
}
function exportToCSVString(habits, checkins) {
  const dates = Object.keys(checkins).sort();
  const headers = ['Date', ...habits.map((h) => h.name)];
  const rows = dates.map((dK) => {
    const row = [dK];
    habits.forEach((h) => {
      const entry = getEntry(checkins, dK, h.id);
      row.push(entry.status === 'unchecked' ? '' : entry.status);
    });
    return row;
  });
  return [headers, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportToCSV(habits, checkins) {
  downloadFile(exportToCSVString(habits, checkins), `habit-tracker-${dateKey(new Date())}.csv`, 'text/csv');
}

// ============================================================================
// UI COMPONENTS
// ============================================================================

const ScrollSection = ({ children, id, className = '' }) => (
  <section id={id} className={`w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-12 ${className}`}>
    {children}
  </section>
);

const GlassCard = ({ children, className = '', hover = true }) => (
  <div className={`bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden ${hover ? 'transition-colors hover:border-stone-300 dark:hover:border-stone-700' : ''} ${className}`}>
    {children}
  </div>
);

const AnimatedNumber = ({ value }) => {
  return <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} key={value}>{value}</motion.span>;
};

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================

export default function HabitTracker() {
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'dark'; } catch { return 'dark'; }
  });
  const [viewMode, setViewMode] = useState('weekly');

  // Nav Expansion State
  const [isNavExpanded, setIsNavExpanded] = useState(false);

  // Modals & Forms (input states live inside isolated memoized modals so typing never re-renders the dashboard)
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [expandedHabitId, setExpandedHabitId] = useState(null);

  // Print State
  const [printMonth, setPrintMonth] = useState(() => new Date().getMonth());
  const printYear = useMemo(() => new Date().getFullYear(), []);

  // Admin State
  const [isAdmin, setIsAdmin] = useState(null);

  const [activeSection, setActiveSection] = useState('dashboard');

  // Authentication & Data Fetching
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        getDoc(doc(db, '_admins', currentUser.uid)).then(snap => {
          setIsAdmin(snap.exists());
        }).catch((err) => {
          if (err.code !== 'permission-denied') {
            console.error("Failed to check admin status:", err);
          }
          setIsAdmin(false);
        });
      } else {
        setIsAdmin(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const today = useMemo(() => new Date(), []);
  const year = today.getFullYear();
  const month = today.getMonth();
  const yearStartDate = useMemo(() => new Date(year, 0, 1), [year]);

  const {
    habits,
    checkins,
    profile,
    ready,
    error,
    getEntry: getEntryHook,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleCheckin,
    setCheckinNote,
    toggleRelapse,
    getDaysSinceLast,
    getStreak: getStreakHook,
    saveProfile,
  } = useFirestoreSync(user?.uid);

  const { skipPatterns, consistencyTrend, bestWorst, streakProjection, weeklySummary } = usePatternDetection(habits, checkins, today);

  const { webhooks, addWebhook, removeWebhook, testWebhook, lastResult, events, setLastResult } = useWebhooks();

  // Handle Theme Toggle (synchronously before paint so html.dark never desyncs)
  useLayoutEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try { localStorage.setItem('theme', theme); } catch {}
  }, [theme]);

  const toggleTheme = useCallback(() => {
    sound.play('toggle');
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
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
  }, [theme]);

  // Global delegated hover & click sound effects (single passive listener, zero React re-renders)
  useEffect(() => {
    const INTERACTIVE_SELECTOR = 'button:not(:disabled), a[href], select:not(:disabled), [role="button"]';
    let lastHoveredEl = null;

    const handlePointerOver = (e) => {
      if (e.pointerType === 'touch') return;
      const target = e.target?.closest?.(INTERACTIVE_SELECTOR);
      if (!target || target === lastHoveredEl) return;
      lastHoveredEl = target;
      if (target.dataset.sound === 'none') return;
      sound.play('hover');
    };

    const handlePointerOut = (e) => {
      if (!lastHoveredEl) return;
      if (!e.relatedTarget || !lastHoveredEl.contains(e.relatedTarget)) {
        lastHoveredEl = null;
      }
    };

    const handlePointerDown = (e) => {
      sound.unlock();
      const target = e.target?.closest?.(INTERACTIVE_SELECTOR);
      if (!target) return;
      const customSound = target.dataset.sound;
      if (customSound === 'none') return;
      sound.play(customSound || 'click');
    };

    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerout', handlePointerOut, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const nextId = entry.target.id;
          setActiveSection((prev) => (prev === nextId ? prev : nextId));
        }
      });
    }, { threshold: 0.3 });
    const sections = document.querySelectorAll('section[id]');
    sections.forEach(s => observer.observe(s));
    return () => observer.disconnect();
  }, [ready]);

  // Time & Greeting
  const [greeting, setGreeting] = useState(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good Morning';
    if (hour >= 12 && hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  });

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();
      const next = hour >= 5 && hour < 12 ? 'Good Morning' : hour >= 12 && hour < 18 ? 'Good Afternoon' : 'Good Evening';
      setGreeting((prev) => (prev === next ? prev : next));
    };
    const interval = setInterval(updateGreeting, 60000);
    return () => clearInterval(interval);
  }, []);

  // Memoized Dates & Logic
  const weekDates = useMemo(() => getWeekDates(), []);
  const todayKey = useMemo(() => dateKey(today), [today]);
  const monthDates = useMemo(() => getMonthDates(year, month), [year, month]);
  const daysElapsed = today.getDate();

  // Compute all habit streaks once in O(H * K) instead of repeatedly walking all dates
  const streaksByHabitId = useMemo(() => {
    const map = {};
    habits.forEach((h) => {
      map[h.id] = getStreakHook(h.id);
    });
    return map;
  }, [habits, getStreakHook]);

  const currentStreak = useMemo(
    () => habits.reduce((max, h) => Math.max(max, streaksByHabitId[h.id]?.current || 0), 0),
    [habits, streaksByHabitId]
  );
  const bestStreakEver = useMemo(
    () => habits.reduce((max, h) => Math.max(max, streaksByHabitId[h.id]?.longest || 0), 0),
    [habits, streaksByHabitId]
  );
  const totalCheckins = useMemo(() => {
    let total = 0;
    const keys = Object.keys(checkins);
    for (let i = 0; i < keys.length; i++) {
      const entries = checkins[keys[i]];
      if (!entries) continue;
      for (let j = 0; j < habits.length; j++) {
        const e = entries[habits[j].id];
        if (e && (e === true || e.status === 'checked')) total++;
      }
    }
    return total;
  }, [habits, checkins]);
  
  // XP & Level System
  const totalXP = totalCheckins * 10;
  const currentLevel = Math.floor(totalXP / 100) + 1;
  const xpToNext = 100 - (totalXP % 100);
  const xpProgress = (totalXP % 100);

  const monthlyCompleted = useMemo(() => {
    let count = 0;
    monthDates.forEach((d) => {
      if (d > today) return;
      const dk = dateKey(d);
      habits.forEach((h) => { if (getEntryHook(dk, h.id).status === 'checked') count++; });
    });
    return count;
  }, [monthDates, habits, today, getEntryHook]);

  const todayChecked = useMemo(
    () => habits.filter((h) => getEntryHook(todayKey, h.id).status === 'checked').length,
    [habits, getEntryHook, todayKey]
  );
  const totalHabits = habits.length;
  const pct = totalHabits === 0 ? 0 : Math.round((todayChecked / totalHabits) * 100);
  const monthlyTotalPossible = habits.length * daysElapsed;
  const monthlyRate = monthlyTotalPossible === 0 ? 0 : Math.round((monthlyCompleted / monthlyTotalPossible) * 100);

  const negativeHabits = useMemo(() => habits.filter((h) => h.type === 'negative'), [habits]);

  const bestStreakProjection = useMemo(
    () => streakProjection.find((p) => p.currentStreak === currentStreak) || null,
    [streakProjection, currentStreak]
  );

  const heatmapData = useMemo(() => {
    const map = {};
    const keys = Object.keys(checkins);
    for (let i = 0; i < keys.length; i++) {
      const dk = keys[i];
      const entries = checkins[dk];
      if (!entries) continue;
      let count = 0;
      for (let j = 0; j < habits.length; j++) {
        const e = entries[habits[j].id];
        if (e && (e === true || e.status === 'checked')) count++;
      }
      if (count > 0) map[dk] = count;
    }
    return map;
  }, [checkins, habits]);

  // Analytics Chart Data Preparation
  const weeklyData = useMemo(() => weekDates.map(d => {
    const k = dateKey(d);
    return {
      day: dayNamesShort[d.getDay()],
      count: habits.filter(h => getEntryHook(k, h.id).status === 'checked').length
    };
  }), [weekDates, habits, getEntryHook]);
  const maxWeeklyCount = useMemo(() => Math.max(...weeklyData.map(d => d.count), 1), [weeklyData]);

  // AI Insights generation (pattern-aware)
  const insights = useMemo(() => {
    const res = [];
    if (currentStreak > 3) res.push(`You're on fire! A ${currentStreak}-day streak is incredible. Keep the momentum going.`);
    if (bestWorst?.best && bestWorst.best.rate > 70) res.push(`${bestWorst.best.name} is your strongest — ${bestWorst.best.rate}% consistency this month.`);
    if (bestWorst?.worst && bestWorst.worst.rate < 40) res.push(`${bestWorst.worst.name} needs attention — only ${bestWorst.worst.rate}% consistency. Small steps!`);
    skipPatterns.forEach((p) => res.push(`You often skip "${p.habitName}" on ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][p.day]}s. Try setting a reminder.`));
    const declining = consistencyTrend.filter((t) => t.direction === 'down').slice(0, 2);
    declining.forEach((t) => res.push(`Your "${t.habitName}" consistency dropped ${t.change}% over the last month. Let's turn that around.`));
    const improving = consistencyTrend.filter((t) => t.direction === 'up').slice(0, 1);
    improving.forEach((t) => res.push(`Great improvement on "${t.habitName}" — up ${t.change}% in the last month!`));
    if (weeklySummary.rate >= 80) res.push(`This week: ${weeklySummary.rate}% complete. Outstanding consistency!`);
    else if (weeklySummary.rate >= 50) res.push(`This week: ${weeklySummary.rate}% complete. You're building momentum.`);
    else res.push(`This week: ${weeklySummary.rate}% complete. Every day is a fresh start.`);
    return res.slice(0, 5);
  }, [currentStreak, bestWorst, skipPatterns, consistencyTrend, weeklySummary]);

  // Actions
  const handleToggle = useCallback((habitId, dKey) => {
    toggleCheckin(habitId, dKey);
  }, [toggleCheckin]);

  const handleSetCheckinNote = useCallback((habitId, dKey) => {
    const current = getEntryHook(dKey, habitId);
    const note = window.prompt('Note for this check-in:', current.note || '');
    if (note === null) return;
    const sanitized = sanitizeInput(note.trim());
    if (sanitized.length > 500) { window.alert('Note is too long (max 500 characters).'); return; }
    setCheckinNote(habitId, dKey, sanitized);
  }, [getEntryHook, setCheckinNote]);

  const handleSaveHabit = useCallback((payload) => {
    sound.play('success');
    if (payload.id) {
      updateHabit(payload.id, {
        name: payload.name,
        icon: payload.icon,
        color: payload.color,
        category: payload.category,
      });
    } else {
      addHabit({
        name: sanitizeInput(payload.name),
        icon: payload.icon,
        color: payload.color,
        category: payload.category,
        type: 'binary',
      });
    }
    setEditingHabit(null);
    setShowAddForm(false);
  }, [addHabit, updateHabit]);

  const handleCloseHabitForm = useCallback(() => {
    setEditingHabit(null);
    setShowAddForm(false);
  }, []);

  const handleSaveProfile = useCallback((data) => {
    sound.play('success');
    saveProfile(data);
    setShowProfileForm(false);
  }, [saveProfile]);

  const handlePrint = useCallback((selectedMonth) => {
    setPrintMonth(selectedMonth);
    setShowPrintModal(false);
    setTimeout(() => window.print(), 150);
  }, []);

  const handleDeleteHabit = useCallback((id) => {
    sound.play('delete');
    deleteHabit(id);
  }, [deleteHabit]);

  // Navigation Links
  const navLinks = [
    { id: 'dashboard', icon: Activity, label: 'Dashboard' },
    { id: 'habits', icon: Check, label: 'Habits' },
    { id: 'analytics', icon: BarChart2, label: 'Analytics' },
    { id: 'achievements', icon: Trophy, label: 'Awards' },
  ];

  if (!user) return <LoginScreen theme={theme} onToggleTheme={toggleTheme} />;
  if (isAdmin && ready) return <AdminDashboard handleSignOut={() => signOut(auth)} />;
  if (error) return <ErrorScreen error={error} theme={theme} onRetry={() => window.location.reload()} />;
  if (!ready || isAdmin === null) return <LoadingScreen theme={theme} />;

  return (
    <>
      <div className="print:hidden relative min-h-screen font-sans text-stone-800 dark:text-stone-200 bg-transparent selection:bg-orange-500/30 overflow-x-hidden">
        <CinematicBackground theme={theme} />
        
        {/* Expandable Left Sidebar (now consistent across mobile & desktop) */}
        <nav className="fixed top-1/2 -translate-y-1/2 left-2 sm:left-4 md:left-6 z-50 flex items-start group">
          <GlassCard
            className={`flex flex-col items-start p-2 gap-1 rounded-[1.75rem] border-white/40 dark:border-white/10 transition-all duration-300 overflow-hidden ${
              isNavExpanded ? 'w-[170px] sm:w-[200px]' : 'w-[52px] sm:w-[68px] md:hover:w-[200px]'
            }`}
            hover={false}
          >
            {/* Theme Toggle Button — desktop only here; mobile uses the header button */}
            <button
              onClick={toggleTheme}
              data-sound="none"
              className="hidden md:flex p-3 rounded-2xl text-orange-500 hover:bg-stone-100/50 dark:hover:bg-stone-800/50 transition-all items-center shrink-0 w-full outline-none"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 shrink-0 mx-0" /> : <Moon className="w-5 h-5 shrink-0 mx-0" />}
              <span className={`whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 ${isNavExpanded ? 'ml-3 opacity-100 w-auto' : 'w-0 md:group-hover:opacity-100 md:group-hover:ml-3 md:group-hover:w-auto hidden md:block'}`}>
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </span>
            </button>

            {/* Divider (desktop only, sits under the theme toggle) */}
            <div className="hidden md:block bg-stone-200 dark:bg-stone-700 shrink-0 w-full h-px my-1" />

            {/* Nav Links */}
            {navLinks.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setIsNavExpanded(false)}
                className={`p-2.5 sm:p-3 rounded-2xl transition-all flex items-center shrink-0 w-full outline-none ${activeSection === link.id ? 'text-orange-600 bg-orange-50 dark:text-orange-400 dark:bg-orange-500/15 shadow-sm' : 'text-stone-500 hover:text-orange-600 dark:text-stone-400 dark:hover:text-orange-400 hover:bg-stone-100/50 dark:hover:bg-stone-800/50'}`}
              >
                <link.icon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mx-0" />
                <span className={`whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 ${isNavExpanded ? 'ml-3 opacity-100 w-auto' : 'w-0 md:group-hover:opacity-100 md:group-hover:ml-3 md:group-hover:w-auto hidden md:block'}`}>
                  {link.label}
                </span>
              </a>
            ))}

            {/* Divider */}
            <div className="bg-stone-200 dark:bg-stone-700 shrink-0 w-full h-px my-1" />

            {/* Sound Mute / Unmute Toggle */}
            <SidebarSoundButton isNavExpanded={isNavExpanded} />

            {/* Settings */}
            <button
              onClick={() => { setShowSettings(true); setIsNavExpanded(false); }}
              className="p-2.5 sm:p-3 rounded-2xl text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-white transition-all flex items-center shrink-0 w-full outline-none"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mx-0" />
              <span className={`whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 ${isNavExpanded ? 'ml-3 opacity-100 w-auto' : 'w-0 md:group-hover:opacity-100 md:group-hover:ml-3 md:group-hover:w-auto hidden md:block'}`}>
                Settings
              </span>
            </button>

            {/* Log Out */}
            <button
              onClick={() => signOut(auth)}
              className="p-2.5 sm:p-3 rounded-2xl text-red-600 dark:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all flex items-center shrink-0 w-full outline-none"
            >
              <LogOut className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mx-0" />
              <span className={`whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 ${isNavExpanded ? 'ml-3 opacity-100 w-auto' : 'w-0 md:group-hover:opacity-100 md:group-hover:ml-3 md:group-hover:w-auto hidden md:block'}`}>
                Log Out
              </span>
            </button>

            {/* Arrow to expand/collapse (mobile & tablet, since they lack hover) */}
            <button
              onClick={() => setIsNavExpanded(!isNavExpanded)}
              className="md:hidden p-2.5 rounded-2xl text-stone-400 hover:text-stone-800 dark:hover:text-white transition-colors shrink-0 w-full flex justify-center outline-none"
            >
              {isNavExpanded ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </GlassCard>
        </nav>

        {/* Main Content Wrapper */}
        <main className="ml-14 sm:ml-20 md:ml-24 pb-16 sm:pb-20 md:pb-24 pt-6 sm:pt-8 md:pt-10">
          
          {/* Top Header */}
          <header className="max-w-6xl mx-auto px-3 sm:px-6 md:px-8 mb-8 sm:mb-12 flex justify-end items-center">
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Small top theme toggle — mobile only, desktop keeps the sidebar toggle */}
              <button
                onClick={toggleTheme}
                data-sound="none"
                className="md:hidden p-2 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button onClick={() => setShowProfileForm(true)} className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm hover:bg-stone-200 dark:hover:bg-stone-800 transition-colors group">
                {!profile.name ? (
                  <>
                    <ArrowRight className="w-5 h-5 text-red-500" />
                    <span className="font-bold text-sm text-stone-700 dark:text-stone-200">Add details</span>
                  </>
                ) : (
                  <>
                    <User className="w-4 h-4 text-stone-500 group-hover:text-stone-700 dark:text-stone-400 dark:group-hover:text-stone-200 transition-colors sm:hidden" />
                    <span className="font-bold text-sm text-stone-700 dark:text-stone-200 hidden sm:block">View/edit your info</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* 1. HERO SECTION */}
          <ScrollSection id="dashboard" className="pt-0">
            <div className="flex flex-col lg:flex-row gap-8 items-center">
              <div className="flex-1 space-y-6">
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm">
                  <span className="text-sm font-medium">{today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                </motion.div>
                
                <div>
                  <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-stone-900 dark:text-white leading-tight">
                    {greeting}, <br/><span className="text-orange-500">{profile.name?.split(' ')[0] || 'Explorer'}</span>.
                  </h1>
                  <p className="text-sm sm:text-base md:text-lg text-stone-500 dark:text-stone-400 mt-3 sm:mt-4 max-w-xl leading-relaxed">
                    You have <strong className="text-stone-800 dark:text-stone-200">{totalHabits - todayChecked} habits</strong> remaining today. Keep building the life you want.
                  </p>
                </div>

                <div className="flex gap-4 pt-2 sm:pt-4">
                  <button onClick={() => document.getElementById('habits').scrollIntoView({ behavior: 'smooth' })} className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-sm sm:text-base font-semibold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center">
                    Start Check-ins
                  </button>
                </div>
              </div>

              {/* Progress Ring Hero */}
              <div className="relative w-48 h-48 sm:w-64 sm:h-64 md:w-72 md:h-72 shrink-0 flex items-center justify-center">
                <div className="absolute inset-2 bg-orange-500/10 rounded-full pointer-events-none" />
                <div className="absolute inset-4 flex flex-col items-center justify-center z-10">
                  <svg className="w-full h-full absolute inset-0 -rotate-90" viewBox="0 0 132 132">
                    <circle cx="66" cy="66" r="54" fill="none" stroke="currentColor" className="text-stone-200 dark:text-stone-800" strokeWidth="6" />
                    <motion.circle
                      cx="66" cy="66" r="54" fill="none"
                      className="stroke-orange-500"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={339.29}
                      initial={{ strokeDashoffset: 339.29 }}
                      animate={{ strokeDashoffset: 339.29 - (pct / 100) * 339.29 }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </svg>
                  <div className="text-center relative z-20">
                    <span className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tighter text-black dark:text-white">
                      <AnimatedNumber value={pct} />%
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-stone-500 dark:text-stone-400 mt-1 uppercase tracking-widest">Today's Goal</p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollSection>

          {/* 2. QUICK ACTIONS & LEVEL SYSTEM */}
          <ScrollSection>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {/* Level Card */}
              <GlassCard className="col-span-1 md:col-span-2 p-4 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                <div className="flex-1 w-full">
                  <div className="flex justify-between items-end mb-2">
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">Current Level</p>
                      <h3 className="text-lg sm:text-2xl font-bold">Level {currentLevel}</h3>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-stone-500">{xpToNext} XP to next</p>
                  </div>
                  <div className="h-2.5 sm:h-3 w-full bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} whileInView={{ width: `${xpProgress}%` }} viewport={{ once: true }} transition={{ duration: 0.7 }} className="h-full rounded-full bg-orange-500" />
                  </div>
                </div>
              </GlassCard>

              {/* Action Buttons */}
              <div className="flex flex-row lg:flex-col items-center lg:items-end justify-center gap-3 shrink-0">
                <button onClick={() => { setEditingHabit(null); setShowAddForm(true); }} className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-orange-600 text-white font-bold hover:bg-orange-700 shadow-sm shadow-orange-500/20 transition-colors flex items-center justify-center gap-2 w-full lg:w-auto">
                  <Plus className="w-4 h-4" /> Add Habit
                </button>
                <button onClick={() => setShowPrintModal(true)} className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 font-bold hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors shadow-sm flex items-center justify-center gap-2 w-full lg:w-auto">
                  <Printer className="w-4 h-4" /> Print
                </button>
              </div>
            </div>
          </ScrollSection>

          {/* 3. PREMIUM STATISTICS */}
          <ScrollSection>
            <h2 className="text-lg sm:text-2xl font-bold mb-4 sm:mb-6 flex items-center gap-2"><Activity className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" /> Performance Metrics</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <StatCard icon={Check} label="Total Check-ins" value={totalCheckins} sub="Lifetime" color="orange" />
              <StatCard icon={Flame} label="Current Streak" value={`${currentStreak}d`} sub="Keep going!" color="red" />
              <StatCard icon={Award} label="Best Streak" value={`${bestStreakEver}d`} sub="All-time record" color="black" />
              <StatCard icon={Target} label="Monthly Rate" value={`${monthlyRate}%`} sub={`${monthlyCompleted} completions`} color="white" />
            </div>
          </ScrollSection>

          {/* 4. HABITS TRACKER (WEEKLY/MONTHLY) */}
          <ScrollSection id="habits">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
              <h2 className="text-xl sm:text-3xl font-bold tracking-tight">Your Habits</h2>
              <div className="flex bg-stone-100 dark:bg-stone-900 p-1 rounded-lg border border-stone-200 dark:border-stone-800">
                <button data-sound="toggle" onClick={() => setViewMode('weekly')} className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${viewMode === 'weekly' ? 'bg-white dark:bg-stone-800 shadow-sm text-orange-600 dark:text-orange-400' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'}`}>Weekly</button>
                <button data-sound="toggle" onClick={() => setViewMode('monthly')} className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${viewMode === 'monthly' ? 'bg-white dark:bg-stone-800 shadow-sm text-orange-600 dark:text-orange-400' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'}`}>Monthly</button>
              </div>
            </div>

            <GlassCard className="p-2 sm:p-6">
              {viewMode === 'weekly' && (
                <div className="space-y-8">
                  {/* Weekly Header */}
                  <div className="flex items-center mb-2 px-1 sm:px-2">
                    <div className="w-28 sm:w-56 md:w-64 shrink-0" />
                    {weekDates.map((d, i) => {
                      const isToday = dateKey(d) === todayKey;
                      return (
                        <div key={i} className="flex-1 text-center">
                          <div className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest ${isToday ? 'text-orange-600 dark:text-orange-400' : 'text-stone-400 dark:text-stone-500'}`}>{dayNamesShort[d.getDay()]}</div>
                          <div className={`text-sm sm:text-lg mt-1 font-medium ${isToday ? 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/20 w-6 h-6 sm:w-8 sm:h-8 mx-auto rounded-full flex items-center justify-center' : 'text-stone-500 dark:text-stone-400'}`}>{d.getDate()}</div>
                        </div>
                      );
                    })}
                  </div>

                  {CATEGORIES.map(cat => {
                    const catHabits = habits.filter(h => (h.category || 'Anytime') === cat);
                    if (catHabits.length === 0) return null;
                    return (
                      <div key={cat} className="space-y-3">
                        <p className="text-xs font-bold uppercase tracking-widest text-stone-400 ml-4">{cat}</p>
                        {catHabits.map(habit => {
                          const Icon = ICONS[habit.icon] || Footprints;
                          const color = getHabitColor(habit.color);
                          const streak = streaksByHabitId[habit.id]?.current || 0;
                          const isExpanded = expandedHabitId === habit.id;
                          return (
                            <div key={habit.id}>
                              <div className="flex items-center bg-white/60 dark:bg-stone-800/50 hover:bg-white dark:hover:bg-stone-800 rounded-2xl p-2 sm:p-3 transition-colors border border-transparent hover:border-stone-200 dark:hover:border-stone-700 group shadow-sm">
                                <div className="relative w-28 sm:w-56 md:w-64 shrink-0 flex items-center gap-2 sm:gap-3 pr-2">
                                  <div className={`w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl ${color.light} flex items-center justify-center shrink-0`}>
                                    <Icon className={`w-3.5 h-3.5 sm:w-5 sm:h-5 ${color.text}`} />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <button onClick={() => setExpandedHabitId(isExpanded ? null : habit.id)} className="text-left w-full">
                                      <p className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100 leading-snug break-words">{habit.name}</p>
                                      <div className="hidden sm:flex items-center gap-2 mt-0.5">
                                        {streak > 0 && <span className="text-[10px] font-semibold text-orange-500 flex items-center gap-0.5 bg-orange-50 dark:bg-orange-900/30 px-1.5 py-0.5 rounded">{streak} Day Streak</span>}
                                      </div>
                                    </button>
                                  </div>
                                  <div className="hidden sm:flex items-center gap-1 absolute right-1 top-1/2 -translate-y-1/2 bg-white/95 dark:bg-stone-800/95 border border-stone-200 dark:border-stone-700 rounded-xl px-1 py-0.5 shadow-sm opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity">
                                    <button onClick={() => { setEditingHabit(habit); setShowAddForm(true); }} aria-label="Edit habit" className="p-1.5 text-stone-500 hover:text-orange-500 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-700"><Edit3 className="w-3.5 h-3.5" /></button>
                                    <button data-sound="none" onClick={() => handleDeleteHabit(habit.id)} aria-label="Delete habit" className="p-1.5 text-stone-500 hover:text-red-500 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-700"><Trash2 className="w-3.5 h-3.5" /></button>
                                  </div>
                                </div>

                                {weekDates.map((d, i) => {
                                  const k = dateKey(d);
                                  const entry = getEntry(checkins, k, habit.id);
                                  return (
                                    <div key={i} className="flex-1 flex justify-center relative">
                                      {habit.type === 'quantitative' ? (
                                        <QuantitativeCheckinCell
                                          value={entry.value || 0}
                                          target={habit.target || 1}
                                          unit={habit.unit || ''}
                                          color={color}
                                          isFuture={k > todayKey}
                                          disabled={k !== todayKey}
                                          onIncrement={() => toggleCheckin(habit.id, k, { status: 'checked', value: Math.min((entry.value || 0) + 1, habit.target || 1) })}
                                          onDecrement={() => toggleCheckin(habit.id, k, { status: 'checked', value: Math.max((entry.value || 0) - 1, 0) })}
                                          onSetValue={(v) => toggleCheckin(habit.id, k, { status: 'checked', value: v })}
                                        />
                                      ) : (
                                        <PremiumCheckinCell status={entry.status} note={entry.note} color={color} isFuture={k > todayKey} isLocked={k !== todayKey} onToggle={() => handleToggle(habit.id, k)} onNote={() => handleSetCheckinNote(habit.id, k)} />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Expandable Trend Chart */}
                              <AnimatePresence>
                                {isExpanded && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="overflow-hidden pl-28 sm:pl-56 md:pl-64 pr-2 sm:pr-3 pb-2"
                                  >
                                    <HabitTrendMiniChart
                                      habitId={habit.id}
                                      checkins={checkins}
                                      days={28}
                                      colorKey={habit.color}
                                    />
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Monthly View (Compact Matrix) */}
              {viewMode === 'monthly' && (
                 <div className="overflow-x-auto pb-4">
                  <div className="min-w-max">
                    <div className="flex mb-4">
                      <div className="w-44 sm:w-52 shrink-0" />
                      {monthDates.map(d => (
                        <div key={d.getDate()} className={`w-7 text-center text-[10px] font-bold ${dateKey(d) === todayKey ? 'text-orange-500' : 'text-stone-400'}`}>{d.getDate()}</div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      {habits.map(habit => {
                        const Icon = ICONS[habit.icon] || Footprints;
                        const color = getHabitColor(habit.color);
                        return (
                          <div key={habit.id} className="flex items-center hover:bg-white/50 dark:hover:bg-stone-800/50 p-1 rounded-xl transition-colors">
                            <div className="w-44 sm:w-52 shrink-0 flex items-center gap-2 pr-2">
                              <Icon className={`w-4 h-4 shrink-0 ${color.text}`} />
                              <span className="text-xs font-semibold leading-snug break-words">{habit.name}</span>
                            </div>
                            {monthDates.map(d => {
                              const k = dateKey(d);
                              const entry = getEntry(checkins, k, habit.id);
                              return (
                                <div key={k} className="w-7 flex justify-center">
                                  <button data-sound="none" onClick={() => { if(k <= todayKey) { sound.play(entry.status === 'unchecked' ? 'checkin' : 'uncheck'); handleToggle(habit.id, k); } }} disabled={k > todayKey} className={`w-5 h-5 rounded-md border transition-all ${k > todayKey ? 'border-transparent bg-stone-100/50 dark:bg-stone-800/30' : entry.status === 'checked' ? `${color.solid} scale-110 shadow-sm` : entry.status === 'skipped' ? 'border-dashed border-stone-300 bg-stone-100 dark:border-stone-600 dark:bg-stone-800' : 'border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900 hover:border-stone-400'}`} />
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                 </div>
              )}
            </GlassCard>
          </ScrollSection>

          {/* 5. VICES — HABITS TO BREAK */}
          {negativeHabits.length > 0 && (
            <ScrollSection id="vices" className="perf-section">
              <h2 className="text-lg sm:text-2xl font-bold mb-4 sm:mb-6">Vices</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {negativeHabits.map(habit => {
                  const color = getHabitColor(habit.color || 'red');
                  const daysSince = getDaysSinceLast(habit.id, 'relapse');
                  const streakInfo = streaksByHabitId[habit.id];
                  return (
                    <NegativeHabitCard
                      key={habit.id}
                      habit={habit}
                      color={color}
                      daysSinceLast={daysSince != null ? daysSince : 0}
                      longestStreak={streakInfo?.longest || 0}
                      onRelapse={() => toggleRelapse(habit.id, todayKey)}
                    />
                  );
                })}
              </div>
            </ScrollSection>
          )}

          {/* 6. ANALYTICS DASHBOARD */}
          <ScrollSection id="analytics" className="perf-section">
            <h2 className="text-lg sm:text-2xl font-bold mb-4 sm:mb-6 flex items-center gap-2 -ml-1"><BarChart2 className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" /> Analytics</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {/* Weekly Bar Chart */}
              <GlassCard className="p-4 sm:p-6 h-64 sm:h-80 flex flex-col">
                <h3 className="text-xs sm:text-sm font-bold text-stone-500 uppercase tracking-widest mb-4 sm:mb-6">This Week's Activity</h3>
                <div className="flex-1 flex items-end justify-between gap-1.5 sm:gap-2 px-1 sm:px-2">
                  {weeklyData.map((d, i) => (
                    <div key={i} className="flex flex-col items-center gap-2 sm:gap-3 w-full group relative">
                      <div className="absolute -top-8 bg-stone-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">{d.count}</div>
                      <div className="w-full bg-stone-100 dark:bg-stone-800 rounded-t-xl overflow-hidden relative flex items-end justify-center" style={{ height: '130px' }}>
                         <motion.div initial={{ height: 0 }} whileInView={{ height: `${maxWeeklyCount > 0 ? (d.count / maxWeeklyCount) * 100 : 0}%` }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.05 }} className="w-full bg-orange-500 rounded-t-xl" />
                      </div>
                      <span className="text-[10px] sm:text-xs font-semibold text-stone-500">{d.day}</span>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Insights Component */}
              <GlassCard className="p-4 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-stone-500 uppercase tracking-widest mb-4 sm:mb-6 flex items-center gap-2"><Sparkles className="w-4 h-4 text-orange-500"/> AI Insights</h3>
                  <div className="space-y-3 sm:space-y-4">
                    {insights.map((insight, idx) => (
                      <motion.div initial={{ opacity: 0, x: 12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.3, delay: idx * 0.08 }} key={idx} className="flex gap-2.5 sm:gap-3 items-start bg-white/50 dark:bg-stone-800/50 p-3 sm:p-4 rounded-2xl border border-white/50 dark:border-white/5 shadow-sm">
                        <div className="w-2 h-2 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                        <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 font-medium leading-relaxed">{insight}</p>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </GlassCard>

              {/* Streak Projection */}
              <GlassCard className="p-4 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-stone-500 uppercase tracking-widest mb-4 sm:mb-6 flex items-center gap-2"><Target className="w-4 h-4 text-red-500"/> Milestones</h3>
                  <ProjectedStreak
                    currentStreak={currentStreak}
                    avgRate={bestStreakProjection?.avgRate || 0}
                    nextMilestones={bestStreakProjection?.nextMilestones || []}
                  />
                </div>
              </GlassCard>
            </div>

            {/* Habit Trend Mini-Charts */}
            <div className="mt-4 sm:mt-6">
              <GlassCard className="p-4 sm:p-6">
                <h3 className="text-xs sm:text-sm font-bold text-stone-500 uppercase tracking-widest mb-4 sm:mb-6 flex items-center gap-2"><Activity className="w-4 h-4 text-orange-500"/> Activity Heatmap</h3>
                <ContributionHeatmap
                  data={heatmapData}
                  startDate={yearStartDate}
                  endDate={today}
                  maxCount={habits.length}
                  emptyMessage="No activity recorded this year"
                />
              </GlassCard>
            </div>
          </ScrollSection>

          {/* 7. ACHIEVEMENTS */}
          <ScrollSection id="achievements" className="perf-section">
            <h2 className="text-lg sm:text-2xl font-bold mb-4 sm:mb-6">Achievements</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {ACHIEVEMENTS.map(ach => {
                const isUnlocked = ach.isStreak ? bestStreakEver >= ach.req : totalCheckins >= ach.req;
                const progress = ach.isStreak ? bestStreakEver : totalCheckins;
                const achPct = Math.min((progress / ach.req) * 100, 100);
                const color = getHabitColor(ach.color);

                return (
                  <GlassCard key={ach.id} hover={false} className={`p-3 sm:p-5 relative overflow-hidden flex flex-col items-center text-center transition-colors duration-300 ${isUnlocked ? 'border-orange-400/60 dark:border-orange-500/40' : 'opacity-70 grayscale-[0.5]'}`}>
                    {isUnlocked && <div className={`absolute inset-0 ${color.solid} opacity-[0.05]`} />}
                    <div className={`w-11 h-11 sm:w-16 sm:h-16 rounded-full mb-2 sm:mb-3 flex items-center justify-center text-lg sm:text-3xl shadow-inner relative z-10 ${isUnlocked ? color.light : 'bg-stone-100 dark:bg-stone-800'}`}>
                      {ach.icon}
                    </div>
                    <h4 className={`font-bold text-xs sm:text-sm mb-1 ${isUnlocked ? 'text-stone-900 dark:text-white' : 'text-stone-500'}`}>{ach.title}</h4>
                    <p className="text-[9px] sm:text-[10px] text-stone-500 font-medium mb-3 sm:mb-4 h-7 sm:h-8">{ach.desc}</p>
                    <div className="w-full bg-stone-200 dark:bg-stone-800 h-1.5 rounded-full overflow-hidden mt-auto">
                      <motion.div initial={{ width: 0 }} whileInView={{ width: `${achPct}%` }} viewport={{ once: true }} transition={{ duration: 0.5 }} className={`h-full ${isUnlocked ? color.solid : 'bg-stone-400'}`} />
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          </ScrollSection>

          {/* 8. ACCOUNTABILITY & SOCIAL */}
          <ScrollSection id="accountability" className="perf-section">
            <h2 className="text-lg sm:text-2xl font-bold mb-4 sm:mb-6 flex items-center gap-2"><Shield className="w-5 h-5 sm:w-6 sm:h-6 text-red-500" /> Accountability</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <GlassCard className="p-4 sm:p-6 md:col-span-2">
                <AccountabilityScore habits={habits} checkins={checkins} today={today} />
              </GlassCard>
              <GlassCard className="p-4 sm:p-6">
                <WeeklyChallenge habits={habits} checkins={checkins} weekDates={weekDates} todayKey={todayKey} />
              </GlassCard>
              <GlassCard className="p-4 sm:p-6 md:col-span-3">
                <h3 className="text-xs sm:text-sm font-bold text-stone-500 uppercase tracking-widest mb-4 flex items-center gap-2"><Share2 className="w-4 h-4 text-orange-500"/> Share Progress</h3>
                <ShareCard habits={habits} checkins={checkins} profile={profile} weeklySummary={weeklySummary} currentStreak={currentStreak} totalCheckins={totalCheckins} />
              </GlassCard>
            </div>
          </ScrollSection>

          {/* MOTIVATIONAL QUOTE (isolated timer so 8s rotation never re-renders the dashboard) */}
          <ScrollSection className="perf-section">
            <MotivationalQuote />
          </ScrollSection>

          {/* FOOTER */}
          <footer className="max-w-6xl mx-auto px-4 py-12 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm font-medium text-stone-500">
            <div className="flex items-center gap-2">
              <img src="https://res.cloudinary.com/dy1wk6svu/image/upload/f_auto,q_auto/bg_hou2cp" alt="logo" width="24" height="24" loading="lazy" className="w-6 h-6 rounded object-contain grayscale opacity-60" />
              <span>© {new Date().getFullYear()} M Yousaf</span>
            </div>
            <p className="flex items-center gap-1">Made with <Heart className="w-4 h-4 text-red-500" /> & Discipline</p>
            <div className="flex gap-4 items-center">
              <a href="https://github.com/uusaff" target="_blank" rel="noopener noreferrer" className="hover:text-stone-800 dark:hover:text-white transition-colors">GitHub</a>
              <button onClick={() => exportToCSV(habits, checkins)} className="hover:text-stone-800 dark:hover:text-white transition-colors">Export Data</button>
              
              {/* Added Logout Button to Footer */}
              <div className="w-1 h-1 rounded-full bg-stone-300 dark:bg-stone-700 hidden sm:block" />
              <button 
                onClick={() => signOut(auth)} 
                className="text-red-600 hover:text-red-700 dark:text-red-500 dark:hover:text-red-400 font-bold transition-colors flex items-center gap-1"
              >
                Log Out
              </button>
            </div>
          </footer>

        </main>

        {/* =======================================================================
            MODALS & OVERLAYS 
            ======================================================================= */}
        
        {/* Settings Modal (Simplified since Theme is moved to nav) */}
        <AnimatePresence>
          {showSettings && (
            <ModalOverlay onClose={() => setShowSettings(false)}>
              <div className="p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><Settings className="w-5 h-5"/> Settings</h3>
                <div className="space-y-6">

                  {/* Webhook Configurations */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-3 flex items-center gap-1.5"><Webhook className="w-3.5 h-3.5"/> Webhooks</h4>
                    <WebhookSettings webhooks={webhooks} addWebhook={addWebhook} removeWebhook={removeWebhook} testWebhook={testWebhook} events={events} lastResult={lastResult} setLastResult={setLastResult} />
                  </div>

                  <hr className="border-stone-200 dark:border-stone-700" />

                  {/* Data Export */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-3 flex items-center gap-1.5">Export Data</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => { downloadFile(exportToJSON(habits, checkins, profile), 'habit-tracker-export.json', 'application/json'); }} className="py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors">
                        JSON
                      </button>
                      <button onClick={() => { const csv = exportToCSVString(habits, checkins); downloadFile(csv, `habits-${dateKey(today)}.csv`, 'text/csv'); }} className="py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors">
                        CSV
                      </button>
                      <button onClick={() => { downloadFile(exportToICS(habits, checkins), 'habits.ics', 'text/calendar'); }} className="py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors col-span-2">
                        Calendar (.ics)
                      </button>
                    </div>
                  </div>

                  <hr className="border-stone-200 dark:border-stone-700" />

                  {/* Account */}
                  <div className="pt-2">
                    <button onClick={() => { signOut(auth); setShowSettings(false); }} className="w-full py-3 bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 rounded-xl font-bold transition-colors flex items-center justify-center gap-2">
                      <LogOut className="w-4 h-4" /> Sign Out from Device
                    </button>
                  </div>
                </div>
              </div>
            </ModalOverlay>
          )}
        </AnimatePresence>

        {/* Add/Edit Habit Modal (isolated form state for 0ms typing latency) */}
        <AnimatePresence>
          {showAddForm && (
            <HabitFormModal
              initialHabit={editingHabit}
              onClose={handleCloseHabitForm}
              onSave={handleSaveHabit}
            />
          )}
        </AnimatePresence>

        {/* Profile Modal (isolated form state for 0ms typing latency) */}
        <AnimatePresence>
          {showProfileForm && (
            <ProfileFormModal
              profile={profile}
              onClose={() => setShowProfileForm(false)}
              onSave={handleSaveProfile}
            />
          )}
        </AnimatePresence>

        {/* Print Modal */}
        <AnimatePresence>
          {showPrintModal && (
            <PrintModal
              initialMonth={printMonth}
              onClose={() => setShowPrintModal(false)}
              onPrint={handlePrint}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Hidden Print View */}
      <PrintView habits={habits} year={printYear} month={printMonth} />
    </>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const SidebarSoundButton = React.memo(function SidebarSoundButton({ isNavExpanded }) {
  const { isMuted, toggleMute } = useSound();
  return (
    <button
      onClick={toggleMute}
      aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
      aria-pressed={isMuted}
      data-sound="none"
      className="p-2.5 sm:p-3 rounded-2xl text-stone-500 hover:text-orange-600 dark:text-stone-400 dark:hover:text-orange-400 hover:bg-stone-100/50 dark:hover:bg-stone-800/50 transition-colors flex items-center shrink-0 w-full outline-none"
    >
      {isMuted ? (
        <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mx-0 text-stone-400" />
      ) : (
        <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mx-0 text-orange-500" />
      )}
      <span className={`whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 ${isNavExpanded ? 'ml-3 opacity-100 w-auto' : 'w-0 md:group-hover:opacity-100 md:group-hover:ml-3 md:group-hover:w-auto hidden md:block'}`}>
        {isMuted ? 'Unmute' : 'Mute Sound'}
      </span>
    </button>
  );
});

const MotivationalQuote = React.memo(function MotivationalQuote() {
  const [quoteIndex, setQuoteIndex] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setQuoteIndex((i) => (i + 1) % QUOTES.length), 8000);
    return () => clearInterval(interval);
  }, []);

  return (
    <GlassCard className="max-w-3xl mx-auto p-6 pt-12 sm:p-12 text-center relative overflow-hidden border-t-4 border-t-orange-500">
      <QuoteIcon className="w-7 h-7 sm:w-12 sm:h-12 text-orange-500/20 absolute top-3 left-3 sm:top-4 sm:left-4 z-0 pointer-events-none" />
      <AnimatePresence mode="wait">
        <motion.div key={quoteIndex} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }} className="relative z-10">
          <p className="text-base sm:text-2xl font-serif text-stone-800 dark:text-stone-200 italic leading-relaxed mb-4 sm:mb-6">"{QUOTES[quoteIndex].text}"</p>
          <p className="font-bold text-xs sm:text-sm uppercase tracking-widest text-orange-600 dark:text-orange-400">— {QUOTES[quoteIndex].author}</p>
        </motion.div>
      </AnimatePresence>
    </GlassCard>
  );
});

const HabitFormModal = React.memo(function HabitFormModal({ initialHabit, onClose, onSave }) {
  const [name, setName] = useState(initialHabit?.name || '');
  const [icon, setIcon] = useState(initialHabit?.icon || 'Footprints');
  const [color, setColor] = useState(initialHabit ? normalizeColorKey(initialHabit.color) : 'orange');
  const [category, setCategory] = useState(initialHabit?.category || 'Anytime');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ id: initialHabit?.id || null, name: name.trim(), icon, color, category });
  };

  return (
    <ModalOverlay onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 w-full max-w-md">
        <h3 className="text-xl font-bold mb-6">{initialHabit ? 'Edit Habit' : 'New Habit'}</h3>
        <div className="space-y-4">
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="E.g. Read 10 pages" className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 focus:ring-2 focus:ring-orange-500 outline-none text-stone-800 dark:text-white font-medium placeholder:text-stone-400" />
          
          <div>
            <label className="text-xs font-bold text-stone-500 mb-2 block uppercase tracking-wider">Icon</label>
            <div className="flex flex-wrap gap-2">
              {ICON_KEYS.map((key) => {
                const Icon = ICONS[key];
                return (
                  <button type="button" key={key} onClick={() => setIcon(key)} className={`p-3 rounded-xl border transition-colors ${icon === key ? 'bg-orange-500 border-orange-500 text-white shadow-md' : 'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-500 hover:border-stone-300'}`}>
                    <Icon className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-500 mb-2 block uppercase tracking-wider">Color</label>
            <div className="flex gap-3">
              {COLOR_KEYS.map((key) => (
                <button type="button" key={key} aria-label={key} onClick={() => setColor(key)} className={`w-8 h-8 rounded-full ${COLORS[key].swatch} transition-transform ${color === key ? 'ring-4 ring-offset-2 dark:ring-offset-stone-900 ring-orange-500 scale-110' : 'hover:scale-110'}`} />
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-500 mb-2 block uppercase tracking-wider">Time of Day</label>
            <div className="flex gap-2">
              {CATEGORIES.map((cat) => (
                <button type="button" key={cat} onClick={() => setCategory(cat)} className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-colors ${category === cat ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-transparent shadow' : 'bg-white dark:bg-stone-800 text-stone-500 border-stone-200 dark:border-stone-700'}`}>{cat}</button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-stone-200 dark:border-stone-800">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-semibold text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors">Cancel</button>
            <button type="submit" className="px-6 py-2.5 rounded-xl font-bold text-white bg-orange-600 hover:bg-orange-700 shadow-lg shadow-orange-500/25 transition-colors">Save Habit</button>
          </div>
        </div>
      </form>
    </ModalOverlay>
  );
});

const ProfileFormModal = React.memo(function ProfileFormModal({ profile, onClose, onSave }) {
  const [name, setName] = useState(profile?.name || '');
  const [age, setAge] = useState(profile?.age || '');
  const [weight, setWeight] = useState(profile?.weight || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ name: name.trim(), age: Number(age), weight: Number(weight) });
  };

  return (
    <ModalOverlay onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 w-full max-w-sm">
        <h3 className="text-xl font-bold mb-6">Your Profile</h3>
        <div className="space-y-4">
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Name" className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 outline-none" />
          <div className="grid grid-cols-2 gap-4">
            <input type="number" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 outline-none" />
            <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight (kg)" className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 outline-none" />
          </div>
          <button type="submit" className="w-full py-3 bg-stone-900 dark:bg-white text-white dark:text-stone-900 rounded-xl font-bold mt-4">Save Changes</button>
        </div>
      </form>
    </ModalOverlay>
  );
});

const PrintModal = React.memo(function PrintModal({ initialMonth, onClose, onPrint }) {
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  return (
    <ModalOverlay onClose={onClose}>
      <div className="p-6 w-full max-w-sm">
        <h3 className="text-xl font-bold mb-4">Print Journal</h3>
        <p className="text-sm text-stone-500 mb-6">Generate a beautiful PDF or physical sheet to track manually.</p>
        <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 outline-none mb-6 font-semibold">
          {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => (
            <option key={m} value={i}>{m}</option>
          ))}
        </select>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-stone-500 font-semibold">Cancel</button>
          <button onClick={() => onPrint(selectedMonth)} className="px-6 py-2 bg-stone-900 dark:bg-white text-white dark:text-stone-900 rounded-xl font-bold">Print Now</button>
        </div>
      </div>
    </ModalOverlay>
  );
});

const StatCard = React.memo(function StatCard({ icon: Icon, label, value, sub, color }) {
  const c = getHabitColor(color);
  return (
    <GlassCard className="p-3 sm:p-5 flex flex-col justify-between h-full" hover={true}>
      <div className="flex items-start justify-between mb-2 sm:mb-4">
        <div className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl ${c.light} flex items-center justify-center`}>
          <Icon className={`w-4 h-4 sm:w-6 sm:h-6 ${c.text}`} />
        </div>
      </div>
      <div>
        <h4 className="text-xl sm:text-3xl font-black text-stone-900 dark:text-white tracking-tight">{value}</h4>
        <p className="text-[11px] sm:text-sm font-bold text-stone-500 uppercase tracking-wider mt-1">{label}</p>
        {sub && <p className="text-[10px] sm:text-xs text-stone-400 font-medium mt-1">{sub}</p>}
      </div>
    </GlassCard>
  );
});

const PremiumCheckinCell = React.memo(function PremiumCheckinCell({ status, note, color, isFuture, isLocked, onToggle, onNote }) {
  const [showXp, setShowXp] = useState(false);
  const timerRef = useRef(null);
  const disabled = isFuture || isLocked;

  const handleToggle = () => {
    if (disabled) return;
    if (status === 'unchecked') {
      sound.play('checkin');
      setShowXp(true);
      setTimeout(() => setShowXp(false), 1000);
    } else if (status !== 'checked') {
      sound.play('uncheck');
    } else {
      sound.play('uncheck');
    }
    onToggle();
  };

  const start = () => { if (!disabled) timerRef.current = setTimeout(() => onNote(), 500); };
  const cancel = () => clearTimeout(timerRef.current);

  let visual = 'bg-stone-100 dark:bg-stone-800 border-transparent text-transparent';
  if (!disabled) visual = 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:border-stone-400 hover:shadow-sm cursor-pointer';
  if (status === 'checked') visual = `${color.solid} ${color.checkText || 'text-white'} shadow-inner scale-[1.05]`;
  else if (status === 'skipped') visual = 'border-2 border-dashed border-stone-300 dark:border-stone-600 bg-stone-50 dark:bg-stone-800/50 text-stone-400';
  else if (isFuture) visual = 'bg-transparent border-none opacity-20';

  return (
    <div className="relative">
      <AnimatePresence>
        {showXp && (
           <motion.div initial={{ opacity: 1, y: 0, scale: 0.5 }} animate={{ opacity: 0, y: -30, scale: 1.2 }} exit={{ opacity: 0 }} className="absolute -top-4 left-1/2 -translate-x-1/2 text-xs font-black text-orange-500 drop-shadow-md z-50 whitespace-nowrap pointer-events-none">
             +10 XP
           </motion.div>
        )}
      </AnimatePresence>
      <button
        disabled={disabled} data-sound="none" onClick={handleToggle} onContextMenu={(e) => { e.preventDefault(); if(!disabled) onNote(); }}
        onMouseDown={start} onMouseUp={cancel} onMouseLeave={cancel} onTouchStart={start} onTouchEnd={cancel}
        className={`w-7 h-7 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-[18px] flex items-center justify-center transition-transform duration-150 border-2 ${visual} focus:outline-none focus:ring-4 ${color.ring || 'focus:ring-orange-500/30'}`}
      >
        {status === 'checked' && <motion.div initial={{scale:0}} animate={{scale:1}} transition={{ duration: 0.15 }}><Check className="w-3.5 h-3.5 sm:w-5 sm:h-5 md:w-6 md:h-6" strokeWidth={3} /></motion.div>}
        {status === 'skipped' && <Minus className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={3} />}
        {note && <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-red-500 border-2 border-white dark:border-stone-800" />}
      </button>
    </div>
  );
});

const ModalOverlay = ({ children, onClose }) => {
  useEffect(() => {
    sound.play('modalOpen');
    return () => sound.play('modalClose');
  }, []);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[100] bg-black/65 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.96, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0, y: 12 }} transition={{ duration: 0.15 }} onClick={e => e.stopPropagation()} className="perf-modal bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl rounded-3xl overflow-hidden relative">
        <button data-sound="none" onClick={onClose} className="absolute top-4 right-4 p-2 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-500 hover:text-stone-800 dark:hover:text-white transition-colors"><X className="w-4 h-4"/></button>
        {children}
      </motion.div>
    </motion.div>
  );
};

const LoadingScreen = ({ theme }) => (
  <div className="min-h-screen flex items-center justify-center relative">
    <CinematicBackground theme={theme} />
    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }} className="w-12 h-12 border-4 border-stone-400 border-t-transparent rounded-full z-10" />
  </div>
);

const ErrorScreen = ({ error, theme, onRetry }) => (
  <div className="min-h-screen flex items-center justify-center p-8">
    <CinematicBackground theme={theme} />
    <div className="max-w-md text-center z-10">
      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-red-50 dark:bg-red-950/30 flex items-center justify-center">
        <AlertCircle className="w-8 h-8 text-red-500" />
      </div>
      <h2 className="text-2xl font-black text-stone-800 dark:text-white mb-2">Connection Error</h2>
      <p className="text-sm text-stone-500 mb-6">Could not load your data. Check your connection and try again.</p>
      {error?.code && <p className="text-xs font-mono text-red-500 mb-6 bg-red-50 dark:bg-red-950/20 px-4 py-2 rounded-xl inline-block">{error.code}</p>}
      <button onClick={onRetry} className="px-6 py-3 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-900 font-bold shadow-lg hover:shadow-xl transition-all">Retry</button>
    </div>
  </div>
);

// ============================================================================
// CINEMATIC BACKGROUND (IMAGE + BLUR)
// ============================================================================

export const CinematicBackground = ({ theme = 'dark' }) => {
  return <ThemeBackground theme={theme} zClass="-z-10" />;
};

// ============================================================================
// ADMIN AND PRINT VIEWS 
// ============================================================================

function AdminDashboard({ handleSignOut }) {
  const [allUsers, setAllUsers] = React.useState([]);
  const [adminCheck, setAdminCheck] = React.useState(null);
  const currentUser = auth.currentUser;

  React.useEffect(() => {
    if (!currentUser) return;
    const verifyAdmin = async () => {
      const snap = await getDoc(doc(db, '_admins', currentUser.uid));
      if (!snap.exists()) {
        setAdminCheck(false);
        return;
      }
      setAdminCheck(true);
      try {
        const querySnapshot = await getDocs(collection(db, "users"));
        const usersData = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          usersData.push({
            id: doc.id.slice(0, 8) + '...',
            name: data.profileData?.name || `User`,
            habitCount: data.trackerData?.habits?.length || 0,
            checkinCount: data.trackerData?.checkins ? Object.keys(data.trackerData.checkins).length : 0
          });
        });
        setAllUsers(usersData);
      } catch (error) { console.error("Error:", error); }
    };
    verifyAdmin();
  }, [currentUser]);

  if (adminCheck === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-stone-800 mb-2">Access Denied</h1>
          <p className="text-stone-500">You do not have administrator privileges.</p>
          <button onClick={handleSignOut} className="mt-6 px-6 py-2.5 bg-stone-900 text-white rounded-xl font-bold">Sign Out</button>
        </div>
      </div>
    );
  }

  if (adminCheck === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-10">
          <h1 className="text-3xl font-black tracking-tight text-stone-900">Admin Console</h1>
          <button onClick={handleSignOut} className="bg-stone-900 text-white px-6 py-2.5 rounded-xl font-bold">Exit</button>
        </div>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-stone-200">
          <h2 className="text-xl font-bold text-stone-500 uppercase tracking-widest mb-6">Total Users: {allUsers.length}</h2>
          <div className="space-y-2">
            {allUsers.map((u, i) => (
              <div key={i} className="p-4 bg-stone-50 rounded-2xl flex justify-between items-center border border-stone-100">
                <span className="font-bold text-stone-800">{u.name} <span className="text-stone-400 font-normal ml-2 text-sm">{u.id}</span></span>
                <span className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-sm font-bold">{u.habitCount} Habits</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PrintView({ habits, year, month }) {
  const dates = getMonthDates(year, month);
  const monthName = new Date(year, month, 1).toLocaleString('default', { month: 'long' });
  const blankColumnsCount = Math.max(0, 7 - habits.length);
  const blankColumns = Array.from({ length: blankColumnsCount });

  return (
    <div className="hidden print:block text-black bg-white" style={{ margin: 0, padding: 0 }}>
      <style>{`@media print { @page { size: A4 portrait; margin: 10mm; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: ui-sans-serif, system-ui; } table { table-layout: fixed; width: 100%; border-collapse: collapse; } th, td { border: 1.5px solid #000; } }`}</style>
      <div className="flex justify-between items-end mb-6 border-b-4 border-black pb-4">
        <div>
          <h1 className="text-4xl font-black tracking-tighter uppercase leading-none">Habit Tracker</h1>
          <h2 className="text-xl font-bold text-gray-600 mt-2 tracking-widest uppercase">{monthName} {year}</h2>
        </div>
      </div>
      <table className="w-full">
        <thead>
          <tr className="bg-gray-100">
            <th className="px-2 py-3 text-center font-bold text-xs w-16 uppercase tracking-wider">Date</th>
            {habits.map(h => <th key={h.id} className="px-2 py-3 text-center font-bold text-xs uppercase tracking-wider">{h.name}</th>)}
            {blankColumns.map((_, i) => <th key={`bh-${i}`} className="px-2 py-3"></th>)}
          </tr>
        </thead>
        <tbody>
          {dates.map((d) => (
            <tr key={d.getDate()} className={d.getDay() === 0 || d.getDay() === 6 ? "bg-gray-50" : ""}>
              <td className="px-2 py-2 text-center h-8">
                <span className="font-bold">{pad(d.getDate())}</span>
                <span className="text-gray-500 text-[9px] ml-1 uppercase block">{dayNamesShort[d.getDay()]}</span>
              </td>
              {habits.map(h => <td key={h.id} className="text-center"></td>)}
              {blankColumns.map((_, i) => <td key={`bb-${i}-${d.getDate()}`}></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}