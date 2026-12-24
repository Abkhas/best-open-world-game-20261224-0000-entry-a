// ink-causeways.js — INKING, the core verb: stake and raise a causeway across
// the mudflat and that route is inked onto the atlas permanently. The planks
// stay raised and walkable, the map line stays lit, and the village it reaches
// turns from grey cut-off to inked-open. Hold E at a junction: stakes, planks
// and the ink line grow metre by metre behind the ferryman's hammer.
'use strict';
window.LW = window.LW || {};

// Start inking a route from the end the ferryman stands at. Costs ink pots up
// front; the seconds are spent hammering, metre by metre.
LW.beginInkingCauseway = function beginInkingCauseway(state, route, fromId) {
  if (state.routes[route.id].inked || state.routes[route.id].progress > 0) return null;
  if (state.inkPots < route.inkPots) return null;
  state.inkPots -= route.inkPots;
  const job = { routeId: route.id, fromId: fromId, progress: 0.001 };
  state.routes[route.id].progress = 0.001;
  state.routes[route.id].fromId = fromId;
  return job;
};
// Hammer progress while E is held near the growing head of the causeway.
// Returns 'done' the metre the far village inks open.
LW.hammerCausewayMetres = function hammerCausewayMetres(state, dt) {
  const job = state.inking;
  if (!job) return null;
  const route = LW.routeById(job.routeId);
  job.progress = Math.min(1, job.progress + dt / route.seconds);
  state.routes[route.id].progress = job.progress;
  if (job.progress >= 1) {
    state.routes[route.id].inked = true;
    state.inking = null;
    const farId = route.a === job.fromId ? route.b : route.a;
    LW.inkVillageOpen(state, farId);
    return { type: 'causeway-inked', route: route, village: LW.villageById(farId) };
  }
  return null;
};
// Where the hammering head is, in world metres (for camera, stakes, signs).
LW.causewayHeadPoint = function causewayHeadPoint(state, route) {
  const r = state.routes[route.id];
  const p = r.fromId === route.b ? 1 - r.progress : r.progress;
  return LW.routePoint(route, p);
};
// Metres of plank already laid — the 20/40/60 m stakes read this.
LW.causewayMetresLaid = function causewayMetresLaid(state, route) {
  return Math.round(state.routes[route.id].progress * route.metres);
};
// Is this spot on a raised inked causeway? (Fast, dry walking above the tide.)
LW.onInkedCauseway = function onInkedCauseway(state, x, z) {
  for (const route of LW.ROUTES) {
    if (route.kind !== 'ink') continue;
    const r = state.routes[route.id];
    if (!r.inked && r.progress <= 0) continue;
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const laid = r.inked || (r.fromId === route.b ? t >= 1 - r.progress : t <= r.progress);
      if (!laid) continue;
      const p = LW.routePoint(route, t);
      if (Math.hypot(p.x - x, p.z - z) < 1.6) return route;
    }
  }
  return null;
};
