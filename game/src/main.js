// Sunspill Skipper — First Light Thermal Post.
// A bright lagoon mail run: thread the sunrise ring, ride thermals with the
// engine off to save fuel, splash down by the jetty, deliver every leg.
import { TITLE, DEPTH_LINE, ROUTES, WINDS, PLANES, MISSIONS, REFITS, FEATS, baseStats } from './data.js';
import { buildWorld, seedFor } from './world.js';
import { newPlaneState, stepFlight, clamp, bearingTo } from './flight.js';
import { makeCamera, drawSky, drawSea, drawClouds, drawIslands, drawThermals,
         drawTargetRing, drawBuoyCircle, drawSeaplane, label, panel } from './render.js';
import { drawHud, banner, fmtTime } from './hud.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sound = new SoundBank();
let W = 1280, H = 800;
function resize() {
  W = canvas.width = Math.min(1600, window.innerWidth);
  H = canvas.height = Math.min(1000, window.innerHeight);
}
window.addEventListener('resize', resize); resize();

const sel = { route: 11, wind: 5, plane: 0, mission: 0, refits: ['wing', 'tank'], row: 0 };
let state = 'menu'; // menu | play | pause | debrief
let game = null;
let menuT = 0;
const keys = new Set();
let mouseSteer = null;

function startSortie() {
  const route = ROUTES[sel.route], wind = WINDS[sel.wind];
  const planeDef = PLANES[sel.plane], mission = MISSIONS[sel.mission];
  const stats = baseStats(planeDef, sel.refits);
  const world = buildWorld(route, wind, seedFor(sel.route, sel.wind, sel.plane));
  game = {
    route, wind, planeDef, mission, stats, world,
    plane: newPlaneState(stats), score: 0, time: 0, delivered: 0,
    feats: new Set(), message: '', messageT: 0, photoHold: 0,
    track: { silentGain: 0, lastAlt: 0, thermals: new Set(), bankTime: 0,
             wasStalledLow: false, splashdowns: 0, rings: 0 },
    finished: false, crashed: false,
  };
  game.plane.y = world.home.r + 340; // moored on open water south of Sunspill Port
  game.plane.heading = bearingTo(game.plane, world.stops[0].x, world.stops[0].y);
  state = 'play';
  say(`${route.name}. ${mission.verb}. Throttle up with R, pitch with W and S.`);
  sound.ensure();
}

function say(text) { if (status) status.textContent = text; }
function toast(text) { game.message = text; game.messageT = 3.2; say(text); }
function earn(id) {
  if (!game.feats.has(id)) {
    game.feats.add(id);
    const f = FEATS.find((x) => x.id === id);
    toast(`FEAT — ${f.name}!`);
    game.score += 250;
  }
}

function update(dt) {
  if (state !== 'play' || !game) return;
  const p = game.plane;
  game.time += dt;
  if (game.messageT > 0) game.messageT -= dt;
  const input = {
    pitch: (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0),
    roll: (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0),
    throttleDelta: (keys.has('r') || keys.has('shift') ? 1 : 0) - (keys.has('f') || keys.has('control') ? 1 : 0),
    toggleEngine: false,
  };
  if (mouseSteer) {
    input.roll = clamp((mouseSteer.x - W / 2) / (W * 0.28), -1, 1);
    input.pitch = clamp((H * 0.55 - mouseSteer.y) / (H * 0.3), -1, 1);
  }
  if (game.pendingEngineToggle) { input.toggleEngine = true; game.pendingEngineToggle = false; }
  const events = stepFlight(p, game.stats, game.wind, game.world, input, dt);
  for (const ev of events) onEvent(ev);
  trackFeats(dt);
  checkStop(dt);
  sound.update(p.throttle, p.speed, p.engineOn);
  if (p.crashed) finishSortie(true);
}

function onEvent(ev) {
  const p = game.plane;
  if (ev === 'engine-off') toast('Engine off — find a thermal and climb free');
  if (ev === 'engine-on') toast('Engine on');
  if (ev === 'fuel-empty') { toast('Tank empty — glide!'); sound.chime(false); }
  if (ev === 'takeoff') toast('Airborne over the lagoon');
  if (ev === 'feather-splash') { earn('feather'); sound.splash(); }
  if (ev === 'splashdown') sound.splash();
  if (ev === 'hard-splash' || ev === 'land-hit') { toast('Hard arrival — hull damaged'); sound.thud(); }
  if (ev === 'crashed') sound.thud();
  if (ev.endsWith('splash') || ev === 'splashdown') game.track.splashdowns++;
  void p;
}

