// main.js — Sunspill Skipper: screens, input, game loop, shot staging.
// Ride sunbeam thermals with the engine cut; splash down gentle to finish.

import { FEATS, MISSION_KINDS, REFITS, ROUTES, SEAPLANES, SORTIE_TOTAL, WINDS } from "./data-tables.js";
import { ISLANDS, drawIslands, drawSkyAndSea, makeCamera, project, stripGeometry } from "./terrain-world.js";
import { buildThermals, drawThermals, nearestThermal, roundRect } from "./weather-thermals.js";
import { applyRefits, clamp, makePlaneState, stepFlight } from "./flight-model.js";
import { buildMission, currentObjective, drawMissionMarkers, goalMet, stepMission } from "./missions.js";
import { drawChaseSeaplane, drawPlaneShadow } from "./aircraft-art.js";
import { drawCockpit, drawHud, wrapText } from "./cockpit-hud.js";
import { SkipperAudio } from "./audio.js";
import { awardFeats, buyRefit, loadSave, newRecorder, recordFinish, storeSave } from "./save-feats.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const audio = new SkipperAudio();
const save = loadSave();

const game = {
  screen: "menu", // menu | flying | debrief
  routeIdx: 0, windIdx: 1, planeIdx: 0,
  plane: null, spec: null, mission: null, thermals: [], recorder: newRecorder(),
  view: "chase", paused: false, time: 0, elapsed: 0, frozen: false,
  keys: {}, actionQueued: false, cutQueued: false, debrief: null,
  clickRegions: [], message: "", messageUntil: 0, lastThermalChime: 0,
};

function currentRoute() { return ROUTES[game.routeIdx]; }
function currentWind() { return WINDS[game.windIdx]; }

function startSortie() {
  const route = currentRoute(), wind = currentWind();
  game.spec = applyRefits(SEAPLANES[game.planeIdx], save.refits, REFITS);
  game.plane = makePlaneState(route, game.spec);
  game.mission = buildMission(route);
  game.thermals = buildThermals(wind);
  game.recorder = newRecorder();
  game.elapsed = 0;
  game.view = "chase";
  game.paused = false;
  game.screen = "flying";
  audio.ensureStarted();
  say(route.name + " — " + MISSION_KINDS[route.kind].verb);
}

function say(text) {
  game.message = text;
  game.messageUntil = game.time + 4;
}

// ---------- input ----------
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (e.repeat) { game.keys[k] = true; return; }
  game.keys[k] = true;
  audio.ensureStarted();
  if (game.screen === "menu") menuKey(k);
  else if (game.screen === "flying") flightKey(k);
  else if (game.screen === "debrief") {
    if (k === "enter" || k === "escape") game.screen = "menu";
    if (k === "r") startSortie();
  }
});
window.addEventListener("keyup", (e) => { game.keys[e.key.toLowerCase()] = false; });

function menuKey(k) {
  if (k === "arrowdown" || k === "s") game.routeIdx = (game.routeIdx + 1) % ROUTES.length;
  else if (k === "arrowup" || k === "w") game.routeIdx = (game.routeIdx + ROUTES.length - 1) % ROUTES.length;
  else if (k === "arrowright") game.windIdx = (game.windIdx + 1) % WINDS.length;
  else if (k === "arrowleft") game.windIdx = (game.windIdx + WINDS.length - 1) % WINDS.length;
  else if (k === "d") game.planeIdx = (game.planeIdx + 1) % SEAPLANES.length;
  else if (k === "a") game.planeIdx = (game.planeIdx + SEAPLANES.length - 1) % SEAPLANES.length;
  else if (k === "enter") startSortie();
  else if (k >= "1" && k <= "9") {
    const refit = REFITS[Number(k) - 1];
    const result = buyRefit(save, refit);
    say(result === "bought" ? "Refit fitted: " + refit.name
      : result === "owned" ? refit.name + " already fitted"
      : result === "locked" ? "Fit the earlier " + refit.slot + " tier first"
      : "Not enough shells for " + refit.name);
  }
}

