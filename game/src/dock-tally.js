// dock-tally.js — the tally board nailed up at Atlas Dock, painted in-world:
// villages inked, parcels delivered, ink pots left. Win the run by inking at
// least 5 of 7 villages and delivering at least 9 of 12 parcels before the
// final tide; the board is where the score lives, not a panel.
'use strict';
window.LW = window.LW || {};

LW.WIN_VILLAGES = 5;
LW.WIN_PARCELS = 9;

LW.dockTallyScore = function dockTallyScore(state) {
  const inked = LW.inkedVillageCount(state);
  return {
    inked: inked, villages: LW.VILLAGES.length,
    delivered: state.delivered, parcels: LW.TOTAL_PARCELS,
    inkPots: state.inkPots,
    points: inked * 100 + state.delivered * 40 + state.inkPots * 15,
    won: inked >= LW.WIN_VILLAGES && state.delivered >= LW.WIN_PARCELS,
  };
};
LW.dockTallyLines = function dockTallyLines(state) {
  const s = LW.dockTallyScore(state);
  return [
    'INKED ' + s.inked + '/' + s.villages + ' VILLAGES',
    'PARCELS ' + s.delivered + '/' + s.parcels,
    'INK POTS LEFT ' + s.inkPots,
  ];
};
