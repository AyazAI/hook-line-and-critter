// parts.js  Cuts a silhouette into pieces you can crochet as tubes, and measures each one along its middle.
import { G, edt, area, label, grow, shrink, silhouette, skeleton, openLoops, chord, thickLine, biggest, thin, filled, span, box4 } from './shape.js';

const MM = 2.25; // the shape code was tuned with this many cells to a millimetre
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mask = f => { const o = new Uint8Array(G * G); for (let i = 0; i < o.length; i++) o[i] = f(i) ? 1 : 0; return o; };
const xy = i => [i % G, i / G | 0];

// Narrow places between two fat ones, along a path of cells.
function necks(path, d, out = []) {
  if (path.length < 12) return out;
  const n = path.length, L = [], R = []; let m = 0;
  for (let i = 0; i < n; i++) L[i] = m = Math.max(m, d[path[i]]);
  m = 0; for (let i = n - 1; i >= 0; i--) R[i] = m = Math.max(m, d[path[i]]);
  let best = -1, score = .74;
  for (let i = 4; i < n - 4; i++) { const lo = Math.min(L[i], R[i]), hi = Math.max(L[i], R[i]), q = d[path[i]] / lo; if (lo > .3 * hi && q < score) { score = q; best = i; } }
  if (best < 0) return out;
  out.push(path[best]); necks(path.slice(0, best), d, out); necks(path.slice(best), d, out); return out;
}

// Where to cut: at necks, and where a limb leaves something fatter.
function findCuts(body) {
  const { d, nodes, edges } = skeleton(body, MM), cuts = [];
  const add = i => { const [x, y] = xy(i); if (!cuts.some(c => len(c, [x, y]) < 14)) cuts.push([x, y]); };
  for (const e of edges) {
    const nk = necks(e.path, d), free = [e.a, e.b].filter(n => nodes[n].deg === 1);
    if (free.length !== 1) { nk.forEach(add); continue; }
    const p = nodes[e.b].deg === 1 ? e.path : e.path.slice().reverse(), base = nodes[nodes[e.b].deg === 1 ? e.a : e.b], tip = p[p.length - 1];
    if (nk.length) { nk.forEach(add); continue; }
    const s = [0]; for (let k = 1; k < p.length; k++) s.push(s[k - 1] + len(xy(p[k]), xy(p[k - 1])));
    let k0 = 0; while (k0 < p.length - 1 && s[k0] < base.r * .8) k0++;
    const out = s[s.length - 1] - s[k0] + d[tip]; if (out < 24) continue;
    let b = k0, lo = 1e9; for (let k = k0; k < p.length && s[k] < s[k0] + .3 * out; k++) { const v = d[p[k]] * (1 + .5 * (s[k] - s[k0]) / out); if (v < lo) { lo = v; b = k; } }
    const [x, y] = xy(p[b]), c = chord(body, x, y); if (!c || c.len > 1.15 * out || d[p[b]] > .86 * base.r) continue;
    add(p[b]);
  }
  return cuts;
}

