// hud.js — instruments and screens: compass tape, altitude / speed / heading
// readouts, attitude ball, throttle-fuel-hull gauges, minimap, the sortie
// menu and the graded debrief. Dark lit panels over the bright lagoon.
"use strict";

const PANEL = "rgba(16,42,56,0.82)", INK = "#ffe9c4", AMBER = "#ffd166", CYAN = "#7bf1d3";

SS.panel = function (ctx, x, y, w, h, r) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r || 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.45)"; ctx.lineWidth = 1.4; ctx.stroke();
};

SS.drawHud = function (ctx, s, W, H, time) {
  const p = s.plane;
  const headingDeg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  SS.drawCompass(ctx, headingDeg, W);
  // Left instrument stack: ALT / SPD / HDG / V/S big and lit.
  SS.panel(ctx, 16, 64, 196, 222);
  ctx.textAlign = "left";
  const row = (label, value, unit, y, colour) => {
    ctx.fillStyle = "rgba(255,233,196,0.65)";
    ctx.font = "700 12px system-ui"; ctx.fillText(label, 32, y);
    ctx.fillStyle = colour || INK;
    ctx.font = "800 30px system-ui"; ctx.fillText(value, 32, y + 30);
    const vw = ctx.measureText(value).width;
    ctx.font = "700 13px system-ui"; ctx.fillStyle = "rgba(255,233,196,0.7)";
    ctx.fillText(unit, 38 + vw, y + 30);
  };
  row("ALTITUDE", String(Math.max(0, Math.round(p.y * 3.28))), "ft", 92);
  row("AIRSPEED", String(Math.round(p.speed * 1.94)), "kt", 142);
  row("HEADING", String(Math.round(headingDeg)).padStart(3, "0") + "° " + SS.compassPoint(headingDeg), "", 192, CYAN);
  const vs = Math.round(p.vy * 197);
  row("VERT SPEED", (vs >= 0 ? "+" : "") + vs, "ft/min", 242, vs >= 0 ? CYAN : "#ffab91");
  // Attitude indicator under the stack.
  SS.drawAttitude(ctx, s, 114, 348, 50);
  // Right: score, rings, combo, timer, minimap.
  SS.panel(ctx, W - 232, 64, 216, 118);
  ctx.fillStyle = "rgba(255,233,196,0.65)"; ctx.font = "700 12px system-ui";
  ctx.fillText("SCORE", W - 216, 88);
  ctx.fillStyle = AMBER; ctx.font = "800 34px system-ui";
  ctx.fillText(s.score.toLocaleString("en-US"), W - 216, 122);
  ctx.font = "700 16px system-ui"; ctx.fillStyle = INK;
  ctx.fillText("Rings " + s.ringsHit + "/" + s.ringsTotal, W - 216, 148);
  if (s.combo > 1) {
    ctx.fillStyle = "#ff8fa3"; ctx.font = "800 17px system-ui";
    ctx.fillText("COMBO x" + s.combo, W - 216, 170);
  } else {
    ctx.fillStyle = "rgba(255,233,196,0.7)"; ctx.font = "700 14px system-ui";
    ctx.fillText("Time " + s.seconds.toFixed(0) + "s / par " + s.route.par + "s", W - 216, 170);
  }
  SS.drawMinimap(ctx, s, W - 232, 194, 216, 196);
  // Bottom centre: throttle / fuel / hull gauges + engine state.
  SS.panel(ctx, W / 2 - 322, H - 74, 644, 58);
  const gauge = (label, frac, x, colour, text) => {
    ctx.fillStyle = "rgba(255,233,196,0.7)"; ctx.font = "700 11px system-ui";
    ctx.textAlign = "left"; ctx.fillText(label, x, H - 52);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.roundRect(x, H - 46, 150, 14, 7); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x, H - 46, Math.max(8, 150 * SS.clamp(frac, 0, 1)), 14, 7); ctx.fill();
    ctx.fillStyle = INK; ctx.font = "800 13px system-ui";
    ctx.fillText(text, x + 158, H - 34);
  };
  gauge("THROTTLE", p.throttle, W / 2 - 304, AMBER, Math.round(p.throttle * 100) + "%");
  gauge("FUEL", p.fuel / p.fuelMax, W / 2 - 100, p.fuel < 22 ? "#ff6b4a" : CYAN, Math.round(p.fuel) + "");
  gauge("HULL", p.hull / p.hullMax, W / 2 + 104, p.hull < 35 ? "#ff6b4a" : "#8ce99a", Math.round(p.hull) + "");
  // Engine / thermal state pill, top centre under compass.
  const state = !p.engineOn
    ? (p.lift > 0.8 ? "GLIDING IN THERMAL +" + p.lift.toFixed(1) + " m/s — fuel saved" : "ENGINE OFF — gliding")
    : (p.lift > 0.8 ? "THERMAL LIFT +" + p.lift.toFixed(1) + " m/s — cut engine (E) to save fuel" : "ENGINE ON");
  ctx.font = "800 15px system-ui";
  const tw = ctx.measureText(state).width + 34;
  SS.panel(ctx, W / 2 - tw / 2, 56, tw, 30, 15);
  ctx.fillStyle = !p.engineOn ? CYAN : INK; ctx.textAlign = "center";
  ctx.fillText(state, W / 2, 76);
  // Next-ring guide arrow + distance.
  const ring = s.world.rings[s.nextRing];
  if (ring) {
    const bearing = Math.atan2(ring.x - p.x, ring.z - p.z);
    let rel = bearing - p.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const dist = Math.round(Math.sqrt(SS.dist2(p.x, p.z, ring.x, ring.z)));
    ctx.save();
    ctx.translate(W / 2, 122); ctx.rotate(rel);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 9); ctx.lineTo(0, 3); ctx.lineTo(-11, 9);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = "#264653"; ctx.font = "800 15px system-ui"; ctx.textAlign = "center";
    ctx.fillText("Ring " + (s.nextRing + 1) + " · " + dist + " m", W / 2, 158);
  } else {
    ctx.fillStyle = "#0c5c46"; ctx.font = "800 17px system-ui"; ctx.textAlign = "center";
    ctx.fillText("All rings threaded — splash down in the green lane", W / 2, 132);
  }
  // Centre message toast.
  if (s.messageT > 0 && s.message) {
    ctx.font = "800 21px system-ui";
    const mw = ctx.measureText(s.message).width + 40;
    ctx.globalAlpha = SS.clamp(s.messageT, 0, 1);
    SS.panel(ctx, W / 2 - mw / 2, H * 0.24, mw, 40, 20);
    ctx.fillStyle = INK; ctx.textAlign = "center";
    ctx.fillText(s.message, W / 2, H * 0.24 + 27);
    ctx.globalAlpha = 1;
  }
  // Controls reminder, bottom left.
  ctx.fillStyle = "rgba(20,50,60,0.72)"; ctx.font = "600 13px system-ui"; ctx.textAlign = "left";
  ctx.fillText("W/S pitch · A/D bank · R/F throttle · E engine · Space parcel · drag mouse to steer · P pause · M mute", 16, H - 14);
};

