// Requires Playwright + Chromium. Run from repo: node tests/browser-smoke.cjs
// Optional: CHROMIUM_EXECUTABLE=/path/to/chromium; IRON_FRONT_FETCH_CDN_WITH_CURL=1
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/Iron-Front/';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png','.webp':'image/webp','.wav':'audio/wav','.webmanifest':'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === prefix ? 'index.html' : url.pathname.slice(prefix.length);
  const file = path.resolve(root, name);
  if (!url.pathname.startsWith(prefix) || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.1/';
const cache = new Map();
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}${prefix}`;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined, headless: true,
      args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-zygote'] });
    const page = await browser.newPage({ viewport: { width: 1000, height: 680 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    let blockEngine = true;
    await page.route(`${CDN}**`, async route => {
      if (blockEngine) return route.abort();
      if (process.env.IRON_FRONT_FETCH_CDN_WITH_CURL !== '1') return route.continue();
      const u = route.request().url();
      if (!cache.has(u)) cache.set(u, execFileSync('curl', ['-fsSL', '--max-time', '20', u], { maxBuffer: 10 * 1024 * 1024 }));
      await route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: cache.get(u) });
    });
    // Deliberately block the optional model, proving procedural fallback works.
    await page.route('https://raw.githubusercontent.com/cktang88/3d-fps/**', route => route.abort());
    await page.addInitScript(() => {
      if (!localStorage.getItem('iron-front-v06-progress')) localStorage.setItem('iron-front-v06-progress', JSON.stringify({ credits: 123, kills: 9, best: 2, unlocked: ['garand'], selected: 'garand' }));
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('#fatal').waitFor({ state: 'visible', timeout: 25000 });
    assert.equal(await page.locator('#deploy').isDisabled(), true);
    console.log('PASS: actual browser shows recovery on blocked engine import');
    blockEngine = false;
    await page.locator('#fatalRetry').click();
    await page.waitForFunction(() => !document.getElementById('deploy').disabled, undefined, { timeout: 45000 });
    await page.locator('#fatal').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#modeCampaign').getAttribute('aria-pressed'), 'true');
    await page.locator('#modeSurvival').click();
    assert.equal(await page.locator('#theatres button').count(), 5);
    assert.equal(await page.locator('#game canvas').count(), 1);
    assert.equal(await page.locator('#totalCredits').textContent(), '123');
    const icon = await page.request.get(new URL('icon.png', url).href); assert.equal(icon.status(), 200);
    await page.waitForFunction(() => document.getElementById('modelStatus').textContent.includes('NORMANDY INFANTRY READY'));
    console.log('PASS: retry loads actual Three.js, icon, five theatres, stored progress and local Normandy infantry');
    await page.locator('#openArm').click(); await page.locator('#armoury').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#weaponGrid .weaponItem').count(), 15);
    await page.locator('#closeArm').click();
    await page.locator('#deploy').click(); await page.locator('#hud').waitFor({ state: 'visible' });
    assert.match(await page.locator('#waveHud').textContent(), /WAVE 1/);
    await page.locator('#pauseBtn').click(); assert.equal(await page.locator('#pauseBtn').textContent(), '▶');
    await page.locator('#resumeBtn').click(); assert.equal(await page.locator('#pauseBtn').textContent(), 'Ⅱ');
    assert.deepEqual(errors, []);
    console.log('PASS: armoury, Normandy deployment, wave 1 and pause/resume; no uncaught page errors');
  } finally { if (browser) await browser.close(); server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
