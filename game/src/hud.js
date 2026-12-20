// Instruments that look flown: altitude/speed/heading tapes, compass strip,
// artificial horizon, throttle + fuel + hull gauges, mission card, minimap.
import { clamp, headingLabel, normDeg } from './flight.js';
import { label, panel } from './render.js';

export function drawHud(ctx, W, H, g) {
  const p = g.plane;
  drawTopStrip(ctx, W, g);
  drawCompass(ctx, W, p);
  drawHorizonBall(ctx, 92, H - 104, 62, p);
  drawGauges(ctx, W - 196, H - 178, g);
  drawMissionCard(ctx, W, g);
  drawMinimap(ctx, W - 176, 96, 152, g);
  if (p.stalled) banner(ctx, W, H * 0.37, 'STALL — NOSE DOWN, ADD POWER', '#c1121f');
  else if (p.thermalId >= 0 && !p.engineOn) banner(ctx, W, H * 0.37, 'THERMAL LIFT — ENGINE OFF, CLIMBING FREE', '#b35c00');
  else if (p.fuel <= 0) banner(ctx, W, H * 0.37, 'TANK EMPTY — GLIDE TO THE RING', '#c1121f');
  if (g.message && g.messageT > 0) banner(ctx, W, H * 0.3, g.message, '#14532d');
}

function drawTopStrip(ctx, W, g) {
  const p = g.plane;
  panel(ctx, W / 2 - 330, 14, 660, 64, 18);
  const cells = [
    ['ALT', `${Math.round(p.alt)} m`],
    ['SPD', `${Math.round(p.speed * 3.6)} km/h`],
    ['HDG', `${String(Math.round(normDeg(p.heading + 90)) % 360).padStart(3, '0')}° ${headingLabel(p.heading)}`],
    ['VSI', `${p.vspeed >= 0 ? '+' : ''}${p.vspeed.toFixed(1)} m/s`],
    ['SCORE', `${g.score}`],
  ];
  cells.forEach(([k, v], i) => {
    const x = W / 2 - 264 + i * 132;
    label(ctx, k, x, 32, 15, '#9a6a2f');
    label(ctx, v, x, 58, 27, '#173f4d');
  });
}

function drawCompass(ctx, W, p) {
  const w = 420, x = W / 2 - w / 2, y = 88;
  panel(ctx, x, y, w, 34, 12);
  const hdg = normDeg(p.heading + 90);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 3, w - 8, 28, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const deg = normDeg(Math.round((hdg + d) / 15) * 15);
    const xx = W / 2 + (degDelta(deg, hdg)) * 3.4;
    const name = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
    label(ctx, name || `${deg}`, xx, y + 17, name ? 19 : 14, name ? '#c2571b' : '#5b7a86');
  }
  ctx.restore();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + 34); ctx.lineTo(W / 2 + 8, y + 34); ctx.lineTo(W / 2, y + 46);
  ctx.closePath(); ctx.fill();
}

function degDelta(a, b) { let d = normDeg(a - b); return d > 180 ? d - 360 : d; }

function drawHorizonBall(ctx, cx, cy, r, p) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-p.bank * Math.PI / 180);
  const off = clamp(p.pitch * 2.2, -r, r);
  ctx.fillStyle = '#8fd0f7'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#2a9d8f'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(-r * 1.6, off - 3, r * 3.2, 6);
  ctx.restore();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#173f4d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 34, cy); ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 16, 14, '#ffffff');
}

function drawGauges(ctx, x, y, g) {
  const p = g.plane;
  panel(ctx, x, y, 176, 162, 16);
  gauge(ctx, x + 16, y + 22, 144, 'THROTTLE', p.engineOn ? p.throttle : 0, '#f59e0b',
        p.engineOn ? `${Math.round(p.throttle * 100)}%` : 'OFF');
  gauge(ctx, x + 16, y + 66, 144, 'FUEL', p.fuel / g.stats.tank, '#2a9d8f',
        `${Math.round(p.fuel)} L`);
  gauge(ctx, x + 16, y + 110, 144, 'HULL', p.hull / g.stats.hull, p.hull < 30 ? '#c1121f' : '#57b96a',
        `${Math.round(p.hull)}`);
}

function gauge(ctx, x, y, w, name, frac, color, value) {
  label(ctx, name, x, y, 14, '#9a6a2f', 'left');
  label(ctx, value, x + w, y, 16, '#173f4d', 'right');
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.roundRect(x, y + 10, w, 14, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y + 10, Math.max(10, w * clamp(frac, 0, 1)), 14, 7); ctx.fill();
}

function drawMissionCard(ctx, W, g) {
  const stop = g.world.stops.find((s) => !s.done);
  panel(ctx, 18, 96, 300, 132, 16);
  label(ctx, `${g.mission.name.toUpperCase()} · LEG ${Math.min(g.delivered + 1, g.route.legs)}/${g.route.legs}`, 34, 120, 17, '#c2571b', 'left');
  if (stop) {
    const dist = Math.round(Math.hypot(stop.x - g.plane.x, stop.y - g.plane.y));
    label(ctx, stop.island.name, 34, 150, 26, '#173f4d', 'left');
    label(ctx, `Ring ${Math.round(stop.ringAlt)} m · ${dist} m away`, 34, 178, 17, '#3d6472', 'left');
    label(ctx, stop.ringThreaded ? 'Ring threaded — splash down by the jetty' : g.mission.verb,
          34, 200, 14, '#7a5a30', 'left');
  } else {
    label(ctx, 'Route complete!', 34, 152, 26, '#14532d', 'left');
  }
  label(ctx, `⏱ ${fmtTime(g.time)} / par ${fmtTime(g.route.par)}`, 34, 216, 15, '#9a6a2f', 'left');
}

function drawMinimap(ctx, x, y, size, g) {
  panel(ctx, x, y, size, size, 16);
  const span = g.route.spread * 2.6;
  const toMap = (wx, wy) => [x + size / 2 + (wx - g.plane.x) / span * size,
                             y + size / 2 + (wy - g.plane.y) / span * size];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, size - 8, size - 8, 13); ctx.clip();
  ctx.fillStyle = '#bfeef2'; ctx.fillRect(x, y, size, size);
  for (const isle of g.world.islands) {
    const [mx, my] = toMap(isle.x, isle.y);
    ctx.fillStyle = '#57b96a';
    ctx.beginPath(); ctx.arc(mx, my, clamp(isle.r / span * size, 2, 15), 0, Math.PI * 2); ctx.fill();
  }
  for (const th of g.world.thermals) {
    const [mx, my] = toMap(th.x, th.y);
    ctx.strokeStyle = 'rgba(245,158,11,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.stroke();
  }
  const stop = g.world.stops.find((s) => !s.done);
  if (stop) {
    const [mx, my] = toMap(stop.x, stop.y);
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate((g.plane.heading + 90) * Math.PI / 180);
  ctx.fillStyle = '#173f4d';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, 'LAGOON', x + size / 2, y + size + 15, 14, '#ffffff');
}

export function banner(ctx, W, y, text, color) {
  ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(text).width + 56;
  panel(ctx, W / 2 - w / 2, y - 28, w, 56, 28);
  label(ctx, text, W / 2, y, 30, color);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
