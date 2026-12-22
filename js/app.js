/**
 * BearFacts — Main Application Controller
 */
import {
  MAX_FACTOR,
  factId,
  recordAttempt,
  buildSessionQueue,
  getHelpfulTip,
  getMasteryStats
} from './srs.js';
import {
  loadState,
  saveState,
  todayKey,
  updateDailyStreak,
  getActiveDailyStreak,
  exportStateJson,
  importStateJson,
  resetAllState
} from './storage.js';
import {
  loadCatalog,
  evaluateNewUnlocks,
  isItemUnlocked,
  canBuyWithStars,
  buyRewardWithStars,
  getUnlockProgress,
  renderRewardThumb,
  renderRewardFullMedia
} from './rewards.js';
import { renderBearSvg, randomMoodLine } from './bear.js';
import {
  playTap,
  playBackspace,
  playCorrect,
  playGentleMiss,
  playCelebration,
  playUnwrap,
  suspendAudio
} from './audio.js';
import { launchConfetti } from './confetti.js';

const ROUND_SIZE = 15;
const PREVIEW_PIN = '1254';

let state = loadState();
let catalog = null;
let currentView = 'home';
let activeFactModalId = null;
let activeRewardModalItem = null;
let resetConfirmPending = false;
let resetConfirmTimer = null;

// Active practice session state
let session = null;

const $ = (id) => document.getElementById(id);

/* ==================== INIT ==================== */
async function init() {
  catalog = await loadCatalog();
  bindEvents();
  registerServiceWorker();

  renderHome();
  renderGrid();
  renderRewards();
  updateNavBadge();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration skipped:', err);
    });
  }
}

/* ==================== NAVIGATION ==================== */
function showView(name) {
  currentView = name;
  document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
  const target = $(`view-${name}`);
  if (target) target.classList.add('active');

  const nav = $('bottom-nav');
  const hideNav = name === 'practice' || name === 'summary';
  nav.classList.toggle('hidden', hideNav);

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === name);
  });

  if (name === 'home') renderHome();
  if (name === 'grid') renderGrid();
  if (name === 'rewards') renderRewards();
  updateNavBadge();
}

function updateNavBadge() {
  const hasUnseen = (state.unseenRewards || []).length > 0;
  const canAfford = catalog
    ? catalog.items.some((item) => canBuyWithStars(item, state))
    : false;
  $('nav-reward-dot').classList.toggle('hidden', !(hasUnseen || canAfford));
}

/* ==================== HOME VIEW ==================== */
function renderHome() {
  const streak = getActiveDailyStreak(state);
  $('home-streak').textContent = streak;
  $('home-streak-unit').textContent = streak === 1 ? 'day' : 'days';
  $('home-stars').textContent = state.stars || 0;

  const stats = getMasteryStats(state.facts);
  $('home-mastery-text').textContent = `${stats.strong} of ${stats.total} facts strong`;
  $('home-mastery-pct').textContent = `${stats.percent}%`;
  $('home-mastery-bar').style.width = `${stats.percent}%`;

  const mood = streak >= 3 ? 'cheer' : 'happy';
  $('home-bear').innerHTML = renderBearSvg(mood, 144);
  $('home-bubble').textContent =
    stats.tricky > 0
      ? `Let's rematch ${stats.tricky} tricky fact${stats.tricky > 1 ? 's' : ''} — KI-YA!`
      : streak >= 1
      ? randomMoodLine('streakIdle')
      : randomMoodLine('idle');
}

/* ==================== PRACTICE SESSION ==================== */
function startSession() {
  const length = ROUND_SIZE;
  const queue = buildSessionQueue(state.facts, length);

  session = {
    targetCount: length,
    queue,
    completedBase: 0,
    firstTryCorrect: 0,
    firstTrySeen: new Set(),
    missedIds: new Set(),
    leveledUpIds: new Set(),
    retryCounts: {},
    runStreak: 0,
    bestStreak: 0,
    current: null,
    input: '',
    locked: false,
    shownAt: 0
  };

  showView('practice');
  nextQuestion();
}

