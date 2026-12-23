// node build.js  ->  index.html, one file with everything inside
import fs from 'fs';
import { build } from 'esbuild';
const font = (name, f) => `@font-face { font-family: ${name}; font-weight: 100 900; src: url(data:font/woff2;base64,${fs.readFileSync('src/fonts/' + f).toString('base64')}) format('woff2'); }`;
const opts = { bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'none' };
const worker = (await build({ ...opts, entryPoints: ['src/worker.js'] })).outputFiles[0].text;
const inline = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker-code$/ }, () => ({ path: 'worker', namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: `export default ${JSON.stringify(worker)}`, loader: 'js' })); } };
const page = (await build({ ...opts, entryPoints: ['src/page.js'], plugins: [inline] })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('src/index.src.html', 'utf8').replace('/*FONTS*/', () => font('Grand', 'grandstander.woff2') + font('Hanken', 'hanken-grotesk.woff2')).replace('/*PAGE*/', () => page);
fs.writeFileSync('index.html', html); console.log('index.html', Math.round(html.length / 1024) + ' KB');
