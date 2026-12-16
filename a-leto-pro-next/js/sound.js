/* Fruit Delice — «Лето хрустит» — the crunch: procedural WebAudio, off by default, silent until the first click.
   Binds to <button class="sound" id="sound" aria-pressed="false">Звук хруста</button> (PAGES markup). */
(() => {
  'use strict';
  const KEY = 'fd-sound';
  let enabled = false, actx = null, noise = null, unlocked = false;
  try { enabled = localStorage.getItem(KEY) === '1'; } catch (e) {}

  const audio = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !unlocked) return null;
    if (!actx) {
      actx = new AC();
      const len = Math.floor(actx.sampleRate * 1.2);
      noise = actx.createBuffer(1, len, actx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const crack = Math.random() < 0.05 ? Math.random() * 2 - 1 : 0;
        d[i] = (Math.random() * 2 - 1) * 0.32 + crack * 0.95;
      }
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };

  // a dry, glassy crunch: a couple of loud cracks, then a scatter of small ones
  const crunch = (gain = 1) => {
    if (!enabled) return;
    const ctx = audio(); if (!ctx) return;
    const out = ctx.createGain(); out.gain.value = 0.55 * gain;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    out.connect(comp); comp.connect(ctx.destination);
    const n = 8 + Math.floor(Math.random() * 6);
    let t = ctx.currentTime + 0.01;
    for (let i = 0; i < n; i++) {
      const main = i < 2;
      const dur = main ? 0.05 + Math.random() * 0.05 : 0.012 + Math.random() * 0.04;
      const src = ctx.createBufferSource(); src.buffer = noise;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = main ? 1800 + Math.random() * 1800 : 2600 + Math.random() * 5200;
      bp.Q.value = main ? 0.8 : 1.2 + Math.random() * 2.4;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = main ? 420 : 1100;
      const g = ctx.createGain();
      const peak = main ? 1 : 0.2 + Math.random() * 0.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);
      src.start(t, Math.random() * 0.9, dur + 0.05);
      t += main ? 0.016 + Math.random() * 0.02 : 0.01 + Math.random() * 0.05;
    }
  };

  // the pack landing in the row: a soft, low-passed thud
  const thud = () => {
    if (!enabled) return;
    const ctx = audio(); if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    const src = ctx.createBufferSource(); src.buffer = noise;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.35, t + 0.005); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(ctx.destination);
    src.connect(lp); lp.connect(g2); g2.connect(ctx.destination);
    o.start(t); o.stop(t + 0.3); src.start(t, Math.random() * 0.8, 0.16);
  };

  const sync = btn => { if (btn) btn.setAttribute('aria-pressed', String(enabled)); };
  const bind = () => {
    const btn = document.getElementById('sound') || document.querySelector('.sound');
    sync(btn);
    if (!btn || btn._fd) return;
    btn._fd = true;
    btn.addEventListener('click', () => {
      enabled = !enabled; unlocked = true;
      try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
      sync(btn);
      if (enabled) crunch(0.9);
    });
  };
  // a remembered "on" stays silent until the reader's first click anywhere (autoplay policy + R6e)
  window.addEventListener('click', () => { unlocked = true; }, { capture: true, passive: true });

  window.FDSound = {
    get enabled() { return enabled; },
    crunch, thud, bind
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
