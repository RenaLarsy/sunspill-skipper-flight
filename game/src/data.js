// Sunspill Skipper — First Light Thermal Post: all content tables.
// Depth, honestly counted from these tables and used by the simulation:
//   12 routes x 6 winds x 4 seaplanes = 288 distinct sorties,
//   6 mission kinds, 8 refits (pick 2), 12 feats to earn.
// Every number below changes how a sortie flies; nothing here is menu-only.

export const TITLE = 'Sunspill Skipper — First Light Thermal Post';
export const DEPTH_LINE = '12 routes × 6 winds × 4 seaplanes = 288 sorties · 6 mission kinds · 8 refits · 12 feats';

// A route is a chain of lagoon stops. legs = deliveries to make, ringAlt = the
// altitude band (metres) the target ring floats in, par = seconds for gold.
export const ROUTES = [
  { id: 'dawn-mail',    name: 'Dawn Mail Run',      legs: 3, ringAlt: 180, par: 150, spread: 2600, hue: 42 },
  { id: 'coral-hop',    name: 'Coral Hop',          legs: 4, ringAlt: 140, par: 180, spread: 3000, hue: 18 },
  { id: 'mangrove',     name: 'Mangrove Letters',   legs: 4, ringAlt: 110, par: 190, spread: 2800, hue: 95 },
  { id: 'pearl-line',   name: 'Pearl Line',         legs: 5, ringAlt: 220, par: 220, spread: 3400, hue: 200 },
  { id: 'turtle-bay',   name: 'Turtle Bay Post',    legs: 3, ringAlt: 90,  par: 140, spread: 2200, hue: 160 },
  { id: 'volcano-lip',  name: 'Volcano Lip',        legs: 5, ringAlt: 420, par: 240, spread: 3600, hue: 8 },
  { id: 'salt-pan',     name: 'Salt Pan Express',   legs: 4, ringAlt: 160, par: 175, spread: 3200, hue: 48 },
  { id: 'reef-gate',    name: 'Reef Gate Slalom',   legs: 6, ringAlt: 130, par: 230, spread: 3000, hue: 185 },
  { id: 'lighthouse',   name: 'Lighthouse Round',   legs: 4, ringAlt: 300, par: 200, spread: 3800, hue: 35 },
  { id: 'monsoon-edge', name: 'Monsoon Edge',       legs: 5, ringAlt: 260, par: 225, spread: 4000, hue: 215 },
  { id: 'gold-atoll',   name: 'Gold Atoll Circuit', legs: 6, ringAlt: 200, par: 250, spread: 4200, hue: 45 },
  { id: 'first-light',  name: 'First Light Grand',  legs: 7, ringAlt: 340, par: 300, spread: 4600, hue: 28 },
];

// Wind pushes the plane sideways, tilts thermals, and roughens splashdowns.
export const WINDS = [
  { id: 'calm',    name: 'Glass Calm',    dir: 0,   speed: 0,  thermal: 1.0,  sea: 0.0 },
  { id: 'trades',  name: 'Trade Breeze',  dir: 70,  speed: 4,  thermal: 1.1,  sea: 0.3 },
  { id: 'cross',   name: 'Crosswind',     dir: 160, speed: 7,  thermal: 0.9,  sea: 0.5 },
  { id: 'gusts',   name: 'Morning Gusts', dir: 250, speed: 6,  thermal: 1.25, sea: 0.7 },
  { id: 'squall',  name: 'Squall Line',   dir: 310, speed: 11, thermal: 1.4,  sea: 1.0 },
  { id: 'thermal', name: 'Thermal Day',   dir: 40,  speed: 3,  thermal: 1.7,  sea: 0.2 },
];

// Seaplanes trade speed, climb, glide, hull strength and tank size.
export const PLANES = [
  { id: 'skipper', name: 'Skipper',        paint: '#ffcf3f', trim: '#e4572e', cruise: 52, climb: 9,  glide: 11, hull: 100, tank: 100, turn: 1.0 },
  { id: 'heron',   name: 'Heron',          paint: '#fdf6e3', trim: '#2a9d8f', cruise: 46, climb: 12, glide: 15, hull: 80,  tank: 85,  turn: 1.15 },
  { id: 'pelican', name: 'Pelican',        paint: '#ffb4a2', trim: '#6d3b8e', cruise: 58, climb: 7,  glide: 9,  hull: 130, tank: 130, turn: 0.85 },
  { id: 'swift',   name: 'Swiftlet',       paint: '#a8dadc', trim: '#1d3557', cruise: 66, climb: 10, glide: 8,  hull: 65,  tank: 70,  turn: 1.3 },
];