SS.drawCompass = function (ctx, headingDeg, W) {
  const w = 460, x = W / 2 - w / 2;
  SS.panel(ctx, x, 12, w, 36, 18);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, 14, w - 12, 32, 15); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (headingDeg % 5)) * 3.6;
    if (deg % 45 === 0) {
      ctx.fillStyle = AMBER; ctx.font = "800 16px system-ui";
      ctx.fillText(SS.compassPoint(deg), px, 37);
    } else if (deg % 30 === 0) {
      ctx.fillStyle = "rgba(255,233,196,0.75)"; ctx.font = "700 11px system-ui";
      ctx.fillText(String(deg / 10), px, 36);
    } else {
      ctx.fillStyle = "rgba(255,233,196,0.45)";
      ctx.fillRect(px - 1, 26, 2, 8);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ff6b4a";
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 12); ctx.lineTo(W / 2 + 7, 12); ctx.lineTo(W / 2, 22);
  ctx.closePath(); ctx.fill();
};

SS.drawAttitude = function (ctx, s, cx, cy, r) {
  const p = s.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(p.bank * 0.8);
  const pitchPx = p.pitch * r * 1.5;
  ctx.fillStyle = "#7ec8e3"; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#e9a05b"; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,209,102,0.8)"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy);
  ctx.moveTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, Math.PI * 2); ctx.fill();
};

