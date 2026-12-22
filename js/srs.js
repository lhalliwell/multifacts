/**
 * Anki-inspired Spaced Repetition Engine for 1x1 through 10x10 multiplication facts.
 *
 * Facts are stored canonically as unordered pairs (a <= b), giving 55 unique facts.
 * When displayed, operands are shown in a varied order (e.g., 7 x 8 or 8 x 7) so she
 * builds fluency both ways without having to grind identical pairs twice.
 */

export const MAX_FACTOR = 10;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Response time thresholds (ms) to infer Anki-like rating automatically
const EASY_MS = 3200;
const GOOD_MS = 7500;

/** Canonical fact ID, e.g. factId(8, 7) -> "7x8" */
export function factId(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return `${lo}x${hi}`;
}

/** Generate the initial 55-fact map for 1x1..10x10 */
export function createInitialFacts() {
  const facts = {};
  for (let a = 1; a <= MAX_FACTOR; a++) {
    for (let b = a; b <= MAX_FACTOR; b++) {
      const id = `${a}x${b}`;
      facts[id] = {
        id,
        a,
        b,
        // box: 0=new, 1=tricky, 2=practicing, 3=strong, 4=mastered
        box: 0,
        ease: 2.3,
        intervalHours: 0,
        dueAt: 0,
        seen: 0,
        correct: 0,
        lapses: 0,
        streak: 0,
        avgMs: null,
        lastSeenAt: 0,
        lastWrongAt: 0,
        lastFlipped: false,
        pinned: false,
        // Rolling last 5 attempts: true (correct) / false (wrong)
        recent: []
      };
    }
  }
  return facts;
}

/** Ensure any missing facts or fields from older saves are filled cleanly */
export function normalizeFacts(savedFacts = {}) {
  const base = createInitialFacts();
  for (const id of Object.keys(base)) {
    if (savedFacts[id]) {
      const merged = {
        ...base[id],
        ...savedFacts[id],
        recent: Array.isArray(savedFacts[id].recent)
          ? savedFacts[id].recent.slice(-5)
          : []
      };
      // Clamp legacy box 5 saves cleanly into the 5-state 0..4 model
      if (merged.box > 4) merged.box = 4;
      base[id] = merged;
    }
  }
  return base;
}

/** Is a fact considered "easy anchor" (1s, 2s, 5s, 10s)? */
export function isEasyAnchor(a, b) {
  return a === 1 || b === 1 || a === 10 || b === 10 || a === 2 || b === 2 || a === 5 || b === 5;
}

/** Is a fact in the classic "rusty middle" (3..9 x 3..9)? */
export function isCoreFact(a, b) {
  return a >= 3 && a <= 9 && b >= 3 && b <= 9;
}

/**
 * Record an attempt on a fact and update its Anki-like schedule.
 * Returns { updatedFact, rating: 'again' | 'hard' | 'good' | 'easy', leveledUp }
 */
