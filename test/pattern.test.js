// node test/pattern.test.js   Makes patterns from 100 doodles by strangers and checks every round.
import { fileURLToPath } from 'url';
import assert from 'assert';
import { run, middle, at } from './run.js';
import { checkPiece, readRound } from '../src/check.js';
import { spread, write, lines, finishing } from '../src/pattern.js';
import { isMainThread } from 'worker_threads';

if (isMainThread) { // every possible change from one count to another, written out and read back
  let n = 0; for (let a = 4; a <= 120; a++) for (let b = Math.ceil(a / 2); b <= 2 * a; b++) for (const s of [false, true]) { const q = readRound(write(spread(a, b, s)), a); assert.equal(q.used, a); assert.equal(q.made, b); n++; } console.log(n, 'kinds of round written and read back');
  assert.equal(checkPiece([{ n: 6, text: '6 sc in a magic ring' }, { n: 12, text: '(sc 1, inc) × 5' }]).length, 2, 'the checker notices a wrong round');
}
await run(fileURLToPath(import.meta.url), (found, P) => ({
  bad: P.parts.flatMap(p => checkPiece(p.rounds)), rounds: P.parts.reduce((a, p) => a + p.rounds.length, 0), stitches: P.stitches, pieces: P.parts.length, wild: P.parts.flatMap(p => p.rounds.slice(1).filter((r, i) => r.n > 2 * p.rounds[i].n || 2 * r.n < p.rounds[i].n)).length,
  lost: P.parts.filter(p => lines(p).reduce((a, l) => a + l.n * (l.to - l.from + 1), 0) !== p.stitches).length, words: finishing(P).join(' '),
  off: P.parts.flatMap(p => p.rounds.slice(1).map(r => { const s = p.prof || p.pts, i = s.findIndex(q => q.s >= r.at - 1e-6), w = 2 * s[Math.max(0, i)].r; return p.closed && r.at > .97 * p.L || r.at < .04 * p.L ? null : Math.abs(r.n * P.w / (p.flat ? 2 : Math.PI) - w); }).filter(v => v !== null))
}), all => {
  const ok = all.filter(a => a[1]).map(a => a[1]), off = ok.flatMap(a => a.off); console.log(`${ok.length} of ${all.length} doodles gave a pattern`); for (const [n, r] of all) if (!r || r.bad.length) console.log('  problem:', n, r && r.bad);
  console.log(`${ok.reduce((a, b) => a + b.rounds, 0)} rounds, ${ok.reduce((a, b) => a + b.stitches, 0)} stitches, ${ok.reduce((a, b) => a + b.bad.length, 0)} wrong counts`); console.log(`width of a round against the drawing: usually within ${middle(off).toFixed(1)} mm, 9 in 10 within ${at(off, .9).toFixed(1)} mm, on an 18 cm toy`);
  assert(ok.every(a => !a.bad.length && !a.wild && !a.lost && !/undefined|NaN/.test(a.words)));
});