// Cut the body and work out what is attached to what. The biggest piece is the root.
function cutUp(body, cuts) {
  const m = body.slice(), used = [];
  for (const [x, y] of cuts) { const c = chord(body, x, y); if (!c) continue; used.push({ x: x + c.cx * c.mid, y: y + c.cy * c.mid, r: c.len / 2, c }); thickLine(m, [c.x0, c.y0], [c.x1, c.y1], 1.1, 0); }
  const L = label(m), id = L.id, side = (p, s) => { for (let t = 2; t < 10; t++) for (const o of [0, -2, 2, -5, 5]) { const k = id[Math.round(p.y + p.c.ny * t * s + p.c.cy * o) * G + Math.round(p.x + p.c.nx * t * s + p.c.cx * o)]; if (k) return k; } return 0; };
  for (const p of used) { p.a = side(p, 1); p.b = side(p, -1); }
  const links = used.filter(p => p.a && p.b && p.a !== p.b); let root = 1; for (let i = 2; i < L.size.length; i++) if (L.size[i] > L.size[root]) root = i;
  const parts = [{ id: root, up: -1, joint: null }]; for (let q = 0; q < parts.length; q++) for (const l of links) { const o = l.a === parts[q].id ? l.b : l.b === parts[q].id ? l.a : 0; if (o && !parts.some(p => p.id === o)) parts.push({ id: o, up: q, joint: l }); }
  // Cells on a cut, and slivers beside one, go to whichever piece touches them first.
  const ok = new Set(parts.map(p => p.id)), queue = []; for (let i = 0; i < id.length; i++) { if (id[i] && !ok.has(id[i])) id[i] = 0; if (id[i]) queue.push(i); }
  for (let q = 0; q < queue.length; q++) for (const n of [1, -1, G, -G]) { const j = queue[q] + n; if (body[j] && !id[j]) { id[j] = id[queue[q]]; queue.push(j); } }
  for (const p of parts) p.mask = mask(i => id[i] === p.id);
  return parts;
}
function shaveStubs(parts) {
  // A cut a little way out along a limb leaves a stub on the bigger piece. Give the stub to the limb.
  for (const p of parts) if (p.up >= 0) {
    const up = parts[p.up], host = up.mask, R = p.joint.r * 1.3 + 2; up.d ||= edt(host); up.deep ||= up.d.reduce((a, b) => a > b ? a : b); if (R > up.deep * .75) continue;
    const open = grow(mask(i => up.d[i] > R), R + 1), stub = new Uint8Array(G * G), { x, y } = p.joint, far = 3 * R; let any = 0;
    for (let j = Math.max(0, y - far | 0); j < Math.min(G, y + far); j++) for (let i = Math.max(0, x - far | 0); i < Math.min(G, x + far); i++) { const k = j * G + i; if (host[k] && !open[k]) { stub[k] = 1; any++; } }
    if (!any) continue; const S = label(stub), near = new Set(); for (let t = -4; t <= 4; t++) for (let o = -1; o <= 1; o += .2) { const k = Math.round(y + p.joint.c.ny * t + p.joint.c.cy * o * p.joint.r) * G + Math.round(x + p.joint.c.nx * t + p.joint.c.cx * o * p.joint.r); if (S.id[k]) near.add(S.id[k]); }
    for (let k = 0; k < host.length; k++) if (near.has(S.id[k]) && S.id[k]) { host[k] = 0; p.mask[k] = 1; }
    up.d = null; p.d = null;
  }
}