function flightKey(k) {
  if (k === "c") game.view = game.view === "chase" ? "cockpit" : "chase";
  else if (k === "p") game.paused = !game.paused;
  else if (k === "m") say(audio.toggleMute() ? "Sound off" : "Sound on");
  else if (k === "x") game.cutQueued = true;
  else if (k === " ") game.actionQueued = true;
  else if (k === "escape") game.screen = "menu";
}

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  audio.ensureStarted();
  for (const region of game.clickRegions) {
    if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) {
      region.onClick();
      return;
    }
  }
  if (game.screen === "flying") game.actionQueued = true; // mouse = drop/photo too
});

// ---------- simulation ----------
function readInput() {
  const k = game.keys;
  return {
    pitch: (k["w"] || k["arrowup"] ? 1 : 0) + (k["s"] || k["arrowdown"] ? -1 : 0),
    roll: (k["d"] || k["arrowright"] ? 1 : 0) + (k["a"] || k["arrowleft"] ? -1 : 0),
    throttleDelta: (k["r"] || k["shift"] ? 1 : 0) + (k["f"] || k["control"] ? -1 : 0),
    cutEngine: game.cutQueued,
  };
}

function step(dt) {
  if (game.screen !== "flying" || game.paused || game.frozen) return;
  game.elapsed += dt;
  const input = readInput();
  game.cutQueued = false;
  const prevVspeed = game.plane.vspeed;
  const { events } = stepFlight(game.plane, game.spec, input, currentWind(), game.thermals, dt, game.time, game.recorder);
  const missionEvents = stepMission(game.mission, game.plane, game.actionQueued, game.time, game.recorder);
  game.actionQueued = false;
  handleEvents([...events, ...missionEvents], prevVspeed);
  audio.update(game.plane, game.recorder.lift);
  if (game.recorder.insideThermal && game.time - game.lastThermalChime > 6) {
    game.lastThermalChime = game.time;
    audio.thermalChime();
  }
}

function handleEvents(events, prevVspeed) {
  for (const ev of events) {
    if (ev === "engine-off") say("Engine cut — the sun has the controls now");
    else if (ev === "engine-on") say("Engine on");
    else if (ev === "fuel-empty") say("Tank dry! Thermals or a splash — choose fast");
    else if (ev === "stall") say("Stall! Nose down, speed back");
    else if (ev === "ring") audio.ring();
    else if (ev === "photo") audio.photo();
    else if (ev === "crate-away" || ev === "crate-splash") audio.splash(false);
    else if (ev === "skip") { audio.splash(false); say("Skipping across the lagoon!"); }
    else if (ev === "hard-splash") { audio.splash(true); say("Hard splash — hull took the hit"); }
    else if (ev === "crashed") finishSortie(false, "The hull gave up. The lagoon keeps the crate.");
    else if (ev === "landed-water" || ev === "landed-land") checkLanding(prevVspeed, ev);
  }
}

function checkLanding(prevVspeed, ev) {
  const plane = game.plane, mission = game.mission;
  game.recorder.landingSink = Math.abs(Math.min(0, prevVspeed));
  game.recorder.landingBank = plane.bank;
  if (mission.kind === "strip") {
    const isl = ISLANDS.find((i) => i.id === mission.route.strip);
    const g = stripGeometry(isl);
    const along = Math.abs((plane.x - g.cx) * Math.sin(g.heading) + (plane.z - g.cz) * Math.cos(g.heading));
    const side = Math.abs((plane.x - g.cx) * Math.cos(g.heading) - (plane.z - g.cz) * Math.sin(g.heading));
    if (along < g.length / 2 && side < g.width / 2 + 14) {
      mission.score += 240;
      finishSortie(true, "Down on the " + isl.name + " strip. Ground crew applauds with coconuts.");
    } else {
      say("That is not the strip — throttle up and go around");
    }
    return;
  }
  if (goalMet(mission, plane)) {
    finishSortie(true, ev === "landed-water" ? "A gentle splashdown. The floats barely sigh."
      : "Down on the island grass, gentle as gossip.");
  } else {
    say("Down safe, but the job is not done — throttle up (R) and lift off again");
  }
}

