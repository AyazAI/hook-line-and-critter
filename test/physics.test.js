// node test/physics.test.js   Crochets and stuffs the body from each doodle in a simulation, from the written rounds alone, and measures it.
import { fileURLToPath } from 'url';
import assert from 'assert';
import { run, middle, at } from './run.js';
import { stuff } from './stuff.js';
await run(fileURLToPath(import.meta.url), (found, P) => { const p = P.parts[0], w = 2 * Math.max(...p.pts.map(q => q.r)), s = stuff(p.rounds.map(r => r.text), P.w, true, 1200); return { slim: p.L / w, wide: s.width / w, long: s.length / p.L, n: p.stitches }; }, all => {
  const ok = all.filter(a => a[1]), W = ok.map(a => Math.abs(a[1].wide - 1) * 100), L = ok.map(a => Math.abs(a[1].long - 1) * 100); console.log(`${ok.length} bodies stuffed`); console.log(`width off by ${middle(W).toFixed(1)}% usually, ${at(W, .9).toFixed(1)}% at the 90th in 100, ${Math.max(...W).toFixed(0)}% at worst`); console.log(`length off by ${middle(L).toFixed(1)}% usually, ${at(L, .9).toFixed(1)}% at the 90th in 100, ${Math.max(...L).toFixed(0)}% at worst`);
  console.log('worst lengths:', ok.sort((a, b) => Math.abs(b[1].long - 1) - Math.abs(a[1].long - 1)).slice(0, 4).map(a => `${a[0]} ${a[1].long.toFixed(2)} slim ${a[1].slim.toFixed(1)}`).join(', ')); assert(middle(W) < 6 && middle(L) < 8);
});
