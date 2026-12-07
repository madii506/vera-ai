// VERA intro, first person: she walks a dark hall of laptops that wake as she passes, sits at her own PC at the far end and dives into its screen.
import { makeScore } from './score.js?v=3';
let T;   // three.js loads only when the intro actually plays
let score = null, ended = false;

const host = document.getElementById('intro');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const force = /[?&]intro\b/.test(location.search);
let seen = false; try { seen = sessionStorage.getItem('vera:intro') === '1'; } catch (e) { }
let finished = false;
function done() {
  if (finished) return; finished = true;
  if (score && !ended) score.stop();
  try { sessionStorage.setItem('vera:intro', '1'); } catch (e) { }
  document.documentElement.classList.remove('intro-on');
  if (host) { host.classList.add('gone'); setTimeout(() => host.remove(), 1100); }
  dispatchEvent(new Event('vera:enter'));
}
window.__introDone = done;
if (!host) dispatchEvent(new Event('vera:enter'));
else if ((seen && !force) || RM) { host.remove(); document.documentElement.classList.remove('intro-on'); dispatchEvent(new Event('vera:enter')); }
else start().catch(() => done());

const lerp = (a, b, t) => a + (b - a) * t, C = t => t < 0 ? 0 : t > 1 ? 1 : t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const HEX = '0123456789abcdef';

function screenCanvas(kind, face) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const lines = Array.from({ length: 14 }, () => Array.from({ length: 30 }, () => HEX[(Math.random() * 16) | 0]).join(''));
  let blink = 0; const seed = Math.random() * 6;
  const draw = () => {
    if (kind === 'face' && face) {
      x.fillStyle = '#0b1513'; x.fillRect(0, 0, 256, 160); x.drawImage(face, 48, 0, 160, 160);
      x.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < 160; y += 3) x.fillRect(0, y, 256, 1);
    } else if (kind === 'ask') {
      x.fillStyle = '#0a100f'; x.fillRect(0, 0, 256, 160);
      const tt = performance.now() / 1000, lx = Math.sin(tt * .8 + seed) * 11, ly = Math.cos(tt * .6 + seed) * 4, shut = (blink++ + (seed * 10 | 0)) % 19 === 0;
      x.strokeStyle = '#7df9c3'; x.lineWidth = 3; x.beginPath(); x.ellipse(128, 80, 38, shut ? 2 : 30, 0, 0, 7); x.stroke();
      if (!shut) { x.fillStyle = '#7df9c3'; x.beginPath(); x.arc(128 + lx, 80 + ly, 10, 0, 7); x.fill(); x.fillStyle = '#0a100f'; x.beginPath(); x.arc(128 + lx, 80 + ly, 3.5, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(0,0,0,.32)'; for (let y = 0; y < 160; y += 3) x.fillRect(0, y, 256, 1);
    } else {
      x.fillStyle = '#081512'; x.fillRect(0, 0, 256, 160);
      lines.shift(); lines.push(Array.from({ length: 30 }, () => HEX[(Math.random() * 16) | 0]).join(''));
      x.font = '11px monospace';
      lines.forEach((l, i) => { x.fillStyle = i === 13 ? '#7df9c3' : `rgba(215,228,222,${0.25 + i / 18})`; x.fillText(l, 10, 14 + i * 10.6); });
    }
    tex.needsUpdate = true;
  };
  draw(); return { tex, draw };
}

