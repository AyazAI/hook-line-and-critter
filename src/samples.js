// samples.js  Drawings that come with the page. Pen strokes, then blobs of crayon: [yarn, x, y, x, y, ...].
const curve = (p, n = 10) => { const o = [], at = i => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } o.push(p[p.length - 1]); return o; };
const dot = (x, y, r) => curve(Array.from({ length: 9 }, (_, i) => [x + r * Math.cos(i * .785), y + r * Math.sin(i * .785)]), 4), scribble = (x, y, r) => [dot(x, y, r), dot(x, y, r * .5)];
const quick = (d, size = 520) => { const X = d.flatMap(s => s[0]), Y = d.flatMap(s => s[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), e = Math.max(...Y), k = size / Math.max(b - a, e - c); return d.map(([x, y]) => x.map((v, i) => [320 + (v - (a + b) / 2) * k, 320 + (y[i] - (c + e) / 2) * k])); };
export const SAMPLES = {
  Gribble: { main: 1, pen: () => [
    curve([[322, 128], [262, 136], [214, 176], [196, 236], [190, 310], [178, 384], [196, 452], [250, 488], [326, 494], [400, 484], [446, 446], [460, 380], [446, 308], [442, 236], [424, 174], [376, 136], [320, 127]]),
    curve([[232, 158], [214, 118], [184, 74], [226, 82], [268, 112], [282, 134]]), curve([[368, 133], [386, 102], [424, 66], [440, 60], [436, 104], [416, 166]]),
    curve([[191, 300], [150, 276], [112, 226], [86, 168], [56, 164], [48, 196], [72, 262], [118, 328], [184, 360]]), curve([[450, 322], [494, 344], [530, 384], [556, 430], [588, 434], [596, 398], [566, 342], [514, 292], [446, 274]]),
    curve([[226, 478], [218, 530], [200, 566], [214, 590], [262, 592], [290, 570], [292, 494]]), curve([[352, 494], [354, 556], [372, 588], [420, 592], [442, 570], [426, 530], [418, 474]]),
    ...scribble(272, 226, 15), ...scribble(368, 222, 15), curve([[252, 292], [282, 322], [324, 330], [366, 318], [392, 286]])],
    crayon: [[2, 200, 352, 320, 362, 442, 348], [2, 204, 434, 320, 444, 438, 430], [0, 205, 92, 246, 128], [0, 428, 76, 396, 132], [3, 60, 180, 78, 210], [3, 584, 420, 566, 390], [3, 214, 574, 280, 574], [3, 364, 574, 430, 574]] },
  Teddy: { main: 11, crayon: [] }, Rabbit: { main: 0, crayon: [] }, Octopus: { main: 4, crayon: [] }, Penguin: { main: 8, crayon: [] }, Horse: { main: 9, crayon: [] }
};
import DOODLES from './doodles.json'; // from Google's Quick, Draw! (CC BY 4.0)
for (const k in DOODLES) SAMPLES[k].pen = () => quick(DOODLES[k]);