export function recordAttempt(fact, isCorrect, responseMs, now = Date.now(), isRetryInSession = false) {
  const prevBox = fact.box;
  const next = {
    ...fact,
    seen: fact.seen + 1,
    lastSeenAt: now,
    // One-shot pin: once practiced in the next round, auto-unpin (SRS handles follow-ups naturally)
    pinned: false,
    recent: [...(fact.recent || []), isCorrect].slice(-5)
  };

  if (isCorrect) {
    next.correct = fact.correct + 1;
    next.streak = fact.streak + 1;
    const clampedMs = Math.max(400, Math.min(25000, responseMs || 3500));
    next.avgMs = fact.avgMs == null ? clampedMs : Math.round(fact.avgMs * 0.65 + clampedMs * 0.35);

    // If this was an in-session rematch right after a miss, hold its current tier
    // (don't demote a slipped Strong fact, and schedule a short follow-up review)
    if (isRetryInSession) {
      next.box = Math.max(1, fact.box);
      next.intervalHours = 6;
      next.dueAt = now + 6 * HOUR_MS;
      return { updatedFact: next, rating: 'hard', leveledUp: false };
    }

    let rating = 'good';
    if (clampedMs <= EASY_MS) {
      rating = 'easy';
    } else if (clampedMs > GOOD_MS) {
      rating = 'hard';
    }

    if (rating === 'easy') {
      // Fast confident answer: easy anchors (1s/2s/5s/10s) jump straight to Strong (3)
      if (fact.box === 0) {
        next.box = isEasyAnchor(fact.a, fact.b) ? 3 : 2;
      } else {
        next.box = Math.min(4, fact.box + 1);
      }
      next.ease = Math.min(3.0, +(fact.ease + 0.1).toFixed(2));
      next.intervalHours = computeIntervalHours(next.box, fact.intervalHours, next.ease, 'easy');
    } else if (rating === 'good') {
      next.box = Math.min(4, fact.box === 0 ? 2 : fact.box + 1);
      next.intervalHours = computeIntervalHours(next.box, fact.intervalHours, next.ease, 'good');
    } else {
      // Correct, just took a moment to think — gentle advancement, shorter interval to build speed
      next.box = fact.box === 0 ? 2 : Math.min(3, fact.box + (fact.box < 3 ? 1 : 0));
      next.ease = Math.max(1.5, +(fact.ease - 0.05).toFixed(2));
      next.intervalHours = computeIntervalHours(next.box, fact.intervalHours, next.ease, 'hard');
    }

    next.dueAt = now + next.intervalHours * HOUR_MS;

    return {
      updatedFact: next,
      rating,
      leveledUp: next.box > prevBox && next.box >= 3
    };
  }

  // Wrong answer ("Again") — graceful 1-tier step-down so a single fat-finger on
  // Black Belt (4) or Strong (3) doesn't slam straight down to "Oh, fluff!" (1).
  next.lapses = fact.lapses + 1;
  next.streak = 0;
  if (fact.box >= 4) {
    next.box = 3; // Black Belt -> Strong
  } else if (fact.box === 3) {
    next.box = 2; // Strong -> Training
  } else {
    next.box = 1; // New / Training / Oh, fluff! -> Oh, fluff!
  }
  next.ease = Math.max(1.3, +(fact.ease - 0.2).toFixed(2));
  next.intervalHours = 0;
  next.dueAt = now;
  next.lastWrongAt = now;

  return { updatedFact: next, rating: 'again', leveledUp: false };
}

function computeIntervalHours(box, prevHours, ease, rating) {
  const baseByBox = {
    1: 4,
    2: 20,
    3: 96,  // 4 days (Strong)
    4: 336  // 14 days (Mastered)
  };
  let hrs = baseByBox[box] || 12;
  if (prevHours > 0 && box >= 3) {
    const mult = rating === 'easy' ? ease * 1.25 : rating === 'hard' ? 1.15 : ease;
    hrs = Math.max(hrs, Math.round(prevHours * mult));
  }
  if (rating === 'hard') {
    hrs = Math.round(hrs * 0.65);
  } else if (rating === 'easy' && box >= 3) {
    hrs = Math.round(hrs * 1.25);
  }
  return Math.min(45 * 24, Math.max(4, hrs));
}

/**
 * Compute an urgency score for a fact: higher means "more valuable to drill right now".
 * Explicitly favors recently missed facts (Anki-like) without drowning out everything else.
 */
export function factUrgency(fact, now = Date.now()) {
  let score = 0;

  // 1. Pinned by kid/parent from the grid
  if (fact.pinned) score += 120;

  // 2. Recently wrong boost (strongest within 3 days, gentle tail up to 14 days)
  if (fact.lastWrongAt > 0) {
    const ageDays = (now - fact.lastWrongAt) / DAY_MS;
    if (ageDays < 14) {
      score += Math.max(10, 85 - ageDays * 5.5);
    }
  }

  // 3. Recent miss ratio from last 5 attempts
  if (fact.recent && fact.recent.length > 0) {
    const misses = fact.recent.filter((ok) => !ok).length;
    score += (misses / fact.recent.length) * 65;
  }

  // 4. Box / relearning status
  if (fact.box === 1) score += 70;
  else if (fact.box === 2) {
    // Only boost box-2 heavily if it's actually due or was recently missed
    const isDue = fact.dueAt > 0 && now >= fact.dueAt;
    score += isDue ? 32 : 12;
  }

  // 5. Overdue in Anki schedule
  if (fact.seen > 0 && fact.dueAt > 0 && now >= fact.dueAt) {
    const overdueDays = (now - fact.dueAt) / DAY_MS;
    score += 30 + Math.min(45, overdueDays * 8);
  }

  // 6. Slow response time (knows it, just rusty)
  if (fact.avgMs != null && fact.avgMs > 6000) {
    score += Math.min(25, (fact.avgMs - 6000) / 300);
  }

  // 7. Unseen facts: gently prefer core 3..9 facts, but overlap with 1s/2s/10s
  // so the whole 10x10 board gets explored naturally over the first ~4 rounds
  if (fact.seen === 0) {
    score += isCoreFact(fact.a, fact.b) ? 34 : 26;
  }

  // Jitter so consecutive rounds feel fresh and mixed
  score += Math.random() * 18;
  return score;
}

