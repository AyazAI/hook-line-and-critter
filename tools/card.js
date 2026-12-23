// node tools/card.js   Draws card.png, the picture shown when the link is shared. Needs playwright.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), root = path.resolve(import.meta.dirname, '..');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + root + '/index.html?fresh'); await p.waitForFunction('window.hlc && hlc.ready', null, { polling: 100 });
const u = await p.evaluate(async () => { await Promise.all(['800 60px Grand', '600 30px Hanken'].map(f => document.fonts.load(f))); const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), x = c.getContext('2d'), S = hlc.stage; x.fillStyle = '#c9b4f4'; x.fillRect(0, 0, 1200, 630);
  hlc.leave(true); hlc.toy.progress(1); S.tools(false); S.resize(1200, 630, 1); S.roomX = .4; S.roomY = .66; S.shift = -48; S.frame(true); S.draw(); x.drawImage(S.R.domElement, 0, 0);
  x.save(); x.translate(215, 425); x.rotate(-.05); x.fillStyle = '#fffdf7'; x.shadowColor = '#5a3a9c66'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.fillRect(-160, -160, 320, 320); x.shadowColor = '#0000'; x.drawImage(document.querySelector('#sheet2d'), -160, -160, 320, 320); x.restore();
  x.fillStyle = '#2a1650'; x.font = '800 66px Grand'; x.fillText('Hook, Line', 48, 100); x.fillText('and Critter', 48, 166); x.font = '600 28px Hanken'; x.fillText('Your drawing, as a crochet pattern', 48, 212); return c.toDataURL('image/png'); });
fs.writeFileSync(root + '/card.png', Buffer.from(u.split(',')[1], 'base64')); await b.close();