function nextQuestion() {
  if (!session || session.queue.length === 0) {
    finishSession();
    return;
  }

  session.current = session.queue.shift();
  session.input = '';
  session.locked = false;
  session.shownAt = performance.now();

  const q = session.current;
  $('q-left').textContent = q.left;
  $('q-right').textContent = q.right;
  updateInputDisplay();

  const card = $('question-card');
  card.classList.remove('state-correct', 'state-miss');
  $('miss-panel').classList.add('hidden');
  $('numpad').classList.remove('disabled');

  const displayNum = Math.min(session.completedBase + 1, session.targetCount);
  $('practice-counter').textContent = q.isRetry
    ? `Rematch • ${displayNum} / ${session.targetCount}`
    : `${displayNum} / ${session.targetCount}`;

  const pct = Math.min(100, Math.round((session.completedBase / session.targetCount) * 100));
  $('practice-progress-fill').style.width = `${pct}%`;

  $('practice-retry-tag').classList.toggle('hidden', !q.isRetry);
  updateRunStreakBadge();

  // Keep Jong Bear quietly cheering on normal questions; speak up for rematches!
  setPracticeBear(
    q.isRetry ? 'think' : 'happy',
    q.isRetry ? randomMoodLine('retry') : ''
  );
}

function setPracticeBear(mood, message = '') {
  $('practice-bear').innerHTML = renderBearSvg(mood, 78);
  const bubble = $('practice-msg');
  if (message) {
    bubble.textContent = message;
    bubble.classList.remove('quiet');
  } else {
    bubble.classList.add('quiet');
  }
}

