# BearFacts 🌱🧸

A cozy, mobile-first iOS PWA for practicing **1×1 through 10×10** multiplication facts—themed around a warm sprout-bear mascot, powered by an Anki-like spaced repetition engine, and built with an easy framework for adding custom unlockable images and videos.

## Features
- **Anki-style smart 10×10 practice:** Automatically prioritizes recently missed or rusty facts, re-tests missed facts a few questions later in the same round with a gentle mental-math tip, and mixes in confident facts to keep rounds fun.
- **Zero-keyboard-jump iPhone numpad:** Big chunky touch keys (`0–9`, `⌫`, `✓`) designed to fit on one iPhone screen with no scrolling.
- **15-question rounds** with adaptive spaced repetition that quietly brings back missed or rusty facts.
- **10×10 Mastery Garden:** Visual heatmap of all 55 unique facts alongside streak, stars, and perfect rounds; tap any square to see the mental-math trick or pin it for the next round.
- **Streaks, Stars & Extensible Treasure Box:** Starter photocards & stickers with evenly paced unlocks across milestones and stars, and you can drop in your own `.png` / `.jpg` / `.gif` / `.mp4` rewards anytime—see [rewards/README.md](rewards/README.md).
- **Settings & Media (`⚙️`):** Toggle **Preview All Rewards** to test new uploads, or export/import progress backups.
- **Zero build step & offline-ready:** Plain HTML/CSS/ES Modules + Service Worker.

---

## Try it locally on your Mac (or iPhone on the same Wi-Fi)

```bash
cd /Users/luke/code/multifacts
python3 -m http.server 8080
```
Then open `http://localhost:8080` in Safari or Chrome (physical keyboard numbers + Enter work too!).

---

## Install on her iPhone (Free, Never Expires)

1. Push this folder to a GitHub repository (public or private with Pages enabled).
2. In the repo's **Settings → Pages**, set **Source** to `Deploy from a branch` (`main` / `/ (root)`).
3. *(If Screen Time uses Allowed Websites Only)* Add `https://<your-username>.github.io` to her allowed websites in Screen Time.
4. Open the GitHub Pages URL in **Safari** on her iPhone.
5. Tap **Share** (`↑`) → **Add to Home Screen** → **Add**.

It will appear with the BearFacts sprout-bear icon and open full-screen like a native app!

---

## Adding Custom Images & Videos Later

See [rewards/README.md](rewards/README.md) for the exact format and copy-paste examples for adding custom photocards and short videos to `rewards/media/` and `rewards/catalog.json`.
