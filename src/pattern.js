// pattern.js  Turns measured pieces into rounds of single crochet, and writes them the way crocheters do.
import { G } from './shape.js';

export const YARNS = [['Cream', '#f6ead2'], ['Mustard', '#f2b21b'], ['Tangerine', '#f47a1f'], ['Tomato', '#dd3b2e'], ['Bubblegum', '#f58db4'], ['Lilac', '#b597e6'], ['Grape', '#6f3f9e'], ['Sky', '#79c3ea'], ['Denim', '#2f5fae'], ['Mint', '#8fd6b4'], ['Moss', '#5f9139'], ['Chocolate', '#7a4a2c'], ['Grey', '#a7a9ad'], ['Charcoal', '#3b3a40']];
export const WEIGHTS = { dk: ['DK (3)', 4.6, '2.5 to 3 mm'], worsted: ['Worsted or aran (4)', 5.6, '3 to 3.5 mm'], chunky: ['Chunky (5)', 7.5, '4 to 5 mm'] }; // typical stitch width in mm when worked tight
const TAU = Math.PI * 2;

// A tight single crochet is treated as a square, `w` wide and `w` tall. So a round of n stitches has radius n w / 2 pi,
// and one round moves w along the surface. The widths come from the drawing; this picks whole numbers of stitches to match.
export function countRounds(pts, w, closed, flat) {
  // Walk along the outside edge: across the start, down the side, and (if closed) back in at the end.
  const edge = [[0, 0]]; for (const p of pts) edge.push([p.s, flat ? p.r * 4 / TAU : p.r]); const last = pts[pts.length - 1]; if (closed) edge.push([last.s, 0]);
  const cum = [0]; for (let i = 1; i < edge.length; i++) cum.push(cum[i - 1] + Math.hypot(edge[i][0] - edge[i - 1][0], edge[i][1] - edge[i - 1][1]));
  const total = cum[cum.length - 1], K = Math.max(closed ? 4 : 3, Math.round(total / w) - (closed ? 1 : 0)), want = [], at = [];
  for (let k = 1, i = 0; k <= K; k++) { const s = Math.min(total, closed ? k * total / (K + 1) : k * total / K); while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / (cum[i + 1] - cum[i] || 1); want.push(Math.max(4, TAU * (edge[i][1] + (edge[i + 1][1] - edge[i][1]) * t) / w)); at.push(edge[i][0] + (edge[i + 1][0] - edge[i][0]) * t); }
  // Choose the counts all at once: close to the drawing, but preferring rounds that are easy to remember.
  let layer = new Map([[6, { c: 0, up: null, n: 6, turn: 0 }], [4, { c: K > 4 && want[1] < 8.5 ? -.4 : 9, up: null, n: 4, turn: 0 }]]); const cost = (n, t) => ((n - t) / (.9 + .055 * t)) ** 2;
  for (let k = 1; k < K; k++) { const t = want[k], next = new Map();
    for (let n = Math.max(4, Math.floor(t * .85 - 2)); n <= Math.ceil(t * 1.15 + 2); n++) for (const p of layer.values()) {
      if (n > 2 * p.n || n < Math.ceil(p.n / 2)) continue; const d = n - p.n, a = Math.abs(d), clean = !d ? 0 : (a === 1 ? .2 : 0) + (Math.max(n, p.n) % a === 0 ? .12 : .75) + (a > 7 ? .15 * (a - 7) : 0), turn = Math.sign(d) || p.turn, wob = d && p.turn && Math.sign(d) !== p.turn ? .5 : 0;
      const c = p.c + cost(n, t) + clean + wob + (n % 6 ? n % 3 ? .2 : .1 : 0) + (closed && k === K - 1 && n !== 6 ? 40 : 0), key = n * 4 + turn + 1; if (!next.has(key) || next.get(key).c > c) next.set(key, { c, up: p, n, turn });
    }
    if (!next.size) for (const p of layer.values()) { const n = Math.round(Math.max(Math.ceil(p.n / 2), Math.min(2 * p.n, t))), key = n * 4 + 1; const c = p.c + cost(n, t); if (!next.has(key) || next.get(key).c > c) next.set(key, { c, up: p, n, turn: 0 }); }
    layer = next; }
  let b = [...layer.values()].reduce((a, q) => q.c < a.c ? q : a); const counts = []; while (b) { counts.unshift(b.n); b = b.up; }
  return { counts, at, want };
}

