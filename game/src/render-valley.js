// render-valley.js — the living valley in perspective: ferryman foreground,
// inked causeway mid-ground, named landmarks on the horizon. Dawn teal tide,
// ink-black causeways, ochre ferryman — threat, terrain and character never
// share a hue family. Everything is drawn from world metres each frame, so
// the mini-map coastline and the 3D valley are the same place.
'use strict';
window.LW = window.LW || {};

LW.VIEW_W = 1024; LW.VIEW_H = 640;

LW.makeCamera = function makeCamera() {
  return { yaw: 0.35, pitch: -0.16, dist: 15, height: 7.5, focal: 640, tx: 0, tz: 0 };
};
// Project world (x, height y, z) to screen. Returns null behind camera.
LW.projectPoint = function projectPoint(state, x, y, z) {
  const cam = state.camera;
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  const camX = cam.tx - fx * cam.dist, camZ = cam.tz - fz * cam.dist;
  const camY = LW.groundHeight(cam.tx, cam.tz) + cam.height;
  const dx = x - camX, dz = z - camZ;
  const depth = dx * fx + dz * fz;
  if (depth < 0.6) return null;
  const side = dx * rx + dz * rz;
  const horizon = 318 + cam.pitch * 260;
  return {
    x: LW.VIEW_W / 2 + (side * cam.focal) / depth,
    y: horizon - ((y - camY) * cam.focal) / depth,
    s: cam.focal / depth, depth: depth,
  };
};
function poly(ctx, pts, fill) {
  if (pts.some(function (p) { return !p; })) return;
  ctx.beginPath();
  pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function line(ctx, a, b, stroke, width) {
  if (!a || !b) return;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, width); ctx.lineCap = 'round'; ctx.stroke();
}
// Deterministic scatter so reeds/houses hold still between frames.
function hash(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

LW.drawSkyAndHorizon = function drawSkyAndHorizon(ctx, state) {
  // Dawn gradient, not flat bands: teal zenith melting to amber at the tide.
  const sky = ctx.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, '#6fa8b4'); sky.addColorStop(0.38, '#a8c8ba');
  sky.addColorStop(0.68, '#e3d9ae'); sky.addColorStop(1, '#f4c384');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, LW.VIEW_W, LW.VIEW_H);
  // Thin dawn cloud streaks, drifting slowly (parallax layer one).
  ctx.fillStyle = 'rgba(255,244,220,0.5)';
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i * 13.7) * 1200 + state.t * (2 + i)) % 1240) - 110;
    const cy = 34 + hash(i * 7.3) * 130, cw = 90 + hash(i * 3.9) * 170;
    ctx.beginPath(); ctx.ellipse(cx, cy, cw, 7 + hash(i) * 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + cw * 0.4, cy + 9, cw * 0.6, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Low sun disc + glow, east.
  const sun = LW.projectPoint(state, 90, 26, 190);
  if (sun) {
    const rg = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 150);
    rg.addColorStop(0, 'rgba(255,236,180,0.95)'); rg.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = rg; ctx.fillRect(sun.x - 160, sun.y - 160, 320, 320);
    ctx.fillStyle = '#fff0bc'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Far rim hills: THREE silhouette depths with mist between them, so the
  // horizon reads as distance, not a flat backdrop (parallax layers 2-4).
  for (const band of [
    { z: 196, h: 30, c: '#8faeac' },
    { z: 172, h: 21, c: '#5f8587' },
    { z: 150, h: 13, c: '#40666b' },
  ]) {
    ctx.beginPath(); ctx.moveTo(-20, 430);
    for (let x = -140; x <= 140; x += 8) {
      const ridge = band.h * (0.5 + hash(Math.round(x / 8) * 3 + band.z) * 0.85);
      const p = LW.projectPoint(state, x, ridge, band.z);
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(LW.VIEW_W + 20, 430); ctx.closePath();
    ctx.fillStyle = band.c; ctx.fill();
    // Mist band hugging the foot of each ridge.
    const foot = LW.projectPoint(state, 0, 1.2, band.z);
    if (foot) {
      const mg = ctx.createLinearGradient(0, foot.y - 26, 0, foot.y + 14);
      mg.addColorStop(0, 'rgba(240,244,228,0)');
      mg.addColorStop(0.65, 'rgba(240,244,228,0.34)');
      mg.addColorStop(1, 'rgba(240,244,228,0)');
      ctx.fillStyle = mg; ctx.fillRect(0, foot.y - 26, LW.VIEW_W, 40);
    }
  }
};

// Ground: mudflat tiles, teal channels/flood water, rim grass. Far to near.
LW.drawValleyGround = function drawValleyGround(ctx, state) {
  ctx.fillStyle = '#8a6f4d'; ctx.fillRect(0, 300, LW.VIEW_W, LW.VIEW_H - 300);
  const cam = state.camera;
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const step = 13;
  const tiles = [];
  for (let gx = -84; gx < 84; gx += step) {
    for (let gz = -12; gz < 150; gz += step) {
      const cx = gx + step / 2, cz = gz + step / 2;
      const depth = (cx - cam.tx) * fx + (cz - cam.tz) * fz + cam.dist;
      if (depth < 1 || depth > 190) continue;
      tiles.push({ gx: gx, gz: gz, depth: depth });
    }
  }
  tiles.sort(function (a, b) { return b.depth - a.depth; });
  for (const t of tiles) {
    const corners = [[t.gx, t.gz], [t.gx + step, t.gz], [t.gx + step, t.gz + step], [t.gx, t.gz + step]];
    const hs = corners.map(function (c) { return LW.groundHeight(c[0], c[1]); });
    const hAvg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
    const pts = corners.map(function (c, i) {
      return LW.projectPoint(state, c[0], Math.max(hs[i], state.tide - 0.02), c[1]);
    });
    if (pts.some(function (p) { return !p; })) continue;
    if (pts.every(function (p) { return p.x < -80 || p.x > LW.VIEW_W + 80 || p.y > LW.VIEW_H + 60; })) continue;
    let fill;
    const checker = ((t.gx / step + t.gz / step) % 2 + 2) % 2;
    if (hAvg < state.tide - 0.05) {
      // Open tide water: teal with a dawn shimmer stripe.
      fill = '#106a78';
    } else if (hAvg < state.tide + 0.35) {
      fill = checker ? '#86704e' : '#7f6847'; // wet mud at the waterline
    } else if (hAvg > 2.4) {
      fill = '#5a7847'; // rim grass
    } else {
      fill = checker ? '#a2835a' : '#9d7e56'; // dry mudflat
    }
    poly(ctx, pts, fill);
    // Ground texture: wet-mud speckle + dawn sheen streaks on dry tiles,
    // animated sparkle lanes on open water. Deterministic per tile.
    const seed = hash(t.gx * 7 + t.gz * 3);
    if (hAvg < state.tide - 0.05) {
      if (seed > 0.55) {
        const wob = Math.sin(state.t * 1.7 + t.gx * 0.4 + t.gz) * 0.7;
        const a = LW.projectPoint(state, t.gx + 1 + wob, state.tide + 0.03, t.gz + 3);
        const b = LW.projectPoint(state, t.gx + 5.4 + wob, state.tide + 0.03, t.gz + 3.5);
        line(ctx, a, b, 'rgba(205,242,236,0.55)', Math.max(1, (a ? a.s : 4) * 0.07));
      }
      if (seed > 0.88) { // amber sun-glitter lane
        const a = LW.projectPoint(state, t.gx + 3, state.tide + 0.04, t.gz + 8);
        const b = LW.projectPoint(state, t.gx + 7.5, state.tide + 0.04, t.gz + 8.4);
        line(ctx, a, b, 'rgba(255,214,140,0.6)', Math.max(1, (a ? a.s : 4) * 0.08));
      }
    } else if (seed > 0.4) {
      for (let k = 0; k < 3; k++) {
        const sx = t.gx + 2 + hash(t.gx + k * 31 + t.gz) * 9;
        const sz = t.gz + 2 + hash(t.gz + k * 17 + t.gx) * 9;
        const sp = LW.projectPoint(state, sx, Math.max(LW.groundHeight(sx, sz), state.tide) + 0.04, sz);
        if (sp && sp.s > 3) {
          ctx.fillStyle = k ? 'rgba(70,52,32,0.35)' : 'rgba(240,220,180,0.4)';
          ctx.beginPath(); ctx.ellipse(sp.x, sp.y, Math.max(1, sp.s * 0.34), Math.max(0.7, sp.s * 0.11), 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (hAvg < state.tide + 0.4 && seed > 0.72) { // wet sheen mirror streak
        const a = LW.projectPoint(state, t.gx + 1.5, state.tide + 0.05, t.gz + 6);
        const b = LW.projectPoint(state, t.gx + 8, state.tide + 0.05, t.gz + 6.6);
        line(ctx, a, b, 'rgba(190,228,222,0.42)', Math.max(1, (a ? a.s : 4) * 0.09));
      }
    }
  }
  // Foreground depth falloff: near mud darker + warmer, vignette corners.
  const fg = ctx.createLinearGradient(0, 470, 0, LW.VIEW_H);
  fg.addColorStop(0, 'rgba(60,38,18,0)'); fg.addColorStop(1, 'rgba(60,38,18,0.34)');
  ctx.fillStyle = fg; ctx.fillRect(0, 470, LW.VIEW_W, LW.VIEW_H - 470);
};

// One causeway: ink-black planks + ochre edge on the laid part, pale stakes
// and a dotted ink line ahead of the hammer. Ferry channels get jetty posts.
LW.drawRouteLine = function drawRouteLine(ctx, state, route) {
  const r = state.routes[route.id];
  const N = 36;
  if (route.kind === 'ferry') {
    // Channel markers: paired posts the ferry poles between.
    for (let i = 2; i < N; i += 5) {
      const p = LW.routePoint(route, i / N);
      const base = LW.projectPoint(state, p.x, state.tide - 0.4, p.z);
      const top = LW.projectPoint(state, p.x, state.tide + 1.7, p.z);
      line(ctx, base, top, '#3d2c1a', top ? top.s * 0.14 : 2);
      if (top) { ctx.fillStyle = '#d8e6e2'; ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(1.6, top.s * 0.16), 0, Math.PI * 2); ctx.fill(); }
    }
    return;
  }
  const laidTo = r.inked ? 1 : r.progress;
  const fromB = r.fromId === route.b;
  // Plank deck, segment by segment so it bends with the route.
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const laid = fromB ? t0 >= 1 - laidTo : t1 <= laidTo + 0.001;
    const p0 = LW.routePoint(route, t0), p1 = LW.routePoint(route, t1);
    const dirx = p1.x - p0.x, dirz = p1.z - p0.z, len = Math.hypot(dirx, dirz) || 1;
    const nx = -dirz / len, nz = dirx / len, W = 1.5;
    const y0 = Math.max(LW.groundHeight(p0.x, p0.z), state.tide) + 0.55;
    const y1 = Math.max(LW.groundHeight(p1.x, p1.z), state.tide) + 0.55;
    if (laid) {
      // Ink-black PLANK deck: alternating tarred boards, never a flat band.
      poly(ctx, [
        LW.projectPoint(state, p0.x - nx * W, y0, p0.z - nz * W),
        LW.projectPoint(state, p0.x + nx * W, y0, p0.z + nz * W),
        LW.projectPoint(state, p1.x + nx * W, y1, p1.z + nz * W),
        LW.projectPoint(state, p1.x - nx * W, y1, p1.z - nz * W),
      ], i % 2 ? '#241a10' : '#32241a');
      // Cross-plank seams + pale worn board ends catching dawn light.
      line(ctx, LW.projectPoint(state, p0.x - nx * W, y0 + 0.05, p0.z - nz * W),
        LW.projectPoint(state, p0.x + nx * W, y0 + 0.05, p0.z + nz * W), 'rgba(232,196,140,0.75)', 2.2);
      const midx = (p0.x + p1.x) / 2, midz = (p0.z + p1.z) / 2, midy = (y0 + y1) / 2;
      line(ctx, LW.projectPoint(state, midx - nx * W * 0.92, midy + 0.05, midz - nz * W * 0.92),
        LW.projectPoint(state, midx + nx * W * 0.92, midy + 0.05, midz + nz * W * 0.92), 'rgba(10,7,4,0.8)', 2);
      // Wet ink sheen: glossy centre lane + offset sky reflection.
      line(ctx, LW.projectPoint(state, p0.x - nx * 0.35, y0 + 0.09, p0.z - nz * 0.35),
        LW.projectPoint(state, p1.x - nx * 0.35, y1 + 0.09, p1.z - nz * 0.35), 'rgba(150,210,215,0.5)', 3);
      line(ctx, LW.projectPoint(state, p0.x + nx * 0.3, y0 + 0.09, p0.z + nz * 0.3),
        LW.projectPoint(state, p1.x + nx * 0.3, y1 + 0.09, p1.z + nz * 0.3), '#0a0605', 4.5);
      // Ochre edge rails: permanent inked road, warm against grey flood.
      line(ctx, LW.projectPoint(state, p0.x - nx * W, y0 + 0.06, p0.z - nz * W),
        LW.projectPoint(state, p1.x - nx * W, y1 + 0.06, p1.z - nz * W), '#e09a3a', 3.4);
      line(ctx, LW.projectPoint(state, p0.x + nx * W, y0 + 0.06, p0.z + nz * W),
        LW.projectPoint(state, p1.x + nx * W, y1 + 0.06, p1.z + nz * W), '#e09a3a', 3.4);
      // Rope handrail on posts, sagging between — the road is BUILT, alive.
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const bx = p0.x + nx * (W + 0.25) * side, bz = p0.z + nz * (W + 0.25) * side;
          line(ctx, LW.projectPoint(state, bx, y0 - 0.1, bz),
            LW.projectPoint(state, bx, y0 + 1.05, bz), '#4a3520', 3);
          const cap = LW.projectPoint(state, bx, y0 + 1.05, bz);
          if (cap) { ctx.fillStyle = '#e09a3a'; ctx.beginPath(); ctx.arc(cap.x, cap.y, Math.max(1.6, cap.s * 0.09), 0, Math.PI * 2); ctx.fill(); }
        }
      }
      if (i % 3 !== 2) {
        for (const side of [-1, 1]) {
          const a = LW.projectPoint(state, p0.x + nx * (W + 0.25) * side, y0 + 1.0, p0.z + nz * (W + 0.25) * side);
          const b = LW.projectPoint(state, p1.x + nx * (W + 0.25) * side, y1 + 1.0, p1.z + nz * (W + 0.25) * side);
          if (a && b) {
            ctx.strokeStyle = 'rgba(216,190,140,0.9)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + Math.abs(b.x - a.x) * 0.05 + 2, b.x, b.y);
            ctx.stroke();
          }
        }
      }
    } else if (r.progress > 0 || state.shot === 'cover') {
      // Grey flooded side: cold water wash where the road is NOT yet inked,
      // so laid-vs-unlaid contrast carries the mutation at a glance.
      poly(ctx, [
        LW.projectPoint(state, p0.x - nx * W, state.tide + 0.03, p0.z - nz * W),
        LW.projectPoint(state, p0.x + nx * W, state.tide + 0.03, p0.z + nz * W),
        LW.projectPoint(state, p1.x + nx * W, state.tide + 0.03, p1.z + nz * W),
        LW.projectPoint(state, p1.x - nx * W, state.tide + 0.03, p1.z - nz * W),
      ], 'rgba(70,95,105,0.34)');
      // Ahead of the hammer: pale survey stakes + dotted ink line to come.
      if (i % 3 === 0) {
        const base = LW.projectPoint(state, p0.x, Math.max(LW.groundHeight(p0.x, p0.z), state.tide), p0.z);
        const top = LW.projectPoint(state, p0.x, Math.max(LW.groundHeight(p0.x, p0.z), state.tide) + 1.5, p0.z);
        if (top && top.s < 44) {
          line(ctx, base, top, '#e8dcc0', Math.min(7, top.s * 0.12));
          ctx.fillStyle = '#c8541e';
          ctx.fillRect(top.x - 2, top.y - 3, Math.min(16, Math.max(4, top.s * 0.3)), Math.min(11, Math.max(3, top.s * 0.2)));
        }
      }
      if (i % 2 === 0) {
        line(ctx, LW.projectPoint(state, p0.x, y0, p0.z), LW.projectPoint(state, p1.x, y1, p1.z),
          'rgba(10,8,6,0.85)', 3.6);
      }
    }
    // Support stakes under the deck.
    if (laid && i % 4 === 0) {
      for (const side of [-1, 1]) {
        line(ctx,
          LW.projectPoint(state, p0.x + nx * W * side, y0, p0.z + nz * W * side),
          LW.projectPoint(state, p0.x + nx * W * side, state.tide - 0.5, p0.z + nz * W * side),
          '#3d2c1a', 2.4);
      }
    }
  }
  // Metre stakes on the route being inked: 20 / 40 / 60 m boards.
  if (r.progress > 0 && !r.inked) {
    for (const m of [20, 40, 60]) {
      if (m > route.metres) continue;
      const t = fromB ? 1 - m / route.metres : m / route.metres;
      const p = LW.routePoint(route, t);
      const top = LW.projectPoint(state, p.x + 1.8, Math.max(LW.groundHeight(p.x, p.z), state.tide) + 2.1, p.z);
      const base = LW.projectPoint(state, p.x + 1.8, Math.max(LW.groundHeight(p.x, p.z), state.tide), p.z);
      line(ctx, base, top, '#3d2c1a', 3);
      if (top && top.s > 7 && top.s < 30) {
        ctx.fillStyle = '#f3e7c3'; ctx.strokeStyle = '#241a10'; ctx.lineWidth = 2;
        const w = Math.min(66, Math.max(34, top.s * 2.4)), h = Math.min(40, Math.max(20, top.s * 1.3));
        ctx.fillRect(top.x - w / 2, top.y - h, w, h); ctx.strokeRect(top.x - w / 2, top.y - h, w, h);
        ctx.fillStyle = '#241a10'; ctx.textAlign = 'center';
        ctx.font = 'bold ' + Math.round(h * 0.72) + 'px Georgia, serif';
        ctx.fillText(m + 'm', top.x, top.y - h * 0.22);
      }
    }
  }
};

