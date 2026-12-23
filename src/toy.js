// toy.js  Builds the toy in 3D, one little V of yarn for every stitch in the pattern.
import * as THREE from 'three';
import { G } from './shape.js';
import { YARNS } from './pattern.js';
const V3 = THREE.Vector3, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

function stitchShape() { // two fat strands leaning into a V, one unit wide and one tall
  const pos = [], nor = [], uv = [], idx = [], S = 6, R = 7;
  for (const side of [-1, 1]) { const base = pos.length / 3, mid = t => new V3(side * (.03 + .3 * Math.sin(t * 1.9)), -.62 + 1.22 * t, .12 * Math.sin(t * Math.PI) + (side > 0 ? .02 : 0));
    for (let i = 0; i <= S; i++) { const t = i / S, c = mid(t), T = mid(Math.min(1, t + .02)).sub(mid(Math.max(0, t - .02))).normalize(), B = new V3(0, 0, 1), A = new V3().crossVectors(T, B).normalize(), C = new V3().crossVectors(A, T), r = .27 * Math.pow(Math.sin(Math.PI * (.1 + .8 * t)), .55);
      for (let j = 0; j <= R; j++) { const a = j / R * TAU, n = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(C, Math.sin(a)); pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(j / R, t); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = base + i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function plyTexture() { // twisted strands
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); for (let i = -4; i < 8; i++) { x.strokeStyle = '#a49a9c'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(-4, i * 16); x.lineTo(68, i * 16 + 32); x.stroke(); x.strokeStyle = '#e4dfe0'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-4, i * 16 + 8); x.lineTo(68, i * 16 + 40); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let shape, ply; const colour = i => new THREE.Color(YARNS[i][1]);

export class Toy {
  constructor(P) {
    shape ||= stitchShape(); ply ||= plyTexture(); this.P = P; this.root = new THREE.Group(); this.parts = []; this.total = P.stitches; this.stuff = [];
    const mat = this.keep(new THREE.MeshStandardMaterial({ map: ply, roughness: .95 })), inner = this.keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
    const mm = P.mm, W = (x, y) => new V3((x - G / 2) * mm, -(y - G / 2) * mm, 0), at = new Map(); let first = 0;
    for (const p of P.parts) {
      const q = P.found.parts[p.k], S = q.pts.length - 1, host = at.get(p.up), g = new THREE.Group(), a = { p, g, first, n: p.stitches, spin: new V3(), vel: new V3() };
      const depth = p.depth ? p.depth * host.fat * .4 : 0, pivot = p.k ? W(q.joint.x, q.joint.y).setZ(depth + (host ? host.z : 0)) : W(q.pts[S >> 1].x, q.pts[S >> 1].y); if (host) { // sit on the surface of the bigger piece, even where the drawing was lopsided
        const H = P.found.parts[p.up].pts; let b = H[0], bd = 1e9; for (const o of H) { const d = Math.hypot(o.x - q.joint.x, o.y - q.joint.y) - o.r * .5; if (d < bd) { bd = d; b = o; } } const c = W(b.x, b.y), v = c.clone().sub(W(q.joint.x, q.joint.y)), far = v.length() - Math.max(0, b.r * mm * (p.depth ? .9 : .93)); a.slide = far > 0 && v.length() > .01 ? v.setLength(far) : new V3();
        // Then push it in along its own length until the open rim is hidden.
        const E = q.pts[S], F = q.pts[Math.max(0, S - 6)], push = new V3(E.x - F.x, F.y - E.y, 0).normalize(), rim = p.rounds.at(-1).n * (p.flat ? P.w / 4.15 : P.w / TAU), wide = Math.max(...H.map(o => o.r)) * mm, side = new V3(E.nx, -E.ny, 0), J = W(q.joint.x, q.joint.y).add(a.slide), hid = u => H.some(o => W(o.x, o.y).distanceTo(u) < o.r * mm * .93);
        if (rim < .6 * wide) for (let d = 0; d < rim * .7; d += .5) { const m = J.clone().addScaledVector(push, d); if (hid(m.clone().addScaledVector(side, rim)) && hid(m.clone().addScaledVector(side, -rim))) { a.slide.addScaledVector(push, d); break; } if (d + .5 >= rim * .7) a.slide.addScaledVector(push, rim * .6); } }
      a.pivot = pivot; a.z = depth + (host ? host.z : 0);
      // One ring per round: centre, sideways direction, half width and half depth.
      const ring = (s, n) => { const f = clamp(s / p.L, 0, 1) * S, i = Math.min(S - 1, f | 0), u = f - i, A = q.pts[i], B = q.pts[i + 1], c = W(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u).setZ(a.z).sub(pivot), side = new V3(A.nx + (B.nx - A.nx) * u, -(A.ny + (B.ny - A.ny) * u), 0).normalize(); const r = n * P.w / TAU; return p.flat ? { c, side, a: n * P.w / 4.15, b: Math.min(r, P.w * .75) } : { c, side, a: r, b: r }; };
      a.rings = p.rounds.map(r => ring(r.at, r.n)); a.rings.unshift({ ...ring(0, 0), a: .001, b: .001 }); if (p.closed) a.tail = { ...ring(p.L, 0), a: .001, b: .001 };
      a.fat = Math.max(...a.rings.map(r => r.b)); a.point = (k, t) => { const r = a.rings[k]; return r.c.clone().addScaledVector(r.side, r.a * Math.sin(t)).setZ(r.c.z + r.b * Math.cos(t)); };
      const M = a.mesh = new THREE.InstancedMesh(shape, mat, p.stitches); M.castShadow = M.receiveShadow = true; M.frustumCulled = false; const X = new THREE.Matrix4(), up = new V3(), rt = new V3(), nn = new V3(); let i = 0; a.spots = [];
      p.rounds.forEach((r, k) => { const c = colour(r.yarn), drift = k * .37; for (let j = 0; j < r.n; j++, i++) { const t = Math.PI + (j + .5 + drift % 1) / r.n * TAU, lo = a.point(k, t), hi = a.point(k + 1, t), e = .5 / r.n * TAU, l = a.point(k + 1, t - e), h = a.point(k + 1, t + e);
        up.subVectors(hi, lo); const tall = Math.max(up.length(), P.w * .55); rt.subVectors(h, l); const wide = Math.max(rt.length(), P.w * .5); up.normalize(); rt.normalize(); nn.crossVectors(rt, up).normalize(); const mid = lo.add(hi).multiplyScalar(.5), out = mid.clone().sub(a.rings[k + 1].c); let flip = 1; if (out.dot(nn) < 0 && k) flip = -1; if (!k) { const away = a.rings[Math.min(a.rings.length - 1, 3)].c.clone().sub(a.rings[0].c); if (nn.dot(away) > 0) flip = -1; } rt.multiplyScalar(flip); nn.multiplyScalar(flip); up.crossVectors(nn, rt).normalize();
        X.makeBasis(rt.clone().multiplyScalar(wide * 1.04), up.clone().multiplyScalar(tall * 1.06), nn.clone().multiplyScalar(P.w * .95)); X.setPosition(mid); M.setMatrixAt(i, X); const v = 1 + (Math.sin(i * 12.9 + p.k) * .5) * .07; M.setColorAt(i, c.clone().multiplyScalar(v)); a.spots.push(mid.clone().addScaledVector(nn, P.w * .3)); } });
      a.colours = M.instanceColor.array.slice();
      // A dark lining, so no light shows between the stitches.
      const N = 28, pos = [], col = [], idx = [], rings = [...a.rings, ...(a.tail ? [a.tail] : [])]; rings.forEach((r, k) => { const c = colour(p.rounds[clamp(k - 1, 0, p.rounds.length - 1)].yarn).multiplyScalar(.5); for (let j = 0; j <= N; j++) { const t = j / N * TAU, z = .97; pos.push(r.c.x + r.side.x * r.a * z * Math.sin(t), r.c.y + r.side.y * r.a * z * Math.sin(t), r.c.z + r.b * z * Math.cos(t)); col.push(c.r, c.g, c.b); } if (k) for (let j = 0; j < N; j++) { const u = k * (N + 1) + j, d = u - N - 1; idx.push(u, d, u + 1, d, d + 1, u + 1); } });
      const L = this.keep(new THREE.BufferGeometry()); L.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); L.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); L.setIndex(idx); L.computeVertexNormals(); a.lining = new THREE.Mesh(L, inner); a.liningStep = N * 6; a.lining.receiveShadow = a.lining.castShadow = true; a.lining.frustumCulled = false;
      a.face = new THREE.Group(); g.add(M, a.lining, a.face); (host ? host.g : this.root).add(g); a.home = host ? pivot.clone().sub(host.pivot).add(a.slide || new V3()) : pivot.clone(); a.shift = host ? host.shift.clone().add(a.slide || new V3()) : new V3(); a.away = host ? W(q.pts[S >> 1].x, q.pts[S >> 1].y).sub(W(P.found.parts[p.up].pts.at(-1).x / 2 + P.found.parts[p.up].pts[0].x / 2, P.found.parts[p.up].pts.at(-1).y / 2 + P.found.parts[p.up].pts[0].y / 2)).setZ(depth * 1.2).normalize() : new V3(); g.position.copy(a.home);
      at.set(p.k, a); this.parts.push(a); first += p.stitches;
    }
    this.makeFace(at); this.progress(1);
    const box = this.box = new THREE.Box3(); for (const a of this.parts) for (const r of a.rings) { const c = r.c.clone().add(a.pivot).add(a.shift); box.expandByPoint(c.clone().addScalar(-1)).expandByPoint(c.clone().addScaledVector(r.side, r.a)).expandByPoint(c.clone().addScaledVector(r.side, -r.a)); box.max.z = Math.max(box.max.z, c.z + r.b); box.min.z = Math.min(box.min.z, c.z - r.b); }
  }
  keep(o) { this.stuff.push(o); return o; }
  makeFace(at) {
    const shiny = this.keep(new THREE.MeshPhysicalMaterial({ color: '#0d0a10', roughness: .12, clearcoat: 1 })), white = this.keep(new THREE.MeshBasicMaterial({ color: '#fff' })), thread = this.keep(new THREE.MeshStandardMaterial({ color: '#2a2230', roughness: .9 })), ball = this.keep(new THREE.SphereGeometry(1, 24, 16)), { P } = this;
    const spot = (m, lift) => { const a = at.get(m.k), p = a.p; let k = 0; while (k < p.rounds.length - 1 && p.rounds[k].at < m.s) k++; const s0 = k ? p.rounds[k - 1].at : 0, f = clamp((m.s - s0) / (p.rounds[k].at - s0 || 1), 0, 1), o = a.point(k, m.angle).lerp(a.point(k + 1, m.angle), f), e = .12, u = a.point(k + 1, m.angle).sub(a.point(k, m.angle)), v = a.point(Math.max(1, k), m.angle + e).sub(a.point(Math.max(1, k), m.angle - e)), n = u.cross(v).normalize(); if (n.z < 0) n.multiplyScalar(-1); return { a, n, o: o.addScaledVector(n, lift) }; };
    for (const m of P.marks) { if (m.kind === 'eye') { const { a, n, o } = spot(m, P.w * .32), e = new THREE.Mesh(ball, shiny); e.position.copy(o); e.scale.setScalar(m.mm / 2 * 1.12); e.castShadow = true; const h = new THREE.Mesh(ball, white); h.position.copy(o).addScaledVector(n, m.mm * .42).add(new V3(-m.mm * .15, m.mm * .2, 0)); h.scale.setScalar(m.mm * .1); a.face.add(e, h); }
      else { const pts = m.spots.map(s => spot(s, P.w * .42)); if (pts.length < 2) continue; const t = new THREE.Mesh(this.keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => q.o)), pts.length * 3, P.w * .2, 6)), thread); t.castShadow = true; pts[0].a.face.add(t); } }
  }
  // How much has been crocheted (0 to 1), and how far the pieces are from being sewn on (0 sewn, 1 apart).
  progress(t, apart = 0) {
    const n = Math.floor(t * this.total + 1e-6); this.now = null; for (const a of this.parts) { const c = clamp(n - a.first, 0, a.n); a.mesh.count = c; a.mesh.visible = c > 0; let k = 0, s = 0; while (k < a.p.rounds.length && s + a.p.rounds[k].n <= c) s += a.p.rounds[k++].n; a.lining.visible = c > 0; a.lining.geometry.setDrawRange(0, k * a.liningStep + (c === a.n && a.tail ? a.liningStep : 0)); a.face.visible = c === a.n; if (c > 0 && c < a.n) this.now = { a, i: c - 1, yarn: a.p.rounds[Math.min(k, a.p.rounds.length - 1)].yarn, round: k }; a.g.position.copy(a.home).addScaledVector(a.away, apart * 46 * this.P.height / 180); }
  }
  // Show one piece on its own, worked up to a round, with that round lit up.
  solo(k, round) {
    for (const a of this.parts) { const me = a.p.k === k, M = a.mesh; M.visible = a.lining.visible = me; a.face.visible = me && round >= a.p.rounds.length; const C = M.instanceColor; C.array.set(a.colours); if (me) { let s = 0; for (let i = 0; i < round - 1; i++) s += a.p.rounds[i].n; const e = s + a.p.rounds[round - 1].n; M.count = e; for (let i = 0; i < s * 3; i++) C.array[i] = C.array[i] * .5 + [.3, .24, .42][i % 3]; a.lining.geometry.setDrawRange(0, round * a.liningStep + (round === a.p.rounds.length && a.tail ? a.liningStep : 0)); this.focus = a; } C.needsUpdate = true; }
    this.now = null; const a = this.focus, b = new THREE.Box3(); this.root.updateMatrixWorld(true); const F = new THREE.Box3(), grow = (B, L) => L.forEach(r => { B.expandByPoint(r.c.clone().addScaledVector(r.side, r.a)); B.expandByPoint(r.c.clone().addScaledVector(r.side, -r.a)); }); grow(F, a.rings); grow(b, a.rings.slice(0, round + 1)); const S = b.getSize(new V3()), T = F.getSize(new V3()); b.expandByScalar(Math.max(0, .5 * Math.max(T.x, T.y) - Math.max(S.x, S.y)) / 2); this.soloBox = b.translate(a.pivot).translate(a.shift);
  }
  whole() { this.focus = this.soloBox = null; for (const a of this.parts) { a.mesh.instanceColor.array.set(a.colours); a.mesh.instanceColor.needsUpdate = true; } this.progress(1); }
  poke(f = 1, dir = 1) { this.parts.forEach((a, i) => { if (!a.p.k) { a.vel.z += .9 * f * dir; a.vel.x += .7 * f; return; } a.vel.z += (i % 2 ? 1 : -1) * 3.2 * f; a.vel.x += 2.2 * f * Math.sin(i * 2.4 + 1); }); }
  swing(dt, t, lively = 1) { // soft joints
    for (const a of this.parts) { const k = a.p.k ? 70 : 90, c = a.p.k ? 4.6 : 6, want = a.p.k ? Math.sin(t * 2.1 + a.p.k * 1.7) * .055 * lively : Math.sin(t * 1.05) * .022 * lively; for (let n = 0; n < 2; n++) { const h = dt / 2; a.vel.x += (-k * a.spin.x - c * a.vel.x) * h; a.vel.z += (k * (want - a.spin.z) - c * a.vel.z) * h; a.spin.addScaledVector(a.vel, h); } a.g.rotation.set(a.spin.x, 0, a.spin.z); }
  }
  hookSpot(v) { const { a, i } = this.now; return a.g.localToWorld(v.copy(a.spots[i])); }
  dispose() { this.stuff.forEach(o => o.dispose()); this.parts.forEach(a => a.mesh.dispose()); }
}

