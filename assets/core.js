// VERA core: helpers, live data (Jupiter, Solana RPC), wallets. Shared by every page.
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = a => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
const isAddr = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || '');
const pct = (x, d = 2) => x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d) + '%';
const cls = x => x == null || !isFinite(x) ? '' : x >= 0 ? 'up' : 'down';
const usd = (x, d) => {
  if (x == null || !isFinite(x)) return '—';
  const dd = d != null ? d : x >= 1000 ? 0 : x >= 1 ? 2 : 4;
  return '$' + x.toLocaleString('en-US', { minimumFractionDigits: dd, maximumFractionDigits: dd });
};
const big = x => x == null || !isFinite(x) ? '—' : x >= 1e9 ? '$' + (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? '$' + (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? '$' + (x / 1e3).toFixed(1) + 'K' : '$' + x.toFixed(0);
const amt = (x, k) => { if (x == null || !isFinite(x)) return '—'; const d = k === 'BTC' ? 6 : k === 'ETH' || k === 'GOLD' ? 5 : k === 'SOL' ? 4 : 2; return x.toLocaleString('en-US', { maximumFractionDigits: d }); };
const toastEl = $('#toast'); let toastT;
const toast = m => { if (!toastEl) return; toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2800); };
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58 = bytes => { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b) break; s = '1' + s; } return s; };
const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytesToB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
document.documentElement.classList.add('js');


// ---------------------------------------------------------------- live data
const JUP = 'https://lite-api.jup.ag';
const SOL_MINT = 'So11111111111111111111111111111111111111112', USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const num = (x, d = 0) => x == null || !isFinite(x) ? '—' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e4 ? (x / 1e3).toFixed(1) + 'K' : x.toLocaleString('en-US', { maximumFractionDigits: d });
async function jget(path) { const r = await fetch(JUP + path); const j = await r.json().catch(() => null); if (!r.ok || j == null) throw new Error('Jupiter unavailable'); return j; }
// token search: one symbol, or a comma list of mints
async function searchTokens(q) { const j = await jget('/tokens/v2/search?query=' + encodeURIComponent(q)); return Array.isArray(j) ? j : []; }
async function priceOf(mints) { return jget('/price/v3?ids=' + mints.join(',')); }
async function quote(inMint, outMint, raw, slippageBps = 50) {
  const t0 = performance.now();
  const r = await fetch(`${JUP}/swap/v1/quote?inputMint=${inMint}&outputMint=${outMint}&amount=${raw}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error || !j.outAmount) throw new Error(j.error || 'no route');
  j._ms = Math.round(performance.now() - t0); return j;
}
async function swapTx(q, user) {
  const r = await fetch(`${JUP}/swap/v1/swap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    quoteResponse: q, userPublicKey: user, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true,
    prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 800000, priorityLevel: 'high' } } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.swapTransaction) throw new Error(j.error || 'swap unavailable');
  return b64ToBytes(j.swapTransaction);
}
const routeLabel = q => [...new Set((q.routePlan || []).map(p => p.swapInfo && p.swapInfo.label).filter(Boolean))].join(' → ') || 'Jupiter';
let rpcId = 0;
async function rpc(method, params = []) {
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && (j.error.message || j.error)) || 'Solana RPC unavailable');
  return j.result;
}
async function confirm(sig, timeout = 75000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    await sleep(1600);
    try { const r = await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: false }]); const s = r && r.value && r.value[0];
      if (s) { if (s.err) throw new Error('Transaction failed on chain'); if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') return true; } }
    catch (e) { if (/failed on chain/.test(e.message)) throw e; }
  }
  return false;
}
const solscan = s => `https://solscan.io/tx/${s}`;

// ---------------------------------------------------------------- wallets (Wallet Standard: Phantom, Solflare, Backpack and the rest)
const WAL = { list: [], cur: null, acct: null };
(() => { const reg = (...ws) => { for (const w of ws) if (!WAL.list.includes(w)) WAL.list.push(w); };
  addEventListener('wallet-standard:register-wallet', e => { try { e.detail({ register: reg }); } catch (er) { } });
  try { dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: { register: reg } })); } catch (e) { } })();
const solWallets = () => WAL.list.filter(w => w.features && w.features['standard:connect'] && (w.chains || []).some(c => c.startsWith('solana:')));
const KNOWN = [['Phantom', 'https://phantom.app/download', u => `https://phantom.app/ul/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent(location.origin)}`],
  ['Solflare', 'https://solflare.com/download', u => `https://solflare.com/ul/v1/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent(location.origin)}`],
  ['Backpack', 'https://backpack.app/download', null]];
