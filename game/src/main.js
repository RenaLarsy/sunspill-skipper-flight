// main.js — Sunspill Skipper: Dawn Ring Post. Boots the canvas, wires
// keyboard + mouse, runs the menu / flying / debrief state machine and the
// deterministic ?shot= poses used for the entry screenshots.
"use strict";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;

const game = {
  screen: "menu", // menu | flying | debrief
  paused: false,
  sel: { route: 0, wind: 1, plane: 0, refits: [2, 5] },
  sortie: null,
  keys: {},
  mouse: { down: false, x: 0, y: 0, steerX: 0, steerY: 0 },
  hover: null,
  shot: new URLSearchParams(location.search).get("shot"),
  time: 0,
};

function startSortie() {
  SS.Audio.ensure();
  game.sortie = SS.newSortie(game.sel);
  game.screen = "flying";
  game.paused = false;
  SS.say(game.sortie, game.sortie.mission.kind + ": " + game.sortie.mission.goal);
}

function toMenu() {
  game.screen = "menu";
  game.paused = false;
  SS._demo = null; // rebuild backdrop for the current selection
}

// Screenshot poses: the game's own render, frozen at a composed moment.
function applyShotPose() {
  const sel = { route: 3, wind: 1, plane: 0, refits: [2, 5] };
  game.sel = sel;
  if (game.shot === "menu") { game.screen = "menu"; return; }
  const s = SS.newSortie(sel);
  game.sortie = s;
  if (game.shot === "cover") {
    // In flight, gold ring dead ahead with its beam, combo live, HUD lit.
    const ring = s.world.rings[2];
    s.world.rings[0].hit = true; s.world.rings[1].hit = true;
    s.nextRing = 2; s.ringsHit = 2; s.combo = 2; s.bestCombo = 2;
    s.score = 2450; s.seconds = 41;
    s.plane.x = ring.x - 14; s.plane.z = ring.z - 198; s.plane.y = ring.y + 2;
    s.plane.heading = Math.atan2(ring.x - s.plane.x, ring.z - s.plane.z);
    s.plane.speed = 46; s.plane.throttle = 0.74; s.plane.bank = 0.14; s.plane.pitch = 0.04;
    s.plane.fuel = 71; s.plane.vy = 1.7; s.message = "Ring 2/8  +640  combo x2"; s.messageT = 3;
    game.screen = "flying";
  } else if (game.shot === "approach") {
    // Low final approach over the jetty lane, floats kissing the glitter.
    s.world.rings.forEach(r => { r.hit = true; });
    s.nextRing = s.ringsTotal; s.ringsHit = s.ringsTotal;
    s.combo = 5; s.bestCombo = 6; s.score = 6120; s.seconds = 104;
    const L = s.world.landing;
    s.plane.x = L.x + 26; s.plane.z = L.z - 340; s.plane.y = 17;
    s.plane.heading = Math.atan2(L.x - s.plane.x, L.z - s.plane.z);
    s.plane.speed = 27; s.plane.throttle = 0.34; s.plane.pitch = -0.1; s.plane.bank = -0.07;
    s.plane.fuel = 44; s.plane.vy = -2.6; s.message = "Final approach — ease her onto the lane"; s.messageT = 3;
    SS.burst(s, s.plane.x, 2, s.plane.z - 30, "#ffffff", 18);
    game.screen = "flying";
  } else if (game.shot === "debrief") {
    s.world.rings.forEach((r, i) => { r.hit = i < 7; });
    s.nextRing = s.ringsTotal; s.ringsHit = 7; s.combo = 0; s.bestCombo = 6;
    s.score = 5480; s.seconds = 112; s.glideSeconds = 19; s.thermalSeconds = 14;
    s.parcelHit = true; s.splashRate = 2.4; s.plane.fuel = 52; s.plane.hull = 92;
    const L = s.world.landing;
    s.plane.x = L.x; s.plane.z = L.z - 60; s.plane.y = 4; s.plane.heading = 0.2;
    s.plane.speed = 12; s.plane.throttle = 0.12;
    SS.finishSortie(s, true);
    game.screen = "debrief";
  }
}

function readInput() {
  const k = game.keys;
  const input = { pitch: 0, bank: 0, throttleDelta: 0, engineToggle: false, drop: false };
  if (k["KeyW"] || k["ArrowUp"]) input.pitch += 1;
  if (k["KeyS"] || k["ArrowDown"]) input.pitch -= 1;
  if (k["KeyA"] || k["ArrowLeft"]) input.bank -= 1;
  if (k["KeyD"] || k["ArrowRight"]) input.bank += 1;
  if (k["KeyR"]) input.throttleDelta += 1;
  if (k["KeyF"]) input.throttleDelta -= 1;
  if (game.mouse.down) {
    input.bank += SS.clamp(game.mouse.steerX / 130, -1, 1);
    input.pitch += SS.clamp(-game.mouse.steerY / 130, -1, 1);
  }
  return input;
}

