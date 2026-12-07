// VERA motion: hash rain, text that decodes out of noise, word and stagger reveals, a cursor ring, scroll-spy, and the hand-over from the intro.
'use strict';
(() => {
  const H = document.documentElement, HX = '0123456789abcdef', rnd = n => (Math.random() * n) | 0;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------------------------------------------------------------- the hand-over: the intro says 'vera:enter'; a backstop covers an intro that never ran
  let entered = false;
  function enter() {
    if (entered) return; entered = true;
    const fromIntro = !!(window.__intro && window.__intro.ready);
    H.classList.remove('intro-on');
    const i = $('#intro'); if (i && !i.classList.contains('gone')) { i.classList.add('gone'); setTimeout(() => i.remove(), 1100); }
    document.body.classList.add('entered');
    $$('[data-decode]').forEach((el, k) => setTimeout(() => decode(el, 1300), 250 + k * 140));
    window.__entered = true;
    dispatchEvent(new Event('vera:in'));
    if (fromIntro && !RM) bootLog();
  }
  // she wakes up: every line is a real check, timed in this tab
  async function bootLog() {
    const el = document.createElement('div'); el.className = 'bootlog'; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
    const line = (a, b) => { const d = document.createElement('div'); d.innerHTML = `<span>${a}</span><i></i><b>${b}</b>`; el.append(d); return d; };
    const time = async f => { const t0 = performance.now(); try { const r = await f(); return [Math.round(performance.now() - t0), r]; } catch (e) { return [null, null]; } };
    line('vera', 'awake');
    const j = line('jupiter', '…'), r = line('solana', '…'), q = line('quantum key', '…');
    const [jt] = await time(() => jget('/price/v3?ids=So11111111111111111111111111111111111111112'));
    j.querySelector('b').textContent = jt != null ? jt + ' ms' : 'no answer';
    const [rt, slot] = await time(() => rpc('getSlot'));
    r.querySelector('b').textContent = rt != null ? `${rt} ms · slot ${Number(slot).toLocaleString('en-US')}` : 'no answer';
    q.querySelector('b').textContent = typeof Worker !== 'undefined' && window.isSecureContext ? 'SLH-DSA ready' : 'unavailable here';
    await sleep(900); el.classList.add('out'); setTimeout(() => el.remove(), 900);
  }
  addEventListener('vera:enter', enter);
  let seen = false; try { seen = sessionStorage.getItem('vera:intro') === '1'; } catch (e) { }
  const force = /[?&]intro\b/.test(location.search);
  const backstop = () => { if (entered) return; const I = window.__intro; if (window.__introHold || (I && (I.waiting || (I.alive && performance.now() - I.alive < 2500)))) return setTimeout(backstop, 1000); enter(); };
  setTimeout(backstop, (seen && !force) || RM || !$('#intro') ? 2500 : 17000);
  const skip = $('#intro .skip');
  const doSkip = () => { if (entered) return; if (window.__introDone) window.__introDone(); else { try { sessionStorage.setItem('vera:intro', '1'); } catch (e) { } enter(); } };
  if (skip) skip.addEventListener('click', doSkip);
  addEventListener('keydown', e => { if (!entered && e.key === 'Escape') doSkip(); });

  // ---------------------------------------------------------------- text that resolves out of hex noise
  function decode(el, ms = 900) {
    const fin = el.dataset.text || (el.dataset.text = el.textContent);
    if (RM) { el.textContent = fin; return; }
    const t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), n = Math.floor(fin.length * t);
      let s = fin.slice(0, n); for (let i = n; i < fin.length; i++) s += fin[i] === ' ' ? ' ' : HX[rnd(16)];
      el.textContent = s; if (t < 1) requestAnimationFrame(step); else el.textContent = fin;
    };
    requestAnimationFrame(step);
  }
  window.decode = decode;

  // ---------------------------------------------------------------- headings rise word by word, grids in a stagger, eyebrows decode
  $$('.words').forEach(el => { el.innerHTML = el.textContent.trim().split(/\s+/).map((w, i) => `<span class="w" style="transition-delay:${i * 60}ms">${esc(w)}</span>`).join(' '); });
  $$('.stg').forEach(el => { [...el.children].forEach((c, i) => { c.style.transitionDelay = (i * 80) + 'ms'; }); el.classList.add('rv'); });
  const once = (sel, fn, opt) => { const els = $$(sel); if (!els.length) return; if (!('IntersectionObserver' in window)) return els.forEach(fn);
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }), opt); els.forEach(e => io.observe(e)); };
  once('.band', b => b.classList.add('inview'), { threshold: 0.12 });
  once('.eyebrow', e => decode(e, 800), { threshold: 0.6 });

  // ---------------------------------------------------------------- the living background: hash rain that runs faster when you scroll,
  // a grid of dots that leans away from the pointer, and a ring that ripples out every time she actually does something
  const rain = $('#rain');
  if (rain && !RM) {
    const x = rain.getContext('2d'); let W = 0, Hh = 0, fs = 14, lh = 16, cols = 0, drops = [], last = 0, run = true, boost = 0, lastY = scrollY, mx = -999, my = -999;
    const dpr = Math.min(devicePixelRatio || 1, 1.5), GAP = 44, ripples = [];
    const MINTS = Array.from({ length: 16 }, (_, i) => `rgba(125,249,195,${Math.min(.75, i / 20).toFixed(3)})`), CREAMS = Array.from({ length: 16 }, (_, i) => `rgba(225,222,214,${(i / 60).toFixed(3)})`);
    const mk = init => ({ y: init ? Math.random() * Hh : -Math.random() * Hh * .6, v: 22 + Math.random() * 70, len: 5 + rnd(16), ch: Array.from({ length: 22 }, () => HX[rnd(16)]), on: Math.random() < .4, mint: Math.random() < .06 });
    const size = () => { W = innerWidth; Hh = innerHeight; rain.width = W * dpr; rain.height = Hh * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); fs = W < 760 ? 11 : 13; lh = fs * 1.25; cols = Math.ceil(W / (fs * 1.5)); drops = Array.from({ length: cols }, () => mk(true)); x.font = `${fs}px PM, monospace`; x.textBaseline = 'top'; };
    size(); addEventListener('resize', size);
    const trail = []; let lt = 0;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (!fine) return; const n = performance.now(); if (n - lt < 28) return; lt = n; trail.push({ x: e.clientX + (Math.random() - .5) * 8, y: e.clientY + (Math.random() - .5) * 8, ch: HX[rnd(16)], life: 1, vy: .3 + Math.random() * .7, m: Math.random() < .25 }); if (trail.length > 60) trail.shift(); }, { passive: true });
    addEventListener('scroll', () => { const dy = Math.abs(scrollY - lastY); lastY = scrollY; boost = Math.min(4, boost + dy / 70); }, { passive: true });
    addEventListener('vera:pulse', e => { const d = e.detail || {}; ripples.push({ x: d.x != null ? d.x : W * (.12 + Math.random() * .76), y: d.y != null ? d.y : Hh * (.18 + Math.random() * .64), t: performance.now() }); if (ripples.length > 6) ripples.shift(); });
    document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(loop); });
    function loop(now) {
      if (!run) return; requestAnimationFrame(loop);
      if (now - last < 41) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
      x.clearRect(0, 0, W, Hh);
      // the grid
      const off = -(scrollY * .12) % GAP, live = ripples.filter(r => now - r.t < 2400); live.forEach(r => { r.a = Math.max(0, (now - r.t) / 2400); });
      for (let gy = off; gy < Hh + GAP; gy += GAP) for (let gx = GAP / 2; gx < W; gx += GAP) {
        let al = .055, px = gx, py = gy; const dx = gx - mx, dy = gy - my, d2 = dx * dx + dy * dy;
        if (d2 < 32400) { const k = 1 - Math.sqrt(d2) / 180; al += k * .32; px += dx / 180 * k * 12; py += dy / 180 * k * 12; }
        for (const r of live) { const R = r.a * Math.max(W, Hh) * .75, band = Math.abs(Math.hypot(gx - r.x, gy - r.y) - R); if (band < 34) al += (1 - band / 34) * .5 * (1 - r.a); }
        x.fillStyle = al > .2 ? MINTS[Math.min(15, (al * 20) | 0)] : CREAMS[Math.min(15, (al * 60) | 0)]; x.fillRect(px - .9, py - .9, 1.8, 1.8);
      }
      for (const r of live) { const R = r.a * Math.max(W, Hh) * .75; if (R < 1) continue; x.strokeStyle = `rgba(125,249,195,${(.22 * (1 - r.a)).toFixed(3)})`; x.lineWidth = 1; x.beginPath(); x.arc(r.x, r.y, R, 0, 7); x.stroke(); }
      // the rain
      boost *= .9;
      for (let c = 0; c < cols; c++) {
        const d = drops[c]; if (!d.on) { if (Math.random() < .004 + boost * .012) Object.assign(d, mk(false), { on: true }); continue; }
        d.y += d.v * dt * (1 + boost * 1.6); if (Math.random() < .5) d.ch[rnd(d.ch.length)] = HX[rnd(16)];
        const cx = c * fs * 1.5 + 2;
        for (let k = 0; k < d.len; k++) {
          const y = d.y - k * lh; if (y < -lh || y > Hh) continue;
          const al = k === 0 ? .55 : (1 - k / d.len) * (.2 + boost * .05);
          x.fillStyle = k === 0 && d.mint ? `rgba(125,249,195,${al + .2})` : `rgba(225,222,214,${al})`;
          x.fillText(d.ch[k % d.ch.length], cx, y);
        }
        if (d.y - d.len * lh > Hh) Object.assign(d, mk(false), { on: Math.random() < .55 });
      }
      for (let i = trail.length - 1; i >= 0; i--) { const p = trail[i]; p.life -= .045; p.y += p.vy; if (p.life <= 0) { trail.splice(i, 1); continue; } if (Math.random() < .3) p.ch = HX[rnd(16)]; x.fillStyle = p.m ? `rgba(125,249,195,${(p.life * .9).toFixed(3)})` : `rgba(241,239,233,${(p.life * .7).toFixed(3)})`; x.fillText(p.ch, p.x, p.y); }
    }
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- a ring that follows the pointer and opens over anything clickable
  const ring = $('#cring');
  if (ring && !RM && fine) {
    let mx = -99, my = -99, rx = -99, ry = -99, s = 1, ts = 1;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; ring.classList.add('on'); ts = e.target.closest && e.target.closest('a,button,input,textarea,.wc,label') ? 1.8 : 1; }, { passive: true });
    document.addEventListener('pointerleave', () => ring.classList.remove('on'));
    const loop = () => { rx += (mx - rx) * .22; ry += (my - ry) * .22; s += (ts - s) * .2; ring.style.transform = `translate(${rx.toFixed(1)}px,${ry.toFixed(1)}px) scale(${s.toFixed(3)})`; requestAnimationFrame(loop); };
    loop();
  }

  // ---------------------------------------------------------------- cards lean toward the pointer, a little
  if (!RM && fine) $$('.card').forEach(c => {
    c.classList.add('tlt');
    c.addEventListener('pointermove', e => { if (e.target.closest('input,textarea')) return; const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; c.style.transform = `perspective(1000px) rotateX(${(-py * 2.4).toFixed(2)}deg) rotateY(${(px * 3).toFixed(2)}deg)`; });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });

  // ---------------------------------------------------------------- scroll: progress line, the section you're in, the hero drifting back, giant numerals sliding
  const links = $$('.nav .lk'), prog = $('#prog'), secs = links.map(l => $('#' + l.dataset.s)).filter(Boolean);
  const face = $('.hero .face'), copy = $('.hero .copy'), nums = $$('.bignum'), kins = $$('.kin .kt'), flows = $$('svg.flow');
  // chapters down the right edge
  const side = document.createElement('nav'); side.className = 'chapters'; side.setAttribute('aria-label', 'Chapters');
  const CH = [['talk', 'Talk'], ['mine', 'Yours'], ['trade', 'Trade'], ['check', 'Check'], ['guard', 'Guard'], ['vault', 'Vault'], ['qday', 'Q-Day'], ['rules', 'Rules'], ['how', 'How'], ['now', 'Now']].filter(([id]) => $('#' + id));
  side.innerHTML = CH.map(([id, l]) => `<a href="#${id}" data-c="${id}"><span>${l}</span><i></i></a>`).join(''); document.body.append(side);
  const chs = CH.map(([id]) => $('#' + id));
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY, h = H.scrollHeight - innerHeight;
    if (prog) prog.style.transform = `scaleX(${h > 0 ? (y / h).toFixed(4) : 0})`;
    let cur = secs[0] && secs[0].id; for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * .42) cur = s.id;
    links.forEach(l => l.classList.toggle('on', l.dataset.s === cur));
    let cc = null; chs.forEach(el => { if (el && !el.hidden && el.getBoundingClientRect().top < innerHeight * .45) cc = el.id; });
    side.querySelectorAll('a').forEach(a => { a.classList.toggle('on', a.dataset.c === cc); a.hidden = !!($('#' + a.dataset.c) || {}).hidden; });
    side.classList.toggle('show', y > innerHeight * .6);
    flows.forEach(f => { const r = f.getBoundingClientRect(), p = clamp((innerHeight * .85 - r.top) / (innerHeight * .55), 0, 1), path = f.querySelector('path');
      if (path) path.style.strokeDashoffset = String((900 * (1 - p)).toFixed(1)); f.querySelectorAll('circle').forEach((c, i) => c.classList.toggle('lit', p >= i / 4 - .001)); f.querySelectorAll('.lbl text').forEach((t, i) => t.classList.toggle('lit', p >= i / 4 - .001)); });
    if (!RM && y < innerHeight * 1.2) {
      if (face) face.style.transform = `translateY(${(y * .16).toFixed(1)}px) scale(${(1 - Math.min(y / innerHeight, 1) * .05).toFixed(4)})`;
      if (copy) copy.style.transform = `translateY(${(y * .06).toFixed(1)}px)`;
    }
    if (!RM) kins.forEach((k, i) => { const r = k.parentElement.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) return; const prog = (innerHeight - r.top) / (innerHeight + r.height); k.style.transform = `translateX(${((i % 2 ? -1 : 1) * (prog - .5) * 38 - (i % 2 ? 0 : 20)).toFixed(2)}%)`; });
    if (!RM) nums.forEach(n => { const r = n.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; n.style.transform = `translateY(${((r.top - innerHeight / 2) * -.12).toFixed(1)}px)`; });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
})();
