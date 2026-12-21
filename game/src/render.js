// render.js — chase-view painter for the sunrise lagoon: bright dawn sky,
// glittering sea, sandy islands with palms and jetties, the lighthouse,
// glowing target rings with light beams, gull-marked thermals and the
// seaplane in frame. Pure canvas 2D, projected by hand.
"use strict";

SS.makeCamera = function (s, W, H) {
  const p = s.plane;
  const back = 46, up = 13;
  return {
    x: p.x - Math.sin(p.heading) * back,
    y: p.y + up,
    z: p.z - Math.cos(p.heading) * back,
    heading: p.heading, W, H,
    cx: W / 2, horizon: H * 0.46, focal: H * 1.05,
  };
};

// Project a world point; returns null behind the camera.
SS.project = function (cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  const fwd = dx * sh + dz * ch;
  if (fwd < 6) return null;
  const right = dx * ch - dz * sh;
  return {
    x: cam.cx + (right / fwd) * cam.focal,
    y: cam.horizon - ((y - cam.y) / fwd) * cam.focal,
    fwd, scale: cam.focal / fwd,
  };
};

SS.drawScene = function (ctx, s, W, H, time) {
  const cam = SS.makeCamera(s, W, H);
  SS.drawSky(ctx, s, cam, W, H, time);
  SS.drawSea(ctx, s, cam, W, H, time);
  // Far things first: sort islands + rings + thermals by depth.
  const drawables = [];
  for (const isl of s.world.islands) drawables.push({ d: SS.dist2(cam.x, cam.z, isl.x, isl.z), fn: () => SS.drawIsland(ctx, cam, isl, time) });
  for (const th of s.world.thermals) drawables.push({ d: SS.dist2(cam.x, cam.z, th.x, th.z), fn: () => SS.drawThermal(ctx, cam, th, time) });
  s.world.rings.forEach((ring, i) => drawables.push({
    d: SS.dist2(cam.x, cam.z, ring.x, ring.z),
    fn: () => SS.drawRing(ctx, cam, ring, i === s.nextRing, time),
  }));
  drawables.push({ d: SS.dist2(cam.x, cam.z, s.world.buoy.x, s.world.buoy.z), fn: () => SS.drawBuoy(ctx, s, cam, time) });
  drawables.push({ d: SS.dist2(cam.x, cam.z, s.world.landing.x, s.world.landing.z), fn: () => SS.drawLandingLane(ctx, s, cam, time) });
  drawables.sort((a, b) => b.d - a.d).forEach(o => o.fn());
  SS.drawParcel(ctx, s, cam);
  SS.drawSpray(ctx, s, cam);
  SS.drawPlaneShadow(ctx, s, cam);
  SS.drawPlane(ctx, s, W, H, time);
  return cam;
};

SS.drawSky = function (ctx, s, cam, W, H, time) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon + 60);
  g.addColorStop(0, "#7ec8e3"); g.addColorStop(0.42, "#bfe6ef");
  g.addColorStop(0.72, "#ffe3b3"); g.addColorStop(1, "#ffb877");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, cam.horizon + 2);
  // Sun low in the east, offset from heading so it rakes across the lagoon.
  let rel = s.world.sunAzimuth - cam.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const sunX = cam.cx + Math.tan(SS.clamp(rel, -1.1, 1.1)) * cam.focal;
  const sunY = cam.horizon - H * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.55);
  glow.addColorStop(0, "rgba(255,244,200,0.95)");
  glow.addColorStop(0.18, "rgba(255,205,120,0.55)");
  glow.addColorStop(1, "rgba(255,180,100,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, cam.horizon + 2);
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(sunX, sunY, 23, 0, Math.PI * 2); ctx.fill();
  // Dawn clouds: soft peach ellipses drifting slowly.
  ctx.fillStyle = "rgba(255,236,214,0.85)";
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 263 + time * 4) % (W + 320)) - 160;
    const cy = 36 + (i % 4) * 44 + Math.sin(i * 7.3) * 10;
    const w = 90 + (i % 3) * 55;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 13 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy - 9, w * 0.55, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant headland silhouettes on the horizon.
  ctx.fillStyle = "rgba(70,130,140,0.35)";
  ctx.beginPath(); ctx.moveTo(0, cam.horizon);
  for (let x = 0; x <= W; x += 40)
    ctx.lineTo(x, cam.horizon - 14 - Math.abs(Math.sin(x * 0.004 + cam.heading * 2)) * 42);
  ctx.lineTo(W, cam.horizon); ctx.closePath(); ctx.fill();
};

