// data-tables.js — every number the title advertises lives in these tables.
// 12 routes x 4 wind patterns x 3 seaplanes = 144 sorties, generated, not faked.

export const MISSION_KINDS = {
  rings:   { label: "Ring Run",      verb: "Thread every gold ring, then splash down gently" },
  cargo:   { label: "Cargo Drop",    verb: "Drop the crate (Space) inside the buoy circle" },
  strip:   { label: "Strip Landing", verb: "Land on the island strip, slow and level" },
  climb:   { label: "Thermal Climb", verb: "Ride sunbeam thermals to the target altitude, engine off pays double" },
  photo:   { label: "Photo Pass",    verb: "Fly close past each landmark and snap it (Space)" },
};

// Each route: start, heading, island chain indices it visits, objective layout.
// Coordinates are metres in a 14 km x 14 km lagoon; x east, z north.
export const ROUTES = [
  { id: "dawn-patrol",    name: "Dawn Patrol",    kind: "rings",  par: 150, pay: 40,
    start: [-2600, -3200], heading: 38,  rings: [[-1500, -1900, 260], [-300, -700, 320], [900, 500, 240], [2100, 1600, 300]],
    finish: [3000, 2500], brief: "Four easy rings over the home lagoon." },
  { id: "turtle-post",    name: "Turtle Post",    kind: "cargo",  par: 170, pay: 55,
    start: [-3200, 1400], heading: 96,  drop: [1500, 900], rings: [[-1200, 1300, 300]],
    finish: [2900, 300], brief: "Medicine crate for the turtle-watch buoy raft." },
  { id: "strip-tease",    name: "First Strip",    kind: "strip",  par: 160, pay: 50,
    start: [-2800, -2600], heading: 52,  strip: "palmrest", rings: [[-900, -900, 300]],
    finish: [1250, 1250], brief: "Put her down on Palmrest's grass strip." },
  { id: "sunspill-101",   name: "Sunspill 101",   kind: "climb",  par: 190, pay: 60, targetAlt: 900,
    start: [-2400, -3000], heading: 30,  rings: [],
    finish: [2600, 2400], brief: "Cut the engine. Let the sun do the lifting to 900 m." },
  { id: "lighthouse-run", name: "Lighthouse Run", kind: "photo",  par: 180, pay: 65,
    start: [-3400, -600], heading: 82,  photos: ["lighthouse", "wreck", "arch"], rings: [],
    finish: [3200, 600], brief: "Three postcard shots for the harbour office wall." },
  { id: "gull-alley",     name: "Gull Alley",     kind: "rings",  par: 165, pay: 70,
    start: [3000, -3200], heading: 318, rings: [[1900, -2000, 210], [700, -800, 330], [-500, 400, 190], [-1700, 1600, 300], [-2800, 2700, 240]],
    finish: [-3400, 3300], brief: "Five rings, two of them low enough to taste spray." },
  { id: "heavy-weather",  name: "Heavy Weather Post", kind: "cargo", par: 200, pay: 85,
    start: [3200, 2600], heading: 232, drop: [-1600, -500], rings: [[1400, 1200, 340], [-200, 100, 280]],
    finish: [-3000, -1400], brief: "A crate of lamp oil, and the wind has opinions." },
  { id: "volcano-view",   name: "Old Ember View", kind: "photo",  par: 195, pay: 80,
    start: [-3400, 2800], heading: 118, photos: ["ember", "falls", "lighthouse"], rings: [],
    finish: [3000, -2400], brief: "The sleeping cone, the falls, then home by the light." },
  { id: "high-harbour",   name: "High Harbour",   kind: "climb",  par: 220, pay: 95, targetAlt: 1250,
    start: [2800, -3000], heading: 338, rings: [[1500, -1200, 420]],
    finish: [-2600, 2800], brief: "Chain three thermals to 1,250 m without burning a drop." },
  { id: "coral-courier",  name: "Coral Courier",  kind: "strip",  par: 185, pay: 90,
    start: [3400, 800], heading: 268,   strip: "coralcay", rings: [[1600, 700, 260], [200, 900, 300]],
    finish: [-1750, 1050], brief: "Coral Cay strip is short, sandy and watching you." },
  { id: "nine-bells",     name: "Nine Bells Circuit", kind: "rings", par: 240, pay: 120,
    start: [0, -3600], heading: 0,      rings: [[0, -2200, 300], [1400, -900, 260], [1900, 700, 340], [600, 2100, 240], [-900, 2300, 320], [-1900, 600, 220], [-1400, -1100, 300]],
    finish: [0, -3000], brief: "Seven rings around the whole lagoon. Bell to bell." },
  { id: "last-light",     name: "Last Light Mail", kind: "cargo",  par: 230, pay: 130,
    start: [-3400, -3400], heading: 45, drop: [2300, 2300], rings: [[-1600, -1400, 320], [0, 100, 380], [1400, 1300, 300]],
    finish: [3300, 3200], brief: "The long diagonal. Thermals or thirst — your call." },
];

