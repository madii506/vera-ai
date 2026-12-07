// Two pictures for Q-Day: the curve a quantum computer can walk backwards, and the tree of hashes it can't.
'use strict';
(() => {
  const RMq = matchMedia('(prefers-reduced-motion: reduce)').matches, HX = '0123456789abcdef';
  const MINT = '125,249,195', INK = '241,239,233', RED = '255,122,110';
  function setup(cv, draw) {
    const x = cv.getContext('2d'); let W = 0, H = 0, run = false, last = 0;
    const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); x.setTransform(d, 0, 0, d, 0, 0); };
    const loop = now => { if (!run) return; requestAnimationFrame(loop); if (now - last < 33) return; last = now; x.clearRect(0, 0, W, H); draw(x, W, H, now / 1000); };
    size(); addEventListener('resize', size);
    if (RMq) { draw(x, W, H, 3); return; }
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !run) { run = true; requestAnimationFrame(loop); } else if (!v) run = false; }).observe(cv);
  }
  // y² = x³ − 2x + 2, walked as k·G: forward is a few steps, backwards is the hard part
  function curve(cv) {
    const f = X => X * X * X - 2 * X + 2, X0 = -1.7693, X1 = 2.25, pts = [];
    for (let i = 0; i <= 160; i++) { const X = X1 - (X1 - X0) * i / 160; pts.push([X, -Math.sqrt(Math.max(0, f(X)))]); }
    for (let i = 1; i <= 160; i++) { const X = X0 + (X1 - X0) * i / 160; pts.push([X, Math.sqrt(Math.max(0, f(X)))]); }
    let k = 1, from = 40, to = 40, tStep = 0;
    const hash = n => { let h = 2166136261 ^ n; h = Math.imul(h ^ (h >>> 13), 1597334677); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    setup(cv, (x, W, H, t) => {
      const map = ([X, Y]) => [W * .08 + (X - X0) / (X1 - X0) * W * .84, H * .5 - Y / 3.2 * H * .42];
      x.lineWidth = 1.4; x.strokeStyle = `rgba(${INK},.35)`; x.beginPath(); pts.forEach((p, i) => { const [a, b] = map(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke();
      x.strokeStyle = `rgba(${INK},.08)`; x.beginPath(); x.moveTo(0, H * .5); x.lineTo(W, H * .5); x.stroke();
      if (t - tStep > .55) { tStep = t; from = to; to = Math.floor(hash(++k) * (pts.length - 1)); if (k > 48) { k = 1; to = 40; } }
      const g = map(pts[40]); x.fillStyle = `rgba(${INK},.8)`; x.beginPath(); x.arc(g[0], g[1], 3, 0, 7); x.fill(); x.font = '500 10px PM, monospace'; x.fillText('G', g[0] + 6, g[1] - 6);
      const pr = Math.min(1, (t - tStep) / .35), a = map(pts[from]), b = map(pts[to]), cx = a[0] + (b[0] - a[0]) * pr, cy = a[1] + (b[1] - a[1]) * pr;
      x.strokeStyle = `rgba(${RED},${(.55 * (1 - pr * .6)).toFixed(3)})`; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(cx, cy); x.stroke(); x.setLineDash([]);
      x.fillStyle = `rgb(${RED})`; x.beginPath(); x.arc(cx, cy, 4.2, 0, 7); x.fill();
      x.fillStyle = `rgba(${INK},.75)`; x.fillText(`Q = ${k}·G`, W * .06, H - 10); x.fillStyle = `rgba(${RED},.85)`; x.textAlign = 'right'; x.fillText('k from Q? Shor finds it', W * .94, H - 10); x.textAlign = 'left';
    });
  }
  // a tree of hashes: a leaf signs, and its path lights up to the root everyone already knows
  function tree(cv) {
    const L = 5; let leaf = 0, t0 = -9, lab = [];
    const roll = () => Array.from({ length: 4 }, () => HX[(Math.random() * 16) | 0]).join('');
    setup(cv, (x, W, H, t) => {
      if (t - t0 > 2.2) { t0 = t; leaf = (Math.random() * 16) | 0; lab = Array.from({ length: L }, roll); }
      const pos = (lv, i) => { const n = 2 ** (L - 1 - lv); return [W * .06 + (i + .5) * (W * .88) / n, H * .1 + (L - 1 - lv) * (H * .7) / (L - 1)]; };
      const lit = Math.floor((t - t0) / .22);
      for (let lv = 0; lv < L - 1; lv++) { const n = 2 ** (L - 1 - lv); for (let i = 0; i < n; i++) { const a = pos(lv, i), b = pos(lv + 1, i >> 1), on = (leaf >> lv) === i && lit > lv; x.strokeStyle = on ? `rgba(${MINT},.9)` : `rgba(${INK},.12)`; x.lineWidth = on ? 1.8 : 1; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }
      for (let lv = 0; lv < L; lv++) { const n = 2 ** (L - 1 - lv); for (let i = 0; i < n; i++) { const [a, b] = pos(lv, i), on = (leaf >> lv) === i && lit >= lv, sz = lv === L - 1 ? 6 : 3.4; x.fillStyle = on ? `rgb(${MINT})` : `rgba(${INK},.28)`; x.fillRect(a - sz, b - sz, sz * 2, sz * 2); if (on && lab[lv]) { x.font = '500 9.5px PM, monospace'; x.fillStyle = `rgba(${MINT},.9)`; x.fillText(Math.random() < .3 ? roll() : lab[lv], a + 8, b - 6); } } }
      x.font = '500 10px PM, monospace'; x.fillStyle = `rgba(${INK},.75)`; x.fillText('root = your public key', W * .06, H - 8); x.textAlign = 'right'; x.fillStyle = `rgba(${MINT},.85)`; x.fillText('only SHA-256 inside', W * .94, H - 8); x.textAlign = 'left';
    });
  }
  document.querySelectorAll('canvas.qviz').forEach(cv => (cv.dataset.k === 'curve' ? curve : tree)(cv));
})();
