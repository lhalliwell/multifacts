/**
 * Extensible Rewards & Unlockables Engine.
 * Loads rewards from rewards/catalog.json and supports:
 *  - type: "card"  (built-in themed SVG illustrations)
 *  - type: "image" (custom PNG/JPG/WebP/GIF photocard/sticker)
 *  - type: "video" (custom MP4/WebM clip with iOS-friendly playsinline controls)
 */
import { getMasteryStats } from './srs.js';
import { getActiveDailyStreak, recordUnlockedHistory } from './storage.js';
import { renderBearSvg } from './bear.js';

let cachedCatalog = null;

const FALLBACK_CATALOG = {
  version: 1,
  categories: [
    { id: 'all', label: 'All', emoji: '✨' },
    { id: 'cards', label: 'Photocards', emoji: '🃏' },
    { id: 'videos', label: 'Videos', emoji: '🎬' },
    { id: 'stickers', label: 'Stickers', emoji: '🧸' }
  ],
  items: [
    {
      id: 'sprout-welcome',
      title: 'Baby Sprout Bear',
      subtitle: 'Your very first BearFacts photocard!',
      category: 'cards',
      type: 'card',
      art: 'sprout-bear',
      accent: '#FCE7C8',
      badgeEmoji: '🌱',
      rarity: 'common',
      message: 'Your math sprout has officially started growing!',
      unlock: { type: 'sessions', count: 1, label: 'Finish 1 practice round' }
    }
  ]
};

export async function loadCatalog() {
  if (cachedCatalog) return cachedCatalog;
  try {
    const res = await fetch('./rewards/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && Array.isArray(data.items)) {
      cachedCatalog = data;
      return cachedCatalog;
    }
  } catch (err) {
    console.warn('Using fallback rewards catalog:', err);
  }
  cachedCatalog = FALLBACK_CATALOG;
  return cachedCatalog;
}

/** Check whether a milestone reward's condition is currently satisfied */
export function isMilestoneMet(item, state) {
  const u = item.unlock;
  if (!u || u.type === 'stars') return false;

  switch (u.type) {
    case 'sessions':
      return (state.sessionsCompleted || 0) >= u.count;
    case 'streakDays':
      return Math.max(state.bestDailyStreak || 0, getActiveDailyStreak(state)) >= u.count;
    case 'perfectRound':
      return (state.perfectRounds || 0) >= u.count;
    case 'totalCorrect':
      return (state.totalCorrect || 0) >= u.count;
    case 'masteredFacts':
      return getMasteryStats(state.facts).mastered >= u.count;
    default:
      return false;
  }
}

/** Progress text for locked milestone rewards, e.g. "2 / 3" */
export function getUnlockProgress(item, state) {
  const u = item.unlock;
  if (!u) return '';
  if (u.type === 'stars') {
    return `${state.stars || 0} / ${u.cost} ★`;
  }
  let current = 0;
  if (u.type === 'sessions') current = state.sessionsCompleted || 0;
  else if (u.type === 'streakDays') current = Math.max(state.bestDailyStreak || 0, getActiveDailyStreak(state));
  else if (u.type === 'perfectRound') current = state.perfectRounds || 0;
  else if (u.type === 'totalCorrect') current = state.totalCorrect || 0;
  else if (u.type === 'masteredFacts') current = getMasteryStats(state.facts).mastered;

  return `${Math.min(current, u.count)} / ${u.count}`;
}

/** Evaluate all milestone rewards and return newly unlocked item objects */
export function evaluateNewUnlocks(catalog, state) {
  const newlyUnlocked = [];
  const unlockedSet = new Set(state.unlockedRewards || []);

  for (const item of catalog.items) {
    if (unlockedSet.has(item.id)) continue;
    if (isMilestoneMet(item, state)) {
      state.unlockedRewards.push(item.id);
      recordUnlockedHistory(state, item.id);
      if (!state.unseenRewards.includes(item.id)) {
        state.unseenRewards.push(item.id);
      }
      unlockedSet.add(item.id);
      newlyUnlocked.push(item);
    }
  }
  return newlyUnlocked;
}

export function isItemUnlocked(item, state) {
  if (state.settings && state.settings.parentPreviewAll) return true;
  return (state.unlockedRewards || []).includes(item.id);
}

export function canBuyWithStars(item, state) {
  if (isItemUnlocked(item, state)) return false;
  return item.unlock && item.unlock.type === 'stars' && (state.stars || 0) >= item.unlock.cost;
}

export function buyRewardWithStars(item, state) {
  if (!canBuyWithStars(item, state)) return false;
  state.stars -= item.unlock.cost;
  if (!state.unlockedRewards.includes(item.id)) {
    state.unlockedRewards.push(item.id);
  }
  recordUnlockedHistory(state, item.id);
  return true;
}

