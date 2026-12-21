// world.js — builds one deterministic sunrise lagoon per route: islands,
// jetties, the lighthouse, the ring course, bird-marked thermals and the
// splashdown lane. Same seed, same lagoon, every replay.
"use strict";

// Named places sit at fixed bearings so the lagoon stays recognisable;
// the seeded jitter keeps each route's course its own.
const PLACES = [
  { name: "Palm Jetty",    x: -260, z: 420,  r: 120, palms: 7, houses: 3 },
  { name: "Gull Rock",     x: 340,  z: 760,  r: 90,  palms: 2, houses: 1 },
  { name: "Amber Cay",     x: -520, z: 1180, r: 150, palms: 9, houses: 4 },
  { name: "Beacon Point",  x: 180,  z: 1560, r: 110, palms: 4, houses: 2, lighthouse: true },
  { name: "Turtle Flat",   x: -240, z: 1960, r: 170, palms: 5, houses: 2 },
  { name: "Mangrove Bend", x: 560,  z: 2280, r: 140, palms: 11, houses: 1 },
  { name: "Shell Cove",    x: -120, z: 2680, r: 130, palms: 6, houses: 5 },
  { name: "Home Jetty",    x: 260,  z: 3080, r: 120, palms: 8, houses: 4 },
];

SS.buildWorld = function (route) {
  const rand = SS.rng(route.seed);
  const islands = PLACES.map(p => ({
    name: p.name,
    x: p.x + (rand() - 0.5) * 60,
    z: p.z + (rand() - 0.5) * 60,
    r: p.r * (0.9 + rand() * 0.25),
    h: 10 + rand() * 16,
    palms: p.palms, houses: p.houses, lighthouse: !!p.lighthouse,
    seed: Math.floor(rand() * 1e9),
    jettyAngle: rand() * Math.PI * 2,
  }));

  // Ring course: a weaving path north over the jetties, altitude breathing
  // between low splash-height rings and high thermal gates.
  const rings = [];
  for (let i = 0; i < route.rings; i++) {
    const t = i / Math.max(1, route.rings - 1);
    const z = 520 + t * 2350;
    const x = Math.sin(t * Math.PI * 2.2 + route.seed % 7) * 330 + (rand() - 0.5) * 90;
    const y = 46 + Math.sin(t * Math.PI * 3.1) * 26 + rand() * 14;
    rings.push({ x, y: Math.max(26, y), z, r: 17, hit: false, missed: false, index: i });
  }

  // Thermals: warm columns over sunlit shallows, marked by circling gulls.
  const thermals = [];
  for (let i = 0; i < 5; i++) {
    thermals.push({
      x: (rand() - 0.5) * 900,
      z: 700 + i * 520 + rand() * 220,
      r: 85 + rand() * 45,
      strength: 5.5 + rand() * 3.5,
      phase: rand() * Math.PI * 2,
    });
  }

  const home = islands[islands.length - 1];
  return {
    route, islands, rings, thermals,
    start: { x: 0, y: 58, z: 60, heading: 0 },
    buoy: { x: rings[rings.length - 1].x + 130, z: rings[rings.length - 1].z + 260 },
    landing: { x: home.x - 190, z: home.z - 60, r: 150, name: "Home Jetty" },
    sunAzimuth: 0.40, // radians east of north: dawn over the right shoulder
  };
};

// Height of land at a point (0 over open water) — for hull scrapes.
SS.landHeightAt = function (world, x, z) {
  let h = 0;
  for (const isl of world.islands) {
    const d = Math.sqrt(SS.dist2(x, z, isl.x, isl.z));
    if (d < isl.r) h = Math.max(h, isl.h * (1 - d / isl.r));
  }
  return h;
};

// Which thermal (if any) holds this point, and how strong the lift is.
SS.thermalAt = function (world, x, y, z) {
  let best = 0;
  for (const th of world.thermals) {
    const d = Math.sqrt(SS.dist2(x, z, th.x, th.z));
    if (d < th.r && y < 190) best = Math.max(best, th.strength * (1 - d / th.r));
  }
  return best;
};
