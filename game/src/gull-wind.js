// gull-wind.js — gulls and wind over the valley: flocks flee inland ahead of
// the rising tide (a readable warning), reeds bend with the gusts, and flags
// snap on inked beacons. Ambient motion that also tells the player the time.
'use strict';
window.LW = window.LW || {};

LW.makeGullFlock = function makeGullFlock(count) {
  const gulls = [];
  for (let i = 0; i < count; i++) {
    gulls.push({
      x: -60 + (i * 37) % 130, z: 10 + (i * 23) % 120, h: 9 + (i % 5) * 2.2,
      phase: i * 1.37, speed: 3.2 + (i % 4) * 0.7,
    });
  }
  return gulls;
};
// Gulls stream away from flooding water; wingbeat phase for the renderer.
LW.updateGullFlock = function updateGullFlock(state, dt) {
  const flee = state.tide > 0.4 ? 1 : 0.35;
  for (const g of state.gulls) {
    g.x += Math.sin(state.t * 0.11 + g.phase) * dt * 2;
    g.z += g.speed * flee * dt;
    g.phase += dt * 7;
    if (g.z > 150) { g.z = 2; g.x = -60 + Math.random() * 130; }
  }
};
LW.windGustAt = function windGustAt(t, x, z) {
  return 0.55 + 0.45 * Math.sin(t * 1.6 + x * 0.08 + z * 0.05);
};
LW.reedBendAngle = function reedBendAngle(t, x, z) {
  return 0.18 + 0.3 * LW.windGustAt(t, x, z);
};