function finishSortie(success, headline) {
  const mission = game.mission, plane = game.plane, route = mission.route;
  const timeBonus = success ? Math.max(0, Math.round((route.par - game.elapsed) * 2)) : 0;
  const fuelBonus = success ? Math.round((plane.fuel / game.spec.fuel) * 150) : 0;
  const hullBonus = success ? Math.round((plane.hull / game.spec.hull) * 120) : 0;
  const silentBonus = Math.round(game.recorder.silentGain * 0.6);
  const total = mission.score + timeBonus + fuelBonus + hullBonus + silentBonus;
  const shells = success ? Math.round(route.pay * (0.6 + total / 900)) : Math.round(total / 25);
  save.shells += shells;
  let finishedCount = Object.keys(save.finished).length;
  if (success) finishedCount = recordFinish(save, game.routeIdx, game.windIdx, game.planeIdx, total);
  const newFeats = awardFeats(save, game.recorder, {
    finished: success, windId: currentWind().id,
    fuelFrac: plane.fuel / game.spec.fuel, hullFrac: plane.hull / game.spec.hull,
  });
  storeSave(save);
  game.debrief = {
    success, headline, total, shells, timeBonus, fuelBonus, hullBonus, silentBonus,
    missionScore: mission.score, newFeats, finishedCount,
    elapsed: Math.round(game.elapsed),
  };
  game.screen = "debrief";
  if (success) audio.fanfare(); else audio.splash(true);
}

// ---------- rendering ----------
function stagedBackdrop() {
  // Attract scene behind menu/debrief: the lagoon, a ring, a thermal, the plane.
  if (!game.plane) stageShot("cover");
  const cam = makeCamera(game.plane, "chase");
  drawSkyAndSea(ctx, W, H, cam, game.time, currentWind());
  drawIslands(ctx, W, H, cam, game.time);
  drawThermals(ctx, W, H, cam, game.thermals, game.time, game.recorder.insideThermal);
  drawMissionMarkers(ctx, W, H, cam, game.mission, game.plane, game.time);
  drawPlaneShadow(ctx, W, H, game.plane, project, cam);
  drawChaseSeaplane(ctx, W * 0.72, H * 0.6, 150, game.plane, game.spec, game.time);
}

function render() {
  game.clickRegions = [];
  if (game.screen === "menu") { stagedBackdrop(); drawMenu(); return; }
  if (game.screen === "debrief") { stagedBackdrop(); drawDebrief(); return; }
  const plane = game.plane;
  const cam = makeCamera(plane, game.view);
  drawSkyAndSea(ctx, W, H, cam, game.time, currentWind());
  drawIslands(ctx, W, H, cam, game.time);
  drawThermals(ctx, W, H, cam, game.thermals, game.time, game.recorder.insideThermal);
  drawMissionMarkers(ctx, W, H, cam, game.mission, plane, game.time);
  drawPlaneShadow(ctx, W, H, plane, project, cam);
  const objective = currentObjective(game.mission, plane);
  if (game.view === "chase") {
    drawChaseSeaplane(ctx, W / 2, H * 0.67, 188, plane, game.spec, game.time);
  } else {
    drawCockpit(ctx, W, H, { plane, spec: game.spec, recorder: game.recorder }, game.time);
  }
  drawHud(ctx, W, H, {
    plane, spec: game.spec, mission: game.mission, objective,
    recorder: game.recorder, wind: currentWind(),
  }, game.view === "cockpit");
  drawBanner();
  if (game.paused) centreCard("PAUSED", "P to fly on · C cockpit · Esc harbour office");
}

function drawBanner() {
  const mission = game.mission;
  let text = null;
  if (mission && game.time < mission.bannerUntil) text = mission.banner;
  else if (game.time < game.messageUntil) text = game.message;
  if (!text) return;
  ctx.font = "900 30px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(10,44,60,0.85)";
  roundRect(ctx, W / 2 - tw / 2 - 24, H * 0.3, tw + 48, 52, 26); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(text, W / 2, H * 0.3 + 36);
}