export class Stage {
  constructor(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 10, 6000); this.yaw = -.28; this.pitch = .16; this.table = new THREE.Group(); this.scene.add(this.table, new THREE.HemisphereLight('#ffffff', '#b8a2dc', 2.0));
    const s = this.sun = new THREE.DirectionalLight('#fff4e2', 2.7); s.castShadow = true; s.shadow.mapSize.set(3072, 3072); s.shadow.radius = 5; s.shadow.bias = -.0012; s.shadow.normalBias = 1.2; this.scene.add(s, s.target); const rim = new THREE.DirectionalLight('#ffd9ea', .7); rim.position.set(3, 2, -4); this.scene.add(rim);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(3000, 48), new THREE.ShadowMaterial({ color: '#3b1f78', opacity: .3 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.hook = this.makeHook(); this.ball = this.makeBall(); this.strand = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 1 })); this.strand.castShadow = true; this.scene.add(this.hook, this.ball, this.strand); this.tools(false);
  }
  makeHook() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ff6a45', roughness: .35, metalness: .1 }), prof = [[0, 0], [1.6, .6], [2.3, 2.5], [2.2, 5], [1.35, 8], [1.5, 12], [2.3, 17], [2.5, 60], [3.4, 70], [4, 90], [3.8, 126], [2.8, 130], [0, 132]].map(p => new THREE.Vector2(...p)); const h = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), m); h.castShadow = true; g.add(h); return g; }
  makeBall() { const g = new THREE.Group(); this.wool = new THREE.MeshStandardMaterial({ roughness: 1 }); const core = new THREE.Mesh(new THREE.SphereGeometry(23, 24, 18), this.wool); g.add(core); for (let i = 0; i < 46; i++) { const f = i / 46, t = new THREE.Mesh(new THREE.TorusGeometry(22 + (i % 5) * .5, 1.5, 6, 40), this.wool), grp = Math.floor(f * 6); t.rotation.set(grp * 1.1 + (i % 8) * .1, grp * 2.3, 0); const off = ((i % 8) - 3.5) * 3.1, r = Math.sqrt(Math.max(30, 23.5 ** 2 - off * off)); t.scale.set(r / 23, r / 23, 1); t.position.set(0, 0, off).applyEuler(t.rotation); g.add(t); } g.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); return g; }
  tools(on) { this.hook.visible = this.ball.visible = this.strand.visible = on; }
  put(toy) { if (this.toy) { this.table.remove(this.toy.root); this.toy.dispose(); } this.toy = toy; this.table.add(toy.root); const b = toy.box, c = b.getCenter(new V3()); toy.root.position.set(-c.x, -b.min.y, 0); this.size = b.getSize(new V3()); const q = Math.max(this.size.x, this.size.y) / 180; this.ballAt = new V3(this.size.x / 2 + 40 * q, 24 * q, 40 * q); this.ball.scale.setScalar(q); this.ball.position.copy(this.ballAt); this.hook.scale.setScalar(q); const s = this.sun, L = Math.max(this.size.x, this.size.y) * 1.25; s.position.set(-L * .8, L * 1.7, L * 1.2); s.target.position.set(0, this.size.y / 2, 0); Object.assign(s.shadow.camera, { left: -L * 1.9, right: L * 1.9, top: L * 1.6, bottom: -L * 1.6, near: 1, far: L * 5 }); s.shadow.camera.updateProjectionMatrix(); this.look = null; }
  resize(w, h, dpr) { this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.look = null; }
  frame(snap) { // aim the camera so everything fits
    const t = this.toy, solo = t.soloBox, making = this.ball.visible ? this.ball.scale.x : 0, w = solo ? solo.max.x - solo.min.x : this.size.x + making * 70, h = solo ? solo.max.y - solo.min.y : this.size.y, off = t.root.position, x = solo ? (solo.max.x + solo.min.x) / 2 + off.x : (this.shift || 0) + making * 30, y = solo ? (solo.max.y + solo.min.y) / 2 + off.y - (this.lower || 0) : h / 2, tan = Math.tan(this.cam.fov * Math.PI / 360), D = Math.max(h * (this.roomY || .72), w * (this.roomX || .72) / this.cam.aspect, 24) / tan * (this.zoom || 1) + this.size.z / 2;
    if (solo) this.lower = D * tan * .24; const L = this.look ||= { x, y, D }, k = snap ? 1 : .12; L.x += (x - L.x) * k; L.y += (y - L.y) * k; L.D += (D - L.D) * k; const c = Math.cos(this.pitch), a = this.yaw; this.cam.position.set(L.x + Math.sin(a) * c * L.D, L.y + Math.sin(this.pitch) * L.D, Math.cos(a) * c * L.D); this.cam.lookAt(L.x, L.y, 0); }
  work(t) { // hook, strand and ball follow the stitch being made
    const n = this.toy.now; this.tools(!!n); if (!n) return; const p = this.toy.hookSpot(new V3()), c = colour(n.yarn); this.wool.color.copy(c).multiplyScalar(.96); this.strand.material.color.copy(c); const q = this.hook.scale.x; this.hook.position.copy(p).add(new V3(0, Math.sin(t * 30) * 2 * q, 3 * q)); this.hook.rotation.set(.75, 0, -.75 + Math.sin(t * 30) * .07); this.ball.rotation.x = -t * 2.4; this.ball.rotation.z = t * 1.1;
    const e = this.ballAt, m = p.clone().lerp(e, .5); m.y = Math.min(p.y, e.y) * .35 + 5 * q; m.z += 34 * q; this.strand.geometry.dispose(); this.strand.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p, p.clone().lerp(m, .45).add(new V3(4 * q, -6 * q, 14 * q)), m, e.clone().add(new V3(-16 * q, 4 * q, 14 * q))]), 28, 1.5 * q, 6); }
  draw() { const s = this.toy; this.floor.visible = !s.soloBox; this.R.render(this.scene, this.cam); }
}
export { ease, clamp };
