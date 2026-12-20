// flight-model.js — how the seaplane flies: throttle, bank, stall, splash.
// Arcade-honest: energy trades speed for height, thermals add, drag takes.

import { islandHeightAt } from "./terrain-world.js";
import { thermalLiftAt } from "./weather-thermals.js";

export function makePlaneState(route, spec) {
  return {
    x: route.start[0], z: route.start[1], y: 340,
    heading: (route.heading * Math.PI) / 180,
    pitch: 0, bank: 0, speed: spec.cruise * 0.92, vspeed: 0,
    throttle: 0.72, engineOn: true,
    fuel: spec.fuel, hull: spec.hull,
    grounded: false, crashed: false, splashCooldown: 0,
  };
}

export function applyRefits(spec, ownedRefits, refitTable) {
  const out = { ...spec, siphon: 0, splash: 1 };
  for (const refit of refitTable) {
    if (!ownedRefits.includes(refit.slot + refit.tier)) continue;
    const a = refit.apply;
    if (a.climb) out.climb *= a.climb;
    if (a.cruise) out.cruise *= a.cruise;
    if (a.glide) out.glide *= a.glide;
    if (a.fuel) out.fuel *= a.fuel;
    if (a.hull) out.hull += a.hull;
    if (a.siphon) out.siphon = 1;
    if (a.splash) out.splash = Math.min(out.splash, a.splash);
  }
  return out;
}

// input: { pitch: -1..1, roll: -1..1, throttleDelta, cutEngine }
export function stepFlight(plane, spec, input, wind, thermals, dt, time, recorder) {
  if (plane.crashed) return { lift: 0, events: [] };
  const events = [];

  if (input.cutEngine) {
    plane.engineOn = !plane.engineOn;
    events.push(plane.engineOn ? "engine-on" : "engine-off");
  }
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (!plane.engineOn || plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 1.4);

  // Bank answers first, turn follows bank: discipline, not twitch.
  const targetBank = input.roll * 0.92;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 3.4);
  const turnRate = Math.sin(plane.bank) * spec.turn * clamp(plane.speed / spec.cruise, 0.45, 1.25);
  plane.heading += turnRate * dt;

  const targetPitch = input.pitch * 0.42;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.6);

  // Energy: engine adds, pitch trades height for speed, drag and turning bleed.
  const thrust = plane.engineOn && plane.fuel > 0 ? plane.throttle * 1.7 : 0;
  const gravityTrade = -Math.sin(plane.pitch) * 5.2;
  const drag = (plane.speed - spec.cruise * 0.8) * 0.06
    + Math.abs(Math.sin(plane.bank)) * 0.9
    + (plane.engineOn ? 0 : 0.2);
  plane.speed = clamp(plane.speed + (thrust + gravityTrade - drag) * dt, 9, spec.cruise * 1.45);

  const stalled = plane.speed < spec.stall;
  const { lift, inside } = thermalLiftAt(thermals, plane.x, plane.y, plane.z, time);
  let climb = Math.sin(plane.pitch) * plane.speed * 0.34 + lift;
  if (plane.engineOn && plane.fuel > 0) climb += (plane.throttle - 0.45) * spec.climb;
  climb -= plane.speed / spec.glide * 0.38; // the glide sink every pilot budgets
  if (stalled) {
    climb -= (spec.stall - plane.speed) * 0.85;
    plane.pitch -= dt * 0.5; // nose drops: recover by easing off, classic
    if (!recorder.stallWarned) { events.push("stall"); recorder.stallWarned = true; }
  } else recorder.stallWarned = false;

  plane.vspeed += (climb - plane.vspeed) * Math.min(1, dt * 2.2);
  plane.y += plane.vspeed * dt;

  // Wind pushes the ground track; gusts roll the wings a little.
  const fromRad = (wind.from * Math.PI) / 180;
  const gust = Math.sin(time * 1.9) * wind.gust + Math.sin(time * 4.7) * wind.gust * 0.4;
  const windX = -Math.sin(fromRad) * (wind.speed + gust);
  const windZ = -Math.cos(fromRad) * (wind.speed + gust);
  plane.x += (Math.sin(plane.heading) * plane.speed + windX) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed + windZ) * dt;
  plane.x = clamp(plane.x, -5200, 5200);
  plane.z = clamp(plane.z, -5200, 5200);
  plane.y = Math.min(plane.y, 1900);

  if (plane.engineOn && plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.34);
    if (plane.fuel === 0) events.push("fuel-empty");
  }
  if (spec.siphon && lift > 2 && !plane.engineOn) {
    plane.fuel = Math.min(spec.fuel, plane.fuel + dt * 0.22);
  }

  recorder.maxAlt = Math.max(recorder.maxAlt, plane.y);
  if (lift > 0.4) {
    recorder.thermalGain += lift * dt;
    if (!plane.engineOn) recorder.silentGain += lift * dt;
  }
  recorder.insideThermal = inside ? inside.id : null;
  recorder.lift = lift;
  recorder.stalled = stalled;

  // Ground contact: water, strip and hillside each read differently.
  const ground = islandHeightAt(plane.x, plane.z);
  const floor = Math.max(0, ground);
  plane.splashCooldown = Math.max(0, plane.splashCooldown - dt);
  if (plane.y <= floor + 1.5) {
    plane.y = floor + 1.5;
    const sink = -plane.vspeed;
    const level = Math.abs(plane.bank) < 0.28;
    if (sink > 7.5 || plane.speed > spec.cruise * 1.15 || !level && sink > 4) {
      const damage = Math.round((sink * 7 + Math.abs(plane.bank) * 40) * (spec.splash || 1));
      plane.hull -= damage;
      events.push(plane.hull <= 0 ? "crashed" : "hard-splash");
      if (plane.hull <= 0) { plane.crashed = true; plane.hull = 0; }
      plane.vspeed = Math.abs(plane.vspeed) * 0.25; // bounce off, learn fast
      plane.y += 6;
    } else if (plane.speed < spec.stall + 6) {
      plane.grounded = true;
      events.push(ground > 6 ? "landed-land" : "landed-water");
      plane.vspeed = 0;
      plane.speed = Math.max(0, plane.speed - dt * 14);
    } else {
      // Fast but flat: skip across the water like the name promises.
      if (plane.splashCooldown === 0) { events.push("skip"); plane.splashCooldown = 0.8; }
      plane.vspeed = 2.2;
      plane.speed *= 0.94;
    }
  } else {
    plane.grounded = false;
  }
  return { lift, events };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function headingDegrees(plane) {
  const deg = ((plane.heading * 180) / Math.PI) % 360;
  return Math.round((deg + 360) % 360);
}

export function compassPoint(deg) {
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return pts[Math.round(deg / 45) % 8];
}
