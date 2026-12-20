// terrain-world.js — the lagoon: islands, landmarks, sea, sky, projection.
// One job: turn world metres into bright pixels a judge can read at a glance.

export const ISLANDS = [
  { id: "home",      name: "Home Harbour", x: -3000, z: -3400, r: 950,  peak: 150, strip: null,       houses: 9,  palms: 26 },
  { id: "palmrest",  name: "Palmrest",     x: 1250,  z: 1250,  r: 1050, peak: 210, strip: 38,         houses: 6,  palms: 34 },
  { id: "coralcay",  name: "Coral Cay",    x: -1750, z: 1050,  r: 820,  peak: 120, strip: 96,         houses: 4,  palms: 22 },
  { id: "ember",     name: "Old Ember",    x: 150,   z: 3350,  r: 1150, peak: 560, strip: null,       houses: 0,  palms: 14, cone: true },
  { id: "turtle",    name: "Turtle Rock",  x: 2100,  z: -1500, r: 700,  peak: 130, strip: null,       houses: 3,  palms: 16 },
  { id: "falls",     name: "Falls Island", x: -2600, z: 2600,  r: 900,  peak: 330, strip: null,       houses: 5,  palms: 30, falls: true },
  { id: "gull",      name: "Gull Holm",    x: 300,   z: -500,  r: 560,  peak: 95,  strip: null,       houses: 2,  palms: 12 },
  { id: "arch",      name: "Arch Rock",    x: 2900,  z: 900,   r: 520,  peak: 170, strip: null,       houses: 0,  palms: 6,  arch: true },
  { id: "south",     name: "South Spit",   x: -600,  z: -3300, r: 780,  peak: 110, strip: 12,         houses: 4,  palms: 20 },
];

export const LANDMARKS = {
  lighthouse: { name: "Harbour Lighthouse", x: -2350, z: -2750, y: 95 },
  wreck:      { name: "The Patient Wreck",  x: 1750,  z: -1150, y: 25 },
  arch:       { name: "Arch Rock",          x: 2900,  z: 900,   y: 170 },
  ember:      { name: "Old Ember cone",     x: 150,   z: 3350,  y: 560 },
  falls:      { name: "Falls Island falls", x: -2600, z: 2600,  y: 300 },
};

export function islandHeightAt(x, z) {
  let best = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      best = Math.max(best, isl.peak * Math.pow(t, 1.6));
    }
  }
  return best;
}

export function seeded(n) {
  // Deterministic hash noise so every render of a frame agrees with itself.
  let h = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function makeCamera(plane, view) {
  const back = view === "cockpit" ? 0 : 46;
  const up = view === "cockpit" ? 2.2 : 13;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    y: plane.y + up,
    heading: plane.heading,
    pitch: plane.pitch * 0.55,
    roll: plane.bank * 0.35,
  };
}

// Project a world point. Returns null behind the camera.
export function project(cam, W, H, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  const fwd = dx * sh + dz * ch;
  const right = dx * ch - dz * sh;
  if (fwd < 6) return null;
  const focal = H * 0.92;
  const horizon = H * 0.46 + cam.pitch * H * 0.55;
  let sx = W / 2 + (right / fwd) * focal;
  let sy = horizon - ((y - cam.y) / fwd) * focal;
  // gentle camera roll so banks feel like banks, never a fight
  const cx = W / 2, cy = H / 2;
  const rx = sx - cx, ry = sy - cy;
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  sx = cx + rx * cr - ry * sr;
  sy = cy + rx * sr + ry * cr;
  return { x: sx, y: sy, depth: fwd, scale: focal / fwd };
}