// One round as a list of steps, with the increases or decreases spread evenly. Every other round starts half a step in,
// so they do not stack up into corners.
export function spread(prev, n, stagger) {
  const d = Math.abs(n - prev), op = n > prev ? 'inc' : 'dec', plain = prev - d * (op === 'inc' ? 1 : 2), out = [], put = (o, k) => { if (!k) return; const l = out[out.length - 1]; if (l && l[0] === o && o === 'sc') l[1] += k; else out.push([o, k]); };
  if (!d) return [['sc', prev]];
  const g = Array.from({ length: d }, (_, i) => Math.floor((i + 1) * plain / d) - Math.floor(i * plain / d)), half = stagger ? g[0] >> 1 : 0;
  g.forEach((q, i) => { put('sc', i ? q : q - half); put(op, 1); }); put('sc', half); return out;
}
// Write the steps: "sc 2, inc, (sc 5, inc) x 5, sc 3".
export function write(steps) {
  if (steps.length === 1) return steps[0][0] === 'sc' ? 'sc in each stitch' : steps[0][0];
  const u = []; for (let i = 0; i < steps.length; i++) { const [o, k] = steps[i]; if (o === 'sc' && steps[i + 1]) { u.push(`sc ${k}, ${steps[i + 1][0]}`); i++; } else u.push(o === 'sc' ? `sc ${k}` : o); }
  const out = []; for (let i = 0; i < u.length;) { let j = i; while (u[j] === u[i]) j++; const c = j - i; out.push(c === 1 ? u[i] : /,/.test(u[i]) ? `(${u[i]}) × ${c}` : `${u[i]} × ${c}`); i = j; }
  return out.join(', ');
}

// Which way on the drawing is a spot from the middle line?
const way = (o, t) => { const x = o.nx * t, y = o.ny * t; return Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'below' : 'above'; };
const pretty = (a, b) => a === b ? `round ${a}` : `rounds ${a} to ${b}`;
const SIZES = [6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24];