/**
 * Build a balanced practice queue of `count` unique facts (10, 15, or 20).
 * Mixes:
 *  - Tricky / recently missed facts (~40%)
 *  - Due / unseen review facts (~40%)
 *  - Confidence boosters (~20%)
 * Starts Question #1 with a friendly warm-up fact and avoids awkward repeats.
 */
export function buildSessionQueue(factsMap, count = 15, now = Date.now()) {
  const all = Object.values(factsMap);

  const tricky = [];
  const reviewOrNew = [];
  const strong = [];

  for (const f of all) {
    const recentMisses = (f.recent || []).filter((x) => !x).length;
    const recentlyWrong = f.lastWrongAt > 0 && (now - f.lastWrongAt) < 10 * DAY_MS;

    if (f.pinned || f.box === 1 || recentMisses >= 2 || (recentlyWrong && f.box <= 2)) {
      tricky.push(f);
    } else if (f.box >= 3 && (!f.dueAt || now < f.dueAt)) {
      strong.push(f);
    } else {
      reviewOrNew.push(f);
    }
  }

  const sortByUrgency = (arr) =>
    arr
      .map((f) => ({ f, u: factUrgency(f, now) }))
      .sort((x, y) => y.u - x.u)
      .map((x) => x.f);

  const trickySorted = sortByUrgency(tricky);
  const reviewSorted = sortByUrgency(reviewOrNew);
  // Confidence boosters: pick ones we haven't seen most recently
  const strongSorted = [...strong].sort(
    (x, y) => (x.lastSeenAt || 0) - (y.lastSeenAt || 0) + (Math.random() - 0.5) * DAY_MS
  );

  const targetTricky = Math.min(trickySorted.length, Math.round(count * 0.42));
  const targetStrong = Math.min(strongSorted.length, Math.max(2, Math.round(count * 0.18)));

  const chosen = [];
  const usedIds = new Set();
  const addFrom = (list, limit) => {
    let added = 0;
    for (const f of list) {
      if (added >= limit || chosen.length >= count) break;
      if (!usedIds.has(f.id)) {
        usedIds.add(f.id);
        chosen.push(f);
        added++;
      }
    }
  };

  addFrom(trickySorted, targetTricky);
  addFrom(strongSorted, targetStrong);
  addFrom(reviewSorted, count - chosen.length);
  // Fill any remainder from all facts sorted by urgency
  if (chosen.length < count) {
    addFrom(sortByUrgency(all), count - chosen.length);
  }

  // Order nicely: pick a warm-up friendly fact for slot 0, then spread tricky facts out
  const ordered = arrangeSmoothly(chosen);

  return ordered.map((f) => {
    // Alternate / randomize operand display order (7x8 vs 8x7)
    let flip = f.a !== f.b && Math.random() < 0.5;
    if (f.a !== f.b && f.seen > 0) {
      flip = Math.random() < 0.72 ? !f.lastFlipped : f.lastFlipped;
    }
    return {
      factId: f.id,
      left: flip ? f.b : f.a,
      right: flip ? f.a : f.b,
      answer: f.a * f.b,
      flipped: flip,
      isRetry: false
    };
  });
}

