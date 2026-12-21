Sunspill Skipper — Dawn Ring Post

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/RenaLarsy/sunspill-skipper-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/RenaLarsy/sunspill-skipper-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A bright sunrise seaplane mail game. Thread glowing rings over lagoon
jetties, ride gull-marked thermals engine-off to save fuel, drop the parcel
on its buoy, then splash down in the home lane. Chain clean rings for combo
multipliers and earn a graded debrief with stamped feats.

72 sorties: 8 routes × 3 dawn winds × 3 seaplanes, 4 mission kinds,
6 refits (pick 2), 10 feats — all in plain data tables, deterministic
seeded lagoons, synthesised WebAudio, no libraries, no network.

## Play

Open `game/index.html` in desktop Chrome, or serve the folder statically.
Keyboard + mouse: W/S pitch, A/D bank, R/F throttle, E engine on/off,
Space parcel drop, mouse drag to steer, P pause, M mute, Esc menu.

## Layout

- `game/` — static game (`index.html` + `src/` one job per file:
  data, world, flight, render, hud, audio, main)
- `screenshots/` — real renders of the game (cover first)
- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`

Run the hand-in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
