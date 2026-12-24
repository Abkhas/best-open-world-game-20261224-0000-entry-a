// villages.js — the 7 stilt villages and 9 named landmarks of the drowned valley.
// A village is inked-open (lit beacon, villagers waiting) or grey cut-off
// (beacon dark, tide at its stilts). Inking a causeway to it flips the state
// on the ground and on the atlas in the same moment; flooding greys it for good.
'use strict';
window.LW = window.LW || {};

// x: east metres, z: north metres. floodAt: seconds into the 8-minute run when
// an un-inked village floods. parcels: how many of the 12 parcels it waits for.
LW.VILLAGES = [
  { id:'dock',     name:'Atlas Dock',  x:-34, z:6,   inked:true,  floodAt:9999, parcels:0, houses:5, roof:'#b85c2e' },
  { id:'brine',    name:'Brinewick',   x:-46, z:54,  inked:true,  floodAt:9999, parcels:2, houses:6, roof:'#a84e28' },
  { id:'tern',     name:'Tern Hollow', x:-10, z:46,  inked:true,  floodAt:9999, parcels:2, houses:6, roof:'#c06a30' },
  { id:'mudlark',  name:'Mudlark Row', x:14,  z:94,  inked:false, floodAt:300,  parcels:3, houses:7, roof:'#b85c2e' },
  { id:'palefen',  name:'Pale Fen',    x:50,  z:36,  inked:false, floodAt:360,  parcels:2, houses:5, roof:'#9c4a26' },
  { id:'rook',     name:'Rookwater',   x:32,  z:92, inked:false, floodAt:420,  parcels:2, houses:7, roof:'#b85c2e' },
  { id:'highstilt',name:'High Stilt',  x:-28, z:102, inked:false, floodAt:450,  parcels:1, houses:5, roof:'#a84e28' },
];

LW.LANDMARKS = [
  { name:'Salt Needle',   x:66,  z:118, kind:'needle' },
  { name:'Gull Arch',     x:-62, z:92,  kind:'arch' },
  { name:'Reed Crown',    x:8,   z:122, kind:'crown' },
  { name:'Three Chimneys',x:-58, z:30,  kind:'chimneys' },
  { name:'Wreck Mast',    x:60,  z:70,  kind:'mast' },
  { name:'Tide Gate',     x:-20, z:86,  kind:'gate' },
  { name:'Heron Roost',   x:-44, z:126, kind:'heron' },
  { name:'Stone Eel',     x:48,  z:8,   kind:'eel' },
  { name:'Lantern Hill',  x:-6,  z:138, kind:'hill' },
];

// The drowned-bell cache: NOT a village, NOT a landmark, NOT on the starting
// map. Travelling to the leaning bell frame off the low-tide mudflat discovers
// it (+2 ink pots) and inks its name onto the atlas only then.
LW.BELL_CACHE = { name:'Drowned Bell Cache', x:-2, z:24, inkPots:2 };

LW.villageById = function villageById(id) {
  return LW.VILLAGES.find(function (v) { return v.id === id; });
};
LW.inkedVillageCount = function inkedVillageCount(state) {
  return LW.VILLAGES.filter(function (v) { return state.villages[v.id].inked; }).length;
};
// Flip a village inked-open: beacon lit, villagers come out to wait.
LW.inkVillageOpen = function inkVillageOpen(state, id) {
  const v = state.villages[id];
  if (!v.inked && !v.flooded) { v.inked = true; v.justInkedAt = state.t; return true; }
  return false;
};
// Grey a village for the rest of the run: beacon dark, parcels lost.
LW.greyVillageFlooded = function greyVillageFlooded(state, id) {
  const v = state.villages[id];
  if (!v.inked && !v.flooded) { v.flooded = true; v.justFloodedAt = state.t; return true; }
  return false;
};
LW.nearestVillage = function nearestVillage(x, z, maxDist) {
  let best = null, bestD = maxDist;
  for (const v of LW.VILLAGES) {
    const d = Math.hypot(v.x - x, v.z - z);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
};
