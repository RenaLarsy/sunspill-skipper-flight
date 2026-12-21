// flight.js — sortie state and physics: pitch, bank, throttle, engine-off
// gliding in thermals, ring threading with combo chains, parcel drop and
// the splashdown that ends every mail run.
"use strict";

SS.newSortie = function (sel) {
  const route = SS.ROUTES[sel.route], wind = SS.WINDS[sel.wind], planeDef = SS.PLANES[sel.plane];
  const world = SS.buildWorld(route);
  const plane = {
    x: world.start.x, y: world.start.y, z: world.start.z,
    heading: world.start.heading, pitch: 0, bank: 0,
    speed: 34, throttle: 0.62, engineOn: true,
    top: planeDef.top, climb: planeDef.climb, turn: planeDef.turn,
    fuel: planeDef.fuel, fuelMax: planeDef.fuel,
    hull: planeDef.hull, hullMax: planeDef.hull,
    thermalBoost: 1, ringBonus: 1, scoreBoost: 1, splashSoft: 1,
    paint: planeDef.paint, trim: planeDef.trim, name: planeDef.name,
    vy: 0, lift: 0, onWater: false,
  };
  sel.refits.forEach(i => SS.REFITS[i].apply(plane));
  return {
    sel, route, wind, world, plane,
    mission: SS.MISSIONS[sel.route % SS.MISSIONS.length],
    phase: "flying", // flying | landed | crashed
    seconds: 0, score: 0, combo: 0, bestCombo: 0,
    ringsHit: 0, ringsTotal: world.rings.length, nextRing: 0,
    glideSeconds: 0, thermalSeconds: 0, fuelSaved: 0,
    parcel: { state: "aboard", x: 0, y: 0, z: 0, vy: 0 }, parcelHit: false,
    landed: false, splashRate: 0, message: "", messageT: 0,
    spray: [], wake: [],
  };
};

SS.say = function (s, text) { s.message = text; s.messageT = 3.2; };

// One physics step. input: {pitch, bank, throttleDelta, engineToggle, drop}
SS.stepFlight = function (s, input, dt) {
  const p = s.plane;
  if (s.phase !== "flying") { SS.stepSpray(s, dt); return; }
  s.seconds += dt;
  if (s.messageT > 0) s.messageT -= dt;

  if (input.engineToggle) {
    p.engineOn = !p.engineOn;
    SS.say(s, p.engineOn ? "Engine on" : "Engine off — ride the thermals, save fuel");
  }
  p.throttle = SS.clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  p.pitch = SS.clamp(p.pitch + input.pitch * dt * 0.85, -0.62, 0.62);
  if (!input.pitch) p.pitch = SS.lerp(p.pitch, 0, dt * 0.7);
  p.bank = SS.clamp(p.bank + input.bank * dt * 1.9, -1.05, 1.05);
  if (!input.bank) p.bank = SS.lerp(p.bank, 0, dt * 1.6);
  p.heading += Math.sin(p.bank) * 0.62 * p.turn * dt * (34 / Math.max(16, p.speed));

  // Speed: throttle pushes toward top speed, pitch trades speed for height,
  // engine-off gliding bleeds speed slowly — thermals are the free fuel.
  const target = p.engineOn && p.fuel > 0 ? 14 + p.throttle * (p.top - 14) : 0;
  p.speed += (target - p.speed) * dt * (p.engineOn ? 0.45 : 0.10);
  p.speed -= Math.sin(p.pitch) * 16 * dt;
  p.speed = SS.clamp(p.speed, 9, p.top * 1.18);

  if (p.engineOn && p.fuel > 0) p.fuel = Math.max(0, p.fuel - dt * (0.55 + p.throttle * 1.15));
  else { s.glideSeconds += dt; s.fuelSaved += dt * 1.1; }

  const lift = SS.thermalAt(s.world, p.x, p.y, p.z) * s.wind.thermal * p.thermalBoost;
  p.lift = lift;
  if (lift > 0.8) {
    s.thermalSeconds += dt;
    if (!p.engineOn && Math.random() < dt * 0.5) SS.Audio.thermal();
  }
  const stall = p.speed < 17 ? (17 - p.speed) * 0.55 : 0;
  p.vy = Math.sin(p.pitch) * p.speed * 0.52 * p.climb - 2.1 - stall + lift;

  const gust = Math.sin(s.seconds * 1.7 + p.z * 0.01) * s.wind.gust;
  p.x += (Math.sin(p.heading) * p.speed + s.wind.drift + gust) * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.y += p.vy * dt;
  p.y = Math.min(p.y, 230);
  p.x = SS.clamp(p.x, -1250, 1250);
  p.z = Math.max(p.z, -260);

  SS.checkRings(s);
  SS.stepParcel(s, input, dt);
  SS.checkSurface(s, dt);
  SS.stepSpray(s, dt);
};

SS.checkRings = function (s) {
  const p = s.plane, ring = s.world.rings[s.nextRing];
  if (!ring) return;
  const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < ring.r * p.ringBonus) {
    ring.hit = true; s.ringsHit++; s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    const centred = 1 - d / (ring.r * p.ringBonus);
    const pts = Math.round((300 + centred * 300) * (1 + (s.combo - 1) * 0.35) * p.scoreBoost);
    s.score += pts; s.nextRing++;
    SS.Audio.ring(s.combo);
    SS.say(s, "Ring " + s.ringsHit + "/" + s.ringsTotal + "  +" + pts +
      (s.combo > 1 ? "  combo x" + s.combo : ""));
    SS.burst(s, ring.x, ring.y, ring.z, "#ffd166", 26);
  } else if (p.z > ring.z + 130 && Math.abs(p.heading) < 1.4) {
    ring.missed = true; s.nextRing++;
    if (s.combo > 0) SS.say(s, "Ring missed — combo lost");
    s.combo = 0; SS.Audio.miss();
  }
};

