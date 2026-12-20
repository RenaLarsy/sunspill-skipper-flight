// The lagoon: a deterministic archipelago built from a seed, so every sortie
// on the same route/wind/plane combination is the same world, every time.
// Islands carry a jetty and a splashdown lane; thermals rise off warm sand.

export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFor(routeIdx, windIdx, planeIdx) {
  return (routeIdx + 1) * 1000003 + (windIdx + 1) * 10007 + (planeIdx + 1) * 101;
}

const ISLAND_NAMES = [
  'Palm Post', 'Kite Cay', 'Amber Shoal', 'Turtle Rest', 'Salt Jetty',
  'Reef Lantern', 'Mango Strand', 'Pearl Dock', 'Heron Rock', 'Gold Spit',
  'Coral Letterbox', 'First Light Pier', 'Buoy Bay', 'Sunspill Port',
];

export function buildWorld(route, wind, seed) {
  const rng = makeRng(seed);
  const islands = [];
  const stops = [];
  // Home port at the origin, then one stop per leg, fanning out over the lagoon.
  let heading = -90 + rng() * 40 - 20;
  let x = 0, y = 0;
  islands.push(makeIsland(rng, x, y, ISLAND_NAMES[13], true));
  for (let leg = 0; leg < route.legs; leg++) {
    heading += (rng() - 0.5) * 95;
    const dist = route.spread * (0.75 + rng() * 0.55);
    x += Math.cos(heading * Math.PI / 180) * dist;
    y += Math.sin(heading * Math.PI / 180) * dist;
    const isle = makeIsland(rng, x, y, ISLAND_NAMES[(leg * 3 + 1) % 13], false);
    islands.push(isle);
    stops.push({
      island: isle, x, y,
      ringAlt: route.ringAlt * (0.85 + rng() * 0.4),
      ringR: 42 - Math.min(14, leg * 2),
      done: false, ringThreaded: false,
    });
  }
  // Decorative islets and reef patches fill the water between stops.
  for (let i = 0; i < 26; i++) {
    islands.push(makeIsland(rng, (rng() - 0.5) * route.spread * 4.4,
      (rng() - 0.5) * route.spread * 4.4, '', false, true));
  }
  // Thermals: warm columns over sand, tilted by the wind, strength by wind kind.
  const thermals = islands.slice(0, route.legs + 6).map((isle, i) => ({
    id: i, x: isle.x + (rng() - 0.5) * 500, y: isle.y + (rng() - 0.5) * 500,
    r: 230 + rng() * 150, lift: (4.6 + rng() * 2.8) * wind.thermal,
    phase: rng() * Math.PI * 2,
  }));
  const clouds = [];
  for (let i = 0; i < 40; i++) {
    clouds.push({ x: (rng() - 0.5) * 9000, y: (rng() - 0.5) * 9000,
      alt: 520 + rng() * 380, size: 180 + rng() * 320, drift: 0.6 + rng() });
  }
  const buoys = stops.map((s) => ({ x: s.x + 130, y: s.y + 60, r: 85 }));
  return { islands, stops, thermals, clouds, buoys, home: islands[0] };
}

function makeIsland(rng, x, y, name, home, deco = false) {
  const r = deco ? 90 + rng() * 220 : 260 + rng() * 240;
  const peak = deco ? 12 + rng() * 45 : 45 + rng() * 95;
  const palms = [];
  const n = deco ? 3 : 9;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = rng() * r * 0.62;
    palms.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, h: 14 + rng() * 12, lean: rng() - 0.5 });
  }
  return { x, y, r, peak, name, home, deco, palms,
           jettyAngle: rng() * Math.PI * 2, seed: rng() * 1000 };
}

// Height of land at a point (0 over water). Smooth cone with a soft rim.
export function groundHeight(world, x, y) {
  let h = 0;
  for (const isle of world.islands) {
    const dx = x - isle.x, dy = y - isle.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      h = Math.max(h, isle.peak * t * t * (3 - 2 * t));
    }
  }
  return h;
}

// Thermal lift at a point: strongest in the core, fading with altitude.
export function thermalLift(world, x, y, alt) {
  let lift = 0, id = -1;
  for (const th of world.thermals) {
    const dx = x - th.x, dy = y - th.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < th.r) {
      const core = Math.sqrt(1 - d / th.r);
      const v = th.lift * core * Math.max(0, 1 - alt / 1050);
      if (v > lift) { lift = v; id = th.id; }
    }
  }
  return { lift, id };
}

export function nearestStop(world) {
  return world.stops.find((s) => !s.done) || null;
}
