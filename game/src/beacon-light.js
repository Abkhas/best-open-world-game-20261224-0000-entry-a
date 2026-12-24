// beacon-light.js — village beacons: lit and smoking over inked-open
// villages (villagers waiting below), dark over grey cut-off ones. The
// beacon is the in-world proof of the inked state, readable across the valley.
'use strict';
window.LW = window.LW || {};

LW.beaconIsLit = function beaconIsLit(state, villageId) {
  const v = state.villages[villageId];
  return v.inked && !v.flooded;
};
// Flame flicker + smoke puffs rising and bending with the wind.
LW.beaconFlameAndSmoke = function beaconFlameAndSmoke(state, village) {
  const lit = LW.beaconIsLit(state, village.id);
  const puffs = [];
  if (lit) {
    for (let i = 0; i < 4; i++) {
      const age = (state.t * 0.22 + i * 0.25) % 1;
      puffs.push({ age: age, drift: age * 3.2 * LW.windGustAt(state.t, village.x, village.z) });
    }
  }
  return { lit: lit, flicker: lit ? 0.85 + 0.3 * Math.sin(state.t * 11 + village.x) : 0, puffs: puffs };
};
// A delivery flares the beacon: the moment the village answers.
LW.beaconDeliveryFlare = function beaconDeliveryFlare(state, villageId) {
  const at = state.villages[villageId].justDeliveredAt;
  if (at === undefined) return 0;
  return Math.max(0, 1 - (state.t - at) / 2.5);
};
