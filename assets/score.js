// The intro's score, synthesised live with Web Audio and timed to the walk: a hum in the walls, lights that buzz and stutter,
// footsteps, a heartbeat that speeds up, whispers, a glitch when every screen turns to her, her screen waking, the dive, the hit.
// Browsers only allow sound after a click or a key, so it can join the walk late: begin(offset) starts at that point of the timeline.
export function makeScore({ WALK, SIT, DIVE }, ctxIn) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC && !ctxIn) return null;
  const END = WALK + SIT + DIVE;
  const ctx = ctxIn || new AC();
  const out = ctx.createGain(); out.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4;
  const mute = ctx.createGain(); mute.gain.value = 1;
  out.connect(comp).connect(mute).connect(ctx.destination);
  const rev = ctx.createConvolver(), L = Math.floor(ctx.sampleRate * 3.8), ir = ctx.createBuffer(2, L, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.8); }
  rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; rev.connect(wet).connect(out);
  const NB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const noise = (at, dur) => { const s = ctx.createBufferSource(); s.buffer = NB; s.loop = true; s.start(at, Math.random() * 1.5); s.stop(at + dur + .05); return s; };
  const osc = (type, f, at, dur) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.start(at); o.stop(at + Math.max(.1, dur) + .05); return o; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 1; return b; };
  const env = (g, at, peak, a, d) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + a + d); };
  const pan = p => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = p; return n; };
  // a parameter that follows the timeline: [[seconds, value], ...]; joins at the right value when the walk is already under way
  const curve = (param, T, now, pts) => {
    const v = x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (x - a) / (b - a); } return pts[pts.length - 1][1]; };
    param.setValueAtTime(v(now - T), now); pts.forEach(([x, val]) => { if (T + x > now) param.linearRampToValueAtTime(val, T + x); });
  };
  let buzzG = null, started = false, lastFlick = 0;

  function start(off) {
    if (started) return; started = true;
    const now = ctx.currentTime + .04, T = now - off, left = Math.max(.5, END - off), fut = x => T + x > now;
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(.85, now + (off > .5 ? .6 : 1.4));
    // the hum in the walls: two detuned saws and a sub, through a filter that opens as she walks and tears open in the dive
    const droneF = filt('lowpass', 150, 7), drone = ctx.createGain();
    curve(drone.gain, T, now, [[0, 0], [2.5, .28], [5.52, .28], [5.58, .015], [6.4, .28], [END, .28]]);
    curve(droneF.frequency, T, now, [[0, 150], [WALK, 420], [WALK + SIT, 260], [END, 1600]]);
    [['sawtooth', 55], ['sawtooth', 55.37], ['sine', 27.5]].forEach(([ty, f]) => osc(ty, f, now, left + 4).connect(droneF));
    const lfo = osc('sine', .09, now, left + 4), lg = ctx.createGain(); lg.gain.value = 70; lfo.connect(lg).connect(droneF.frequency);
    droneF.connect(drone).connect(out);
    // a cluster that should not be played together, swelling under everything
    const pad = ctx.createGain(), pbp = filt('bandpass', 720, .7);
    curve(pad.gain, T, now, [[0, 0], [5, .045], [WALK, .085], [END, .03]]);
    [233.08, 246.94, 329.63].forEach(f => { const o = osc('triangle', f, now, left + 3), v = osc('sine', 3.5 + Math.random() * 2.5, now, left + 3), vg = ctx.createGain(); vg.gain.value = f * .005; v.connect(vg).connect(o.frequency); o.connect(pad); });
    pad.connect(pbp); pbp.connect(rev); pbp.connect(out);
    // the strip lights
    if (fut(WALK + SIT)) { buzzG = ctx.createGain(); curve(buzzG.gain, T, now, [[0, .012], [WALK + SIT, .012], [WALK + SIT + .4, 0]]); osc('square', 120, now, WALK + SIT + .4 - (now - T)).connect(filt('bandpass', 2400, 2)).connect(buzzG).connect(out); }
    // footsteps on the head-bob's beat
    let side = 1;
    for (let t = Math.PI / 5.6; t < WALK - .15; t += Math.PI / 5.6) {
      side = -side; if (!fut(t)) continue;
      const at = T + t, g = ctx.createGain(), p = pan(.18 * side), o = osc('sine', 85, at, .25);
      o.frequency.exponentialRampToValueAtTime(42, at + .14); env(g, at, .2, .005, .2); o.connect(g);
      const ng = ctx.createGain(); env(ng, at, .09, .003, .06); noise(at, .1).connect(filt('lowpass', 420, 1)).connect(ng).connect(p); g.connect(p); p.connect(out); p.connect(rev);
    }
    // a heartbeat that won't slow down
    for (let t = 1.8; t < END - .4;) { const iv = 1.12 - .52 * (t / END); [[0, .42], [.17, .28]].forEach(([dt, v]) => { if (!fut(t + dt)) return; const at = T + t + dt, g = ctx.createGain(), o = osc('sine', 54, at, .3); o.frequency.exponentialRampToValueAtTime(36, at + .2); env(g, at, v, .008, .26); o.connect(filt('lowpass', 140, 1)).connect(g).connect(out); }); t += iv; }
    // whispers: breath-shaped noise that wanders across the room
    for (let t = Math.max(1.2, off + .4); t < WALK + SIT; t += 1.5 + Math.random() * 2.1) {
      const at = T + t, bp = filt('bandpass', 1500 + Math.random() * 1600, 9), g = ctx.createGain(), p = pan(Math.random() * 1.6 - .8);
      bp.frequency.linearRampToValueAtTime(bp.frequency.value + (Math.random() - .5) * 1200, at + 1.2);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.06, at + .3); g.gain.linearRampToValueAtTime(0, at + 1.35);
      noise(at, 1.4).connect(bp).connect(g).connect(p); p.connect(rev); p.connect(out);
    }
    // every screen turns to her: bit-crushed noise, a jumping square, a high pair of voices, then the room drops out
    if (fut(5.0)) {
      const gt = T + 5.0, crush = ctx.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.round((i / 128 - 1) * 3) / 3; crush.curve = cv;
      const sq = osc('square', 300, gt, .6); for (let k = 0; k < 12; k++) sq.frequency.setValueAtTime(110 + Math.random() * 900, gt + k * .048);
      const sg = ctx.createGain(); sg.gain.setValueAtTime(0, gt); sg.gain.linearRampToValueAtTime(.07, gt + .02); sg.gain.setValueAtTime(.07, gt + .5); sg.gain.linearRampToValueAtTime(0, gt + .56); sq.connect(crush).connect(sg).connect(out);
      const ngl = ctx.createGain(); ngl.gain.setValueAtTime(0, gt); ngl.gain.linearRampToValueAtTime(.06, gt + .02); ngl.gain.setValueAtTime(.06, gt + .52); ngl.gain.linearRampToValueAtTime(0, gt + .56); noise(gt, .6).connect(filt('highpass', 1800, .7)).connect(ngl).connect(out);
      [880, 1318.5].forEach(f => { const o = osc('sine', f, gt, 1.4), v = osc('sine', 7, gt, 1.4), vg = ctx.createGain(), g = ctx.createGain(); vg.gain.value = 9; v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0, gt); g.gain.linearRampToValueAtTime(.035, gt + .08); g.gain.linearRampToValueAtTime(0, gt + 1.3); o.connect(g); g.connect(rev); g.connect(out); });
    }
    // her screen wakes
    if (fut(WALK - .6)) { const bt = T + WALK - .6, bo = osc('sine', 180, bt, 1.4), bg = ctx.createGain(); bo.frequency.exponentialRampToValueAtTime(1300, bt + 1.2); bg.gain.setValueAtTime(0, bt); bg.gain.linearRampToValueAtTime(.04, bt + .2); bg.gain.linearRampToValueAtTime(0, bt + 1.3); bo.connect(bg); bg.connect(out); bg.connect(rev);
      const pc = ctx.createGain(); env(pc, bt, .12, .004, .08); noise(bt, .12).connect(filt('bandpass', 900, 2)).connect(pc).connect(out); }
    // the dive: a riser that pulls you into the glass
    if (fut(WALK + SIT)) { const dt = T + WALK + SIT, rb = filt('bandpass', 300, 3), rg = ctx.createGain();
      rb.frequency.setValueAtTime(300, dt); rb.frequency.exponentialRampToValueAtTime(7000, dt + DIVE); rg.gain.setValueAtTime(0, dt); rg.gain.linearRampToValueAtTime(.16, dt + DIVE - .1); rg.gain.linearRampToValueAtTime(0, dt + DIVE + .05);
      noise(dt, DIVE + .1).connect(rb).connect(rg).connect(out);
      const ro = osc('sawtooth', 110, dt, DIVE + .1), rog = ctx.createGain(); ro.frequency.exponentialRampToValueAtTime(880, dt + DIVE); rog.gain.setValueAtTime(0, dt); rog.gain.linearRampToValueAtTime(.05, dt + DIVE - .1); rog.gain.linearRampToValueAtTime(0, dt + DIVE + .05); ro.connect(filt('lowpass', 2400, 1)).connect(rog).connect(out); }
    // the hit as the screen goes white, then everything falls away
    const ht = Math.max(now + .05, T + END - .25), bm = osc('sine', 70, ht, 2.4), bmg = ctx.createGain(); bm.frequency.exponentialRampToValueAtTime(26, ht + 1.4); env(bmg, ht, .95, .01, 2.2); bm.connect(bmg).connect(out);
    const hg = ctx.createGain(); env(hg, ht, .4, .005, .6); noise(ht, .8).connect(filt('lowpass', 1100, .8)).connect(hg).connect(out);
    const sh = ctx.createGain(); env(sh, ht, .07, .01, 1.6); noise(ht, 1.8).connect(filt('highpass', 6500, .7)).connect(sh); sh.connect(rev); sh.connect(out);
    out.gain.setValueAtTime(.85, ht + .4); out.gain.linearRampToValueAtTime(0, ht + 3.4);
    if (!ctxIn) setTimeout(() => { try { ctx.close(); } catch (e) { } }, (ht - now + 4) * 1000);
  }
  return {
    ctx,
    async begin(off = 0) { try { if (ctx.resume) await ctx.resume(); } catch (e) { } start(Math.max(0, Math.min(off, END - .3))); },
    flicker() {   // a lamp stutters: the buzz drops out with a click
      if (!buzzG) return; const n = ctx.currentTime; if (n - lastFlick < .25) return; lastFlick = n;
      buzzG.gain.cancelScheduledValues(n); buzzG.gain.setValueAtTime(0, n); buzzG.gain.setValueAtTime(.03, n + .05); buzzG.gain.linearRampToValueAtTime(.012, n + .22);
      const g = ctx.createGain(); env(g, n, .05, .002, .03); noise(n, .05).connect(filt('highpass', 3000, .7)).connect(g).connect(out);
    },
    setMuted(m) { mute.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .05); },
    stop() { try { const n = ctx.currentTime; out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(out.gain.value, n); out.gain.linearRampToValueAtTime(0, n + .5); setTimeout(() => { try { ctx.close(); } catch (e) { } }, 900); } catch (e) { } },
  };
}