// A stilt house: stilts in the water, walls, roof, lit or dark window.
function drawStiltHouse(ctx, state, x, z, scale, roof, lit, grey) {
  const gy = Math.max(LW.groundHeight(x, z), state.tide - 0.3);
  const floorY = gy + 2.1 * scale;
  const c = LW.projectPoint(state, x, floorY, z);
  if (!c) return;
  const w = 3.4 * scale * c.s, wallH = 2.2 * scale * c.s, roofH = 1.7 * scale * c.s;
  // Stilts down into the tide.
  for (const off of [-0.42, -0.14, 0.14, 0.42]) {
    const foot = LW.projectPoint(state, x + off * 3.4 * scale, state.tide - 0.6, z);
    line(ctx, { x: c.x + off * w, y: c.y }, foot, grey ? '#4c5257' : '#4a3520', Math.max(1.4, c.s * 0.16));
  }
  // Waterline ripple at the stilts when flooded/grey.
  if (grey) {
    ctx.strokeStyle = 'rgba(200,240,235,0.65)'; ctx.lineWidth = Math.max(1.4, c.s * 0.1);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + (state.tide - gy) * c.s + wallH * 0.55, w * 0.62, w * 0.13, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Reflection shimmering under the house in the tide.
  ctx.fillStyle = grey ? 'rgba(120,135,145,0.35)' : 'rgba(255,205,120,0.3)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + wallH * 0.62, w * 0.5, Math.max(1.5, wallH * 0.1), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = grey ? '#8b9299' : '#e6d3a8';
  ctx.fillRect(c.x - w / 2, c.y - wallH, w, wallH);
  ctx.fillStyle = grey ? 'rgba(60,68,76,0.5)' : 'rgba(160,110,60,0.4)'; // shaded side wall
  ctx.fillRect(c.x + w * 0.22, c.y - wallH, w * 0.28, wallH);
  ctx.strokeStyle = 'rgba(30,20,12,0.55)'; ctx.lineWidth = Math.max(1, c.s * 0.07);
  ctx.strokeRect(c.x - w / 2, c.y - wallH, w, wallH);
  // Roof with overhang: sunlit slope vs shaded slope.
  ctx.beginPath();
  ctx.moveTo(c.x - w * 0.62, c.y - wallH);
  ctx.lineTo(c.x, c.y - wallH - roofH);
  ctx.lineTo(c.x, c.y - wallH);
  ctx.closePath(); ctx.fillStyle = grey ? '#6d757d' : roof; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - wallH - roofH);
  ctx.lineTo(c.x + w * 0.62, c.y - wallH);
  ctx.lineTo(c.x, c.y - wallH);
  ctx.closePath(); ctx.fillStyle = grey ? '#4e565e' : '#8a3d16'; ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,12,0.6)';
  ctx.beginPath();
  ctx.moveTo(c.x - w * 0.62, c.y - wallH); ctx.lineTo(c.x, c.y - wallH - roofH);
  ctx.lineTo(c.x + w * 0.62, c.y - wallH); ctx.stroke();
  // Window: warm lit when inked-open, dark when grey.
  ctx.fillStyle = lit ? '#ffd968' : '#2c343a';
  ctx.fillRect(c.x - w * 0.16, c.y - wallH * 0.72, w * 0.32, wallH * 0.42);
  if (lit) {
    ctx.fillStyle = 'rgba(255,205,90,0.22)';
    ctx.beginPath(); ctx.arc(c.x, c.y - wallH * 0.5, w * 0.26, 0, Math.PI * 2); ctx.fill();
  }
}

