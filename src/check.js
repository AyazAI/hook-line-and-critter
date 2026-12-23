// check.js  Reads a written round back, without knowing how it was made, and counts what it uses up and what it leaves.
export function readRound(text, prev) {
  let m = /^(\d+) sc in a magic ring$/.exec(text); if (m) return { used: 0, made: +m[1], steps: [] };
  if (text === 'sc in each stitch') return { used: prev, made: prev, steps: Array(prev).fill('sc') };
  const steps = [], one = t => { const q = /^(?:sc (\d+)|(inc|dec)(?: × (\d+))?)$/.exec(t.trim()); if (!q) throw new Error('cannot read: ' + t); return q[1] ? Array(+q[1]).fill('sc') : Array(+(q[3] || 1)).fill(q[2]); };
  for (const bit of text.match(/\([^)]*\) × \d+|[^,()]+/g)) { if (!bit.trim()) continue; m = /^\(([^)]*)\) × (\d+)$/.exec(bit.trim()); if (m) for (let i = 0; i < +m[2]; i++) for (const t of m[1].split(',')) steps.push(...one(t)); else steps.push(...one(bit)); }
  const use = { sc: 1, inc: 1, dec: 2 }, make = { sc: 1, inc: 2, dec: 1 }; return { used: steps.reduce((a, s) => a + use[s], 0), made: steps.reduce((a, s) => a + make[s], 0), steps };
}
// Every round must use exactly the stitches of the round before, and leave the number it says it leaves.
export function checkPiece(rounds) { let prev = 0; const bad = []; rounds.forEach((r, i) => { const q = readRound(r.text, prev); if (i && q.used !== prev) bad.push(`round ${i + 1} uses ${q.used} of ${prev}`); if (q.made !== r.n) bad.push(`round ${i + 1} makes ${q.made}, says ${r.n}`); prev = r.n; }); return bad; }
