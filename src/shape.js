// shape.js  From marks on a page to one solid silhouette, its skeleton, and the shortest way across it.
// Everything works on a square grid of G by G cells. A mask is a Uint8Array of 0 and 1.
// Most of this file comes from Shady Character (github.com/AyazAI/shady-character, MIT), which cuts drawings into puppets.
export const G = 640;

export function edt(m) { // distance from every filled cell to the nearest empty cell (exact, Felzenszwalb and Huttenlocher)
  const out = new Float32Array(G * G), up = new Int32Array(G * G), v = new Int32Array(G), z = new Float64Array(G + 1), f = new Float64Array(G), FAR = 2 * G; let lo = G, hi = -1;
  for (let x = 0; x < G; x++) { // straight up and down first, by counting
    let c = FAR, some = 0; for (let i = x; i < G * G; i += G) { some |= m[i]; c = m[i] ? Math.min(FAR, c + 1) : 0; up[i] = c; } if (!some) continue; if (x < lo) lo = x; hi = x;
    c = FAR; for (let i = G * (G - 1) + x; i >= 0; i -= G) { c = m[i] ? Math.min(FAR, c + 1) : 0; if (c < up[i]) up[i] = c; }
  }
  lo = Math.max(0, lo - 1); hi = Math.min(G - 1, hi + 1); // empty columns can wait outside
  for (let y = 0; y < G; y++) { // then sideways, as the lower edge of a row of parabolas
    const o = y * G; let any = 0; for (let x = lo; x <= hi; x++) { any |= up[o + x]; f[x] = up[o + x] * up[o + x]; } if (!any) continue;
    let k = 0; v[0] = lo; z[0] = -1e12; z[1] = 1e12;
    for (let q = lo + 1; q <= hi; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e12; }
    k = 0; for (let q = lo; q <= hi; q++) { while (z[k + 1] < q) k++; out[o + q] = Math.sqrt((q - v[k]) * (q - v[k]) + f[v[k]]); }
  }
  return out;
}
export const not = m => { const o = new Uint8Array(m.length); for (let i = 0; i < o.length; i++) o[i] = m[i] ? 0 : 1; return o; };
export const grow = (m, r) => { if (r <= 0) return m.slice(); const d = edt(not(m)); return m.map((v, i) => d[i] <= r ? 1 : 0); };
export const shrink = (m, r) => { if (r <= 0) return m.slice(); const d = edt(m); return m.map((v, i) => d[i] > r ? 1 : 0); };
export const area = m => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n; };

const QUEUE = new Int32Array(G * G);
export function label(m, eight) { // connected pieces: { id per cell (0 = empty), size per id }
  const id = new Int32Array(G * G), size = [0], q = QUEUE, N = eight ? [1, -1, G, -G, G + 1, G - 1, -G + 1, -G - 1] : [1, -1, G, -G];
  for (let s = 0; s < G * G; s++) if (m[s] && !id[s]) {
    const k = size.length; let a = 0, b = 0; q[b++] = s; id[s] = k;
    while (a < b) { const i = q[a++], x = i % G; for (const n of N) { const j = i + n; if (j < 0 || j >= G * G || !m[j] || id[j] || Math.abs(j % G - x) > 1) continue; id[j] = k; q[b++] = j; } }
    size.push(b);
  }
  return { id, size };
}
export function outside(m) { // empty cells you can reach from the edge of the page
  const { id, size } = label(not(m)), hit = new Uint8Array(size.length); for (let i = 0; i < G; i++) for (const j of [i, G * (G - 1) + i, i * G, i * G + G - 1]) if (id[j]) hit[id[j]] = 1;
  return m.map((v, i) => hit[id[i]]);
}
export const filled = m => not(outside(m));
export function smooth(m, r) { // rounds off jagged pixels without moving the edge
  const a = Float32Array.from(m), b = new Float32Array(G * G);
  for (let k = 0; k < 2; k++) { box(a, b, 1, r); box(b, a, G, r); }
  return a;
}
export function box(a, b, st, r) { const o = st === 1 ? G : 1; for (let l = 0; l < G; l++) { let s = 0; const at = i => i < 0 || i >= G ? 0 : a[l * o + i * st]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < G; i++) { b[l * o + i * st] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } }
export function stamp(m, x, y, r, v = 1) { for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(G - 1, y + r); j++) for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(G - 1, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) m[j * G + i] = v; }
export function thickLine(m, a, b, r, v = 1) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let i = 0; i <= n; i++) stamp(m, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r, v); }

