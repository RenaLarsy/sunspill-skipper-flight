// Chase-view renderer: a bright first-light lagoon in one consistent style —
// sunrise sky, turquoise water, sand-rimmed green islands, glowing target
// rings, spiralling thermals, and a built-looking seaplane in frame.
import { clamp } from './flight.js';

export function makeCamera(p, W, H) {
  const rad = p.heading * Math.PI / 180;
  return {
    x: p.x - Math.cos(rad) * 55, y: p.y - Math.sin(rad) * 55,
    alt: p.alt + 20, fx: Math.cos(rad), fy: Math.sin(rad),
    rx: -Math.sin(rad), ry: Math.cos(rad),
    focal: H * 1.05, cx: W / 2, horizon: H * 0.46 + p.pitch * H * 0.006,
    bank: p.bank,
  };
}

export function project(cam, x, y, alt) {
  const dx = x - cam.x, dy = y - cam.y;
  const fwd = dx * cam.fx + dy * cam.fy;
  const right = dx * cam.rx + dy * cam.ry;
  if (fwd < 8) return null;
  const s = cam.focal / fwd;
  return { x: cam.cx + right * s, y: cam.horizon - (alt - cam.alt) * s, s, fwd };
}

export function drawSky(ctx, W, H, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon * 1.15);
  g.addColorStop(0, '#7ec8f7'); g.addColorStop(0.45, '#bfe9ff');
  g.addColorStop(0.78, '#ffe9b8'); g.addColorStop(1, '#ffd98a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, cam.horizon + 2);
  // Sun low over the lagoon, with a warm halo.
  const sunX = W * 0.72, sunY = cam.horizon - H * 0.16;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.42);
  halo.addColorStop(0, 'rgba(255,236,170,0.95)');
  halo.addColorStop(0.25, 'rgba(255,205,110,0.45)');
  halo.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, cam.horizon + 2);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,80,0.8)'; ctx.lineWidth = 3; ctx.stroke();
}

export function drawSea(ctx, W, H, cam, t) {
  const g = ctx.createLinearGradient(0, cam.horizon, 0, H);
  g.addColorStop(0, '#8fe3dd'); g.addColorStop(0.35, '#3ec6c0');
  g.addColorStop(0.75, '#1597b8'); g.addColorStop(1, '#0b6e96');
  ctx.fillStyle = g; ctx.fillRect(0, cam.horizon, W, H - cam.horizon);
  // Sun glitter path and moving wave flecks (deterministic from time).
  ctx.save();
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff2b0';
  for (let i = 0; i < 46; i++) {
    const yy = cam.horizon + ((i * 37 + (t * 26) % 37) / 46) * (H - cam.horizon);
    const spread = 30 + (yy - cam.horizon) * 0.55;
    const xx = W * 0.72 + Math.sin(i * 12.9898) * spread;
    ctx.fillRect(xx, yy, 14 + (yy - cam.horizon) * 0.12, 2.4);
  }
  ctx.globalAlpha = 0.35; ctx.strokeStyle = '#e8ffff'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const yy = cam.horizon + 12 + ((i * 53 + (t * 18) % 53) / 26) * (H - cam.horizon - 20);
    const xx = ((i * 271) % 100) / 100 * W;
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 26, yy); ctx.stroke();
  }
  ctx.restore();
}

