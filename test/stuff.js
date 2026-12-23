// stuff.js  Crochets a written pattern in a simulation. It reads only the text of the rounds, joins the stitches with
// springs, blows the result up like stuffing would, and measures it. It never sees the drawing.
import { readRound } from '../src/check.js';
export function stuff(texts, w, closed, steps = 1500) {
  const X = [], rounds = [], springs = [], tris = []; let prev = null, z = 0; const node = (x, y, q) => { X.push(x, y, q); return X.length / 3 - 1; }, tie = (a, b, l) => springs.push([a, b, l]);
  const start = node(0, 0, 0);
  for (const text of texts) {
    const q = readRound(text, prev ? prev.length : 0), n = q.made, r = n * w / 6.2832, r0 = prev ? prev.length * w / 6.2832 : 0; z += Math.sqrt(Math.max(.05 * w * w, w * w - (r - r0) ** 2)); // any round start shape will do
    const top = Array.from({ length: n }, (_, i) => node(r * Math.cos(i / n * 6.2832), r * Math.sin(i / n * 6.2832), z)); top.forEach((a, i) => tie(a, top[(i + 1) % n], w));
    if (!prev) top.forEach((a, i) => { tie(a, start, w * .95); tris.push([start, top[(i + 1) % n], a]); });
    else { let b = 0, t = 0; const m = prev.length, B = i => prev[i % m], T = i => top[i % n];
      for (const s of q.steps) { if (s === 'sc') { tie(B(b), T(t), w); } else if (s === 'inc') { tie(B(b), T(t), w); tie(B(b), T(t + 1), w); tris.push([B(b), T(t + 1), T(t)].reverse()); t++; } else { tie(B(b), T(t), w); tie(B(b + 1), T(t), w); tris.push([B(b), B(b + 1), T(t)]); b++; } tris.push([B(b), B(b + 1), T(t)], [B(b + 1), T(t + 1), T(t)]); b++; t++; } }
    prev = top; rounds.push(top);
  }
  let end = -1; end = node(0, 0, z); prev.forEach((a, i) => { tris.push([end, a, prev[(i + 1) % prev.length]]); if (closed) tie(a, end, w * .6); });
  const N = X.length / 3, P = Float64Array.from(X), V = new Float64Array(P.length), F = new Float64Array(P.length), K = 1, press = K * .0011;
  let vol = 0; for (const [a, b, c] of tris) vol += P[a * 3] * (P[b * 3 + 1] * P[c * 3 + 2] - P[b * 3 + 2] * P[c * 3 + 1]) + P[a * 3 + 1] * (P[b * 3 + 2] * P[c * 3] - P[b * 3] * P[c * 3 + 2]) + P[a * 3 + 2] * (P[b * 3] * P[c * 3 + 1] - P[b * 3 + 1] * P[c * 3]); const out = Math.sign(vol);
  for (let s = 0; s < steps; s++) { F.fill(0); const ramp = Math.min(1, s / 200) * press * out / 6;
    for (const [a, b, l] of springs) { const x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], q = P[b * 3 + 2] - P[a * 3 + 2], d = Math.sqrt(x * x + y * y + q * q) + 1e-9, f = K * (d - l) / d * (d < l ? .25 : 1); F[a * 3] += f * x; F[a * 3 + 1] += f * y; F[a * 3 + 2] += f * q; F[b * 3] -= f * x; F[b * 3 + 1] -= f * y; F[b * 3 + 2] -= f * q; }
    for (const [a, b, c] of tris) { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], nx = (uy * vz - uz * vy) * ramp, ny = (uz * vx - ux * vz) * ramp, nz = (ux * vy - uy * vx) * ramp; for (const i of [a, b, c]) { F[i * 3] += nx; F[i * 3 + 1] += ny; F[i * 3 + 2] += nz; } }
    if (!closed) { let x = 0, y = 0, q = 0; for (const i of prev) { x += P[i * 3]; y += P[i * 3 + 1]; q += P[i * 3 + 2]; } P[end * 3] = x / prev.length; P[end * 3 + 1] = y / prev.length; P[end * 3 + 2] = q / prev.length; F[end * 3] = F[end * 3 + 1] = F[end * 3 + 2] = 0; }
    for (let i = 0; i < P.length; i++) { V[i] = (V[i] + F[i] * .12) * .985; P[i] += V[i]; } }
  const widths = rounds.map(t => { let x = 0, y = 0; for (const i of t) { x += P[i * 3]; y += P[i * 3 + 1]; } x /= t.length; y /= t.length; let r = 0; for (const i of t) r += Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y); return 2 * r / t.length; });
  let lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { lo = Math.min(lo, P[i * 3 + 2]); hi = Math.max(hi, P[i * 3 + 2]); }
  return { widths, width: Math.max(...widths), length: hi - lo, P, tris, rounds };
}