SS.drawSea = function (ctx, s, cam, W, H, time) {
  const g = ctx.createLinearGradient(0, cam.horizon, 0, H);
  g.addColorStop(0, "#8fd8d2"); g.addColorStop(0.25, "#3fb8ac");
  g.addColorStop(0.7, "#1d8a99"); g.addColorStop(1, "#14707f");
  ctx.fillStyle = g; ctx.fillRect(0, cam.horizon, W, H - cam.horizon);
  // Sun glitter path.
  let rel = s.world.sunAzimuth - cam.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const gx = cam.cx + Math.tan(SS.clamp(rel, -1.1, 1.1)) * cam.focal;
  const glitter = ctx.createLinearGradient(gx - 190, 0, gx + 190, 0);
  glitter.addColorStop(0, "rgba(255,210,130,0)");
  glitter.addColorStop(0.5, "rgba(255,214,140,0.38)");
  glitter.addColorStop(1, "rgba(255,210,130,0)");
  ctx.fillStyle = glitter;
  ctx.beginPath();
  ctx.moveTo(gx - 26, cam.horizon); ctx.lineTo(gx + 26, cam.horizon);
  ctx.lineTo(gx + 240, H); ctx.lineTo(gx - 240, H); ctx.closePath(); ctx.fill();
  // Moving wave sparkles, projected on a world grid so speed reads.
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  const rand = SS.rng(4242);
  for (let i = 0; i < 260; i++) {
    const wx = cam.x + (rand() - 0.5) * 1500;
    const wz = cam.z + rand() * 1500;
    const pt = SS.project(cam, wx, 0, wz);
    if (!pt || pt.y < cam.horizon || pt.y > H) continue;
    const tw = 0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.7);
    ctx.globalAlpha = 0.12 + tw * 0.4;
    ctx.fillRect(pt.x, pt.y, Math.max(1.5, pt.scale * 7), Math.max(1, pt.scale * 1.1));
  }
  ctx.globalAlpha = 1;
};

