// missions.js — five kinds of goal, one honest objective tracker.
// Rings, cargo, strip, climb and photo sorties all end with a gentle splash.

import { ISLANDS, LANDMARKS, project, stripGeometry } from "./terrain-world.js";
import { roundRect } from "./weather-thermals.js";

export function buildMission(route) {
  const m = {
    route, kind: route.kind, done: false, failed: false,
    ringIndex: 0, ringsHit: 0, photosTaken: [], crate: null, crateDropped: false,
    dropError: null, banner: "", bannerUntil: 0, score: 0,
  };
  if (route.kind === "photo") m.photoQueue = [...route.photos];
  return m;
}

export function currentObjective(mission, plane) {
  const r = mission.route;
  if (mission.kind === "rings" && mission.ringIndex < r.rings.length) {
    const [x, z, y] = r.rings[mission.ringIndex];
    return { x, z, y, label: "Ring " + (mission.ringIndex + 1) + " of " + r.rings.length, kind: "ring" };
  }
  if (mission.kind === "cargo" && !(mission.crate && mission.crate.y <= 0)) {
    return { x: r.drop[0], z: r.drop[1], y: 0, kind: "drop",
      label: mission.crateDropped ? "Watch the crate drift to the buoy" : "Drop crate in the buoy circle" };
  }
  if (mission.kind === "strip") {
    const isl = ISLANDS.find((i) => i.id === r.strip);
    const g = stripGeometry(isl);
    return { x: g.cx, z: g.cz, y: g.alt, label: "Land on the " + isl.name + " strip", kind: "strip" };
  }
  if (mission.kind === "climb" && plane.y < r.targetAlt) {
    return { x: plane.x, z: plane.z, y: r.targetAlt, label: "Climb to " + r.targetAlt + " m in thermals", kind: "climb" };
  }
  if (mission.kind === "photo" && mission.photoQueue.length) {
    const lm = LANDMARKS[mission.photoQueue[0]];
    return { x: lm.x, z: lm.z, y: lm.y, label: "Photograph " + lm.name + " (Space, close)", kind: "photo" };
  }
  return { x: r.finish[0], z: r.finish[1], y: 0, label: "Splash down gently to finish", kind: "finish" };
}

export function stepMission(mission, plane, action, time, recorder) {
  const events = [];
  const r = mission.route;
  if (mission.done || mission.failed) return events;

  if (mission.kind === "rings" && mission.ringIndex < r.rings.length) {
    const [x, z, y] = r.rings[mission.ringIndex];
    const d = Math.hypot(plane.x - x, plane.z - z);
    if (d < 95 && Math.abs(plane.y - y) < 85) {
      mission.ringIndex++; mission.ringsHit++;
      mission.score += 120;
      events.push("ring");
      say(mission, "Ring threaded! +" + "120", time);
    }
  }

  if (mission.kind === "cargo") {
    if (action && !mission.crateDropped) {
      mission.crateDropped = true;
      mission.crate = { x: plane.x, z: plane.z, y: plane.y, vx: Math.sin(plane.heading) * plane.speed, vz: Math.cos(plane.heading) * plane.speed, vy: plane.vspeed };
      events.push("crate-away");
      say(mission, "Crate away!", time);
    }
    if (mission.crate && mission.crate.y > 0) {
      const c = mission.crate;
      c.vy -= 9.8 * 0.016; c.x += c.vx * 0.016; c.z += c.vz * 0.016; c.y += c.vy * 0.016;
      c.vx *= 0.985; c.vz *= 0.985; // little parachute, big mercy
      if (c.y <= 0) {
        c.y = 0;
        mission.dropError = Math.round(Math.hypot(c.x - r.drop[0], c.z - r.drop[1]));
        const pts = Math.max(0, 300 - mission.dropError);
        mission.score += pts;
        events.push("crate-splash");
        say(mission, "Crate splashed " + mission.dropError + " m from the buoy (+" + pts + ")", time);
      }
    }
  }

  if (mission.kind === "photo" && mission.photoQueue.length) {
    const lm = LANDMARKS[mission.photoQueue[0]];
    const d = Math.hypot(plane.x - lm.x, plane.z - lm.z, plane.y - lm.y);
    if (action) {
      if (d < 620) {
        mission.photosTaken.push(mission.photoQueue.shift());
        mission.score += 160;
        events.push("photo");
        say(mission, "Postcard snapped: " + lm.name + " (+160)", time);
      } else {
        events.push("photo-far");
        say(mission, "Too far for a postcard — get within 620 m", time);
      }
    }
  }

  if (mission.kind === "climb" && plane.y >= r.targetAlt && !mission.climbDone) {
    mission.climbDone = true;
    mission.score += 260;
    events.push("climb-done");
    say(mission, r.targetAlt + " m! The sun did that. (+260)", time);
  }

  recorder.ringsHit = mission.ringsHit;
  recorder.photosTaken = mission.photosTaken.length;
  recorder.dropError = mission.dropError;
  return events;
}