// ink: mask of the pen marks. mm: cells per millimetre. snips: scissor lines drawn by hand.
// Gives { body, holes }: the solid silhouette, and the marks inside it (eyes, buttons) that light should come through.
export function silhouette(ink, mm, snips = []) {
  if (!area(ink)) return null;
  // People leave gaps in outlines. Close bigger and bigger gaps and see what they shut in.
  // A bigger gap is only forgiven when what it closes off is roomy, so two legs side by side stay two legs.
  const solid = filled(ink);
  let away = edt(not(solid));
  for (const r of [3, 6, 10, 15, 21]) {
    const g = solid.map((v, i) => away[i] <= r ? 1 : 0), C = label(filled(g).map((v, i) => v && !g[i] ? 1 : 0)), room = new Float32Array(C.size.length); if (C.size.length < 2) continue; const dd = edt(C.id.map(v => v ? 1 : 0));
    for (let i = 0; i < g.length; i++) if (dd[i] > room[C.id[i]]) room[C.id[i]] = dd[i];
    if (!room.some(v => v > Math.max(5, 1.1 * r))) continue; const take = grow(C.id.map(v => v && room[v] > Math.max(5, 1.1 * r) ? 1 : 0), r + 1); for (let i = 0; i < g.length; i++) if (take[i]) solid[i] = 1;
    solid.set(filled(solid)); away = edt(not(solid));
  }
  // Lines that enclose nothing (stick arms, tails) are thickened until they can be crocheted.
  const open = grow(shrink(solid, 1.6 * mm), 1.7 * mm), thin = solid.map((v, i) => v && !open[i] ? 1 : 0);
  let body = grow(thin, 2.1 * mm); for (let i = 0; i < body.length; i++) body[i] |= solid[i];
  // Marks inside that do not touch the outline are details, so they become holes.
  const L = label(ink, true), out = outside(solid), rim = grow(out, 5), touch = new Set(); for (let i = 0; i < rim.length; i++) if (rim[i] && L.id[i]) touch.add(L.id[i]);
  let holes = ink.map((v, i) => v && !touch.has(L.id[i]) ? 1 : 0);
  // In an outline, closed-off areas are the body. In a coloured-in drawing they are real gaps (big) or details (small).
  if (area(grow(shrink(ink, 5 * mm), 5 * mm)) > .4 * area(ink)) {
    const C = label(solid.map((v, i) => v && !ink[i] ? 1 : 0)), big = .012 * area(solid); holes = holes.map(() => 0);
    for (let i = 0; i < body.length; i++) if (C.id[i]) { if (C.size[C.id[i]] > big) body[i] = 0; else if (C.size[C.id[i]] > 12) holes[i] = 1; }
  }
  // Join loose bits to the rest, drop specks.
  body = joinUp(body, 2.4 * mm);
  for (const s of snips) for (let i = 1; i < s.length; i++) thickLine(body, s[i - 1], s[i], .8 * mm, 0);
  body = biggest(body);
  return { body, holes };
}
export function biggest(m) { const { id, size } = label(m); let k = 1; for (let i = 2; i < size.length; i++) if (size[i] > size[k]) k = i; return id.map(v => v === k ? 1 : 0); }
export function joinUp(m, w) {
  m = m.slice(); for (let pass = 0; pass < 12; pass++) {
    const { id, size } = label(m); if (size.length < 3) break; const big = size.indexOf(Math.max(...size)), total = size.reduce((a, b) => a + b);
    for (let i = 0; i < m.length; i++) if (m[i] && size[id[i]] < total * .004) m[i] = 0;
    let bd = 1e9, a, b; const A = [], B = []; for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % G, y = i / G | 0; if (x && y && x < G - 1 && y < G - 1 && m[i - 1] && m[i + 1] && m[i - G] && m[i + G]) continue; (id[i] === big ? A : B).push([x, y]); }
    if (!B.length) break; for (const p of B) for (const q of A) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; a = p; b = q; } }
    thickLine(m, a, b, w);
  }
  return m;
}
export function thin(m) { // Zhang and Suen: wear the shape down to lines one cell wide
  m = m.slice(); const on = []; for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % G, y = i / G | 0; if (x < 1 || y < 1 || x > G - 2 || y > G - 2) m[i] = 0; else on.push(i); }
  const N = [-G, -G + 1, 1, G + 1, G, G - 1, -1, -G - 1]; let list = on, changed = true;
  while (changed) { changed = false; for (let s = 0; s < 2; s++) { const del = [];
    for (const i of list) { if (!m[i]) continue; let b = 0, a = 0; for (let k = 0; k < 8; k++) { const p = m[i + N[k]]; b += p; if (!p && m[i + N[(k + 1) % 8]]) a++; }
      if (b < 2 || b > 6 || a !== 1) continue; const n = m[i - G], e = m[i + 1], so = m[i + G], w = m[i - 1];
      if (s === 0 ? !(n && e && so) && !(e && so && w) : !(n && e && w) && !(n && so && w)) del.push(i); }
    for (const i of del) m[i] = 0; if (del.length) changed = true; } list = list.filter(i => m[i]); }
  return m;
}

