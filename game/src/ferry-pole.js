// ferry-pole.js — hand-poling the ferry along the long channels: the slow,
// ink-free way across. Board at a village jetty with E, then the ferryman
// poles (lean, plant, push, wake) while the tide clock keeps running — the
// far village may grey before you land. Parcels ride on his back either way.
'use strict';
window.LW = window.LW || {};

LW.boardFerry = function boardFerry(state, route, fromId) {
  if (route.kind !== 'ferry' || state.ferry) return null;
  state.ferry = { routeId: route.id, fromId: fromId, progress: 0, polePhase: 0 };
  return state.ferry;
};
// Pole one stroke-frame: progress along the channel, wake ripples behind.
LW.poleFerryStroke = function poleFerryStroke(state, dt, effort) {
  const f = state.ferry;
  if (!f) return null;
  const route = LW.routeById(f.routeId);
  const speed = (effort ? 1.35 : 0.8) / route.seconds; // holding W poles harder
  f.progress = Math.min(1, f.progress + speed * dt * 2.2);
  f.polePhase += dt * (effort ? 2.6 : 1.7);
  const t = f.fromId === route.b ? 1 - f.progress : f.progress;
  const p = LW.routePoint(route, t);
  state.player.x = p.x; state.player.z = p.z;
  state.player.lean = Math.sin(f.polePhase) * 0.35;
  if (f.progress >= 1) {
    const farId = route.a === f.fromId ? route.b : route.a;
    state.ferry = null;
    state.player.lean = 0;
    return { type: 'ferry-landed', route: route, village: LW.villageById(farId) };
  }
  return null;
};
LW.ferryWakeRipples = function ferryWakeRipples(state, now) {
  const ripples = [];
  if (!state.ferry) return ripples;
  for (let i = 0; i < 5; i++) {
    ripples.push({ age: ((now * 0.7 + i * 0.2) % 1), radius: 0.6 + i * 0.55 });
  }
  return ripples;
};