let pendingEngineToggle = false, pendingDrop = false;
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shot) game.time += dt;
  else game.time = 12.5; // frozen dawn for screenshot poses

  if (game.screen === "menu") {
    SS.drawMenu(ctx, game.sel, W, H, game.time, game.hover);
    return;
  }
  const s = game.sortie;
  if (game.screen === "flying" && !game.paused && !game.shot) {
    const input = readInput();
    input.engineToggle = pendingEngineToggle;
    input.drop = pendingDrop;
    pendingEngineToggle = false; pendingDrop = false;
    SS.stepFlight(s, input, dt);
    SS.Audio.setEngine(s.plane.throttle, s.plane.engineOn, s.plane.speed);
    if (s.phase !== "flying") {
      game.screen = "debrief";
      SS.Audio.setEngine(0, false, 0);
    }
  }
  SS.drawScene(ctx, s, W, H, game.time);
  if (game.screen === "flying") SS.drawHud(ctx, s, W, H, game.time);
  if (game.screen === "debrief") SS.drawDebrief(ctx, s, W, H, game.time);
  if (game.paused) SS.drawPaused(ctx, W, H);
}

function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) };
}

canvas.addEventListener("mousedown", ev => {
  SS.Audio.ensure();
  const pos = canvasPos(ev);
  if (game.screen === "menu") {
    for (const b of SS.menuLayout(W, H)) {
      if (pos.x < b.x || pos.x > b.x + b.w || pos.y < b.y || pos.y > b.y + b.h) continue;
      if (b.kind === "fly") startSortie();
      else if (b.kind === "refit") {
        const at = game.sel.refits.indexOf(b.i);
        if (at >= 0) game.sel.refits.splice(at, 1);
        else { game.sel.refits.push(b.i); if (game.sel.refits.length > 2) game.sel.refits.shift(); }
      } else { game.sel[b.kind] = b.i; SS._demo = null; }
      return;
    }
  } else if (game.screen === "debrief") {
    if (pos.y > 614 && pos.y < 668) {
      if (pos.x > W / 2 - 300 && pos.x < W / 2 - 16) startSortie();
      else if (pos.x > W / 2 + 16 && pos.x < W / 2 + 300) toMenu();
    }
  } else {
    game.mouse.down = true;
    game.mouse.x = pos.x; game.mouse.y = pos.y;
    game.mouse.steerX = 0; game.mouse.steerY = 0;
  }
});
canvas.addEventListener("mousemove", ev => {
  const pos = canvasPos(ev);
  if (game.mouse.down) {
    game.mouse.steerX = pos.x - game.mouse.x;
    game.mouse.steerY = pos.y - game.mouse.y;
  }
  if (game.screen === "menu") {
    const fly = SS.menuLayout(W, H).pop();
    game.hover = (pos.x >= fly.x && pos.x <= fly.x + fly.w &&
      pos.y >= fly.y && pos.y <= fly.y + fly.h) ? "fly" : null;
  }
});
window.addEventListener("mouseup", () => { game.mouse.down = false; });

window.addEventListener("keydown", ev => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(ev.code))
    ev.preventDefault();
  if (ev.repeat) { game.keys[ev.code] = true; return; }
  game.keys[ev.code] = true;
  SS.Audio.ensure();
  if (ev.code === "KeyM") SS.Audio.toggleMute();
  if (game.screen === "menu") {
    if (ev.code === "Enter" || ev.code === "Space") startSortie();
    if (/^Digit[1-8]$/.test(ev.code)) { game.sel.route = Number(ev.code.slice(5)) - 1; SS._demo = null; }
  } else if (game.screen === "flying") {
    if (ev.code === "KeyE") pendingEngineToggle = true;
    if (ev.code === "Space") pendingDrop = true;
    if (ev.code === "KeyP") game.paused = !game.paused;
    if (ev.code === "Escape") toMenu();
  } else if (game.screen === "debrief") {
    if (ev.code === "Enter") startSortie();
    if (ev.code === "Escape") toMenu();
  }
});
window.addEventListener("keyup", ev => { game.keys[ev.code] = false; });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.screen === "flying") game.paused = true;
});

if (game.shot) applyShotPose();
requestAnimationFrame(frame);
