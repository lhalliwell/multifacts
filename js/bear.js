/**
 * Animated SVG mascot for Sensei Jong Bear:
 * Warm brown plush bear wearing his signature backwards royal-blue cap,
 * green sprout peeking out the top, shiny dark button eyes with warm highlights,
 * no nose, sweet stitched smile, rosy pink cheeks, and red yarn Sensei belt!
 */

const MOOD_MESSAGES = {
  idle: [
    "Button eyes popped open. Boof!",
    "Listen up, Karate Club! Ready to train?",
    "No bones, just muscles. Let's go!",
    "Ready for a quick Dojo round?",
    "Grand Penguin says: Honk. Let's go!"
  ],
  streakIdle: [
    "Abuelo Owl is watching your streak 👀",
    "900-day streak energy! Let's go!",
    "Keep the streak alive — Boof!",
    "The Dojo is proud of this streak!"
  ],
  poke: [
    "Boof!",
    "KI-YA!",
    "I am a hero bear!",
    "Bear Down!",
    "No autographs!",
    "Calculated.",
    "Honk! (Penguin impression)",
    "Yum yum? — wait, that's Gizmo."
  ],
  retry: [
    "Rematch time! KI-YA!",
    "Back from tactical retreat!",
    "Round 2 — you got this!",
    "Show this fact who's Sensei!"
  ],
  rematchWin: [
    "Rematch conquered! KI-YA!",
    "Boom! Got it this time!",
    "Doctor Deer says: cured!",
    "Tactical comeback! 🥋",
    "Sweet revenge! Scoreboard!"
  ],
  cheer: [
    "KI-YA!",
    "A-ha! Easy!",
    "Calculated.",
    "Bear Down!",
    "Scoreboard!",
    "Pure Karate Stuffing!",
    "No bones, just muscles!",
    "Bam! Clean hit.",
    "Boof! Nailed it!",
    "Honk! Penguin approves.",
    "Gizmo says: Yum yum!",
    "Fun Guy approves these vibes!",
    "Fast as Pinky Paws!",
    "Archie couldn't even hide from that!",
    "Pirate King math! 🏴‍☠️",
    "Sensei is impressed!"
  ],
  streak: [
    "Abuelo Owl approves this streak!",
    "900-day streak energy! 🔥",
    "Black Belt energy!!",
    "Flawless authority!",
    "Unstoppable Karate Club!",
    "Paradise gives a silent nod.",
    "Owl's streak is shaking! 👀",
    "Too fast! Pure Dojo power!",
    "VIP Nightstand level!!",
    "Grand Penguin: Honk!! 🐧"
  ],
  gentle: [
    "Oh, fluff! Let's check the trick.",
    "Oh, fluff! Tactical retreat!",
    "Code Red! Doctor Deer says try again!",
    "Even Sensei misses a spin kick!",
    "Oh, fluff! We'll rematch this one.",
    "Little Deer fainted — let's check!"
  ],
  celebrate: [
    "Meeting adjourned! Time for imaginary pizza.",
    "Bam. Flawless execution.",
    "Abuelo Owl's streak is safe today!",
    "Bear Down! Awesome training!",
    "Grand Penguin salutes you: Honk!",
    "Time for a Star-Beaks Pink Drink!"
  ],
  perfect: [
    "Flawless authority. Paradise approves!",
    "Not a single 'Oh, fluff!' all round!",
    "Pure Black Belt perfection!",
    "Zero misses! Even Abuelo Owl is speechless!"
  ]
};

// Non-repeating shuffle bags per category so lines never repeat back-to-back
const bags = {};
const lastPicked = {};

export function randomMoodLine(category) {
  const list = MOOD_MESSAGES[category] || MOOD_MESSAGES.idle;
  if (!bags[category] || bags[category].length === 0) {
    const shuffled = [...list];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    // Avoid repeating the very last line across bag refill boundaries
    if (shuffled.length > 1 && shuffled[shuffled.length - 1] === lastPicked[category]) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [shuffled[shuffled.length - 1], shuffled[0]];
    }
    bags[category] = shuffled;
  }
  const pick = bags[category].pop();
  lastPicked[category] = pick;
  return pick;
}

/**
 * Render the interactive Sensei Jong Bear SVG.
 * mood: 'happy' | 'cheer' | 'think' | 'gentle' | 'celebrate' | 'sleepy'
 */
