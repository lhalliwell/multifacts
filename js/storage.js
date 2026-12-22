/**
 * Persistent localStorage state for BearFacts.
 * Keeps all progress, streaks, stars, unlocked rewards, and parent preferences locally on device.
 */
import { createInitialFacts, normalizeFacts } from './srs.js';

const STORAGE_KEY = 'bearfacts_state_v1';

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

export function createDefaultState() {
  return {
    version: 2,
    facts: createInitialFacts(),
    stars: 0,
    totalStarsEarned: 0,
    sessionsCompleted: 0,
    perfectRounds: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    bestRunStreak: 0,
    dailyStreak: 0,
    bestDailyStreak: 0,
    lastPracticeDay: null,
    practiceDays: [],    // YYYY-MM-DD strings
    highFivedDays: [],   // YYYY-MM-DD strings when parent & kid high-fived
    unlockedRewards: [], // array of reward IDs (most recent last)
    unlockedHistory: [], // array of { id, at, day }
    unseenRewards: [],   // newly unlocked IDs not yet opened
    recentSessions: [],  // last 15 sessions
    settings: {
      sessionLength: 15, // 10, 15, or 20
      soundEnabled: true,
      parentPreviewAll: false
    }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      facts: normalizeFacts(parsed.facts),
      practiceDays: Array.isArray(parsed.practiceDays) ? parsed.practiceDays.slice(-90) : [],
      highFivedDays: Array.isArray(parsed.highFivedDays) ? parsed.highFivedDays.slice(-90) : [],
      unlockedRewards: Array.isArray(parsed.unlockedRewards) ? parsed.unlockedRewards : [],
      unlockedHistory: Array.isArray(parsed.unlockedHistory) ? parsed.unlockedHistory : [],
      unseenRewards: Array.isArray(parsed.unseenRewards) ? parsed.unseenRewards : [],
      recentSessions: Array.isArray(parsed.recentSessions) ? parsed.recentSessions.slice(-15) : [],
      settings: {
        ...def.settings,
        ...(parsed.settings || {})
      }
    };
  } catch (err) {
    console.warn('Could not load saved BearFacts state, starting fresh:', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not save BearFacts state:', err);
  }
}

/** Update daily streak and practice calendar when a practice session finishes */
export function updateDailyStreak(state, now = new Date()) {
  const today = todayKey(now);
  const yesterday = yesterdayKey(now);

  if (!Array.isArray(state.practiceDays)) state.practiceDays = [];
  if (!state.practiceDays.includes(today)) {
    state.practiceDays.push(today);
    state.practiceDays = state.practiceDays.slice(-90);
  }

  if (state.lastPracticeDay === today) {
    return state.dailyStreak;
  }

  if (state.lastPracticeDay === yesterday) {
    state.dailyStreak = (state.dailyStreak || 0) + 1;
  } else {
    state.dailyStreak = 1;
  }

  state.lastPracticeDay = today;
  state.bestDailyStreak = Math.max(state.bestDailyStreak || 0, state.dailyStreak);
  return state.dailyStreak;
}

/** Return the last 7 calendar days (oldest -> today) for the Show & Tell sprout calendar */
export function getLast7Days(state, now = new Date()) {
  const practicedSet = new Set(state.practiceDays || []);
  if (state.lastPracticeDay) practicedSet.add(state.lastPracticeDay);
  const highFiveSet = new Set(state.highFivedDays || []);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const result = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const key = todayKey(d);
    result.push({
      key,
      label: offset === 0 ? 'Today' : dayNames[d.getDay()],
      practiced: practicedSet.has(key),
      highFived: highFiveSet.has(key),
      isToday: offset === 0
    });
  }
  return result;
}

export function recordUnlockedHistory(state, rewardId, now = new Date()) {
  if (!Array.isArray(state.unlockedHistory)) state.unlockedHistory = [];
  if (state.unlockedHistory.some((entry) => entry.id === rewardId)) return;
  state.unlockedHistory.push({
    id: rewardId,
    at: now.getTime(),
    day: todayKey(now)
  });
}

export function isHighFivedToday(state, now = new Date()) {
  const today = todayKey(now);
  return Array.isArray(state.highFivedDays) && state.highFivedDays.includes(today);
}

/** Stamp today with a shared Bear High-Five (+5 bonus stars once per day!) */
export function giveDailyHighFive(state, now = new Date()) {
  const today = todayKey(now);
  if (!Array.isArray(state.highFivedDays)) state.highFivedDays = [];
  if (state.highFivedDays.includes(today)) {
    return { alreadyDone: true, bonusStars: 0 };
  }
  state.highFivedDays.push(today);
  state.highFivedDays = state.highFivedDays.slice(-90);
  const bonusStars = 5;
  state.stars = (state.stars || 0) + bonusStars;
  state.totalStarsEarned = (state.totalStarsEarned || 0) + bonusStars;
  return { alreadyDone: false, bonusStars };
}

/** Returns effective daily streak right now (0 if she missed yesterday) */
export function getActiveDailyStreak(state, now = new Date()) {
  if (!state.lastPracticeDay) return 0;
  const today = todayKey(now);
  const yesterday = yesterdayKey(now);
  if (state.lastPracticeDay === today || state.lastPracticeDay === yesterday) {
    return state.dailyStreak || 0;
  }
  return 0;
}

export function exportStateJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importStateJson(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object' || !parsed.facts) {
    throw new Error('Not a valid BearFacts backup file.');
  }
  const def = createDefaultState();
  const merged = {
    ...def,
    ...parsed,
    facts: normalizeFacts(parsed.facts),
    settings: { ...def.settings, ...(parsed.settings || {}) }
  };
  saveState(merged);
  return merged;
}

export function resetAllState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}
