// cockpit-hud.js — big honest numbers up top, lit gauges in the cockpit.
// ALT / SPD / HDG must read at contact-sheet size, so they are huge.

import { compassPoint, headingDegrees } from "./flight-model.js";
import { roundRect } from "./weather-thermals.js";
import { roundRectPath } from "./aircraft-art.js";

const INK = "#12303f";

export function drawHud(ctx, W, H, state, cockpitView) {
  const { plane, spec, mission, objective, recorder, wind } = state;
  const deg = headingDegrees(plane);

  // Top instrument bar: three giant readouts, no squinting.
  ctx.fillStyle = "rgba(10,44,60,0.78)";
  roundRect(ctx, W / 2 - 400, 14, 800, 92, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,215,94,0.85)"; ctx.lineWidth = 2.5;
  roundRect(ctx, W / 2 - 400, 14, 800, 92, 18); ctx.stroke();
  readout(ctx, W / 2 - 268, "ALT", Math.round(plane.y) + " m", plane.vspeed >= 0 ? "▲ " + plane.vspeed.toFixed(1) : "▼ " + Math.abs(plane.vspeed).toFixed(1));
  readout(ctx, W / 2, "SPEED", Math.round(plane.speed * 1.94) + " kt", recorder.stalled ? "STALL!" : plane.engineOn ? "engine on" : "ENGINE OFF — gliding");
  readout(ctx, W / 2 + 268, "HEADING", String(deg).padStart(3, "0") + "° " + compassPoint(deg), wind.name + " " + wind.speed + " m/s");
  if (recorder.stalled) {
    ctx.fillStyle = "#ff3b30";
    ctx.font = "900 30px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("STALL — ease the nose down", W / 2, 140);
  }

  drawCompassTape(ctx, W, deg, objective, plane);
  if (!cockpitView) {
    drawGaugesSide(ctx, W, H, plane, spec, recorder);
    drawMissionCard(ctx, W, H, mission, objective, plane);
  }
  drawObjectiveArrow(ctx, W, H, plane, objective);
}

function readout(ctx, cx, label, value, sub) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd75e";
  ctx.font = "800 17px Trebuchet MS, sans-serif";
  ctx.fillText(label, cx, 40);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 44px Trebuchet MS, sans-serif";
  ctx.fillText(value, cx, 82);
  ctx.fillStyle = "#bfeaf7";
  ctx.font = "700 16px Trebuchet MS, sans-serif";
  ctx.fillText(sub, cx, 101);
}

