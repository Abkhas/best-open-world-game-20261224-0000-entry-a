// mud-walking.js — movement with weight: mud sucks at boots on the open
// flat (slow, leaning, splash trail), inked causeway planks are fast and dry,
// and wading deepening water drags hardest. Where you laid ink, you move fast.
'use strict';
window.LW = window.LW || {};

// Terrain height: valley floor, channel carves, rising rim hills.
LW.groundHeight = function groundHeight(x, z) {
  let h = 1.15 + 0.25 * Math.sin(x * 0.05) * Math.cos(z * 0.04);
  // Grey-prone villages sit in tidal basins: water reaches their stilts first.
  for (const basin of [[32, 92], [-28, 102], [50, 36]]) {
    const d2 = (x - basin[0]) * (x - basin[0]) + (z - basin[1]) * (z - basin[1]);
    h -= 0.85 * Math.exp(-d2 / 180);
  }
  // Two tidal channels snaking north.
  const c1 = Math.abs(x - (12 * Math.sin(z * 0.045) + 20));
  const c2 = Math.abs(x - (-30 + 12 * Math.sin(z * 0.05 + 2)));
  h -= 1.5 * Math.exp(-(c1 * c1) / 55) + 1.3 * Math.exp(-(c2 * c2) / 45);
  // Rim hills east/west and the far north shore.
  const rim = Math.max(0, Math.abs(x) - 62) * 0.16 + Math.max(0, z - 128) * 0.14;
  return h + rim * rim * 0.35 + rim;
};
LW.waterDepthAt = function waterDepthAt(state, x, z) {
  return state.tide - LW.groundHeight(x, z);
};
// Speed multiplier + lean for the ground under the ferryman right now.
LW.mudWalkingFeel = function mudWalkingFeel(state, x, z) {
  if (LW.onInkedCauseway(state, x, z)) return { speed: 1.25, lean: 0.06, surface: 'causeway' };
  const depth = LW.waterDepthAt(state, x, z);
  if (depth > 0.75) return { speed: 0.38, lean: 0.3, surface: 'wading' };
  if (depth > 0.05) return { speed: 0.62, lean: 0.2, surface: 'shallows' };
  return { speed: 0.85, lean: 0.12, surface: 'mud' };
};
// Splash/wake particles kicked up behind the boots.
LW.mudSplashTrail = function mudSplashTrail(state) {
  const p = state.player;
  const out = [];
  if (!p.moving) return out;
  for (let i = 0; i < 6; i++) {
    const age = (state.t * 2.4 + i / 6) % 1;
    out.push({ x: p.x - Math.sin(p.facing) * age * 1.6, z: p.z - Math.cos(p.facing) * age * 1.6, age: age });
  }
  return out;
};