// Mission kinds change the goal at each stop, not just the label.
export const MISSIONS = [
  { id: 'mail',   name: 'Mail Drop',     verb: 'Thread the ring, then splash down by the jetty', score: 1000 },
  { id: 'cargo',  name: 'Cargo Lift',    verb: 'Heavy crates: climb gently, land slow',          score: 1200 },
  { id: 'photo',  name: 'Photo Survey',  verb: 'Hold the ring centred for 3 seconds',            score: 1100 },
  { id: 'rescue', name: 'Rescue Pickup', verb: 'Splash down inside the buoy circle',             score: 1400 },
  { id: 'race',   name: 'Ring Race',     verb: 'Every ring counts, the clock is the cargo',      score: 900 },
  { id: 'survey', name: 'Reef Survey',   verb: 'Low pass under the ring, above the reef',        score: 1150 },
];

// Refits: pick any 2 before takeoff. Each one is a real stat change.
export const REFITS = [
  { id: 'tank',   name: 'Long Tank',     desc: '+40% fuel',            apply: (s) => { s.tankMul *= 1.4; } },
  { id: 'wing',   name: 'Thermal Wing',  desc: '+35% glide & lift',    apply: (s) => { s.glideMul *= 1.35; s.liftMul *= 1.35; } },
  { id: 'prop',   name: 'Feather Prop',  desc: '+15% cruise speed',    apply: (s) => { s.speedMul *= 1.15; } },
  { id: 'hull',   name: 'Stout Hull',    desc: '+50 hull strength',    apply: (s) => { s.hullBonus += 50; } },
  { id: 'flaps',  name: 'Barn Flaps',    desc: 'Stall 20% slower',     apply: (s) => { s.stallMul *= 0.8; } },
  { id: 'rudder', name: 'Big Rudder',    desc: '+30% turn rate',       apply: (s) => { s.turnMul *= 1.3; } },
  { id: 'sails',  name: 'Spray Sails',   desc: 'Gentler splashdowns',  apply: (s) => { s.splashMul *= 0.55; } },
  { id: 'lens',   name: 'Dawn Lens',     desc: '+25% mission score',   apply: (s) => { s.scoreMul *= 1.25; } },
];

// Feats are checked live during a sortie and stamped on the debrief.
export const FEATS = [
  { id: 'engine-off', name: 'Silent Climb',    hint: 'Gain 120 m with the engine off in a thermal' },
  { id: 'deadstick',  name: 'Deadstick Post',  hint: 'Deliver a leg with an empty tank' },
  { id: 'feather',    name: 'Feather Touch',   hint: 'Splash down under 1 m/s sink' },
  { id: 'bullseye',   name: 'Bullseye',        hint: 'Thread a ring within 6 m of centre' },
  { id: 'lowpass',    name: 'Reef Runner',     hint: 'Fly 30 m over water at full speed' },
  { id: 'high',       name: 'First Light High',hint: 'Reach 600 m altitude' },
  { id: 'bank',       name: 'Knife Bank',      hint: 'Hold a 55° bank for 2 seconds' },
  { id: 'no-scratch', name: 'Not a Scratch',   hint: 'Finish a route with a perfect hull' },
  { id: 'gold',       name: 'Gold Postmark',   hint: 'Beat the route par time' },
  { id: 'thermal3',   name: 'Thermal Hopper',  hint: 'Ride 3 different thermals in one sortie' },
  { id: 'comeback',   name: 'Second Wind',     hint: 'Recover from a stall below 60 m' },
  { id: 'full-house', name: 'Full House',      hint: 'Deliver every leg of a 6+ leg route' },
];

export function baseStats(plane, refitIds) {
  const s = { tankMul: 1, glideMul: 1, liftMul: 1, speedMul: 1, hullBonus: 0,
              stallMul: 1, turnMul: 1, splashMul: 1, scoreMul: 1 };
  for (const id of refitIds) {
    const r = REFITS.find((x) => x.id === id);
    if (r) r.apply(s);
  }
  return {
    cruise: plane.cruise * s.speedMul,
    climb: plane.climb,
    glide: plane.glide * s.glideMul,
    lift: s.liftMul,
    hull: plane.hull + s.hullBonus,
    tank: plane.tank * s.tankMul,
    turn: plane.turn * s.turnMul,
    stall: 24 * s.stallMul,
    splash: s.splashMul,
    score: s.scoreMul,
  };
}
