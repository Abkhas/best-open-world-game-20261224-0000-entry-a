// tide-clock.js — the 8-minute tide: the clock that greys un-inked villages.
// The tide itself is only the clock; the inked state is the mutation. Water
// rises through the run, drowning un-inked mud routes and flooding any grey
// village whose window closes. Inked causeways stay raised above it.
'use strict';
window.LW = window.LW || {};

LW.RUN_SECONDS = 480; // 8-minute run

LW.tideHeightAt = function tideHeightAt(t) {
  // Metres of water over the mudflat datum: low at spawn, final tide at 8:00.
  const k = Math.max(0, Math.min(1, t / LW.RUN_SECONDS));
  return -0.55 + 1.9 * k * k * (3 - 2 * k);
};
LW.tideClockText = function tideClockText(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
// Seconds until a grey village floods (Infinity once inked or flooded).
LW.secondsToFlood = function secondsToFlood(state, village) {
  const v = state.villages[village.id];
  if (v.inked || v.flooded) return Infinity;
  return village.floodAt - state.t;
};
// The grey village in most danger right now — the giant TIDE number's target.
LW.mostThreatenedVillage = function mostThreatenedVillage(state) {
  let best = null, bestLeft = Infinity;
  for (const v of LW.VILLAGES) {
    const left = LW.secondsToFlood(state, v);
    if (left < bestLeft) { bestLeft = left; best = v; }
  }
  return best ? { village: best, secondsLeft: bestLeft } : null;
};
// Advance the tide: flood any grey village whose window has closed.
LW.advanceTideClock = function advanceTideClock(state, dt) {
  state.t += dt;
  state.tide = LW.tideHeightAt(state.t);
  const events = [];
  for (const v of LW.VILLAGES) {
    if (state.t >= v.floodAt && LW.greyVillageFlooded(state, v.id)) {
      events.push({ type: 'flooded', village: v });
    }
  }
  if (state.t >= LW.RUN_SECONDS && !state.finished) {
    state.finished = true;
    events.push({ type: 'final-tide' });
  }
  return events;
};