// The middle line of a piece and how wide it is all the way along.
// Gives points { x, y, r } from the start (tip, or top) to the end (joint, or bottom).
function measure(mask, joint) {
  const d = edt(mask), cells = []; let deep = 0, cx = 0, cy = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) { cells.push(i); if (d[i] > deep) deep = d[i]; cx += i % G; cy += i / G | 0; }
  cx /= cells.length; cy /= cells.length;
  const walk = from => { // distance to every cell, staying inside the piece
    const D = new Float32Array(G * G).fill(-1), buckets = [from.slice()]; for (const i of from) D[i] = 0; const N = [[1, 5], [-1, 5], [G, 5], [-G, 5], [G + 1, 7], [G - 1, 7], [1 - G, 7], [-G - 1, 7]]; let far = from[0];
    for (let c = 0; c < buckets.length; c++) for (const i of buckets[c] || []) { if (D[i] !== c) continue; far = i; for (const [n, w] of N) { const j = i + n; if (mask[j] && (D[j] < 0 || D[j] > c + w)) { D[j] = c + w; (buckets[c + w] ||= []).push(j); } } }
    return { D, far, L: D[far] / 5 };
  };
  const start = joint ? cells.reduce((a, i) => { const q = Math.hypot(i % G - joint.x, (i / G | 0) - joint.y); return q < a[0] ? [q, i] : a; }, [1e9, 0])[1] : 0;
  const mouth = joint ? cells.filter(i => Math.hypot(i % G - joint.x, (i / G | 0) - joint.y) < Math.max(3, joint.r * .7)) : [];
  let line; const first = joint ? walk(mouth.length ? mouth : [start]) : walk([walk([cells[0]]).far]), slim = first.L / (2 * deep), bendy = joint ? 1.75 : 2.3;
  if (slim > bendy) { // long pieces follow their own bend
    const W = first, n = Math.max(4, Math.min(26, Math.round(W.L / Math.max(14, deep * .8)))), sum = Array.from({ length: n }, () => [0, 0, 0]);
    for (const i of cells) { if (W.D[i] < 0) continue; const b = sum[Math.min(n - 1, Math.floor(W.D[i] / 5 / W.L * n))]; b[0] += i % G; b[1] += i / G | 0; b[2]++; }
    line = sum.filter(b => b[2]).map(b => [b[0] / b[2], b[1] / b[2]]); for (let k = 0; k < 2; k++) line = line.map((p, i) => i && i < line.length - 1 ? [0, 1].map(q => (line[i - 1][q] + 2 * p[q] + line[i + 1][q]) / 4) : p);
    if (joint) line = line.reverse(); else if (Math.abs(line[0][1] - line[line.length - 1][1]) > 40 ? line[0][1] > line[line.length - 1][1] : line[0][0] > line[line.length - 1][0]) line.reverse();
  } else { // blobs get a straight line through the middle
    let dx, dy;
    if (joint) { dx = joint.x - cx; dy = joint.y - cy; const q = Math.hypot(dx, dy); if (q < deep * .35) { dx = 0; dy = 1; } }
    else { let a = 0, b = 0, c = 0; for (const i of cells) { const x = i % G - cx, y = (i / G | 0) - cy; a += x * x; b += x * y; c += y * y; } const t = .5 * Math.atan2(2 * b, a - c), l1 = (a + c) / 2 + Math.hypot((a - c) / 2, b), l2 = a + c - l1; dx = Math.cos(t); dy = Math.sin(t);
      if (l1 < 1.35 * l2) { dx = 0; dy = 1; } else if (Math.abs(dx) < .4) { dx = 0; dy = 1; } else if (Math.abs(dy) < .3) { dx = 1; dy = 0; } if (dy < -.3 || dx < 0 && Math.abs(dy) <= .3) { dx = -dx; dy = -dy; } }
    const q = Math.hypot(dx, dy); dx /= q; dy /= q; line = [[cx - dx * 4, cy - dy * 4], [cx, cy], [cx + dx * 4, cy + dy * 4]];
  }
  // Stretch both ends to the edge of the piece, then even the points out.
  const inside = p => mask[Math.round(p[1]) * G + Math.round(p[0])], stretch = (a, b) => { const q = len(a, b) || 1, u = [(b[0] - a[0]) / q, (b[1] - a[1]) / q]; let p = b; for (let k = 0; k < 900; k++) { const n = [p[0] + u[0], p[1] + u[1]]; if (!inside(n)) break; p = n; } return p; };
  const back = Math.min(3, line.length - 1); line = [stretch(line[back], line[0]), ...line, stretch(line[line.length - 1 - back], line[line.length - 1])];
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + len(line[i], line[i - 1])); const total = cum[cum.length - 1], n = Math.max(8, Math.round(total / 2)), pts = [];
  for (let i = 0, k = 0; i <= n; i++) { const s = total * i / n; while (k < line.length - 2 && cum[k + 1] < s) k++; const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); pts.push({ x: line[k][0] + (line[k + 1][0] - line[k][0]) * t, y: line[k][1] + (line[k + 1][1] - line[k][1]) * t }); }
  // Width: how much of the piece lies on the line square to the middle.
  const W = 9, straight = slim <= bendy, reach = 2.4 * deep; for (let i = 0; i <= n; i++) { const a = pts[Math.max(0, i - W)], b = pts[Math.min(n, i + W)], q = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / q, ny = (b.x - a.x) / q, p = pts[i]; let c = 0, m = 0;
    if (straight) for (let t = -G; t < G; t++) { const u = Math.round(p.x + nx * t), v = Math.round(p.y + ny * t); if (u >= 0 && v >= 0 && u < G && v < G && mask[v * G + u]) { c++; m += t; } }
    else for (const s of [1, -1]) for (let t = s > 0 ? 0 : 1; t < reach; t++) { const u = Math.round(p.x + nx * t * s), v = Math.round(p.y + ny * t * s); if (!(u >= 0 && v >= 0 && u < G && v < G && mask[v * G + u])) break; c++; m += t * s; }
    p.r = c / 2; p.off = c ? m / c : 0; p.nx = nx; p.ny = ny; }
  if (!straight) { const off = pts.map(p => p.off); pts.forEach((p, i) => { let s = 0, q = 0; for (let k = -6; k <= 6; k++) if (off[i + k] !== undefined) { s += off[i + k]; q++; } p.x += p.nx * s / q * .8; p.y += p.ny * s / q * .8; }); }
  const r = pts.map(p => p.r); pts.forEach((p, i) => { const k = Math.min(3, i, n - i); let s = 0; for (let j = -k; j <= k; j++) s += r[i + j]; p.r = s / (2 * k + 1); });
  if (joint) { const e = pts.length - 1, step = total / n, m = Math.max(0, Math.round(e - 1.2 * joint.r / step)), keep = Math.min(joint.r, pts[m].r); for (let i = m; i <= e; i++) pts[i].r = Math.max(pts[i].r, keep); } // a slanted cut must not pinch the open end shut
  let s = 0; pts.forEach((p, i) => { if (i) s += len([p.x, p.y], [pts[i - 1].x, pts[i - 1].y]); p.s = s; });
  return { pts, L: s, slim, deep };
}

