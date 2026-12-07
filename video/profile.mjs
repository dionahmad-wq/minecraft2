import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const v of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('pageerror', e => console.log('[err]', e.message));
  await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForFunction(() => window.ready === true);
  await page.evaluate(v => window.renderProfile(v), v);
  await page.screenshot({ path: `profil/profil_${v}.png`, clip: { x: 0, y: 0, width: 1080, height: 1080 } });
  console.log('ok', v); await page.close();
}
await browser.close();