/** Built-in SVG artwork for starter "card" rewards */
function renderCardArt(art, size = 132) {
  switch (art) {
    case 'sprout-bear':
      return renderBearSvg('happy', size);
    case 'party-bear':
      return `
        <div class="card-art-stack">
          <span class="art-prop top-left">🎉</span>
          ${renderBearSvg('celebrate', size)}
          <span class="art-prop top-right">✨</span>
        </div>`;
    case 'sailor-bear':
      return `
        <div class="card-art-stack">
          <span class="art-prop hat">⚓</span>
          ${renderBearSvg('happy', size)}
          <span class="art-prop bottom-right">🌊</span>
        </div>`;
    case 'mic-bear':
      return `
        <div class="card-art-stack">
          <span class="art-prop top-left">🎵</span>
          ${renderBearSvg('cheer', size)}
          <span class="art-prop bottom-right">🎤</span>
        </div>`;
    case 'crown-bear':
      return `
        <div class="card-art-stack">
          <span class="art-prop hat">👑</span>
          ${renderBearSvg('celebrate', size)}
          <span class="art-prop top-right">🌟</span>
        </div>`;
    case 'trophy-bear':
      return `
        <div class="card-art-stack">
          <span class="art-prop top-left">⭐</span>
          ${renderBearSvg('cheer', size)}
          <span class="art-prop bottom-right">🏆</span>
        </div>`;
    case 'cozy-moon':
      return `
        <div class="card-art-stack">
          <span class="art-prop top-right">🌙</span>
          ${renderBearSvg('sleepy', size)}
          <span class="art-prop top-left">☁️</span>
        </div>`;
    case 'honey-jar':
      return `<div class="card-emoji-hero">🍯<span class="mini-sub">🧸</span></div>`;
    case 'apple-star':
      return `<div class="card-emoji-hero">🍎<span class="mini-sub">✨</span></div>`;
    case 'flower-sprout':
      return `<div class="card-emoji-hero">🌸<span class="mini-sub">🌱</span></div>`;
    default:
      return renderBearSvg('happy', size);
  }
}

/** Render the thumbnail inside the Treasure Box grid */
export function renderRewardThumb(item, unlocked) {
  if (!unlocked) {
    return `
      <div class="reward-thumb locked-thumb">
        <div class="gift-mystery">${item.type === 'video' ? '🎞️' : '🎁'}</div>
      </div>
    `;
  }

  if (item.type === 'image') {
    return `
      <div class="reward-thumb media-thumb" style="background:${item.accent || '#FCE7C8'}">
        <img src="${escapeAttr(item.src)}" alt="${escapeAttr(item.title)}" loading="lazy"
             onerror="this.parentElement.classList.add('media-missing'); this.remove();" />
        <div class="missing-fallback">${item.badgeEmoji || '🖼️'}<span>Image</span></div>
      </div>
    `;
  }

  if (item.type === 'video') {
    const posterHtml = item.poster
      ? `<img src="${escapeAttr(item.poster)}" alt="${escapeAttr(item.title)}" loading="lazy" onerror="this.remove();" />`
      : `<div class="video-poster-placeholder">${item.badgeEmoji || '🎬'}</div>`;
    return `
      <div class="reward-thumb media-thumb video-thumb" style="background:${item.accent || '#E7F3FF'}">
        ${posterHtml}
        <div class="video-play-pill">▶</div>
      </div>
    `;
  }

  return `
    <div class="reward-thumb card-thumb" style="background:${item.accent || '#FCE7C8'}">
      ${renderCardArt(item.art, 86)}
    </div>
  `;
}

/** Render the full-size viewer body inside the Reward Showcase modal */
export function renderRewardFullMedia(item) {
  if (item.type === 'video') {
    const posterAttr = item.poster ? `poster="${escapeAttr(item.poster)}"` : '';
    const loopAttr = item.loop !== false ? 'loop' : '';
    return `
      <div class="reward-media-stage video-stage">
        <video
          class="reward-video-player"
          src="${escapeAttr(item.src)}"
          ${posterAttr}
          ${loopAttr}
          controls
          playsinline
          webkit-playsinline
          preload="metadata"
          onerror="this.outerHTML='<div class=\\'video-coming-soon\\'><div class=\\'coming-ico\\'>${item.badgeEmoji || '🎬'}</div><div>Video coming soon!</div></div>'"
        ></video>
      </div>
    `;
  }

  if (item.type === 'image') {
    return `
      <div class="reward-media-stage image-stage" style="background:${item.accent || '#FCE7C8'}">
        <img
          class="reward-full-img"
          src="${escapeAttr(item.src)}"
          alt="${escapeAttr(item.title)}"
          onerror="this.outerHTML='<div class=\\'card-emoji-hero\\'>${item.badgeEmoji || '🧸'}</div>'"
        />
      </div>
    `;
  }

  return `
    <div class="reward-media-stage card-stage" style="background:${item.accent || '#FCE7C8'}">
      ${renderCardArt(item.art, 156)}
    </div>
  `;
}

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