export function drawSkyAndSea(ctx, W, H, cam, time, wind) {
  const horizon = H * 0.46 + cam.pitch * H * 0.55;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  sky.addColorStop(0, "#3fa7e0");
  sky.addColorStop(0.55, "#8fd8f2");
  sky.addColorStop(1, "#e8fbff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, Math.max(horizon, 0));

  // Sun, high and cheerful, with a soft halo.
  const sunX = W * 0.9 - Math.sin(cam.heading) * 60;
  const sunY = H * 0.17;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255,246,190,0.95)");
  halo.addColorStop(0.25, "rgba(255,226,130,0.55)");
  halo.addColorStop(1, "rgba(255,226,130,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffe066";
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, Math.PI * 2); ctx.fill();

  drawClouds(ctx, W, H, cam, time);

  // Sea: lagoon turquoise near, deep blue at the horizon line.
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, "#7fd0dd");
  sea.addColorStop(0.18, "#35b6c9");
  sea.addColorStop(0.6, "#1493b8");
  sea.addColorStop(1, "#0b6e99");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);

  drawSeaSparkle(ctx, W, H, cam, time, wind);
}

function drawClouds(ctx, W, H, cam, time) {
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const seed = i * 37.7;
    const cx = ((seeded(seed) * 16000 - 8000) + time * 6) % 16000 - 8000;
    const cz = seeded(seed + 1) * 16000 - 8000;
    const cy = 780 + seeded(seed + 2) * 520;
    const p = project(cam, W, H, cam.x + cx * 0.4 + (cx - cam.x) * 0.6, cy, cz);
    if (!p || p.depth > 9000 || p.x < 70 || p.x > W - 70 || p.y < 46) continue;
    const s = Math.min(96, 7000 / Math.max(p.depth, 500)) * (0.7 + seeded(seed + 3) * 0.7);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    blob(ctx, p.x, p.y, s, seed);
    ctx.fillStyle = "rgba(214,240,250,0.8)";
    blob(ctx, p.x + s * 0.15, p.y + s * 0.22, s * 0.8, seed + 9);
  }
  ctx.restore();
}

function blob(ctx, x, y, s, seed) {
  ctx.beginPath();
  const puffs = 5;
  for (let i = 0; i < puffs; i++) {
    const px = x + (i - (puffs - 1) / 2) * s * 0.52;
    const py = y + (seeded(seed + i) - 0.5) * s * 0.3;
    const pr = s * (0.34 + seeded(seed + i + 20) * 0.22);
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawSeaSparkle(ctx, W, H, cam, time, wind) {
  // Foam flecks on a world grid: they stream past and sell the speed.
  const cell = 260;
  const range = 7;
  const baseX = Math.floor(cam.x / cell), baseZ = Math.floor(cam.z / cell);
  ctx.lineCap = "round";
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const gx = baseX + i, gz = baseZ + j;
      for (let k = 0; k < 3; k++) {
        const n = gx * 131.3 + gz * 57.7 + k * 17.9;
        const wx = gx * cell + seeded(n) * cell;
        const wz = gz * cell + seeded(n + 1) * cell;
        if (islandHeightAt(wx, wz) > 4) continue;
        const p = project(cam, W, H, wx, 0, wz);
        if (!p || p.x < -60 || p.x > W + 60 || p.y > H + 20) continue;
        const w = Math.max(2, Math.min(46, p.scale * 26));
        const tw = 0.35 + 0.4 * Math.abs(Math.sin(time * 1.7 + n));
        ctx.strokeStyle = "rgba(255,255,255," + tw.toFixed(2) + ")";
        ctx.lineWidth = Math.max(1, Math.min(4, p.scale * 2.2));
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, p.y);
        ctx.quadraticCurveTo(p.x, p.y - w * 0.14, p.x + w / 2, p.y);
        ctx.stroke();
      }
    }
  }
  // Shallow reef tint patches near islands read as "land is close".
  for (const isl of ISLANDS) {
    const p = project(cam, W, H, isl.x, 0, isl.z);
    if (!p) continue;
    const rw = isl.r * 1.45 * p.scale, rh = rw * 0.16;
    const g = ctx.createRadialGradient(p.x, p.y, rw * 0.2, p.x, p.y, rw);
    g.addColorStop(0, "rgba(120,235,205,0.35)");
    g.addColorStop(1, "rgba(120,235,205,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rw, rh, 0, 0, Math.PI * 2); ctx.fill();
  }
  void wind;
}

