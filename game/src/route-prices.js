// route-prices.js — the 14 priced causeway/ferry routes between the 7 villages.
// Every route shows its price at its junction: inking costs seconds + ink pots
// and stays raised forever; the ferry is free of ink but slow, and the far
// village may grey while you pole. Choosing a route is the game's decision.
'use strict';
window.LW = window.LW || {};

// kind: 'ink' = stake a causeway, 'ferry' = pole the channel.
// metres: causeway length. seconds: inking time (game seconds, compressed
// from the sign's minutes). inkPots: pots spent. bend: curve of the line.
LW.ROUTES = [
  { id:'r01', a:'dock',     b:'brine',     kind:'ink',   metres:52, seconds:80,  inkPots:2, bend:-6,  inked:true },
  { id:'r02', a:'dock',     b:'tern',      kind:'ink',   metres:48, seconds:75,  inkPots:2, bend:5,   inked:true },
  { id:'r03', a:'brine',    b:'tern',      kind:'ink',   metres:38, seconds:60,  inkPots:1, bend:-4,  inked:true },
  { id:'r04', a:'tern',     b:'mudlark',   kind:'ink',   metres:36, seconds:90,  inkPots:2, bend:4,   inked:false },
  { id:'r05', a:'tern',     b:'palefen',   kind:'ferry', metres:64, seconds:150, inkPots:0, bend:10,  inked:false },
  { id:'r06', a:'mudlark',  b:'palefen',   kind:'ink',   metres:40, seconds:85,  inkPots:2, bend:-5,  inked:false },
  { id:'r07', a:'tern',     b:'rook',      kind:'ink',   metres:60, seconds:90,  inkPots:2, bend:7,   inked:false },
  { id:'r08', a:'palefen',  b:'rook',      kind:'ferry', metres:72, seconds:170, inkPots:0, bend:-9,  inked:false },
  { id:'r09', a:'brine',    b:'highstilt', kind:'ink',   metres:54, seconds:95,  inkPots:2, bend:6,   inked:false },
  { id:'r10', a:'tern',     b:'highstilt', kind:'ferry', metres:62, seconds:160, inkPots:0, bend:-8,  inked:false },
  { id:'r11', a:'highstilt',b:'rook',      kind:'ink',   metres:66, seconds:100, inkPots:3, bend:5,   inked:false },
  { id:'r12', a:'dock',     b:'palefen',   kind:'ferry', metres:92, seconds:210, inkPots:0, bend:14,  inked:false },
  { id:'r13', a:'brine',    b:'mudlark',   kind:'ferry', metres:70, seconds:175, inkPots:0, bend:-11, inked:false },
  { id:'r14', a:'tern',     b:'rook',      kind:'ferry', metres:88, seconds:240, inkPots:0, bend:16,  inked:false },
];

LW.routeById = function routeById(id) {
  return LW.ROUTES.find(function (r) { return r.id === id; });
};
// A point along a route's curved line, t in 0..1 (quadratic bend).
LW.routePoint = function routePoint(route, t) {
  const A = LW.villageById(route.a), B = LW.villageById(route.b);
  const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
  const dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz) || 1;
  const cx = mx + (-dz / len) * route.bend, cz = mz + (dx / len) * route.bend;
  const u = 1 - t;
  return {
    x: u * u * A.x + 2 * u * t * cx + t * t * B.x,
    z: u * u * A.z + 2 * u * t * cz + t * t * B.z,
  };
};
// The sign text at a junction: the priced fork, in numbers.
LW.routePriceSign = function routePriceSign(route) {
  if (route.kind === 'ink') {
    return 'INK ' + route.metres + ' m — ' + route.seconds + ' s, -' + route.inkPots + ' ink pots';
  }
  return 'FERRY — +' + Math.round(route.seconds / 60 * 10) / 10 + ' min, far village may grey';
};
// Routes touching a village, for junction prompts.
LW.routesAtVillage = function routesAtVillage(id) {
  return LW.ROUTES.filter(function (r) { return r.a === id || r.b === id; });
};