function say(mission, text, time) {
  mission.banner = text;
  mission.bannerUntil = time + 3.2;
}

// Has the sortie's goal been met, so a gentle landing completes it?
export function goalMet(mission, plane) {
  const r = mission.route;
  switch (mission.kind) {
    case "rings": return mission.ringIndex >= r.rings.length;
    case "cargo": return mission.crateDropped && mission.crate && mission.crate.y <= 0;
    case "strip": return true; // judged by where the wheels — floats — stop
    case "climb": return !!mission.climbDone;
    case "photo": return mission.photoQueue.length === 0;
    default: return false;
  }
}

export function drawMissionMarkers(ctx, W, H, cam, mission, plane, time) {
  const r = mission.route;
  if (mission.kind === "rings") {
    r.rings.forEach(([x, z, y], i) => {
      if (i < mission.ringIndex) return;
      drawRing(ctx, W, H, cam, x, y, z, i === mission.ringIndex, time);
    });
  }
  if (mission.kind === "cargo") drawBuoyCircle(ctx, W, H, cam, r.drop[0], r.drop[1], time);
  if (mission.crate) {
    const p = project(cam, W, H, mission.crate.x, mission.crate.y, mission.crate.z);
    if (p) {
      const s = Math.max(4, p.scale * 14);
      ctx.fillStyle = "#b5793a";
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.strokeStyle = "#7a4d1e"; ctx.lineWidth = 2;
      ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
      if (mission.crate.y > 4) {
        ctx.fillStyle = "#e8503a";
        ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.1, s * 0.85, Math.PI, 0); ctx.fill();
      }
    }
  }
  if (mission.kind === "photo" && mission.photoQueue.length) {
    const lm = LANDMARKS[mission.photoQueue[0]];
    const p = project(cam, W, H, lm.x, lm.y + 60, lm.z);
    if (p) drawTag(ctx, p.x, p.y, "PHOTO: " + lm.name, "#7a4fd0");
  }
  const obj = currentObjective(mission, plane);
  if (obj.kind === "finish") drawBuoyCircle(ctx, W, H, cam, obj.x, obj.z, time, "#2ec4a6");
}

export function drawRing(ctx, W, H, cam, x, y, z, isNext, time) {
  const p = project(cam, W, H, x, y, z);
  if (!p) return;
  const radius = Math.max(14, Math.min(300, p.scale * 78));
  const pulse = isNext ? 1 + Math.sin(time * 3.2) * 0.045 : 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse * 0.96);
  // Glow, gold body, bright core: readable as a target ring at any size.
  ctx.strokeStyle = isNext ? "rgba(255,176,46,0.35)" : "rgba(255,176,46,0.18)";
  ctx.lineWidth = radius * 0.34;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = isNext ? "#ffb02e" : "rgba(255,176,46,0.55)";
  ctx.lineWidth = Math.max(4, radius * 0.16);
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#fff3c4";
  ctx.lineWidth = Math.max(2, radius * 0.055);
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.93, 0, Math.PI * 2); ctx.stroke();
  // Four chevron studs so it never reads as a plain circle of UI.
  ctx.fillStyle = isNext ? "#e8503a" : "rgba(232,80,58,0.6)";
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * (isNext ? 0.5 : 0);
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(radius * 1.08, 0); ctx.lineTo(radius * 0.9, -radius * 0.11); ctx.lineTo(radius * 0.9, radius * 0.11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (isNext && p.depth < 6000) drawTag(ctx, p.x + radius + 74, p.y - radius * 0.55, "NEXT RING", "#b35c00");
}

function drawBuoyCircle(ctx, W, H, cam, x, z, time, colour) {
  const p = project(cam, W, H, x, 0, z);
  if (!p) return;
  const rw = Math.max(18, p.scale * 150), rh = rw * 0.2;
  ctx.strokeStyle = colour || "#e8503a";
  ctx.lineWidth = Math.max(3, p.scale * 8);
  ctx.setLineDash([Math.max(6, p.scale * 30), Math.max(4, p.scale * 18)]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rw, rh, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.15;
    const bx = p.x + Math.cos(a) * rw, by = p.y + Math.sin(a) * rh;
    ctx.fillStyle = i % 2 ? "#fffdf4" : (colour || "#e8503a");
    ctx.beginPath(); ctx.arc(bx, by, Math.max(3, p.scale * 9), 0, Math.PI * 2); ctx.fill();
  }
  if (p.depth < 6000) drawTag(ctx, p.x, p.y - rh - 30, colour ? "FINISH — SPLASH HERE" : "DROP ZONE", colour ? "#0b7a63" : "#b03020");
}

export function drawTag(ctx, x, y, text, colour) {
  ctx.font = "800 17px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = colour;
  roundRect(ctx, x - tw / 2 - 11, y - 19, tw + 22, 27, 13);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, x, y);
}
