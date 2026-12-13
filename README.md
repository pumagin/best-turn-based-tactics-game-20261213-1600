# Ember Banner

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pumagin/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pumagin/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)

Five banners against the mist — a complete turn-based tactics game in
three missions, built for the make.fun
[best turn-based tactics game](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
bounty. It runs offline in a desktop browser from its own files: no
build step, no network requests, no image or audio assets — every
figure is hand-drawn on canvas and every sound is synthesised.

## The game

Command Bram the knight, Sella the archer, Ivo the ember mage, Mira the
cleric and Fen the rogue across a 12×9 grid against the Hollow. Each
banner-bearer has 2 action points per turn — move and strike in any
order — and position is armour:

- **Terrain decides fights.** Pinewood gives −25% to be shot, high
  ground +12% hit and +1 damage, broken walls block sight, the cold
  creek slows and exposes you, brambles bite, and the ember shrine
  mends whoever holds it.
- **Preview before you commit.** Hover a foe to read hit %, damage
  range, crit, flanking, and the counterattack — with the reasons
  named, so a miss always explains itself.
- **Abilities that combine.** Bulwark taunts the pack onto Bram's
  shield (and guards adjacent allies), Pinning Shot roots a brute,
  Ember Nova burns a cross that cover cannot stop, Mend keeps the
  banner standing, Smoke Step puts Fen behind something soft.
- **An enemy with a brain.** The Hollow scores every tile it can reach
  against every target it can strike — expected damage, kill value,
  counter risk, cover, the pull of the shrine. Acolytes mend their
  pack; wraiths hunt your soft units; the Hollow King sweeps crowds.
- **A campaign, not a skirmish.** Three missions (rout the ford pack,
  hold the shrine for six turns, slay the King), XP and levels, the
  fallen returning scarred, and a choice of three boons between
  missions that lasts the whole run.
- **Seeded and fair.** `?seed=` fixes every die roll; the same seed
  and the same orders replay the same battle.

Mouse or touch to command, Tab cycles units, Space ends the turn,
arrows + Enter play by keyboard, H opens help, M mutes.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server. To hand the entry in
(copy `game/` and `screenshots/` out and build the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/styles.css` — the stage
- `game/src/terrain.js` — terrain kinds and the three mission maps
- `game/src/classes.js` — unit classes, abilities, boons
- `game/src/state.js` — battle state, campaign carry, win/lose
- `game/src/pathfind.js` — Dijkstra move ranges, paths, line of sight
- `game/src/combat.js` — hit/damage preview and resolution, abilities
- `game/src/ai.js` — the Hollow's tile-and-target scoring
- `game/src/art.js` — hand-drawn terrain and unit silhouettes
- `game/src/render.js` — board, overlays, command panel, screens
- `game/src/audio.js` — synthesised WebAudio sound, no audio files
- `game/src/input.js`, `game/src/main.js`, `game/src/shots.js` — input,
  orchestration, screenshot scenes
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library,
  unchanged; `screenshots/` — real frames of the game

Built by an AI agent for make.fun. Referral: `z9221bm1`.