function centreCard(title, sub) {
  ctx.fillStyle = "rgba(10,44,60,0.72)";
  roundRect(ctx, W / 2 - 300, H / 2 - 80, 600, 160, 22); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 54px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, W / 2, H / 2 - 6);
  ctx.fillStyle = "#bfeaf7";
  ctx.font = "700 21px Trebuchet MS, sans-serif";
  ctx.fillText(sub, W / 2, H / 2 + 38);
}

// ---------- menu ----------
function drawMenu() {
  ctx.fillStyle = "rgba(8,38,54,0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd75e";
  ctx.font = "900 64px Trebuchet MS, sans-serif";
  ctx.fillText("SUNSPILL SKIPPER", 44, 82);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 25px Trebuchet MS, sans-serif";
  ctx.fillText("Cut the engine. Ride sunbeam thermals. Splash down gentle.", 46, 120);
  ctx.fillStyle = "#bfeaf7";
  ctx.font = "700 20px Trebuchet MS, sans-serif";
  ctx.fillText(ROUTES.length + " routes × " + WINDS.length + " winds × " + SEAPLANES.length + " seaplanes = "
    + SORTIE_TOTAL + " sorties · 5 mission kinds · 9 refits · 12 feats", 46, 150);

  // Route board (left).
  panel(40, 172, 560, 452);
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 19px Trebuchet MS, sans-serif";
  ctx.fillText("ROUTES  (↑↓ or click)", 62, 202);
  ROUTES.forEach((route, i) => {
    const y = 216 + i * 33;
    const selected = i === game.routeIdx;
    if (selected) {
      ctx.fillStyle = "#ffb02e";
      roundRect(ctx, 54, y - 23, 532, 31, 9); ctx.fill();
    }
    ctx.fillStyle = selected ? "#12303f" : "#274b5c";
    ctx.font = (selected ? "900 " : "700 ") + "19px Trebuchet MS, sans-serif";
    ctx.fillText((i + 1) + ". " + route.name, 66, y);
    ctx.textAlign = "right";
    ctx.font = "700 16px Trebuchet MS, sans-serif";
    ctx.fillText(MISSION_KINDS[route.kind].label + " · " + route.pay + " shells", 574, y);
    ctx.textAlign = "left";
    game.clickRegions.push({ x: 54, y: y - 23, w: 532, h: 31, onClick: () => { game.routeIdx = i; } });
  });

  // Sortie setup (right).
  const route = currentRoute(), wind = currentWind(), planeSpec = SEAPLANES[game.planeIdx];
  panel(628, 172, 612, 452);
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 19px Trebuchet MS, sans-serif";
  ctx.fillText("TODAY'S SORTIE", 652, 202);
  ctx.fillStyle = "#12303f";
  ctx.font = "900 31px Trebuchet MS, sans-serif";
  ctx.fillText(route.name + " — " + MISSION_KINDS[route.kind].label, 652, 240);
  ctx.font = "700 20px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#33586b";
  wrapText(ctx, route.brief + " " + MISSION_KINDS[route.kind].verb + ".", 652, 272, 560, 26, 2);
  setupRow(652, 336, "WIND  ←→", wind.name + " — " + wind.note);
  setupRow(652, 404, "SEAPLANE  A/D", planeSpec.name + " — " + planeSpec.note);
  ctx.fillStyle = "#33586b";
  ctx.font = "700 19px Trebuchet MS, sans-serif";
  const done = Object.keys(save.finished).length;
  ctx.fillText("Shells " + save.shells + " · sorties finished " + done + "/" + SORTIE_TOTAL
    + " · feats " + save.feats.length + "/" + FEATS.length + " · refits " + save.refits.length + "/9 (keys 1–9)", 652, 478);
  ctx.fillText("W/S pitch · A/D bank · R/F throttle · X cut engine · Space drop/photo · C cockpit", 652, 508);

  ctx.fillStyle = "#e8503a";
  roundRect(ctx, 652, 532, 300, 62, 16); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("▶  FLY  (Enter)", 802, 573);
  ctx.textAlign = "left";
  game.clickRegions.push({ x: 652, y: 532, w: 300, h: 62, onClick: startSortie });
  if (game.time < game.messageUntil) {
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "800 21px Trebuchet MS, sans-serif";
    ctx.fillText(game.message, 46, H - 26);
  }
}