function trackFeats(dt) {
  const p = game.plane, tr = game.track;
  if (!p.engineOn && p.thermalId >= 0 && p.vspeed > 0) {
    tr.silentGain += p.vspeed * dt;
    if (tr.silentGain > 120) earn('engine-off');
  }
  if (p.thermalId >= 0) {
    tr.thermals.add(p.thermalId);
    if (tr.thermals.size >= 3) earn('thermal3');
  }
  if (p.alt > 600) earn('high');
  if (p.agl < 30 && p.agl > 2 && p.speed > game.stats.cruise * 0.92) earn('lowpass');
  if (Math.abs(p.bank) > 55) { tr.bankTime += dt; if (tr.bankTime > 2) earn('bank'); }
  else tr.bankTime = 0;
  if (p.stalled && p.alt < 60) tr.wasStalledLow = true;
  if (tr.wasStalledLow && !p.stalled && p.vspeed > 1) { earn('comeback'); tr.wasStalledLow = false; }
}

function checkStop(dt) {
  const p = game.plane;
  const stop = game.world.stops.find((s) => !s.done);
  if (!stop) return;
  const dx = p.x - stop.x, dy = p.y - stop.y, dz = p.alt - stop.ringAlt;
  const ringDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const kind = game.mission.id;
  if (!stop.ringThreaded) {
    if (kind === 'photo') {
      if (ringDist < stop.ringR * 1.7) {
        game.photoHold += dt;
        if (game.photoHold > 3) threadRing(stop, ringDist);
      } else game.photoHold = 0;
    } else if (kind === 'survey') {
      if (Math.hypot(dx, dy) < stop.ringR && p.alt < stop.ringAlt - 12 && p.alt > 25) threadRing(stop, ringDist);
    } else if (ringDist < stop.ringR) {
      threadRing(stop, ringDist);
    }
  }
  if (!stop.ringThreaded) return;
  if (kind === 'race' || kind === 'photo' || kind === 'survey') { deliver(stop); return; }
  // Mail/cargo/rescue finish with a splashdown: rescue inside the buoy
  // circle, the rest anywhere calm beside the destination island.
  const buoy = game.world.buoys[game.world.stops.indexOf(stop)];
  const near = kind === 'rescue'
    ? Math.hypot(p.x - buoy.x, p.y - buoy.y) < buoy.r
    : Math.hypot(dx, dy) < stop.island.r + 260;
  if (near && p.onWater && p.speed < 9 && p.alt < 3) deliver(stop);
}

function threadRing(stop, ringDist) {
  stop.ringThreaded = true;
  game.track.rings++;
  game.score += Math.round(300 * game.stats.score);
  if (ringDist < 14) earn('bullseye');
  toast(`Ring threaded at ${stop.island.name}!`);
  sound.chime(true);
}

function deliver(stop) {
  stop.done = true;
  game.delivered++;
  const bonus = Math.round(game.mission.score * game.stats.score);
  game.score += bonus;
  if (game.plane.fuel <= 0) earn('deadstick');
  toast(`Delivered to ${stop.island.name}  +${bonus}`);
  sound.chime(true);
  if (game.delivered >= game.route.legs) finishSortie(false);
}

function finishSortie(crashed) {
  game.crashed = crashed;
  game.finished = true;
  if (!crashed) {
    if (game.plane.hull >= game.stats.hull - 0.01) earn('no-scratch');
    if (game.time < game.route.par) earn('gold');
    if (game.route.legs >= 6 && game.delivered >= game.route.legs) earn('full-house');
    const timeBonus = Math.max(0, Math.round((game.route.par * 1.6 - game.time) * 4));
    game.score += timeBonus + Math.round(game.plane.fuel * 3) + Math.round(game.plane.hull * 2);
  }
  state = 'debrief';
  say(crashed ? 'Sortie ended in a crash.' : `Route complete. Score ${game.score}.`);
}