function drawCompassTape(ctx, W, deg, objective, plane) {
  const y = 122, half = 300;
  ctx.fillStyle = "rgba(10,44,60,0.55)";
  roundRect(ctx, W / 2 - half, y - 15, half * 2, 30, 15); ctx.fill();
  ctx.textAlign = "center";
  for (let d = -75; d <= 75; d += 15) {
    const heading = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    let rel = heading - deg;
    if (rel > 180) rel -= 360;
    if (rel < -180) rel += 360;
    if (Math.abs(rel) > 64) continue;
    const x = W / 2 + rel * 4.6;
    ctx.fillStyle = heading % 90 === 0 ? "#ffd75e" : "#dff4fb";
    ctx.font = heading % 90 === 0 ? "900 19px Trebuchet MS, sans-serif" : "700 14px Trebuchet MS, sans-serif";
    ctx.fillText(heading % 45 === 0 ? compassPoint(heading) : String(heading), x, y + 6);
  }
  // Objective bug on the tape: turn toward the gold diamond.
  if (objective) {
    const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z) * 180 / Math.PI;
    let rel = ((bearing - deg + 540) % 360) - 180;
    rel = Math.max(-62, Math.min(62, rel));
    const x = W / 2 + rel * 4.6;
    ctx.fillStyle = "#ffb02e";
    ctx.beginPath();
    ctx.moveTo(x, y - 20); ctx.lineTo(x + 9, y - 9); ctx.lineTo(x, y + 2); ctx.lineTo(x - 9, y - 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(W / 2, y + 17); ctx.lineTo(W / 2 - 7, y + 27); ctx.lineTo(W / 2 + 7, y + 27);
  ctx.closePath(); ctx.fill();
}

function drawGaugesSide(ctx, W, H, plane, spec, recorder) {
  // Left stack: throttle, fuel, hull — the three decisions of every sortie.
  const x = 22, w = 218;
  let y = H - 196;
  bar(ctx, x, y, w, "THROTTLE", plane.engineOn ? plane.throttle : 0, "#ffb02e",
    plane.engineOn ? Math.round(plane.throttle * 100) + "%" : "CUT (X)");
  bar(ctx, x, y + 56, w, "FUEL", plane.fuel / spec.fuel, plane.fuel / spec.fuel < 0.18 ? "#ff3b30" : "#2ec4a6",
    Math.round(plane.fuel) + " L");
  bar(ctx, x, y + 112, w, "HULL", plane.hull / spec.hull, plane.hull / spec.hull < 0.35 ? "#ff3b30" : "#57c96e",
    Math.round(plane.hull) + " / " + spec.hull);

  // Thermal variometer: the sunbeam needle.
  const lift = recorder.lift || 0;
  if (lift > 0.3 || recorder.insideThermal) {
    ctx.fillStyle = "rgba(146,84,0,0.9)";
    roundRect(ctx, x, y - 62, w, 50, 14); ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.font = "900 21px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("THERMAL +" + lift.toFixed(1) + " m/s", x + w / 2, y - 29);
  }
}

function bar(ctx, x, y, w, label, frac, colour, value) {
  ctx.fillStyle = "rgba(10,44,60,0.72)";
  roundRect(ctx, x, y, w, 46, 12); ctx.fill();
  ctx.fillStyle = "#dff4fb";
  ctx.font = "800 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 12, y + 19);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 17px Trebuchet MS, sans-serif";
  ctx.fillText(value, x + w - 12, y + 19);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  roundRect(ctx, x + 12, y + 27, w - 24, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { roundRect(ctx, x + 12, y + 27, (w - 24) * Math.min(1, frac), 11, 5); ctx.fill(); }
}

function drawMissionCard(ctx, W, H, mission, objective, plane) {
  const w = 372, x = W - w - 22, y = H - 150;
  ctx.fillStyle = "rgba(255,250,235,0.94)";
  roundRect(ctx, x, y, w, 128, 16); ctx.fill();
  ctx.strokeStyle = "#e8a33a"; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, 128, 16); ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 17px Trebuchet MS, sans-serif";
  ctx.fillText(mission.route.name.toUpperCase() + " · " + mission.kind.toUpperCase(), x + 18, y + 30);
  ctx.fillStyle = INK;
  ctx.font = "800 23px Trebuchet MS, sans-serif";
  wrapText(ctx, objective.label, x + 18, y + 60, w - 36, 27, 2);
  const dist = Math.round(Math.hypot(objective.x - plane.x, objective.z - plane.z));
  ctx.fillStyle = "#4a6b7a";
  ctx.font = "700 18px Trebuchet MS, sans-serif";
  ctx.fillText(objective.kind === "climb" ? "altitude " + Math.round(plane.y) + " / " + objective.y + " m"
    : dist + " m to go · score " + mission.score, x + 18, y + 112);
}

function drawObjectiveArrow(ctx, W, H, plane, objective) {
  if (!objective || objective.kind === "climb") return;
  const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 0.5) return; // already looking at it
  const cx = W / 2 + Math.sign(rel) * (W / 2 - 90);
  const cy = H / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel > 0 ? Math.PI / 2 : -Math.PI / 2);
  ctx.fillStyle = "rgba(255,176,46,0.92)";
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(20, 14); ctx.lineTo(0, 4); ctx.lineTo(-20, 14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

// ---- Cockpit: panel, lit dials, yoke, nose and prop over the lagoon. ----
export function drawCockpit(ctx, W, H, state, time) {
  const { plane, spec, recorder } = state;
  const panelY = H * 0.62;
  // Windscreen pillars and glareshield.
  ctx.fillStyle = "#274b5c";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.3); ctx.lineTo(W * 0.13, panelY); ctx.lineTo(W * 0.13, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, H); ctx.lineTo(W, H * 0.3); ctx.lineTo(W * 0.87, panelY); ctx.lineTo(W * 0.87, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(W * 0.495, 0, W * 0.01, H * 0.3);

  // Nose cowling + spinning prop arc centre-bottom of the windscreen.
  const nose = ctx.createLinearGradient(W / 2 - 130, 0, W / 2 + 130, 0);
  nose.addColorStop(0, "#d8cfba"); nose.addColorStop(0.5, "#fffaf0"); nose.addColorStop(1, "#d8cfba");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 128, panelY + 8);
  ctx.quadraticCurveTo(W / 2 - 70, panelY - 74, W / 2, panelY - 80);
  ctx.quadraticCurveTo(W / 2 + 70, panelY - 74, W / 2 + 128, panelY + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = spec.paint[1];
  ctx.fillRect(W / 2 - 128, panelY - 14, 256, 12);
  if (plane.engineOn && plane.throttle > 0.04) {
    ctx.strokeStyle = "rgba(39,75,92,0.4)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(W / 2, panelY - 82, 150, 26, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#274b5c"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(W / 2 - 138, panelY - 58); ctx.lineTo(W / 2 + 138, panelY - 106);
    ctx.stroke();
  }
  ctx.fillStyle = spec.paint[1];
  ctx.beginPath(); ctx.arc(W / 2, panelY - 82, 15, 0, Math.PI * 2); ctx.fill();

  // Panel slab with a warm instrument glow.
  const panel = ctx.createLinearGradient(0, panelY, 0, H);
  panel.addColorStop(0, "#33586b"); panel.addColorStop(1, "#16303f");
  ctx.fillStyle = panel;
  ctx.fillRect(W * 0.1, panelY, W * 0.8, H - panelY);
  ctx.fillStyle = "#ffd75e";
  ctx.fillRect(W * 0.1, panelY, W * 0.8, 5);

  const deg = headingDegrees(plane);
  const gy = panelY + 104, r = 74;
  dial(ctx, W / 2 - 330, gy, r, "SPEED kt", plane.speed * 1.94, 0, 150, "#2ec4a6");
  drawAttitude(ctx, W / 2 - 110, gy, r, plane);
  dial(ctx, W / 2 + 110, gy, r, "ALT m", plane.y, 0, 1500, "#ffb02e");
  dial(ctx, W / 2 + 330, gy, r, "HDG °", deg, 0, 360, "#57c96e", true);

  // Lower row: fuel, hull, variometer, throttle quadrant.
  miniDial(ctx, W / 2 - 330, H - 62, 40, "FUEL", plane.fuel / spec.fuel, "#2ec4a6");
  miniDial(ctx, W / 2 - 200, H - 62, 40, "HULL", plane.hull / spec.hull, "#57c96e");
  const lift = recorder.lift || 0;
  miniDial(ctx, W / 2 + 200, H - 62, 40, "THERMAL", Math.min(1, lift / 9), "#ffb02e",
    lift > 0.3 ? "+" + lift.toFixed(1) : "—");
  // Throttle lever that moves with the real throttle.
  const tx = W / 2 + 330, ty = H - 104;
  ctx.strokeStyle = "#0d2431"; ctx.lineWidth = 12; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(tx, ty + 74); ctx.lineTo(tx, ty); ctx.stroke();
  const leverY = ty + 74 - (plane.engineOn ? plane.throttle : 0) * 74;
  ctx.fillStyle = plane.engineOn ? "#e8503a" : "#8a9aa3";
  ctx.beginPath(); ctx.arc(tx, leverY, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#dff4fb";
  ctx.font = "800 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(plane.engineOn ? "THROTTLE" : "ENGINE CUT", tx, H - 8);

  // Yoke, turning with the bank.
  ctx.save();
  ctx.translate(W / 2, H - 66);
  ctx.rotate(plane.bank * 0.75);
  ctx.strokeStyle = "#10181d"; ctx.lineWidth = 15; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-86, -16); ctx.quadraticCurveTo(0, 26, 86, -16); ctx.stroke();
  ctx.fillStyle = "#10181d";
  ctx.beginPath(); ctx.arc(-86, -16, 15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(86, -16, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath(); ctx.arc(0, 8, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b35c00";
  ctx.font = "900 17px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S", 0, 14);
  ctx.restore();
  void time;
}

function dial(ctx, cx, cy, r, label, value, lo, hi, colour, compass) {
  ctx.fillStyle = "#0d2431";
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.stroke();
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 8, cx, cy, r);
  face.addColorStop(0, "#fff8e6"); face.addColorStop(1, "#f3dfae");
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center";
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = cx + Math.cos(a) * (r - 12), y1 = cy + Math.sin(a) * (r - 12);
    const x2 = cx + Math.cos(a) * (r - 3), y2 = cy + Math.sin(a) * (r - 3);
    ctx.strokeStyle = INK; ctx.lineWidth = i % 5 === 0 ? 3.4 : 1.8;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (i % 2 === 0 && i > 0 && i < 10) {
      ctx.fillStyle = INK;
      ctx.font = "800 15px Trebuchet MS, sans-serif";
      const shown = compass ? String(Math.round((lo + (hi - lo) * i / 10) % 360))
        : String(Math.round(lo + (hi - lo) * i / 10));
      ctx.fillText(shown, cx + Math.cos(a) * (r - 27), cy + Math.sin(a) * (r - 27) + 5);
    }
  }
  const frac = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = "#e8503a"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * 14, cy - Math.sin(na) * 14);
  ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16));
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.font = "900 14px Trebuchet MS, sans-serif";
  ctx.fillText(label, cx, cy + r * 0.66);
  ctx.font = "900 24px Trebuchet MS, sans-serif";
  ctx.fillStyle = colour === "#ffb02e" ? "#b35c00" : INK;
  ctx.fillText(String(Math.round(value)), cx, cy + r * 0.4);
}

function drawAttitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = "#57b6e8";
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = "#1493b8";
  ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r * 1.5, pitchPx - 2, r * 3, 4);
  ctx.restore();
  ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 13, cy); ctx.lineTo(cx, cy + 10);
  ctx.lineTo(cx + 13, cy); ctx.lineTo(cx + 42, cy);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", cx, cy + r * 0.62);
}

function miniDial(ctx, cx, cy, r, label, frac, colour, override) {
  ctx.fillStyle = "#0d2431";
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,215,94,0.8)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, Math.PI * 0.75, Math.PI * 0.75 + Math.max(0.02, Math.min(1, frac)) * Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 19px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(override || Math.round(frac * 100) + "%", cx, cy + 4);
  ctx.fillStyle = "#ffd75e";
  ctx.font = "800 13px Trebuchet MS, sans-serif";
  ctx.fillText(label, cx, cy + 24);
}
