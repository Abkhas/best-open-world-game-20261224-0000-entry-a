// parcel-carry.js — the 12 parcels: picked up at the Atlas Dock store (they
// ride visibly on the ferryman's back, up to 3), handed over village to
// village. Each delivery lights the beacon brighter and the villagers
// bucket-chain the parcels ashore. A flooded village's parcels are lost.
'use strict';
window.LW = window.LW || {};

LW.TOTAL_PARCELS = 12;
LW.MAX_CARRY = 3;

// The delivery list: which village each of the 12 parcels is addressed to.
LW.parcelAddressList = function parcelAddressList() {
  const list = [];
  for (const v of LW.VILLAGES) for (let i = 0; i < v.parcels; i++) list.push(v.id);
  return list; // 2+2+3+2+2+1 = 12
};
LW.pickUpParcelsAtStore = function pickUpParcelsAtStore(state) {
  let took = 0;
  while (state.carrying.length < LW.MAX_CARRY && state.parcelsAtStore.length > 0) {
    state.carrying.push(state.parcelsAtStore.shift());
    took++;
  }
  return took;
};
// Hand over every parcel addressed to this village. Returns how many landed.
LW.deliverParcelsToVillage = function deliverParcelsToVillage(state, villageId) {
  const before = state.carrying.length;
  state.carrying = state.carrying.filter(function (id) { return id !== villageId; });
  const landed = before - state.carrying.length;
  if (landed > 0) {
    state.delivered += landed;
    state.villages[villageId].deliveredHere += landed;
    state.villages[villageId].justDeliveredAt = state.t;
  }
  return landed;
};
LW.parcelsWaitingFor = function parcelsWaitingFor(state, villageId) {
  return state.carrying.filter(function (id) { return id === villageId; }).length;
};
// Next task line, read off the parcels on his back.
LW.nextParcelTask = function nextParcelTask(state) {
  if (state.carrying.length > 0) {
    const v = LW.villageById(state.carrying[0]);
    return 'Deliver to ' + v.name + ' (' + LW.parcelsWaitingFor(state, v.id) + ' aboard)';
  }
  if (state.parcelsAtStore.length > 0) return 'Pick up parcels at the Atlas Dock store';
  return 'Every parcel is moving — ink villages before they grey';
};