SS.drawIsland = function (ctx, cam, isl, time) {
  const c = SS.project(cam, isl.x, 0, isl.z);
  if (!c || c.fwd > 2600) return;
  const rand = SS.rng(isl.seed);
  // Sand rim then green dome, as projected discs.
  const disc = (r, y, colour) => {
    ctx.fillStyle = colour; ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 14) {
      const pt = SS.project(cam, isl.x + Math.cos(a) * r, y, isl.z + Math.sin(a) * r);
      if (!pt) continue;
      if (a === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath(); ctx.fill();
  };
  disc(isl.r, 0.4, "#f4d58d");
  disc(isl.r * 0.88, isl.h * 0.3, "#7cc46a");
  disc(isl.r * 0.7, isl.h * 0.62, "#58b368");
  disc(isl.r * 0.46, isl.h * 0.92, "#3e9c50");
  const top = SS.project(cam, isl.x, isl.h, isl.z);
  // Jetty: plank walkway out over the water with posts and a moored boat.
  const ja = isl.jettyAngle;
  const j0 = SS.project(cam, isl.x + Math.cos(ja) * isl.r * 0.7, 2.2, isl.z + Math.sin(ja) * isl.r * 0.7);
  const j1 = SS.project(cam, isl.x + Math.cos(ja) * (isl.r + 68), 2.2, isl.z + Math.sin(ja) * (isl.r + 68));
  if (j0 && j1) {
    ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = Math.max(1.5, j1.scale * 5);
    ctx.beginPath(); ctx.moveTo(j0.x, j0.y); ctx.lineTo(j1.x, j1.y); ctx.stroke();
    ctx.fillStyle = "#e4572e";
    ctx.beginPath(); ctx.ellipse(j1.x, j1.y + 3, Math.max(2, j1.scale * 9), Math.max(1.2, j1.scale * 3), 0, 0, Math.PI * 2); ctx.fill();
  }
  // Houses with coral roofs.
  for (let i = 0; i < isl.houses; i++) {
    const hx = isl.x + (rand() - 0.5) * isl.r * 0.9;
    const hz = isl.z + (rand() - 0.5) * isl.r * 0.9;
    const base = SS.project(cam, hx, isl.h * 0.55, hz);
    if (!base) continue;
    const w = Math.max(2, base.scale * 15), h = Math.max(2, base.scale * 10);
    ctx.fillStyle = "#fff6e5"; ctx.fillRect(base.x - w / 2, base.y - h, w, h);
    ctx.fillStyle = "#e4572e";
    ctx.beginPath(); ctx.moveTo(base.x - w * 0.62, base.y - h);
    ctx.lineTo(base.x, base.y - h * 1.65); ctx.lineTo(base.x + w * 0.62, base.y - h);
    ctx.closePath(); ctx.fill();
  }
  // Palms: curved trunk + frond star.
  ctx.strokeStyle = "#2f7d46"; ctx.lineCap = "round";
  for (let i = 0; i < isl.palms; i++) {
    const px = isl.x + (rand() - 0.5) * isl.r * 1.25;
    const pz = isl.z + (rand() - 0.5) * isl.r * 1.25;
    const base = SS.project(cam, px, isl.h * 0.4, pz);
    if (!base || base.fwd > 1400) continue;
    const ph = Math.max(3, base.scale * 21);
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = Math.max(1, base.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(base.x + ph * 0.14, base.y - ph * 0.6, base.x + ph * 0.3, base.y - ph);
    ctx.stroke();
    ctx.strokeStyle = "#2f9e5f"; ctx.lineWidth = Math.max(1, base.scale * 1.3);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2 + rand();
      ctx.beginPath(); ctx.moveTo(base.x + ph * 0.3, base.y - ph);
      ctx.quadraticCurveTo(
        base.x + ph * 0.3 + Math.cos(a) * ph * 0.4, base.y - ph - ph * 0.16,
        base.x + ph * 0.3 + Math.cos(a) * ph * 0.62, base.y - ph + ph * 0.12);
      ctx.stroke();
    }
  }
  if (isl.lighthouse && top) SS.drawLighthouse(ctx, cam, isl, time);
  // Name label when close enough to matter.
  if (c.fwd < 950 && top) {
    ctx.font = "600 " + Math.max(11, Math.min(19, c.scale * 15)) + "px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(20,60,70,0.75)";
    ctx.fillText(isl.name, top.x + 1, top.y - 13);
    ctx.fillStyle = "#fffbe9";
    ctx.fillText(isl.name, top.x, top.y - 14);
  }
};

SS.drawLighthouse = function (ctx, cam, isl, time) {
  const base = SS.project(cam, isl.x, isl.h * 0.7, isl.z);
  const tip = SS.project(cam, isl.x, isl.h * 0.7 + 74, isl.z);
  if (!base || !tip) return;
  const w0 = Math.max(2.5, base.scale * 11), w1 = w0 * 0.55;
  const stripes = ["#ffffff", "#e4572e", "#ffffff", "#e4572e", "#ffffff"];
  for (let i = 0; i < stripes.length; i++) {
    const t0 = i / stripes.length, t1 = (i + 1) / stripes.length;
    const y0 = SS.lerp(base.y, tip.y, t0), y1 = SS.lerp(base.y, tip.y, t1);
    const wa = SS.lerp(w0, w1, t0), wb = SS.lerp(w0, w1, t1);
    ctx.fillStyle = stripes[i];
    ctx.beginPath();
    ctx.moveTo(base.x - wa, y0); ctx.lineTo(base.x + wa, y0);
    ctx.lineTo(base.x + wb, y1); ctx.lineTo(base.x - wb, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#264653";
  ctx.fillRect(tip.x - w1 * 1.15, tip.y - Math.max(3, tip.scale * 7), w1 * 2.3, Math.max(3, tip.scale * 7));
  const lamp = 0.65 + 0.35 * Math.sin(time * 2.2);
  const glow = ctx.createRadialGradient(tip.x, tip.y - 4, 1, tip.x, tip.y - 4, Math.max(14, tip.scale * 55));
  glow.addColorStop(0, "rgba(255,230,150," + (0.85 * lamp) + ")");
  glow.addColorStop(1, "rgba(255,230,150,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(tip.x, tip.y - 4, Math.max(14, tip.scale * 55), 0, Math.PI * 2); ctx.fill();
};

SS.drawRing = function (ctx, cam, ring, isNext, time) {
  const c = SS.project(cam, ring.x, ring.y, ring.z);
  if (!c || c.fwd > 2400 || (ring.hit && c.fwd < 280)) return;
  const rPx = Math.max(3, ring.r * c.scale);
  if (isNext) {
    // Light beam down to the water so the target reads from anywhere.
    const foot = SS.project(cam, ring.x, 0, ring.z);
    if (foot) {
      const beam = ctx.createLinearGradient(0, c.y, 0, foot.y);
      beam.addColorStop(0, "rgba(255,209,102,0.5)");
      beam.addColorStop(1, "rgba(255,209,102,0.04)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(c.x - rPx * 0.32, c.y); ctx.lineTo(c.x + rPx * 0.32, c.y);
      ctx.lineTo(foot.x + rPx * 0.55, foot.y); ctx.lineTo(foot.x - rPx * 0.55, foot.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,209,102,0.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(foot.x, foot.y, rPx * 0.62, rPx * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const pulse = isNext ? 1 + Math.sin(time * 3.4) * 0.045 : 1;
  ctx.lineCap = "round";
  if (ring.hit) ctx.strokeStyle = "rgba(64,224,190,0.85)";
  else if (ring.missed) ctx.strokeStyle = "rgba(160,160,160,0.4)";
  else if (isNext) ctx.strokeStyle = "#ffb703";
  else ctx.strokeStyle = "rgba(255,183,3,0.55)";
  ctx.lineWidth = Math.max(2, rPx * (isNext ? 0.17 : 0.11));
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rPx * pulse, rPx * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = ring.hit ? "rgba(220,255,245,0.9)" : "rgba(255,246,214,0.95)";
  ctx.lineWidth = Math.max(1, rPx * 0.055);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rPx * pulse, rPx * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  // Corner pennants + number badge on the next ring.
  if (isNext && rPx > 16) {
    ctx.fillStyle = "#e4572e";
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      const px = c.x + sx * rPx * 0.72, py = c.y + sy * rPx * 0.68;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px + sx * rPx * 0.3, py + rPx * 0.1);
      ctx.lineTo(px, py + rPx * 0.24); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = "#264653";
    ctx.beginPath(); ctx.arc(c.x, c.y - rPx * 1.08, Math.max(11, rPx * 0.24), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "800 " + Math.max(12, rPx * 0.3) + "px system-ui";
    ctx.fillText(String(ring.index + 1), c.x, c.y - rPx * 1.08 + 1);
    ctx.textBaseline = "alphabetic";
  }
};

SS.drawThermal = function (ctx, cam, th, time) {
  const base = SS.project(cam, th.x, 0, th.z);
  const top = SS.project(cam, th.x, 175, th.z);
  if (!base || !top || base.fwd > 2200 || base.fwd < 150) return;
  const w = th.r * base.scale;
  const g = ctx.createLinearGradient(0, top.y, 0, base.y);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(255,244,214,0.16)");
  g.addColorStop(1, "rgba(255,244,214,0.05)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(top.x - w * 0.8, top.y); ctx.lineTo(top.x + w * 0.8, top.y);
  ctx.lineTo(base.x + w, base.y); ctx.lineTo(base.x - w, base.y);
  ctx.closePath(); ctx.fill();
  // Rising shimmer rings.
  ctx.strokeStyle = "rgba(255,250,230,0.5)"; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const t = ((time * 0.14 + i / 3 + th.phase) % 1);
    const y = SS.lerp(base.y, top.y, t);
    const rw = w * (1 - t * 0.25);
    ctx.globalAlpha = 0.55 * (1 - t);
    ctx.beginPath(); ctx.ellipse(SS.lerp(base.x, top.x, t), y, rw, rw * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Gulls circling the column: the readable "lift here" sign.
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.4, base.scale * 2.2); ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const a = time * 0.75 + th.phase + i * (Math.PI * 2 / 6);
    const gx = th.x + Math.cos(a) * th.r * 0.62;
    const gz = th.z + Math.sin(a) * th.r * 0.62;
    const gy = 95 + Math.sin(time * 0.9 + i * 2.1) * 22 + i * 7;
    const gp = SS.project(cam, gx, gy, gz);
    if (!gp) continue;
    const wing = Math.max(3, gp.scale * 7) * (0.75 + 0.25 * Math.sin(time * 7 + i * 1.9));
    ctx.beginPath();
    ctx.moveTo(gp.x - wing, gp.y - wing * 0.32);
    ctx.quadraticCurveTo(gp.x - wing * 0.4, gp.y + wing * 0.18, gp.x, gp.y);
    ctx.quadraticCurveTo(gp.x + wing * 0.4, gp.y + wing * 0.18, gp.x + wing, gp.y - wing * 0.32);
    ctx.stroke();
  }
};

SS.drawBuoy = function (ctx, s, cam, time) {
  const b = SS.project(cam, s.world.buoy.x, 0, s.world.buoy.z);
  if (!b || b.fwd > 2200) return;
  const bob = Math.sin(time * 2 + 1) * 2;
  const r = Math.max(3, 16 * b.scale);
  ctx.strokeStyle = "rgba(255,143,163,0.9)"; ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.beginPath(); ctx.ellipse(b.x, b.y + bob * 0.2, r * 2.6, r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ff5d73";
  ctx.beginPath(); ctx.ellipse(b.x, b.y - r * 0.25 + bob, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(b.x - r, b.y - r * 0.42 + bob, r * 2, r * 0.3);
  ctx.fillStyle = "#264653"; ctx.textAlign = "center";
  ctx.font = "700 " + Math.max(10, Math.min(16, b.scale * 13)) + "px system-ui";
  ctx.fillText("PARCEL BUOY", b.x, b.y - r * 1.35 + bob);
};

SS.drawLandingLane = function (ctx, s, cam, time) {
  const L = s.world.landing;
  const c = SS.project(cam, L.x, 0, L.z);
  if (!c || c.fwd > 2400) return;
  const ready = s.nextRing >= s.ringsTotal;
  ctx.strokeStyle = ready ? "rgba(64,224,160,0.95)" : "rgba(255,255,255,0.45)";
  ctx.lineWidth = Math.max(2, 3.2 * c.scale);
  ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 18) {
    const pt = SS.project(cam, L.x + Math.cos(a) * L.r, 0.6, L.z + Math.sin(a) * L.r);
    if (!pt) continue;
    if (a === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  if (c.fwd < 1500) {
    ctx.fillStyle = ready ? "#0c5c46" : "rgba(20,60,70,0.8)";
    ctx.textAlign = "center";
    ctx.font = "800 " + Math.max(11, Math.min(20, c.scale * 16)) + "px system-ui";
    ctx.fillText(ready ? "SPLASH DOWN HERE" : "HOME JETTY LANE", c.x, c.y - Math.max(14, c.scale * 26));
  }
};

SS.drawParcel = function (ctx, s, cam) {
  const par = s.parcel;
  if (par.state !== "falling" && par.state !== "down") return;
  const pt = SS.project(cam, par.x, Math.max(1, par.y), par.z);
  if (!pt) return;
  const w = Math.max(4, pt.scale * 7);
  ctx.fillStyle = "#c98a4b"; ctx.fillRect(pt.x - w / 2, pt.y - w / 2, w, w * 0.8);
  ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = 1.4;
  ctx.strokeRect(pt.x - w / 2, pt.y - w / 2, w, w * 0.8);
  if (par.state === "falling") { // little parachute
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath(); ctx.arc(pt.x, pt.y - w * 1.15, w * 0.85, Math.PI, 0); ctx.closePath(); ctx.fill();
  }
};

SS.drawSpray = function (ctx, s, cam) {
  for (const q of s.spray) {
    const pt = SS.project(cam, q.x, q.y, q.z);
    if (!pt) continue;
    ctx.globalAlpha = SS.clamp(q.life, 0, 1);
    ctx.fillStyle = q.colour;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(1.2, pt.scale * 2.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

SS.drawPlaneShadow = function (ctx, s, cam) {
  const p = s.plane;
  const pt = SS.project(cam, p.x, 0.3, p.z);
  if (!pt) return;
  const shrink = SS.clamp(1 - p.y / 260, 0.25, 1);
  ctx.fillStyle = "rgba(10,60,70,0.32)";
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y, 64 * shrink * Math.min(1.6, pt.scale), 13 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
};

// The seaplane, rear chase view: wide wing, coral fuselage, twin floats,
// spinning prop blur. Banks and pitches with the physics.
SS.drawPlane = function (ctx, s, W, H, time) {
  const p = s.plane;
  const cx = W / 2, cy = H * 0.68 - p.pitch * H * 0.09;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.72);
  const u = H / 800; // unit scale
  // Wing (behind fuselage), slight dihedral, coral tips.
  const wing = (sign) => {
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.moveTo(sign * 14 * u, -34 * u);
    ctx.lineTo(sign * 196 * u, -52 * u);
    ctx.lineTo(sign * 206 * u, -34 * u);
    ctx.lineTo(sign * 20 * u, -12 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.paint;
    ctx.beginPath();
    ctx.moveTo(sign * 168 * u, -49 * u); ctx.lineTo(sign * 196 * u, -52 * u);
    ctx.lineTo(sign * 206 * u, -34 * u); ctx.lineTo(sign * 176 * u, -32 * u);
    ctx.closePath(); ctx.fill();
  };
  wing(-1); wing(1);
  // Tailplane + fin.
  ctx.fillStyle = p.paint;
  ctx.beginPath();
  ctx.moveTo(-72 * u, 34 * u); ctx.lineTo(72 * u, 34 * u);
  ctx.lineTo(60 * u, 50 * u); ctx.lineTo(-60 * u, 50 * u);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7 * u, 44 * u); ctx.lineTo(0, -2 * u); ctx.lineTo(9 * u, 44 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff6e5";
  ctx.beginPath(); ctx.arc(1 * u, 24 * u, 8 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.paint; ctx.font = "800 " + 11 * u + "px system-ui"; ctx.textAlign = "center";
  ctx.fillText("✉", 1 * u, 28 * u);
  // Fuselage.
  const body = ctx.createLinearGradient(0, -58 * u, 0, 58 * u);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, p.trim); body.addColorStop(1, p.paint);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 2 * u, 30 * u, 62 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.paint;
  ctx.beginPath(); ctx.ellipse(0, 34 * u, 24 * u, 26 * u, 0, 0, Math.PI); ctx.fill();
  // Canopy glass catching the dawn.
  const glass = ctx.createLinearGradient(-14 * u, -52 * u, 14 * u, -16 * u);
  glass.addColorStop(0, "#bdeaff"); glass.addColorStop(0.5, "#5fb8d9"); glass.addColorStop(1, "#2b7ea6");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -34 * u, 17 * u, 24 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-6 * u, -44 * u, 5 * u, 11 * u, -0.4, 0, Math.PI * 2); ctx.fill();
  // Mail sacks strapped behind the canopy.
  ctx.fillStyle = "#c98a4b";
  ctx.beginPath(); ctx.ellipse(-13 * u, 6 * u, 10 * u, 13 * u, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13 * u, 8 * u, 10 * u, 13 * u, -0.3, 0, Math.PI * 2); ctx.fill();
  // Floats on struts.
  [-1, 1].forEach(sign => {
    ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 4.5 * u; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(sign * 16 * u, 22 * u); ctx.lineTo(sign * 52 * u, 58 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sign * 14 * u, -6 * u); ctx.lineTo(sign * 52 * u, 52 * u); ctx.stroke();
    ctx.fillStyle = p.paint;
    ctx.beginPath(); ctx.ellipse(sign * 56 * u, 64 * u, 13 * u, 30 * u, sign * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.ellipse(sign * 52 * u, 52 * u, 4 * u, 16 * u, sign * 0.06, 0, Math.PI * 2); ctx.fill();
  });
  // Propeller blur at the nose.
  if (p.engineOn) {
    ctx.save(); ctx.translate(0, -60 * u);
    ctx.rotate(time * 42);
    ctx.fillStyle = "rgba(70,50,35,0.34)";
    ctx.beginPath(); ctx.ellipse(0, 0, 7 * u, 46 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.ellipse(0, 0, 7 * u, 46 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#264653";
    ctx.beginPath(); ctx.arc(0, -60 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
};