SS.drawMinimap = function (ctx, s, x, y, w, h) {
  SS.panel(ctx, x, y, w, h);
  const mx = v => x + 12 + ((v + 900) / 1800) * (w - 24);
  const mz = v => y + h - 12 - ((v + 200) / 3500) * (h - 24);
  ctx.fillStyle = "rgba(63,184,172,0.5)";
  ctx.beginPath(); ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 9); ctx.fill();
  for (const isl of s.world.islands) {
    ctx.fillStyle = "#f4d58d";
    ctx.beginPath(); ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * 0.11, isl.r * 0.075, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#58b368";
    ctx.beginPath(); ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * 0.08, isl.r * 0.052, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const th of s.world.thermals) {
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(mx(th.x), mz(th.z), 7, 0, Math.PI * 2); ctx.stroke();
  }
  s.world.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.hit ? "#40e0be" : ring.missed ? "#999" : i === s.nextRing ? "#ffb703" : "rgba(255,183,3,0.55)";
    ctx.beginPath(); ctx.arc(mx(ring.x), mz(ring.z), i === s.nextRing ? 5.5 : 3.6, 0, Math.PI * 2); ctx.fill();
  });
  ctx.strokeStyle = "#40e0a0"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx(s.world.landing.x), mz(s.world.landing.z), 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ff5d73";
  ctx.beginPath(); ctx.arc(mx(s.world.buoy.x), mz(s.world.buoy.z), 4, 0, Math.PI * 2); ctx.fill();
  // Plane arrow.
  const p = s.plane;
  ctx.save(); ctx.translate(mx(p.x), mz(p.z)); ctx.rotate(p.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = "rgba(255,233,196,0.8)"; ctx.font = "700 11px system-ui"; ctx.textAlign = "left";
  ctx.fillText("LAGOON CHART", x + 14, y + 20);
};

// ---- Menu -----------------------------------------------------------------
// Layout boxes are shared with main.js for mouse clicks.
SS.menuLayout = function (W, H) {
  const boxes = [];
  const colW = 372, x0 = W / 2 - colW - 196, x1 = W / 2 - 196 + 16, x2 = W / 2 + 196;
  SS.ROUTES.forEach((r, i) => boxes.push({ kind: "route", i, x: x0, y: 196 + i * 52, w: colW, h: 44 }));
  SS.PLANES.forEach((p, i) => boxes.push({ kind: "plane", i, x: x1, y: 196 + i * 74, w: colW, h: 64 }));
  SS.WINDS.forEach((w2, i) => boxes.push({ kind: "wind", i, x: x1, y: 438 + i * 58, w: colW, h: 50 }));
  SS.REFITS.forEach((r, i) => boxes.push({ kind: "refit", i, x: x2, y: 196 + i * 62, w: colW, h: 54 }));
  boxes.push({ kind: "fly", i: 0, x: W / 2 - 190, y: H - 96, w: 380, h: 62 });
  return boxes;
};

