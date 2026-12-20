// weather-thermals.js — sunbeam columns: the engine-off heart of the game.
// Thermals rise off sun-warmed islands; wind leans them, strength breathes.

import { ISLANDS, project, seeded } from "./terrain-world.js";

export function buildThermals(wind) {
  const lean = wind.speed * 14; // metres of downwind lean at the top
  const fromRad = (wind.from * Math.PI) / 180;
  const leanX = -Math.sin(fromRad) * lean;
  const leanZ = -Math.cos(fromRad) * lean;
  const cols = [];
  ISLANDS.forEach((isl, i) => {
    if (isl.peak < 100) return;
    cols.push({
      id: "th-" + isl.id,
      x: isl.x + (seeded(i * 3.1) - 0.5) * isl.r * 0.7,
      z: isl.z + (seeded(i * 5.7) - 0.5) * isl.r * 0.7,
      radius: 300 + seeded(i * 7.9) * 160,
      top: 1150 + seeded(i * 9.3) * 550,
      strength: (5.4 + seeded(i * 11.1) * 3.6) * wind.thermal,
      phase: seeded(i * 13.7) * Math.PI * 2,
      leanX, leanZ,
    });
  });
  // Two open-water sunspills so a glide home is a decision, not a death sentence.
  cols.push({ id: "th-open-a", x: -900, z: -1500, radius: 380, top: 1050, strength: 5.2 * wind.thermal, phase: 1.3, leanX, leanZ });
  cols.push({ id: "th-open-b", x: 1500, z: 300, radius: 360, top: 1250, strength: 6.1 * wind.thermal, phase: 4.1, leanX, leanZ });
  return cols;
}

// Lift in m/s at a point, with the column centre leaning as you climb.
export function thermalLiftAt(thermals, x, y, z, time) {
  let lift = 0, inside = null;
  for (const th of thermals) {
    if (y > th.top) continue;
    const t = Math.min(1, y / th.top);
    const cx = th.x + th.leanX * t, cz = th.z + th.leanZ * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d < th.radius) {
      const core = Math.cos((d / th.radius) * Math.PI * 0.5);
      const breathe = 0.85 + 0.3 * Math.sin(time * 0.35 + th.phase);
      const here = th.strength * core * core * breathe;
      if (here > lift) { lift = here; inside = th; }
    }
  }
  return { lift, inside };
}

export function nearestThermal(thermals, x, z) {
  let best = null, bestD = Infinity;
  for (const th of thermals) {
    const d = Math.hypot(x - th.x, z - th.z);
    if (d < bestD) { bestD = d; best = th; }
  }
  return { thermal: best, distance: bestD };
}

export function drawThermals(ctx, W, H, cam, thermals, time, activeId) {
  const sorted = thermals
    .map((th) => ({ th, d: Math.hypot(th.x - cam.x, th.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { th, d } of sorted) {
    if (d > 9500) continue;
    drawThermalColumn(ctx, W, H, cam, th, time, th.id === activeId);
  }
}

function drawThermalColumn(ctx, W, H, cam, th, time, active) {
  const baseL = project(cam, W, H, th.x - th.radius * 0.8, 0, th.z);
  const baseR = project(cam, W, H, th.x + th.radius * 0.8, 0, th.z);
  const topC = project(cam, W, H, th.x + th.leanX, th.top, th.z + th.leanZ);
  const baseC = project(cam, W, H, th.x, 0, th.z);
  if (!baseL || !baseR || !topC || !baseC) return;
  const topHalf = Math.abs(baseR.x - baseL.x) * 0.34;
  const grad = ctx.createLinearGradient(0, topC.y, 0, baseC.y);
  const a = active ? 0.42 : 0.22;
  grad.addColorStop(0, "rgba(255,214,90,0)");
  grad.addColorStop(0.35, "rgba(255,205,70," + (a * 0.75).toFixed(2) + ")");
  grad.addColorStop(1, "rgba(255,180,50," + a.toFixed(2) + ")");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(baseL.x, baseL.y);
  ctx.quadraticCurveTo((baseL.x + topC.x - topHalf) / 2, (baseL.y + topC.y) / 2, topC.x - topHalf, topC.y);
  ctx.lineTo(topC.x + topHalf, topC.y);
  ctx.quadraticCurveTo((baseR.x + topC.x + topHalf) / 2, (baseR.y + topC.y) / 2, baseR.x, baseR.y);
  ctx.closePath();
  ctx.fill();

  // Rising spiral motes: the column visibly climbs, so lift reads as motion.
  const motes = 26;
  for (let i = 0; i < motes; i++) {
    const frac = ((time * 0.09 + i / motes + th.phase * 0.1) % 1 + 1) % 1;
    const ang = th.phase + frac * Math.PI * 5 + i * 0.7;
    const rr = th.radius * (0.25 + 0.55 * seeded(i * 3.3 + th.phase));
    const wx = th.x + th.leanX * frac + Math.cos(ang) * rr;
    const wz = th.z + th.leanZ * frac + Math.sin(ang) * rr;
    const wy = 30 + frac * (th.top - 60);
    const p = project(cam, W, H, wx, wy, wz);
    if (!p) continue;
    const r = Math.max(1.4, Math.min(7, p.scale * 7));
    ctx.fillStyle = "rgba(255,240,180," + (0.35 + 0.55 * (1 - frac)).toFixed(2) + ")";
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Cap cloud where the sunspill tops out.
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  const capR = Math.max(8, topHalf * 0.9);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(topC.x + i * capR * 0.75, topC.y + Math.abs(i) * capR * 0.18, capR * (i === 0 ? 0.72 : 0.52), 0, Math.PI * 2);
    ctx.fill();
  }

  // A readable tag on the nearest strong columns.
  if (!active && baseC.depth < 1600) {
    const label = "THERMAL +" + th.strength.toFixed(1) + " m/s";
    ctx.font = "800 " + Math.max(13, Math.min(22, baseC.scale * 30)) + "px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    const ly = baseC.y - Math.max(26, baseC.scale * 90);
    const tw = ctx.measureText(label).width;
    const lx = Math.max(tw / 2 + 16, Math.min(W - tw / 2 - 16, baseC.x));
    ctx.fillStyle = active ? "rgba(146,84,0,0.88)" : "rgba(120,72,0,0.62)";
    roundRect(ctx, lx - tw / 2 - 10, ly - 20, tw + 20, 28, 14);
    ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.fillText(label, lx, ly);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
