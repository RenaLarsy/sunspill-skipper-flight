# Sunspill Skipper — First Light Thermal Post

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/RenaLarsy/sunspill-skipper-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/RenaLarsy/sunspill-skipper-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**12 routes × 6 winds × 4 seaplanes = 288 sorties · 6 mission kinds · 8 refits · 12 feats**

A bright first-light lagoon mail run. You fly a little post seaplane between
sand-rimmed islands at sunrise: thread the glowing target ring over each
jetty, then splash down beside it to deliver. The twist is the thermals —
warm columns spiralling off the sand, marked by circling birds. Cut the
engine inside one (**E**) and the lagoon lifts you for free; every litre you
don't burn is score, and a deadstick delivery is a feat of honour.

## How a sortie works

1. **Pick your sortie** — route, wind, seaplane, mission kind, and 2 of 8
   refits (keys 1–8). Every combination is a different deterministic lagoon.
2. **Fly the legs** — chase view over recognisable terrain, target ring and
   light beam ahead, altitude / speed / heading / vertical speed on the HUD,
   plus compass tape, attitude ball, throttle/fuel/hull gauges and a lagoon
   minimap with thermals marked.
3. **Manage the decisions** — throttle discipline vs. fuel, thermal climbing
   vs. the clock, gentle splashdowns vs. hull, stall recovery low over water.
4. **Debrief** — score, grade (S/A/B/C), legs, rings, time vs. par, fuel and
   hull left, and which of the 12 feats you stamped.

## Depth, counted from the data tables

- **12 routes** (Dawn Mail Run → First Light Grand): 3–7 legs, ring altitudes
  90–420 m, par times, lagoon spread.
- **6 winds**: Glass Calm to Squall Line — drift, thermal strength and sea
  state all change how you fly and land.
- **4 seaplanes**: Skipper, Heron, Pelican, Swiftlet — cruise, climb, glide
  ratio, hull, tank and turn rate all differ.
- **6 mission kinds**: Mail Drop, Cargo Lift, Photo Survey (hold the ring
  3 s), Rescue Pickup (splash inside the buoy circle), Ring Race, Reef
  Survey (low pass under the ring).
- **8 refits, pick 2**: Long Tank, Thermal Wing, Feather Prop, Stout Hull,
  Barn Flaps, Big Rudder, Spray Sails, Dawn Lens — each a real stat change.
- **12 feats**: Silent Climb, Deadstick Post, Feather Touch, Bullseye,
  Reef Runner, First Light High, Knife Bank, Not a Scratch, Gold Postmark,
  Thermal Hopper, Second Wind, Full House — checked live, stamped at debrief.

## Controls

| Key | Action |
|---|---|
| W/S or ↑/↓ | Pitch |
| A/D or ←/→ | Bank & turn |
| R/F (or Shift/Ctrl) | Throttle up/down |
| E | Engine off/on — thermal climbing |
| Mouse drag | Steer |
| P | Pause · M mute · Esc menu |

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `game/index.html` in desktop Chrome. The make.fun hand-in is
`main.ts` (Node 22, standard library only), which copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` via the kit's vendored
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source is split one job per file: `game/src/data.js` (routes/winds/planes/
missions/refits/feats), `world.js` (deterministic lagoon), `flight.js`
(flight model), `render.js` (chase view), `hud.js` (instruments),
`audio.js` (synthesised sound), `main.js` (sortie flow).

MIT licensed. Original art, names and code; no libraries, no assets, no
network requests.
