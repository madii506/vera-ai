// VERA home: her chat, the trade card, the checks (coin, link, transaction), the wallet guard, what she's watching, and the Q-Day clock.
// Every number comes from Jupiter or a Solana node at the moment you look. If a source is down, she says so.
'use strict';
(() => {
  const W3 = window.solanaWeb3;
  const SYS = '11111111111111111111111111111111';
  const thl = $('#thl');
  function think(msg) {
    if (!thl) return; const d = document.createElement('div');
    d.innerHTML = `<time>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</time><span></span>`; thl.prepend(d);
    const sp = d.querySelector('span'); if (RM) sp.textContent = msg; else { let i = 0; const ty = () => { i += 2; sp.textContent = msg.slice(0, i); if (i < msg.length) setTimeout(ty, 14); }; ty(); }
    while (thl.children.length > 4) thl.lastChild.remove();
  }
  const icon = u => !u ? '' : /^data:image\//.test(u) ? u : '/api/img?u=' + encodeURIComponent(u);
  const img = (u, c = '') => u ? `<img class="${c}" src="${esc(icon(u))}" alt="" loading="lazy">` : `<span class="ph ${c}"></span>`;
  document.addEventListener('error', e => { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('noimg'); }, true);
  const fmt = (x, d) => x == null || !isFinite(x) ? '—' : x.toLocaleString('en-US', { maximumFractionDigits: d != null ? d : x >= 1000 ? 2 : x >= 1 ? 4 : 6 });
  const pctTxt = x => x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : '') + x.toFixed(2) + '%';
  const b58d = s => { let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error('not base58'); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n; } for (const c of s) { if (c !== '1') break; out.unshift(0); } return Uint8Array.from(out); };

  // ---------------------------------------------------------------- tokens she knows by heart; everything else comes from Jupiter
  const TOK = {};
  const POP = [SOL_MINT, USDC_MINT, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr'];
  TOK[SOL_MINT] = { mint: SOL_MINT, symbol: 'SOL', name: 'Solana', decimals: 9 };
  TOK[USDC_MINT] = { mint: USDC_MINT, symbol: 'USDC', name: 'USD Coin', decimals: 6 };
  const fromJ = t => ({ mint: t.id, symbol: t.symbol, name: t.name, decimals: t.decimals, icon: t.icon, verified: !!t.isVerified, usdPrice: t.usdPrice, raw: t });
  async function loadTokens(mints) {
    const need = [...new Set(mints)].filter(m => isAddr(m) && !(TOK[m] && TOK[m].raw));
    for (let i = 0; i < need.length; i += 100) (await searchTokens(need.slice(i, i + 100).join(','))).forEach(t => { TOK[t.id] = fromJ(t); });
  }
  const sym = m => (TOK[m] && TOK[m].symbol) || short(m);
  async function resolveSym(s) {
    const S = x => (x || '').replace(/^\$/, '').toUpperCase();
    if (isAddr(s)) { await loadTokens([s]); return TOK[s] || null; } s = S(s);
    const k = Object.values(TOK).find(t => S(t.symbol) === s && (t.verified || t.mint === SOL_MINT || t.mint === USDC_MINT)); if (k) return k;
    const arr = await searchTokens(s), ex = arr.filter(t => S(t.symbol) === s);
    const best = (ex.length ? ex : []).sort((a, b) => (b.isVerified - a.isVerified) || ((b.liquidity || 0) - (a.liquidity || 0)))[0];
    if (!best) return null; const t = fromJ(best); TOK[t.mint] = t; return t;
  }

  // ---------------------------------------------------------------- how she scores a coin: every point she takes off is shown
  function scoreToken(t) {
    const a = t.audit || {}, f = []; let s = 100;
    const add = (lvl, txt, pts) => { f.push({ lvl, txt }); s -= pts || 0; };
    const issued = t.isVerified && (t.liquidity || 0) > 5e6;   // stablecoins and wrapped assets: issuer keys are part of the design
    if (a.isSus) add('bad', 'Jupiter flags this token as suspicious', 30);
    if (t.audit) {
      if (!a.mintAuthorityDisabled) issued ? add('warn', 'Its issuer can mint more. Normal for stablecoins and wrapped assets', 5) : add('bad', 'The creator can still mint more', 25);
      else add('ok', 'Mint authority is off. No new supply');
      if (!a.freezeAuthorityDisabled) issued ? add('warn', 'Its issuer can freeze accounts', 5) : add('warn', 'The issuer can freeze holders\' tokens', 12);
      else add('ok', 'Freeze authority is off');
    }
    const top = a.topHoldersPercentage; if (top != null) { const tx = `Top 10 holders own ${top.toFixed(1)}%`; top > 50 ? add('bad', tx, 15) : top > 30 ? add('warn', tx, 7) : add('ok', tx); }
    if (a.devBalancePercentage > 10) add('bad', `The deployer still holds ${a.devBalancePercentage.toFixed(1)}%`, 10);
    if (a.devMints > 50) add('warn', `Its deployer has launched ${num(a.devMints)} tokens`, 6);
    const liq = t.liquidity; if (liq != null) { liq < 10000 ? add('bad', `Thin liquidity: ${big(liq)}`, 15) : liq < 50000 ? add('warn', `Liquidity ${big(liq)}`, 8) : add('ok', `Liquidity ${big(liq)}`); }
    if (t.organicScore != null && t.organicScore < 20) add('bad', 'Almost no organic activity. The volume looks like bots', 20);
    else if (t.organicScoreLabel) { const ol = t.organicScoreLabel; ol === 'low' ? add('warn', 'Low organic activity', 10) : ol === 'medium' ? add('warn', 'Medium organic activity', 4) : add('ok', 'High organic activity'); }
    t.isVerified ? add('ok', 'Verified on Jupiter') : add('warn', 'Not verified on Jupiter', 5);
    const age = t.firstPool && t.firstPool.createdAt ? (Date.now() - Date.parse(t.firstPool.createdAt)) / 864e5 : null;
    if (age != null && age < 1) add('warn', `First pool is ${Math.max(1, Math.round(age * 24))} hour${age * 24 < 1.5 ? '' : 's'} old`, 12);
    else if (age != null && age < 7) add('warn', `First pool is ${Math.round(age)} days old`, 5);
    if (t.holderCount != null && t.holderCount < 100) add('warn', `Only ${t.holderCount} holders`, 8);
    s = clamp(Math.round(s), 0, 100);
    const bads = f.filter(x => x.lvl === 'bad').length; if (bads) s = Math.min(s, 70); if (bads > 1) s = Math.min(s, 45);
    return { s, verdict: s >= 75 ? 'ok' : s >= 50 ? 'warn' : 'bad', flags: f.sort((x, y) => 'bwo'.indexOf(x.lvl[0]) - 'bwo'.indexOf(y.lvl[0])), age };
  }
  const VWORD = { ok: 'LOOKS CLEAN', warn: 'CAREFUL', bad: 'RISKY' };
  const ageTxt = d => d == null ? '—' : d < 1 ? Math.max(1, Math.round(d * 24)) + ' h' : d < 60 ? Math.round(d) + ' d' : d < 730 ? Math.round(d / 30) + ' mo' : (d / 365).toFixed(1) + ' y';

  async function checkCoin(q) {
    let t;
    if (isAddr(q)) [t] = await searchTokens(q);
    else { const r = await resolveSym(q); t = r && r.raw; }
    if (!t) return { kind: 'coin', none: true, say: isAddr(q) ? 'Jupiter has no token at that address.' : `I can't find a verified token called ${q.toUpperCase()}. Paste its address.` };
    TOK[t.id] = fromJ(t);
    const sc = scoreToken(t);
    let xr = '';
    try {
      const to = new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 9000));
      const [la, sup] = await Promise.race([Promise.all([rpc('getTokenLargestAccounts', [t.id]), rpc('getTokenSupply', [t.id])]), to]);
      const total = +(sup.value && sup.value.uiAmountString) || 0, acc = (la.value || []).map(a => +a.uiAmountString || 0);
      if (total > 0 && acc.length) {
        const pc = acc.map(a => a / total * 100), mx = Math.max(...pc), top10 = pc.slice(0, 10).reduce((a, b) => a + b, 0);
        xr = `<div class="xray"><div class="xh"><span>Largest accounts on chain</span><em>top 1 ${pc[0].toFixed(1)}% · top 10 ${top10.toFixed(1)}% · pools and exchanges included</em></div><div class="xb">${pc.slice(0, 20).map((v, i) => `<i style="--h:${Math.max(3, v / mx * 100).toFixed(1)}%;animation-delay:${i * 35}ms" title="#${i + 1}: ${v.toFixed(2)}% of supply"></i>`).join('')}</div></div>`;
      }
    } catch (e) { }
    think(`Checked ${t.symbol}: ${sc.s}/100, ${VWORD[sc.verdict].toLowerCase()}.`);
    return { kind: 'coin', mint: t.id, extra: xr, score: sc.s, verdict: sc.verdict, title: `${t.symbol} · ${t.name}`, icon: t.icon,
      say: sc.verdict === 'ok' ? 'Nothing on chain worries me here.' : sc.verdict === 'warn' ? 'Tradeable, with things you should know first.' : 'I would not touch this one.',
      facts: [['Price', usd(t.usdPrice)], ['Market cap', big(t.mcap)], ['Liquidity', big(t.liquidity)], ['Holders', num(t.holderCount)], ['24h', pctTxt(t.stats24h && t.stats24h.priceChange)], ['Age', ageTxt(sc.age)]],
      flags: sc.flags };
  }

  // ---------------------------------------------------------------- links: she reads the address itself, she never opens it
  const OFFICIAL = { 'jup.ag': 'Jupiter', 'phantom.com': 'Phantom', 'phantom.app': 'Phantom', 'solflare.com': 'Solflare', 'backpack.app': 'Backpack', 'backpack.exchange': 'Backpack', 'raydium.io': 'Raydium', 'pump.fun': 'pump.fun', 'magiceden.io': 'Magic Eden', 'tensor.trade': 'Tensor', 'solana.com': 'Solana', 'meteora.ag': 'Meteora', 'orca.so': 'Orca', 'dexscreener.com': 'DEX Screener', 'birdeye.so': 'Birdeye', 'solscan.io': 'Solscan', 'jito.network': 'Jito', 'marinade.finance': 'Marinade', 'drift.trade': 'Drift', 'kamino.finance': 'Kamino', 'axiom.trade': 'Axiom', 'gmgn.ai': 'GMGN', 'x.com': 'X', 'twitter.com': 'X', 'github.com': 'GitHub', 'discord.com': 'Discord', 't.me': 'Telegram', 'coinbase.com': 'Coinbase', 'binance.com': 'Binance', 'kraken.com': 'Kraken' };
  const BRANDS = { jupiter: 'jup.ag', jup: 'jup.ag', phantom: 'phantom.com', solflare: 'solflare.com', backpack: 'backpack.app', raydium: 'raydium.io', pumpfun: 'pump.fun', magiceden: 'magiceden.io', tensor: 'tensor.trade', solana: 'solana.com', meteora: 'meteora.ag', dexscreener: 'dexscreener.com', birdeye: 'birdeye.so', solscan: 'solscan.io', jito: 'jito.network', marinade: 'marinade.finance', kamino: 'kamino.finance', axiom: 'axiom.trade', gmgn: 'gmgn.ai', coinbase: 'coinbase.com', binance: 'binance.com', metamask: 'metamask.io', ledger: 'ledger.com' };
  const BAIT = ['claim', 'airdrop', 'reward', 'bonus', 'giveaway', 'free', 'whitelist', 'presale', 'connect', 'validate', 'verify', 'sync', 'restore', 'recover', 'migrate', 'unlock', 'allocation', 'eligib', 'drop', 'redeem', 'refund', 'support', 'rectify', 'dapp', 'wallet-'];
  const SHORT = ['bit.ly', 't.co', 'tinyurl.com', 'rb.gy', 'cutt.ly', 'is.gd', 'shorturl.at', 'tiny.cc', 'goo.su'];
  const RISKY_TLD = ['xyz', 'top', 'click', 'icu', 'live', 'site', 'online', 'buzz', 'rest', 'cfd', 'sbs', 'monster', 'shop', 'lol', 'quest', 'cc', 'pw', 'cyou', 'bond', 'store', 'world', 'info', 'pro'];
  function checkLink(raw) {
    let s = raw.trim(); if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
    let u; try { u = new URL(s); } catch (e) { return { kind: 'link', none: true, say: 'That doesn\'t look like a link.' }; }
    const host = u.hostname.toLowerCase().replace(/\.$/, ''), f = []; let sc = 72;
    const add = (lvl, txt, pts) => { f.push({ lvl, txt }); sc -= pts || 0; };
    const off = Object.keys(OFFICIAL).find(d => host === d || host.endsWith('.' + d));
    if (off) { sc = 96; add('ok', `This is ${OFFICIAL[off]}'s real domain`); }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) add('bad', 'A bare IP address, not a domain', 35);
    if (host.split('.').some(l => l.startsWith('xn--'))) add('bad', 'Uses lookalike letters (punycode) to imitate another name', 40);
    if (u.username || u.password || /@/.test(raw.replace(/^[^/]*\/\//, '').split('/')[0])) add('bad', 'Hides the real address behind an @', 35);
    const norm = host.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/4/g, 'a').replace(/rn/g, 'm').replace(/[^a-z]/g, '');
    if (!off) { const b = Object.keys(BRANDS).find(k => norm.includes(k)); if (b) add('bad', `Pretends to be ${OFFICIAL[BRANDS[b]] || b}. The real one is ${BRANDS[b]}`, 45); }
    if (!off) { const hits = BAIT.filter(w => (host + u.pathname).toLowerCase().includes(w)); if (hits.length) add(hits.length > 1 ? 'bad' : 'warn', `Bait words: ${hits.slice(0, 3).join(', ')}`, Math.min(30, hits.length * 14)); }
    if (SHORT.includes(host)) add('warn', 'A shortened link hides where it really goes', 18);
    const tld = host.split('.').pop(); if (!off && RISKY_TLD.includes(tld)) add('warn', `.${tld} is cheap and common in scams. Not proof on its own`, 8);
    if (!off && (host.match(/-/g) || []).length >= 2) add('warn', 'Several hyphens in the name', 6);
    if (!off && host.split('.').length > 3) add('warn', 'Deeply nested subdomains', 6);
    if (u.protocol === 'http:') add('warn', 'No HTTPS: anyone on the network can change the page', 12);
    if (!off && !f.length) add('warn', 'No red flags in the address, but it isn\'t a site I know', 0);
    sc = clamp(Math.round(sc), 0, 100); const verdict = sc >= 75 ? 'ok' : sc >= 50 ? 'warn' : 'bad';
    return { kind: 'link', score: sc, verdict, title: host, say: verdict === 'ok' ? 'This is the real one.' : verdict === 'warn' ? 'Careful. Don\'t connect a wallet until you\'re sure.' : 'Don\'t connect your wallet here.',
      facts: [['Domain', esc(host)], ['Protocol', u.protocol.replace(':', '').toUpperCase()], ['Path', esc((u.pathname + u.search).slice(0, 24) || '/')]], flags: f.sort((x, y) => 'bwo'.indexOf(x.lvl[0]) - 'bwo'.indexOf(y.lvl[0])) };
  }

  // ---------------------------------------------------------------- transactions: decode every instruction, then run it against the chain without sending it
  const PROGS = { [SYS]: 'System', [TOKEN]: 'Token', [TOKEN22]: 'Token-2022', ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: 'Associated token', ComputeBudget111111111111111111111111111111: 'Compute budget', MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr: 'Memo', JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: 'Jupiter', whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: 'Orca Whirlpool', '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8': 'Raydium AMM', CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: 'Raydium CLMM', CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: 'Raydium CPMM', LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: 'Meteora DLMM', '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P': 'pump.fun', pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: 'PumpSwap', metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s: 'Metaplex metadata', Stake11111111111111111111111111111111111111: 'Stake', AddressLookupTab1e1111111111111111111111111: 'Lookup table', BASALLukwuXwv7d2iNsg1DeC6wmooo5GuoUfLzuRdQrz: 'Basalt vault' };
  const u64 = (d, o) => { let n = 0n; for (let i = 7; i >= 0; i--) n = (n << 8n) | BigInt(d[o + i] || 0); return n; };
  const u32 = (d, o) => (d[o] | d[o + 1] << 8 | d[o + 2] << 16 | d[o + 3] << 24) >>> 0;
  function parseTx(bytes) {
    if (!W3) throw new Error('decoder not loaded');
    return W3.VersionedTransaction.deserialize(bytes);
  }
  async function txKeys(msg) {
    const st = msg.staticAccountKeys.map(k => k.toBase58()), lk = msg.addressTableLookups || [];
    if (!lk.length) return st;
    const w = [], r = [];
    for (const l of lk) {
      const info = await rpc('getAccountInfo', [l.accountKey.toBase58(), { encoding: 'jsonParsed' }]);
      const addrs = (info && info.value && info.value.data && info.value.data.parsed && info.value.data.parsed.info && info.value.data.parsed.info.addresses) || [];
      l.writableIndexes.forEach(i => w.push(addrs[i] || '(lookup)')); l.readonlyIndexes.forEach(i => r.push(addrs[i] || '(lookup)'));
    }
    return [...st, ...w, ...r];
  }
  function describe(ix, keys, payer) {
    const pid = keys[ix.programIdIndex], d = ix.data, ac = ix.accountKeyIndexes.map(i => keys[i]), name = PROGS[pid] || short(pid);
    const o = { prog: name, lvl: 'ok', txt: '' };
    if (pid === SYS) {
      const k = u32(d, 0);
      if (k === 2) { o.txt = `Send ${fmt(Number(u64(d, 4)) / 1e9)} SOL to ${short(ac[1])}`; o.lvl = ac[0] === payer ? 'warn' : 'ok'; o.sol = Number(u64(d, 4)) / 1e9; }
      else if (k === 1) { o.txt = `Hand ${short(ac[0])} to another program`; o.lvl = 'bad'; o.flag = ac[0] === payer ? 'Gives your wallet account away to another program' : 'Reassigns an account to another program'; }
      else if (k === 0) o.txt = 'Create an account';
      else o.txt = 'System instruction ' + k;
    } else if (pid === TOKEN || pid === TOKEN22) {
      const k = d[0];
      if (k === 3 || k === 12) o.txt = `Transfer tokens to ${short(ac[k === 3 ? 1 : 2])}`;
      else if (k === 4 || k === 13) { o.txt = `Approve ${short(ac[k === 4 ? 1 : 2])} to move your tokens`; o.lvl = 'bad'; o.flag = `Lets ${short(ac[k === 4 ? 1 : 2])} move your tokens later, without asking`; }
      else if (k === 6) { o.txt = 'Change who controls a token account'; o.lvl = 'bad'; o.flag = d[1] === 2 ? 'Hands ownership of your token account to someone else' : 'Changes an authority on a token account'; }
      else if (k === 9) { o.txt = `Close an account, rent to ${short(ac[1])}`; if (ac[1] !== payer) { o.lvl = 'warn'; o.flag = 'Sends an account\'s rent to someone else'; } }
      else if (k === 8 || k === 15) { o.txt = 'Burn tokens'; o.lvl = 'warn'; o.flag = 'Burns tokens'; }
      else if (k === 5) o.txt = 'Revoke an approval';
      else if (k === 7 || k === 14) o.txt = 'Mint tokens';
      else if (k === 1 || k === 16 || k === 18) o.txt = 'Open a token account';
      else o.txt = 'Token instruction ' + k;
    } else if (PROGS[pid]) o.txt = PROGS[pid] === 'Compute budget' ? 'Set compute and priority fee' : 'Call ' + PROGS[pid];
    else { o.txt = 'Call an unknown program ' + short(pid); o.lvl = 'warn'; o.flag = `Calls a program I don't know: ${short(pid)}`; }
    return o;
  }
  // run it on the chain without sending: what leaves the fee payer, what each of their token accounts gains or loses
  async function simulate(bytes, keys, payer, msg) {
    const wr = keys.filter((k, i) => isAddr(k) && k !== payer && msg.isAccountWritable(i)).slice(0, 24);
    const pre = wr.length ? await rpc('getMultipleAccounts', [wr, { encoding: 'base64' }]) : { value: [] };
    const mine = [];
    (pre.value || []).forEach((a, i) => { if (!a || (a.owner !== TOKEN && a.owner !== TOKEN22)) return; const b = b64ToBytes(a.data[0]); if (b.length < 165) return; if (b58(b.slice(32, 64)) !== payer) return; mine.push({ key: wr[i], mint: b58(b.slice(0, 32)), pre: u64(b, 64) }); });
    const bal = await rpc('getBalance', [payer]);
    const sim = await rpc('simulateTransaction', [bytesToB64(bytes), { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, accounts: { encoding: 'base64', addresses: [payer, ...mine.map(m => m.key)] } }]);
    const v = sim.value || {}, accs = v.accounts || [];
    const solDelta = accs[0] ? (accs[0].lamports - bal.value) / 1e9 : null;
    await loadTokens(mine.map(m => m.mint)).catch(() => { });
    const toks = mine.map((m, i) => { const a = accs[i + 1]; if (!a) return null; const b = b64ToBytes(a.data[0]); const post = b.length >= 72 ? u64(b, 64) : 0n; const dec = (TOK[m.mint] && TOK[m.mint].decimals) || 0; return { mint: m.mint, delta: Number(post - m.pre) / 10 ** dec }; }).filter(x => x && x.delta);
    return { err: v.err, logs: v.logs || [], units: v.unitsConsumed, sol: solDelta, toks };
  }
  async function checkTx(raw) {
    const s = raw.replace(/\s+/g, '');
    const tryParse = b => { try { return parseTx(b); } catch (e) { return null; } };
    let tx = null;
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(s)) { try { tx = tryParse(b64ToBytes(s)); } catch (e) { } }
    if (!tx && /^[1-9A-HJ-NP-Za-km-z]+$/.test(s)) { try { tx = tryParse(b58d(s)); } catch (e) { } }
    if (!tx) return { kind: 'tx', none: true, say: 'I can\'t read that as a Solana transaction. Paste it as base64 or base58.' };
    let bytes;
    bytes = tx.serialize();
    const msg = tx.message, keys = await txKeys(msg), payer = keys[0];
    const ixs = msg.compiledInstructions.map(ix => describe(ix, keys, payer));
    let sim = null, simErr = null; try { sim = await simulate(bytes, keys, payer, msg); } catch (e) { simErr = e.message; }
    let sc = 100; const flags = [];
    ixs.filter(x => x.flag).forEach(x => { flags.push({ lvl: x.lvl, txt: x.flag }); sc -= x.lvl === 'bad' ? 35 : 10; });
    if (sim && sim.err) { flags.unshift({ lvl: 'bad', txt: 'It fails when run against the chain right now: ' + JSON.stringify(sim.err).slice(0, 80) }); sc -= 30; }
    else if (sim) flags.push({ lvl: 'ok', txt: `Runs cleanly against the chain (${num(sim.units)} compute units)` });
    if (simErr) flags.push({ lvl: 'warn', txt: 'Couldn\'t simulate it: ' + simErr });
    const progs = [...new Set(ixs.map(x => x.prog))];
    if (progs.every(p => Object.values(PROGS).includes(p))) flags.push({ lvl: 'ok', txt: 'Only calls programs I know: ' + progs.filter(p => p !== 'Compute budget').join(', ') });
    sc = clamp(sc, 0, 100); const verdict = sc >= 75 ? 'ok' : sc >= 50 ? 'warn' : 'bad';
    const moves = sim ? [sim.sol != null ? `<div class="mv ${sim.sol < 0 ? 'out' : 'in'}"><b>${sim.sol < 0 ? '−' : '+'}${fmt(Math.abs(sim.sol), 6)} SOL</b><span>fee payer</span></div>` : '', ...sim.toks.map(t => `<div class="mv ${t.delta < 0 ? 'out' : 'in'}"><b>${t.delta < 0 ? '−' : '+'}${fmt(Math.abs(t.delta))} ${esc(sym(t.mint))}</b><span>your token account</span></div>`)].join('') : '';
    const extra = `${moves ? `<div class="moves">${moves}</div>` : ''}<ol class="ixs">${ixs.map(x => `<li class="${x.lvl}"><small>${esc(x.prog)}</small>${esc(x.txt)}</li>`).join('')}</ol>`;
    return { kind: 'tx', score: sc, verdict, title: `Transaction · ${ixs.length} instruction${ixs.length === 1 ? '' : 's'}`, say: verdict === 'ok' ? 'It does what it looks like it does.' : verdict === 'warn' ? 'Read the flags before you sign.' : 'Don\'t sign this.',
      facts: [['Fee payer', short(payer)], ['SOL change', sim && sim.sol != null ? (sim.sol > 0 ? '+' : '') + fmt(sim.sol, 6) : '—'], ['Programs', progs.length]], flags, extra, sim, payer };
  }

  // ---------------------------------------------------------------- the report card
  const report = $('#report');
  function renderReport(r, el = report) {
    if (r.none) { el.innerHTML = `<div class="empty">${esc(r.say)}</div>`; return; }
    const C = 2 * Math.PI * 74;
    el.innerHTML = `<div class="rep"><div class="ring v-${r.verdict}"><svg viewBox="0 0 170 170"><circle cx="85" cy="85" r="74" class="bg"/><circle cx="85" cy="85" r="74" class="fg" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${C.toFixed(1)}"/></svg><div class="v"><b>0</b><small>${VWORD[r.verdict]}</small></div></div>
      <div class="rbody"><h4>${r.icon ? img(r.icon) : ''}<span>${esc(r.title)}</span></h4><p class="say">${esc(r.say)}</p>
      ${r.facts && r.facts.length ? `<div class="facts">${r.facts.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>` : ''}
      <div class="flags">${r.flags.map((f, i) => `<div class="flag ${f.lvl}" style="animation-delay:${i * 70}ms"><i>${f.lvl === 'ok' ? '✓' : f.lvl === 'warn' ? '!' : '✕'}</i><span>${esc(f.txt)}</span></div>`).join('')}</div>${r.extra || ''}
      ${r.kind === 'coin' ? `<div class="racts"><button class="btn ghost sm" data-act="buy" data-mint="${esc(r.mint)}">Trade it</button><a class="btn ghost sm" href="https://solscan.io/token/${esc(r.mint)}" target="_blank" rel="noopener">Solscan ↗</a></div>` : ''}</div></div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const fg = el.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = (C * (1 - r.score / 100)).toFixed(1); const b = el.querySelector('.ring b'); if (b) countTo(b, r.score, v => Math.round(v), 1100); }));
  }
  const busy = (el, txt) => { el.innerHTML = `<div class="empty scanning"><span class="sweep"></span>${esc(txt)}</div>`; };

  // ---------------------------------------------------------------- 02: the check tabs
  let ctab = 'coin';
  const PH = { coin: 'Paste a token address or a ticker', link: 'Paste a link', tx: 'Paste a transaction (base64 or base58)' };
  $('#ctabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; setTab(b.dataset.t); });
  function setTab(t) { ctab = t; $$('#ctabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#cq').placeholder = PH[t]; $('#cq').value = ''; }
  async function runCheck(t, q) {
    setTab(t); $('#cq').value = q;
    busy(report, t === 'coin' ? 'Reading the token from Jupiter…' : t === 'link' ? 'Reading the link…' : 'Decoding and simulating…');
    try { const r = t === 'coin' ? await checkCoin(q) : t === 'link' ? checkLink(q) : await checkTx(q); renderReport(r); return r; }
    catch (e) { report.innerHTML = `<div class="empty">${esc(e.message || 'Something didn\'t answer')}. She'll try again if you press Check.</div>`; }
  }
  $('#cform').addEventListener('submit', e => { e.preventDefault(); const q = $('#cq').value.trim(); if (q) runCheck(ctab, q); });

  // ---------------------------------------------------------------- 03: the wallet guard
  const G = { addr: null, approvals: [], empties: [], bait: [], freezable: [], rows: [] };
  const BAITRX = /(https?:|www\.|\.(com|io|xyz|net|org|app|fun|gg|me|top|site|live|claim|vip|pro)\b|claim|visit|airdrop|reward|voucher|eligible|\$\d)/i;
  async function scanWallet(addr) {
    const [bal, t1, t2] = await Promise.all([rpc('getBalance', [addr]), rpc('getTokenAccountsByOwner', [addr, { programId: TOKEN }, { encoding: 'jsonParsed' }]), rpc('getTokenAccountsByOwner', [addr, { programId: TOKEN22 }, { encoding: 'jsonParsed' }])]);
    const acc = [...(t1.value || []).map(a => [a, TOKEN]), ...(t2.value || []).map(a => [a, TOKEN22])].map(([a, prog]) => { const i = a.account.data.parsed.info, ta = i.tokenAmount || {}; return { key: a.pubkey, prog, lamports: a.account.lamports, mint: i.mint, raw: ta.amount, ui: +ta.uiAmountString || 0, dec: ta.decimals, delegate: i.delegate, delegated: i.delegatedAmount && +i.delegatedAmount.uiAmountString, state: i.state }; });
    await loadTokens(acc.map(a => a.mint)).catch(() => { });
    const out = { addr, sol: bal.value / 1e9, approvals: [], empties: [], bait: [], freezable: [], frozen: [], rows: [] };
    for (const a of acc) {
      const t = TOK[a.mint], r = t && t.raw, name = t ? `${t.symbol || ''} ${t.name || ''}` : '';
      if (a.delegate) { out.approvals.push(a); out.rows.push({ a, lvl: 'bad', tag: 'APPROVAL', d: `${short(a.delegate)} can move ${a.delegated != null ? fmt(a.delegated) : 'your'} ${sym(a.mint)}` }); }
      if (a.state === 'frozen') { out.frozen.push(a); out.rows.push({ a, lvl: 'bad', tag: 'FROZEN', d: 'The issuer froze this account' }); }
      if (t && !t.verified && BAITRX.test(name)) { out.bait.push(a); out.rows.push({ a, lvl: 'bad', tag: 'BAIT', d: 'A scam airdrop. Never open its link' }); }
      if (a.raw === '0' && a.prog === TOKEN && !a.delegate) { out.empties.push(a); out.rows.push({ a, lvl: 'warn', tag: 'EMPTY', d: `Holds ${fmt(a.lamports / 1e9, 5)} SOL of rent you can take back` }); }
      if (r && r.audit && !r.audit.freezeAuthorityDisabled && a.raw !== '0') { out.freezable.push(a); if (!out.rows.some(x => x.a === a)) out.rows.push({ a, lvl: 'warn', tag: 'FREEZABLE', d: 'Its issuer can freeze it' }); }
    }
    const clean = acc.filter(a => !out.rows.some(x => x.a === a) && a.raw !== '0').slice(0, 8);
    clean.forEach(a => out.rows.push({ a, lvl: 'ok', tag: 'OK', d: `${fmt(a.ui)} ${sym(a.mint)}` }));
    out.rent = out.empties.reduce((s, a) => s + a.lamports, 0) / 1e9; out.count = acc.length; out.acc = acc;
    return out;
  }
  function renderGuard(g) {
    countTo($('#gA'), g.approvals.length, v => Math.round(v)); countTo($('#gF'), g.freezable.length + g.frozen.length, v => Math.round(v)); countTo($('#gB'), g.bait.length, v => Math.round(v)); countTo($('#gR'), g.rent, v => v.toFixed(4));
    $('#glist').innerHTML = g.rows.length ? g.rows.map((x, i) => { const t = TOK[x.a.mint]; return `<div class="gi" style="animation-delay:${Math.min(i, 14) * 45}ms">${t && t.icon ? img(t.icon) : '<span class="ph"></span>'}<div><div class="t">${esc(t ? t.symbol || short(x.a.mint) : short(x.a.mint))}</div><div class="d">${esc(x.d)}</div></div><span class="tag ${x.lvl}">${x.tag}</span></div>`; }).join('')
      : `<div class="empty">No token accounts. ${fmt(g.sol, 4)} SOL and nothing for anyone to drain.</div>`;
    const fixable = g.approvals.length + g.empties.length, mine = WAL.acct && WAL.acct.address === g.addr, f = $('#gFix');
    f.disabled = !fixable; f.textContent = !fixable ? 'Nothing to fix' : !mine ? (WAL.acct ? 'Connect this wallet to fix it' : 'Connect to fix it') : `Fix it: revoke ${g.approvals.length}, close ${g.empties.length}${g.rent ? ` (+${fmt(g.rent, 4)} SOL)` : ''}`;
  }
  async function guard(addr) {
    if (!isAddr(addr)) { toast('That isn\'t a Solana address'); return null; }
    $('#gq').value = addr; $('#glist').innerHTML = '<div class="empty scanning"><span class="sweep"></span>Sweeping every token account…</div>';
    try { const g = await scanWallet(addr); Object.assign(G, g); renderGuard(g); think(`Swept ${short(addr)}: ${g.count} token accounts, ${g.approvals.length} approval${g.approvals.length === 1 ? '' : 's'}, ${g.bait.length} bait.`); return g; }
    catch (e) { $('#glist').innerHTML = `<div class="empty">The Solana node didn't answer: ${esc(e.message)}. Try again.</div>`; return null; }
  }
  $('#gform').addEventListener('submit', e => { e.preventDefault(); const q = $('#gq').value.trim() || (WAL.acct && WAL.acct.address); if (q) guard(q); });
  function fixTxs(g) {
    const { Transaction, TransactionInstruction, PublicKey, ComputeBudgetProgram } = W3, owner = new PublicKey(g.addr);
    const ixs = [...g.approvals.map(a => new TransactionInstruction({ programId: new PublicKey(a.prog), keys: [{ pubkey: new PublicKey(a.key), isSigner: false, isWritable: true }, { pubkey: owner, isSigner: true, isWritable: false }], data: Uint8Array.of(5) })),
      ...g.empties.map(a => new TransactionInstruction({ programId: new PublicKey(a.prog), keys: [{ pubkey: new PublicKey(a.key), isSigner: false, isWritable: true }, { pubkey: owner, isSigner: false, isWritable: true }, { pubkey: owner, isSigner: true, isWritable: false }], data: Uint8Array.of(9) }))];
    const out = []; for (let i = 0; i < ixs.length; i += 20) { const tx = new Transaction(); tx.add(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 20000 })); ixs.slice(i, i + 20).forEach(x => tx.add(x)); tx.feePayer = owner; out.push(tx); }
    return out;
  }
  async function fixFlow(f) {
    if (!G.addr) return;
    if (!WAL.acct) { await pickWallet(); if (WAL.acct) renderGuard(G); return; }
    if (WAL.acct.address !== G.addr) { toast('Scan your connected wallet to fix it'); guard(WAL.acct.address); return; }
    f.disabled = true;
    try {
      const txs = fixTxs(G);
      for (let i = 0; i < txs.length; i++) {
        f.textContent = `Simulating ${i + 1} of ${txs.length}…`;
        const { blockhash } = (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value; txs[i].recentBlockhash = blockhash;
        const bytes = txs[i].serialize({ requireAllSignatures: false, verifySignatures: false });
        const ck = await checkTx(bytesToB64(bytes)); if (ck.none || (ck.sim && ck.sim.err)) throw new Error('Simulation failed, nothing was sent');
        f.textContent = `Sign ${i + 1} of ${txs.length} in your wallet…`;
        const sig = await signAndSend(bytes); f.textContent = 'Confirming…'; await confirm(sig);
        toast('Cleaned. ' + short(sig));
      }
      await guard(G.addr); if (MY.addr) sweep();
    } catch (e) { toast(e.message || 'Cancelled'); renderGuard(G); if (MY.addr && MY.scan) f.textContent = 'Try again'; f.disabled = false; }
  }
  $('#gFix').addEventListener('click', e => fixFlow(e.currentTarget));

  // ---------------------------------------------------------------- 01: the trade card
  const tr = { from: USDC_MINT, to: SOL_MINT, slip: 50, q: null, n: 0, timer: null, vis: false };
  const SLIPS = [10, 50, 100, 300];
  const tIn = $('#tIn'), tOut = $('#tOut'), tGo = $('#tGo'), tNote = $('#tNote');
  const qbar = document.createElement('div'); qbar.className = 'qbar'; qbar.innerHTML = '<i></i>'; $('#tMeta').after(qbar);
  function tokBtn(el, m) { const t = TOK[m] || {}; el.innerHTML = `${t.icon ? img(t.icon) : ''}<span>${esc(t.symbol || short(m))}</span><em>▾</em>`; }
  function paintTok() { tokBtn($('#tFrom'), tr.from); tokBtn($('#tTo'), tr.to); }
  function goBtn() {
    if (!WAL.acct) { tGo.textContent = 'Connect to sign'; tGo.dataset.off = '0'; return; }
    tGo.textContent = tr.q ? `Swap ${sym(tr.from)} → ${sym(tr.to)}` : 'Swap'; tGo.dataset.off = tr.q ? '0' : '1';
  }
  async function requote() {
    const n = ++tr.n, amt = parseFloat(tIn.value), fi = TOK[tr.from], to = TOK[tr.to];
    if (!(amt > 0) || !fi || !to || fi.decimals == null || to.decimals == null) { tr.q = null; tOut.textContent = '—'; $('#tPath').innerHTML = ''; goBtn(); return; }
    tOut.classList.add('ld');
    try {
      const q = await quote(fi.mint, to.mint, String(Math.round(amt * 10 ** fi.decimals)), tr.slip); if (n !== tr.n) return;
      tr.q = q; const out = +q.outAmount / 10 ** to.decimals;
      tOut.textContent = fmt(out); $('#tRoute').textContent = routeLabel(q); $('#tImp').textContent = (+q.priceImpactPct * 100).toFixed(2) + '%'; $('#tMs').textContent = q._ms + ' ms';
      paintPath(q); if (tNote.dataset.err) { tNote.textContent = ''; delete tNote.dataset.err; }
      if (Date.now() - (tr.thought || 0) > 40000) { tr.thought = Date.now(); think(`Asked Jupiter: ${fmt(amt)} ${fi.symbol} gets ${fmt(out)} ${to.symbol} via ${routeLabel(q)}, in ${q._ms} ms.`); }
      qbar.classList.remove('run'); void qbar.offsetWidth; qbar.classList.add('run');
    } catch (e) { if (n !== tr.n) return; tr.q = null; tOut.textContent = '—'; ['#tRoute', '#tImp', '#tMs'].forEach(s => { $(s).textContent = '—'; }); $('#tPath').innerHTML = ''; tNote.dataset.err = '1'; tNote.textContent = /route/i.test(e.message) ? 'Jupiter found no route for this pair right now.' : 'Jupiter didn\'t answer. She\'ll ask again in 15 seconds.'; }
    finally { tOut.classList.remove('ld'); goBtn(); }
  }
  function paintPath(q) {
    const steps = q.routePlan || [], groups = [];
    for (const s of steps) { const si = s.swapInfo || {}, g = groups.find(x => x.i === si.inputMint && x.o === si.outputMint); if (g) g.l.push([si.label, s.percent]); else groups.push({ i: si.inputMint, o: si.outputMint, l: [[si.label, s.percent]] }); }
    if (!groups.length) { $('#tPath').innerHTML = ''; return; }
    let h = `<span class="hop tk">${esc(sym(groups[0].i || q.inputMint))}</span>`, k = 1;
    for (const g of groups) h += `<span class="ar" style="animation-delay:${k++ * 90}ms">→</span><span class="hop lb" style="animation-delay:${k++ * 90}ms">${g.l.map(([l, p]) => esc(l || 'pool') + (p && p < 100 ? ` <small>${p}%</small>` : '')).join(' + ')}</span><span class="ar" style="animation-delay:${k++ * 90}ms">→</span><span class="hop tk" style="animation-delay:${k++ * 90}ms">${esc(sym(g.o))}</span>`;
    $('#tPath').innerHTML = h;
  }
  let tdeb; tIn.addEventListener('input', () => { tIn.value = tIn.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'); clearTimeout(tdeb); tdeb = setTimeout(requote, 350); });
  $('#tFlip').addEventListener('click', () => { [tr.from, tr.to] = [tr.to, tr.from]; if (tr.q) tIn.value = (+tr.q.outAmount / 10 ** TOK[tr.from].decimals).toFixed(Math.min(6, TOK[tr.from].decimals)).replace(/\.?0+$/, ''); paintTok(); requote(); });
  $('#tSlip').addEventListener('click', e => { const ok = SLIPS.filter(b => !MY.rules || b <= MY.rules.slip); tr.slip = ok[(ok.indexOf(tr.slip) + 1) % ok.length]; e.currentTarget.textContent = (tr.slip / 100) + '%'; requote(); });
  // the token picker
  const pick = document.createElement('div'); pick.className = 'tpick'; pick.hidden = true;
  pick.innerHTML = '<input placeholder="Search a token or paste a mint" autocomplete="off"><div class="tpl"></div>'; $('#tradeCard').append(pick);
  let pickSide = 'from', pdeb;
  const tpl = pick.querySelector('.tpl'), pin = pick.querySelector('input');
  const listToks = arr => { tpl.innerHTML = arr.filter(Boolean).map(t => `<button data-m="${esc(t.mint)}">${t.icon ? img(t.icon) : '<span class="ph"></span>'}<b>${esc(t.symbol || short(t.mint))}</b><small>${esc(t.name || '')}${t.verified ? ' ✓' : ''}</small></button>`).join('') || '<div class="empty">No token by that name.</div>'; };
  function openPick(side) { pickSide = side; pick.hidden = false; pin.value = ''; listToks(POP.map(m => TOK[m])); requestAnimationFrame(() => pick.classList.add('on')); pin.focus({ preventScroll: true }); }
  const closePick = () => { pick.classList.remove('on'); pick.hidden = true; };
  $('#tFrom').addEventListener('click', () => openPick('from')); $('#tTo').addEventListener('click', () => openPick('to'));
  pin.addEventListener('input', () => { clearTimeout(pdeb); pdeb = setTimeout(async () => { const q = pin.value.trim(); if (!q) return listToks(POP.map(m => TOK[m])); try { const arr = (await searchTokens(q)).slice(0, 12).map(t => { TOK[t.id] = TOK[t.id] && TOK[t.id].raw ? TOK[t.id] : fromJ(t); return TOK[t.id]; }); listToks(arr); } catch (e) { tpl.innerHTML = '<div class="empty">Jupiter didn\'t answer.</div>'; } }, 280); });
  tpl.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; const m = b.dataset.m; if (pickSide === 'from') { if (m === tr.to) tr.to = tr.from; tr.from = m; } else { if (m === tr.from) tr.from = tr.to; tr.to = m; } closePick(); paintTok(); requote(); });
  document.addEventListener('pointerdown', e => { if (!pick.hidden && !pick.contains(e.target) && !e.target.closest('#tFrom,#tTo')) closePick(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pick.hidden) closePick(); });
  tGo.addEventListener('click', async () => {
    if (!WAL.acct) { await pickWallet(); goBtn(); return; }
    if (!tr.q) return;
    const rc = await ruleCheck(tr.from, tr.to, parseFloat(tIn.value));
    if (!rc.ok) { tNote.textContent = 'Your rules say no: ' + rc.why.join(' · ') + '.'; return; }
    const q = tr.q; tGo.dataset.off = '1';
    try {
      tNote.textContent = 'Building the swap…'; const bytes = await swapTx(q, WAL.acct.address);
      tNote.textContent = 'Running it against the chain first…'; const ck = await checkTx(bytesToB64(bytes));
      if (ck.none) throw new Error('She couldn\'t read the swap Jupiter built. Nothing was sent');
      if (ck.sim && ck.sim.err) throw new Error('The swap fails right now. Nothing was sent');
      const sd = ck.sim ? ck.sim.toks.map(t => `${t.delta > 0 ? '+' : '−'}${fmt(Math.abs(t.delta))} ${sym(t.mint)}`).join(' · ') : '';
      tNote.textContent = `Simulated: ${sd || 'ok'}${ck.sim && ck.sim.sol != null ? ` · SOL ${ck.sim.sol > 0 ? '+' : ''}${fmt(ck.sim.sol, 5)}` : ''}. Sign it in your wallet.`;
      const sig = await signAndSend(bytes); tNote.innerHTML = `Sent. Confirming… <a href="${solscan(sig)}" target="_blank" rel="noopener">${short(sig)} ↗</a>`;
      const ok = await confirm(sig); tNote.innerHTML = `${ok ? 'Done.' : 'Sent, still confirming.'} <a href="${solscan(sig)}" target="_blank" rel="noopener">View on Solscan ↗</a>`; toast(ok ? 'Swap confirmed' : 'Swap sent');
    } catch (e) { tNote.textContent = e.message || 'Cancelled'; }
    finally { goBtn(); requote(); }
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { tr.vis = es[0].isIntersecting; }).observe($('#tradeCard')); else tr.vis = true;
  setInterval(() => { if (tr.vis && !document.hidden) requote(); }, 15000);

  // ---------------------------------------------------------------- the strip: what she's watching, scored
  let WATCH = [];
  async function loadWatch() {
    try {
      const arr = await jget('/tokens/v2/toptrending/5m?limit=24'); if (!Array.isArray(arr) || !arr.length) throw new Error('empty');
      WATCH = arr.map(t => { TOK[t.id] = fromJ(t); return { t, sc: scoreToken(t) }; });
      const card = ({ t, sc }) => `<button class="wc" data-mint="${esc(t.id)}">${t.icon ? img(t.icon) : '<span class="ph"></span>'}<span><span class="nm">${esc(t.symbol)}</span><span class="sub">${big(t.mcap)} · 5m ${pctTxt(t.stats5m && t.stats5m.priceChange)}</span></span><span class="vd ${sc.verdict}">${sc.s} · ${VWORD[sc.verdict]}</span></button>`;
      const h = WATCH.map(card).join('');
      $('#wrow').innerHTML = h + `<span class="dup" aria-hidden="true">${h}</span>`;
      $('#wrow').style.animationDuration = Math.max(40, WATCH.length * 4.2) + 's';
      $('#wstat').textContent = `Jupiter · top trending, 5m · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      { const nb = WATCH.filter(w => w.sc.verdict === 'bad').length, nc = WATCH.filter(w => w.sc.verdict === 'ok').length; think(`Scored the ${WATCH.length} coins trending on Jupiter: ${nc} look${nc === 1 ? 's' : ''} clean, ${nb} look${nb === 1 ? 's' : ''} risky.`); }
    } catch (e) { if (!WATCH.length) $('#wrow').innerHTML = '<span class="wc off">Jupiter didn\'t answer. She\'ll look again in a minute.</span>'; $('#wstat').textContent = 'Jupiter · offline'; }
  }
  $('#wrow').addEventListener('click', e => { const c = e.target.closest('.wc[data-mint]'); if (!c) return; $('#check').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); runCheck('coin', c.dataset.mint); });

  // ---------------------------------------------------------------- 05: Q-Day
  const QDAY = Date.UTC(2027, 2, 31);
  const cel = { d: $('#cd'), h: $('#ch'), m: $('#cm'), s: $('#cs') };
  function tick() {
    let d = Math.max(0, QDAY - Date.now()); const v = { d: Math.floor(d / 864e5) }; d -= v.d * 864e5; v.h = Math.floor(d / 36e5); d -= v.h * 36e5; v.m = Math.floor(d / 6e4); v.s = Math.floor((d - v.m * 6e4) / 1000);
    for (const k in v) { const s = k === 'd' ? String(v[k]) : String(v[k]).padStart(2, '0'); if (cel[k].textContent !== s) { cel[k].textContent = s; if (!RM) { cel[k].classList.remove('ticked'); void cel[k].offsetWidth; cel[k].classList.add('ticked'); } } }
  }
  tick(); setInterval(tick, 1000);

  // ---------------------------------------------------------------- her chat
  const log = $('#log');
  const scrollLog = () => { log.scrollTop = log.scrollHeight; };
  function me(text) { const d = document.createElement('div'); d.className = 'msg me'; d.textContent = text; log.append(d); scrollLog(); }
  let speaking = Promise.resolve();
  function say(parts, think) { speaking = speaking.then(() => sayNow(parts, think)); return speaking; }
  async function sayNow(parts, think) {
    window.__vbusy = (window.__vbusy || 0) + 1;
    try { return await sayInner(parts, think); } finally { window.__vbusy--; }
  }
  async function sayInner(parts, think) {
    const el = document.createElement('div'); el.className = 'msg v'; el.innerHTML = '<span class="who">VERA</span><span class="typing"><i></i><i></i><i></i></span>'; log.append(el); scrollLog();
    await sleep(think != null ? think : 380 + Math.random() * 320); el.querySelector('.typing').remove();
    for (let i = 0; i < parts.length; i++) {
      const d = document.createElement('div'); d.className = 'pt'; el.append(d);
      if (i === 0 && !/[<&]/.test(parts[0]) && !RM) { for (let k = 0; k <= parts[0].length; k += 2) { d.textContent = parts[0].slice(0, k); if (k % 8 === 0) scrollLog(); await sleep(11); } d.textContent = parts[0]; }
      else { d.innerHTML = parts[i]; d.classList.add('in'); await sleep(110); }
      scrollLog();
    }
    return el;
  }
  const acts = list => `<div class="acts">${list.map(([t, a, x]) => `<button data-act="${a}"${x ? ` data-x="${esc(x)}"` : ''}>${t}</button>`).join('')}</div>`;
  const flagList = (fl, n = 4) => `<ul>${fl.slice(0, n).map(f => `<li class="${f.lvl === 'ok' ? 'ok' : f.lvl === 'warn' ? 'warn' : 'bad'}">${esc(f.txt)}</li>`).join('')}</ul>`;
  const go = sel => { const el = $(sel); if (el) el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); };
  log.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const a = b.dataset.act, x = b.dataset.x;
    if (a === 'connect') { await pickWallet(); if (WAL.acct) ask('scan my wallet'); }
    else if (a === 'goto') go(x);
    else if (a === 'report') { const [t, q] = x.split('|'); go('#check'); runCheck(t, q); }
    else if (a === 'guard') { go('#guard'); guard(x); }
    else if (a === 'buy') { await setTrade(USDC_MINT, x, 25); go('#trade'); }
    else if (a === 'ask') ask(x);
  });
  document.addEventListener('click', async e => { const b = e.target.closest('#report [data-act="buy"]'); if (!b) return; await setTrade(USDC_MINT, b.dataset.mint, 25); go('#trade'); });
  async function setTrade(from, to, amount) { await loadTokens([from, to]).catch(() => { }); if (!TOK[from] || !TOK[to]) { toast('Jupiter doesn\'t know that token'); return false; } tr.from = from; tr.to = to; tIn.value = String(+(+amount).toFixed(6)); paintTok(); await requote(); return true; }

  async function chatCoin(mint) {
    const r = await checkCoin(mint); if (r.none) return say([r.say]);
    const f = r.facts.reduce((o, [k, v]) => (o[k] = v, o), {});
    return say([`${r.title}: ${r.score}/100, ${VWORD[r.verdict].toLowerCase()}. ${r.say}`, `<span class="kv">Price <b>${f.Price}</b> · Mcap <b>${f['Market cap']}</b> · Liquidity <b>${f.Liquidity}</b> · Holders <b>${f.Holders}</b></span>`, flagList(r.flags), acts([['Full report', 'report', 'coin|' + r.mint], ['Trade it', 'buy', r.mint]])]);
  }
  async function chatAddr(addr) {
    const info = await rpc('getAccountInfo', [addr, { encoding: 'jsonParsed' }]); const v = info && info.value;
    if (!v) return say(['That address is empty: no SOL, no data, nothing on it yet.']);
    const p = v.data && v.data.parsed;
    if ((v.owner === TOKEN || v.owner === TOKEN22) && p && p.type === 'mint') return chatCoin(addr);
    if ((v.owner === TOKEN || v.owner === TOKEN22) && p && p.type === 'account') { const i = p.info; await loadTokens([i.mint]).catch(() => { }); return say([`That's a token account holding ${fmt(+i.tokenAmount.uiAmountString)} ${sym(i.mint)}.`, `It belongs to <b>${short(i.owner)}</b>.`, acts([['Scan the owner', 'guard', i.owner]])]); }
    if (v.executable) return say([`That's a program${PROGS[addr] ? ': ' + PROGS[addr] : ''}. Programs don't hold your coins, they move them.`]);
    if (v.owner === SYS) { const g = await scanWallet(addr); Object.assign(G, g); $('#gq').value = addr; renderGuard(g);
      const bad = g.approvals.length + g.bait.length + g.frozen.length;
      return say([`A wallet with ${fmt(g.sol, 4)} SOL and ${g.count} token account${g.count === 1 ? '' : 's'}. ${bad ? `I found ${bad} thing${bad === 1 ? '' : 's'} you should deal with.` : 'Nothing anyone can drain.'}`, `<span class="kv">Approvals <b>${g.approvals.length}</b> · Bait <b>${g.bait.length}</b> · Freezable <b>${g.freezable.length}</b> · Rent to take back <b>${fmt(g.rent, 4)} SOL</b></span>`, acts([['Open the guard', 'goto', '#guard']])]); }
    return say([`That account belongs to the program ${PROGS[v.owner] || short(v.owner)}.`]);
  }
  async function chatLink(u) {
    const r = checkLink(u); if (r.none) return say([r.say]);
    return say([`${r.title}: ${r.score}/100. ${r.say}`, flagList(r.flags), acts([['Full report', 'report', 'link|' + u]])]);
  }
  async function chatTx(s) {
    const r = await checkTx(s); if (r.none) return say([r.say]);
    const mv = r.sim ? [r.sim.sol != null ? `SOL ${r.sim.sol > 0 ? '+' : ''}${fmt(r.sim.sol, 6)}` : '', ...r.sim.toks.map(t => `${t.delta > 0 ? '+' : '−'}${fmt(Math.abs(t.delta))} ${sym(t.mint)}`)].filter(Boolean).join(' · ') : '';
    return say([`${r.title}. ${r.say}`, mv ? `<span class="kv">If you sign it: <b>${esc(mv)}</b></span>` : '', flagList(r.flags), acts([['Full report', 'report', 'tx|' + s.replace(/\s+/g, '')]])].filter(Boolean));
  }
  const STOP = new Set(['buy', 'sell', 'swap', 'trade', 'convert', 'me', 'some', 'of', 'worth', 'with', 'using', 'for', 'to', 'into', 'and', 'my', 'the', 'a', 'an', 'usd', 'dollars', 'dollar', 'please', 'pls', 'now', 'in', 'get', 'i', 'want', 'can', 'you', 'could']);
  async function chatTrade(q) {
    const w = q.replace(/[,?!]/g, ' ').split(/\s+/).filter(Boolean), lo = w.map(x => x.toLowerCase());
    const side = lo.includes('sell') ? 'sell' : lo.includes('buy') ? 'buy' : 'swap';
    const ni = lo.findIndex(x => /^\$?\d+(\.\d+)?k?$/.test(x)); const n = ni < 0 ? null : parseFloat(lo[ni].replace('$', '')) * (/k$/.test(lo[ni]) ? 1000 : 1);
    const dollar = ni >= 0 && (lo[ni].startsWith('$') || /^(usd|dollars?|bucks)$/.test(lo[ni + 1] || ''));
    const after = (...k) => { const i = lo.findIndex(x => k.includes(x)); return i >= 0 && w[i + 1] && !/^\d/.test(w[i + 1].replace('$', '')) ? w[i + 1].replace(/^\$/, '') : null; };
    const pay = after('with', 'using'), get = after('to', 'for', 'into');
    const syms = w.filter((x, i) => i !== ni && !STOP.has(lo[i]) && /^\$?[a-z0-9]{2,12}$/i.test(x) && !/^\d/.test(x.replace('$', ''))).map(x => x.replace(/^\$/, ''));
    let A, Bs;   // A = what you pay, Bs = what you get
    if (side === 'buy') { Bs = syms.find(s => !pay || s.toLowerCase() !== pay.toLowerCase()); A = pay || (Bs && Bs.toUpperCase() === 'USDC' ? 'SOL' : 'USDC'); }
    else if (side === 'sell') { A = syms[0]; Bs = get || (A && A.toUpperCase() === 'USDC' ? 'SOL' : 'USDC'); }
    else { A = syms[0]; Bs = get || syms[1]; }
    if (!A || !Bs) return say(['Tell me what and with what, like “buy $20 of JUP with USDC” or “swap 1 SOL to BONK”.']);
    const [fa, fb] = await Promise.all([resolveSym(A), resolveSym(Bs)]);
    if (!fa || !fb) return say([`I can't find a verified token called ${(!fa ? A : Bs).toUpperCase()}. Paste its address instead.`]);
    if (fa.mint === fb.mint) return say(['That\'s the same token twice.']);
    let amtIn = n || (side === 'buy' ? 25 : 1);
    if (dollar || (side === 'buy' && n)) {
      const pr = await priceOf([fa.mint, fb.mint]).catch(() => ({})); const pa = pr[fa.mint] && pr[fa.mint].usdPrice, pb = pr[fb.mint] && pr[fb.mint].usdPrice;
      const STABLE = [USDC_MINT, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'];
      if (dollar) { if (STABLE.includes(fa.mint)) amtIn = n; else { if (!pa) return say(['Jupiter has no price for that right now. Try again in a moment.']); amtIn = amtIn / pa; } }
      else if (side === 'buy') { if (!pa || !pb) return say(['Jupiter has no price for that right now. Try again in a moment.']); amtIn = n * pb / pa; }
    }
    const ok = await setTrade(fa.mint, fb.mint, +amtIn.toPrecision(6)); if (!ok) return;
    if (!tr.q) return say([`Jupiter found no route from ${fa.symbol} to ${fb.symbol} right now.`]);
    const out = +tr.q.outAmount / 10 ** fb.decimals;
    const rc = await ruleCheck(fa.mint, fb.mint, amtIn);
    const rl = MY.addr ? (rc.ok ? '<span class="kv">Your rules: <b class="ok">allowed</b></span>' : `<span class="kv">Your rules: <b class="bad">blocked</b> · ${esc(rc.why.join(' · '))}</span>`) : '';
    return say([`Best route right now: you pay ${fmt(amtIn)} ${fa.symbol}, you get about ${fmt(out)} ${fb.symbol}.`, `<span class="kv">Via <b>${esc(routeLabel(tr.q))}</b> · Price impact <b>${(+tr.q.priceImpactPct * 100).toFixed(2)}%</b> · Max slippage <b>${tr.slip / 100}%</b></span>`, ...(rl ? [rl] : []), acts(WAL.acct ? [['Review and sign', 'goto', '#trade']] : [['Connect wallet', 'connect'], ['See the route', 'goto', '#trade']])]);
  }
  async function chatMyWallet() {
    if (!WAL.acct) return say(['Connect your wallet and I\'ll sweep it. Or paste any address and I\'ll scan it read-only.', acts([['Connect wallet', 'connect']])]);
    return chatAddr(WAL.acct.address);
  }
  function chatQuantum() {
    return say(['Every Solana wallet signs with ed25519. A big enough quantum computer can work your private key out from your public address.', 'My vault answers to a different key: <b>SLH-DSA</b>, a signature built only from hashes (NIST FIPS 205). There is no curve for a quantum computer to solve. Solana set <b>March 31, 2027</b> for post-quantum security on mainnet.', acts([['Make a quantum key', 'goto', '#vault'], ['Q-Day clock', 'goto', '#qday']])]);
  }
  async function chatTrending() {
    if (!WATCH.length) await loadWatch();
    if (!WATCH.length) return say(['Jupiter isn\'t answering right now. Ask me again in a minute.']);
    return say(['Trending on Jupiter in the last 5 minutes, scored:', `<ul>${WATCH.slice(0, 5).map(({ t, sc }) => `<li class="${sc.verdict}"><b>${esc(t.symbol)}</b> ${big(t.mcap)} · ${sc.s}/100 ${VWORD[sc.verdict].toLowerCase()}</li>`).join('')}</ul>`, acts(WATCH.slice(0, 3).map(({ t }) => ['Check ' + esc(t.symbol), 'report', 'coin|' + t.id]))]);
  }
  async function chatPrice(q) {
    const s = (q.match(/\$?([a-z0-9]{2,12})\s*(?:price|\?|$)/i) || q.match(/(?:price of|is|of)\s+\$?([a-z0-9]{2,12})/i) || [])[1];
    const t = s && await resolveSym(s); if (!t) return say(['Which token? Say “price of JUP” or paste its address.']);
    const p = await priceOf([t.mint]).catch(() => ({})), x = p[t.mint];
    return say([`${t.symbol} is ${usd(x && x.usdPrice)} right now${x && x.priceChange24h != null ? `, ${pctTxt(x.priceChange24h)} in 24 hours` : ''}.`, acts([['Check it', 'report', 'coin|' + t.mint], ['Trade it', 'buy', t.mint]])]);
  }
  function chatHello() { return say(['I\'m Vera. I check coins, links, wallets and transactions before you sign. I find the best route when you trade. And I keep a key a quantum computer can\'t fake.', acts([['Check a coin', 'ask', 'check JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'], ['What\'s trending?', 'ask', 'what\'s trending?'], ['Watch SOL', 'ask', 'watch SOL, tell me if it moves 3%'], ['Scan my wallet', 'ask', 'scan my wallet']])]); }
  async function handle(q) {
    const lo = q.toLowerCase(), compact = q.replace(/\s+/g, '');
    const url = q.match(/((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s?]*)?(?:\?[^\s]*)?)/i);
    const addr = q.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/);
    if (compact.length > 160 && /^[A-Za-z0-9+/=]+$/.test(compact)) return chatTx(compact);
    if (/\b(buy|sell|swap|convert)\b/.test(lo) || /^trade\s/.test(lo)) return chatTrade(q);
    if (addr) return chatAddr(addr[0]);
    if (url && /[a-z]/i.test(url[1].split('.').pop())) return chatLink(url[1]);
    if (/^(please\s+)?(watch|track|alert me)\b|tell me if/.test(lo)) return chatWatch(q);
    if (/(my wallet|my bag|approvals|drain)/.test(lo)) return chatMyWallet();
    if (/(quantum|q-?day|vault|slh|post-quantum|shor)/.test(lo)) return chatQuantum();
    if (/(trending|what'?s hot|watching|movers)/.test(lo)) return chatTrending();
    if (/\b(price|worth)\b|how much is/.test(lo)) return chatPrice(q);
    if (/^(hi|hey|hello|gm|yo|sup|hej)\b|who are you|what are you|what can you|help/.test(lo)) return chatHello();
    const tk = q.trim().match(/^(?:check|scan|is)?\s*\$?([a-z0-9]{2,10})(?:\s+safe)?\??$/i);
    if (tk) return chatCoin(tk[1]);
    return say(['I didn\'t catch that. Paste a token address, a link, a wallet or a transaction, or say something like “buy $20 of JUP”.']);
  }
  async function ask(q) {
    q = (q || '').trim(); if (!q) return; me(q);
    try { await handle(q); } catch (e) { say([`Something didn't answer (${e.message || 'unknown'}). Try again in a moment.`]); }
  }
  window.__ask = ask;
  $('#askf').addEventListener('submit', e => { e.preventDefault(); const v = $('#ask').value; $('#ask').value = ''; ask(v); });
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (b) ask(b.dataset.q); });

  // ---------------------------------------------------------------- your Vera: connect, and she becomes yours
  const MY = { addr: null, scan: null, rules: null, portrait: null };
  const RDEF = { min: 50, max: 1000, slip: 100, ver: false };
  const rKey = a => 'vera:rules:' + a;
  const loadRules = a => { try { return { ...RDEF, ...JSON.parse(localStorage.getItem(rKey(a)) || '{}') }; } catch (e) { return { ...RDEF }; } };
  function saveRules() { if (!MY.addr) return; try { localStorage.setItem(rKey(MY.addr), JSON.stringify(MY.rules)); } catch (e) { } const sv = $('#rSaved'); sv.textContent = 'Saved. She\'ll hold you to it.'; sv.classList.remove('on'); void sv.offsetWidth; sv.classList.add('on'); }
  const hexOf = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
  const sha = async str => hexOf(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))));
  const ago = t => { const x = Math.max(1, Math.round(Date.now() / 1000 - t)); return x < 60 ? x + 's ago' : x < 3600 ? Math.round(x / 60) + 'm ago' : x < 86400 ? Math.round(x / 3600) + 'h ago' : Math.round(x / 86400) + 'd ago'; };
  const STABLES = [SOL_MINT, USDC_MINT, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'];
  async function ruleCheck(fromMint, toMint, amountIn) {
    if (!MY.addr || !MY.rules) return { ok: true, why: [] };
    const R = MY.rules, why = [];
    await loadTokens([fromMint, toMint]).catch(() => { });
    const to = TOK[toMint], fr = TOK[fromMint], sc = to && to.raw ? scoreToken(to.raw) : null;
    if (sc && sc.s < R.min && !STABLES.includes(toMint)) why.push(`${to.symbol} scores ${sc.s}, your floor is ${R.min}`);
    if (R.ver && to && !to.verified && !STABLES.includes(toMint)) why.push(`${to.symbol || 'it'} isn't verified on Jupiter`);
    const usdIn = fr && fr.usdPrice != null && amountIn > 0 ? amountIn * fr.usdPrice : null;
    if (usdIn != null && usdIn > R.max) why.push(`${usd(usdIn, 0)} is over your ${usd(R.max, 0)} limit`);
    if (tr.slip > R.slip) why.push(`${tr.slip / 100}% slippage is over your ${R.slip / 100}%`);
    return { ok: !why.length, why };
  }
  async function mineOn(addr, jump) {
    if (MY.addr === addr) return; MY.addr = addr; MY.rules = loadRules(addr); MY.scan = null;
    const sec = $('#mine'); sec.hidden = false; sec.classList.remove('live'); void sec.offsetWidth; sec.classList.add('live');
    const h = await sha('vera:' + addr); if (MY.addr !== addr) return;
    $('#myId').textContent = 'VERA-' + h.slice(0, 4).toUpperCase(); if (window.decode) decode($('#myId'), 1000);
    $('#myWho').textContent = `Yours, bound to ${short(addr)}. Her face is drawn from your wallet's own hash, so no one else has this one.`;
    paintRules(); $('#myKeyState').textContent = 'No key yet'; $('#myKeyPub').textContent = '—'; $('#myKeyGo').textContent = 'Derive my quantum key';
    if (jump) setTimeout(() => go('#mine'), 150);
    sweep();
    if (window.VPortrait) { try { const st = await VPortrait.streamFor('vera:' + addr); if (MY.addr !== addr) return; await new Promise(r => requestAnimationFrame(r)); MY.portrait = VPortrait.make($('#myface'), { stream: st, radius: 36, scale: 1.12, dy: .02 }); MY.portrait.build(); RM ? MY.portrait.still() : MY.portrait.boot(); } catch (e) { } }
  }
  function mineOff() { MY.addr = null; MY.scan = null; MY.rules = null; const sec = $('#mine'); sec.classList.remove('live'); sec.hidden = true; }
  async function typeBrief(lines) {
    const el = $('#myBrief'); el.innerHTML = ''; window.__vbusy = (window.__vbusy || 0) + 1;
    try { for (const l of lines) { const p = document.createElement('p'); el.append(p); if (RM) { p.textContent = l; continue; } for (let i = 0; i <= l.length; i += 2) { p.textContent = l.slice(0, i); await sleep(8); } p.textContent = l; await sleep(70); } }
    finally { window.__vbusy--; }
  }
  const row = (icon_, t, d, tagCls, tag, i) => `<div class="gi" style="animation-delay:${Math.min(i, 14) * 45}ms">${icon_ ? img(icon_) : '<span class="ph"></span>'}<div><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div><span class="tag ${tagCls}">${tag}</span></div>`;
  async function sweep() {
    const addr = MY.addr; if (!addr) return;
    $('#myBrief').innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    $('#myBag').innerHTML = '<div class="empty scanning"><span class="sweep"></span>Reading your bag…</div>'; $('#myBar').classList.remove('on');
    try {
      const g = await scanWallet(addr); if (MY.addr !== addr) return; MY.scan = g; Object.assign(G, g); $('#gq').value = addr; renderGuard(g);
      const solT = TOK[SOL_MINT] || {}, solP = solT.usdPrice, solv = solP != null ? g.sol * solP : null;
      const rows = g.acc.filter(a => a.raw !== '0').map(a => { const t = TOK[a.mint] || {}; return { a, t, usdv: t.usdPrice != null ? a.ui * t.usdPrice : null, sc: t.raw ? scoreToken(t.raw) : null }; }).sort((x, y) => (y.usdv || 0) - (x.usdv || 0));
      const total = [solv, ...rows.map(r => r.usdv)].filter(v => v != null).reduce((a, v) => a + v, 0), n = rows.length + (g.sol > 0 ? 1 : 0);
      countTo($('#myTotal'), total, v => usd(v, 2), 1300);
      $('#mySol').textContent = `${fmt(g.sol, 4)} SOL · ${rows.length} token${rows.length === 1 ? '' : 's'} · prices from Jupiter`;
      const parts = [solv ? { k: 'SOL', v: solv } : null, ...rows.slice(0, 7).map(r => ({ k: r.t.symbol || short(r.a.mint), v: r.usdv || 0, bad: r.sc && r.sc.verdict === 'bad' }))].filter(p => p && p.v > 0);
      $('#myBar').innerHTML = total > 0 ? parts.map((p, i) => `<i class="${p.bad ? 'bad' : ''}" style="--w:${(p.v / total * 100).toFixed(2)}%;transition-delay:${i * 90}ms" title="${esc(p.k)} ${(p.v / total * 100).toFixed(1)}%"></i>`).join('') : '';
      requestAnimationFrame(() => requestAnimationFrame(() => $('#myBar').classList.add('on')));
      $('#myBag').innerHTML = [g.sol > 0 ? row(solT.icon, 'SOL', `${fmt(g.sol, 4)} · ${usd(solv)}`, 'ok', 'NATIVE', 0) : '',
        ...rows.slice(0, 14).map((r, i) => { const bait = g.bait.includes(r.a); return row(r.t.icon, r.t.symbol || short(r.a.mint), `${fmt(r.a.ui)} · ${r.usdv != null ? usd(r.usdv) : 'no price'}`, bait ? 'bad' : r.sc ? r.sc.verdict : 'warn', bait ? 'BAIT' : r.sc ? r.sc.s + '/100' : 'UNKNOWN', i + 1); })].join('') || '<div class="empty">Nothing here yet. A clean slate.</div>';
      countTo($('#myA'), g.approvals.length, v => Math.round(v)); countTo($('#myF'), g.freezable.length + g.frozen.length, v => Math.round(v)); countTo($('#myB'), g.bait.length, v => Math.round(v)); countTo($('#myR'), g.rent, v => v.toFixed(4));
      $('#myGuard').innerHTML = g.rows.filter(x => x.lvl !== 'ok').map((x, i) => { const t = TOK[x.a.mint]; return row(t && t.icon, t ? t.symbol || short(x.a.mint) : short(x.a.mint), x.d, x.lvl, x.tag, i); }).join('') || '<div class="empty">Nothing to worry about. No approvals, no bait, no empty accounts.</div>';
      const fixable = g.approvals.length + g.empties.length, mf = $('#myFix'); mf.disabled = !fixable; mf.textContent = fixable ? `Fix it: revoke ${g.approvals.length}, close ${g.empties.length}${g.rent ? ` (+${fmt(g.rent, 4)} SOL)` : ''}` : 'Nothing to fix';
      const risky = rows.filter(r => r.sc && r.sc.verdict === 'bad'), R = MY.rules;
      typeBrief([
        total > 0 ? `Your bag is worth ${usd(total, 2)} across ${n} asset${n === 1 ? '' : 's'}, at prices from right now.` : 'Your bag is empty. Nothing for anyone to take.',
        risky.length ? `${risky.length} of them look${risky.length === 1 ? 's' : ''} risky to me: ${risky.slice(0, 3).map(r => r.t.symbol).join(', ')}.` : rows.length ? 'Nothing you hold scares me.' : '',
        g.approvals.length ? `${g.approvals.length} old approval${g.approvals.length === 1 ? ' is' : 's are'} still open. I can revoke ${g.approvals.length === 1 ? 'it' : 'them'} in one transaction.` : 'No open approvals.',
        g.bait.length ? `${g.bait.length} airdrop${g.bait.length === 1 ? ' is' : 's are'} bait. Never open ${g.bait.length === 1 ? 'its' : 'their'} link.` : '',
        g.rent ? `${fmt(g.rent, 4)} SOL of rent is sitting in empty accounts. It's yours.` : '',
        `Your rules: nothing under ${R.min}/100, ${usd(R.max, 0)} a trade, ${R.slip / 100}% slippage${R.ver ? ', verified tokens only' : ''}.`].filter(Boolean));
    } catch (e) { $('#myBrief').textContent = `The Solana node didn't answer (${e.message}). Sweep again in a moment.`; $('#myBag').innerHTML = ''; }
    loadActivity(addr);
  }
  async function loadActivity(addr) {
    const el = $('#myAct'); el.innerHTML = '<div class="empty scanning"><span class="sweep"></span>Reading your last transactions…</div>';
    try {
      const sigs = await rpc('getSignaturesForAddress', [addr, { limit: 12 }]); if (MY.addr !== addr) return;
      el.innerHTML = (sigs || []).map((x, i) => `<a class="gi act" style="animation-delay:${i * 40}ms" href="${solscan(x.signature)}" target="_blank" rel="noopener"><span class="ph ${x.err ? 'bad' : 'ok'}">${x.err ? '✕' : '✓'}</span><div><div class="t">${short(x.signature)}</div><div class="d">${x.blockTime ? ago(x.blockTime) : 'pending'} · slot ${num(x.slot)}${x.memo ? ' · has a memo' : ''}</div></div><span class="tag ${x.err ? 'bad' : 'ok'}">${x.err ? 'FAILED' : esc((x.confirmationStatus || 'ok').toUpperCase())}</span></a>`).join('') || '<div class="empty">No transactions yet. A brand-new wallet.</div>';
    } catch (e) { el.innerHTML = `<div class="empty">The Solana node didn't answer (${esc(e.message)}).</div>`; }
  }
  function paintRules() {
    const R = MY.rules; if (!R) return;
    $('#rMin').value = R.min; $('#rMinV').textContent = R.min; $('#rMax').value = R.max; $('#rVer').checked = !!R.ver;
    $$('#rSlip button').forEach(b => b.classList.toggle('on', +b.dataset.b === R.slip));
    if (tr.slip > R.slip) { tr.slip = R.slip; $('#tSlip').textContent = (tr.slip / 100) + '%'; requote(); }
  }
  $('#rMin').addEventListener('input', e => { if (!MY.rules) return; MY.rules.min = +e.target.value; $('#rMinV').textContent = MY.rules.min; });
  $('#rMin').addEventListener('change', saveRules);
  $('#rMax').addEventListener('change', e => { if (!MY.rules) return; const v = parseFloat(e.target.value.replace(/[^0-9.]/g, '')); MY.rules.max = v > 0 ? v : RDEF.max; e.target.value = MY.rules.max; saveRules(); });
  $('#rSlip').addEventListener('click', e => { const b = e.target.closest('button[data-b]'); if (!b || !MY.rules) return; MY.rules.slip = +b.dataset.b; paintRules(); saveRules(); });
  $('#rVer').addEventListener('change', e => { if (!MY.rules) return; MY.rules.ver = e.target.checked; saveRules(); });
  $('#myTabs').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; $$('#myTabs button').forEach(x => x.classList.toggle('on', x === b)); $$('#mine .mpane').forEach(p => p.classList.toggle('on', p.dataset.m === b.dataset.m)); });
  $('#myScan').addEventListener('click', () => sweep());
  $('#myOut').addEventListener('click', () => disconnect());
  $('#myFix').addEventListener('click', e => { if (MY.scan) Object.assign(G, MY.scan); fixFlow(e.currentTarget); });
  // her quantum key, derived from one message your wallet signs: same wallet, same key, nothing stored
  $('#myKeyGo').addEventListener('click', async () => {
    const b = $('#myKeyGo'), st = $('#myKeyState'); if (!WAL.acct) { pickWallet(); return; }
    const f = WAL.cur && WAL.cur.features['solana:signMessage'];
    if (!f) { st.textContent = 'This wallet can\'t sign messages. Try Phantom, Solflare or Backpack'; return; }
    b.disabled = true; st.textContent = 'Sign the message in your wallet…';
    try {
      const msg = new TextEncoder().encode(`VERA quantum key v1\nwallet: ${WAL.acct.address}\nSigning this derives your own SLH-DSA key. It is free and moves nothing.`);
      const [r] = await f.signMessage({ account: WAL.acct, message: msg });
      const sg = r.signature, a = new Uint8Array(await crypto.subtle.digest('SHA-256', sg)), c = new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from([...sg, 1])));
      const seed = new Uint8Array(48); seed.set(a, 0); seed.set(c.slice(0, 16), 32);
      st.textContent = 'Deriving it with hashes only…';
      dispatchEvent(new CustomEvent('vera:pqseed', { detail: { seed } }));
    } catch (e) { st.textContent = 'Cancelled in the wallet'; b.disabled = false; }
  });
  addEventListener('vera:pqkey', e => {
    const d = e.detail || {}, b = $('#myKeyGo'); b.disabled = false;
    if (d.error) { $('#myKeyState').textContent = 'Couldn\'t derive it: ' + d.error; return; }
    $('#myKeyState').textContent = `Ready. Same wallet, same key. Made in ${Math.round(d.ms)} ms`; $('#myKeyPub').textContent = d.pub; if (window.decode) decode($('#myKeyPub'), 700); b.textContent = 'Derive it again';
  });

  // ---------------------------------------------------------------- wallet changes ripple through
  let navConnect = false;
  $$('nav [data-connect]').forEach(b => b.addEventListener('click', () => { if (!WAL.acct) { navConnect = true; setTimeout(() => { navConnect = false; }, 60000); } }, true));
  addEventListener('vera:wallet', e => {
    goBtn(); const a = e.detail && e.detail.address;
    if (a && !$('#gq').value) $('#gq').value = a;
    if (G.addr) renderGuard(G);
    if (a) mineOn(a, navConnect); else mineOff();
    navConnect = false;
  });

  // ---------------------------------------------------------------- the chain she reads, right now
  const pulse = $('#pulse');
  async function readPulse() {
    if (!pulse) return;
    try {
      const [slot, perf, ep] = await Promise.all([rpc('getSlot'), rpc('getRecentPerformanceSamples', [4]), rpc('getEpochInfo')]);
      const tps = perf && perf.length ? perf.reduce((s, p) => s + p.numTransactions / p.samplePeriodSecs, 0) / perf.length : null;
      pulse.innerHTML = `<span><i class="dot"></i>SOLANA RIGHT NOW</span><span>SLOT <b>${slot.toLocaleString('en-US')}</b></span><span>TX/S <b>${tps ? Math.round(tps).toLocaleString('en-US') : '—'}</b></span><span>EPOCH <b>${ep.epoch}</b> <b>${(ep.slotIndex / ep.slotsInEpoch * 100).toFixed(1)}%</b></span>`;
    } catch (e) { pulse.innerHTML = '<span>SOLANA · the node didn\'t answer, she\'ll ask again</span>'; }
  }
  let pvis = false; if (pulse && 'IntersectionObserver' in window) new IntersectionObserver(es => { pvis = es[0].isIntersecting; if (pvis) readPulse(); }).observe(pulse);
  setInterval(() => { if (pvis && !document.hidden) readPulse(); }, 8000);

  // ---------------------------------------------------------------- just born: the newest tokens on Solana, checked the moment they show up
  const BORN = new Set(); let bornFirst = true;
  async function loadBorn() {
    const el = $('#born'); if (!el) return;
    try {
      const arr = await jget('/tokens/v2/recent'); if (!Array.isArray(arr) || !arr.length) throw new Error('empty');
      const list = arr.slice(0, 10);
      list.forEach(t => { if (!(TOK[t.id] && TOK[t.id].raw)) TOK[t.id] = fromJ(t); });
      el.innerHTML = list.map((t, i) => {
        const sc = scoreToken(t), age = t.firstPool && t.firstPool.createdAt ? (Date.now() - Date.parse(t.firstPool.createdAt)) / 1000 : null, fresh = bornFirst || !BORN.has(t.id);
        return `<div class="br${fresh ? ' new' : ''}" style="animation-delay:${bornFirst ? i * 60 : 0}ms" data-mint="${esc(t.id)}">${t.icon ? img(t.icon) : '<span class="ph"></span>'}<div class="nm"><b>${esc(t.symbol || short(t.id))}</b><small>${esc((t.name || '').slice(0, 30))}</small></div><div class="c"><small>Age</small>${age == null ? '—' : age < 3600 ? Math.max(1, Math.round(age / 60)) + ' min' : ageTxt(age / 86400)}</div><div class="c"><small>Mcap</small>${big(t.mcap)}</div><div class="c"><small>Holders</small>${num(t.holderCount)}</div><span class="vd ${sc.verdict}">${sc.s} · ${VWORD[sc.verdict]}</span></div>`;
      }).join('');
      const fresh = list.filter(t => !BORN.has(t.id)).length;
      if (fresh) think(`${fresh} new coin${fresh === 1 ? '' : 's'} born on Solana. Newest: ${list[0].symbol}, scored ${scoreToken(list[0]).s}/100.`);
      list.forEach(t => BORN.add(t.id)); bornFirst = false;
      $('#bornStat').textContent = `Jupiter · newest tokens · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    } catch (e) { if (bornFirst) el.innerHTML = '<div class="empty">Jupiter didn\'t answer. She\'ll look again in 20 seconds.</div>'; $('#bornStat').textContent = 'Jupiter · offline'; }
  }
  $('#born').addEventListener('click', e => { const r = e.target.closest('.br[data-mint]'); if (!r) return; $('#check').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); runCheck('coin', r.dataset.mint); });
  let bornVis = false; if ('IntersectionObserver' in window) new IntersectionObserver(es => { bornVis = es[0].isIntersecting; if (bornVis) loadBorn(); }).observe($('#born')); else loadBorn();
  setInterval(() => { if (bornVis && !document.hidden) loadBorn(); }, 20000);

  // ---------------------------------------------------------------- network fees right now, from the last 150 slots
  async function feeWeather() {
    // what transactions touching the busiest pool (Raydium SOL-USDC) paid to land, over the last 150 slots
    try {
      const r = await rpc('getRecentPrioritizationFees', [['58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2']]);
      const f = (r || []).map(x => x.prioritizationFee).filter(x => x > 0).sort((a, b) => a - b); if (!f.length) throw new Error('no fees');
      const p75 = f[Math.floor(f.length * .75)], lab = p75 < 20000 ? 'calm' : p75 < 200000 ? 'busy' : 'heavy', sol = p75 * 200000 / 1e6 / 1e9;
      $('#tFee').innerHTML = `<i class="fw ${lab}"></i>${lab} · ~${sol < .000001 ? '<0.000001' : fmt(sol, 6)} SOL`;
      return { lab, p75 };
    } catch (e) { $('#tFee').textContent = '—'; return null; }
  }
  // ---------------------------------------------------------------- coins she watches for you, while this tab is open
  const WK2 = 'vera:watches'; let WAT = []; try { WAT = JSON.parse(localStorage.getItem(WK2) || '[]'); } catch (e) { }
  function paintW() { const el = $('#watching'); el.hidden = !WAT.length; el.innerHTML = WAT.map((w, i) => `<span class="wt${w.fired ? ' hit' : ''}"><i class="dot"></i><b>${esc(w.sym)}</b> ±${w.pct}% <small>from ${usd(w.base)}${w.last ? ` · now ${usd(w.last)}` : ''}</small><button data-i="${i}" type="button" aria-label="Stop watching ${esc(w.sym)}">×</button></span>`).join(''); }
  const saveW = () => { try { localStorage.setItem(WK2, JSON.stringify(WAT)); } catch (e) { } paintW(); };
  $('#watching').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const w = WAT.splice(+b.dataset.i, 1)[0]; saveW(); if (w) think(`Stopped watching ${w.sym}.`); });
  async function tickWatches() {
    if (!WAT.length) return;
    try {
      const pr = await priceOf(WAT.map(w => w.mint));
      for (const w of WAT) { const p = pr[w.mint] && pr[w.mint].usdPrice; if (p == null) continue; w.last = p; const ch = (p - w.base) / w.base * 100;
        if (Math.abs(ch) >= w.pct && !w.fired) { w.fired = true; const msg = `${w.sym} moved ${pctTxt(ch)} since you asked me to watch it. It's ${usd(p)} now.`;
          say([msg, acts([['Check it', 'report', 'coin|' + w.mint], ['Trade it', 'buy', w.mint]])]); toast(msg); think(msg);
          try { if ('Notification' in window && Notification.permission === 'granted') new Notification('VERA', { body: msg, icon: '/favicon-192.png' }); } catch (e) { } } }
      saveW();
    } catch (e) { }
  }
  async function chatWatch(q) {
    const m = q.match(/(?:watch|track|alert me (?:on|about)?)\s+\$?([1-9A-HJ-NP-Za-km-z]{32,44}|[a-z0-9]{2,12})/i), pm = q.match(/(\d+(?:\.\d+)?)\s*%/);
    if (!m) return say(['Which coin? Say “watch JUP, tell me if it moves 5%”.']);
    const t = await resolveSym(m[1]); if (!t) return say([`I can't find a verified token called ${m[1].toUpperCase()}. Paste its address.`]);
    const pr = await priceOf([t.mint]).catch(() => ({})), base = pr[t.mint] && pr[t.mint].usdPrice; if (base == null) return say(['Jupiter has no price for it right now.']);
    const pct = pm ? Math.max(.5, Math.min(90, +pm[1])) : 5;
    WAT = WAT.filter(w => w.mint !== t.mint).concat([{ mint: t.mint, sym: t.symbol, base, pct, at: Date.now() }]).slice(-6); saveW();
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { }
    think(`Watching ${t.symbol} from ${usd(base)}, ±${pct}%.`);
    return say([`Watching ${t.symbol} from ${usd(base)}. If it moves ${pct}% either way while this tab is open, I'll tell you here${'Notification' in window ? ', and with a notification if you allow it' : ''}.`]);
  }
  setInterval(() => { if (!document.hidden || WAT.length) tickWatches(); }, 30000);

  // ---------------------------------------------------------------- start
  paintTok(); goBtn();
  loadTokens(POP).then(() => { paintTok(); requote(); }).catch(() => { requote(); });
  loadWatch(); setInterval(() => { if (!document.hidden) loadWatch(); }, 60000);
  paintW(); tickWatches();
  feeWeather().then(fw => { if (fw) think(`Read 150 slots on Solana's busiest pool: fees to land a swap are ${fw.lab}.`); }); setInterval(() => { if (!document.hidden) feeWeather(); }, 45000);
  rpc('getSlot').then(sl => think(`Connected to Solana at slot ${Number(sl).toLocaleString('en-US')}.`)).catch(() => think('The Solana node didn\'t answer. I\'ll keep trying.'));
  const hello = () => say(['I\'m Vera. Paste a coin, a link, a wallet or a transaction and I\'ll check it before you sign. Or tell me what to buy.'], 700);
  if (window.__entered) hello(); else addEventListener('vera:in', hello, { once: true });
})();