SS.drawMenu = function (ctx, sel, W, H, time, hover) {
  // The lagoon itself is the backdrop: a parked dawn scene behind the cards.
  const demo = SS.demoSortie(sel);
  SS.drawScene(ctx, demo, W, H, time);
  ctx.fillStyle = "rgba(255,190,110,0.16)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(90,40,0,0.55)";
  ctx.font = "900 58px system-ui";
  ctx.fillText("Sunspill Skipper", W / 2 + 2, 72);
  ctx.fillStyle = "#fff7e0";
  ctx.fillText("Sunspill Skipper", W / 2, 70);
  ctx.font = "800 25px system-ui"; ctx.fillStyle = "#7a3b12";
  ctx.fillText("— Dawn Ring Post —", W / 2, 106);
  ctx.font = "600 16px system-ui"; ctx.fillStyle = "#264653";
  const mission = SS.MISSIONS[sel.route % SS.MISSIONS.length];
  ctx.fillText(SS.SORTIES + " sorties (8 routes × 3 winds × 3 planes) · " +
    mission.kind + ": " + mission.goal, W / 2, 134);
  const boxes = SS.menuLayout(W, H);
  const head = (text, x) => {
    ctx.fillStyle = "#264653"; ctx.font = "800 15px system-ui"; ctx.textAlign = "left";
    ctx.fillText(text, x + 4, 182);
  };
  head("ROUTE", boxes[0].x); head("SEAPLANE", boxes[8].x);
  head("REFITS — PICK 2", boxes[14].x);
  ctx.fillStyle = "#264653"; ctx.font = "800 15px system-ui"; ctx.textAlign = "left";
  ctx.fillText("DAWN WIND", boxes[11].x + 4, 428);
  for (const b of boxes) {
    if (b.kind === "fly") continue;
    const chosen = (b.kind === "route" && sel.route === b.i) ||
      (b.kind === "plane" && sel.plane === b.i) ||
      (b.kind === "wind" && sel.wind === b.i) ||
      (b.kind === "refit" && sel.refits.includes(b.i));
    ctx.fillStyle = chosen ? "rgba(255,183,3,0.92)" : "rgba(255,250,238,0.88)";
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = chosen ? "#b45309" : "rgba(38,70,83,0.35)";
    ctx.lineWidth = chosen ? 2.6 : 1.2; ctx.stroke();
    ctx.textAlign = "left";
    if (b.kind === "route") {
      const r = SS.ROUTES[b.i];
      ctx.fillStyle = "#264653"; ctx.font = "800 17px system-ui";
      ctx.fillText((b.i + 1) + ". " + r.name, b.x + 14, b.y + 20);
      ctx.font = "600 12px system-ui"; ctx.fillStyle = "#5a6b72";
      ctx.fillText(r.rings + " rings · par " + r.par + "s · " + r.stops[0] + " → " + r.stops[r.stops.length - 1], b.x + 14, b.y + 38);
    } else if (b.kind === "plane") {
      const p = SS.PLANES[b.i];
      ctx.fillStyle = p.paint;
      ctx.beginPath(); ctx.arc(b.x + 24, b.y + 26, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#264653"; ctx.font = "800 18px system-ui";
      ctx.fillText(p.name, b.x + 46, b.y + 24);
      ctx.font = "600 13px system-ui"; ctx.fillStyle = "#5a6b72";
      ctx.fillText("speed " + p.top + " · fuel " + p.fuel + " · hull " + p.hull, b.x + 46, b.y + 45);
    } else if (b.kind === "wind") {
      const w2 = SS.WINDS[b.i];
      ctx.fillStyle = "#264653"; ctx.font = "800 17px system-ui";
      ctx.fillText(w2.name, b.x + 14, b.y + 21);
      ctx.font = "600 13px system-ui"; ctx.fillStyle = "#5a6b72";
      ctx.fillText(w2.note, b.x + 14, b.y + 40);
    } else if (b.kind === "refit") {
      const r = SS.REFITS[b.i];
      ctx.fillStyle = "#264653"; ctx.font = "800 17px system-ui";
      ctx.fillText((chosen ? "✓ " : "") + r.name, b.x + 14, b.y + 22);
      ctx.font = "600 13px system-ui"; ctx.fillStyle = "#5a6b72";
      ctx.fillText(r.note, b.x + 14, b.y + 42);
    }
  }
  const fly = boxes[boxes.length - 1];
  ctx.fillStyle = hover === "fly" ? "#ff7a3c" : "#e4572e";
  ctx.beginPath(); ctx.roundRect(fly.x, fly.y, fly.w, fly.h, 31); ctx.fill();
  ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 27px system-ui"; ctx.textAlign = "center";
  ctx.fillText("✉  TAKE OFF AT DAWN", W / 2, fly.y + 41);
  ctx.fillStyle = "#264653"; ctx.font = "600 14px system-ui";
  ctx.fillText("Click to choose · Enter to fly · W/S pitch, A/D bank, R/F throttle, E engine-off glide, Space parcel",
    W / 2, H - 12);
};

// A frozen pretty sortie used as menu/debrief backdrop and screenshot poses.
SS.demoSortie = function (sel) {
  if (SS._demo && SS._demoKey === sel.route + "/" + sel.plane) return SS._demo;
  const s = SS.newSortie(sel);
  const ring = s.world.rings[1] || s.world.rings[0];
  s.plane.x = ring.x - 30; s.plane.z = ring.z - 330; s.plane.y = ring.y + 4;
  s.plane.heading = Math.atan2(ring.x - s.plane.x, ring.z - s.plane.z);
  s.plane.speed = 44; s.plane.throttle = 0.72; s.plane.bank = 0.16;
  s.score = 2450; s.ringsHit = 2; s.combo = 2; s.nextRing = 2;
  s.world.rings[0].hit = true; s.world.rings[1].hit = true;
  s.seconds = 38;
  SS._demo = s; SS._demoKey = sel.route + "/" + sel.plane;
  return s;
};

// ---- Debrief ---------------------------------------------------------------
SS.drawDebrief = function (ctx, s, W, H, time) {
  SS.drawScene(ctx, s, W, H, time);
  ctx.fillStyle = "rgba(255,190,110,0.22)"; ctx.fillRect(0, 0, W, H);
  const cw = 620, cx = W / 2 - cw / 2, cy = 74;
  ctx.fillStyle = "rgba(255,250,238,0.96)";
  ctx.beginPath(); ctx.roundRect(cx, cy, cw, 620, 22); ctx.fill();
  ctx.strokeStyle = "#b45309"; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#264653"; ctx.font = "900 38px system-ui";
  ctx.fillText(s.landed ? "Mail Delivered!" : "Sortie Ended", W / 2, cy + 56);
  ctx.font = "700 17px system-ui"; ctx.fillStyle = "#5a6b72";
  ctx.fillText(s.route.name + " · " + s.plane.name + " · " + s.wind.name + " · " + s.mission.kind,
    W / 2, cy + 86);
  // Grade stamp.
  ctx.save();
  ctx.translate(cx + cw - 104, cy + 128); ctx.rotate(-0.16);
  ctx.strokeStyle = s.grade === "S" ? "#d97706" : "#2a9d8f"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = s.grade === "S" ? "#d97706" : "#2a9d8f";
  ctx.font = "900 58px system-ui"; ctx.fillText(s.grade, 0, 21);
  ctx.restore();
  ctx.fillStyle = "#264653"; ctx.font = "800 20px system-ui"; ctx.textAlign = "left";
  ctx.fillText("Score breakdown", cx + 44, cy + 132);
  let y = cy + 166;
  ctx.font = "600 17px system-ui";
  for (const [label, pts] of (s.breakdown || [])) {
    ctx.fillStyle = "#41565f"; ctx.fillText(label, cx + 44, y);
    ctx.textAlign = "right"; ctx.fillStyle = "#264653"; ctx.font = "800 17px system-ui";
    ctx.fillText("+" + pts.toLocaleString("en-US"), cx + cw - 190, y);
    ctx.textAlign = "left"; ctx.font = "600 17px system-ui";
    y += 30;
  }
  ctx.strokeStyle = "rgba(38,70,83,0.3)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx + 44, y - 18); ctx.lineTo(cx + cw - 190, y - 18); ctx.stroke();
  ctx.fillStyle = "#b45309"; ctx.font = "900 30px system-ui";
  ctx.fillText("TOTAL  " + s.score.toLocaleString("en-US"), cx + 44, y + 16);
  y += 58;
  ctx.fillStyle = "#264653"; ctx.font = "800 18px system-ui";
  ctx.fillText("Feats stamped (" + (s.feats ? s.feats.length : 0) + "/" + SS.FEATS.length + ")", cx + 44, y);
  y += 14;
  const feats = s.feats || [];
  if (!feats.length) {
    ctx.font = "600 15px system-ui"; ctx.fillStyle = "#5a6b72";
    ctx.fillText("None yet — thread rings, glide thermals, splash gently.", cx + 44, y + 22);
    y += 34;
  }
  feats.forEach((f, i) => {
    const fx = cx + 44 + (i % 2) * 268, fy = y + Math.floor(i / 2) * 42;
    ctx.fillStyle = "rgba(255,183,3,0.25)";
    ctx.beginPath(); ctx.roundRect(fx, fy, 252, 34, 17); ctx.fill();
    ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = "#7a3b12"; ctx.font = "800 15px system-ui";
    ctx.fillText("★ " + f.name, fx + 16, fy + 22);
  });
  y += Math.ceil(Math.max(1, feats.length) / 2) * 42 + 26;
  ctx.textAlign = "center";
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.roundRect(W / 2 - 300, cy + 540, 284, 54, 27); ctx.fill();
  ctx.fillStyle = "#2a9d8f";
  ctx.beginPath(); ctx.roundRect(W / 2 + 16, cy + 540, 284, 54, 27); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 20px system-ui";
  ctx.fillText("FLY AGAIN (Enter)", W / 2 - 158, cy + 575);
  ctx.fillText("MENU (Esc)", W / 2 + 158, cy + 575);
};

SS.drawPaused = function (ctx, W, H) {
  ctx.fillStyle = "rgba(16,42,56,0.45)"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff7e0"; ctx.font = "900 46px system-ui"; ctx.textAlign = "center";
  ctx.fillText("Paused", W / 2, H / 2 - 8);
  ctx.font = "700 18px system-ui";
  ctx.fillText("P resume · Esc menu · M mute", W / 2, H / 2 + 30);
};