const phone = () => /Android|iPhone|iPad/i.test(navigator.userAgent);
const WKEY = 'vera:wallet', remember = n => { try { n ? localStorage.setItem(WKEY, n) : localStorage.removeItem(WKEY); } catch (e) { } }, remembered = () => { try { return localStorage.getItem(WKEY); } catch (e) { return null; } };
const setWalletUI = () => {
  $$('[data-connect]').forEach(b => { b.classList.toggle('on', !!WAL.acct); const l = b.querySelector('.wlbl'); if (l) l.textContent = WAL.acct ? short(WAL.acct.address) : (b.dataset.label || 'Connect'); });
  dispatchEvent(new CustomEvent('vera:wallet', { detail: WAL.acct }));
};
function pickWallet() {
  return new Promise(resolve => {
    const box = $('#wpick'), list = $('#wpList'), ws = solWallets(); if (!box) return resolve(null); box.hidden = false;
    const have = ws.map((w, i) => `<button data-i="${i}">${w.icon ? `<img src="${esc(w.icon)}" alt="">` : `<i>${esc(w.name[0])}</i>`}<span>${esc(w.name)}</span><small>Detected</small></button>`);
    const miss = KNOWN.filter(([n]) => !ws.some(w => w.name.toLowerCase().includes(n.toLowerCase()))).map(([n, dl, deep]) => `<a href="${esc(phone() && deep ? deep(location.href) : dl)}" target="_blank" rel="noopener"><i>${n[0]}</i><span>${n}</span><small>${phone() && deep ? 'Open in app' : 'Install'}</small></a>`);
    list.innerHTML = have.join('') + miss.join('');
    requestAnimationFrame(() => box.classList.add('on'));
    const close = v => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 200); box.onclick = null; resolve(v); };
    box.onclick = async e => {
      if (e.target === box || e.target.closest('[data-close]')) return close(null);
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const w = ws[+b.dataset.i];
      try { const r = await w.features['standard:connect'].connect(); const a = (r && r.accounts && r.accounts[0]) || w.accounts[0]; if (!a) throw new Error('no account');
        WAL.cur = w; WAL.acct = a; remember(w.name); setWalletUI(); toast('Connected ' + short(a.address)); close(a); }
      catch (er) { toast('Connection cancelled'); }
    };
  });
}
async function disconnect() { try { WAL.cur && WAL.cur.features['standard:disconnect'] && await WAL.cur.features['standard:disconnect'].disconnect(); } catch (e) { } WAL.cur = null; WAL.acct = null; remember(null); setWalletUI(); toast('Disconnected'); }
addEventListener('keydown', e => { if (e.key === 'Escape') { const b = $('#wpick'); if (b && !b.hidden) b.click(); } });
$$('[data-connect]').forEach(b => b.addEventListener('click', () => { if (!WAL.acct) return pickWallet(); const m = $('#mine'); if (m && !m.hidden) m.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); else disconnect(); }));
// the wallet picked on one page comes along to the next, without a new prompt
(() => { const name = remembered(); if (!name) return; let tried = false;
  const scan = async () => { if (tried || WAL.acct) return; const w = solWallets().find(x => x.name === name); if (!w) return; tried = true;
    try { const r = await w.features['standard:connect'].connect({ silent: true }); const a = (r && r.accounts && r.accounts[0]) || w.accounts[0]; if (a) { WAL.cur = w; WAL.acct = a; setWalletUI(); } } catch (e) { } };
  scan(); addEventListener('wallet-standard:register-wallet', () => setTimeout(scan, 0)); setTimeout(scan, 700); })();
// sign in the wallet and send; wallets without signAndSend sign, and the RPC sends
async function signAndSend(bytes) {
  if (!WAL.cur || !WAL.acct) throw new Error('Connect a wallet first');
  const f = WAL.cur.features['solana:signAndSendTransaction'];
  if (f) { const [r] = await f.signAndSendTransaction({ account: WAL.acct, chain: 'solana:mainnet', transaction: bytes, options: { skipPreflight: false, maxRetries: 3 } }); return b58(r.signature); }
  const g = WAL.cur.features['solana:signTransaction'];
  if (!g) throw new Error('This wallet cannot sign transactions');
  const [r] = await g.signTransaction({ account: WAL.acct, chain: 'solana:mainnet', transaction: bytes });
  return await rpc('sendTransaction', [bytesToB64(r.signedTransaction), { encoding: 'base64', skipPreflight: false, maxRetries: 3 }]);
}

// ---------------------------------------------------------------- motion helpers
function reveal(root = document) {
  const els = $$('.rv:not(.vis)', root); if (!els.length) return;
  if (RM || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('vis')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => { const r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.add('vis'); }), 1600);
}
// count a number up to its value (only ever for real values)
function countTo(el, to, fmt, ms = 900) {
  if (to == null || !isFinite(to)) { el.textContent = '—'; return; }
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (RM) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 3);
  const step = now => { const t = clamp((now - t0) / ms, 0, 1); el.textContent = fmt(from + (to - from) * ease(t)); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => { el.textContent = fmt(to); }, ms + 200);
}
// buttons lean toward the pointer
function magnets() {
  if (RM || matchMedia('(hover: none)').matches) return;
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height; b.style.transform = `translate(${x * 8}px,${y * 6}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}
document.addEventListener('DOMContentLoaded', () => { reveal(); magnets(); });
window.VERA = { searchTokens, priceOf, quote, rpc };