SS.stepParcel = function (s, input, dt) {
  const par = s.parcel, p = s.plane;
  if (input.drop && par.state === "aboard") {
    par.state = "falling"; par.x = p.x; par.y = p.y - 2; par.z = p.z; par.vy = 0;
    par.vx = Math.sin(p.heading) * p.speed * 0.8;
    par.vz = Math.cos(p.heading) * p.speed * 0.8;
    SS.say(s, "Parcel away!");
  }
  if (par.state === "falling") {
    par.vy -= 22 * dt; par.y += par.vy * dt;
    par.x += par.vx * dt; par.z += par.vz * dt;
    if (par.y <= 1) {
      par.state = "down";
      const d = Math.sqrt(SS.dist2(par.x, par.z, s.world.buoy.x, s.world.buoy.z));
      if (d < 55) {
        s.parcelHit = true; s.score += 900;
        SS.say(s, "Parcel on the buoy! +900"); SS.Audio.thunk();
        SS.burst(s, par.x, 4, par.z, "#ff8fa3", 30);
      } else { SS.say(s, "Parcel splashed " + Math.round(d) + " m from the buoy"); SS.Audio.splash(false); }
    }
  }
};

SS.checkSurface = function (s, dt) {
  const p = s.plane;
  const land = SS.landHeightAt(s.world, p.x, p.z);
  const floor = Math.max(0, land);
  if (p.y > floor + 1.2) return;
  p.y = floor + 1.2;
  if (land > 2.5) { // scraped an island: bounce off with hull damage
    p.hull -= 14 * p.splashSoft; p.pitch = 0.28; p.y += 6;
    SS.Audio.thunk(); SS.say(s, "Island scrape! Hull " + Math.max(0, Math.round(p.hull)));
    if (p.hull <= 0) SS.finishSortie(s, false);
    return;
  }
  // Water contact: gentle + slow = splashdown; anything else is a hard arrival.
  const hard = p.vy < -7.5 || p.speed > 46 || Math.abs(p.bank) > 0.55;
  s.splashRate = Math.abs(p.vy);
  SS.Audio.splash(hard);
  SS.burst(s, p.x, 2, p.z, "#ffffff", hard ? 60 : 36);
  if (hard) p.hull -= 26 * p.splashSoft;
  const dLand = Math.sqrt(SS.dist2(p.x, p.z, s.world.landing.x, s.world.landing.z));
  const allRings = s.nextRing >= s.ringsTotal;
  if (p.hull <= 0) { SS.finishSortie(s, false); return; }
  if (allRings && dLand < s.world.landing.r) { SS.finishSortie(s, true); return; }
  if (allRings && dLand >= s.world.landing.r) {
    SS.say(s, "Down safely — but the jetty lane is " + Math.round(dLand) + " m away. Throttle up and hop over!");
  } else {
    SS.say(s, hard ? "Hard splash! Hull " + Math.round(p.hull) + " — climb away and keep threading rings"
                   : "Touch-and-go! Rings still waiting ahead");
  }
  p.pitch = 0.3; p.speed = Math.max(p.speed, 30); p.y += 5;
};

SS.finishSortie = function (s, landed) {
  s.phase = landed ? "landed" : "crashed";
  s.landed = landed;
  if (landed) {
    const timeBonus = Math.max(0, Math.round((s.route.par - s.seconds) * 12));
    const fuelBonus = Math.round(s.plane.fuel * 9 + s.fuelSaved * 6);
    const hullBonus = Math.round(s.plane.hull * 4);
    s.breakdown = [
      ["Rings " + s.ringsHit + "/" + s.ringsTotal, s.score],
      ["Time bonus (par " + s.route.par + " s)", timeBonus],
      ["Fuel left + glide saved", fuelBonus],
      ["Hull intact", hullBonus],
    ];
    s.score += timeBonus + fuelBonus + hullBonus;
    SS.Audio.fanfare();
  } else {
    s.breakdown = [["Rings " + s.ringsHit + "/" + s.ringsTotal, s.score]];
  }
  s.parScore = s.ringsTotal * 620 + 1600;
  s.grade = SS.gradeFor(s.score, s.parScore);
  s.feats = SS.FEATS.filter(f => f.test({
    ringsHit: s.ringsHit, ringsTotal: s.ringsTotal, bestCombo: s.bestCombo,
    glideSeconds: s.glideSeconds, thermalSeconds: s.thermalSeconds,
    parcelHit: s.parcelHit, landed: s.landed, splashRate: s.splashRate,
    seconds: s.seconds, par: s.route.par, fuelLeft: s.plane.fuel,
  }));
};

SS.burst = function (s, x, y, z, colour, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 13;
    s.spray.push({ x, y, z, vx: Math.cos(a) * v, vy: 3 + Math.random() * 9,
      vz: Math.sin(a) * v, life: 0.9 + Math.random() * 0.7, colour });
  }
};
SS.stepSpray = function (s, dt) {
  for (const q of s.spray) {
    q.life -= dt; q.vy -= 17 * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.y < 0.4) q.y = 0.4;
  }
  s.spray = s.spray.filter(q => q.life > 0);
};
