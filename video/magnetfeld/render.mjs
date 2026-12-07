// Usage: node render.mjs stills 1.0 5.0 ...   -> stills/t_XX.png
//        node render.mjs video out.mp4 [start end]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const [mode, ...args] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[err]', e.message));
await page.goto('http://127.0.0.1:8765/magnetfeld/index.html');
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });

if (mode === 'stills') {
  fs.mkdirSync('stills', { recursive: true });
  for (const t of args.map(Number)) {
    await page.evaluate(t => window.renderFrame(t), t);
    await page.screenshot({ path: `stills/t_${t.toFixed(2)}.png` });
    console.log('still', t);
  }
} else {
  const out = args[0] || 'out.mp4';
  const fps = 30, dur = await page.evaluate(() => window.DURATION);
  const s = Number(args[1] ?? 0), e = Number(args[2] ?? dur);
  const n0 = Math.round(s * fps), n1 = Math.round(e * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = n0; f < n1; f++) {
    await page.evaluate(t => window.renderFrame(t), f / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 96 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 30 === 0) console.log(`frame ${f}/${n1} (${((Date.now() - t0) / (f - n0 + 1)).toFixed(0)} ms/frame)`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('done', out);
}
await browser.close();
