import { useState, useEffect, useCallback, useRef } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

const DEFAULT_PROFILE = { name: '', age: '', weight: '' };

/**
 * Unified single-listener Firestore sync hook.
 * Replaces 3 duplicate onSnapshot listeners (habits/checkins/profile) with ONE
 * subscription, adds optimistic local updates for 0ms UI response, and writes
 * only targeted delta entries for check-ins instead of re-uploading full history.
 */
export function useFirestoreSync(userId) {
  const [habits, setHabits] = useState(null);
  const [checkins, setCheckins] = useState({});
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const habitsRef = useRef([]);
  const checkinsRef = useRef({});
  habitsRef.current = habits || [];
  checkinsRef.current = checkins;

  useEffect(() => {
    if (!userId) {
      setHabits(null);
      setCheckins({});
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsub = onSnapshot(
      doc(db, 'users', userId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setHabits(Array.isArray(data.trackerData?.habits) ? data.trackerData.habits : []);
          setCheckins(data.trackerData?.checkins || {});
          setProfile(data.profileData || DEFAULT_PROFILE);
        } else {
          setHabits([]);
          setCheckins({});
          setProfile(DEFAULT_PROFILE);
        }
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsub;
  }, [userId]);

  const getEntry = useCallback(
    (dKey, habitId) => {
      const v = checkins[dKey]?.[habitId];
      if (!v) return { status: 'unchecked', note: '', value: 0 };
      if (v === true) return { status: 'checked', note: '', value: 1 };
      return {
        status: v.status || 'unchecked',
        note: v.note || '',
        value: v.value != null ? v.value : v.status === 'checked' ? 1 : 0,
      };
    },
    [checkins]
  );

  const addHabit = useCallback(
    async (habit) => {
      if (!userId) return;
      const prev = habitsRef.current;
      const newHabit = {
        id: 'h' + Date.now(),
        ...habit,
        sortOrder: prev.length,
        createdAt: new Date().toISOString(),
        archived: false,
      };
      const next = [...prev, newHabit];
      setHabits(next);
      try {
        await setDoc(doc(db, 'users', userId), { trackerData: { habits: next } }, { merge: true });
      } catch (err) {
        console.error('Failed to add habit:', err);
        setHabits(prev);
      }
    },
    [userId]
  );

  const updateHabit = useCallback(
    async (habitId, data) => {
      if (!userId) return;
      const prev = habitsRef.current;
      const next = prev.map((h) => (h.id === habitId ? { ...h, ...data } : h));
      setHabits(next);
      try {
        await setDoc(doc(db, 'users', userId), { trackerData: { habits: next } }, { merge: true });
      } catch (err) {
        console.error('Failed to update habit:', err);
        setHabits(prev);
      }
    },
    [userId]
  );

  const deleteHabit = useCallback(
    async (habitId) => {
      if (!userId) return;
      const prev = habitsRef.current;
      const next = prev.filter((h) => h.id !== habitId);
      setHabits(next);
      try {
        await setDoc(doc(db, 'users', userId), { trackerData: { habits: next } }, { merge: true });
      } catch (err) {
        console.error('Failed to delete habit:', err);
        setHabits(prev);
      }
    },
    [userId]
  );

  const toggleCheckin = useCallback(
    async (habitId, dKey, options = {}) => {
      if (!userId) return;
      const prev = checkinsRef.current;
      const current = prev[dKey]?.[habitId];
      const currentStatus = !current
        ? 'unchecked'
        : current === true
          ? 'checked'
          : current.status || 'unchecked';
      const nextStatus =
        options.status ||
        (currentStatus === 'checked'
          ? 'skipped'
          : currentStatus === 'skipped'
            ? 'unchecked'
            : 'checked');

      const entry = {
        status: nextStatus,
        note: (current && current.note) || '',
        updatedAt: new Date().toISOString(),
      };
      if (options.value != null) entry.value = options.value;
      if (options.note != null) entry.note = options.note;

      // Optimistic local update for 0ms perceived latency
      setCheckins((c) => ({
        ...c,
        [dKey]: { ...(c[dKey] || {}), [habitId]: entry },
      }));

      try {
        // Delta write: only send the single updated day/habit entry via nested merge
        await setDoc(
          doc(db, 'users', userId),
          { trackerData: { checkins: { [dKey]: { [habitId]: entry } } } },
          { merge: true }
        );
      } catch (err) {
        console.error('Failed to toggle checkin:', err);
        setCheckins(prev);
      }
    },
    [userId]
  );

  const setCheckinNote = useCallback(
    async (habitId, dKey, note) => {
      if (!userId) return;
      const prev = checkinsRef.current;
      const existing = prev[dKey]?.[habitId] || {};
      const entry = {
        ...(existing === true ? { status: 'checked' } : existing),
        note,
        updatedAt: new Date().toISOString(),
      };

      setCheckins((c) => ({
        ...c,
        [dKey]: { ...(c[dKey] || {}), [habitId]: entry },
      }));

      try {
        await setDoc(
          doc(db, 'users', userId),
          { trackerData: { checkins: { [dKey]: { [habitId]: entry } } } },
          { merge: true }
        );
      } catch (err) {
        console.error('Failed to set checkin note:', err);
        setCheckins(prev);
      }
    },
    [userId]
  );

  const toggleRelapse = useCallback(
    async (habitId, dKey) => {
      if (!userId) return;
      const prev = checkinsRef.current;
      const entry = { status: 'relapse', updatedAt: new Date().toISOString() };

      setCheckins((c) => ({
        ...c,
        [dKey]: { ...(c[dKey] || {}), [habitId]: entry },
      }));

      try {
        await setDoc(
          doc(db, 'users', userId),
          { trackerData: { checkins: { [dKey]: { [habitId]: entry } } } },
          { merge: true }
        );
      } catch (err) {
        console.error('Failed to toggle relapse:', err);
        setCheckins(prev);
      }
    },
    [userId]
  );

  const getDaysSinceLast = useCallback(
    (habitId, statusFilter = 'checked') => {
      const days = Object.keys(checkins)
        .filter((dk) => {
          const entry = checkins[dk]?.[habitId];
          if (!entry) return false;
          const s = entry === true ? 'checked' : entry.status;
          return s === statusFilter;
        })
        .sort()
        .reverse();
      if (days.length === 0) return null;
      const last = new Date(days[0] + 'T00:00:00');
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return Math.floor((now - last) / (1000 * 60 * 60 * 24));
    },
    [checkins]
  );

  const getStreak = useCallback(
    (habitId) => {
      const sorted = Object.keys(checkins)
        .filter((dk) => {
          const entry = checkins[dk]?.[habitId];
          if (!entry) return false;
          const s = entry === true ? 'checked' : entry.status;
          return s === 'checked';
        })
        .sort()
        .reverse();
      if (sorted.length === 0) return { current: 0, longest: 0 };
      let current = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 0; i < sorted.length; i++) {
        const d = new Date(sorted[i] + 'T00:00:00');
        const diff = Math.round((today - d) / (1000 * 60 * 60 * 24));
        if (diff === i) current++;
        else break;
      }
      let longest = 1;
      let run = 1;
      for (let i = 1; i < sorted.length; i++) {
        const prev = new Date(sorted[i - 1] + 'T00:00:00');
        const curr = new Date(sorted[i] + 'T00:00:00');
        const diff = Math.round((prev - curr) / (1000 * 60 * 60 * 24));
        if (diff === 1) {
          run++;
          longest = Math.max(longest, run);
        } else {
          run = 1;
        }
      }
      longest = Math.max(longest, run);
      return { current, longest };
    },
    [checkins]
  );

  const saveProfile = useCallback(
    async (data) => {
      if (!userId) return;
      setProfile(data);
      try {
        await setDoc(doc(db, 'users', userId), { profileData: data }, { merge: true });
      } catch (err) {
        console.error('Failed to save profile:', err);
      }
    },
    [userId]
  );

  const ready = !loading && habits !== null && profile !== null;

  return {
    habits: habits || [],
    checkins,
    profile,
    loading,
    error,
    ready,
    getEntry,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleCheckin,
    setCheckinNote,
    toggleRelapse,
    getDaysSinceLast,
    getStreak,
    saveProfile,
  };
}
