// main.js — LOWWATER ATLAS: walk and hand-ferry 12 parcels between 7 stilt
// villages, INKING causeways that stay raised and lit on the atlas while
// un-inked villages grey and flood. WASD walks, mouse drag orbits the camera,
// E inks / ferries / picks up / delivers, M opens the ink map, R restarts.
// 14 priced routes, 9 named landmarks, 13 named systems, 8-minute run.
'use strict';
(function lowwaterAtlasMain() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot'); // cover | map | verb | delivery (maker staging)

  function freshState() {
    const villages = {};
    for (const v of LW.VILLAGES) {
      villages[v.id] = { inked: v.inked, flooded: false, deliveredHere: 0 };
    }
    const routes = {};
    for (const r of LW.ROUTES) routes[r.id] = { inked: r.inked, progress: r.inked ? 1 : 0, fromId: r.a };
    return {
      t: 0, tide: LW.tideHeightAt(0), finished: false,
      villages: villages, routes: routes,
      player: { x: -27, z: 3, facing: 0.4, moving: false, lean: 0 },
      camera: Object.assign(LW.makeCamera(), { tx: -27, tz: 3, dist: 17, height: 8.5 }),
      carrying: [], parcelsAtStore: LW.parcelAddressList(), delivered: 0,
      inkPots: 7, inking: null, ferry: null, cacheDiscovered: false,
      gulls: LW.makeGullFlock(26), mapOpen: false, shot: null,
      prompt: '', message: '', messageAt: -99, forkSign: null, routeChoice: 0,
    };
  }

  // Maker staging for the four screenshots: one consistent mid-run moment —
  // 5/7 villages inked, 7/12 parcels delivered, Rookwater greying in 01:40 —
  // rendered by the game's own code, never composited.
  function stageShot(state, name) {
    state.shot = name;
    state.t = 320; // Rookwater floods at 420: TIDE 01:40
    state.tide = LW.tideHeightAt(state.t);
    for (const id of ['mudlark', 'palefen']) state.villages[id].inked = true;
    for (const id of ['r04', 'r06']) { state.routes[id].inked = true; state.routes[id].progress = 1; }
    state.routes.r07.progress = 0.5; state.routes.r07.fromId = 'tern';
    state.delivered = 7;
    state.carrying = ['rook', 'rook', 'highstilt'];
    state.parcelsAtStore = ['palefen', 'highstilt'];
    state.inkPots = 3;
    state.cacheDiscovered = name !== 'cover';
    const head = LW.causewayHeadPoint(state, LW.routeById('r07'));
    state.forkSign = { x: head.x + 8.5, z: head.z - 3 };
    if (name === 'cover') {
      state.player.x = head.x; state.player.z = head.z;
      state.player.facing = 0.65; state.player.lean = 0.22;
      state.inking = { routeId: 'r07', fromId: 'tern', progress: 0.5 };
      state.camera = { yaw: 0.35, pitch: -0.08, dist: 6.5, height: 3.4, focal: 600, tx: head.x + 2.5, tz: head.z + 1.5 };
    } else if (name === 'verb') {
      state.player.x = LW.BELL_CACHE.x - 3.4; state.player.z = LW.BELL_CACHE.z - 2.6;
      state.player.facing = 0.7; state.player.lean = 0.18;
      state.camera = { yaw: 0.5, pitch: -0.06, dist: 17, height: 6.2, focal: 620, tx: LW.BELL_CACHE.x + 1.5, tz: LW.BELL_CACHE.z + 1.5 };
    } else if (name === 'delivery') {
      state.player.x = 8.5; state.player.z = 86.5;
      state.player.facing = 0.5; state.player.lean = 0.2;
      state.ferry = { routeId: 'r13', fromId: 'brine', progress: 0.96, polePhase: 1.2 };
      state.camera = { yaw: 0.32, pitch: -0.06, dist: 14, height: 5.2, focal: 620, tx: 13, tz: 89 };
    } else if (name === 'map') {
      state.player.x = head.x; state.player.z = head.z;
    }
    return state;
  }

  let state = freshState();
  if (shot) stageShot(state, shot);

  const keys = {};
  let dragging = false, lastMX = 0, lastMY = 0;
  function firstInput() { LW.tideAudio.startTideAudioOnFirstInput(); }
  addEventListener('keydown', function (e) {
    firstInput();
    keys[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === 'm' && !shot) state.mapOpen = !state.mapOpen;
    if (e.key.toLowerCase() === 'q') state.routeChoice++;
    if (e.key.toLowerCase() === 'r' && !shot) { state = freshState(); say('A new tide. Ink roads before they grey.'); }
    if (['arrowup', 'arrowdown', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  });
  addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('pointerdown', function (e) {
    firstInput(); dragging = true; lastMX = e.clientX; lastMY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    state.camera.yaw -= (e.clientX - lastMX) * 0.005;
    state.camera.pitch = Math.max(-0.35, Math.min(0.45, state.camera.pitch + (e.clientY - lastMY) * 0.003));
    lastMX = e.clientX; lastMY = e.clientY;
  });
  canvas.addEventListener('pointerup', function () { dragging = false; });
  canvas.addEventListener('wheel', function (e) {
    state.camera.dist = Math.max(8, Math.min(26, state.camera.dist + Math.sign(e.deltaY) * 1.6));
  }, { passive: true });

  function say(msg) { state.message = msg; state.messageAt = state.t; status.textContent = msg; }

  // What E would do here, in priority order — also the on-screen prompt.
  function contextAction() {
    const p = state.player;
    if (state.ferry) return { kind: 'ferry', label: 'Poling… hold W to pole harder' };
    if (state.inking) return { kind: 'inking', label: 'Hold E — hammering the causeway metre by metre' };
    if (!state.cacheDiscovered && Math.hypot(p.x - LW.BELL_CACHE.x, p.z - LW.BELL_CACHE.z) < 5) {
      return { kind: 'cache', label: 'E — search the drowned bell cache' };
    }
    const near = LW.nearestVillage(p.x, p.z, 9);
    if (near && LW.parcelsWaitingFor(state, near.id) > 0 && !state.villages[near.id].flooded) {
      return { kind: 'deliver', village: near, label: 'E — deliver ' + LW.parcelsWaitingFor(state, near.id) + ' parcels to ' + near.name };
    }
    if (near && near.id === 'dock' && state.parcelsAtStore.length > 0 && state.carrying.length < LW.MAX_CARRY) {
      return { kind: 'pickup', label: 'E — pick up parcels at the dock store (' + state.parcelsAtStore.length + ' waiting)' };
    }
    if (near) {
      const options = [];
      for (const route of LW.routesAtVillage(near.id)) {
        const farId = route.a === near.id ? route.b : route.a;
        const far = LW.villageById(farId);
        if (route.kind === 'ink' && !state.routes[route.id].inked && state.routes[route.id].progress === 0) {
          options.push({ kind: 'ink', route: route, fromId: near.id, far: far,
            label: 'Hold E — ' + LW.routePriceSign(route) + ' to ' + far.name + ' (Q: other route)' });
        } else if (route.kind === 'ferry') {
          options.push({ kind: 'board', route: route, fromId: near.id, far: far,
            label: 'E — ' + LW.routePriceSign(route) + ' to ' + far.name + ' (Q: other route)' });
        }
      }
      if (options.length) return options[state.routeChoice % options.length];
    }
    return null;
  }

  let eWasDown = false, hammerCueAt = 0, poleCueAt = 0;
  function update(dt) {
    if (state.shot) return; // staged maker frame: frozen mid-pose
    const events = LW.advanceTideClock(state, dt);
    for (const ev of events) {
      if (ev.type === 'flooded') { say(ev.village.name + ' has greyed and flooded. Its parcels are lost.'); LW.tideAudio.floodAlarmCue(); }
      if (ev.type === 'final-tide') say('The final tide is in.');
    }
    LW.updateGullFlock(state, dt);
    const p = state.player;
    const action = contextAction();
    state.prompt = action ? action.label : '';
    const eDown = !!keys['e'];
    const ePressed = eDown && !eWasDown;
    eWasDown = eDown;

    if (state.ferry) {
      const landed = LW.poleFerryStroke(state, dt, !!keys['w']);
      if (state.t - poleCueAt > 1.1) { poleCueAt = state.t; LW.tideAudio.ferryPoleCue(); }
      if (landed) say('Landed at ' + landed.village.name + '.');
    } else if (state.inking) {
      if (eDown) {
        const done = LW.hammerCausewayMetres(state, dt * 3.2); // hammering compresses sign-seconds
        const head = LW.causewayHeadPoint(state, LW.routeById(state.inking ? state.inking.routeId : 'r07'));
        if (state.inking) { p.x = head.x; p.z = head.z; p.lean = 0.24; }
        if (state.t - hammerCueAt > 0.55) { hammerCueAt = state.t; LW.tideAudio.hammerInkCue(); }
        if (done) {
          p.lean = 0;
          say(done.village.name + ' is inked open — beacon lit, road stays.');
          LW.tideAudio.villageInkedCue();
        }
      }
    } else {
      // Walk: WASD in camera space, mud/causeway/water set the weight.
      let mx = 0, mz = 0;
      const fx = Math.sin(state.camera.yaw), fz = Math.cos(state.camera.yaw);
      const rx = Math.cos(state.camera.yaw), rz = -Math.sin(state.camera.yaw);
      if (keys['w'] || keys['arrowup']) { mx += fx; mz += fz; }
      if (keys['s'] || keys['arrowdown']) { mx -= fx; mz -= fz; }
      if (keys['d'] || keys['arrowright']) { mx += rx; mz += rz; }
      if (keys['a'] || keys['arrowleft']) { mx -= rx; mz -= rz; }
      const len = Math.hypot(mx, mz);
      p.moving = len > 0 && !state.mapOpen && !state.finished;
      if (p.moving) {
        const feel = LW.mudWalkingFeel(state, p.x, p.z);
        const speed = 7.2 * feel.speed;
        p.x = Math.max(-76, Math.min(76, p.x + (mx / len) * speed * dt));
        p.z = Math.max(-6, Math.min(146, p.z + (mz / len) * speed * dt));
        p.facing = Math.atan2(mx, mz);
        p.lean = feel.lean;
      } else p.lean *= 0.9;
      if (action && ePressed && action.kind === 'cache') {
        state.cacheDiscovered = true;
        state.inkPots += LW.BELL_CACHE.inkPots;
        say('Drowned Bell Cache discovered — +2 ink pots, inked onto the atlas.');
        LW.tideAudio.villageInkedCue();
      } else if (action && ePressed && action.kind === 'deliver') {
        const landed = LW.deliverParcelsToVillage(state, action.village.id);
        say(landed + ' parcels ashore at ' + action.village.name + ' — beacon flares.');
        LW.tideAudio.parcelDeliveredCue();
      } else if (action && ePressed && action.kind === 'pickup') {
        say('Picked up ' + LW.pickUpParcelsAtStore(state) + ' parcels. ' + LW.nextParcelTask(state) + '.');
      } else if (action && action.kind === 'ink' && eDown) {
        const job = LW.beginInkingCauseway(state, action.route, action.fromId);
        if (job) { state.inking = job; say('Inking to ' + action.far.name + ' — hold E, metre by metre.'); }
        else say('Not enough ink pots (' + action.route.inkPots + ' needed). Find more ink.');
      } else if (action && ePressed && action.kind === 'board') {
        LW.boardFerry(state, action.route, action.fromId);
        say('Poling the long channel to ' + action.far.name + '. The tide does not wait.');
        LW.tideAudio.ferryPoleCue();
      }
    }
    // Camera follows the ferryman; drag orbits, wheel zooms.
    state.camera.tx += (p.x - state.camera.tx) * Math.min(1, dt * 4);
    state.camera.tz += (p.z - state.camera.tz) * Math.min(1, dt * 4);
    state.forkSign = action && (action.kind === 'ink' || action.kind === 'board')
      ? { x: p.x + 3, z: p.z + 6 } : null;
    if (!state.finished && LW.dockTallyScore(state).won && state.delivered >= LW.TOTAL_PARCELS) {
      state.finished = true; say('Every village inked, every parcel home.');
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    LW.renderValley(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
