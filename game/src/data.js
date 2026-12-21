// data.js — every table the Dawn Ring Post runs on: routes, winds, planes,
// mission kinds, refits and feats. 8 routes x 3 winds x 3 planes = 72 sorties.
"use strict";
const SS = window.SS = {};

// Deterministic seeded RNG so every sortie's lagoon is identical on replay.
SS.rng = function (seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};
SS.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
SS.lerp = (a, b, t) => a + (b - a) * t;
SS.dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };

// Eight mail routes across the sunrise lagoon. Each names its jetty stops,
// ring count, par time and the parcel buoy waiting at the end.
SS.ROUTES = [
  { name: "First Light Run",    seed: 1103, rings: 6,  par: 95,  stops: ["Palm Jetty", "Gull Rock", "Amber Cay"],        blurb: "A gentle dawn hop. Learn the rings." },
  { name: "Lighthouse Loop",    seed: 2207, rings: 7,  par: 110, stops: ["Beacon Point", "Shell Cove", "Palm Jetty"],    blurb: "Round the beacon and home by sun-up." },
  { name: "Amber Cay Express",  seed: 3311, rings: 8,  par: 118, stops: ["Amber Cay", "Turtle Flat", "Gull Rock"],       blurb: "Fast water, faster post." },
  { name: "Turtle Flat Circuit",seed: 4417, rings: 8,  par: 125, stops: ["Turtle Flat", "Mangrove Bend", "Shell Cove"],  blurb: "Low rings over the turtle grass." },
  { name: "Mangrove Post",      seed: 5521, rings: 9,  par: 138, stops: ["Mangrove Bend", "Beacon Point", "Amber Cay"],  blurb: "Thread the green bends carefully." },
  { name: "Shell Cove Sprint",  seed: 6637, rings: 9,  par: 132, stops: ["Shell Cove", "Palm Jetty", "Turtle Flat"],     blurb: "Short legs, tight turns, hot tea waiting." },
  { name: "Gull Rock Grand Tour",seed: 7741,rings: 10, par: 155, stops: ["Gull Rock", "Amber Cay", "Beacon Point"],      blurb: "Every jetty on the lagoon, one bag of mail." },
  { name: "Sunspill Finale",    seed: 8849, rings: 11, par: 168, stops: ["Beacon Point", "Mangrove Bend", "Gull Rock"],  blurb: "The full sunrise circuit. Earn the gold stamp." },
];

// Three dawn winds. Wind pushes the plane sideways and fattens thermals.
SS.WINDS = [
  { name: "Calm Glass",   drift: 0.0, thermal: 1.0,  gust: 0.0, note: "Mirror water, honest thermals." },
  { name: "Trade Breeze", drift: 2.4, thermal: 1.25, gust: 0.6, note: "A steady push from the east." },
  { name: "Sunrise Gusts",drift: 4.2, thermal: 1.55, gust: 1.6, note: "Wild lift, wilder landings." },
];

// Three seaplanes: speed, climb, agility, fuel and hull trade against each other.
SS.PLANES = [
  { name: "Skipper",  top: 62, climb: 1.0,  turn: 1.0,  fuel: 100, hull: 100, paint: "#ff6b4a", trim: "#fff3d6", note: "The faithful mail plane." },
  { name: "Dartwing", top: 78, climb: 0.82, turn: 1.25, fuel: 78,  hull: 80,  paint: "#ffb703", trim: "#264653", note: "Quick, thirsty, a little fragile." },
  { name: "Pelican",  top: 52, climb: 1.22, turn: 0.8,  fuel: 130, hull: 130, paint: "#2a9d8f", trim: "#fff3d6", note: "Slow, strong, sips fuel." },
];

// Four mission kinds rotate by route: what the bag of post asks of you.
SS.MISSIONS = [
  { kind: "Ring Post",    goal: "Thread every glowing ring, then splash down at the jetty." },
  { kind: "Parcel Drop",  goal: "Thread the rings, drop the parcel on the buoy (Space), then land." },
  { kind: "Thermal Post", goal: "Thread the rings; ride bird-marked thermals engine-off to save fuel." },
  { kind: "Combo Courier",goal: "Chain clean rings without a miss to build your combo multiplier." },
];

// Six refits, pick two before takeoff. Each is a real physics/score change.
SS.REFITS = [
  { id: "tank",   name: "Long Tank",     note: "+30 fuel",                 apply: p => { p.fuelMax += 30; p.fuel += 30; } },
  { id: "prop",   name: "Dawn Prop",     note: "+12% top speed",           apply: p => { p.top *= 1.12; } },
  { id: "wing",   name: "Thermal Wing",  note: "+45% thermal lift",        apply: p => { p.thermalBoost = 1.45; } },
  { id: "hull",   name: "Stout Floats",  note: "+40 hull, softer splash",  apply: p => { p.hullMax += 40; p.hull += 40; p.splashSoft = 0.55; } },
  { id: "ring",   name: "Ring Magnet",   note: "Rings count 25% wider",    apply: p => { p.ringBonus = 1.25; } },
  { id: "stamp",  name: "Gold Stamp",    note: "+25% ring score",          apply: p => { p.scoreBoost = 1.25; } },
];

// Ten feats stamped on the debrief when earned.
SS.FEATS = [
  { id: "first",   name: "First Ring",      test: s => s.ringsHit >= 1 },
  { id: "clean",   name: "Clean Sweep",     test: s => s.ringsHit === s.ringsTotal && s.ringsTotal > 0 },
  { id: "combo4",  name: "Combo x4",        test: s => s.bestCombo >= 4 },
  { id: "combo7",  name: "Combo x7",        test: s => s.bestCombo >= 7 },
  { id: "glider",  name: "Silent Glider",   test: s => s.glideSeconds >= 12 },
  { id: "thermal", name: "Thermal Rider",   test: s => s.thermalSeconds >= 8 },
  { id: "drop",    name: "Buoy Bullseye",   test: s => s.parcelHit === true },
  { id: "gentle",  name: "Feather Splash",  test: s => s.landed && s.splashRate < 3.2 },
  { id: "swift",   name: "Beat the Par",    test: s => s.landed && s.seconds <= s.par },
  { id: "frugal",  name: "Fuel Miser",      test: s => s.landed && s.fuelLeft >= 45 },
];

// Sortie catalogue size, shown on the menu: 8 x 3 x 3.
SS.SORTIES = SS.ROUTES.length * SS.WINDS.length * SS.PLANES.length;

SS.gradeFor = function (score, parScore) {
  const r = parScore > 0 ? score / parScore : 0;
  return r >= 1.15 ? "S" : r >= 0.9 ? "A" : r >= 0.65 ? "B" : "C";
};
SS.compassPoint = function (deg) {
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return pts[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
};