function updateRunStreakBadge() {
  const badge = $('practice-run-streak');
  if (session && session.runStreak >= 2) {
    badge.textContent = `🔥 ${session.runStreak}`;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function updateInputDisplay() {
  const el = $('q-input');
  if (!session || session.input === '') {
    el.textContent = '?';
    el.classList.add('empty');
  } else {
    el.textContent = session.input;
    el.classList.remove('empty');
  }
}

function handleDigit(d) {
  if (!session || session.locked) return;
  if (session.input.length >= 3) return;
  if (session.input === '0') {
    session.input = d;
  } else {
    session.input += d;
  }
  playTap();
  updateInputDisplay();
}

function handleBackspace() {
  if (!session || session.locked) return;
  if (session.input.length === 0) return;
  session.input = session.input.slice(0, -1);
  playBackspace();
  updateInputDisplay();
}

function handleSubmit() {
  if (!session || session.locked) return;
  if (session.input === '') return;

  const q = session.current;
  const userAns = Number(session.input);
  const isCorrect = userAns === q.answer;
  const responseMs = Math.round(performance.now() - session.shownAt);

  session.locked = true;
  const isFirstSight = !session.firstTrySeen.has(q.factId);
  if (isFirstSight) {
    session.firstTrySeen.add(q.factId);
    if (isCorrect) session.firstTryCorrect++;
  }

  // Update Anki SRS state for this fact
  const prevFact = state.facts[q.factId];
  const { updatedFact, leveledUp } = recordAttempt(prevFact, isCorrect, responseMs, Date.now(), q.isRetry);
  updatedFact.lastFlipped = q.flipped;
  state.facts[q.factId] = updatedFact;
  if (leveledUp) {
    session.leveledUpIds.add(q.factId);
  }
  state.totalAnswered = (state.totalAnswered || 0) + 1;

  if (isCorrect) {
    state.totalCorrect = (state.totalCorrect || 0) + 1;
    session.runStreak++;
    session.bestStreak = Math.max(session.bestStreak, session.runStreak);
    state.bestRunStreak = Math.max(state.bestRunStreak || 0, session.runStreak);

    if (!q.isRetry) {
      session.completedBase++;
    }

    saveState(state);
    playCorrect(session.runStreak);
    $('question-card').classList.add('state-correct');
    updateRunStreakBadge();

    // Speak sparingly on correct answers: rematch wins & streak milestones (3, 5, 8, 10, 12, 15)
    const streakMilestones = new Set([3, 5, 8, 10, 12, 15]);
    let msg = '';
    if (q.isRetry) {
      msg = randomMoodLine('rematchWin');
    } else if (streakMilestones.has(session.runStreak)) {
      msg = randomMoodLine('streak');
    } else if (session.runStreak === 1 && session.completedBase === 1) {
      msg = randomMoodLine('cheer');
    }

    setPracticeBear('cheer', msg);

    setTimeout(() => {
      if (currentView === 'practice' && session) {
        nextQuestion();
      }
    }, msg ? 780 : 480);
  } else {
    // Gentle miss + Anki in-session re-queue!
    session.runStreak = 0;
    session.missedIds.add(q.factId);
    if (!q.isRetry) {
      session.completedBase++;
    }

    // Re-queue missed fact 2–4 questions later (max 2 retries per fact per round)
    const retriesSoFar = session.retryCounts[q.factId] || 0;
    if (retriesSoFar < 2) {
      session.retryCounts[q.factId] = retriesSoFar + 1;
      const insertAt = Math.min(session.queue.length, 2 + Math.floor(Math.random() * 2));
      session.queue.splice(insertAt, 0, {
        ...q,
        isRetry: true
      });
    }

    saveState(state);
    playGentleMiss();
    $('question-card').classList.add('state-miss');
    $('numpad').classList.add('disabled');
    updateRunStreakBadge();

    setPracticeBear('gentle', randomMoodLine('gentle'));
    $('miss-answer-eq').innerHTML = `${q.left} × ${q.right} = <strong>${q.answer}</strong>`;
    $('miss-tip').textContent = getHelpfulTip(q.left, q.right);
    $('miss-panel').classList.remove('hidden');
  }
}

function finishSession() {
  const total = session.targetCount;
  const accuracy = Math.round((session.firstTryCorrect / total) * 100);
  const isPerfect = session.missedIds.size === 0;

  // Star earnings: 1 per question + accuracy bonus + perfect bonus
  const baseStars = total;
  const accuracyBonus = accuracy >= 90 ? 5 : accuracy >= 75 ? 3 : 1;
  const perfectBonus = isPerfect ? 5 : 0;
  const starsEarned = baseStars + accuracyBonus + perfectBonus;

  state.sessionsCompleted = (state.sessionsCompleted || 0) + 1;
  if (isPerfect) state.perfectRounds = (state.perfectRounds || 0) + 1;
  state.stars = (state.stars || 0) + starsEarned;
  state.totalStarsEarned = (state.totalStarsEarned || 0) + starsEarned;

  const dailyStreak = updateDailyStreak(state);
  const newlyUnlocked = catalog ? evaluateNewUnlocks(catalog, state) : [];

  state.recentSessions = [
    ...(state.recentSessions || []),
    {
      at: Date.now(),
      day: todayKey(),
      total,
      firstTryCorrect: session.firstTryCorrect,
      accuracy,
      isPerfect,
      starsEarned,
      bestStreak: session.bestStreak,
      missed: [...session.missedIds],
      leveledUp: [...session.leveledUpIds],
      unlockedIds: newlyUnlocked.map((i) => i.id)
    }
  ].slice(-15);

  saveState(state);

  // Render summary screen
  $('summary-bear').innerHTML = renderBearSvg('celebrate', 136);
  $('summary-title').textContent = isPerfect ? 'Black Belt Perfection!! 🌟' : 'Dojo Training Complete! 🥋';
  $('summary-sub').textContent = isPerfect
    ? randomMoodLine('perfect')
    : randomMoodLine('celebrate');

  $('sum-accuracy').textContent = `${accuracy}%`;
  $('sum-stars').textContent = `+${starsEarned} ⭐`;
  $('sum-streak').textContent = `🔥 ${dailyStreak}`;

  // Newly unlocked rewards banner
  const unlockWrap = $('summary-unlocks');
  const unlockList = $('summary-unlock-list');
  if (newlyUnlocked.length > 0) {
    unlockWrap.classList.remove('hidden');
    unlockList.innerHTML = newlyUnlocked
      .map(
        (item) => `
          <button type="button" class="unlock-chip-btn" data-open-reward="${item.id}">
            <span>${item.badgeEmoji || '🎁'} ${escapeHtml(item.title)}</span>
            <span>Unwrap →</span>
          </button>
        `
      )
      .join('');
    unlockList.querySelectorAll('[data-open-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = catalog.items.find((i) => i.id === btn.dataset.openReward);
        if (item) openRewardModal(item, true);
      });
    });
  } else {
    unlockWrap.classList.add('hidden');
  }

  // Missed facts recap
  const trickyBox = $('summary-tricky-box');
  const trickyChips = $('summary-tricky-chips');
  if (session.missedIds.size > 0) {
    trickyBox.classList.remove('hidden');
    trickyChips.innerHTML = [...session.missedIds]
      .map((id) => {
        const f = state.facts[id];
        return `<span class="tricky-chip">${f.a} × ${f.b} = ${f.a * f.b}</span>`;
      })
      .join('');
  } else {
    trickyBox.classList.add('hidden');
  }

  session = null;
  showView('summary');
  playCelebration();
  launchConfetti(2200, isPerfect ? 95 : 65);
}

