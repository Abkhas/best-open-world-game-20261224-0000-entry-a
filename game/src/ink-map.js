// ink-map.js — the atlas itself: a hand-inked map whose coastline matches the
// 3D valley. Inked routes are lit ink lines, grey villages sit flooded-grey,
// landmark names ring the horizon, and the drowned-bell cache is absent until
// travelling discovers it — then its name is inked in, live, in front of you.
'use strict';
window.LW = window.LW || {};

// World -> map transform for a map drawn in rect (x,y,w,h).
LW.inkMapTransform = function inkMapTransform(x, y, w, h) {
  return {
    px: function (wx) { return x + ((wx + 78) / 156) * w; },
    py: function (wz) { return y + h - ((wz + 8) / 158) * h; },
    sx: w / 156, sy: h / 158,
  };
};
// Draw the atlas. opts: {full:boolean} full = the M-key map screen with route
// prices and one giant number; otherwise the corner mini-map inset.
LW.drawInkMap = function drawInkMap(ctx, state, x, y, w, h, opts) {
  opts = opts || {};
  const T = LW.inkMapTransform(x, y, w, h);
  ctx.save();
  // Parchment + inked coastline (the same rim/channel shapes as the valley).
  ctx.fillStyle = '#e8d9b0'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2a2118'; ctx.lineWidth = opts.full ? 3 : 2;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.beginPath();
  const coast = [[-78,-6],[-70,30],[-74,70],[-62,112],[-40,140],[0,148],[44,142],[68,116],[74,72],[66,30],[76,-6]];
  coast.forEach(function (p, i) { const X = T.px(p[0]), Y = T.py(p[1]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
  ctx.closePath();
  ctx.fillStyle = '#cdbb8a'; ctx.fill();
  ctx.strokeStyle = '#17323b'; ctx.lineWidth = opts.full ? 3.5 : 2; ctx.stroke();
  // Tidal channels, teal, snaking like the 3D ones.
  ctx.strokeStyle = 'rgba(18,110,120,0.75)'; ctx.lineCap = 'round';
  for (const off of [20, -30]) {
    ctx.beginPath();
    for (let z = 0; z <= 140; z += 7) {
      const wx = off + 13 * Math.sin(z * 0.047 + (off < 0 ? 2 : 0));
      const X = T.px(wx), Y = T.py(z);
      z === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
    }
    ctx.lineWidth = opts.full ? 13 : 6; ctx.stroke();
  }
  // 14 routes: inked = bold ink-black lit line, ferry = dashed teal,
  // un-inked causeway = faint dotted pencil, half-inked = ink up to the head.
  LW.ROUTES.forEach(function (route, routeIdx) {
    const r = state.routes[route.id];
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const p = LW.routePoint(route, i / 24);
      const X = T.px(p.x), Y = T.py(p.z);
      i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
    }
    if (r.inked) { ctx.strokeStyle = '#14100c'; ctx.lineWidth = opts.full ? 5 : 4; ctx.setLineDash([]); }
    else if (route.kind === 'ferry') { ctx.strokeStyle = 'rgba(14,90,105,0.9)'; ctx.lineWidth = opts.full ? 3 : 2.6; ctx.setLineDash([7, 5]); }
    else { ctx.strokeStyle = 'rgba(60,50,38,0.5)'; ctx.lineWidth = opts.full ? 2.5 : 2; ctx.setLineDash([2, 5]); }
    ctx.stroke(); ctx.setLineDash([]);
    if (!r.inked && r.progress > 0) {
      ctx.beginPath();
      const from = r.fromId === route.b ? 1 : 0;
      const to = r.fromId === route.b ? 1 - r.progress : r.progress;
      for (let i = 0; i <= 16; i++) {
        const p = LW.routePoint(route, from + (to - from) * (i / 16));
        const X = T.px(p.x), Y = T.py(p.z);
        i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
      }
      ctx.strokeStyle = '#14100c'; ctx.lineWidth = opts.full ? 5 : 3; ctx.stroke();
    }
    if (opts.full) {
      const mid = LW.routePoint(route, 0.32 + (routeIdx % 4) * 0.13);
      ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#f3e7c3';
      const label = route.kind === 'ink' ? route.metres + 'm · ' + route.inkPots + ' pots' : 'ferry ' + Math.round(route.seconds / 60) + 'm';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillRect(T.px(mid.x) - tw / 2, T.py(mid.z) - 11, tw, 20);
      ctx.fillStyle = '#241a10'; ctx.fillText(label, T.px(mid.x), T.py(mid.z) + 4);
    }
  });
  // Landmarks: named on the full atlas; on the mini-map ONLY two big labels
  // (Reed Crown + Salt Needle) — decluttered so villages/routes read at 384.
  ctx.textAlign = 'center';
  for (const lm of LW.LANDMARKS) {
    const X = T.px(lm.x), Y = T.py(lm.z);
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath(); ctx.moveTo(X, Y - (opts.full ? 11 : 6)); ctx.lineTo(X - 5, Y + 4); ctx.lineTo(X + 5, Y + 4); ctx.closePath(); ctx.fill();
    const majorOnMini = ['Salt Needle', 'Reed Crown'].includes(lm.name);
    if (opts.full || majorOnMini) {
      ctx.font = (opts.full ? 'bold 16px' : 'bold 12.5px') + ' Georgia, serif';
      ctx.fillStyle = '#241a10'; ctx.fillText(lm.name, X, Y - (opts.full ? 16 : 10));
    }
  }
  // Drowned-bell cache: only once discovered by travelling there.
  if (state.cacheDiscovered) {
    const X = T.px(LW.BELL_CACHE.x), Y = T.py(LW.BELL_CACHE.z);
    ctx.strokeStyle = '#8a2f16'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(X, Y, opts.full ? 13 : 9, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold ' + (opts.full ? 17 : 10.5) + 'px Georgia, serif';
    ctx.fillStyle = '#8a2f16';
    if (opts.full) { ctx.textAlign = 'left'; ctx.fillText(LW.BELL_CACHE.name + ' +2 pots', X + 14, Y + 5); }
    else { ctx.textAlign = 'right'; ctx.fillText('Bell Cache +2', X - 12, Y + 4); }
  }
  // Villages: inked = warm lit dot + beacon star; grey/flooded = grey in teal.
  for (const v of LW.VILLAGES) {
    const s = state.villages[v.id];
    const X = T.px(v.x), Y = T.py(v.z), R = opts.full ? 13 : 8;
    if (s.flooded || !s.inked) {
      ctx.fillStyle = 'rgba(16,105,118,0.55)';
      ctx.beginPath(); ctx.arc(X, Y, R + 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = s.inked ? '#e08a2e' : '#7d838a';
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X, Y, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (s.inked) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(X, Y, R * 0.42, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = 'bold ' + (opts.full ? 19 : 13) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    const labelDy = v.id === 'mudlark' ? -R - 24 : v.id === 'rook' ? R + 22 : -R - 7;
    const vLabel = opts.full
      ? v.name + (s.flooded ? ' — FLOODED' : s.inked ? '' : ' — grey')
      : v.name.replace(' Row', '').replace(' Hollow', '');
    // Parchment halo so the bigger mini labels stay legible over routes.
    ctx.strokeStyle = 'rgba(232,217,176,0.9)'; ctx.lineWidth = 3.5;
    ctx.strokeText(vLabel, X, Y + labelDy);
    ctx.fillStyle = s.inked ? '#241a10' : '#454c54';
    ctx.fillText(vLabel, X, Y + labelDy);
  }
  // Ferryman marker with a white ring — find yourself at a glance.
  const PX = T.px(state.player.x), PY = T.py(state.player.z);
  ctx.strokeStyle = '#c8541e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(PX, PY, opts.full ? 15 : 11, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#c8541e'; ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(PX, PY, opts.full ? 9 : 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
};