function arrangeSmoothly(facts) {
  if (facts.length <= 2) return facts;

  // Pick a warm-up first question (strong or easy anchor if available)
  let warmupIdx = facts.findIndex((f) => f.box >= 3);
  if (warmupIdx === -1) warmupIdx = facts.findIndex((f) => isEasyAnchor(f.a, f.b));
  if (warmupIdx === -1) warmupIdx = 0;

  const first = facts[warmupIdx];
  const rest = facts.filter((_, i) => i !== warmupIdx);

  // Shuffle rest, then softly avoid consecutive facts sharing both factors or being too similar
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }

  const result = [first];
  const pool = [...rest];
  while (pool.length > 0) {
    const prev = result[result.length - 1];
    // Prefer a fact that doesn't share the exact same factor if one exists
    let pickIdx = pool.findIndex(
      (f) => f.a !== prev.a && f.a !== prev.b && f.b !== prev.a && f.b !== prev.b
    );
    if (pickIdx === -1) pickIdx = 0;
    result.push(pool.splice(pickIdx, 1)[0]);
  }
  return result;
}

/**
 * Generate a friendly, kid-readable mental-math tip for a missed fact.
 * Helps a 9-year-old build real number sense instead of blind guessing!
 */
export function getHelpfulTip(left, right) {
  const product = left * right;
  const lo = Math.min(left, right);
  const hi = Math.max(left, right);

  if (lo === 1) return `Anything × 1 stays itself: ${hi}!`;
  if (hi === 10) return `Multiplying by 10 adds a 0: ${lo} → ${product}!`;
  if (lo === 2) return `Double ${hi}: ${hi} + ${hi} = ${product}!`;
  if (lo === 5) {
    const halfTen = (hi * 10) / 2;
    return `Half of ${hi} × 10 (${hi * 10}) is ${halfTen}!`;
  }
  if (hi === 9 || lo === 9) {
    const other = hi === 9 ? lo : hi;
    return `9s trick: ${other} × 10 = ${other * 10}, minus ${other} = ${product}!`;
  }
  if (lo === 4) {
    return `Double ${hi} twice: ${hi * 2}, then ${product}!`;
  }
  if (lo === 3) {
    return `${hi} × 2 = ${hi * 2}, plus one more ${hi} = ${product}!`;
  }
  if (lo === hi) {
    return `Square fact! ${lo} × ${lo - 1} = ${lo * (lo - 1)}, plus ${lo} = ${product}.`;
  }
  if (hi - lo === 1) {
    return `Near a square: ${lo} × ${lo} = ${lo * lo}, plus ${lo} = ${product}!`;
  }
  if (lo === 6) {
    return `5 × ${hi} = ${5 * hi}, plus one more ${hi} = ${product}!`;
  }
  if (lo === 8) {
    return `Double ${hi} three times: ${hi * 2} → ${hi * 4} → ${product}!`;
  }
  // e.g. 7x8 or 7x9 etc.
  return `Break it up: 5 × ${hi} = ${5 * hi}, plus ${lo - 5} × ${hi} = ${(lo - 5) * hi} → ${product}!`;
}

/** Compute overall mastery summary stats (Strong = box >= 3, matching every green cell on the grid) */
export function getMasteryStats(factsMap) {
  const all = Object.values(factsMap);
  let strong = 0;     // box >= 3 (Strong + Mastered — all green cells!)
  let mastered = 0;   // box === 4
  let practicing = 0; // box === 2
  let tricky = 0;     // box === 1
  let unseen = 0;     // box === 0

  for (const f of all) {
    if (f.box >= 3) {
      strong++;
      if (f.box >= 4) mastered++;
    } else if (f.box === 2) {
      practicing++;
    } else if (f.box === 1) {
      tricky++;
    } else {
      unseen++;
    }
  }

  return {
    total: all.length,
    strong,
    mastered: strong, // keep alias so existing reward rules count all Strong+Mastered facts consistently
    pureMastered: mastered,
    learning: practicing,
    tricky,
    unseen,
    percent: Math.round((strong / all.length) * 100)
  };
}

/** Return top tricky/rusty facts for Parent View */
export function getTrickyFacts(factsMap, limit = 8) {
  return Object.values(factsMap)
    .filter((f) => f.lapses > 0 || f.box === 1 || f.pinned)
    .sort((a, b) => {
      const aScore = (a.pinned ? 100 : 0) + (a.box === 1 ? 40 : 0) + a.lapses * 12 + (a.lastWrongAt ? 10 : 0);
      const bScore = (b.pinned ? 100 : 0) + (b.box === 1 ? 40 : 0) + b.lapses * 12 + (b.lastWrongAt ? 10 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}
