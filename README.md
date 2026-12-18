# Tidebound Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/aldi235/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/aldi235/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A three-lane card duel against the Warden of the Deep, built for make.fun's
["Make the best card game"](https://make.fun/bounty/best-card-game-20261218-0000)
bounty. Static files, no build step, no network: open `game/index.html` in a
desktop browser and play.

## How to play

You and the Warden each start with 30 life and a hand of five cards. Spend
energy (it grows by one each turn, up to 8) to play creatures into your three
lanes, or cast spells: burst a lane, mend your life, or draw more cards. When
you end your turn, every creature you control strikes the lane across from it —
the enemy creature there, or the Warden directly if the lane is open. Then the
Warden plays its own turn. Reduce the Warden to 0 life before it does the same
to you.

Card suits: Ember hits hard, Tide draws and heals, Gale strikes fast and cheap,
Stone endures behind shields. Keywords: **Shield** blocks the first damage,
**Venom** poisons what it wounds, **Swift** attacks the turn it is played.

## Controls

- Mouse: click a card, then click a lane. Click **End Turn** when done.
- Keyboard: `1`–`7` select a card, `←`/`→` choose a lane, `Enter` play it,
  `Space` end turn, `H` help, `P`/`Esc` pause, `M` mute.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or open `game/index.html` directly. Add `?seed=42` for a reproducible shuffle.

Hand the entry in (copies `game/` and `screenshots/` out and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Difficulties

- **Calm** — the Warden holds 26 life and sometimes plays the wrong card.
  Learn the lanes here.
- **Storm** — 30 life, plays to win: blocks lethal lanes, trades up, and
  saves its big bursts for your shields.
- **Tempest** — 34 life, starts with extra energy, never blunders.

## What's inside

| File | Job |
|---|---|
| `game/index.html` | Page shell |
| `game/style.css` | The deep-sea table and every card face |
| `game/src/cards.js` | The 22-card pool: four suits, costs, power/health, keywords |
| `game/src/engine.js` | Rules, lane combat, poison/shield upkeep, the Warden's AI |
| `game/src/render.js` | Title, table, help/pause overlays, victory/defeat screens |
| `game/src/audio.js` | WebAudio synth sound effects — no audio files |
| `game/src/main.js` | Input (keyboard + mouse) and the animated turn flow |
| `screenshots/` | Four 1280×720 renders of the game itself |
| `main.ts` | Hands the entry in: copies `game/` + `screenshots/`, writes the dossier |
| `serve.ts` | Local static server for play-testing |

Everything is original — names, art (pure CSS), sounds (synthesised), and
rules — and the game makes no network requests. Screenshot states are real
game states: `?shot=table&seed=7`, `?shot=win&seed=7`, and so on render the
same screens normal play reaches.

MIT licensed; see `LICENSE`. `vendor/makefun-game.ts` is the make.fun kit's
library, copied unchanged.