/* ==================== 10x10 MASTERY GRID ==================== */
function renderGrid() {
  const stats = getMasteryStats(state.facts);
  $('grid-count-pill').textContent = `${stats.strong} / ${stats.total} strong`;
  $('grid-streak').textContent = getActiveDailyStreak(state);
  $('grid-stars').textContent = state.stars || 0;
  $('grid-perfects').textContent = state.perfectRounds || 0;

  const grid = $('mastery-grid');
  let html = '<div class="grid-hdr">×</div>';
  for (let c = 1; c <= MAX_FACTOR; c++) {
    html += `<div class="grid-hdr">${c}</div>`;
  }

  for (let r = 1; r <= MAX_FACTOR; r++) {
    html += `<div class="grid-hdr">${r}</div>`;
    for (let c = 1; c <= MAX_FACTOR; c++) {
      const id = factId(r, c);
      const f = state.facts[id];
      const box = Math.min(4, Math.max(0, f.box || 0));
      const cls = `grid-cell box-${box}${f.pinned ? ' pinned' : ''}`;
      html += `<button type="button" class="${cls}" data-fact="${id}" data-r="${r}" data-c="${c}" aria-label="${r} times ${c} equals ${r * c}">${r * c}</button>`;
    }
  }

  grid.innerHTML = html;
  grid.querySelectorAll('.grid-cell').forEach((cell) => {
    cell.addEventListener('click', () => {
      openFactSheet(cell.dataset.fact, Number(cell.dataset.r), Number(cell.dataset.c));
    });
  });
}

function openFactSheet(id, left, right) {
  const f = state.facts[id];
  if (!f) return;
  activeFactModalId = id;

  const statusLabels = [
    { text: 'Not trained yet', cls: 'box-0' },
    { text: 'Oh, fluff! — training soon!', cls: 'box-1' },
    { text: 'Training 🥋', cls: 'box-2' },
    { text: 'Strong 💪', cls: 'box-3' },
    { text: 'Black Belt 🌟', cls: 'box-4' }
  ];
  const st = statusLabels[Math.min(4, f.box || 0)] || statusLabels[0];

  $('sheet-eq').textContent = `${left} × ${right} = ${left * right}`;
  const badge = $('sheet-status');
  badge.textContent = st.text;
  badge.className = `fact-sheet-badge ${st.cls}`;

  const speedText = f.avgMs ? `${(f.avgMs / 1000).toFixed(1)}s` : '—';
  const accText = f.seen > 0 ? `${Math.round((f.correct / f.seen) * 100)}%` : '—';

  $('sheet-stats').innerHTML = `
    <div class="mini-stat-box"><b>${f.seen}</b><span>Practiced</span></div>
    <div class="mini-stat-box"><b>${accText}</b><span>Accuracy</span></div>
    <div class="mini-stat-box"><b>${speedText}</b><span>Avg Speed</span></div>
  `;

  $('sheet-tip').textContent = getHelpfulTip(left, right);
  syncPinButton(f);

  $('modal-fact').classList.remove('hidden');
}