export function drawClouds(ctx, W, H, cam, world, t) {
  const sorted = world.clouds
    .map((c) => ({ c, pr: project(cam, c.x + t * c.drift * 4, c.y, c.alt) }))
    .filter((o) => o.pr && o.pr.fwd < 9000)
    .sort((a, b) => b.pr.fwd - a.pr.fwd);
  for (const { c, pr } of sorted) {
    const w = c.size * pr.s;
    if (w < 8) continue;
    ctx.save(); ctx.globalAlpha = clamp(1.15 - pr.fwd / 7000, 0.25, 0.92);
    ctx.fillStyle = '#ffffff';
    for (const [ox, oy, r] of [[0, 0, 0.34], [-0.3, 0.1, 0.26], [0.3, 0.1, 0.27], [0.02, -0.16, 0.28], [-0.14, -0.08, 0.24], [0.16, -0.06, 0.22]]) {
      ctx.beginPath();
      ctx.ellipse(pr.x + ox * w, pr.y + oy * w * 0.42, r * w, r * w * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,214,150,0.5)';
    ctx.beginPath(); ctx.ellipse(pr.x, pr.y + w * 0.12, w * 0.34, w * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawIslands(ctx, W, H, cam, world, t) {
  const items = world.islands
    .map((isle) => ({ isle, pr: project(cam, isle.x, isle.y, 0) }))
    .filter((o) => o.pr && o.pr.fwd < 11000)
    .sort((a, b) => b.pr.fwd - a.pr.fwd);
  for (const { isle, pr } of items) {
    const rw = isle.r * pr.s, rh = rw * 0.34;
    if (rw < 3) continue;
    // Reef shallows, sand rim, green body, lit peak.
    ellipse(ctx, pr.x, pr.y, rw * 1.28, rh * 1.3, 'rgba(140,240,225,0.55)');
    ellipse(ctx, pr.x, pr.y, rw * 1.05, rh * 1.06, '#f7e3a1');
    ellipse(ctx, pr.x, pr.y - rh * 0.12, rw * 0.88, rh * 0.9, '#57b96a');
    const peakH = isle.peak * pr.s;
    ctx.fillStyle = '#3f9e57';
    ctx.beginPath();
    ctx.moveTo(pr.x - rw * 0.55, pr.y - rh * 0.1);
    ctx.quadraticCurveTo(pr.x - rw * 0.1, pr.y - peakH, pr.x + rw * 0.08, pr.y - peakH * 0.96);
    ctx.quadraticCurveTo(pr.x + rw * 0.4, pr.y - peakH * 0.45, pr.x + rw * 0.58, pr.y - rh * 0.08);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,190,0.5)';
    ctx.beginPath();
    ctx.moveTo(pr.x + rw * 0.08, pr.y - peakH * 0.96);
    ctx.quadraticCurveTo(pr.x + rw * 0.4, pr.y - peakH * 0.45, pr.x + rw * 0.58, pr.y - rh * 0.08);
    ctx.lineTo(pr.x + rw * 0.2, pr.y - rh * 0.08); ctx.closePath(); ctx.fill();
    if (rw > 46) drawPalmsAndJetty(ctx, isle, pr, rw, t);
    if (isle.name && rw > 90 && pr.fwd < 5200) {
      label(ctx, isle.name, pr.x, pr.y - peakH - 14, clamp(rw * 0.11, 13, 24), '#134e5e');
    }
  }
}

function drawPalmsAndJetty(ctx, isle, pr, rw, t) {
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(2, rw * 0.012);
  for (const palm of isle.palms) {
    const px = pr.x + palm.dx * pr.s, py = pr.y + palm.dy * pr.s * 0.34;
    const ph = palm.h * pr.s;
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + palm.lean * ph, py - ph * 0.6, px + palm.lean * ph * 1.6, py - ph);
    ctx.stroke();
    ctx.strokeStyle = '#2e8b47'; ctx.lineWidth = Math.max(2, rw * 0.014);
    for (let f = 0; f < 5; f++) {
      const a = -Math.PI * (0.12 + f * 0.19);
      ctx.beginPath();
      ctx.moveTo(px + palm.lean * ph * 1.6, py - ph);
      ctx.lineTo(px + palm.lean * ph * 1.6 + Math.cos(a) * ph * 0.55,
                 py - ph + Math.sin(a) * ph * 0.4 + ph * 0.16);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8a5a33';
  }
  if (!isle.deco) { // jetty + post hut with a red roof
    const jx = pr.x + Math.cos(isle.jettyAngle) * rw * 0.95;
    const jy = pr.y + Math.sin(isle.jettyAngle) * rw * 0.3;
    ctx.strokeStyle = '#a4713d'; ctx.lineWidth = Math.max(3, rw * 0.03);
    ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(jx, jy); ctx.stroke();
    const hw = rw * 0.16;
    ctx.fillStyle = '#fff7e0'; ctx.fillRect(pr.x - hw / 2, pr.y - hw * 0.75, hw, hw * 0.75);
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(pr.x - hw * 0.62, pr.y - hw * 0.75);
    ctx.lineTo(pr.x, pr.y - hw * 1.25); ctx.lineTo(pr.x + hw * 0.62, pr.y - hw * 0.75);
    ctx.closePath(); ctx.fill();
  }
}

export function drawThermals(ctx, cam, world, t, activeId) {
  for (const th of world.thermals) {
    const base = project(cam, th.x, th.y, 0);
    if (!base || base.fwd > 6500) continue;
    const active = th.id === activeId;
    ctx.save();
    ctx.strokeStyle = active ? 'rgba(255,170,40,0.95)' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = active ? 4 : 2.5;
    for (let i = 0; i < 5; i++) {
      const alt = 40 + i * 110 + ((t * 55 + th.phase * 40) % 110);
      const pr = project(cam, th.x + Math.sin(t * 0.7 + i) * 18, th.y, alt);
      if (!pr) continue;
      const r = th.r * pr.s * (0.45 + i * 0.1);
      ctx.globalAlpha = clamp(0.85 - i * 0.14, 0.15, 0.9);
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // Birds circling the lift tell the pilot where to climb, engine off.
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#22577a'; ctx.lineWidth = 2.4;
    for (let b = 0; b < 3; b++) {
      const a = t * 0.9 + th.phase + b * 2.1;
      const pr = project(cam, th.x + Math.cos(a) * th.r * 0.55,
                         th.y + Math.sin(a) * th.r * 0.55, 300 + b * 45);
      if (!pr) continue;
      const w = clamp(16 * pr.s * 10, 5, 18);
      ctx.beginPath();
      ctx.moveTo(pr.x - w, pr.y); ctx.quadraticCurveTo(pr.x - w * 0.4, pr.y - w * 0.5, pr.x, pr.y);
      ctx.quadraticCurveTo(pr.x + w * 0.4, pr.y - w * 0.5, pr.x + w, pr.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawTargetRing(ctx, cam, stop, t, threaded) {
  const pr = project(cam, stop.x, stop.y, stop.ringAlt);
  if (!pr) return null;
  const r = Math.max(16, stop.ringR * pr.s);
  const pulse = 1 + Math.sin(t * 3.2) * 0.045;
  ctx.save();
  ctx.lineWidth = clamp(r * 0.14, 4, 16);
  ctx.strokeStyle = threaded ? '#39d98a' : '#ff8c1a';
  ctx.shadowColor = threaded ? '#39d98a' : '#ffb703'; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.arc(pr.x, pr.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = clamp(r * 0.05, 2, 6);
  ctx.beginPath(); ctx.arc(pr.x, pr.y, r * pulse * 0.86, 0, Math.PI * 2); ctx.stroke();
  // Pennant flags around the ring, fluttering.
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + t * 0.15;
    const fx = pr.x + Math.cos(a) * r * pulse, fy = pr.y + Math.sin(a) * r * pulse;
    ctx.fillStyle = i % 2 ? '#e4572e' : '#ffd23f';
    ctx.beginPath(); ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 16, fy + 5 + Math.sin(t * 6 + i) * 3); ctx.lineTo(fx, fy + 11);
    ctx.closePath(); ctx.fill();
  }
  // Light beam down to the jetty so the goal reads from anywhere.
  const foot = project(cam, stop.x, stop.y, 0);
  if (foot) {
    const grad = ctx.createLinearGradient(0, pr.y, 0, foot.y);
    grad.addColorStop(0, 'rgba(255,183,3,0.4)'); grad.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(pr.x - r * 0.16, pr.y, r * 0.32, foot.y - pr.y);
  }
  label(ctx, stop.island.name.toUpperCase(), pr.x, pr.y - r - 16,
        clamp(r * 0.34, 15, 30), '#7a3b00');
  ctx.restore();
  return pr;
}

export function drawBuoyCircle(ctx, cam, buoy, t) {
  const pr = project(cam, buoy.x, buoy.y, 0);
  if (!pr) return;
  const r = buoy.r * pr.s;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 26;
  ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const bx = pr.x + Math.cos(a) * r, by = pr.y + Math.sin(a) * r * 0.34;
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(bx, by - 4 + Math.sin(t * 2.4 + i) * 2, clamp(r * 0.07, 3, 9), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// The seaplane, drawn big and built: hull, cabin glass, wing, tail, pontoons,
// spinning prop disc, mail sack. Banks and pitches with the flight model.
export function drawSeaplane(ctx, x, y, scale, def, bank, pitch, throttle, t, spray) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * Math.PI / 180 * 0.72);
  ctx.scale(scale, scale * (1 - Math.abs(pitch) * 0.004));
  ctx.translate(0, -pitch * 0.55);
  // Shadow-soft wing first (far wing), then tail, hull, near wing.
  wing(ctx, def, -1, 0.82);
  ctx.fillStyle = def.trim; // tail fin + rudder
  ctx.beginPath();
  ctx.moveTo(-6, -34); ctx.lineTo(-34, -78); ctx.lineTo(-58, -74); ctx.lineTo(-44, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = def.paint;
  ctx.beginPath(); ctx.ellipse(-38, -26, 34, 9, -0.12, 0, Math.PI * 2); ctx.fill();
  // Hull with a boat step, bright paint, trim stripe.
  const hull = ctx.createLinearGradient(0, -46, 0, 26);
  hull.addColorStop(0, '#ffffff'); hull.addColorStop(0.35, def.paint); hull.addColorStop(1, def.trim);
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-72, -18);
  ctx.quadraticCurveTo(-30, -44, 34, -42);
  ctx.quadraticCurveTo(84, -38, 92, -12);
  ctx.quadraticCurveTo(86, 14, 40, 20);
  ctx.lineTo(-6, 20); ctx.lineTo(-16, 6); ctx.lineTo(-58, 4);
  ctx.quadraticCurveTo(-78, -4, -72, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,10,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = def.trim; ctx.fillRect(-64, -8, 148, 7);
  // Cabin glass with sunrise reflection + pilot silhouette.
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(-2, -42); ctx.quadraticCurveTo(26, -66, 52, -58);
  ctx.quadraticCurveTo(66, -48, 60, -38); ctx.lineTo(4, -38);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = def.trim; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#22577a';
  ctx.beginPath(); ctx.arc(30, -50, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(20, -44, 20, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.moveTo(8, -40); ctx.lineTo(30, -62); ctx.lineTo(40, -62); ctx.lineTo(20, -40);
  ctx.closePath(); ctx.fill();
  // Round windows + mail sack on the rear deck.
  ctx.fillStyle = '#22577a';
  for (const wx of [-44, -26, -8]) { ctx.beginPath(); ctx.arc(wx, -24, 6, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#f4e1b6';
  ctx.beginPath(); ctx.ellipse(-52, -34, 15, 11, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b08945'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, 'POST', -52, -31, 9, '#8a5a33');
  wing(ctx, def, 1, 1);
  // Cabin glass again over the near wing root, pilot visible at the controls.
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(6, -40); ctx.quadraticCurveTo(30, -64, 54, -56);
  ctx.quadraticCurveTo(66, -48, 60, -38); ctx.lineTo(10, -38);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = def.trim; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#22577a';
  ctx.beginPath(); ctx.arc(34, -50, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(24, -44, 20, 8);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(25, -59, 18, 5); // pilot's dawn cap
  // Pontoons on struts.
  for (const side of [-1, 1]) {
    const py = 44 + side * 5, px = side * 8;
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(28 + px, 16); ctx.lineTo(34 + px, py - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34 + px, 8); ctx.lineTo(-28 + px, py - 6); ctx.stroke();
    const pont = ctx.createLinearGradient(0, py - 10, 0, py + 10);
    pont.addColorStop(0, '#ffffff'); pont.addColorStop(1, def.trim);
    ctx.fillStyle = pont;
    ctx.beginPath();
    ctx.moveTo(-62 + px, py);
    ctx.quadraticCurveTo(-20 + px, py - 12, 52 + px, py - 8);
    ctx.quadraticCurveTo(78 + px, py - 4, 66 + px, py + 5);
    ctx.quadraticCurveTo(20 + px, py + 12, -44 + px, py + 8);
    ctx.quadraticCurveTo(-66 + px, py + 6, -62 + px, py);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,10,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Propeller: blurred disc + blades, speed follows throttle.
  const propX = 96;
  ctx.save(); ctx.translate(propX, -22);
  ctx.fillStyle = `rgba(60,50,40,${0.1 + throttle * 0.16})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(t * (4 + throttle * 46));
  ctx.fillStyle = '#4a3520';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(0, s * 26, 5.5, 24, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.arc(propX, -22, 8, 0, Math.PI * 2); ctx.fill();
  if (spray > 0) drawSpray(ctx, t, spray);
  ctx.restore();
}

function wing(ctx, def, side, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, -70, 0, -30);
  grad.addColorStop(0, def.paint); grad.addColorStop(1, def.trim);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-18, -52);
  ctx.quadraticCurveTo(side * 88, -84, side * 168, -66);
  ctx.quadraticCurveTo(side * 176, -56, side * 160, -50);
  ctx.quadraticCurveTo(side * 70, -38, -8, -36);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,10,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(side * 128, -60, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.arc(side * 128, -60, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSpray(ctx, t, amount) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 26; i++) {
    const ph = (t * 2.2 + i / 26) % 1;
    const x = -70 - ph * 130 + Math.sin(i * 7.3) * 16;
    const y = 52 - Math.sin(ph * Math.PI) * 34 * amount;
    ctx.globalAlpha = (1 - ph) * 0.85;
    ctx.beginPath(); ctx.arc(x, y, 3 + ph * 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2); ctx.fill();
}

export function label(ctx, text, x, y, size, color, align = 'center', weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 7);
  ctx.strokeStyle = /^#f{2,}/i.test(color) ? 'rgba(90,50,0,0.45)' : 'rgba(255,251,235,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

export function panel(ctx, x, y, w, h, r = 16) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,251,235,0.94)';
  ctx.strokeStyle = 'rgba(180,120,40,0.55)'; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(60,40,0,0.3)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
  ctx.restore();
}
