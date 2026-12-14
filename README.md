# Emberlight Lake — a cozy fishing day
[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/xuning5618-png/makefun-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/xuning5618-png/makefun-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Ten casts from dawn to nightfall on a mountain lake. Charge your cast into
the shallows, midwater or the deep; watch the bobber ripple with nibbles;
strike the moment it plunges; then play the line — hold to reel, ease off
before the tension runs red and snaps, but never let it go slack or the
fish slips away. Every catch lands in your creel and your species dex.
Sell the day's catch, upgrade your rod, line, bait and bobber, and come
back at dusk, when the legendary fish start to bite.

## How to play

- **Cast** — hold `SPACE` (or press & hold mouse / touch) to charge power,
  release to cast. Farther water means bigger, rarer fish.
- **Hook** — nibbles ripple the bobber; when it plunges with a red `!`,
  press `SPACE` / tap immediately. Better bobbers widen the window.
- **Reel** — hold to reel in, release to ease tension. Red tension snaps
  the line, slack line loses the fish. Fish surge — ride the surges.
- **Dex** — 14 original species with rarity, habitat depth and weight
  records; undiscovered ones show as silhouettes with habitat hints.
- **Shop** — sell the creel and upgrade four gear lines (rod, line, bait,
  bobber), five tiers each, all affecting real gameplay numbers.
- **The day** — 10 casts; the sky slides dawn → noon → dusk → night and
  rare species wake at dusk. Nightfall settles the creel log.
- **Keys** — `SPACE` action · `B` dex · `S` shop · `L` log · `Esc`/`P`
  pause · `M` mute · `H` help · `1–4` buy in shop. Mouse and touch work
  everywhere the keyboard does. Progress, dex, coins and mute persist in
  `localStorage`.

Everything is drawn with Canvas paths and every sound is synthesized with
WebAudio — no libraries, no network requests, no external assets.

## Run it

```sh
node serve.ts            # static preview on http://localhost:8094
node main.ts             # build the make.fun dossier into ./out (or $MAKEFUN_OUTPUT_DIR)
```

Or open `game/index.html` through any static file server. Screenshot
scenes: `?setup=title|reel|catch|shop|dex|log`.

## Layout

- `game/index.html` — page shell
- `game/src/data.js` — species table, gear catalogue, sky keyframes
- `game/src/audio.js` — WebAudio synth (events + ambient lake bed)
- `game/src/engine.js` — fishing loop, creel, shop, dex, day cycle, saves
- `game/src/render.js` — parametric Canvas artwork and all screens
- `game/src/main.js` — input routing (keyboard/mouse/touch) and frame loop
- `main.ts` — copies `game/` + `screenshots/` to the output dir, writes `dossier.json`
- `serve.ts` — tiny static preview server (port 8094)
- `vendor/makefun-game.ts` — make.fun's dossier library (copied as instructed)
- `screenshots/` — four 1280×800 renders of the real game

## License

MIT — see [LICENSE](LICENSE).
