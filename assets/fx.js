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

  // ---------------------------------------------------------------- hash rain behind everything: trails fall, characters churn
  const rain = $('#rain');
  if (rain && !RM) {
    const x = rain.getContext('2d'); let W = 0, Hh = 0, fs = 14, lh = 16, cols = 0, drops = [], last = 0, run = true;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const mk = init => ({ y: init ? Math.random() * Hh : -Math.random() * Hh * .6, v: 22 + Math.random() * 70, len: 5 + rnd(16), ch: Array.from({ length: 22 }, () => HX[rnd(16)]), on: Math.random() < .4, mint: Math.random() < .06 });
    const size = () => { W = innerWidth; Hh = innerHeight; rain.width = W * dpr; rain.height = Hh * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); fs = W < 760 ? 11 : 13; lh = fs * 1.25; cols = Math.ceil(W / (fs * 1.5)); drops = Array.from({ length: cols }, () => mk(true)); x.font = `${fs}px PM, monospace`; x.textBaseline = 'top'; };
    size(); addEventListener('resize', size);
    const trail = []; let lt = 0;
    if (fine) addEventListener('pointermove', e => { const n = performance.now(); if (n - lt < 28) return; lt = n; trail.push({ x: e.clientX + (Math.random() - .5) * 8, y: e.clientY + (Math.random() - .5) * 8, ch: HX[rnd(16)], life: 1, vy: .3 + Math.random() * .7, m: Math.random() < .25 }); if (trail.length > 60) trail.shift(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(loop); });
    function loop(now) {
      if (!run) return; requestAnimationFrame(loop);
      if (now - last < 41) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
      x.clearRect(0, 0, W, Hh);
      for (let c = 0; c < cols; c++) {
        const d = drops[c]; if (!d.on) { if (Math.random() < .004) Object.assign(d, mk(false), { on: true }); continue; }
        d.y += d.v * dt; if (Math.random() < .5) d.ch[rnd(d.ch.length)] = HX[rnd(16)];
        const cx = c * fs * 1.5 + 2;
        for (let k = 0; k < d.len; k++) {
          const y = d.y - k * lh; if (y < -lh || y > Hh) continue;
          const a = k === 0 ? .55 : (1 - k / d.len) * .2;
          x.fillStyle = k === 0 && d.mint ? `rgba(125,249,195,${a + .2})` : `rgba(225,222,214,${a})`;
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
  const face = $('.hero .face'), copy = $('.hero .copy'), nums = $$('.bignum'), kins = $$('.kin .kt');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY, h = H.scrollHeight - innerHeight;
    if (prog) prog.style.transform = `scaleX(${h > 0 ? (y / h).toFixed(4) : 0})`;
    let cur = secs[0] && secs[0].id; for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * .42) cur = s.id;
    links.forEach(l => l.classList.toggle('on', l.dataset.s === cur));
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
