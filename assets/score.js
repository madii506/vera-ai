// The intro's score, synthesised live with Web Audio and timed to the walk: a hum in the walls, lights that buzz and stutter,
// footsteps, a heartbeat that speeds up, whispers, a glitch when every screen turns to her, her screen waking, the dive, the hit.
export function makeScore({ WALK, SIT, DIVE }, ctxIn) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC && !ctxIn) return null;
  const END = WALK + SIT + DIVE;
  const ctx = ctxIn || new AC();
  const out = ctx.createGain(); out.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4;
  const mute = ctx.createGain(); mute.gain.value = 1;
  out.connect(comp).connect(mute).connect(ctx.destination);
  // a dark room: generated impulse response
  const rev = ctx.createConvolver(), L = Math.floor(ctx.sampleRate * 3.8), ir = ctx.createBuffer(2, L, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.8); }
  rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; rev.connect(wet).connect(out);
  const NB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const noise = (at, dur) => { const s = ctx.createBufferSource(); s.buffer = NB; s.loop = true; s.start(at, Math.random() * 1.5); s.stop(at + dur + .05); return s; };
  const osc = (type, f, at, dur) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.start(at); o.stop(at + dur + .05); return o; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 1; return b; };
  const env = (g, at, peak, a, d) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + a + d); };
  const pan = p => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = p; return n; };
  let buzzG = null, drone = null, droneF = null, lastFlick = 0, started = false;

  function start() {
    if (started) return; started = true;
    const T = ctx.currentTime + .05;
    out.gain.setValueAtTime(0, T); out.gain.linearRampToValueAtTime(.85, T + 1.4);
    // the hum in the walls: two detuned saws and a sub, through a filter that slowly opens as she walks
    droneF = filt('lowpass', 150, 7); drone = ctx.createGain();
    drone.gain.setValueAtTime(0, T); drone.gain.linearRampToValueAtTime(.28, T + 2.5);
    droneF.frequency.setValueAtTime(150, T); droneF.frequency.linearRampToValueAtTime(420, T + WALK); droneF.frequency.linearRampToValueAtTime(260, T + WALK + SIT);
    [['sawtooth', 55], ['sawtooth', 55.37], ['sine', 27.5]].forEach(([ty, f]) => osc(ty, f, T, END + 4).connect(droneF));
    const lfo = osc('sine', .09, T, END + 4), lg = ctx.createGain(); lg.gain.value = 70; lfo.connect(lg).connect(droneF.frequency);
    droneF.connect(drone).connect(out);
    // a cluster that should not be played together, swelling under everything
    const pad = ctx.createGain(), pbp = filt('bandpass', 720, .7);
    pad.gain.setValueAtTime(0, T); pad.gain.linearRampToValueAtTime(.045, T + 5); pad.gain.linearRampToValueAtTime(.085, T + WALK); pad.gain.linearRampToValueAtTime(.03, T + END);
    [233.08, 246.94, 329.63].forEach(f => { const o = osc('triangle', f, T, END + 3), v = osc('sine', 3.5 + Math.random() * 2.5, T, END + 3), vg = ctx.createGain(); vg.gain.value = f * .005; v.connect(vg).connect(o.frequency); o.connect(pad); });
    pad.connect(pbp); pbp.connect(rev); pbp.connect(out);
    // the strip lights
    buzzG = ctx.createGain(); buzzG.gain.value = .012; osc('square', 120, T, WALK + SIT + .4).connect(filt('bandpass', 2400, 2)).connect(buzzG).connect(out);
    buzzG.gain.setValueAtTime(.012, T + WALK + SIT); buzzG.gain.linearRampToValueAtTime(0, T + WALK + SIT + .4);
    // footsteps on the head-bob's beat, left, right
    let side = 1;
    for (let t = Math.PI / 5.6; t < WALK - .15; t += Math.PI / 5.6) {
      const at = T + t, g = ctx.createGain(), p = pan(.18 * (side = -side)), o = osc('sine', 85, at, .25);
      o.frequency.exponentialRampToValueAtTime(42, at + .14); env(g, at, .2, .005, .2); o.connect(g);
      const ng = ctx.createGain(); env(ng, at, .09, .003, .06); noise(at, .1).connect(filt('lowpass', 420, 1)).connect(ng).connect(p); g.connect(p); p.connect(out); p.connect(rev);
    }
    // a heartbeat that won't slow down
    for (let t = 1.8; t < END - .4;) { const iv = 1.12 - .52 * (t / END); [[0, .42], [.17, .28]].forEach(([dt, v]) => { const at = T + t + dt, g = ctx.createGain(), o = osc('sine', 54, at, .3); o.frequency.exponentialRampToValueAtTime(36, at + .2); env(g, at, v, .008, .26); o.connect(filt('lowpass', 140, 1)).connect(g).connect(out); }); t += iv; }
    // whispers: breath-shaped noise that wanders across the room
    for (let t = 1.2; t < WALK + SIT; t += 1.5 + Math.random() * 2.1) {
      const at = T + t, bp = filt('bandpass', 1500 + Math.random() * 1600, 9), g = ctx.createGain(), p = pan(Math.random() * 1.6 - .8);
      bp.frequency.linearRampToValueAtTime(bp.frequency.value + (Math.random() - .5) * 1200, at + 1.2);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.06, at + .3); g.gain.linearRampToValueAtTime(0, at + 1.35);
      noise(at, 1.4).connect(bp).connect(g).connect(p); p.connect(rev); p.connect(out);
    }
    // every screen turns to her: bit-crushed noise, a jumping square, a high pair of voices, then the room drops out
    const gt = T + 5.0, crush = ctx.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.round((i / 128 - 1) * 3) / 3; crush.curve = cv;
    const sq = osc('square', 300, gt, .6); for (let k = 0; k < 12; k++) sq.frequency.setValueAtTime(110 + Math.random() * 900, gt + k * .048);
    const sgain = ctx.createGain(); sgain.gain.setValueAtTime(0, gt); sgain.gain.linearRampToValueAtTime(.07, gt + .02); sgain.gain.setValueAtTime(.07, gt + .5); sgain.gain.linearRampToValueAtTime(0, gt + .56);
    sq.connect(crush).connect(sgain).connect(out);
    const ngl = ctx.createGain(); ngl.gain.setValueAtTime(0, gt); ngl.gain.linearRampToValueAtTime(.06, gt + .02); ngl.gain.setValueAtTime(.06, gt + .52); ngl.gain.linearRampToValueAtTime(0, gt + .56); noise(gt, .6).connect(filt('highpass', 1800, .7)).connect(ngl).connect(out);
    [880, 1318.5].forEach(f => { const o = osc('sine', f, gt, 1.4), v = osc('sine', 7, gt, 1.4), vg = ctx.createGain(), g = ctx.createGain(); vg.gain.value = 9; v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0, gt); g.gain.linearRampToValueAtTime(.035, gt + .08); g.gain.linearRampToValueAtTime(0, gt + 1.3); o.connect(g); g.connect(rev); g.connect(out); });
    drone.gain.setValueAtTime(.28, gt + .52); drone.gain.linearRampToValueAtTime(.015, gt + .58); drone.gain.linearRampToValueAtTime(.28, gt + 1.4);
    // her screen wakes: a rising tone and a soft power-on
    const bt = T + WALK - .6, bo = osc('sine', 180, bt, 1.4), bg = ctx.createGain(); bo.frequency.exponentialRampToValueAtTime(1300, bt + 1.2); bg.gain.setValueAtTime(0, bt); bg.gain.linearRampToValueAtTime(.04, bt + .2); bg.gain.linearRampToValueAtTime(0, bt + 1.3); bo.connect(bg); bg.connect(out); bg.connect(rev);
    const pc = ctx.createGain(); env(pc, bt, .12, .004, .08); noise(bt, .12).connect(filt('bandpass', 900, 2)).connect(pc).connect(out);
    // the dive: a riser that pulls you into the glass
    const dt = T + WALK + SIT, rb = filt('bandpass', 300, 3), rg = ctx.createGain();
    rb.frequency.setValueAtTime(300, dt); rb.frequency.exponentialRampToValueAtTime(7000, dt + DIVE); rg.gain.setValueAtTime(0, dt); rg.gain.linearRampToValueAtTime(.16, dt + DIVE - .1); rg.gain.linearRampToValueAtTime(0, dt + DIVE + .05);
    noise(dt, DIVE + .1).connect(rb).connect(rg).connect(out);
    const ro = osc('sawtooth', 110, dt, DIVE + .1), rog = ctx.createGain(); ro.frequency.exponentialRampToValueAtTime(880, dt + DIVE); rog.gain.setValueAtTime(0, dt); rog.gain.linearRampToValueAtTime(.05, dt + DIVE - .1); rog.gain.linearRampToValueAtTime(0, dt + DIVE + .05); ro.connect(filt('lowpass', 2400, 1)).connect(rog).connect(out);
    droneF.frequency.setValueAtTime(260, dt); droneF.frequency.exponentialRampToValueAtTime(1600, dt + DIVE);
    // the hit as the screen goes white, then everything falls away
    const ht = T + END - .25, bm = osc('sine', 70, ht, 2.4), bmg = ctx.createGain(); bm.frequency.exponentialRampToValueAtTime(26, ht + 1.4); env(bmg, ht, .95, .01, 2.2); bm.connect(bmg).connect(out);
    const hg = ctx.createGain(); env(hg, ht, .4, .005, .6); noise(ht, .8).connect(filt('lowpass', 1100, .8)).connect(hg).connect(out);
    const sh = ctx.createGain(); env(sh, ht, .07, .01, 1.6); noise(ht, 1.8).connect(filt('highpass', 6500, .7)).connect(sh); sh.connect(rev); sh.connect(out);
    out.gain.setValueAtTime(.85, ht + .4); out.gain.linearRampToValueAtTime(0, ht + 3.4);
    setTimeout(() => { try { ctx.close(); } catch (e) { } }, (END + 4.5) * 1000);
  }
  return {
    ctx,
    async begin() { try { await ctx.resume(); } catch (e) { } start(); },
    flicker() {   // a lamp stutters: the buzz drops out with a click
      if (!buzzG) return; const n = ctx.currentTime; if (n - lastFlick < .25) return; lastFlick = n;
      buzzG.gain.cancelScheduledValues(n); buzzG.gain.setValueAtTime(0, n); buzzG.gain.setValueAtTime(.03, n + .05); buzzG.gain.linearRampToValueAtTime(.012, n + .22);
      const g = ctx.createGain(); env(g, n, .05, .002, .03); noise(n, .05).connect(filt('highpass', 3000, .7)).connect(g).connect(out);
    },
    setMuted(m) { mute.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .05); },
    stop() { try { const n = ctx.currentTime; out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(out.gain.value, n); out.gain.linearRampToValueAtTime(0, n + .5); setTimeout(() => { try { ctx.close(); } catch (e) { } }, 900); } catch (e) { } },
  };
}