// The whole pattern. opts: height in mm, w = stitch width in mm, yarn = main colour, flat = {piece: true}, skip = {piece: true}, names, pairs.
export function makePattern(found, opts) {
  const { height, w, main = 0, flat = {}, skip = {}, names = {}, pairs = true } = opts, mm = height / (found.box[3] - found.box[1] + 1), drop = k => k > 0 && (skip[k] || drop(found.parts[k].up));
  const all = found.parts.map((p, k) => {
    if (drop(k)) return null;
    const closed = k === 0, isFlat = k > 0 && (flat[k] ?? p.base === 'Ear'), pts = p.pts.map(q => ({ ...q, s: q.s * mm, r: q.r * mm }));
    return { k, up: p.up, base: p.base, name: names[k] || p.name, closed, flat: isFlat, pts, mm, area: p.area };
  });
  // Drawings are lopsided. Two arms that nearly match become one instruction, worked twice.
  if (pairs) { const done = new Set(); for (const a of all) if (a && a.k && !done.has(a.k)) for (const b of all) if (b && b.k > a.k && !done.has(b.k) && b.up === a.up && b.base === a.base && b.flat === a.flat && !(a.twin >= 0)) {
    const L = q => q.pts[q.pts.length - 1].s, R = q => Math.max(...q.pts.map(p => p.r)), near = (x, y) => Math.abs(x - y) < .34 * Math.max(x, y); if (!near(L(a), L(b)) || !near(R(a), R(b)) && Math.abs(R(a) - R(b)) > w) continue;
    const LL = (L(a) + L(b)) / 2, N = 60, get = (q, t) => { const i = Math.round(t * (q.pts.length - 1)); return q.pts[i].r; }, prof = Array.from({ length: N + 1 }, (_, i) => ({ s: LL * i / N, r: (get(a, i / N) + get(b, i / N)) / 2 })); a.prof = b.prof = prof; b.twin = a.k; a.twin = b.k; done.add(a.k); done.add(b.k); break; } }
  for (const p of all) if (p) {
    const src = p.prof || p.pts, { counts, at } = countRounds(src, w, p.closed, p.flat); p.L = src[src.length - 1].s; let turns = 0;
    const lead = p.prof && p.twin < p.k ? all[p.twin] : null, q = found.parts[p.k];
    p.rounds = counts.map((n, i) => { const steps = i ? spread(counts[i - 1], n, counts[i - 1] !== n && turns++ % 2 === 1) : null; return { n, at: at[i], steps, text: steps ? write(steps) : `${n} sc in a magic ring` }; });
    // Colour: each round gets the colour painted most over its strip of the drawing.
    const S = p.pts.length - 1, votes = p.rounds.map(() => new Map()); let from = 0;
    p.rounds.forEach((r, i) => { const a = from, b = r.at; from = b; const V = votes[i]; for (let s = a; s <= b + 1e-6; s += Math.max((b - a) / 5, .4)) { const o = q.pts[Math.min(S, Math.round(s / p.L * S))]; for (let t = -.85; t <= .86; t += .1) { const x = Math.round(o.x + o.nx * o.r * t), y = Math.round(o.y + o.ny * o.r * t); if (x < 0 || y < 0 || x >= G || y >= G || !q.mask[y * G + x]) continue; const c = found.paint[y * G + x]; const y0 = c ? c - 1 : main; V.set(y0, (V.get(y0) || 0) + 1); } } });
    votes.forEach((V, i) => { let best = i ? p.rounds[i - 1].yarn : main, m = i ? (V.get(best) || 0) * 1.25 : 0; for (const [c, n] of V) if (n > m) { m = n; best = c; } p.rounds[i].yarn = best; });
    if (lead && lead.rounds.length === p.rounds.length) p.rounds.forEach((r, i) => { r.yarn = lead.rounds[i].yarn; });
    p.stitches = counts.reduce((a, b) => a + b);
  }
  const parts = all.filter(Boolean), by = k => all[k];
  // Where a spot on the drawing lands on a piece: which round, and how many stitches from the centre of the front.
  const place = (k, x, y) => { const q = found.parts[k], p = by(k); let b = 0, bd = 1e9; q.pts.forEach((o, i) => { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; b = i; } });
    // square to the middle line, not just the nearest point on it
    for (let turn = 0; turn < 3; turn++) { const o = q.pts[b], tx = o.ny, ty = -o.nx, along = (x - o.x) * tx + (y - o.y) * ty; b = Math.max(0, Math.min(q.pts.length - 1, b + Math.round(along / (q.L / (q.pts.length - 1))))); }
    const o = q.pts[b], t = (x - o.x) * o.nx + (y - o.y) * o.ny, s = o.s / q.L * p.L; let r = 0; while (r < p.rounds.length - 1 && p.rounds[r].at < s) r++; const angle = Math.asin(Math.max(-1, Math.min(1, t / (o.r || 1))));
    return { k, s, round: r + 1, angle, off: Math.round(angle / TAU * p.rounds[r].n), way: way(o, t) }; };
  const marks = found.marks.filter(m => by(m.part)).map(m => { const o = { ...m, ...place(m.part, m.x, m.y) }; if (m.kind === 'eye') { const d = m.d * mm; o.mm = SIZES.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a); } else o.spots = m.path.map(p => place(m.part, p[0], p[1])); return o; });
  for (const p of parts) if (p.k) { const j = found.parts[p.k].joint, h = by(p.up), q = place(p.up, j.x, j.y), half = p.rounds[p.rounds.length - 1].n * w / TAU; p.joint = q; const R = s => { let r = 0; while (r < h.rounds.length - 1 && h.rounds[r].at < s) r++; return r + 1; }; p.on = [R(q.s - half * .8), R(q.s + half * .8)]; }
  // Four legs in a row would fall over, so legs under a long body go alternately to the front and the back.
  for (const h of parts) { const legs = parts.filter(p => p.k && p.up === h.k && p.base === 'Leg'), f = found.parts[h.k].pts, lying = Math.abs(f[0].x - f[f.length - 1].x) > .7 * found.parts[h.k].L; if (lying && legs.length > 2) legs.sort((a, b) => found.parts[a.k].joint.x - found.parts[b.k].joint.x).forEach((p, i) => { p.depth = i % 2 ? -1 : 1; }); }
  const yarn = new Map(); for (const p of parts) for (const r of p.rounds) yarn.set(r.yarn, (yarn.get(r.yarn) || 0) + r.n);
  return { parts, marks, w, mm, height, yarn, stitches: parts.reduce((a, p) => a + p.stitches, 0), found };
}