function syncPinButton(fact) {
  const btn = $('btn-pin-fact');
  btn.textContent = fact.pinned
    ? '✓ Pinned for next training (tap to unpin)'
    : '📌 Train this one next!';
}

/* ==================== TREASURE BOX / REWARDS ==================== */
function renderRewards() {
  if (!catalog) return;
  $('rewards-stars').textContent = state.stars || 0;
  $('rewards-preview-banner').classList.toggle('hidden', !state.settings.parentPreviewAll);

  const items = catalog.items || [];
  const grid = $('rewards-grid');
  if (items.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 34px 16px; color: var(--cocoa-light); font-weight: 700;">
        More surprises coming soon! ✨
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((item) => {
      const unlocked = isItemUnlocked(item, state);
      const buyable = canBuyWithStars(item, state);
      const isNew = (state.unseenRewards || []).includes(item.id);
      const classes = [
        'reward-card',
        `rarity-${item.rarity || 'common'}`,
        unlocked ? 'unlocked' : 'locked',
        buyable ? 'can-buy' : ''
      ].join(' ');

      const metaText = unlocked
        ? item.type === 'video'
          ? '▶ Tap to watch'
          : '✨ Collected'
        : buyable
        ? `⭐ Unlock (${item.unlock.cost} ★)`
        : item.unlock?.label || 'Locked';

      return `
        <button type="button" class="${classes}" data-reward-id="${item.id}">
          ${isNew ? '<span class="reward-new-tag">NEW!</span>' : ''}
          ${renderRewardThumb(item, unlocked)}
          <div class="reward-card-title">${unlocked ? escapeHtml(item.title) : 'Mystery Surprise'}</div>
          <div class="reward-card-meta">${escapeHtml(metaText)}</div>
        </button>
      `;
    })
    .join('');

  grid.querySelectorAll('.reward-card').forEach((card) => {
    card.addEventListener('click', () => {
      const item = catalog.items.find((i) => i.id === card.dataset.rewardId);
      if (!item) return;
      const isNew = (state.unseenRewards || []).includes(item.id);
      openRewardModal(item, isNew);
    });
  });
}

function openRewardModal(item, showUnwrapFirst = false) {
  activeRewardModalItem = item;
  const unlocked = isItemUnlocked(item, state);

  $('reward-unwrap-stage').classList.add('hidden');
  $('reward-reveal-stage').classList.add('hidden');
  $('reward-locked-stage').classList.add('hidden');

  if (unlocked && showUnwrapFirst) {
    $('unwrap-heading').textContent = 'You unlocked a surprise!';
    $('reward-unwrap-stage').classList.remove('hidden');
  } else if (unlocked) {
    showRevealedReward(item);
  } else {
    $('locked-title').textContent = item.unlock?.type === 'stars' ? item.title : 'Mystery Surprise';
    $('locked-requirement').textContent = item.unlock?.label || 'Keep practicing to unlock!';
    $('locked-progress').textContent = getUnlockProgress(item, state);

    const buyBtn = $('btn-buy-reward');
    if (canBuyWithStars(item, state)) {
      buyBtn.textContent = `Unlock for ${item.unlock.cost} ⭐`;
      buyBtn.classList.remove('hidden');
    } else {
      buyBtn.classList.add('hidden');
    }
    $('reward-locked-stage').classList.remove('hidden');
  }

  $('modal-reward').classList.remove('hidden');
}

function showRevealedReward(item, celebrate = false) {
  // Mark seen
  if (state.unseenRewards.includes(item.id)) {
    state.unseenRewards = state.unseenRewards.filter((id) => id !== item.id);
    saveState(state);
    updateNavBadge();
  }

  $('reward-unwrap-stage').classList.add('hidden');
  $('reward-locked-stage').classList.add('hidden');

  const rarity = item.rarity || 'common';
  const rPill = $('reward-rarity-pill');
  rPill.textContent = rarity;
  rPill.className = `rarity-pill ${rarity}`;

  $('reward-media-host').innerHTML = renderRewardFullMedia(item);
  $('reward-modal-title').textContent = item.title;
  $('reward-modal-sub').textContent = item.subtitle || '';
  $('reward-modal-msg').textContent = item.message || '';
  $('reward-modal-msg').classList.toggle('hidden', !item.message);

  $('reward-reveal-stage').classList.remove('hidden');

  if (celebrate) {
    playUnwrap();
    launchConfetti(1900, 75);
  }
}

function unloadRewardVideo() {
  const host = $('reward-media-host');
  const vid = host ? host.querySelector('video') : null;
  if (vid) {
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
  }
  if (host) {
    host.innerHTML = '';
  }
  try {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
    }
    if (navigator.audioSession) {
      navigator.audioSession.type = 'ambient';
    }
  } catch (_) {}
}