// Villager figure: coat, head, parcel/bucket in the chain, one arm waving
// the ferryman in — the second actor who makes an inked village inhabited.
function drawVillager(ctx, state, x, z, coat, phase, carrying, waving) {
  const gy = Math.max(LW.groundHeight(x, z), state.tide) + 0.55;
  const feet = LW.projectPoint(state, x, gy, z);
  if (!feet) return;
  const h = 2.05 * feet.s;
  if (h < 7) return;
  const bob = Math.abs(Math.sin(state.t * 3.2 + phase)) * h * 0.045;
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = Math.max(1.6, h * 0.07); ctx.lineCap = 'round';
  const swing = Math.sin(state.t * 3.2 + phase) * h * 0.13;
  ctx.beginPath();
  ctx.moveTo(feet.x, feet.y - h * 0.48 - bob); ctx.lineTo(feet.x - swing, feet.y);
  ctx.moveTo(feet.x, feet.y - h * 0.48 - bob); ctx.lineTo(feet.x + swing, feet.y);
  ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(feet.x - h * 0.17, feet.y - h * 0.44 - bob);
  ctx.lineTo(feet.x - h * 0.13, feet.y - h * 0.82 - bob);
  ctx.lineTo(feet.x + h * 0.13, feet.y - h * 0.82 - bob);
  ctx.lineTo(feet.x + h * 0.17, feet.y - h * 0.44 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a066';
  ctx.beginPath(); ctx.arc(feet.x, feet.y - h * 0.92 - bob, h * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(feet.x - h * 0.16, feet.y - h * 1.0 - bob, h * 0.32, h * 0.06);
  if (carrying) {
    ctx.fillStyle = '#c9a15e'; ctx.strokeStyle = '#6b4a22'; ctx.lineWidth = Math.max(1, h * 0.03);
    ctx.fillRect(feet.x + h * 0.1, feet.y - h * 0.72 - bob, h * 0.3, h * 0.24);
    ctx.strokeRect(feet.x + h * 0.1, feet.y - h * 0.72 - bob, h * 0.3, h * 0.24);
  }
  if (waving) { // raised arm, mid-wave toward the causeway
    const wave = Math.sin(state.t * 5 + phase) * h * 0.09;
    ctx.strokeStyle = coat; ctx.lineWidth = Math.max(1.8, h * 0.075); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(feet.x - h * 0.12, feet.y - h * 0.78 - bob);
    ctx.lineTo(feet.x - h * 0.34 + wave, feet.y - h * 1.12 - bob);
    ctx.stroke();
    ctx.fillStyle = '#d9a066';
    ctx.beginPath(); ctx.arc(feet.x - h * 0.34 + wave, feet.y - h * 1.14 - bob, h * 0.055, 0, Math.PI * 2); ctx.fill();
  }
}

// One village: houses on stilts, beacon pole + flame/smoke or dark, flag,
// waiting villagers bucket-chaining when inked, name board when near/big.
LW.drawVillage = function drawVillage(ctx, state, village) {
  const s = state.villages[village.id];
  const grey = !s.inked;
  const centre = LW.projectPoint(state, village.x, 3, village.z);
  if (!centre) return;
  const spread = [[0,0],[-4.5,1.5],[4.5,1],[-2.5,4],[3,-2.5],[-5.5,-2],[0.5,5.5],[6,4]];
  const order = spread.slice(0, village.houses).sort(function (a, b) { return b[1] - a[1]; });
  for (let i = 0; i < order.length; i++) {
    const o = order[i];
    drawStiltHouse(ctx, state, village.x + o[0] * 0.82, village.z + o[1] * 0.82,
      0.7 + hash(village.x + i * 9) * 0.26, village.roof, s.inked, grey);
  }
  // Beacon pole at the village heart.
  const gy = Math.max(LW.groundHeight(village.x, village.z), state.tide);
  const base = LW.projectPoint(state, village.x, gy, village.z);
  const top = LW.projectPoint(state, village.x, gy + 8.6, village.z);
  line(ctx, base, top, grey ? '#454b51' : '#3d2c1a', top ? top.s * 0.22 : 3);
  const beacon = LW.beaconFlameAndSmoke(state, village);
  if (top) {
    // Brazier bowl.
    ctx.fillStyle = grey ? '#3c4248' : '#241a12';
    ctx.beginPath();
    ctx.moveTo(top.x - top.s * 0.85, top.y); ctx.lineTo(top.x + top.s * 0.85, top.y);
    ctx.lineTo(top.x + top.s * 0.45, top.y + top.s * 0.55); ctx.lineTo(top.x - top.s * 0.45, top.y + top.s * 0.55);
    ctx.closePath(); ctx.fill();
    if (beacon.lit) {
      const flare = 1 + LW.beaconDeliveryFlare(state, village.id) * 0.9;
      const fh = top.s * 1.9 * beacon.flicker * flare;
      ctx.fillStyle = 'rgba(255,205,90,0.4)';
      ctx.beginPath(); ctx.arc(top.x, top.y - fh * 0.4, fh * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffca4d';
      ctx.beginPath();
      ctx.moveTo(top.x - top.s * 0.5, top.y);
      ctx.quadraticCurveTo(top.x - top.s * 0.15, top.y - fh * 0.75, top.x + Math.sin(state.t * 9) * top.s * 0.18, top.y - fh);
      ctx.quadraticCurveTo(top.x + top.s * 0.4, top.y - fh * 0.6, top.x + top.s * 0.5, top.y);
      ctx.closePath(); ctx.fill();
      // Smoke puffs bending with the wind.
      for (const puff of beacon.puffs) {
        ctx.fillStyle = 'rgba(240,238,230,' + (0.32 * (1 - puff.age)) + ')';
        ctx.beginPath();
        ctx.arc(top.x + puff.drift * top.s * 0.8, top.y - fh - puff.age * top.s * 4.2,
          top.s * (0.5 + puff.age * 1.5), 0, Math.PI * 2);
        ctx.fill();
      }
      // Snapping flag under the beacon.
      const fw = top.s * 2.1, wave = Math.sin(state.t * 7 + village.x) * top.s * 0.35;
      ctx.fillStyle = '#c8541e';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + top.s * 0.9);
      ctx.quadraticCurveTo(top.x + fw * 0.55, top.y + top.s * 0.9 + wave, top.x + fw, top.y + top.s * 1.25 + wave);
      ctx.quadraticCurveTo(top.x + fw * 0.55, top.y + top.s * 1.6 + wave, top.x, top.y + top.s * 1.75);
      ctx.closePath(); ctx.fill();
    }
  }
  // Villagers: waiting on the jetty + parcel chain when inked-open — two
  // wave the ferryman in; nobody at all when grey (the loss, in people).
  if (s.inked) {
    const coats = ['#7a4a8c', '#2e6e6a', '#a83a32', '#3a5a8c', '#6e7a2e', '#c96a1e'];
    for (let i = 0; i < 6; i++) {
      const a = state.t * 0.22 + i * 1.05;
      const vx = village.x + Math.cos(a) * 5.6;
      const vz = village.z + Math.sin(a) * 2.6 - (i < 3 ? 6.4 : 3.2); // front jetty row, nearer camera
      drawVillager(ctx, state, vx, vz, coats[i], i * 1.7, i % 2 === 0, i === 1 || i === 4);
    }
  }
  // Name board on the jetty when the village is big enough to read.
  if (centre.s > 13 && centre.x > 70 && centre.x < LW.VIEW_W - 70) {
    ctx.font = 'bold ' + Math.round(Math.min(25, Math.max(15, centre.s * 1.35))) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    const label = village.name + (s.flooded ? ' — FLOODED' : grey ? ' — grey' : '');
    const tw = ctx.measureText(label).width + 18;
    const by = centre.y - centre.s * 6.4;
    const bx = Math.max(tw / 2 + 4, Math.min(LW.VIEW_W - tw / 2 - 4,
      centre.x + (village.id === 'mudlark' ? -52 : 0)));
    ctx.fillStyle = grey ? 'rgba(70,78,86,0.92)' : 'rgba(36,26,18,0.92)';
    ctx.fillRect(bx - tw / 2, by - 24, tw, 32);
    ctx.fillStyle = grey ? '#d5dade' : '#f6d9a0';
    ctx.fillText(label, bx, by);
  }
};

// Named landmark silhouettes on the horizon — each a distinct shape.
LW.drawLandmark = function drawLandmark(ctx, state, lm) {
  const gy = Math.max(LW.groundHeight(lm.x, lm.z), state.tide);
  const base = LW.projectPoint(state, lm.x, gy, lm.z);
  if (!base) return;
  const u = base.s; // px per metre
  ctx.fillStyle = '#3c4f52'; ctx.strokeStyle = '#31444a'; ctx.lineCap = 'round';
  const X = base.x, Y = base.y;
  if (lm.kind === 'needle') {
    ctx.beginPath(); ctx.moveTo(X - u * 2.6, Y); ctx.lineTo(X - u * 0.5, Y - u * 17);
    ctx.lineTo(X + u * 0.9, Y - u * 13); ctx.lineTo(X + u * 2.8, Y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d2'; ctx.beginPath();
    ctx.moveTo(X - u * 0.5, Y - u * 17); ctx.lineTo(X + u * 0.9, Y - u * 13); ctx.lineTo(X + u * 0.1, Y - u * 12.4);
    ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'arch') {
    ctx.lineWidth = Math.max(3, u * 1.5);
    ctx.beginPath(); ctx.arc(X, Y, u * 6.5, Math.PI, 0); ctx.stroke();
    ctx.lineWidth = Math.max(2, u * 0.5);
    ctx.beginPath(); ctx.moveTo(X - u * 6.5, Y); ctx.lineTo(X - u * 6.5, Y - u * 1.4);
    ctx.moveTo(X + u * 6.5, Y); ctx.lineTo(X + u * 6.5, Y - u * 1.4); ctx.stroke();
  } else if (lm.kind === 'crown') {
    ctx.lineWidth = Math.max(2, u * 0.55); ctx.strokeStyle = '#4a5d3a';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(X, Y);
      ctx.quadraticCurveTo(X + i * u * 1.1, Y - u * 6, X + i * u * 2.0, Y - u * (9.5 - Math.abs(i) * 0.9));
      ctx.stroke();
    }
  } else if (lm.kind === 'chimneys') {
    for (let i = 0; i < 3; i++) {
      const cx = X + (i - 1) * u * 3.4, h = u * (10 + i * 2.4);
      ctx.fillStyle = '#5a4636'; ctx.fillRect(cx - u * 1.1, Y - h, u * 2.2, h);
      ctx.fillStyle = 'rgba(240,238,230,0.55)';
      ctx.beginPath(); ctx.arc(cx + Math.sin(state.t + i) * u, Y - h - u * 1.6, u * 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (lm.kind === 'mast') {
    ctx.lineWidth = Math.max(2.5, u * 0.6); ctx.strokeStyle = '#3d2c1a';
    ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + u * 1.2, Y - u * 15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X + u * 0.4, Y - u * 11); ctx.lineTo(X + u * 5.2, Y - u * 10.2); ctx.stroke();
    ctx.fillStyle = 'rgba(232,220,192,0.92)';
    ctx.beginPath(); ctx.moveTo(X + u * 0.7, Y - u * 10.8); ctx.lineTo(X + u * 5.0, Y - u * 10.1);
    ctx.lineTo(X + u * 1.4, Y - u * 4.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3520';
    ctx.beginPath(); ctx.moveTo(X - u * 5, Y); ctx.lineTo(X + u * 5.4, Y); ctx.lineTo(X + u * 3.6, Y - u * 1.8);
    ctx.lineTo(X - u * 3.8, Y - u * 1.8); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'gate') {
    ctx.fillStyle = '#3d2c1a';
    ctx.fillRect(X - u * 5.4, Y - u * 11, u * 1.5, u * 11);
    ctx.fillRect(X + u * 3.9, Y - u * 11, u * 1.5, u * 11);
    ctx.fillRect(X - u * 6.2, Y - u * 12.4, u * 12.4, u * 1.7);
    ctx.fillStyle = '#c8541e'; ctx.beginPath(); ctx.arc(X, Y - u * 13.6, u * 1.15, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'heron') {
    ctx.strokeStyle = '#31444a'; ctx.lineWidth = Math.max(2.5, u * 0.7);
    ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y - u * 6.5); ctx.stroke(); // post
    ctx.fillStyle = '#dfe6e2';
    ctx.beginPath(); ctx.ellipse(X + u * 0.4, Y - u * 8.2, u * 3.4, u * 1.7, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dfe6e2'; ctx.lineWidth = Math.max(2.5, u * 0.85);
    ctx.beginPath(); ctx.moveTo(X + u * 3, Y - u * 8.8);
    ctx.quadraticCurveTo(X + u * 5.4, Y - u * 11.5, X + u * 4.6, Y - u * 13.4); ctx.stroke();
    ctx.fillStyle = '#d9903a';
    ctx.beginPath(); ctx.moveTo(X + u * 4.6, Y - u * 13.4); ctx.lineTo(X + u * 7.6, Y - u * 12.7);
    ctx.lineTo(X + u * 4.8, Y - u * 12.5); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'eel') {
    ctx.strokeStyle = '#3c4f52'; ctx.lineWidth = Math.max(4, u * 1.9);
    ctx.beginPath(); ctx.arc(X, Y + u * 1, u * 6, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#3c4f52';
    ctx.beginPath(); ctx.arc(X + u * 5.9, Y - u * 1.6, u * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd968'; ctx.beginPath(); ctx.arc(X + u * 6.3, Y - u * 2.1, u * 0.4, 0, Math.PI * 2); ctx.fill();
  } else { // Lantern Hill
    ctx.fillStyle = '#46604e';
    ctx.beginPath(); ctx.moveTo(X - u * 11, Y);
    ctx.quadraticCurveTo(X, Y - u * 13, X + u * 11, Y); ctx.closePath(); ctx.fill();
    const flick = 0.8 + 0.25 * Math.sin(state.t * 6);
    ctx.fillStyle = 'rgba(255,205,90,' + (0.5 * flick) + ')';
    ctx.beginPath(); ctx.arc(X, Y - u * 10.6, u * 3.2 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd968'; ctx.beginPath(); ctx.arc(X, Y - u * 10.6, u * 1.05, 0, Math.PI * 2); ctx.fill();
  }
  // Horizon name + distance for the great landmarks: the eye is pulled
  // across the valley and told how far the pull is (open-world criterion 3).
  if (['Reed Crown', 'Salt Needle', 'Gull Arch', 'Lantern Hill'].includes(lm.name) &&
      X > 80 && X < LW.VIEW_W - 80 && Y > 90 && Y < 430) {
    const dist = Math.round(Math.hypot(lm.x - state.player.x, lm.z - state.player.z) / 10) * 10;
    const label = lm.name + ' · ' + dist + ' m';
    ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 16;
    const ly = Y - u * 19;
    if (ly < 128) return; // would hide behind HUD plates — skip, don't clip
    ctx.fillStyle = 'rgba(28,42,46,0.82)';
    ctx.beginPath(); ctx.roundRect(X - tw / 2, ly - 19, tw, 25, 6); ctx.fill();
    ctx.fillStyle = '#e8f0dc'; ctx.fillText(label, X, ly);
    ctx.strokeStyle = 'rgba(232,240,220,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X, ly + 6); ctx.lineTo(X, ly + 20); ctx.stroke();
  }
};

// The ferryman-atlas himself: ochre coat, ink hat, parcels on his back,
// leaning into hammer / pole / mud. Pose comes from what he is doing.
LW.drawFerryman = function drawFerryman(ctx, state) {
  const p = state.player;
  const onFerry = !!state.ferry || state.shot === 'delivery';
  const gy = onFerry ? state.tide + 0.55
    : Math.max(LW.groundHeight(p.x, p.z), state.tide - 0.15) + (LW.onInkedCauseway(state, p.x, p.z) ? 0.62 : 0.1);
  const feet = LW.projectPoint(state, p.x, gy, p.z);
  if (!feet) return;
  const H = 2.7 * feet.s; // stylised hero scale: reads at 384 and 192
  const lean = (p.lean || 0) + (p.moving ? 0.1 : 0);
  const stride = p.moving ? Math.sin(state.t * 6.4) : 0.55;
  const bob = p.moving ? Math.abs(Math.sin(state.t * 6.4)) * H * 0.03 : Math.sin(state.t * 1.8) * H * 0.008;
  const hipX = feet.x + lean * H * 0.22, hipY = feet.y - H * 0.5 - bob;
  const shX = feet.x + lean * H * 0.42, shY = feet.y - H * 0.84 - bob;
  // Shadow + wake/mud displacement trailing him.
  ctx.fillStyle = 'rgba(20,30,32,0.35)';
  ctx.beginPath(); ctx.ellipse(feet.x, feet.y + H * 0.02, H * 0.34, H * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  for (const splash of LW.mudSplashTrail(state)) {
    const sp = LW.projectPoint(state, splash.x, state.tide + 0.06, splash.z);
    if (sp) {
      ctx.strokeStyle = 'rgba(210,240,235,' + (0.75 * (1 - splash.age)) + ')';
      ctx.lineWidth = Math.max(1.5, H * 0.012);
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, H * (0.1 + splash.age * 0.3), H * (0.03 + splash.age * 0.08), 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (onFerry) {
    for (const ripple of LW.ferryWakeRipples(state, state.t)) {
      ctx.strokeStyle = 'rgba(210,240,235,' + (0.8 * (1 - ripple.age)) + ')';
      ctx.lineWidth = Math.max(1.5, H * 0.014);
      ctx.beginPath(); ctx.ellipse(feet.x - H * 0.2, feet.y + H * 0.16, H * ripple.radius * 0.5, H * ripple.radius * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Legs in waders, striding against the mud.
  ctx.strokeStyle = '#33241a'; ctx.lineCap = 'round'; ctx.lineWidth = H * 0.085;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY); ctx.lineTo(feet.x - stride * H * 0.2, feet.y - H * 0.24);
  ctx.lineTo(feet.x - stride * H * 0.3, feet.y);
  ctx.moveTo(hipX, hipY); ctx.lineTo(feet.x + stride * H * 0.22, feet.y - H * 0.26);
  ctx.lineTo(feet.x + stride * H * 0.34, feet.y - H * 0.03);
  ctx.stroke();
  // Parcels STRAPPED to his back — grounded stack resting on the coat,
  // lowest parcel seated at hip height, rope frame tying them to him.
  const carry = Math.max(state.carrying.length, state.shot ? 3 : 0);
  for (let i = 0; i < carry; i++) {
    const px = shX - H * (0.27 + i * 0.02), py = hipY - H * (0.12 + i * 0.17);
    ctx.fillStyle = ['#c9a15e', '#b98d4e', '#d9b878'][i % 3];
    ctx.strokeStyle = '#6b4a22'; ctx.lineWidth = Math.max(1.5, H * 0.01);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-0.05 + i * 0.045);
    ctx.fillRect(-H * 0.14, -H * 0.085, H * 0.28, H * 0.17);
    ctx.strokeRect(-H * 0.14, -H * 0.085, H * 0.28, H * 0.17);
    ctx.beginPath(); ctx.moveTo(-H * 0.14, 0); ctx.lineTo(H * 0.14, 0);
    ctx.moveTo(0, -H * 0.085); ctx.lineTo(0, H * 0.085); ctx.stroke();
    // Address label facing camera.
    ctx.fillStyle = '#f3e7c3'; ctx.fillRect(-H * 0.05, -H * 0.045, H * 0.1, H * 0.07);
    ctx.restore();
  }
  if (carry > 0) { // carry-frame rope over the stack into his belt
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = Math.max(2, H * 0.018);
    ctx.beginPath();
    ctx.moveTo(shX - H * 0.36, hipY - H * 0.04);
    ctx.lineTo(shX - H * 0.3, hipY - H * (0.1 + carry * 0.17));
    ctx.lineTo(shX - H * 0.04, shY + H * 0.04);
    ctx.stroke();
  }
  // Ochre coat with flare, belt, teal scarf snapping in the wind.
  ctx.fillStyle = '#d97c26';
  ctx.beginPath();
  ctx.moveTo(hipX - H * 0.24, hipY + H * 0.1);
  ctx.lineTo(shX - H * 0.17, shY);
  ctx.lineTo(shX + H * 0.19, shY + H * 0.02);
  ctx.lineTo(hipX + H * 0.26, hipY + H * 0.1);
  ctx.quadraticCurveTo(hipX, hipY + H * 0.2, hipX - H * 0.24, hipY + H * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,45,10,0.7)'; ctx.lineWidth = Math.max(1.5, H * 0.014); ctx.stroke();
  ctx.fillStyle = '#5a3410'; ctx.fillRect(hipX - H * 0.2, hipY - H * 0.06, H * 0.42, H * 0.07);
  ctx.fillStyle = '#ffd968'; ctx.fillRect(hipX + H * 0.02, hipY - H * 0.055, H * 0.09, H * 0.06);
  const scarfWave = Math.sin(state.t * 7) * H * 0.05;
  ctx.fillStyle = '#12707e';
  ctx.beginPath();
  ctx.moveTo(shX - H * 0.05, shY - H * 0.02);
  ctx.quadraticCurveTo(shX - H * 0.3, shY + H * 0.0 + scarfWave, shX - H * 0.42, shY + H * 0.1 + scarfWave);
  ctx.quadraticCurveTo(shX - H * 0.26, shY + H * 0.1, shX - H * 0.02, shY + H * 0.08);
  ctx.closePath(); ctx.fill();
  // Head + wide ink hat.
  const headX = shX + lean * H * 0.1, headY = shY - H * 0.14;
  ctx.fillStyle = '#d9a066';
  ctx.beginPath(); ctx.arc(headX, headY, H * 0.105, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3520';
  ctx.beginPath(); ctx.arc(headX + H * 0.03, headY + H * 0.05, H * 0.075, 0.15, Math.PI * 0.95); ctx.fill(); // beard
  ctx.fillStyle = '#1c1712';
  ctx.beginPath(); ctx.ellipse(headX, headY - H * 0.07, H * 0.24, H * 0.05, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(headX - H * 0.11, headY - H * 0.2, H * 0.22, H * 0.14);
  ctx.fillStyle = '#c8541e'; ctx.fillRect(headX - H * 0.11, headY - H * 0.1, H * 0.22, H * 0.045);
  // Arms + tool by pose: hammer raised mid-ink, pole planted on ferry,
  // handing a parcel over on delivery, swinging when walking.
  ctx.strokeStyle = '#c96a1e'; ctx.lineWidth = H * 0.052;
  const pose = state.shot === 'delivery' || state.shot === 'verb' ? 'hand'
    : state.inking || state.shot === 'cover' ? 'hammer'
    : onFerry ? 'pole' : 'walk';
  if (pose === 'hammer') {
    const raise = state.shot ? 1 : 0.5 + 0.5 * Math.sin(state.t * 3.4);
    // MALLET, unmistakable: long haft, big cylindrical wooden head with two
    // flat striking faces + iron bands, cocked back over the stake. Motion
    // ghosts trail the swing arc so the blow reads frozen mid-action.
    const handX = shX + H * (0.26 + raise * 0.08), handY = shY - H * (0.02 + raise * 0.18);
    const tipX = handX + H * 0.24, tipY = handY - H * 0.17;
    const haftAngle = Math.atan2(tipY - handY, tipX - handX);
    for (let g = 2; g >= 1; g--) { // swing-arc ghosts
      const ga = haftAngle - g * 0.34;
      const gx = handX + Math.cos(ga) * H * 0.34, gy2 = handY + Math.sin(ga) * H * 0.34;
      ctx.save(); ctx.translate(gx, gy2); ctx.rotate(ga + Math.PI / 2);
      ctx.fillStyle = 'rgba(90,61,32,' + (0.16 / g) + ')';
      ctx.fillRect(-H * 0.055, -H * 0.15, H * 0.11, H * 0.3);
      ctx.restore();
      ctx.strokeStyle = 'rgba(90,61,32,' + (0.22 / g) + ')'; ctx.lineWidth = H * 0.03;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(gx, gy2); ctx.stroke();
    }
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = H * 0.042; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handX - Math.cos(haftAngle) * H * 0.18, handY - Math.sin(haftAngle) * H * 0.18);
    ctx.lineTo(tipX + Math.cos(haftAngle) * H * 0.04, tipY + Math.sin(haftAngle) * H * 0.04); ctx.stroke();
    ctx.save(); ctx.translate(tipX, tipY); ctx.rotate(haftAngle + Math.PI / 2);
    // Barrel head: warm timber, shaded belly, pale flat faces, iron bands.
    ctx.fillStyle = '#8a5f30'; ctx.fillRect(-H * 0.075, -H * 0.17, H * 0.15, H * 0.34);
    ctx.fillStyle = 'rgba(60,38,16,0.45)'; ctx.fillRect(H * 0.02, -H * 0.17, H * 0.055, H * 0.34);
    ctx.fillStyle = '#d9b878';
    ctx.fillRect(-H * 0.075, -H * 0.17, H * 0.15, H * 0.045); // top striking face
    ctx.fillRect(-H * 0.075, H * 0.125, H * 0.15, H * 0.045); // bottom face
    ctx.fillStyle = '#2c343a';
    ctx.fillRect(-H * 0.082, -H * 0.115, H * 0.164, H * 0.035); // iron bands
    ctx.fillRect(-H * 0.082, H * 0.08, H * 0.164, H * 0.035);
    ctx.strokeStyle = 'rgba(40,26,12,0.8)'; ctx.lineWidth = Math.max(1.5, H * 0.008);
    ctx.strokeRect(-H * 0.075, -H * 0.17, H * 0.15, H * 0.34);
    ctx.restore();
    ctx.strokeStyle = '#c96a1e'; ctx.lineWidth = H * 0.052;
    ctx.beginPath(); ctx.moveTo(shX + H * 0.12, shY + H * 0.05);
    ctx.lineTo(handX, handY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(shX - H * 0.1, shY + H * 0.06);
    ctx.lineTo(handX - Math.cos(haftAngle) * H * 0.13, handY - Math.sin(haftAngle) * H * 0.13 + H * 0.03); ctx.stroke();
    // Gripping hands over the haft.
    ctx.fillStyle = '#d9a066';
    ctx.beginPath(); ctx.arc(handX, handY, H * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(handX - Math.cos(haftAngle) * H * 0.13, handY - Math.sin(haftAngle) * H * 0.13, H * 0.042, 0, Math.PI * 2);
    ctx.fill();
    // The stake he is about to drive, at his feet on the ink line.
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.min(9, H * 0.05);
    ctx.beginPath(); ctx.moveTo(feet.x + H * 0.52, feet.y + H * 0.02);
    ctx.lineTo(feet.x + H * 0.52, feet.y - H * 0.42); ctx.stroke();
    ctx.fillStyle = '#c8541e'; ctx.fillRect(feet.x + H * 0.46, feet.y - H * 0.48, H * 0.13, H * 0.08);
  } else if (pose === 'pole') {
    const plant = Math.sin(state.t * 1.9);
    const handX = shX + H * 0.34, handY = shY + H * 0.22 + plant * H * 0.06;
    ctx.beginPath(); ctx.moveTo(shX + H * 0.12, shY + H * 0.05); ctx.lineTo(handX, handY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(shX - H * 0.1, shY + H * 0.06); ctx.lineTo(shX + H * 0.2, shY + H * 0.34); ctx.stroke();
    ctx.strokeStyle = '#5a3d20'; ctx.lineWidth = H * 0.04;
    ctx.beginPath(); ctx.moveTo(handX - H * 0.18, handY - H * 0.55);
    ctx.lineTo(handX + H * 0.3, feet.y + H * 0.34); ctx.stroke();
  } else if (pose === 'hand') {
    ctx.beginPath(); ctx.moveTo(shX + H * 0.12, shY + H * 0.05);
    ctx.lineTo(shX + H * 0.52, shY + H * 0.24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(shX - H * 0.1, shY + H * 0.06);
    ctx.lineTo(shX - H * 0.3, shY + H * 0.36); ctx.stroke();
    ctx.fillStyle = '#c9a15e'; ctx.strokeStyle = '#6b4a22'; ctx.lineWidth = Math.max(1.5, H * 0.012);
    ctx.fillRect(shX + H * 0.46, shY + H * 0.1, H * 0.34, H * 0.26);
    ctx.strokeRect(shX + H * 0.46, shY + H * 0.1, H * 0.34, H * 0.26);
  } else {
    const swing = Math.sin(state.t * 6.4) * H * 0.16;
    ctx.beginPath(); ctx.moveTo(shX + H * 0.12, shY + H * 0.05);
    ctx.lineTo(shX + H * 0.24 + swing, shY + H * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(shX - H * 0.1, shY + H * 0.06);
    ctx.lineTo(shX - H * 0.24 - swing, shY + H * 0.42); ctx.stroke();
  }
  return { feet: feet, H: H };
};

// The hand ferry: flat hull, parcels, lantern, pole ripples.
LW.drawFerryBoat = function drawFerryBoat(ctx, state) {
  const p = state.player;
  const c = LW.projectPoint(state, p.x, state.tide + 0.5, p.z);
  if (!c) return;
  const w = 7.5 * c.s, h = 1.1 * c.s;
  ctx.fillStyle = '#4a3520';
  ctx.beginPath();
  ctx.moveTo(c.x - w / 2, c.y - h * 0.4); ctx.lineTo(c.x + w / 2, c.y - h * 0.4);
  ctx.lineTo(c.x + w * 0.38, c.y + h * 0.55); ctx.lineTo(c.x - w * 0.38, c.y + h * 0.55);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(c.x - w / 2, c.y - h * 0.62, w, h * 0.26);
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = Math.max(1.5, c.s * 0.09);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(c.x + i * w * 0.18, c.y - h * 0.36);
    ctx.lineTo(c.x + i * w * 0.15, c.y + h * 0.5); ctx.stroke();
  }
  // Lantern post at the bow.
  ctx.strokeStyle = '#3d2c1a'; ctx.lineWidth = Math.max(2, c.s * 0.12);
  ctx.beginPath(); ctx.moveTo(c.x + w * 0.42, c.y - h * 0.5);
  ctx.lineTo(c.x + w * 0.42, c.y - h * 2.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,205,90,0.45)';
  ctx.beginPath(); ctx.arc(c.x + w * 0.42, c.y - h * 2.7, c.s * 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd968';
  ctx.fillRect(c.x + w * 0.42 - c.s * 0.32, c.y - h * 2.7 - c.s * 0.4, c.s * 0.64, c.s * 0.8);
};

// Reeds bending in the wind + tide poles with drowning stripes.
LW.drawReedsAndTidePoles = function drawReedsAndTidePoles(ctx, state) {
  for (let i = 0; i < 58; i++) {
    const x = -72 + hash(i * 3.1) * 144, z = hash(i * 7.7) * 138;
    const gy = LW.groundHeight(x, z);
    if (gy < state.tide - 0.9 || gy > state.tide + 1.1) continue;
    const base = LW.projectPoint(state, x, Math.max(gy, state.tide - 0.2), z);
    if (!base || base.s < 2.4 || base.s > 34) continue;
    const bend = LW.reedBendAngle(state.t, x, z);
    ctx.strokeStyle = i % 3 ? '#5f7d4a' : '#7a8c3e';
    ctx.lineWidth = Math.max(1.2, base.s * 0.07);
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.moveTo(base.x + k * base.s * 0.22, base.y);
      ctx.quadraticCurveTo(base.x + k * base.s * 0.3 + bend * base.s * 0.7, base.y - base.s * 1.1,
        base.x + k * base.s * 0.36 + bend * base.s * 1.5, base.y - base.s * 1.9);
      ctx.stroke();
    }
  }
  for (const pole of LW.TIDE_POLES) {
    const gy = Math.max(LW.groundHeight(pole.x, pole.z), state.tide - 0.5);
    const base = LW.projectPoint(state, pole.x, gy - 0.4, pole.z);
    const top = LW.projectPoint(state, pole.x, gy + 2.6, pole.z);
    if (!base || !top || top.s < 3) continue;
    const stripes = 5, clear = LW.tidePoleStripesClear(state, pole);
    for (let i = 0; i < stripes; i++) {
      const y0 = base.y + (top.y - base.y) * (i / stripes);
      const y1 = base.y + (top.y - base.y) * ((i + 1) / stripes);
      ctx.strokeStyle = i >= stripes - clear ? (i === stripes - 1 ? '#c8321e' : '#f3e7c3') : '#12707e';
      ctx.lineWidth = Math.max(2, top.s * 0.2);
      ctx.beginPath(); ctx.moveTo(base.x, y0); ctx.lineTo(base.x, y1); ctx.stroke();
    }
  }
};

// Gulls fleeing inland ahead of the tide, wings frozen mid-beat.
LW.drawGullFlock = function drawGullFlock(ctx, state) {
  for (const g of state.gulls) {
    const p = LW.projectPoint(state, g.x, g.h + Math.sin(g.phase * 0.4) * 0.8, g.z);
    if (!p || p.s < 1.6) continue;
    const w = Math.max(11, p.s * 2.1), flap = Math.sin(g.phase) * w * 0.42;
    ctx.strokeStyle = '#2c4852'; ctx.lineWidth = Math.max(2.4, p.s * 0.22); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y + w * 0.12, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y + w * 0.12, p.x + w, p.y - flap);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.28, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  }
};

// The leaning bell frame + cache chest (discovery; not on the starting map).
LW.drawBellCache = function drawBellCache(ctx, state) {
  const c = LW.BELL_CACHE;
  const gy = Math.max(LW.groundHeight(c.x, c.z), state.tide - 0.2);
  const base = LW.projectPoint(state, c.x, gy, c.z);
  if (!base) return;
  const u = base.s, X = base.x, Y = base.y;
  ctx.strokeStyle = '#3d2c1a'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(3, u * 0.34);
  ctx.beginPath();
  ctx.moveTo(X - u * 2.6, Y); ctx.lineTo(X - u * 1.1, Y - u * 6.4); // leaning posts
  ctx.moveTo(X + u * 2.8, Y); ctx.lineTo(X + u * 0.9, Y - u * 6.1);
  ctx.moveTo(X - u * 1.7, Y - u * 6.2); ctx.lineTo(X + u * 1.5, Y - u * 6.5);
  ctx.stroke();
  // The drowned bell, green-bronze, half sunk in its frame.
  ctx.fillStyle = '#3f7a6a'; ctx.strokeStyle = '#2c554a'; ctx.lineWidth = Math.max(1.5, u * 0.1);
  ctx.beginPath();
  ctx.moveTo(X - u * 0.25, Y - u * 6.3);
  ctx.quadraticCurveTo(X - u * 1.5, Y - u * 5.2, X - u * 1.7, Y - u * 3.1);
  ctx.lineTo(X + u * 1.55, Y - u * 3.25);
  ctx.quadraticCurveTo(X + u * 1.3, Y - u * 5.3, X + u * 0.15, Y - u * 6.35);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2c554a'; ctx.fillRect(X - u * 1.85, Y - u * 3.35, u * 3.6, u * 0.42);
  // Cache chest with ink pots, lid open once discovered.
  ctx.fillStyle = '#5a3d20'; ctx.strokeStyle = '#33241a'; ctx.lineWidth = Math.max(1.5, u * 0.1);
  ctx.fillRect(X + u * 1.9, Y - u * 1.15, u * 2.3, u * 1.15);
  ctx.strokeRect(X + u * 1.9, Y - u * 1.15, u * 2.3, u * 1.15);
  if (state.cacheDiscovered) {
    ctx.save(); ctx.translate(X + u * 1.9, Y - u * 1.15); ctx.rotate(-0.85);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(0, -u * 0.5, u * 2.3, u * 0.5); ctx.restore();
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = '#14100c';
      ctx.fillRect(X + u * (2.25 + i * 0.95), Y - u * 1.75, u * 0.62, u * 0.62);
      ctx.fillStyle = '#f3e7c3'; ctx.fillRect(X + u * (2.25 + i * 0.95), Y - u * 1.5, u * 0.62, u * 0.2);
    }
  }
};

// Atlas Dock tally board + parcel store, painted in-world.
LW.drawDockTallyBoard = function drawDockTallyBoard(ctx, state) {
  const dock = LW.villageById('dock');
  const gy = Math.max(LW.groundHeight(dock.x + 6, dock.z - 3), state.tide);
  const base = LW.projectPoint(state, dock.x + 6, gy, dock.z - 3);
  if (!base || base.s < 4 || base.s > 26) return;
  const u = base.s;
  ctx.strokeStyle = '#3d2c1a'; ctx.lineWidth = Math.max(2.5, u * 0.24);
  ctx.beginPath();
  ctx.moveTo(base.x - u * 1.7, base.y); ctx.lineTo(base.x - u * 1.7, base.y - u * 4.6);
  ctx.moveTo(base.x + u * 1.7, base.y); ctx.lineTo(base.x + u * 1.7, base.y - u * 4.6);
  ctx.stroke();
  ctx.fillStyle = '#f3e7c3'; ctx.strokeStyle = '#241a10'; ctx.lineWidth = 2.5;
  ctx.fillRect(base.x - u * 2.5, base.y - u * 6.6, u * 5, u * 2.6);
  ctx.strokeRect(base.x - u * 2.5, base.y - u * 6.6, u * 5, u * 2.6);
  ctx.fillStyle = '#241a10'; ctx.textAlign = 'center';
  ctx.font = 'bold ' + Math.round(u * 0.78) + 'px Georgia, serif';
  const lines = LW.dockTallyLines(state);
  lines.forEach(function (ln, i) { ctx.fillText(ln, base.x, base.y - u * (5.85 - i * 0.85)); });
  // Parcel stack waiting at the store.
  for (let i = 0; i < Math.min(6, state.parcelsAtStore.length); i++) {
    const px = base.x + u * (3.6 + (i % 3) * 1.15), py = base.y - u * (0.55 + Math.floor(i / 3) * 1.05);
    ctx.fillStyle = '#c9a15e'; ctx.strokeStyle = '#6b4a22'; ctx.lineWidth = 1.5;
    ctx.fillRect(px - u * 0.5, py - u * 0.5, u, u * 0.85);
    ctx.strokeRect(px - u * 0.5, py - u * 0.5, u, u * 0.85);
  }
};

function textPlate(ctx, x, y, lines, opts) {
  opts = opts || {};
  const size = opts.size || 24;
  ctx.font = 'bold ' + size + 'px Georgia, serif';
  let w = 0;
  for (const ln of lines) w = Math.max(w, ctx.measureText(ln).width);
  w += 30;
  const h = lines.length * (size * 1.28) + 18;
  const px = Math.max(6, Math.min(LW.VIEW_W - w - 6, x - w / 2));
  const py = Math.max(6, Math.min(LW.VIEW_H - h - 6, y - h / 2));
  ctx.fillStyle = opts.bg || 'rgba(20,16,12,0.88)';
  ctx.strokeStyle = opts.border || '#d9903a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(px, py, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  lines.forEach(function (ln, i) {
    ctx.fillStyle = (opts.colors && opts.colors[i]) || opts.color || '#f6e7c8';
    ctx.fillText(ln, px + w / 2, py + 12 + size + i * size * 1.28);
  });
  return { x: px, y: py, w: w, h: h };
}

// HUD: cover carries exactly five text blocks — title strip, priced fork at
// the junction, giant TIDE over the flooding village, INKED/PARCELS counter,
// footer rule — plus the corner ink-map whose coastline matches the valley.
LW.drawHud = function drawHud(ctx, state) {
  const tally = LW.dockTallyScore(state);
  const shot = state.shot;
  // (1) Title strip.
  textPlate(ctx, 150, 34, ['LOWWATER ATLAS'], { size: 27 });
  // (4) Counter, same top row.
  textPlate(ctx, 800, 34, ['INKED ' + tally.inked + '/7 VILLAGES · PARCELS ' + tally.delivered + '/12'], { size: 23 });
  // Compass ribbon synced to camera + minimap: cardinal ticks slide with
  // yaw, village diamonds sit at their true bearings.
  if (shot === 'cover' || !shot) { // giant verb/delivery plates own centre-top there
    const cx0 = 386, cw = 252, cy0 = 60;
    ctx.fillStyle = 'rgba(20,34,38,0.85)';
    ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, 34, 8); ctx.fill();
    ctx.strokeStyle = '#d9903a'; ctx.lineWidth = 2; ctx.stroke();
    const yaw = state.camera.yaw;
    ctx.textAlign = 'center'; ctx.font = 'bold 17px Georgia, serif';
    for (const card of [['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2], ['SE', 3 * Math.PI / 4],
                        ['S', Math.PI], ['SW', -3 * Math.PI / 4], ['W', -Math.PI / 2], ['NW', -Math.PI / 4]]) {
      let rel = card[1] - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.05) continue;
      const tx = cx0 + cw / 2 + (rel / 1.05) * (cw / 2 - 14);
      ctx.fillStyle = card[0] === 'N' ? '#ffd968' : '#cfe0d8';
      ctx.fillText(card[0], tx, cy0 + 23);
    }
    for (const v of LW.VILLAGES) {
      let rel = Math.atan2(v.x - state.player.x, v.z - state.player.z) - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.05) continue;
      const tx = cx0 + cw / 2 + (rel / 1.05) * (cw / 2 - 14);
      ctx.fillStyle = state.villages[v.id].inked ? '#e08a2e' : '#9aa2a9';
      ctx.beginPath();
      ctx.moveTo(tx, cy0 + 27); ctx.lineTo(tx - 4, cy0 + 32); ctx.lineTo(tx + 4, cy0 + 32);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd968';
    ctx.beginPath(); ctx.moveTo(cx0 + cw / 2, cy0 + 2); ctx.lineTo(cx0 + cw / 2 - 5, cy0 - 4);
    ctx.lineTo(cx0 + cw / 2 + 5, cy0 - 4); ctx.closePath(); ctx.fill();
  }
  // Quest tracker under the title: the current job, its distance, its stake.
  if (shot === 'cover' || !shot) {
    const threat = LW.mostThreatenedVillage(state);
    if (threat) {
      const d = Math.round(Math.hypot(threat.village.x - state.player.x, threat.village.z - state.player.z));
      textPlate(ctx, 168, 92, ['QUEST: ink to ' + threat.village.name + ' · ' + d + ' m'],
        { size: 19, bg: 'rgba(90,18,10,0.88)', border: '#ffd968', color: '#fff3c4' });
    }
  }
  if (shot === 'cover' || !shot) {
    // (3) Giant TIDE number tied to the flooding grey village.
    const threat = LW.mostThreatenedVillage(state);
    if (threat && (shot === 'cover' || threat.secondsLeft < 180)) {
      const vp = LW.projectPoint(state, threat.village.x, 13.5, threat.village.z);
      const label = 'TIDE ' + LW.tideClockText(Math.max(0, threat.secondsLeft));
      textPlate(ctx, vp ? vp.x : 800, vp ? Math.max(132, vp.y) : 132, [label],
        { size: shot === 'cover' ? 56 : 40, bg: 'rgba(90,18,10,0.9)', border: '#ffd968', color: '#fff3c4' });
    }
    // (2) Priced fork at the junction.
    const fork = state.forkSign;
    if (fork) {
      const fp = LW.projectPoint(state, fork.x, 3.2, fork.z);
      textPlate(ctx, fp ? Math.max(490, Math.min(575, fp.x)) : 535,
        fp ? Math.max(364, Math.min(382, fp.y)) : 373,
        ['INK 60 m — 90 s, -2 ink pots', 'FERRY — +4 min, far village greys'],
        { size: shot === 'cover' ? 27 : 22, bg: 'rgba(243,231,195,0.95)', border: '#241a10',
          colors: ['#14100c', '#7a2410'] });
    }
  }
  if (shot === 'verb') {
    textPlate(ctx, 512, 118, ['+2 INK POTS'], { size: 66, bg: 'rgba(20,16,12,0.9)', color: '#ffd968' });
    textPlate(ctx, 512, 196, ['Drowned Bell Cache — inked onto the atlas'],
      { size: 26, bg: 'rgba(243,231,195,0.95)', border: '#8a2f16', color: '#5a1e0c' });
  }
  if (shot === 'delivery') {
    textPlate(ctx, 512, 116, [tally.delivered + '/12 PARCELS'], { size: 64, color: '#ffd968' });
  }
  // (5) Footer rule.
  textPlate(ctx, 400, 606, ['Inked roads stay. Grey villages flood.'], { size: 25 });
  // Corner ink-map inset (not on the full-map shot).
  if (shot !== 'map') {
    const mw = shot ? 288 : 224, mh = shot ? 210 : 184;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12;
    LW.drawInkMap(ctx, state, LW.VIEW_W - mw - 14, LW.VIEW_H - mh - 14, mw, mh, {});
    ctx.restore();
  }
  // Play-only lines: task, context prompt, first-seconds controls hint.
  if (!shot) {
    textPlate(ctx, 512, 92, [LW.nextParcelTask(state) + ' · ink pots ' + state.inkPots +
      ' · tide ' + LW.tideClockText(LW.RUN_SECONDS - state.t)], { size: 21 });
    if (state.prompt) textPlate(ctx, 512, 548, [state.prompt], { size: 24, color: '#ffd968' });
    if (state.t < 14 && !state.finished) {
      textPlate(ctx, 512, 150, ['WASD walk · mouse drag orbits camera · hold E to ink / ferry / deliver · M map'],
        { size: 21, bg: 'rgba(14,60,70,0.92)', border: '#7fd4dc' });
    }
    if (state.message && state.t - state.messageAt < 4) {
      textPlate(ctx, 512, 196, [state.message], { size: 26, color: '#ffd968' });
    }
    if (state.finished) {
      const s = tally;
      textPlate(ctx, 512, 300, [
        s.won ? 'THE ATLAS HOLDS — YOU WIN' : 'THE FINAL TIDE — RUN OVER',
        'Inked ' + s.inked + '/7 villages · parcels ' + s.delivered + '/12 · ink pots left ' + s.inkPots,
        'Score ' + s.points + ' — press R to run the tide again',
      ], { size: 32, color: '#ffd968' });
    }
  }
};

// Full ink-map screen (M key / 02-map shot): 7 villages, 14 priced routes,
// inked lit vs grey flooded exactly as the world, one giant number.
LW.drawFullMapScreen = function drawFullMapScreen(ctx, state) {
  ctx.fillStyle = '#17323b'; ctx.fillRect(0, 0, LW.VIEW_W, LW.VIEW_H);
  LW.drawInkMap(ctx, state, 36, 24, 952, 592, { full: true });
  const tally = LW.dockTallyScore(state);
  textPlate(ctx, 330, 72, ['INKED ' + tally.inked + '/7'], { size: 54, color: '#ffd968' });
  textPlate(ctx, 512, 606, ['Inked roads stay. Grey villages flood.'], { size: 24 });
};

// Whole frame: sky, ground, routes, landmarks, villages, cache, reeds,
// ferry, ferryman, gulls, HUD — painter-sorted by depth where it matters.
LW.renderValley = function renderValley(ctx, state) {
  if (state.mapOpen || state.shot === 'map') { LW.drawFullMapScreen(ctx, state); return; }
  LW.drawSkyAndHorizon(ctx, state);
  LW.drawValleyGround(ctx, state);
  for (const route of LW.ROUTES) LW.drawRouteLine(ctx, state, route);
  const cam = state.camera;
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const depthOf = function (x, z) { return (x - cam.tx) * fx + (z - cam.tz) * fz; };
  const actors = [];
  for (const lm of LW.LANDMARKS) actors.push({ d: depthOf(lm.x, lm.z), draw: function () { LW.drawLandmark(ctx, state, lm); } });
  for (const v of LW.VILLAGES) actors.push({ d: depthOf(v.x, v.z), draw: function () { LW.drawVillage(ctx, state, v); } });
  actors.push({ d: depthOf(LW.BELL_CACHE.x, LW.BELL_CACHE.z), draw: function () { LW.drawBellCache(ctx, state); } });
  actors.push({ d: depthOf(-28, 3), draw: function () { LW.drawDockTallyBoard(ctx, state); } });
  actors.sort(function (a, b) { return b.d - a.d; });
  for (const a of actors) a.draw();
  LW.drawReedsAndTidePoles(ctx, state);
  if (state.ferry || state.shot === 'delivery') LW.drawFerryBoat(ctx, state);
  LW.drawFerryman(ctx, state);
  LW.drawGullFlock(ctx, state);
  // Foreground reed silhouettes framing the bottom corners: nearest depth
  // layer, swaying — the camera sits IN the marsh, not above a diagram.
  ctx.lineCap = 'round';
  for (const sideX of [-30, LW.VIEW_W + 30]) {
    for (let i = 0; i < 9; i++) {
      const bx = sideX + (sideX < 0 ? 1 : -1) * hash(i * 7.1 + sideX) * 150;
      const bh = 90 + hash(i * 3.3 + sideX) * 130;
      const sway = Math.sin(state.t * 1.6 + i * 1.3) * 9;
      ctx.strokeStyle = i % 3 ? 'rgba(38,58,40,0.92)' : 'rgba(64,84,44,0.92)';
      ctx.lineWidth = 5 + hash(i + sideX) * 4;
      ctx.beginPath(); ctx.moveTo(bx, LW.VIEW_H + 6);
      ctx.quadraticCurveTo(bx + sway * 0.4, LW.VIEW_H - bh * 0.6, bx + sway + (sideX < 0 ? 16 : -16), LW.VIEW_H - bh);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90,60,30,0.95)'; // cattail head
      ctx.beginPath();
      ctx.ellipse(bx + sway + (sideX < 0 ? 16 : -16), LW.VIEW_H - bh - 8, 5, 15, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  LW.drawHud(ctx, state);
};
