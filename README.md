# Skycrest Rings — a 3D flight game

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/szh1113/best-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/szh1113/best-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

An original low-poly 3D flight game, built for the
[make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057).
Fly a little stunt plane around a sunny island, chase the glowing rings in
order, mind your fuel, and don't kiss the terrain. The whole game is static
files under `game/` — no build step, no network requests at run time.

## Play

Serve `game/` with any static server (or `node serve.mjs`, then open
http://localhost:8080) and fly:

| Control | What it does |
| --- | --- |
| Arrow keys / WASD | Pitch and roll (bank to turn) |
| Shift / Ctrl | Throttle up / down |
| Space | Boost (burns extra fuel) |
| Mouse | Steer gently toward the cursor |
| P | Pause |
| R | Restart |
| M | Mute |

Fly through all 10 rings in order to finish the course. Each ring pays
100 points and tops up the fuel a little; finishing the course pays a time
bonus, and then a faster second lap starts. Touching terrain or the sea ends
the run — as does running dry.

## Layout

- `game/index.html` — the page, HUD and menus.
- `game/src/` — the game's own source, one job per file: `config.js`
  (tuning and the ring course), `audio.js` (synthesised engine and effects),
  `world.js` (island, sea, runway, town, clouds and rings), `plane.js`
  (the aircraft model), `input.js` (keyboard and mouse), `hud.js` (the
  instruments), `game.js` (flight, rings, fuel, crashes, camera) and
  `main.js` (boot and the render loop). Three.js is vendored as
  `game/vendor/three.min.js`.
- `screenshots/` — renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`. Three.js is MIT-licensed, vendored under `game/vendor/`.