// Eyes, buttons and mouths: pen marks inside the body that do not touch its edge.
function details(pen, body, size) {
  const rim = new Uint8Array(G * G), d = edt(body), L = label(pen, true), touch = new Set(); for (let i = 0; i < pen.length; i++) if (L.id[i] && d[i] < 5) touch.add(L.id[i]);
  const m = mask(i => pen[i] && !touch.has(L.id[i])), F = label(filled(m), true), boxes = Array.from(F.size, () => [G, G, 0, 0]), ink = new Array(F.size.length).fill(0);
  for (let i = 0; i < m.length; i++) if (F.id[i]) { const b = boxes[F.id[i]], x = i % G, y = i / G | 0; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); ink[F.id[i]] += m[i]; }
  const out = []; for (let k = 1; k < F.size.length; k++) {
    const [x0, y0, x1, y1] = boxes[k], w = x1 - x0 + 1, h = y1 - y0 + 1, big = Math.max(w, h), full = F.size[k] / (w * h); if (F.size[k] < 14) continue;
    if (big < .15 * size && Math.min(w, h) > .5 * big && full > .5) out.push({ kind: 'eye', x: (x0 + x1) / 2, y: (y0 + y1) / 2, d: Math.min(Math.sqrt(F.size[k] * 1.27), big) });
    else out.push(...lines(m, F.id, k).map(p => ({ kind: 'line', path: p, x: p[p.length >> 1][0], y: p[p.length >> 1][1] })));
  }
  return out;
}
function lines(m, id, k) { // a mark as a few strokes, one cell wide
  const t = thin(mask(i => m[i] && id[i] === k)), N = [1, -1, G, -G, G + 1, G - 1, 1 - G, -G - 1], left = new Set(); for (let i = 0; i < t.length; i++) if (t[i]) left.add(i); const out = [], deg = i => N.filter(n => left.has(i + n)).length;
  while (left.size) { let s = -1; for (const i of left) if (deg(i) === 1) { s = i; break; } if (s < 0) s = left.values().next().value; const p = []; while (s >= 0) { p.push(xy(s)); left.delete(s); const n = N.map(k => s + k).filter(k => left.has(k)); s = n.length ? n[0] : -1; } if (p.length > 9) out.push(p.filter((_, i) => i % 5 === 0 || i === p.length - 1)); }
  return out;
}