export const WINDS = [
  { id: "glass",   name: "Glass Calm",   speed: 0,  from: 0,   gust: 0.0, thermal: 1.0,
    note: "Mirror water, honest thermals." },
  { id: "trade",   name: "Trade Breeze", speed: 7,  from: 75,  gust: 0.6, thermal: 1.15,
    note: "Steady push from the east, thermals lean." },
  { id: "squall",  name: "Squall Line",  speed: 13, from: 160, gust: 2.2, thermal: 0.85,
    note: "Gusts shove the wings; crab or drift." },
  { id: "sirocco", name: "Sunspill Gale", speed: 10, from: 300, gust: 1.2, thermal: 1.5,
    note: "Hot air boiling off the islands: huge lift, hard landings." },
];

export const SEAPLANES = [
  { id: "pip",    name: "Pip — trainer floatplane", stall: 21, cruise: 46, climb: 6.5, turn: 0.8,
    fuel: 62, hull: 100, glide: 9.5, paint: ["#fff6e3", "#e8503a", "#12808a"],
    note: "Forgiving stall, sips fuel, floats like a cork." },
  { id: "marlin", name: "Marlin — mail hauler",     stall: 26, cruise: 58, climb: 8.0, turn: 0.64,
    fuel: 84, hull: 130, glide: 8.0, paint: ["#fdfdf8", "#1466b8", "#ffb02e"],
    note: "Fast and sturdy; needs speed discipline on the water." },
  { id: "albatross", name: "Albatross — thermal glider", stall: 18, cruise: 40, climb: 4.5, turn: 0.92,
    fuel: 38, hull: 80, glide: 14.5, paint: ["#fffaf0", "#7a4fd0", "#2ec4a6"],
    note: "Barely an engine. Lives in the sunbeams." },
];

// 9 refits: three slots, three tiers each, bought with shells from sorties.
export const REFITS = [
  { slot: "prop",   tier: 1, name: "Polished prop",      cost: 60,  effect: "+8% climb",            apply: { climb: 1.08 } },
  { slot: "prop",   tier: 2, name: "Feathering prop",    cost: 160, effect: "engine-off drag -25%", apply: { glide: 1.18 } },
  { slot: "prop",   tier: 3, name: "Sunspill spinner",   cost: 340, effect: "+15% climb, +8% cruise", apply: { climb: 1.15, cruise: 1.08 } },
  { slot: "tanks",  tier: 1, name: "Belly tank",         cost: 70,  effect: "+30% fuel",            apply: { fuel: 1.3 } },
  { slot: "tanks",  tier: 2, name: "Float tanks",        cost: 180, effect: "+55% fuel",            apply: { fuel: 1.55 } },
  { slot: "tanks",  tier: 3, name: "Thermal siphon",     cost: 380, effect: "thermals refill a trickle of fuel", apply: { siphon: 1 } },
  { slot: "hull",   tier: 1, name: "Canvas patches",     cost: 50,  effect: "+25 hull",             apply: { hull: 25 } },
  { slot: "hull",   tier: 2, name: "Coppered floats",    cost: 150, effect: "+50 hull, softer splashes", apply: { hull: 50, splash: 0.7 } },
  { slot: "hull",   tier: 3, name: "Reef-proof keel",    cost: 320, effect: "+80 hull, reef landings forgiven", apply: { hull: 80, splash: 0.45 } },
];

// 12 feats, each checked against the flight recorder at debrief.
export const FEATS = [
  { id: "first-splash",  name: "First Splash",     how: "Finish any sortie" },
  { id: "engine-off",    name: "Silent Running",   how: "Gain 300 m in thermals with the engine cut" },
  { id: "ring-streak",   name: "Gold Threader",    how: "Thread 5 rings in one sortie" },
  { id: "bullseye",      name: "Bullseye Buoy",    how: "Drop a crate within 40 m of the buoy" },
  { id: "greased",       name: "Greased It",       how: "Land under 1.2 m/s sink, wings level" },
  { id: "dry-tank",      name: "Running on Sunlight", how: "Land with under 5% fuel left" },
  { id: "high-roller",   name: "High Roller",      how: "Reach 1,400 m altitude" },
  { id: "photo-finish",  name: "Postcard Pro",     how: "Snap 3 landmarks in one sortie" },
  { id: "storm-petrel",  name: "Storm Petrel",     how: "Finish a Squall Line sortie" },
  { id: "gale-rider",    name: "Gale Rider",       how: "Finish a Sunspill Gale sortie" },
  { id: "untouched",     name: "Not a Scratch",    how: "Finish with full hull" },
  { id: "grand-tour",    name: "Grand Tour",       how: "Finish 12 different sorties" },
];

export const SORTIE_TOTAL = ROUTES.length * WINDS.length * SEAPLANES.length; // 144

export function sortieKey(routeIdx, windIdx, planeIdx) {
  return ROUTES[routeIdx].id + "|" + WINDS[windIdx].id + "|" + SEAPLANES[planeIdx].id;
}
