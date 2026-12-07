// The vault key lives here. SLH-DSA-SHA2-128s (NIST FIPS 205): keygen, sign and verify off the main thread.
// The secret key is created in this worker and never posted out of it.
import { slh_dsa_sha2_128s as S } from './pq.js';
let keys = null;
onmessage = e => {
  const { id, op, msg, sig, seed } = e.data;
  try {
    const t0 = performance.now(); let out = {};
    if (op === 'keygen') { keys = seed ? S.keygen(seed) : S.keygen(); out = { publicKey: keys.publicKey }; }
    else if (op === 'sign') { if (!keys) throw new Error('no key yet'); out = { sig: S.sign(msg, keys.secretKey) }; }
    else if (op === 'verify') { if (!keys) throw new Error('no key yet'); out = { valid: S.verify(sig, msg, keys.publicKey) }; }
    postMessage({ id, ok: true, ms: performance.now() - t0, ...out });
  } catch (err) { postMessage({ id, ok: false, error: String((err && err.message) || err) }); }
};