// pen: mask of thin lines. paint: 0 for bare paper, or 1 + the number of a yarn colour.
export function findParts(pen, paint) {
  const sil = silhouette(mask(i => pen[i] || paint[i]), MM); if (!sil || area(sil.body) < 600) return null;
  // Painted patches are part of the body even where the outline has a gap.
  const body = openLoops(biggest(filled(sil.body)), MM), size = span(body); let cuts = findCuts(body), parts;
  for (let turn = 0; turn < 3; turn++) { // undo cuts that leave crumbs
    parts = cutUp(body, cuts); const bad = parts.filter(p => p.up >= 0 && area(p.mask) < .0022 * size * size); if (!bad.length) break; cuts = cuts.filter(c => !bad.some(p => len(c, [p.joint.x, p.joint.y]) < p.joint.r + 4));
  }
  shaveStubs(parts); parts.forEach(p => { p.d = null; Object.assign(p, measure(p.mask, p.joint)); p.area = area(p.mask); });
  const marks = details(pen, body, size); for (const m of marks) { const i = Math.round(m.y) * G + Math.round(m.x); m.part = Math.max(0, parts.findIndex(p => p.mask[i])); }
  name(parts, marks); return { body, parts, marks, size, box: box4(body), paint };
}

// Guess what each piece is, from where it sits. These are only labels, and the page lets you change them.
function name(parts, marks) {
  const eyes = parts.map((_, k) => marks.filter(m => m.part === k && m.kind === 'eye').length), root = parts[0], mid = p => p.pts[p.pts.length >> 1]; let head = -1;
  const kids = k => parts.filter(p => p.up === k), big = kids(0).filter(p => p.area > .16 * root.area).sort((a, b) => b.area - a.area);
  const faced = eyes.indexOf(Math.max(...eyes)); if (eyes[faced] && (faced === 0 || parts[faced].area > .1 * root.area)) head = faced; else { const top = big.filter(p => p.joint.y < mid(root).y).sort((a, b) => b.area / 2 - a.area / 2)[0]; if (top) head = parts.indexOf(top); }
  let bodyK = 0; if (head === 0 && big.length && big[0].slim < 2.6 && mid(big[0]).y > mid(root).y - 10) bodyK = parts.indexOf(big[0]);
  const base = []; parts.forEach((p, k) => {
    if (k === bodyK) return base[k] = 'Body'; if (k === head) return base[k] = 'Head'; if (k === 0) return base[k] = 'Body';
    const h = parts[p.up], tip = p.pts[0], dx = tip.x - p.joint.x, dy = tip.y - p.joint.y, q = Math.hypot(dx, dy) || 1, flat = Math.abs(h.pts[0].x - h.pts[h.pts.length - 1].x) > h.L * .7, onHead = p.up === head && head !== bodyK; let b = 0; h.pts.forEach((o, i) => { if (len([o.x, o.y], [p.joint.x, p.joint.y]) < len([h.pts[b].x, h.pts[b].y], [p.joint.x, p.joint.y])) b = i; }); const f = b / (h.pts.length - 1), blob = p.up === bodyK && !flat;
    if (onHead && dy < .45 * q) return base[k] = 'Ear'; if (blob && f > .2 && f < .74) return base[k] = 'Arm'; if (blob && f >= .74 && dy > .2 * q) return base[k] = 'Leg'; if (p.up === head && head === bodyK && dy < -.5 * q) return base[k] = 'Ear'; if (onHead) return base[k] = 'Snout';
    if (h.up >= 0 && p.up !== head && p.up !== bodyK) return base[k] = 'Tip'; if (flat && dy < .45 * q || h.pts && p.slim > 2.2 && dy < .2 * q && flat) return base[k] = 'Tail'; if (dy > .62 * q) return base[k] = 'Leg'; if (dy < -.85 * q) return base[k] = 'Top'; return base[k] = 'Arm';
  });
  parts.forEach((p, k) => { p.base = base[k]; const same = parts.filter((_, i) => base[i] === base[k]); if (same.length === 1) return p.name = base[k]; const x = q => mid(q).x, order = same.sort((a, b) => x(a) - x(b)), i = order.indexOf(p); p.name = same.length === 2 ? `${i ? 'Right' : 'Left'} ${base[k].toLowerCase()}` : `${base[k]} ${i + 1}`; });
}