export function renderBearSvg(mood = 'happy', size = 120) {
  const isCheer = mood === 'cheer' || mood === 'celebrate';
  const isGentle = mood === 'gentle';
  const isThink = mood === 'think';
  const isSleepy = mood === 'sleepy';

  let eyesSvg = `
    <!-- Shiny dark button eyes with warm light-brown lower highlight & soft eyelid arc -->
    <path d="M58 88 Q66 83 74 88" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.78"/>
    <path d="M106 88 Q114 83 122 88" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.78"/>
    <g class="bear-eyes-blink">
      <circle cx="66" cy="98" r="7.2" fill="#2A1910"/>
      <circle cx="63.5" cy="95.5" r="2.4" fill="#FFFDF9"/>
      <circle cx="68.5" cy="101" r="2.1" fill="#C69168"/>
      <circle cx="114" cy="98" r="7.2" fill="#2A1910"/>
      <circle cx="111.5" cy="95.5" r="2.4" fill="#FFFDF9"/>
      <circle cx="116.5" cy="101" r="2.1" fill="#C69168"/>
    </g>
  `;

  if (isCheer) {
    eyesSvg = `
      <!-- Joyful curved happy eyes + sparkles -->
      <path d="M58 99 Q66 89 74 99" stroke="#2A1910" stroke-width="3.8" stroke-linecap="round" fill="none"/>
      <path d="M106 99 Q114 89 122 99" stroke="#2A1910" stroke-width="3.8" stroke-linecap="round" fill="none"/>
      <path d="M34 78 L37 71 L40 78 L47 81 L40 84 L37 91 L34 84 L27 81 Z" fill="#F4B942" class="bear-sparkle"/>
      <path d="M144 74 L146.5 68 L149 74 L155 76.5 L149 79 L146.5 85 L144 79 L138 76.5 Z" fill="#F4B942" class="bear-sparkle"/>
    `;
  } else if (isSleepy) {
    eyesSvg = `
      <path d="M58 99 Q66 104 74 99" stroke="#2A1910" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M106 99 Q114 104 122 99" stroke="#2A1910" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    `;
  } else if (isGentle) {
    eyesSvg = `
      <path d="M58 89 Q66 85 74 90" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <path d="M106 90 Q114 85 122 89" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <circle cx="66" cy="99" r="6.8" fill="#2A1910"/>
      <circle cx="64" cy="96.5" r="2.5" fill="#FFFDF9"/>
      <circle cx="68.5" cy="101.8" r="2" fill="#C69168"/>
      <circle cx="114" cy="99" r="6.8" fill="#2A1910"/>
      <circle cx="112" cy="96.5" r="2.5" fill="#FFFDF9"/>
      <circle cx="116.5" cy="101.8" r="2" fill="#C69168"/>
    `;
  } else if (isThink) {
    eyesSvg = `
      <path d="M58 87 Q66 82 74 87" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <path d="M106 85 Q114 80 122 86" stroke="#6E4125" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <circle cx="67.5" cy="97" r="7" fill="#2A1910"/>
      <circle cx="65.5" cy="94.5" r="2.3" fill="#FFFDF9"/>
      <circle cx="70" cy="100" r="2" fill="#C69168"/>
      <circle cx="115.5" cy="97" r="7" fill="#2A1910"/>
      <circle cx="113.5" cy="94.5" r="2.3" fill="#FFFDF9"/>
      <circle cx="118" cy="100" r="2" fill="#C69168"/>
    `;
  }

  let mouthSvg = `<path d="M82 113 Q90 121 98 113" stroke="#3A2215" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
  if (isCheer) {
    mouthSvg = `
      <path d="M80 111 Q90 125 100 111 Z" fill="#E87A88" stroke="#3A2215" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M84 117 Q90 122 96 117" fill="#F8A9B4"/>
    `;
  } else if (isGentle) {
    mouthSvg = `<path d="M83 116 Q90 113 97 116" stroke="#3A2215" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  } else if (isThink) {
    mouthSvg = `<circle cx="92" cy="116" r="3.2" fill="#3A2215"/>`;
  }

  const pawsSvg = isCheer
    ? `
      <!-- Raised karate-cheer paws -->
      <ellipse cx="44" cy="145" rx="15" ry="12" transform="rotate(-28 44 145)" fill="#A87049"/>
      <ellipse cx="43" cy="145" rx="7" ry="5.5" transform="rotate(-28 43 145)" fill="#E6C3A1"/>
      <ellipse cx="136" cy="145" rx="15" ry="12" transform="rotate(28 136 145)" fill="#A87049"/>
      <ellipse cx="137" cy="145" rx="7" ry="5.5" transform="rotate(28 137 145)" fill="#E6C3A1"/>
    `
    : `
      <!-- Cozy resting paws -->
      <ellipse cx="54" cy="156" rx="14" ry="11" transform="rotate(15 54 156)" fill="#A87049"/>
      <ellipse cx="126" cy="156" rx="14" ry="11" transform="rotate(-15 126 156)" fill="#A87049"/>
    `;

  const uid = `b${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg class="sprout-bear mood-${mood}" width="${size}" height="${size}" viewBox="0 0 180 182" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}-fur" cx="44%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#C28C63"/>
          <stop offset="100%" stop-color="#9A643F"/>
        </radialGradient>
        <radialGradient id="${uid}-belly" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stop-color="#F2D7B6"/>
          <stop offset="100%" stop-color="#E4BE95"/>
        </radialGradient>
        <linearGradient id="${uid}-cap" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#377ED6"/>
          <stop offset="100%" stop-color="#1E5AA8"/>
        </linearGradient>
      </defs>

      <!-- Soft floor shadow -->
      <ellipse cx="90" cy="173" rx="46" ry="7" fill="#C9A882" opacity="0.32"/>

      <g class="bear-body-group">
        <!-- Chubby plush torso -->
        <ellipse cx="90" cy="148" rx="40" ry="26" fill="url(#${uid}-fur)"/>
        <ellipse cx="90" cy="152" rx="24" ry="17" fill="url(#${uid}-belly)"/>

        <!-- Sensei red yarn karate belt -->
        <path d="M51 151 Q90 160 129 151" stroke="#D94545" stroke-width="6.5" stroke-linecap="round" fill="none"/>
        <path d="M51 151 Q90 160 129 151" stroke="#F06B6B" stroke-width="1.6" stroke-dasharray="4 5" stroke-linecap="round" fill="none" opacity="0.7"/>
        <!-- Yarn belt knot + dangling ends -->
        <path d="M88 156 L82 168" stroke="#C73838" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M93 156 L100 167" stroke="#D94545" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="90" cy="155" r="5" fill="#E04F4F" stroke="#B62F2F" stroke-width="1.2"/>

        <!-- Round teddy ears -->
        <circle cx="46" cy="68" r="20" fill="url(#${uid}-fur)"/>
        <circle cx="46" cy="68" r="10.5" fill="#E6C3A1"/>
        <circle cx="134" cy="68" r="20" fill="url(#${uid}-fur)"/>
        <circle cx="134" cy="68" r="10.5" fill="#E6C3A1"/>

        <!-- Round plush head -->
        <ellipse cx="90" cy="102" rx="56" ry="48" fill="url(#${uid}-fur)"/>

        <!-- Backwards royal-blue baseball cap (Dodgers vibe!) -->
        <g class="bear-cap">
          <!-- Backwards brim sticking out to the right -->
          <path d="M118 57 Q144 54 150 63 Q146 72 122 69 Z" fill="#184C91"/>
          <!-- Main dome -->
          <path d="M52 66 C54 38 72 32 90 32 C108 32 126 38 128 66 Q90 58 52 66 Z" fill="url(#${uid}-cap)"/>
          <!-- Cap stitching & snapback keyhole on front (since it's backwards!) -->
          <path d="M90 33 L90 58" stroke="#5EA0EE" stroke-width="1.4" opacity="0.55"/>
          <path d="M77 61 A13 10 0 0 1 103 61 Z" fill="#A9744D"/>
          <rect x="78" y="57" width="24" height="4.2" rx="2" fill="#174785"/>
          <circle cx="85" cy="59.1" r="1" fill="#89BAF5"/>
          <circle cx="90" cy="59.1" r="1" fill="#89BAF5"/>
          <circle cx="95" cy="59.1" r="1" fill="#89BAF5"/>
          <!-- Top cap button -->
          <ellipse cx="90" cy="33" rx="6" ry="3.2" fill="#174785"/>
        </g>

        <!-- Signature green sprout peeking happily out the top of his cap! -->
        <g class="bear-sprout">
          <path d="M90 33 Q89 20 90 14" stroke="#4D9E43" stroke-width="3.6" stroke-linecap="round" fill="none"/>
          <path d="M90 19 C78 16 70 8 76 4 C82 0 90 9 90 19 Z" fill="#77CA63"/>
          <path d="M90 17 C102 14 109 6 104 2 C98 -1 90 8 90 17 Z" fill="#5CB64C"/>
        </g>

        <!-- Little forehead hair tuft peeking under cap -->
        <path d="M74 63 Q84 74 92 64 Q98 73 106 63" fill="#8D5836" opacity="0.48"/>

        <!-- Eyes -->
        ${eyesSvg}

        <!-- Rosy pink cheeks -->
        <ellipse cx="50" cy="112" rx="10.5" ry="7.2" fill="#F69BAE" opacity="${isCheer ? '0.88' : '0.72'}"/>
        <ellipse cx="130" cy="112" rx="10.5" ry="7.2" fill="#F69BAE" opacity="${isCheer ? '0.88' : '0.72'}"/>

        <!-- Sweet minimalist stitched smile (no nose) -->
        ${mouthSvg}

        <!-- Paws -->
        ${pawsSvg}
      </g>
    </svg>
  `;
}