async function start() {
  T = await import('./three.module.min.js');
  host.classList.add('hold');   // the script is alive: it ends the intro itself, so the CSS backstop stands down
  const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  if (!R.getContext()) throw new Error('no gl');
  R.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.25 : 1.5)); R.setSize(innerWidth, innerHeight);
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  host.prepend(R.domElement);
  const face = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '/assets/face.png'; });

  const S = new T.Scene(); S.background = new T.Color(0x020304); S.fog = new T.FogExp2(0x020304, 0.052);
  const cam = new T.PerspectiveCamera(64, innerWidth / innerHeight, 0.03, 140);
  addEventListener('resize', () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
  S.add(new T.AmbientLight(0x2a3742, 0.9));

  // the hall
  const LEN = 70, WID = 20, HT = 4.4, Z0 = 24;
  const floor = new T.Mesh(new T.PlaneGeometry(WID, LEN), new T.MeshStandardMaterial({ color: 0x101114, roughness: 0.5, metalness: 0.25 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = Z0 - LEN / 2; S.add(floor);
  const ceil = new T.Mesh(new T.PlaneGeometry(WID, LEN), new T.MeshStandardMaterial({ color: 0x08090a, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HT, Z0 - LEN / 2); S.add(ceil);
  for (const sx of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(LEN, HT), new T.MeshStandardMaterial({ color: 0x0c0d0f, roughness: .9 })); w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * WID / 2, HT / 2, Z0 - LEN / 2); S.add(w); }
  { const w = new T.Mesh(new T.PlaneGeometry(WID, HT), new T.MeshStandardMaterial({ color: 0x0c0d0f, roughness: .9 })); w.position.set(0, HT / 2, Z0 - LEN); S.add(w); }   // the far wall closes the hall
  // ceiling strips over the aisle and both banks of desks; every other bay carries a light that buzzes
  const lamps = [];
  const stripMat = new T.MeshBasicMaterial({ color: 0xc8dde8 });
  for (let z = Z0 - 4; z > Z0 - LEN + 6; z -= 5) {
    for (const sx of [-6, 0, 6]) { const m = new T.Mesh(new T.BoxGeometry(0.1, 0.03, 2.8), stripMat); m.position.set(sx, HT - 0.02, z); S.add(m); }
    if (((Z0 - z) / 5 | 0) % 2 === 0) { const l = new T.PointLight(0xcfe6f2, 12, 15, 1.4); l.position.set(0, HT - 0.4, z); S.add(l); lamps.push({ l, base: 12, z }); }
  }

  // desks and laptops, instanced
  const tables = [-1.7, -4.6, -7.5, 1.7, 4.6, 7.5];
  const SP = 0.78, ZA = Z0 - 2, ZB = -28;
  const per = Math.floor((ZA - ZB) / SP);
  const n = tables.length * per;
  const deskG = new T.BoxGeometry(0.85, 0.05, SP), deskM = new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55, metalness: 0.2 });
  const baseG = new T.BoxGeometry(0.3, 0.016, 0.22), baseM = new T.MeshStandardMaterial({ color: 0x23252a, roughness: 0.4, metalness: 0.5 });
  const lidG = new T.BoxGeometry(0.3, 0.205, 0.008), lidM = baseM;
  const scrG = new T.PlaneGeometry(0.28, 0.18);
  const kinds = ['hex', 'face', 'ask'], scr = {};
  for (const k of kinds) { const sc = screenCanvas(k, face); scr[k] = { ...sc, mat: new T.MeshBasicMaterial({ map: sc.tex, toneMapped: false }) }; }
  const desks = new T.InstancedMesh(deskG, deskM, n), bases = new T.InstancedMesh(baseG, baseM, n), lids = new T.InstancedMesh(lidG, lidM, n);
  // the light each screen throws on its desk
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d');
  const gr = px.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = gr; px.fillRect(0, 0, 64, 64);
  const pools = new T.InstancedMesh(new T.PlaneGeometry(0.7, 0.55), new T.MeshBasicMaterial({ map: new T.CanvasTexture(pc), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), n);
  const pick = () => { const r = Math.random(); return r < 0.62 ? 'hex' : r < 0.86 ? 'face' : 'ask'; };
  const slots = []; for (let i = 0; i < n; i++) slots.push(pick());
  const counts = { hex: 0, face: 0, ask: 0 }; slots.forEach(k => counts[k]++);
  const screens = {}; for (const k of kinds) { screens[k] = new T.InstancedMesh(scrG, scr[k].mat, counts[k]); S.add(screens[k]); }
  const items = []; const o = new T.Object3D(); const idx = { hex: 0, face: 0, ask: 0 };
  const tint = { hex: [0.32, 0.62, 0.52], face: [0.5, 0.55, 0.55], ask: [0.45, 0.5, 0.48] };
  let i = 0;
  for (const tx of tables) for (let k = 0; k < per; k++, i++) {
    const z = ZA - k * SP - (Math.abs(tx) > 3 ? SP / 2 : 0), face_ = tx < 0 ? 1 : -1;   // screens face the aisle
    o.position.set(tx, 0.74, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); desks.setMatrixAt(i, o.matrix);
    const yaw = face_ * Math.PI / 2 + (Math.random() - .5) * 0.12, lx = tx + face_ * 0.05;
    const L = new T.Matrix4().compose(new T.Vector3(lx, 0.775, z), new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0)), new T.Vector3(1, 1, 1));
    bases.setMatrixAt(i, L);
    const tilt = -0.32 + (Math.random() - .5) * 0.1;
    const lidM = new T.Matrix4().compose(new T.Vector3(0, 0.1, -0.115), new T.Quaternion().setFromEuler(new T.Euler(tilt, 0, 0)), new T.Vector3(1, 1, 1));
    const scrM = new T.Matrix4().compose(new T.Vector3(0, 0.1, -0.109), new T.Quaternion().setFromEuler(new T.Euler(tilt, 0, 0)), new T.Vector3(1, 1, 1));
    lids.setMatrixAt(i, L.clone().multiply(lidM));
    const kind = slots[i], j = idx[kind]++;
    screens[kind].setMatrixAt(j, L.clone().multiply(scrM));
    screens[kind].setColorAt(j, new T.Color(0.03, 0.03, 0.03));
    o.position.set(lx + face_ * 0.2, 0.7665, z); o.rotation.set(-Math.PI / 2, 0, 0); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); pools.setColorAt(i, new T.Color(0, 0, 0));
    items.push({ kind, j, i, z, lx, yaw, lidM, scrM, turns: Math.random() < .78, rate: .025 + Math.random() * .05, wake: 0, jitter: Math.random() });
  }
  [desks, bases, lids, pools].forEach(m => { m.instanceMatrix.needsUpdate = true; S.add(m); });
  const PM = new T.Matrix4(), PM2 = new T.Matrix4(), PQ = new T.Quaternion(), PE = new T.Euler(), PV = new T.Vector3(), P1 = new T.Vector3(1, 1, 1), POOLQ = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
  function place(it) {
    PQ.setFromEuler(PE.set(0, it.yaw, 0)); PM.compose(PV.set(it.lx, .775, it.z), PQ, P1);
    bases.setMatrixAt(it.i, PM); lids.setMatrixAt(it.i, PM2.multiplyMatrices(PM, it.lidM)); screens[it.kind].setMatrixAt(it.j, PM2.multiplyMatrices(PM, it.scrM));
    PM2.compose(PV.set(it.lx + Math.sin(it.yaw) * .2, .7665, it.z + Math.cos(it.yaw) * .2), POOLQ, P1); pools.setMatrixAt(it.i, PM2);
  }
  for (const k of kinds) screens[k].instanceColor.needsUpdate = true;

  // her desk at the end of the hall
  const ZV = -33.2;
  const vdesk = new T.Mesh(new T.BoxGeometry(1.9, 0.06, 0.9), deskM); vdesk.position.set(0, 0.74, ZV + 0.2); S.add(vdesk);
  const mon = new T.Mesh(new T.BoxGeometry(1.28, 0.76, 0.05), baseM); mon.position.set(0, 1.2, ZV); S.add(mon);
  const stand = new T.Mesh(new T.BoxGeometry(0.08, 0.36, 0.08), baseM); stand.position.set(0, 0.92, ZV - 0.02); S.add(stand);
  const vc = document.createElement('canvas'); vc.width = 1024; vc.height = 600; const vx = vc.getContext('2d'); const vtex = new T.CanvasTexture(vc); vtex.colorSpace = T.SRGBColorSpace;
  const drawV = (on, t) => {
    vx.fillStyle = '#030505'; vx.fillRect(0, 0, 1024, 600);
    if (on > 0) {
      vx.globalAlpha = on; if (face) vx.drawImage(face, 262, 0, 500, 500);
      vx.fillStyle = '#7df9c3'; vx.beginPath(); vx.arc(512, 548, 9, 0, 7); vx.fill();
      vx.globalAlpha = 1;
      vx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = (t * 40) % 4; y < 600; y += 4) vx.fillRect(0, y, 1024, 2);
    }
    else { vx.fillStyle = `rgba(125,249,195,${(0.35 + 0.3 * Math.sin(t * 3.2)).toFixed(3)})`; vx.beginPath(); vx.arc(512, 300, 9, 0, 7); vx.fill(); }
    vtex.needsUpdate = true;
  };
  drawV(0, 0);
  const vscr = new T.Mesh(new T.PlaneGeometry(1.2, 0.69), new T.MeshBasicMaterial({ map: vtex, toneMapped: false })); vscr.position.set(0, 1.2, ZV + 0.027); S.add(vscr);
  const vglow = new T.PointLight(0x7df9c3, 0, 7, 1.4); vglow.position.set(0, 1.2, ZV + 0.8); S.add(vglow);
  { const m = new T.Mesh(new T.BoxGeometry(0.1, 0.03, 2.4), stripMat); m.position.set(0, HT - .02, ZV + 1.4); S.add(m); const l = new T.PointLight(0xcfe6f2, 8, 8, 1.5); l.position.set(0, HT - .4, ZV + 1.4); S.add(l); lamps.push({ l, base: 8, z: ZV + 1.4 }); }
  const chair = new T.Mesh(new T.BoxGeometry(0.55, 0.08, 0.55), deskM); chair.position.set(0, 0.5, ZV + 1.05); S.add(chair);
  const back = new T.Mesh(new T.BoxGeometry(0.55, 0.62, 0.06), deskM); back.position.set(0, 0.85, ZV + 1.34); S.add(back);

  // timeline
  const WALK = 8.4, SIT = 1.5, DIVE = 1.3, END = WALK + SIT + DIVE;
  const zStart = Z0 - 1, zEnd = ZV + 2.2, sitPos = new T.Vector3(0, 1.2, ZV + 1.05);
  const flash = host.querySelector('.flash');
  let t0 = performance.now(), waiting = true, lastTex = 0, glitch = false;
  const look = new T.Vector3(), p = new T.Vector3(), tgt = new T.Vector3(), col = new T.Color();
  function render(now) {
    const t = (now - t0) / 1000;
    if (t < WALK) {
      const k = ease(C(t / WALK)) * 0.82 + C(t / WALK) * 0.18;
      p.set(Math.sin(t * 0.7) * 0.06, 1.66 + Math.abs(Math.sin(t * 5.6)) * 0.035, lerp(zStart, zEnd, k));
      const sway = Math.sin(t * 0.45) * 0.08 + (t > 4.6 && t < 6.2 ? Math.sin((t - 4.6) / 1.6 * Math.PI) * -0.55 : 0);
      tgt.set(p.x + Math.sin(sway) * 4, 1.5 + Math.sin(t * 0.9) * 0.05, p.z - Math.cos(sway) * 4);
    } else if (t < WALK + SIT) {
      const k = ease(C((t - WALK) / SIT));
      p.set(lerp(0, sitPos.x, k), lerp(1.66, sitPos.y, k), lerp(zEnd, sitPos.z, k));
      tgt.set(0, lerp(1.4, 1.2, k), ZV);
    } else {
      const k = ease(C((t - WALK - SIT) / DIVE));
      p.set(0, lerp(sitPos.y, 1.2, k), lerp(sitPos.z, ZV + 0.06, k)); tgt.set(0, 1.2, ZV);
      cam.fov = lerp(64, 38, k); cam.updateProjectionMatrix();
    }
    cam.position.copy(p); look.lerp(tgt, t < 0.05 ? 1 : 0.12); cam.lookAt(look);
    // laptops wake in a wave ahead of her, then all show her face for a beat
    const wakeZ = p.z - 7.5, gl = t > 5.0 && t < 5.55;
    if (gl !== glitch) { glitch = gl; for (const k of ['hex', 'ask']) screens[k].material.map = gl ? scr.face.tex : scr[k].tex; }
    // as she passes, the laptops turn to watch her, and keep watching her back
    let moved = false;
    if (t > 1.2) for (const it of items) {
      if (!it.turns) continue; const dz = p.z - it.z; if (dz > 14 || dz < -10) continue;
      let d = Math.atan2(p.x - it.lx, p.z - it.z) - it.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < .003) continue; it.yaw += d * (gl ? .3 : it.rate); place(it); moved = true;
    }
    if (moved) { bases.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true; for (const k of kinds) screens[k].instanceMatrix.needsUpdate = true; }
    for (const it of items) {
      if (it.z > wakeZ && it.wake < 1) it.wake = Math.min(1, it.wake + 0.035 + it.jitter * 0.03);
      let b = 0.03 + it.wake * (0.78 + 0.22 * Math.sin(now / 90 + it.jitter * 40));
      if (it.wake > 0 && it.wake < 1 && Math.random() < 0.3) b *= 0.2;
      if (gl) b = Math.min(1.2, b * 1.25);
      screens[it.kind].setColorAt(it.j, col.setRGB(b, b, b));
      const tn = tint[gl ? 'face' : it.kind]; pools.setColorAt(it.i, col.setRGB(tn[0] * b * .55, tn[1] * b * .55, tn[2] * b * .55));
    }
    for (const k of kinds) screens[k].instanceColor.needsUpdate = true;
    pools.instanceColor.needsUpdate = true;
    if (now - lastTex > 130) { lastTex = now; scr.hex.draw(); scr.ask.draw(); }
    // lights buzz and stutter
    for (const L of lamps) { const near = Math.abs(L.z - p.z) < 14, drop = Math.random() < (near ? 0.035 : 0.01); L.l.intensity = L.base * (drop ? 0.15 : 1) * (0.92 + Math.random() * 0.08); if (drop && near && score && !waiting) score.flicker(); }
    // her screen boots as she sits
    const on = C((t - WALK + 0.6) / 1.2); drawV(on, t); vglow.intensity = 0.6 + on * 3.2;
    if (t > END - 0.25 && flash) flash.classList.add('on');
    R.render(S, cam);
    if (t > END - 0.3) ended = true;
    if (t > END + 0.35) done();
  }
  const frame = now => { if (finished) return; requestAnimationFrame(frame); if (window.__intro) window.__intro.alive = performance.now(); if (!window.__introHold) render(waiting ? t0 : now); };
  requestAnimationFrame(frame);
  // no door, no words: the walk starts by itself. Browsers only allow sound after a click, tap or key,
  // so the first one brings her score in at the point the walk has reached. The speaker icon does the same.
  waiting = false; t0 = performance.now();
  const snd = host.querySelector('.snd');
  const setSnd = on => { if (snd) snd.setAttribute('aria-pressed', String(on)); };
  const startSound = () => { if (score || finished) return; try { score = makeScore({ WALK, SIT, DIVE }); if (score) { score.begin((performance.now() - t0) / 1000); setSnd(true); } } catch (e) { score = null; } };
  const gesture = e => { if (finished || (e.key && e.key === 'Escape') || (e.target && e.target.closest && e.target.closest('.skip,.snd'))) return; startSound(); };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, gesture, { passive: true }));
  if (snd) snd.addEventListener('click', () => { if (!score) return startSound(); const on = snd.getAttribute('aria-pressed') !== 'true'; setSnd(on); score.setMuted(!on); });
  // film grain over the hall
  const grain = host.querySelector('.grain');
  if (grain) { const g = document.createElement('canvas'); g.width = g.height = 160; const gx = g.getContext('2d'), im = gx.createImageData(160, 160); for (let k = 0; k < im.data.length; k += 4) { const v = Math.random() * 255 | 0; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } gx.putImageData(im, 0, 0); grain.style.backgroundImage = `url(${g.toDataURL()})`; }
  // a fixed clock for filming: __intro.step(seconds) renders that exact moment
  window.__intro = { ready: true, get t0() { return t0; }, get waiting() { return waiting; }, step: s => { window.__introHold = true; if (!finished) render(t0 + s * 1000); } };
}
