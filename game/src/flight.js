// Flight model: throttle, pitch, bank, stall, glide, thermals, wind drift,
// fuel burn, hull damage and splashdowns. Engine-off thermal climbing is the
// heart of the game: cut the throttle in a thermal and the lagoon lifts you.
import { groundHeight, thermalLift } from './world.js';

export function newPlaneState(stats) {
  return {
    x: 0, y: 420, alt: 0, heading: -90, speed: 0, vspeed: 0,
    pitch: 0, bank: 0, throttle: 0, engineOn: true,
    fuel: stats.tank, hull: stats.hull, onWater: true, grounded: true,
    stalled: false, crashed: false, splashTimer: 0,
  };
}

// input: {pitch:-1..1, roll:-1..1, throttleDelta, toggleEngine}
export function stepFlight(p, stats, wind, world, input, dt) {
  const events = [];
  if (input.toggleEngine) {
    p.engineOn = !p.engineOn;
    events.push(p.engineOn ? 'engine-on' : 'engine-off');
  }
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) { p.throttle = 0; if (p.engineOn) { p.engineOn = false; events.push('fuel-empty'); } }

  const authority = clamp(p.speed / 38, 0.25, 1); // controls answer at every speed, softer slow
  p.bank = approach(p.bank, input.roll * 62, dt * 130 * authority);
  p.pitch = approach(p.pitch, input.pitch * 24, dt * 70 * authority);
  const turnRate = Math.tan(p.bank * Math.PI / 180) * 26 * stats.turn * authority;
  p.heading = normDeg(p.heading + turnRate * dt);

  // Energy model: speed settles toward a throttle equilibrium, pitch trades
  // height for speed, bank bleeds a little. Engine off, she glides at ~36.
  const equilibrium = p.engineOn ? stats.cruise * (0.28 + 0.88 * p.throttle) : 36;
  const settle = p.engineOn ? 0.32 : 0.1;
  p.speed += (equilibrium - p.speed) * settle * dt;
  p.speed += -Math.sin(p.pitch * Math.PI / 180) * 17 * dt;
  p.speed -= Math.abs(p.bank) * 0.012 * dt * p.speed * 0.1;
  p.speed = clamp(p.speed, 0, stats.cruise * 1.65);

  if (p.engineOn && p.throttle > 0.02) p.fuel = Math.max(0, p.fuel - dt * (0.1 + p.throttle * 0.34));

  const { lift, id } = thermalLift(world, p.x, p.y, p.alt);
  p.thermalId = lift > 0.6 ? id : -1;
  p.thermalLift = lift * stats.lift;

  const sink = p.speed > 1 ? (p.speed / stats.glide) * 0.78 : 0;
  const climbPower = p.engineOn ? p.throttle * stats.climb : 0;
  p.stalled = !p.onWater && p.speed < stats.stall && p.alt > 2;
  let targetV = Math.sin(p.pitch * Math.PI / 180) * p.speed * 0.62
    + climbPower * 0.55 - sink + p.thermalLift;
  if (p.stalled) targetV = Math.min(targetV, -7);
  if (p.grounded && p.speed < stats.stall * 1.1) targetV = Math.min(targetV, 0); // no lift until flying speed
  p.vspeed = approach(p.vspeed, targetV, dt * 14);

  const rad = p.heading * Math.PI / 180;
  const windRad = wind.dir * Math.PI / 180;
  p.x += (Math.cos(rad) * p.speed + Math.cos(windRad) * wind.speed) * dt;
  p.y += (Math.sin(rad) * p.speed + Math.sin(windRad) * wind.speed) * dt;
  p.alt += p.vspeed * dt;

  const ground = groundHeight(world, p.x, p.y);
  const floor = Math.max(0, ground);
  p.agl = p.alt - floor;
  if (p.alt <= floor + 0.01) {
    p.alt = floor;
    if (!p.grounded) { events.push(...touchdown(p, stats, wind, ground)); p.grounded = true; }
    p.onWater = ground < 2;
    if (p.vspeed < 0) p.vspeed = 0;
    // Water drag / rolling resistance; takeoff needs speed and pitch.
    p.speed = Math.max(0, p.speed - dt * (p.onWater ? 3.5 : 16));
    if (p.onWater && p.speed > stats.stall * 1.15 && p.pitch > 4) {
      p.onWater = false; p.grounded = false; p.alt = floor + 1; events.push('takeoff');
    }
  } else if (p.agl > 3) {
    if (p.grounded && p.speed > stats.stall) events.push('takeoff');
    p.onWater = false; p.grounded = false;
  }
  return events;
}

function touchdown(p, stats, wind, ground) {
  const events = [];
  const sink = -Math.min(0, p.vspeed);
  const rough = 1 + wind.sea * 0.8;
  if (ground >= 2) { // hit land: always ugly, sometimes fatal
    const dmg = (18 + sink * 9 + Math.max(0, p.speed - 30)) * stats.splash;
    p.hull -= dmg; events.push('land-hit');
  } else {
    const dmg = Math.max(0, (sink - 2.2) * 7 + Math.max(0, p.speed - 62) * 0.7) * rough * stats.splash;
    p.hull -= dmg;
    events.push(sink < 1 ? 'feather-splash' : dmg > 12 ? 'hard-splash' : 'splashdown');
  }
  p.splashTimer = 1.2;
  if (p.hull <= 0) { p.hull = 0; p.crashed = true; events.push('crashed'); }
  return events;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function approach(v, target, step) {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}
export function normDeg(d) { return ((d % 360) + 360) % 360; }
export function headingLabel(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(normDeg(deg + 90) / 45) % 8];
}
export function bearingTo(p, tx, ty) {
  return normDeg(Math.atan2(ty - p.y, tx - p.x) * 180 / Math.PI);
}