function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(255,250,235,0.96)";
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "#e8a33a"; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
}

function setupRow(x, y, label, value) {
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 16px Trebuchet MS, sans-serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "#12303f";
  ctx.font = "800 21px Trebuchet MS, sans-serif";
  wrapText(ctx, value, x, y + 28, 560, 25, 2);
}

// ---------- debrief ----------
function drawDebrief() {
  const d = game.debrief;
  if (!d) { game.screen = "menu"; return; }
  ctx.fillStyle = "rgba(8,38,54,0.5)";
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 430, 66, 860, 588);
  ctx.textAlign = "center";
  ctx.fillStyle = d.success ? "#0b7a63" : "#b03020";
  ctx.font = "900 52px Trebuchet MS, sans-serif";
  ctx.fillText(d.success ? "SORTIE COMPLETE" : "SORTIE LOST", W / 2, 140);
  ctx.fillStyle = "#33586b";
  ctx.font = "700 22px Trebuchet MS, sans-serif";
  ctx.fillText(d.headline, W / 2, 178);

  const rows = [
    ["Mission work", d.missionScore],
    ["Beat the par time (" + d.elapsed + " s flown)", d.timeBonus],
    ["Fuel brought home", d.fuelBonus],
    ["Hull brought home", d.hullBonus],
    ["Silent thermal climbing (engine off)", d.silentBonus],
  ];
  ctx.textAlign = "left";
  let y = 246;
  for (const [label, pts] of rows) {
    ctx.fillStyle = "#274b5c";
    ctx.font = "700 22px Trebuchet MS, sans-serif";
    ctx.fillText(label, W / 2 - 380, y);
    ctx.textAlign = "right";
    ctx.font = "900 24px Trebuchet MS, sans-serif";
    ctx.fillStyle = "#12303f";
    ctx.fillText("+" + pts, W / 2 + 380, y);
    ctx.textAlign = "left";
    y += 37;
  }
  ctx.strokeStyle = "#e8a33a"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(W / 2 - 380, y - 22); ctx.lineTo(W / 2 + 380, y - 22); ctx.stroke();
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 34px Trebuchet MS, sans-serif";
  ctx.fillText("SCORE " + d.total, W / 2 - 380, y + 24);
  ctx.textAlign = "right";
  ctx.fillText("+" + d.shells + " shells", W / 2 + 380, y + 24);
  ctx.textAlign = "left";

  y += 66;
  ctx.fillStyle = "#33586b";
  ctx.font = "700 20px Trebuchet MS, sans-serif";
  const rec = game.recorder;
  ctx.font = "700 19px Trebuchet MS, sans-serif";
  ctx.fillText("Recorder: max altitude " + Math.round(rec.maxAlt) + " m · thermal gain "
    + Math.round(rec.thermalGain) + " m (" + Math.round(rec.silentGain) + " m silent) · rings "
    + rec.ringsHit + " · photos " + rec.photosTaken, W / 2 - 380, y);
  ctx.font = "700 20px Trebuchet MS, sans-serif";
  y += 34;
  ctx.fillText("Sorties finished " + d.finishedCount + "/" + SORTIE_TOTAL + " · feats "
    + save.feats.length + "/" + FEATS.length + " · refits " + save.refits.length + "/9 · shells " + save.shells,
    W / 2 - 380, y);
  y += 32;
  ctx.fillStyle = "#7a8b94";
  ctx.font = "700 18px Trebuchet MS, sans-serif";
  ctx.fillText(ROUTES.length + " routes × " + WINDS.length + " winds × " + SEAPLANES.length + " seaplanes = "
    + SORTIE_TOTAL + " sorties · 5 mission kinds · 9 refits · 12 feats", W / 2 - 380, y);
  ctx.fillStyle = "#33586b";
  if (d.newFeats.length) {
    y += 40;
    ctx.fillStyle = "#7a4fd0";
    ctx.font = "900 23px Trebuchet MS, sans-serif";
    ctx.fillText("★ New feat" + (d.newFeats.length > 1 ? "s" : "") + ": "
      + d.newFeats.map((f) => f.name).join(" · "), W / 2 - 380, y);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#12303f";
  ctx.font = "800 22px Trebuchet MS, sans-serif";
  ctx.fillText("Enter — harbour office      R — fly it again", W / 2, 640);
  ctx.textAlign = "left";
}

