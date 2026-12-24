// tide-audio.js — original procedural audio (WebAudio, no assets, no
// network): an ambient tide wash + distant gull cries under the run, and
// short cues for hammering ink, poling the ferry, a parcel landing, and the
// flood alarm. Starts on first input, never blocks load. All sounds are
// synthesised here; nothing is copied from any existing game.
'use strict';
window.LW = window.LW || {};

LW.tideAudio = {
  ctx: null, master: null,
  startTideAudioOnFirstInput: function startTideAudioOnFirstInput() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.ambientTideWash();
    this.scheduleGullCries();
  },
  // Filtered noise breathing in and out like water over mud.
  ambientTideWash: function ambientTideWash() {
    const ctx = this.ctx, len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.16;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
  },
  scheduleGullCries: function scheduleGullCries() {
    const self = this;
    const cry = function () {
      if (!self.ctx) return;
      const t = self.ctx.currentTime;
      const osc = self.ctx.createOscillator(), g = self.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g); g.connect(self.master);
      osc.start(t); osc.stop(t + 0.35);
      setTimeout(cry, 4000 + Math.random() * 7000);
    };
    setTimeout(cry, 2500);
  },
  blip: function blip(freqA, freqB, dur, vol, type) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqB), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  hammerInkCue: function hammerInkCue() { this.blip(180, 70, 0.12, 0.22, 'triangle'); },
  ferryPoleCue: function ferryPoleCue() { this.blip(320, 180, 0.3, 0.1, 'sine'); },
  parcelDeliveredCue: function parcelDeliveredCue() {
    this.blip(660, 660, 0.14, 0.16, 'sine');
    const self = this; setTimeout(function () { self.blip(990, 990, 0.2, 0.16, 'sine'); }, 130);
  },
  villageInkedCue: function villageInkedCue() {
    const self = this;
    [523, 659, 784].forEach(function (f, i) {
      setTimeout(function () { self.blip(f, f, 0.3, 0.15, 'triangle'); }, i * 140);
    });
  },
  floodAlarmCue: function floodAlarmCue() { this.blip(880, 440, 0.7, 0.2, 'sawtooth'); },
};