function closeRewardModal() {
  unloadRewardVideo();
  $('modal-reward').classList.add('hidden');
  renderRewards();
}

/* ==================== SETTINGS & MEDIA TOOLS ==================== */
function openParentModal() {
  $('chk-preview-all').checked = Boolean(state.settings.parentPreviewAll);
  hidePinPrompt();
  clearResetConfirm();
  $('modal-parent').classList.remove('hidden');
}

function hidePinPrompt() {
  $('preview-pin-box').classList.add('hidden');
  $('preview-pin-error').classList.add('hidden');
  $('input-preview-pin').value = '';
}

function clearResetConfirm() {
  resetConfirmPending = false;
  clearTimeout(resetConfirmTimer);
  const btn = $('btn-reset-data');
  btn.textContent = 'Reset All Progress';
  btn.classList.remove('confirming');
}

/* ==================== EVENTS ==================== */
function bindEvents() {
  // Bottom nav
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.view));
  });

  // Home bear poke
  $('home-bear').addEventListener('click', () => {
    const el = $('home-bear');
    el.classList.add('poke');
    el.innerHTML = renderBearSvg('cheer', 144);
    $('home-bubble').textContent = randomMoodLine('poke');
    playCorrect(2);
    setTimeout(() => {
      el.classList.remove('poke');
      el.innerHTML = renderBearSvg('happy', 144);
    }, 850);
  });

  // Start / Play again / Navigation buttons
  $('btn-start').addEventListener('click', startSession);
  $('btn-play-again').addEventListener('click', startSession);
  $('btn-go-rewards').addEventListener('click', () => showView('rewards'));
  $('btn-go-home').addEventListener('click', () => showView('home'));
  $('btn-quit').addEventListener('click', () => {
    session = null;
    showView('home');
  });

  // Numpad
  $('numpad').addEventListener('click', (e) => {
    const btn = e.target.closest('.pad-key');
    if (!btn) return;
    if (btn.dataset.digit !== undefined) {
      handleDigit(btn.dataset.digit);
    } else if (btn.dataset.action === 'del') {
      handleBackspace();
    } else if (btn.dataset.action === 'go') {
      handleSubmit();
    }
  });

  // Got it button after a miss
  $('btn-got-it').addEventListener('click', () => {
    playTap();
    nextQuestion();
  });

  // Physical keyboard support (great for testing on Mac or iPad keyboard!)
  document.addEventListener('keydown', (e) => {
    if (currentView !== 'practice' || !session) return;
    if (e.key >= '0' && e.key <= '9') {
      handleDigit(e.key);
    } else if (e.key === 'Backspace') {
      handleBackspace();
    } else if (e.key === 'Enter') {
      if (!$('miss-panel').classList.contains('hidden')) {
        nextQuestion();
      } else {
        handleSubmit();
      }
    }
  });

  // Fact pin button
  $('btn-pin-fact').addEventListener('click', () => {
    if (!activeFactModalId) return;
    const f = state.facts[activeFactModalId];
    f.pinned = !f.pinned;
    saveState(state);
    syncPinButton(f);
    renderGrid();
    showToast(f.pinned ? 'Pinned for next round! 📌' : 'Unpinned');
  });

  // Reward modal unwrap & star purchase
  $('btn-unwrap-tap').addEventListener('click', () => {
    if (activeRewardModalItem) {
      showRevealedReward(activeRewardModalItem, true);
    }
  });

  $('btn-buy-reward').addEventListener('click', () => {
    if (!activeRewardModalItem) return;
    if (buyRewardWithStars(activeRewardModalItem, state)) {
      saveState(state);
      renderRewards();
      updateNavBadge();
      showRevealedReward(activeRewardModalItem, true);
    }
  });

  // Settings modal controls
  $('btn-parent').addEventListener('click', openParentModal);
  $('chk-preview-all').addEventListener('change', (e) => {
    if (e.target.checked) {
      // Require passcode 1254 before enabling Preview All Treasures
      e.target.checked = false;
      $('preview-pin-error').classList.add('hidden');
      $('preview-pin-box').classList.remove('hidden');
      $('input-preview-pin').value = '';
      $('input-preview-pin').focus();
    } else {
      state.settings.parentPreviewAll = false;
      saveState(state);
      hidePinPrompt();
      renderRewards();
      updateNavBadge();
      showToast('Preview Mode OFF');
    }
  });

  const submitPreviewPin = () => {
    const val = $('input-preview-pin').value.trim();
    if (val === PREVIEW_PIN) {
      state.settings.parentPreviewAll = true;
      saveState(state);
      $('chk-preview-all').checked = true;
      hidePinPrompt();
      renderRewards();
      updateNavBadge();
      showToast('Preview Mode ON');
    } else {
      $('preview-pin-error').classList.remove('hidden');
      $('input-preview-pin').value = '';
      $('input-preview-pin').focus();
    }
  };
  $('btn-pin-confirm').addEventListener('click', submitPreviewPin);
  $('input-preview-pin').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitPreviewPin();
  });

  $('btn-export-data').addEventListener('click', () => {
    const blob = new Blob([exportStateJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bearfacts-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup downloaded!');
  });

  $('btn-import-data').addEventListener('click', () => $('file-import-data').click());
  $('file-import-data').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      state = importStateJson(text);
      renderHome();
      renderGrid();
      renderRewards();
      updateNavBadge();
      openParentModal();
      showToast('Backup restored! ✨');
    } catch (err) {
      showToast('Could not read backup file');
    }
    e.target.value = '';
  });

  $('btn-reset-data').addEventListener('click', () => {
    if (!resetConfirmPending) {
      resetConfirmPending = true;
      const btn = $('btn-reset-data');
      btn.textContent = 'Tap again to confirm reset!';
      btn.classList.add('confirming');
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = setTimeout(clearResetConfirm, 6000);
      return;
    }
    clearResetConfirm();
    hidePinPrompt();
    state = resetAllState();
    $('chk-preview-all').checked = false;
    renderHome();
    renderGrid();
    renderRewards();
    updateNavBadge();
    $('modal-parent').classList.add('hidden');
    showToast('All progress & treasures reset');
  });

  // Modal close buttons & backdrop taps
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.close;
      if (id === 'modal-reward') closeRewardModal();
      else $(id).classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target !== backdrop) return;
      if (backdrop.id === 'modal-reward') closeRewardModal();
      else backdrop.classList.add('hidden');
    });
  });

  // Cleanly release video & audio sessions when the iPhone locks or switches apps
  const onAppBackground = () => {
    suspendAudio();
    if (!$('modal-reward').classList.contains('hidden')) {
      closeRewardModal();
    } else {
      unloadRewardVideo();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onAppBackground();
  });
  window.addEventListener('pagehide', onAppBackground);
}

/* ==================== UTILS ==================== */
let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
