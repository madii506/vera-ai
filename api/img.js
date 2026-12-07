// Token icons, fetched server-side so the page itself only ever talks to Jupiter and this site.
// https only, public hosts only, images only, 2 MB cap, cached for a day.
const PRIVATE = /^(localhost|0\.|10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|\[?::1|\[?f[cd]|metadata)/i;
module.exports = async (req, res) => {
  let u;
  try { u = new URL(String(req.query.u || '')); } catch (e) { return res.status(400).end('bad url'); }
  if (u.protocol !== 'https:' || PRIVATE.test(u.hostname)) return res.status(400).end('not allowed');
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(u, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'vera-img/1' } });
    clearTimeout(t);
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !/^image\/(png|jpe?g|gif|webp|svg\+xml|avif)/i.test(type)) return res.status(404).end('no image');
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 2e6) return res.status(413).end('too large');
    res.setHeader('content-type', type);
    res.setHeader('cache-control', 'public, max-age=86400, s-maxage=86400');
    if (/svg/i.test(type)) res.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'");
    return res.status(200).send(buf);
  } catch (e) { return res.status(502).end('upstream'); }
};