export function drawIslands(ctx, W, H, cam, time) {
  const sorted = ISLANDS
    .map((isl) => ({ isl, d: Math.hypot(isl.x - cam.x, isl.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { isl } of sorted) drawIsland(ctx, W, H, cam, isl, time);
  drawLighthouse(ctx, W, H, cam, time);
  drawWreck(ctx, W, H, cam);
}

function drawIsland(ctx, W, H, cam, isl, time) {
  const base = project(cam, W, H, isl.x, 0, isl.z);
  if (!base || base.depth > 12000) return;
  const halfW = isl.r * base.scale;
  if (base.x + halfW < -80 || base.x - halfW > W + 80) return;
  const peakP = project(cam, W, H, isl.x, isl.peak, isl.z) || { x: base.x, y: base.y - isl.peak * base.scale };
  const squash = 0.05 + Math.min(0.045, cam.y / 16000); // a rim, never a dome

  // Sand ring first: the bright rim that says "island" at thumbnail size.
  ctx.fillStyle = "#f7e3a1";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, halfW * 1.04, Math.max(3, halfW * squash * 1.15), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffeec0";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y - halfW * squash * 0.25, halfW * 0.94, Math.max(2, halfW * squash), 0, 0, Math.PI * 2);
  ctx.fill();

  // Green body: layered ridge silhouette with a sunlit and a shaded flank.
  const ridgeY = peakP.y;
  const grad = ctx.createLinearGradient(base.x - halfW, 0, base.x + halfW, 0);
  if (isl.cone) { grad.addColorStop(0, "#7d8a5a"); grad.addColorStop(0.5, "#a8a06b"); grad.addColorStop(1, "#5f7048"); }
  else { grad.addColorStop(0, "#2e9e57"); grad.addColorStop(0.45, "#57c96e"); grad.addColorStop(1, "#1f7a44"); }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - halfW * 0.96, base.y);
  ctx.quadraticCurveTo(base.x - halfW * 0.55, base.y - (base.y - ridgeY) * 0.55, peakP.x - halfW * 0.1, ridgeY + (base.y - ridgeY) * 0.06);
  ctx.quadraticCurveTo(peakP.x, ridgeY - (base.y - ridgeY) * 0.05, peakP.x + halfW * 0.14, ridgeY + (base.y - ridgeY) * 0.1);
  ctx.quadraticCurveTo(base.x + halfW * 0.6, base.y - (base.y - ridgeY) * 0.5, base.x + halfW * 0.96, base.y);
  ctx.closePath();
  ctx.fill();

  // Foliage speckle so the green is texture, not a flat triangle.
  if (base.depth < 7000) {
    for (let i = 0; i < 46; i++) {
      const n = isl.x * 0.01 + i * 13.73;
      const fx = base.x + (seeded(n) - 0.5) * halfW * 1.5;
      const lift = (1 - Math.abs(fx - base.x) / (halfW * 0.95)) * (base.y - ridgeY);
      const fy = base.y - seeded(n + 1) * Math.max(2, lift) - 2;
      const r = Math.max(1.2, Math.min(9, base.scale * 14 * (0.5 + seeded(n + 2))));
      ctx.fillStyle = i % 3 ? "rgba(24,110,52,0.55)" : "rgba(140,230,130,0.6)";
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (isl.cone) {
    // Old Ember: crater rim and a lazy smoke curl (sleeping, honest).
    ctx.fillStyle = "#5d4f3e";
    ctx.beginPath();
    ctx.ellipse(peakP.x, ridgeY + 2, halfW * 0.16, Math.max(2, halfW * 0.035), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 4; i++) {
      const drift = Math.sin(time * 0.4 + i) * halfW * 0.05;
      ctx.beginPath();
      ctx.arc(peakP.x + drift + i * halfW * 0.06, ridgeY - 8 - i * Math.max(4, halfW * 0.07),
        Math.max(3, halfW * (0.05 + i * 0.025)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (isl.falls && base.depth < 8000) {
    ctx.strokeStyle = "rgba(230,250,255,0.9)";
    ctx.lineWidth = Math.max(1.5, base.scale * 7);
    ctx.beginPath();
    ctx.moveTo(peakP.x - halfW * 0.08, ridgeY + (base.y - ridgeY) * 0.25);
    ctx.quadraticCurveTo(peakP.x - halfW * 0.2, (ridgeY + base.y) / 2, base.x - halfW * 0.34, base.y - 2);
    ctx.stroke();
  }

  if (isl.arch && base.depth < 8000) {
    ctx.strokeStyle = "#9b8465";
    ctx.lineWidth = Math.max(3, base.scale * 26);
    ctx.beginPath();
    ctx.arc(base.x, base.y, halfW * 0.42, Math.PI, 0);
    ctx.stroke();
  }

  drawPalmsAndHouses(ctx, base, halfW, isl);
  if (isl.strip !== null && isl.strip !== undefined) drawStrip(ctx, W, H, cam, isl);
}

function drawPalmsAndHouses(ctx, base, halfW, isl) {
  if (base.depth > 6500) return;
  const s = base.scale;
  for (let i = 0; i < isl.palms; i++) {
    const n = isl.z * 0.013 + i * 7.31;
    const px = base.x + (seeded(n) - 0.5) * halfW * 1.55;
    const py = base.y - seeded(n + 1) * halfW * 0.1;
    const h = Math.max(3, Math.min(30, s * 26));
    ctx.strokeStyle = "#7a5a34";
    ctx.lineWidth = Math.max(1, s * 2.4);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + h * 0.2, py - h * 0.6, px + h * 0.34, py - h); ctx.stroke();
    ctx.strokeStyle = "#1e9e4f";
    ctx.lineWidth = Math.max(1, s * 2);
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(px + h * 0.34, py - h);
      ctx.quadraticCurveTo(px + h * 0.34 + f * h * 0.3, py - h * 1.18, px + h * 0.34 + f * h * 0.48, py - h * 0.82);
      ctx.stroke();
    }
  }
  const roofs = ["#e8503a", "#ffb02e", "#12808a", "#fdfdf8"];
  for (let i = 0; i < isl.houses; i++) {
    const n = isl.x * 0.017 + i * 11.17;
    const hx = base.x + (seeded(n) - 0.5) * halfW * 1.1;
    const hy = base.y - seeded(n + 1) * halfW * 0.07;
    const w = Math.max(3, Math.min(34, s * 30));
    const h = w * 0.62;
    ctx.fillStyle = "#fff8ea";
    ctx.fillRect(hx - w / 2, hy - h, w, h);
    ctx.fillStyle = roofs[i % roofs.length];
    ctx.beginPath();
    ctx.moveTo(hx - w * 0.62, hy - h);
    ctx.lineTo(hx, hy - h * 1.55);
    ctx.lineTo(hx + w * 0.62, hy - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#274b5c";
    ctx.fillRect(hx - w * 0.1, hy - h * 0.55, w * 0.2, h * 0.55);
  }
}

export function stripGeometry(isl) {
  // Strip centre sits on the island's shoulder; heading in degrees.
  const a = (isl.strip * Math.PI) / 180;
  const cx = isl.x + Math.sin(a + 2.2) * isl.r * 0.34;
  const cz = isl.z + Math.cos(a + 2.2) * isl.r * 0.34;
  return { cx, cz, heading: a, length: 620, width: 46, alt: islandHeightAt(cx, cz) };
}

function drawStrip(ctx, W, H, cam, isl) {
  const g = stripGeometry(isl);
  const dirX = Math.sin(g.heading), dirZ = Math.cos(g.heading);
  const sideX = Math.cos(g.heading), sideZ = -Math.sin(g.heading);
  const corner = (along, side) => project(cam, W, H,
    g.cx + dirX * along + sideX * side, g.alt + 2, g.cz + dirZ * along + sideZ * side);
  const c = [corner(-g.length / 2, -g.width / 2), corner(g.length / 2, -g.width / 2),
             corner(g.length / 2, g.width / 2), corner(-g.length / 2, g.width / 2)];
  if (c.some((p) => !p)) return;
  ctx.fillStyle = "#d9c58f";
  ctx.beginPath();
  c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#fffdf2";
  ctx.lineWidth = Math.max(1.5, c[0].scale * 3);
  ctx.setLineDash([Math.max(4, c[0].scale * 26), Math.max(3, c[0].scale * 18)]);
  const midA = corner(-g.length / 2 + 30, 0), midB = corner(g.length / 2 - 30, 0);
  if (midA && midB) { ctx.beginPath(); ctx.moveTo(midA.x, midA.y); ctx.lineTo(midB.x, midB.y); ctx.stroke(); }
  ctx.setLineDash([]);
  // Threshold markers: two white bars that read as "runway" from far away.
  ctx.fillStyle = "#ffffff";
  for (const along of [-g.length / 2 + 24, g.length / 2 - 24]) {
    const a = corner(along, -g.width / 2 + 6), b = corner(along, g.width / 2 - 6);
    if (a && b) {
      ctx.lineWidth = Math.max(2, a.scale * 7);
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawLighthouse(ctx, W, H, cam, time) {
  const lm = LANDMARKS.lighthouse;
  const base = project(cam, W, H, lm.x, 8, lm.z);
  if (!base || base.depth > 9000) return;
  const top = project(cam, W, H, lm.x, lm.y, lm.z);
  if (!top) return;
  const w = Math.max(3, base.scale * 17);
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    ctx.fillStyle = i % 2 ? "#e8503a" : "#fffdf4";
    const y0 = base.y + (top.y - base.y) * t0, y1 = base.y + (top.y - base.y) * t1;
    const w0 = w * (1 - t0 * 0.35), w1 = w * (1 - t1 * 0.35);
    ctx.beginPath();
    ctx.moveTo(base.x - w0 / 2, y0); ctx.lineTo(base.x + w0 / 2, y0);
    ctx.lineTo(base.x + w1 / 2, y1); ctx.lineTo(base.x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#274b5c";
  ctx.fillRect(top.x - w * 0.42, top.y - Math.max(4, base.scale * 12), w * 0.84, Math.max(4, base.scale * 12));
  const beam = 0.35 + 0.3 * Math.sin(time * 1.4);
  ctx.fillStyle = "rgba(255,240,160," + beam.toFixed(2) + ")";
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - 4);
  ctx.lineTo(top.x + Math.max(60, base.scale * 420), top.y - Math.max(16, base.scale * 60));
  ctx.lineTo(top.x + Math.max(60, base.scale * 420), top.y + Math.max(10, base.scale * 40));
  ctx.closePath(); ctx.fill();
}

function drawWreck(ctx, W, H, cam) {
  const lm = LANDMARKS.wreck;
  const p = project(cam, W, H, lm.x, 4, lm.z);
  if (!p || p.depth > 7000) return;
  const s = p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.16);
  ctx.fillStyle = "#6e4a2f";
  ctx.beginPath();
  ctx.moveTo(-70 * s, 0); ctx.lineTo(70 * s, 0); ctx.lineTo(48 * s, 16 * s); ctx.lineTo(-44 * s, 16 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#54371f";
  ctx.lineWidth = Math.max(1.5, s * 4);
  ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.lineTo(-16 * s, -78 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30 * s, 0); ctx.lineTo(24 * s, -52 * s); ctx.stroke();
  ctx.fillStyle = "rgba(255,248,230,0.85)";
  ctx.beginPath();
  ctx.moveTo(-16 * s, -78 * s); ctx.lineTo(14 * s, -30 * s); ctx.lineTo(-13 * s, -26 * s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
