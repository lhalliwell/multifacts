# Adding Custom Rewards (Images, Videos, & Cards)

All unlockable goodies live in **`rewards/catalog.json`**, and any custom image or video files go inside **`rewards/media/`**.

No build step is needed—just drop your file in, add an entry to `catalog.json`, and deploy/refresh!

---

## 1. Drop your media files into `rewards/media/`

- **Images:** `.png`, `.jpg`, `.webp`, or `.gif` (square `1:1` or portrait `3:4` photocard proportions look great!)
- **Videos:** `.mp4` (H.264 + AAC audio works best on iPhone Safari!). Keep clips short (3–15 seconds) so they load snappily on mobile. Optionally include a `.jpg`/`.png` poster thumbnail.

---

## 2. Add an entry to `rewards/catalog.json`

### Example: Custom Video Reward
```json
{
  "id": "plush-bear-dance-01",
  "title": "Plushie Disco Party",
  "subtitle": "All the bears celebrate!",
  "category": "videos",
  "type": "video",
  "src": "rewards/media/plush-disco.mp4",
  "poster": "rewards/media/plush-disco-poster.jpg",
  "loop": true,
  "badgeEmoji": "🎬",
  "rarity": "special",
  "message": "You earned a silly bear dance!",
  "unlock": {
    "type": "stars",
    "cost": 30,
    "label": "Unlock with 30 stars"
  }
}
```

### Example: Custom Image / Photocard Reward
```json
{
  "id": "jjongbear-boba",
  "title": "Boba Tea Bear",
  "subtitle": "Limited edition photocard",
  "category": "cards",
  "type": "image",
  "src": "rewards/media/bear-boba.png",
  "badgeEmoji": "🧋",
  "rarity": "rare",
  "message": "Extra pearls for extra smart math!",
  "unlock": {
    "type": "sessions",
    "count": 5,
    "label": "Finish 5 practice rounds"
  }
}
```

---

## 3. Supported Unlock Rules (`unlock`)

| `unlock.type` | Field | Example |
|---|---|---|
| `"stars"` | `cost` | Spend earned stars in the Treasure Box (e.g., `"cost": 25` — one 15-question round earns ~15–25 stars) |
| `"sessions"` | `count` | Auto-unlocks after finishing N rounds |
| `"streakDays"` | `count` | Auto-unlocks on an N-day daily streak |
| `"perfectRound"` | `count` | Auto-unlocks after N rounds with 100% accuracy |
| `"totalCorrect"` | `count` | Auto-unlocks after N total correct answers |
| `"masteredFacts"` | `count` | Auto-unlocks when N unique facts (out of 55) reach Mastery |

---

## 4. Supported Rarities (`rarity`)

- `"common"` — warm biscuit frame
- `"rare"` — rosy-berry sparkle frame
- `"special"` — sprout-mint holo frame
- `"legendary"` — golden crown shimmer frame

---

## 5. Testing New Content on iPhone

1. Open the app and tap the small **gear icon** (top-right on Home) to open **Parent Tools**.
2. Turn on **Preview All Rewards** to unlock every item temporarily and test your videos/images right away!
3. After updating `catalog.json` on GitHub Pages, the app fetches the fresh catalog automatically when online. (If you also changed JS/CSS files, bump `CACHE_VERSION` at the top of `sw.js`.)