// ---- drawing -------------------------------------------------------------
function draw(t) {
  ctx.clearRect(0, 0, W, H);
  if (state === 'menu') return drawMenu(t);
  const g = game, p = g.plane;
  const cam = makeCamera(p, W, H);
  drawSky(ctx, W, H, cam, t);
  drawSea(ctx, W, H, cam, t);
  drawClouds(ctx, W, H, cam, g.world, t);
  drawIslands(ctx, W, H, cam, g.world, t);
  drawThermals(ctx, cam, g.world, t, p.thermalId);
  const stop = g.world.stops.find((s) => !s.done);
  if (stop) {
    drawBuoyCircle(ctx, cam, g.world.buoys[g.world.stops.indexOf(stop)], t);
    drawTargetRing(ctx, cam, stop, t, stop.ringThreaded);
  }
  // Aircraft shadow on the water sells altitude.
  const shY = H * 0.86 - clamp(p.agl, 0, 400) * 0.12;
  ctx.fillStyle = `rgba(10,60,80,${clamp(0.34 - p.agl / 1400, 0.05, 0.34)})`;
  ctx.beginPath();
  ctx.ellipse(W / 2 + p.bank * 1.4, shY, 150 - clamp(p.agl, 0, 300) * 0.22, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  const spray = p.onWater && p.speed > 14 ? clamp(p.speed / 55, 0.3, 1) : (p.splashTimer > 0 ? 0.8 : 0);
  if (p.splashTimer > 0) p.splashTimer -= 1 / 60;
  drawSeaplane(ctx, W / 2, H * 0.7, clamp(H / 760, 0.72, 1.12), g.planeDef,
               p.bank, p.pitch, p.engineOn ? p.throttle : 0, t, spray);
  if (state !== 'debrief') drawHud(ctx, W, H, g);
  if (state === 'pause') drawPause();
  if (state === 'debrief') drawDebrief(t);
}

function menuWorld() {
  // A live lagoon behind the menu: same renderer, a parked demo sortie.
  if (!game) {
    const route = ROUTES[sel.route], wind = WINDS[sel.wind];
    const stats = baseStats(PLANES[sel.plane], sel.refits);
    const world = buildWorld(route, wind, seedFor(sel.route, sel.wind, sel.plane));
    game = { route, wind, planeDef: PLANES[sel.plane], mission: MISSIONS[sel.mission],
             stats, world, plane: newPlaneState(stats), score: 0, time: 0,
             delivered: 0, feats: new Set(), message: '', messageT: 0 };
    const stop = world.stops[0];
    game.plane.x = stop.x - Math.cos(0) * 0; // repositioned below
    placeForCover(game, 1500, stop.ringAlt + 26);
  }
  return game;
}

function placeForCover(g, dist, alt) {
  const stop = g.world.stops.find((s) => !s.done) || g.world.stops[0];
  const back = Math.atan2(stop.y, stop.x) + Math.PI;
  g.plane.x = stop.x + Math.cos(back) * dist;
  g.plane.y = stop.y + Math.sin(back) * dist;
  g.plane.alt = alt;
  g.plane.heading = bearingTo(g.plane, stop.x, stop.y);
  g.plane.speed = 54; g.plane.throttle = 0.72; g.plane.engineOn = true;
  g.plane.onWater = false; g.plane.bank = -14; g.plane.pitch = 3;
  g.plane.fuel = g.stats.tank * 0.78; g.plane.hull = g.stats.hull;
  g.plane.vspeed = 2.4; g.plane.agl = alt; g.plane.thermalId = -1;
}

function drawMenu(t) {
  const g = menuWorld();
  const cam = makeCamera(g.plane, W, H);
  drawSky(ctx, W, H, cam, t);
  drawSea(ctx, W, H, cam, t);
  drawClouds(ctx, W, H, cam, g.world, t);
  drawIslands(ctx, W, H, cam, g.world, t);
  drawThermals(ctx, cam, g.world, t, -1);
  const stop = g.world.stops[0];
  drawTargetRing(ctx, cam, stop, t, false);
  drawSeaplane(ctx, W * 0.76, H * 0.72, clamp(H / 820, 0.66, 1), PLANES[sel.plane],
               -14, 3, 0.72, t, 0);
  // Title block, top-left, readable at a glance.
  label(ctx, 'SUNSPILL SKIPPER', W * 0.035, 64, clamp(W * 0.045, 34, 58), '#8a3b00', 'left', 900);
  label(ctx, 'First Light Thermal Post', W * 0.037, 112, clamp(W * 0.024, 20, 32), '#14532d', 'left');
  label(ctx, DEPTH_LINE, W * 0.037, 146, 19, '#173f4d', 'left');
  label(ctx, 'Cut the engine in a thermal. Climb free. Deliver the dawn post.',
        W * 0.037, 174, 18, '#7a5a30', 'left');
  const rows = [
    ['ROUTE', `${ROUTES[sel.route].name} · ${ROUTES[sel.route].legs} legs · par ${fmtTime(ROUTES[sel.route].par)}`],
    ['WIND', `${WINDS[sel.wind].name} · ${WINDS[sel.wind].speed} m/s`],
    ['SEAPLANE', `${PLANES[sel.plane].name} · ${Math.round(PLANES[sel.plane].cruise * 3.6)} km/h · glide ${PLANES[sel.plane].glide}:1`],
    ['MISSION', `${MISSIONS[sel.mission].name} — ${MISSIONS[sel.mission].verb}`],
    ['REFITS (keys 1–8, pick 2)', sel.refits.map((id) => REFITS.find((r) => r.id === id).name).join(' + ')],
  ];
  const px = W * 0.035, py = 206, pw = Math.min(680, W * 0.58);
  panel(ctx, px, py, pw, rows.length * 52 + 86, 20);
  rows.forEach(([k, v], i) => {
    const y = py + 38 + i * 52;
    if (i === sel.row) {
      ctx.fillStyle = '#ffe3a3';
      ctx.beginPath(); ctx.roundRect(px + 10, y - 22, pw - 20, 44, 12); ctx.fill();
      label(ctx, '▶', px + 30, y, 22, '#c2571b');
    }
    label(ctx, k, px + 56, y - 9, 15, '#9a6a2f', 'left');
    label(ctx, v, px + 56, y + 13, 21, '#173f4d', 'left');
  });
  const ly = py + rows.length * 52 + 48;
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.roundRect(px + 16, ly - 24, pw - 32, 48, 24); ctx.fill();
  label(ctx, '▶  LAUNCH AT FIRST LIGHT  (Enter)', px + pw / 2, ly, 24, '#ffffff');
  label(ctx, '↑↓ choose · ←→ change · W/S pitch · A/D bank · R/F throttle · E engine off/on · drag mouse to steer · P pause · M mute',
        W / 2, H - 26, 17, '#ffffff');
}

function drawPause() {
  ctx.fillStyle = 'rgba(255,248,225,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 270, H / 2 - 150, 540, 300, 24);
  label(ctx, 'PAUSED — TEA ON THE JETTY', W / 2, H / 2 - 92, 34, '#8a3b00');
  const lines = ['W/S or ↑/↓ — pitch', 'A/D or ←/→ — bank & turn', 'R/F — throttle up/down',
                 'E — engine off/on (thermal climb!)', 'P — resume · M — mute · Esc — menu'];
  lines.forEach((s, i) => label(ctx, s, W / 2, H / 2 - 38 + i * 36, 22, '#173f4d'));
}

function drawDebrief(t) {
  const g = game;
  ctx.fillStyle = 'rgba(255,248,225,0.45)'; ctx.fillRect(0, 0, W, H);
  const pw = Math.min(860, W * 0.86), px = W / 2 - pw / 2, py = H * 0.09;
  panel(ctx, px, py, pw, H * 0.82, 26);
  label(ctx, g.crashed ? 'SORTIE LOST — THE LAGOON KEEPS THE POST' : 'DAWN POST DELIVERED ✉',
        W / 2, py + 52, clamp(W * 0.03, 26, 40), g.crashed ? '#c1121f' : '#14532d', 'center', 900);
  label(ctx, `${g.route.name} · ${g.mission.name} · ${g.wind.name} · ${g.planeDef.name}`,
        W / 2, py + 94, 21, '#7a5a30');
  const grade = g.crashed ? '—' : g.score > 9000 ? 'S' : g.score > 6500 ? 'A' : g.score > 4200 ? 'B' : 'C';
  label(ctx, `SCORE ${g.score}`, W / 2 - 130, py + 150, 44, '#173f4d');
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(W / 2 + 190, py + 148, 42, 0, Math.PI * 2); ctx.fill();
  label(ctx, grade, W / 2 + 190, py + 150, 48, '#ffffff', 'center', 900);
  const stats = [
    ['Legs delivered', `${g.delivered}/${g.route.legs}`],
    ['Rings threaded', `${g.track ? g.track.rings : g.route.legs}`],
    ['Time / par', `${fmtTime(g.time)} / ${fmtTime(g.route.par)}`],
    ['Fuel left', `${Math.round(g.plane.fuel)} L`],
    ['Hull', `${Math.round(g.plane.hull)}/${g.stats.hull}`],
    ['Feats earned', `${g.feats.size}/12`],
  ];
  stats.forEach(([k, v], i) => {
    const x = px + 70 + (i % 3) * (pw / 3 - 30), y = py + 216 + Math.floor(i / 3) * 62;
    label(ctx, k.toUpperCase(), x, y, 15, '#9a6a2f', 'left');
    label(ctx, v, x, y + 28, 28, '#173f4d', 'left');
  });
  label(ctx, 'FEATS', px + 70, py + 356, 18, '#c2571b', 'left');
  FEATS.forEach((f, i) => {
    const x = px + 70 + (i % 3) * (pw / 3 - 30), y = py + 390 + Math.floor(i / 3) * 40;
    const got = g.feats.has(f.id);
    label(ctx, `${got ? '★' : '☆'} ${f.name}`, x, y, 19, got ? '#b35c00' : '#9db3ba', 'left');
  });
  label(ctx, 'Enter — fly again · Esc — back to the post office', W / 2, py + H * 0.82 - 36, 21, '#173f4d');
  void t;
}

// ---- input ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  sound.ensure();
  if (k === 'm') sound.muted = !sound.muted;
  if (state === 'menu') return menuKey(k);
  if (state === 'play') {
    if (k === 'p' || k === 'escape') state = 'pause';
    if (k === 'e' && game) game.pendingEngineToggle = true;
  } else if (state === 'pause') {
    if (k === 'p' || k === 'enter') state = 'play';
    if (k === 'escape') { state = 'menu'; game = null; }
  } else if (state === 'debrief') {
    if (k === 'enter') startSortie();
    if (k === 'escape') { state = 'menu'; game = null; }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => { mouseSteer = { x: e.clientX, y: e.clientY }; sound.ensure(); });
canvas.addEventListener('pointermove', (e) => { if (mouseSteer) mouseSteer = { x: e.clientX, y: e.clientY }; });
window.addEventListener('pointerup', () => { mouseSteer = null; });

function menuKey(k) {
  const counts = [ROUTES.length, WINDS.length, PLANES.length, MISSIONS.length, 1];
  const fields = ['route', 'wind', 'plane', 'mission', null];
  if (k === 'arrowdown' || k === 's') sel.row = (sel.row + 1) % 5;
  if (k === 'arrowup' || k === 'w') sel.row = (sel.row + 4) % 5;
  if ((k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') && fields[sel.row]) {
    const d = (k === 'arrowright' || k === 'd') ? 1 : -1;
    const f = fields[sel.row];
    sel[f] = (sel[f] + d + counts[sel.row]) % counts[sel.row];
    game = null; // rebuild menu lagoon for the new combination
  }
  const digit = parseInt(k, 10);
  if (digit >= 1 && digit <= 8) {
    const id = REFITS[digit - 1].id;
    if (sel.refits.includes(id)) sel.refits = sel.refits.filter((x) => x !== id);
    else { sel.refits.push(id); if (sel.refits.length > 2) sel.refits.shift(); }
    game = null;
  }
  if (k === 'enter' || k === ' ') startSortie();
}

// ---- screenshot poses (deterministic; ?shot=cover|menu|play|debrief) -----
function applyShot(shot) {
  if (shot === 'cover' || shot === 'play') sel.route = 3; // Pearl Line: ring in frame
  startSortie();
  const g = game;
  if (shot === 'menu') { state = 'menu'; game = null; menuWorld(); return; }
  if (shot === 'cover') {
    placeForCover(g, 640, g.world.stops[0].ringAlt + 14);
    g.score = 2450; g.time = 74; g.delivered = 2;
    g.world.stops[0].done = false;
    g.message = 'THERMAL AHEAD — ENGINE OFF, CLIMB FREE'; g.messageT = 9;
    state = 'play';
  } else if (shot === 'play') {
    // Low over the water on final approach to the splashdown lane.
    const stop = g.world.stops[0];
    placeForCover(g, 1180, 112);
    g.plane.throttle = 0.34; g.plane.speed = 41; g.plane.bank = 9; g.plane.pitch = -4;
    g.plane.vspeed = -2.1; g.plane.fuel = g.stats.tank * 0.46;
    stop.ringThreaded = true;
    g.score = 3900; g.time = 121; g.delivered = 3;
    g.message = 'RING THREADED — SPLASH DOWN BY THE JETTY'; g.messageT = 9;
    state = 'play';
  } else if (shot === 'debrief') {
    placeForCover(g, 1500, 240);
    g.delivered = g.route.legs; g.score = 9840; g.time = 262;
    g.track.rings = g.route.legs;
    g.plane.fuel = 38; g.plane.hull = g.stats.hull;
    for (const id of ['engine-off', 'feather', 'bullseye', 'thermal3', 'gold', 'no-scratch', 'full-house', 'high']) g.feats.add(id);
    state = 'debrief';
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(shot);
  const frozen = () => { draw(4.2); requestAnimationFrame(frozen); };
  requestAnimationFrame(frozen); // frozen deterministic pose for the camera
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; menuT += dt;
    update(dt);
    draw(menuT);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
document.title = TITLE;