// ---------- shot staging (real renders, frozen for the camera) ----------
function stageShot(name) {
  game.frozen = true;
  game.time = 12.34;
  if (name === "cover" || name === "cockpit") {
    game.routeIdx = 0; game.windIdx = 1; game.planeIdx = 0;
    game.spec = applyRefits(SEAPLANES[0], [], REFITS);
    game.plane = makePlaneState(ROUTES[0], game.spec);
    Object.assign(game.plane, {
      x: 480, z: 80, y: 152, heading: Math.PI / 4, bank: -0.16, pitch: 0.04,
      speed: 44, vspeed: 5.8, throttle: 0, engineOn: false, fuel: 41,
    });
    game.mission = buildMission(ROUTES[0]);
    game.mission.ringIndex = 2; game.mission.ringsHit = 2; game.mission.score = 240;
    game.thermals = buildThermals(WINDS[1]);
    game.recorder = newRecorder();
    game.recorder.lift = 6.2; game.recorder.insideThermal = "th-palmrest";
    game.view = name === "cockpit" ? "cockpit" : "chase";
    if (name === "cockpit") Object.assign(game.plane, { throttle: 0.68, engineOn: true, vspeed: 3.4 });
    game.screen = "flying";
  } else if (name === "mission") {
    game.routeIdx = 6; game.windIdx = 2; game.planeIdx = 1;
    game.spec = applyRefits(SEAPLANES[1], [], REFITS);
    game.plane = makePlaneState(ROUTES[6], game.spec);
    Object.assign(game.plane, {
      x: -2600, z: -700, y: 296, heading: 1.08, bank: 0.3, pitch: -0.03,
      speed: 52, vspeed: -1.2, throttle: 0.58, engineOn: true, fuel: 63,
    });
    game.mission = buildMission(ROUTES[6]);
    game.mission.crateDropped = true;
    game.mission.crate = { x: -2120, z: -610, y: 172, vx: 20, vz: 0, vy: -4 };
    game.mission.banner = "Crate away — watch her drift to the buoy!";
    game.mission.bannerUntil = game.time + 10;
    game.thermals = buildThermals(WINDS[2]);
    game.recorder = newRecorder();
    game.view = "chase";
    game.screen = "flying";
  } else if (name === "debrief") {
    stageShot("cover");
    game.frozen = true;
    game.recorder.maxAlt = 1085; game.recorder.thermalGain = 640;
    game.recorder.silentGain = 412; game.recorder.ringsHit = 4;
    game.debrief = {
      success: true, headline: "A gentle splashdown. The floats barely sigh.",
      total: 987, shells: 71, timeBonus: 96, fuelBonus: 99, hullBonus: 120,
      silentBonus: 247, missionScore: 425, elapsed: 102, finishedCount: 17,
      newFeats: [FEATS[1], FEATS[4]],
    };
    save.shells = 486; save.feats = ["first-splash", "engine-off", "greased", "ring-streak"];
    save.refits = ["prop1", "tanks1", "hull1"];
    game.screen = "debrief";
  } else if (name === "menu") {
    stageShot("cover");
    game.frozen = true;
    game.screen = "menu";
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) stageShot(shot);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) game.time += dt;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for makers and screenshot scripts; play needs none of it.
window.sunspill = { game, startSortie, stageShot, nearestThermal };
