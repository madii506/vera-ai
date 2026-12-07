// Her vault's key: SLH-DSA-SHA2-128s, a signature made only of hashes (NIST FIPS 205). Made, used and checked in this tab.
// Runs in a worker so the page keeps moving; falls back to this thread if workers are unavailable.
const $ = s => document.querySelector(s);
const HX = '0123456789abcdef', hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const RMQ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = { st: $('#pqState'), t: $('#pqT'), grid: $('#pqGrid'), pub: $('#pqPub'), sig: $('#pqSig'), gen: $('#pqGen'), sign: $('#pqSign'), forge: $('#pqForge') };
if (el.gen) init();

function init() {
  let seq = 0; const pend = new Map(); let worker = null, local = null;
  try { worker = new Worker(new URL('./pqw.js?v=2', import.meta.url), { type: 'module' }); worker.onmessage = e => { const p = pend.get(e.data.id); if (p) { pend.delete(e.data.id); e.data.ok ? p.res(e.data) : p.rej(new Error(e.data.error)); } }; worker.onerror = () => { worker = null; }; } catch (e) { worker = null; }
  async function call(op, data = {}) {
    if (worker) return new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); worker.postMessage({ id, op, ...data }); setTimeout(() => { if (pend.has(id)) { pend.delete(id); rej(new Error('timed out')); } }, 60000); });
    if (!local) { const m = await import('./pq.js'); local = { S: m.slh_dsa_sha2_128s, keys: null }; }
    await new Promise(r => setTimeout(r, 30));
    const t0 = performance.now();
    if (op === 'keygen') { local.keys = data.seed ? local.S.keygen(data.seed) : local.S.keygen(); return { ms: performance.now() - t0, publicKey: local.keys.publicKey }; }
    if (op === 'sign') return { ms: performance.now() - t0, sig: local.S.sign(data.msg, local.keys.secretKey) };
    return { ms: performance.now() - t0, valid: local.S.verify(data.sig, data.msg, local.keys.publicKey) };
  }

  // the grid streams hex while she works, then settles on the real bytes
  let streaming = false;
  const cap = () => { const r = el.grid.getBoundingClientRect(); return Math.max(200, Math.floor((r.width - 16) / 6.1) * Math.floor((r.height - 16) / 11)); };
  function stream() {
    if (streaming) return; streaming = true; const n = cap();
    const step = () => { if (!streaming) return; let s = ''; for (let i = 0; i < n; i++) s += HX[(Math.random() * 16) | 0]; el.grid.innerHTML = `<span class="on">${s.slice(0, (Math.random() * n * .3) | 0)}</span>${s.slice((Math.random() * n * .3) | 0)}`; setTimeout(() => requestAnimationFrame(step), 60); };
    step();
  }
  function settle(h, mark) {
    streaming = false; const n = cap(), s = h.slice(0, n);
    if (mark != null && mark < n / 2) { el.grid.innerHTML = `${s.slice(0, mark * 2)}<span class="bad">${s.slice(mark * 2, mark * 2 + 2)}</span>${s.slice(mark * 2 + 2)}`; return; }
    if (RMQ) { el.grid.innerHTML = `<span class="on">${s}</span>`; return; }
    let k = 0; const t = setInterval(() => { k = Math.min(s.length, k + Math.ceil(s.length / 28)); el.grid.innerHTML = `<span class="on">${s.slice(0, k)}</span>${s.slice(k).replace(/./g, () => HX[(Math.random() * 16) | 0])}`; if (k >= s.length) clearInterval(t); }, 30);
  }
  const state = (txt, t, cls) => { el.st.textContent = txt; el.t.textContent = t || ''; el.st.className = cls || ''; };
  const ms = x => x < 1000 ? Math.round(x) + ' ms' : (x / 1000).toFixed(2) + ' s';
  let msg = null, sig = null;
  const msgRow = document.createElement('div'); msgRow.className = 'pqk'; msgRow.innerHTML = '<small>Message</small><code id="pqMsg">—</code>'; el.sig.parentElement.before(msgRow);

  el.gen.addEventListener('click', async () => {
    el.gen.disabled = el.sign.disabled = el.forge.disabled = true; state('Generating your key…'); stream();
    try {
      const r = await call('keygen'); const h = hex(r.publicKey);
      el.pub.textContent = h; if (window.decode) window.decode(el.pub, 700);
      settle(h.repeat(64)); state('Key ready', `made in ${ms(r.ms)}`, 'ok');
      el.sign.disabled = false; el.gen.textContent = 'Make a new key'; sig = null; el.sig.textContent = '—'; $('#pqMsg').textContent = '—';
    } catch (e) { streaming = false; state('This browser couldn\'t make the key', e.message, 'bad'); }
    el.gen.disabled = false;
  });
  addEventListener('vera:pqseed', async e => {
    el.gen.disabled = el.sign.disabled = el.forge.disabled = true; state('Deriving your key from your wallet…'); stream();
    try {
      const r = await call('keygen', { seed: e.detail.seed }); const h = hex(r.publicKey);
      el.pub.textContent = h; if (window.decode) window.decode(el.pub, 700); settle(h.repeat(64));
      state('Your wallet\'s key is ready', `same wallet, same key · made in ${ms(r.ms)}`, 'ok');
      el.sign.disabled = false; el.gen.textContent = 'Make a random key'; sig = null; el.sig.textContent = '—'; $('#pqMsg').textContent = '—';
      dispatchEvent(new CustomEvent('vera:pqkey', { detail: { pub: h, ms: r.ms } }));
    } catch (er) { streaming = false; state('Couldn\'t derive the key', er.message, 'bad'); dispatchEvent(new CustomEvent('vera:pqkey', { detail: { error: er.message } })); }
    el.gen.disabled = false;
  });
  el.sign.addEventListener('click', async () => {
    el.gen.disabled = el.sign.disabled = el.forge.disabled = true;
    const who = (typeof WAL !== 'undefined' && WAL.acct) ? WAL.acct.address : 'your wallet';
    const nonce = hex(crypto.getRandomValues(new Uint8Array(4)));
    msg = `VERA vault: withdraw 1 SOL to ${who} at ${new Date().toISOString()} nonce ${nonce}`;
    $('#pqMsg').textContent = msg; state('Signing with hashes only…'); stream();
    try {
      const enc = new TextEncoder().encode(msg), r = await call('sign', { msg: enc }); sig = r.sig;
      const h = hex(sig); settle(h);
      el.sig.textContent = `${h.slice(0, 20)}…${h.slice(-20)} · ${sig.length.toLocaleString('en-US')} bytes`;
      const v = await call('verify', { msg: enc, sig });
      state(v.valid ? '✓ Signed and verified' : 'Verification failed', `signed in ${ms(r.ms)} · checked in ${ms(v.ms)}`, v.valid ? 'ok' : 'bad');
      el.forge.disabled = false;
    } catch (e) { streaming = false; state('Signing failed', e.message, 'bad'); }
    el.gen.disabled = false; el.sign.disabled = false;
  });
  el.forge.addEventListener('click', async () => {
    if (!sig || !msg) return; el.forge.disabled = true;
    const bad = sig.slice(), i = (Math.random() * Math.min(200, bad.length)) | 0; bad[i] ^= 1 << ((Math.random() * 8) | 0);
    settle(hex(bad), i);
    const v = await call('verify', { msg: new TextEncoder().encode(msg), sig: bad }).catch(e => ({ valid: false, ms: 0 }));
    state(v.valid ? 'Accepted (this should never happen)' : '✕ Forgery rejected', `one bit flipped in byte ${i + 1} of ${bad.length.toLocaleString('en-US')} · checked in ${ms(v.ms)}`, v.valid ? 'ok' : 'bad');
    el.forge.disabled = false;
  });
}
