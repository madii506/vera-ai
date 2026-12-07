// VERA's face, drawn live in hash characters: the SHA-256 chain of "vera" laid over a brightness grid (portrait.json).
// She boots out of noise, characters churn, a scanline passes, and the pointer stirs whatever it touches.
'use strict';
(() => {
  const HX = '0123456789abcdef';
  let G = null, S = '';
  const load = (async () => {
    G = await (await fetch('/assets/portrait.json')).json();
    const need = G.cols * G.rows + 64;
    try { let d = new TextEncoder().encode('vera'); while (S.length < need) { d = new Uint8Array(await crypto.subtle.digest('SHA-256', d)); S += Array.from(d, b => b.toString(16).padStart(2, '0')).join(''); } }
    catch (e) { S = Array.from({ length: need }, () => HX[(Math.random() * 16) | 0]).join(''); }
    try { await document.fonts.load('400 14px PM'); } catch (e) { }
  })();

  async function streamFor(seed) {
    await load; const need = G.cols * G.rows + 64; let d = new TextEncoder().encode(seed), out = '';
    while (out.length < need) { d = new Uint8Array(await crypto.subtle.digest('SHA-256', d)); out += Array.from(d, b => b.toString(16).padStart(2, '0')).join(''); }
    return out;
  }
  const PRI = { a: 4, e: 3, h: 2, s: 1, '.': 0 };
  function Portrait(cv, o = {}) {
    const x = cv.getContext('2d'); const dim = o.dim || 1, SS = o.stream || S;
    let W = 0, Hh = 0, dpr = 1, cells = [], cw = 0, ch = 0, ox = 0, oy = 0, atlas = null, tw = 0, th = 0, step = 1;
    let mx = -1e4, my = -1e4, vis = true, run = false, t0 = 0, booted = !!o.noBoot, last = 0, glitchRow = -1, glitchUntil = 0, nextGlitch = 3000;
    const LV = 14;
    function build() {
      const r = cv.getBoundingClientRect(); if (!r.width || !G) return false;
      dpr = Math.min(devicePixelRatio || 1, r.width < 560 ? 1.5 : 2);
      W = r.width; Hh = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      const size = Math.min(W, Hh) * (o.scale || 1); ox = (W - size) / 2; oy = (Hh - size) / 2 + (o.dy || 0) * size;
      step = size / G.cols < 3 ? 2 : 1;
      cw = size / G.cols * step; ch = size / G.rows * step;
      tw = Math.ceil(cw * dpr); th = Math.ceil(ch * dpr);
      // glyph atlas: 16 characters x LV levels, cream; one row of mint
      atlas = document.createElement('canvas'); atlas.width = tw * 16; atlas.height = th * (LV + 1);
      const a = atlas.getContext('2d'); a.textBaseline = 'middle'; a.textAlign = 'center';
      a.font = `${Math.round(ch * dpr * .9)}px PM, monospace`;
      for (let l = 0; l <= LV; l++) for (let k = 0; k < 16; k++) {
        if (l === LV) a.fillStyle = '#7df9c3';
        else { const al = Math.min(1, (.04 + Math.pow(l / (LV - 1), 1.15) * .96) * dim); a.fillStyle = `rgba(241,239,233,${al.toFixed(3)})`; }
        a.fillText(HX[k], k * tw + tw / 2, l * th + th / 2 + 1);
      }
      // cells: on phones two-by-two blocks keep the characters readable
      cells = []; const cols = G.cols, rows = G.rows;
      for (let rr = 0; rr < rows; rr += step) for (let cc = 0; cc < cols; cc += step) {
        let v = 0, t = '.';
        for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const i = (rr + dy) * cols + cc + dx; if (rr + dy >= rows || cc + dx >= cols) continue; const tv = +G.v[i], tt = G.t[i]; if (tv > v) v = tv; if (PRI[tt] > PRI[t]) t = tt; }
        if (t === '.' || !v) continue;
        const px = ox + cc / step * cw, py = oy + rr / step * ch;
        const base = t === 'a' ? LV : Math.min(LV - 1, Math.round((v / 9) * (LV - 1) * (t === 's' ? 1.3 : 1)));
        cells.push({ px, py, row: rr, base, a: t === 'a', k: (rr * cols + cc) % (SS.length - 1), rt: (py - oy) / (size) * .9 + Math.random() * .55, hot: 0, ang: -Math.PI / 2 + (Math.random() - .5) * 2.6, dist: 60 + Math.random() * 420, cut: Math.random() });
      }
      return true;
    }
    function frame(now) {
      if (!run) return; requestAnimationFrame(frame);
      if (now - last < 33) return; last = now;
      const t = (now - t0) / 1000;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      const scan = oy + ((t * .16) % 1.35) * (Hh - 2 * oy) - 20;
      if (now > nextGlitch) { glitchRow = (Math.random() * G.rows) | 0; glitchUntil = now + 140; nextGlitch = now + 4500 + Math.random() * 5000; }
      const gOn = now < glitchUntil, gShift = gOn ? (Math.random() < .5 ? -1 : 1) * cw * (2 + ((Math.random() * 3) | 0)) : 0;
      const R2 = (o.radius || 70) ** 2, sp = o.scatter ? Math.min(1, Math.max(0, scrollY / (innerHeight * .85))) : 0, se = sp * sp;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i]; let lv = c.base, k;
        if (!booted) {
          const p = t - c.rt; if (p < 0) continue;
          if (p < .22) { lv = LV - 1; c.k = (c.k + 7) % (SS.length - 1); }
        }
        if (Math.random() < .018) c.k = (c.k + 31) % (SS.length - 1);
        const dx = c.px - mx, dy = c.py - my, d2 = dx * dx + dy * dy;
        if (d2 < R2) { c.hot = 1; c.k = (c.k + 3) % (SS.length - 1); }
        if (c.hot > 0) { lv = Math.min(LV - 1, lv + Math.round(c.hot * 6)); c.hot -= .06; }
        if (Math.abs(c.py - scan) < ch * 1.2 && !c.a) { lv = Math.min(LV - 1, lv + 4); }
        if (c.a) lv = LV;
        k = HX.indexOf(SS[c.k]);
        let px = c.px, py = c.py; if (gOn && Math.abs(c.row - glitchRow) < 3 * step) px += gShift;
        if (sp > 0) { if (sp > .1 + c.cut * .9) continue; px += Math.cos(c.ang) * c.dist * se; py += Math.sin(c.ang) * c.dist * se; if (se > .02) { lv = Math.max(1, lv - Math.round(sp * 4)); if (Math.random() < sp * .3) c.k = (c.k + 5) % (SS.length - 1); } }
        x.drawImage(atlas, k * tw, lv * th, tw, th, Math.round(px * dpr), Math.round(py * dpr), tw, th);
      }
      if (!booted && t > 1.9) booted = true;
    }
    function start() { if (run || !vis || document.hidden) return; run = true; requestAnimationFrame(frame); }
    function stop() { run = false; }
    function boot() { booted = !!o.noBoot; t0 = performance.now(); start(); }
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true });
    cv.addEventListener('pointerleave', () => { mx = my = -1e4; });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; vis ? start() : stop(); }).observe(cv);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (build()) { if (RM) still(); } }, 160); });
    function still() { x.clearRect(0, 0, cv.width, cv.height); for (const c of cells) x.drawImage(atlas, HX.indexOf(SS[c.k]) * tw, c.base * th, tw, th, Math.round(c.px * dpr), Math.round(c.py * dpr), tw, th); }
    return { build, boot, still, get cells() { return cells.length; } };
  }

  const hero = $('#portrait'), end = $('#endface');
  load.then(() => {
    const P = hero && Portrait(hero, { radius: 64, scale: 1.1, dy: .02, scatter: true }), E = end && Portrait(end, { dim: .55, noBoot: true, radius: 90, scale: 1.08, dy: .04 });
    [P, E].forEach(p => p && p.build());
    if (RM) { [P, E].forEach(p => p && p.still()); return; }
    if (E) E.boot();
    const go = () => P && P.boot();
    if (window.__entered) go(); else addEventListener('vera:in', go, { once: true });
    window.__portrait = { hero: P, end: E };
  }).catch(() => { if (hero) hero.closest('.face').classList.add('off'); });
  window.VPortrait = { ready: load, streamFor, make: (cv, o) => Portrait(cv, o) };
})();
