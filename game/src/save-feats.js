// save-feats.js — shells, refits owned, sorties finished, feats earned.
// Kept in memory with a guarded localStorage mirror; never blocks play.

import { FEATS, sortieKey } from "./data-tables.js";

const SAVE_KEY = "sunspill-skipper-save-v1";

export function loadSave() {
  const fresh = { shells: 120, refits: [], finished: {}, feats: [], bestScore: 0 };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    return { ...fresh, ...parsed };
  } catch (err) {
    return fresh;
  }
}

export function storeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (err) {
    // Private mode or a locked-down host: the sortie still counts in memory.
  }
}

export function newRecorder() {
  return {
    maxAlt: 0, thermalGain: 0, silentGain: 0, ringsHit: 0, photosTaken: 0,
    dropError: null, lift: 0, insideThermal: null, stalled: false,
    stallWarned: false, landingSink: null, landingBank: null, startedAt: 0,
  };
}

// Grade the flight recorder against the 12 feats; returns newly earned ones.
export function awardFeats(save, recorder, context) {
  const earned = [];
  const has = (id) => save.feats.includes(id);
  const give = (id, condition) => {
    if (condition && !has(id)) { save.feats.push(id); earned.push(FEATS.find((f) => f.id === id)); }
  };
  give("first-splash", context.finished);
  give("engine-off", recorder.silentGain >= 300);
  give("ring-streak", recorder.ringsHit >= 5);
  give("bullseye", recorder.dropError !== null && recorder.dropError <= 40);
  give("greased", context.finished && recorder.landingSink !== null
    && recorder.landingSink <= 1.2 && Math.abs(recorder.landingBank || 0) < 0.12);
  give("dry-tank", context.finished && context.fuelFrac < 0.05);
  give("high-roller", recorder.maxAlt >= 1400);
  give("photo-finish", recorder.photosTaken >= 3);
  give("storm-petrel", context.finished && context.windId === "squall");
  give("gale-rider", context.finished && context.windId === "sirocco");
  give("untouched", context.finished && context.hullFrac >= 0.999);
  give("grand-tour", Object.keys(save.finished).length >= 12);
  return earned;
}

export function recordFinish(save, routeIdx, windIdx, planeIdx, score) {
  const key = sortieKey(routeIdx, windIdx, planeIdx);
  const prev = save.finished[key] || 0;
  if (score > prev) save.finished[key] = score;
  save.bestScore = Math.max(save.bestScore, score);
  return Object.keys(save.finished).length;
}

export function buyRefit(save, refit) {
  const key = refit.slot + refit.tier;
  if (save.refits.includes(key)) return "owned";
  const lowerOwned = refit.tier === 1 || save.refits.includes(refit.slot + (refit.tier - 1));
  if (!lowerOwned) return "locked";
  if (save.shells < refit.cost) return "poor";
  save.shells -= refit.cost;
  save.refits.push(key);
  storeSave(save);
  return "bought";
}