// The skeleton as a few smooth branches: { nodes, edges }. Each edge is a list of cells from node a to node b.
export function skeleton(body, mm) {
  const d = edt(body), sk = thin(body), cells = []; for (let i = 0; i < sk.length; i++) if (sk[i]) cells.push(i);
  if (!cells.length) return { d, nodes: [], edges: [], loops: [] };
  const NB = [[1, 1], [-1, 1], [G, 1], [-G, 1], [G + 1, 1.414], [G - 1, 1.414], [-G + 1, 1.414], [-G - 1, 1.414]];
  let root = cells[0]; for (const i of cells) if (d[i] > d[root]) root = i;
  const dist = new Float64Array(G * G).fill(1e9), par = new Int32Array(G * G).fill(-1), Q = [[0, root]]; dist[root] = 0; // shortest paths from the fattest spot
  while (Q.length) { const [c, i] = pop(Q); if (c > dist[i]) continue; for (const [n, w] of NB) { const j = i + n; if (sk[j] && c + w < dist[j] - 1e-4) { dist[j] = c + w; par[j] = i; push(Q, [c + w, j]); } } }
  const reach = cells.filter(i => dist[i] < 1e9), loops = [];
  // Two neighbours whose paths back to the root split far away: the shape has a loop in it.
  const up = i => { const p = []; while (i >= 0) { p.push(i); i = par[i]; } return p; };
  for (const i of reach) for (const [n] of NB) { const j = i + n; if (j > i && sk[j] && dist[j] < 1e9 && par[i] !== j && par[j] !== i) { const a = up(i), b = up(j); while (a.length > 1 && b.length > 1 && a[a.length - 2] === b[b.length - 2]) { a.pop(); b.pop(); } if (a.length + b.length > 14 * mm) loops.push([...a, ...b]); } }
  // Take the longest path out, then the next longest, until only stubs are left.
  const seen = new Uint8Array(G * G), branches = []; let left = reach.slice().sort((a, b) => dist[a] - dist[b]); seen[root] = 1; const from = new Int32Array(G * G);
  for (let turn = 0; turn < 24; turn++) {
    let best = -1, bl = 0; left = left.filter(i => !seen[i]);
    for (const i of left) { const at = seen[par[i]] ? par[i] : from[par[i]]; from[i] = at; const out = dist[i] - dist[at] + d[i] - d[at]; if (out > bl) { bl = out; best = i; } }
    if (best < 0) break; const p = []; let j = best; while (!seen[j]) { p.push(j); j = par[j]; } const at = j;
    if (bl < Math.max(11 * mm, .55 * d[at]) && !(turn < 2 && at === root && bl > 4)) break;
    for (const c of p) seen[c] = 1; p.push(at); branches.push(p.reverse());
  }
  // Split branches where others leave them.
  const node = new Map(), nodes = [], edges = [], key = i => { if (!node.has(i)) { node.set(i, nodes.length); nodes.push({ i, x: i % G, y: i / G | 0, r: d[i], deg: 0 }); } return node.get(i); };
  key(root); for (const b of branches) { key(b[0]); key(b[b.length - 1]); }
  for (const b of branches) { let s = 0; for (let k = 1; k < b.length; k++) if (node.has(b[k])) { const e = { a: key(b[s]), b: key(b[k]), path: b.slice(s, k + 1) }; nodes[e.a].deg++; nodes[e.b].deg++; edges.push(e); s = k; } }
  // The root is only a node because we started there. If two branches meet at it, glue them.
  const r = node.get(root); if (nodes[r].deg === 2) { const [e, f] = edges.filter(e => e.a === r || e.b === r), P = e.a === r ? e.path.slice().reverse() : e.path, F = f.a === r ? f.path : f.path.slice().reverse(); e.path = P.concat(F.slice(1)); const o = e.a === r ? e.b : e.a; e.a = o; e.b = f.a === r ? f.b : f.a; edges.splice(edges.indexOf(f), 1); nodes[r].deg = 0; }
  return { d, sk, nodes, edges, loops };
}
export function push(h, v) { let i = h.push(v) - 1; while (i) { const p = i - 1 >> 1; if (h[p][0] <= v[0]) break; h[i] = h[p]; i = p; } h[i] = v; }
export function pop(h) { const t = h[0], v = h.pop(); if (h.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= v[0]) break; h[i] = h[c]; i = c; } h[i] = v; } return t; }