// Rounds as lines of text. Repeats of the same plain round are joined up.
export function lines(p) {
  const out = []; let last = null;
  p.rounds.forEach((r, i) => {
    const swap = i > 0 && r.yarn !== p.rounds[i - 1].yarn; if (last && !swap && r.steps && r.steps.length === 1 && last.plain && last.n === r.n) { last.to = i + 1; return; }
    last = { from: i + 1, to: i + 1, n: r.n, yarn: r.yarn, swap: swap || i === 0, text: r.text, plain: !!(r.steps && r.steps.length === 1) }; out.push(last);
  });
  return out;
}

// Sewing up and the face, in words.
export function finishing(P) {
  const out = [], name = k => P.parts.find(p => p.k === k).name.toLowerCase(), done = new Set();
  for (const p of P.parts) { const M = P.marks.filter(m => m.part === p.k), eyes = M.filter(m => m.kind === 'eye'), used = new Set();
    const side = q => q.off === 0 ? 'on the centre front' : `${Math.abs(q.off)} ${Math.abs(q.off) === 1 ? 'stitch' : 'stitches'} ${/t$/.test(q.way) ? 'to the ' + q.way + ' of' : q.way} the centre front`;
    for (const a of eyes) { if (used.has(a)) continue; used.add(a); const b = eyes.find(e => !used.has(e) && Math.abs(e.round - a.round) <= 1 && Math.abs(e.mm - a.mm) <= 3 && e.off * a.off <= 0 && Math.abs(e.angle + a.angle) < .5);
      if (b) { used.add(b); out.push(`${p.name}: put two ${Math.max(a.mm, b.mm)} mm eyes between rounds ${Math.min(a.round, b.round)} and ${Math.min(a.round, b.round) + 1}, ${Math.max(2, Math.abs(a.off - b.off))} stitches apart, before you stuff it.`); }
      else out.push(`${p.name}: put one ${a.mm} mm eye or button at round ${a.round}, ${side(a)}.`); }
    for (const m of M) if (m.kind === 'line') { const a = m.spots[0], b = m.spots[m.spots.length - 1], c = m.spots[m.spots.length >> 1]; out.push(`${p.name}: sew the drawn line with dark yarn, from round ${a.round} (${side(a)}) through round ${c.round} (${side(c)}) to round ${b.round} (${side(b)}).`); } }
  for (const p of P.parts) if (p.k) { const h = P.parts.find(q => q.k === p.up), N = h.rounds.length, [a, b] = p.on, q = p.joint, end = h.closed && b >= N - 1, start = a <= 2, turn = Math.abs(q.angle) / TAU * 4;
    const spot = start && turn < .75 ? `over the start of the ${name(h.k)}` : end && turn < .75 ? `over the last rounds of the ${name(h.k)}` : `to the ${{ above: 'top', below: 'underside' }[q.way] || q.way + ' side'} of the ${name(h.k)}, over ${pretty(a, b)}`;
    out.push(`${p.name}: ${p.flat ? 'press flat, then sew' : 'sew'} the open end ${spot}${p.depth ? `, a little towards the ${p.depth > 0 ? 'front' : 'back'}` : ''}.`); }
  return out;
}
