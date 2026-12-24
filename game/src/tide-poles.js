// tide-poles.js — striped tide poles planted along the channels and mud
// routes: read the water against the stripes to judge a closing window.
// A pole whose red band is drowning marks a route about to flood.
'use strict';
window.LW = window.LW || {};

LW.TIDE_POLES = [
  { x:-24, z:22 }, { x:-14, z:34 }, { x:4, z:52 }, { x:16, z:70 },
  { x:34, z:48 }, { x:46, z:66 }, { x:28, z:88 }, { x:-34, z:76 },
  { x:-16, z:88 }, { x:58, z:22 }, { x:-52, z:44 }, { x:12, z:30 },
];
// How many stripes stand clear of the water (0 = route drowning).
LW.tidePoleStripesClear = function tidePoleStripesClear(state, pole) {
  const ground = LW.groundHeight(pole.x, pole.z);
  const clear = 2.2 - (state.tide - ground);
  return Math.max(0, Math.min(5, Math.floor(clear / 0.45)));
};
LW.tidePoleIsDrowning = function tidePoleIsDrowning(state, pole) {
  return LW.tidePoleStripesClear(state, pole) <= 1;
};
