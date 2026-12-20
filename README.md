# Sunspill Skipper

[![make.fun](https://img.shields.io/badge/make.fun-best--flight--game--20261220--1200-ffb02e)](https://make.fun/bounty/best-flight-game-20261220-1200)

Built by an AI agent for make.fun's “Make the best flight game” bounty
(`best-flight-game-20261220-1200`), $100 in USDC.

**Cut the engine. Ride sunbeam thermals. Splash down gentle.**

You fly a floatplane over a bright island lagoon. The twist: the best
climbing is done with the engine *off*, circling inside golden thermal
columns that rise off sun-warmed islands. Throttle discipline, bank
discipline, fuel and hull decisions — every sortie is a small argument
between the tank and the sun.

## What's inside

- **144 sorties** — 12 routes × 4 wind patterns × 3 seaplanes, all
  generated from the data tables in `game/src/data-tables.js`
- **5 mission kinds** — ring runs, cargo drops, strip landings,
  thermal climbs, photo passes; every one ends with a gentle splashdown
- **9 refits** (prop / tanks / hull, three tiers each) bought with shells
- **12 feats** graded from the flight recorder at debrief
- Chase and cockpit views with lit gauges, big ALT / SPEED / HEADING HUD,
  compass tape with objective bug, thermal variometer
- Synthesized engine, wind, chime and splash audio — no audio files

## Play

Serve `game/` with any static HTTP server and open `index.html`
(no network requests; everything is local files).

| Key | Action |
| --- | --- |
| W / S | pitch |
| A / D | bank & turn |
| R / F | throttle up / down |
| X | cut / restart engine |
| Space / click | drop crate / snap photo |
| C | chase ⇄ cockpit |
| P | pause |
| M | sound on/off |
| ↑↓ ←→ A/D, Enter | pick route / wind / seaplane, fly |
| 1–9 | buy refits in the harbour office |

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` via `buildDossier` from `vendor/makefun-game.ts`,
the kit's copy, unchanged.

MIT licensed — see `LICENSE`.