// Snip loops (a hand on a hip) at their narrowest place, away from the fat middle.
export function openLoops(body, mm) {
  for (let k = 0; k < 6; k++) {
    const gaps = label(not(body)), big = gaps.size.slice(1).filter(n => n > 40 * mm * mm).length; // the first one is the empty page around it
    if (gaps.size.length > 2) { const { id, size } = gaps, page = id[0]; for (let i = 0; i < id.length; i++) if (id[i] && id[i] !== page && size[id[i]] <= 40 * mm * mm) body[i] = 1; }
    if (big < 2) break;
    const S = skeleton(body, mm); if (!S.loops.length) break; const L = S.loops.reduce((a, b) => b.length > a.length ? b : a); let best = L[0]; for (const i of L) if (S.d[i] < S.d[best]) best = i;
    const c = chord(body, best % G, best / G | 0); if (!c) break; thickLine(body, [c.x0, c.y0], [c.x1, c.y1], .8 * mm, 0); body = biggest(body);
  }
  return body;
}

// Shortest straight cut across the body through a point.
export function chord(body, x, y) {
  x = Math.round(x); y = Math.round(y); if (!body[y * G + x]) return null; let best = null;
  for (let a = 0; a < 90; a++) { const cx = Math.cos(a * Math.PI / 90), cy = Math.sin(a * Math.PI / 90), ray = s => { let t = 0; for (;;) { const i = Math.round(x + cx * s * (t + .5)), j = Math.round(y + cy * s * (t + .5)); if (i < 0 || j < 0 || i >= G || j >= G || !body[j * G + i]) return t; t += .5; } }; const p = ray(1), q = ray(-1); if (!best || p + q < best.len) best = { len: p + q, x0: x - cx * (q + 1), y0: y - cy * (q + 1), x1: x + cx * (p + 1), y1: y + cy * (p + 1), nx: -cy, ny: cx, cx, cy, mid: (p - q) / 2 }; }
  return best;
}
export const box4 = m => { let a = G, b = G, c = 0, d = 0; for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % G, y = i / G | 0; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
export const span = m => { const [a, b, c, d] = box4(m); return Math.max(c - a, d - b) + 1; };
