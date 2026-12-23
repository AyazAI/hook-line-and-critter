import WORKER from 'worker-code';
import { G, stamp } from './shape.js';
import { YARNS, WEIGHTS, makePattern, lines, finishing } from './pattern.js';
import { checkPiece } from './check.js';
import { Toy, Stage, ease, clamp } from './toy.js';
import { SAMPLES } from './samples.js';
import { readPhoto } from './photo.js';

const $ = s => document.querySelector(s), el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
const layer = () => { const c = document.createElement('canvas'); c.width = c.height = G; return c.getContext('2d', { willReadFrequently: true }); };
const pen = layer(), paint = layer(), RGB = YARNS.map(y => [1, 3, 5].map(i => parseInt(y[1].slice(i, i + 2), 16))), INK = '#2b2333';
let tool = 'pen', yarn = 3, undo = [], found = null, P = null, toy = null, main = 1, flat = {}, skip = {}, names = {}, stage, anim = null, here = null, job = 0, busy = false, auto = 0, seen = false;

// ---- drawing
const paper = $('#sheet2d').getContext('2d'), grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(255,253,247,${.1 + r() * .5})`; x.fillRect(r() * 160, r() * 160, 1 + r() * 2.4, 1 + r() * 1.6); } return c; })(), tmp = layer();
function show() { paper.clearRect(0, 0, G, G); tmp.globalCompositeOperation = 'copy'; tmp.drawImage(paint.canvas, 0, 0); tmp.globalCompositeOperation = 'source-atop'; tmp.fillStyle = tmp.createPattern(grain, 'repeat'); tmp.fillRect(0, 0, G, G); paper.drawImage(tmp.canvas, 0, 0); paper.drawImage(pen.canvas, 0, 0); }
function keepUndo() { undo.push([pen.getImageData(0, 0, G, G), paint.getImageData(0, 0, G, G)]); if (undo.length > 14) undo.shift(); $('#bUndo').disabled = false; }
function stroke(x, pts, w, c) { x.strokeStyle = x.fillStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); if (pts.length === 1) { x.arc(...pts[0], w / 2, 0, 7); x.fill(); return; } pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); }
const rub = pts => { for (const x of [pen, paint]) { x.globalCompositeOperation = 'destination-out'; stroke(x, pts, 34, '#000'); x.globalCompositeOperation = 'source-over'; } };
const crayon = pts => { stroke(paint, pts, 36, YARNS[yarn][1]); };
function grids() {
  const a = pen.getImageData(0, 0, G, G).data, b = paint.getImageData(0, 0, G, G).data, p = new Uint8Array(G * G), q = new Uint8Array(G * G); let last = -1, lk = 0;
  for (let i = 0; i < G * G; i++) { if (a[i * 4 + 3] > 110) p[i] = 1; if (b[i * 4 + 3] > 128) { const v = b[i * 4] << 16 | b[i * 4 + 1] << 8 | b[i * 4 + 2]; if (v !== last) { last = v; let d = 1e9; RGB.forEach((c, k) => { const e = (c[0] - b[i * 4]) ** 2 + (c[1] - b[i * 4 + 1]) ** 2 + (c[2] - b[i * 4 + 2]) ** 2; if (e < d) { d = e; lk = k; } }); } q[i] = lk + 1; } }
  return [p, q];
}
function fill(x, y) { // pour colour into a closed area, or over a painted one
  const [p] = grids(), s = Math.round(y) * G + Math.round(x), hit = new Uint8Array(G * G), Q = [s]; if (p[s]) return say('Tap inside a shape, not on a line.'); hit[s] = 1;
  while (Q.length) { const i = Q.pop(), u = i % G; if (!u || u === G - 1 || i < G || i >= G * (G - 1)) return say('That shape has a gap, so the colour would run out. Close it, or use the crayon.'); for (const j of [i - 1, i + 1, i - G, i + G]) if (!hit[j] && !p[j]) { hit[j] = 1; Q.push(j); } }
  keepUndo(); const d = paint.getImageData(0, 0, G, G), c = RGB[yarn]; for (let i = 0; i < G * G; i++) if (hit[i] || hit[i - 2] || hit[i + 2] || hit[i - 2 * G] || hit[i + 2 * G]) d.data.set([...c, 255], i * 4); paint.putImageData(d, 0, 0); show(); changed();
}
let live = null; const cv = $('#sheet2d'), spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * G, (e.clientY - r.top) / r.height * G].map(v => clamp(v, 3, G - 4)); };
cv.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const p = spot(e); if (tool === 'fill') return fill(...p); cv.setPointerCapture(e.pointerId); keepUndo(); live = [p]; mark([p]); });
cv.addEventListener('pointermove', e => { if (!live) return; for (const q of e.getCoalescedEvents?.() || [e]) { const p = spot(q), l = live[live.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 2.5) continue; live.push(p); mark([l, p]); } });
const lift = () => { if (live) { live = null; changed(); } }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
function mark(pts) { if (tool === 'pen') stroke(pen, pts, 9, INK); else if (tool === 'crayon') crayon(pts); else rub(pts); show(); }
const TOOLS = { pen: '#tPen', crayon: '#tCrayon', fill: '#tFill', rub: '#tRub' }; function setTool(t) { tool = t; for (const k in TOOLS) $(TOOLS[k]).setAttribute('aria-pressed', k === t); } for (const k in TOOLS) $(TOOLS[k]).onclick = () => setTool(k);
YARNS.forEach(([n, c], i) => { $('#yarns').append(el('button', { title: n, ariaLabel: n, style: `background:${c}`, onclick: () => { pickYarn(i); if (tool !== 'crayon' && tool !== 'fill') setTool('crayon'); } })); $('#sMain').append(el('option', { value: i, textContent: n })); });
function pickYarn(i) { yarn = i; [...$('#yarns').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); } pickYarn(3);
$('#bUndo').onclick = () => { const u = undo.pop(); if (!u) return; pen.putImageData(u[0], 0, 0); paint.putImageData(u[1], 0, 0); $('#bUndo').disabled = !undo.length; show(); changed(); }; $('#bUndo').disabled = true;
function wipe() { pen.clearRect(0, 0, G, G); paint.clearRect(0, 0, G, G); flat = {}; skip = {}; names = {}; }
$('#bClear').onclick = () => { keepUndo(); wipe(); show(); setTool('pen'); clearTimeout(auto); job++; say('Draw a creature. Close the outline, and leave gaps between arms and body.'); };
for (const k in SAMPLES) $('#samples').append(el('button', { textContent: k, onclick: () => { keepUndo(); load(k); } }));
function load(k) { const s = SAMPLES[k]; wipe(); s.pen().forEach(p => stroke(pen, p, 9, INK)); for (const [y, ...c] of s.crayon) { const pts = []; for (let i = 0; i < c.length; i += 2) pts.push([c[i], c[i + 1]]); stroke(paint, pts, 40, YARNS[y][1]); } main = s.main; $('#sMain').value = main; $('#title').value = k; show(); return compute(true); }
$('#bPhoto').onclick = () => $('#fPhoto').click();
$('#fPhoto').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const r = readPhoto(await createImageBitmap(f), RGB); if (!r) return say('I couldn’t find a drawing in that photo. Try dark lines on plain paper.'); keepUndo(); wipe(); const a = pen.createImageData(G, G), b = pen.createImageData(G, G); for (let i = 0; i < G * G; i++) { if (r.pen[i]) a.data.set([43, 35, 51, 255], i * 4); if (r.paint[i]) b.data.set([...RGB[r.paint[i] - 1], 255], i * 4); } pen.putImageData(a, 0, 0); paint.putImageData(b, 0, 0); show(); $('#title').value = 'My critter'; await compute(true); } catch { say('I couldn’t open that picture. Try a JPG or a PNG.'); } };

// ---- from drawing to pattern
const worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }))), waiting = new Map(); worker.onmessage = e => { waiting.get(e.data.id)?.(e.data.found); waiting.delete(e.data.id); };
function changed() { clearTimeout(auto); auto = setTimeout(() => compute(false), 700); }
async function compute(fresh) {
  clearTimeout(auto); const id = ++job, [p, q] = grids(); say('Counting stitches…'); const f = await new Promise(r => { waiting.set(id, r); worker.postMessage({ id, pen: p, paint: q }); }); if (id !== job) return;
  if (!f) return say('Draw something bigger, with a closed outline.');
  if (!fresh && found && found.parts.length !== f.parts.length) { flat = {}; skip = {}; names = {}; } found = f; say(f.parts[0].deep < 13 ? 'This outline has a gap, so I can only see thin lines. Close it to get a stuffed body.' : ''); remake(true); save();
}
function remake(play) { // options changed, or a new drawing
  const w = WEIGHTS[$('#sYarn').value][1]; P = makePattern(found, { height: +$('#sHeight').value, w, main, flat, skip, names, pairs: $('#sPairs').value === '1' });
  const bad = P.parts.flatMap(p => checkPiece(p.rounds)); if (bad.length) { say('A stitch count is wrong, so this pattern is not safe to use. Please report it.'); console.error(bad); }
  leave(true); toy = new Toy(P); stage.put(toy); seen = false; if (play && !matchMedia('(prefers-reduced-motion: reduce)').matches) make(3.4); else { anim = null; toy.progress(1); } write();
}
function make(secs) { leave(true); anim = { t: 0, secs }; }
const terms = t => $('#sTerms').value === 'uk' ? t.replace(/\bsc\b/g, 'dc') : t, cm = v => `${(v / 10).toFixed(v < 100 ? 1 : 0)} cm`;
const groups = () => { const done = new Set(), out = []; for (const p of P.parts) { if (done.has(p.k)) continue; const q = P.parts.find(o => o.k !== p.k && o.k === p.twin && !done.has(o.k)); done.add(p.k); if (q) done.add(q.k); out.push([p, q]); } return out; };
const heading = ([p, q]) => q ? (p.name.replace(/^(Left|Right) /, '').toLowerCase() === q.name.replace(/^(Left|Right) /, '').toLowerCase() ? `${p.base} (make 2)` : `${p.name} and ${q.name.toLowerCase()} (make 2)`) : p.name;
const ending = p => p.closed ? 'Stuff firmly before the last few rounds. Fasten off, thread the tail through the last stitches and pull the hole shut.' : p.flat ? 'Do not stuff. Fasten off, leaving a long tail for sewing.' : Math.max(...p.rounds.map(r => r.n)) < 9 ? 'Too thin to stuff. Fasten off, leaving a long tail for sewing.' : 'Stuff it, but leave the last round soft. Fasten off, leaving a long tail for sewing.';
const span = l => l.from === l.to ? `${l.from}` : `${l.from} to ${l.to}`;
function facts() { const [n, , hook] = WEIGHTS[$('#sYarn').value], eyes = P.marks.filter(m => m.kind === 'eye').length; return { n, hook, eyes, y: [...P.yarn].sort((a, b) => b[1] - a[1]) }; }
function write() {
  const f = facts(); $('#facts').textContent = `${P.stitches.toLocaleString()} stitches in ${P.parts.length} ${P.parts.length === 1 ? 'piece' : 'pieces'}. About ${cm(P.height)} tall. Use a ${f.hook} hook, one size smaller than the yarn label says.`;
  const box = $('#pieces'); box.replaceChildren(...groups().map(g => { const [p, q] = g, d = el('div', { className: 'piece' }, el('h3', { textContent: heading(g) }));
    if (p.k) { const c = el('input', { type: 'checkbox', checked: p.flat }), set = (o, v) => { for (const x of g) if (x) o[x.k] = v; remake(false); }; c.onchange = () => set(flat, c.checked); d.append(el('div', { className: 'opts' }, el('label', {}, c, ' Flat, no stuffing'), el('button', { textContent: 'Leave out', onclick: () => set(skip, true) }))); }
    for (const l of lines(p)) { if (l.swap) d.append(el('div', { className: 'swap' }, el('i', { style: `background:${YARNS[l.yarn][1]}` }), `${l.from === 1 ? 'Start with' : 'Change to'} ${YARNS[l.yarn][0].toLowerCase()}`)); const r = el('button', { className: 'r', onclick: () => goTo(p.k, l.from) }, el('b', { textContent: span(l) }), el('span', { textContent: terms(l.text) }), el('b', { textContent: l.n })); Object.assign(r.dataset, { k: p.k, from: l.from, to: l.to }); d.append(r); }
    d.append(el('p', { className: 'note', textContent: ending(p) })); return d; }));
  const out = Object.keys(skip).filter(k => skip[k]); if (out.length) box.append(el('p', { className: 'note' }, el('button', { style: 'text-decoration:underline;min-height:36px', textContent: 'Bring back the pieces I left out', onclick: () => { skip = {}; remake(false); } })));
  $('#finish').replaceChildren(...finishing(P).map(t => el('li', { textContent: t }))); mark2();
}

// ---- following along
const order = () => groups().map(g => g[0]);
function goTo(k, r) { anim = null; stage.tools(false); here = { k, r }; toy.progress(1); toy.solo(k, r); document.body.classList.add('follow'); $('#bMake').hidden = $('#bStart').hidden = true; $('#now').hidden = false; const p = P.parts.find(q => q.k === k), R = p.rounds[r - 1], g = groups().find(x => x[0].k === k); say('');
  $('#nowWhere').textContent = `${heading(g)}, round ${r} of ${p.rounds.length}`; $('#nowText').textContent = terms(R.text); $('#nowCount').textContent = `${R.n} stitches, ${YARNS[R.yarn][0].toLowerCase()}`; $('#bNext').textContent = r < p.rounds.length ? 'Next round' : order().at(-1).k === k ? 'Finish' : 'Next piece'; mark2(true); save(); }
function step(d) { const o = order(), i = o.findIndex(p => p.k === here.k), r = here.r + d; if (r < 1) return i ? goTo(o[i - 1].k, o[i - 1].rounds.length) : 0; if (r <= o[i].rounds.length) return goTo(here.k, r); if (i < o.length - 1) return goTo(o[i + 1].k, 1); leave(); toy.poke(1.3); say('Now sew it together.'); $('#finish').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
function leave(quiet) { here = null; document.body.classList.remove('follow'); $('#now').hidden = true; $('#bMake').hidden = $('#bStart').hidden = false; if (toy) toy.whole(); if (!quiet) { mark2(); save(); } }
function mark2(scroll) { const o = here ? order().findIndex(p => p.k === here.k) : -1; for (const r of document.querySelectorAll('.r')) { const k = +r.dataset.k, i = here ? order().findIndex(p => p.k === k) : 0, on = here && k === here.k && here.r >= +r.dataset.from && here.r <= +r.dataset.to; r.setAttribute('aria-current', !!on); r.classList.toggle('done', !!here && (i < o || i === o && here.r > +r.dataset.to)); if (on && scroll && innerWidth > 940) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
$('#bStart').onclick = () => goTo(order()[0].k, 1); $('#bNext').onclick = () => step(1); $('#bBack').onclick = () => step(-1); $('#bWhole').onclick = () => leave(); $('#bMake').onclick = () => make(9);
$('#sHeight').onchange = $('#sYarn').onchange = $('#sPairs').onchange = () => { remake(false); save(); }; $('#sTerms').onchange = () => { write(); if (here) goTo(here.k, here.r); save(); }; $('#sMain').onchange = e => { main = +e.target.value; remake(false); save(); }; $('#title').onchange = () => save();

// ---- keep the drawing and the place you are at
function save() { try { localStorage.hlc = JSON.stringify({ pen: pen.canvas.toDataURL(), paint: paint.canvas.toDataURL(), main, flat, skip, here, title: $('#title').value, set: ['sHeight', 'sYarn', 'sTerms', 'sPairs'].map(i => $('#' + i).value) }); } catch { /* private window */ } }
async function restore() { let s; try { s = JSON.parse(localStorage.hlc); } catch { return false; } try { for (const [x, k] of [[pen, 'pen'], [paint, 'paint']]) { const i = new Image(); i.src = s[k]; await i.decode(); x.drawImage(i, 0, 0); } main = s.main; $('#sMain').value = main; $('#title').value = s.title; ['sHeight', 'sYarn', 'sTerms', 'sPairs'].forEach((i, k) => { $('#' + i).value = s.set[k]; }); show(); await compute(true); flat = s.flat; skip = s.skip; if (Object.keys(flat).length || Object.keys(skip).length) remake(false); if (s.here && P.parts.some(p => p.k === s.here.k && p.rounds.length >= s.here.r)) goTo(s.here.k, s.here.r); return true; } catch { wipe(); return false; } }

// ---- text and paper
function asText() { const f = facts(), o = [$('#title').value, '', `Made with Hook, Line and Critter from a drawing. About ${cm(P.height)} tall, ${P.stitches} stitches.`, 'Checked by computer. Nobody may have crocheted this one yet.', '', `Yarn: ${f.n}, in ${f.y.map(([c]) => YARNS[c][0].toLowerCase()).join(', ')}`, `Hook: ${f.hook}`, terms('sc = single crochet, inc = 2 sc in one stitch, dec = 2 stitches together. Work in a spiral, without joining. The number in brackets is how many stitches the round ends with.').replace('single crochet', $('#sTerms').value === 'uk' ? 'double crochet (UK)' : 'single crochet'), '']; for (const g of groups()) { o.push(heading(g).toUpperCase()); for (const l of lines(g[0])) { if (l.swap) o.push(`  ${l.from === 1 ? 'Start with' : 'Change to'} ${YARNS[l.yarn][0].toLowerCase()}.`); o.push(`  Round${l.to > l.from ? 's' : ''} ${span(l)}: ${terms(l.text)} [${l.n}]`); } o.push('  ' + ending(g[0]), ''); } o.push('FACE AND SEWING UP', ...finishing(P).map((t, i) => `  ${i + 1}. ${t}`)); return o.join('\n'); }
$('#bCopy').onclick = async () => { try { await navigator.clipboard.writeText(asText()); $('#bCopy').textContent = 'Copied'; } catch { $('#bCopy').textContent = 'Couldn’t copy'; } setTimeout(() => { $('#bCopy').textContent = 'Copy as text'; }, 1600); };
function portrait() { const was = here, [w, h] = [cv3.clientWidth, cv3.clientHeight]; if (was) toy.whole(); const y = stage.yaw, p = stage.pitch; stage.yaw = -.28; stage.pitch = .16; anim = null; toy.progress(1); stage.tools(false); stage.resize(900, 900, 1); stage.frame(true); stage.draw(); const u = cv3.toDataURL('image/png'); stage.yaw = y; stage.pitch = p; stage.resize(w, h, Math.min(devicePixelRatio, 2)); if (was) goTo(was.k, was.r); return u; }
export function paperSheet() { const f = facts(), box = $('#printed'), t = el('p'), tell = asText().split('\n'); box.replaceChildren(el('h1', { textContent: $('#title').value }), el('div', { className: 'pics' }, el('img', { src: cv.toDataURL(), alt: 'The drawing' }), el('img', { src: portrait(), alt: 'The toy' })), el('p', { textContent: `Yarn: ${f.n}, in ${f.y.map(([c]) => YARNS[c][0].toLowerCase()).join(', ')}. Hook: ${f.hook}. About ${cm(P.height)} tall, ${P.stitches} stitches.` }), el('p', { textContent: tell.find(l => l.includes(' = ')) }), el('p', { textContent: 'The counts are checked by computer. Nobody may have crocheted this toy yet, so trust your eyes over the paper. For a child under three, sew the eyes on with yarn.' }));
  for (const g of groups()) { const tb = el('table'); for (const l of lines(g[0])) { if (l.swap) tb.append(el('tr', { className: 'sw' }, el('td'), el('td', { textContent: `${l.from === 1 ? 'Start with' : 'Change to'} ${YARNS[l.yarn][0].toLowerCase()}` }), el('td'), el('td'))); tb.append(el('tr', {}, el('td', { textContent: span(l) }), el('td', { textContent: terms(l.text) }), el('td', { textContent: l.n }), el('td'))); } box.append(el('h2', { textContent: heading(g) }), tb, el('p', { textContent: ending(g[0]) })); }
  box.append(el('h2', { textContent: 'Face and sewing up' }), el('ol', {}, ...finishing(P).map(x => el('li', { textContent: x })))); return Promise.all([...box.querySelectorAll('img')].map(i => i.decode())); }
$('#bPrint').onclick = async () => { await paperSheet(); print(); };

// ---- the 3D view
function say(t) { $('#say').textContent = t; } const cv3 = $('#toy'); let clock = 0, before = 0, turn = null, touched = 0;
cv3.addEventListener('pointerdown', e => { turn = { x: e.clientX, y: e.clientY, far: 0 }; cv3.setPointerCapture(e.pointerId); touched = clock; });
cv3.addEventListener('pointermove', e => { if (!turn) return; const dx = e.clientX - turn.x, dy = e.clientY - turn.y; turn.far += Math.abs(dx) + Math.abs(dy); turn.x = e.clientX; turn.y = e.clientY; stage.yaw -= dx * .009; if (e.pointerType === 'mouse') stage.pitch = clamp(stage.pitch + dy * .006, -.12, 1.1); touched = clock; });
const drop = () => { if (turn && turn.far < 6 && toy && !here) toy.poke(1, Math.random() < .5 ? 1 : -1); turn = null; }; cv3.addEventListener('pointerup', drop); cv3.addEventListener('pointercancel', () => { turn = null; });
export function tick(dt) {
  clock += dt; if (!toy) return; if (anim) { anim.t += dt; const u = anim.t / anim.secs, k = ease(clamp(u / .8, 0, 1)) * .35 + clamp(u / .8, 0, 1) * .65, ap = u < .8 ? 1 : 1 - ease((u - .8) / .2); toy.progress(Math.min(1, k), ap); stage.work(clock); if (u >= 1) { anim = null; toy.progress(1); toy.poke(1.2); stage.tools(false); } }
  if (!here) toy.swing(Math.min(dt, .04), clock); else toy.parts.forEach(a => a.g.rotation.set(0, 0, 0)); stage.frame(false); stage.draw();
}
function size() { stage.resize(cv3.clientWidth, cv3.clientHeight, Math.min(devicePixelRatio, 2)); if (toy) stage.frame(true); }
window.hlc = { SAMPLES, YARNS, tick, load, compute, paperSheet, get P() { return P; }, get toy() { return toy; }, get stage() { return stage; }, get found() { return found; }, make, goTo, leave, layers: { pen, paint, show, stroke, INK }, say, asText, film: false };
(async () => {
  try { stage = new Stage(cv3); } catch { say('This page needs WebGL to show the toy, and your browser has it turned off.'); return; }
  size(); new ResizeObserver(size).observe($('#stage')); stage.roomY = .74; stage.roomX = .66; const q = new URLSearchParams(location.search); if (q.has('fresh') || !await restore()) await load('Gribble'); undo = []; $('#bUndo').disabled = true; window.hlc.ready = true;
  const loop = t => { if (!window.hlc.film) { const dt = Math.min(.05, (t - before) / 1000 || 0); before = t; if (!document.hidden) tick(dt); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
})();
