// run.js  Splits work on the doodles over a few threads. Each test file calls this with the job it wants done to one drawing.
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import fs from 'fs';
import { G, thickLine, stamp } from '../src/shape.js';
import { findParts } from '../src/parts.js';
import { makePattern } from '../src/pattern.js';
const list = JSON.parse(fs.readFileSync(new URL('./doodles.json', import.meta.url)));
export function draw(d) {
  const pen = new Uint8Array(G * G), X = d.flatMap(s => s[0]), Y = d.flatMap(s => s[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), e = Math.max(...Y), k = 540 / Math.max(b - a, e - c), at = (x, y) => [320 + (x - (a + b) / 2) * k, 320 + (y - (c + e) / 2) * k];
  for (const [x, y] of d) { stamp(pen, ...at(x[0], y[0]), 4.5); for (let i = 1; i < x.length; i++) thickLine(pen, at(x[i - 1], y[i - 1]), at(x[i], y[i]), 4.5); } return pen;
}
export async function run(file, job, report, threads = 4) {
  if (!isMainThread) { const out = []; for (let i = workerData; i < list.length; i += threads) { const [name, d] = list[i], found = findParts(draw(d), new Uint8Array(G * G)); out.push([name, found && job(found, makePattern(found, { height: 180, w: 5.6 }))]); } parentPort.postMessage(out); return; }
  const all = (await Promise.all(Array.from({ length: threads }, (_, i) => new Promise((ok, no) => new Worker(file, { workerData: i }).on('message', ok).on('error', no))))).flat(); report(all);
}
export const middle = a => [...a].sort((x, y) => x - y)[a.length >> 1], at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))];
