// Run with: node --experimental-vm-modules --test tests/startup.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const boot = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const actions = ['deploy', 'openArm', 'qualityBtn', 'displayBtn'];
const tick = () => new Promise(resolve => setImmediate(resolve));

function harness() {
  const elements = Object.fromEntries([...actions, 'fatal', 'fatalMessage', 'fatalRetry'].map(id => [id, {
    disabled: actions.includes(id), style: { display: 'none' }, textContent: '',
    addEventListener(type, callback) { this[type] = callback; }
  }]));
  let timer, reloads = 0, resolveImport, rejectImport;
  const context = vm.createContext({
    document: { getElementById: id => elements[id] },
    location: { reload() { reloads++; } },
    console: { error() {} },
    setTimeout(fn, duration) { assert.equal(duration, 20000); timer = fn; return 1; },
    clearTimeout() { timer = undefined; }
  });
  const importPromise = new Promise((resolve, reject) => { resolveImport = resolve; rejectImport = reject; });
  new vm.Script(boot, {
    importModuleDynamically(specifier) {
      assert.equal(specifier, './game.js?v=1d14');
      return importPromise;
    }
  }).runInContext(context);
  return { elements, isDisabled: () => actions.every(id => elements[id].disabled),
    isEnabled: () => actions.every(id => !elements[id].disabled),
    async success() { const module = new vm.SyntheticModule([], () => {}, { context }); await module.link(() => {}); await module.evaluate(); resolveImport(module); await tick(); },
    async failure() { rejectImport(new Error('Simulated CDN failure')); await tick(); },
    timeout() { timer(); }, hasTimer: () => !!timer, reloads: () => reloads };
}

test('local asset paths, valid import map, and disabled initial actions', () => {
  const paths = [...html.matchAll(/(?:href|src)="(\.\/[^"#]+)"/g)].map(m => m[1]);
  assert.ok(paths.includes('./icon.png'));
  for (const p of paths) assert.ok(fs.existsSync(path.resolve(root, p.split("?")[0])), `${p} is missing`);
  assert.ok(JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports.three);
  for (const id of actions) assert.match(html, new RegExp(`id="${id}"[^>]*\\bdisabled\\b`));
});
test('boot keeps actions disabled until the game imports successfully', async () => {
  const h = harness(); assert.ok(h.isDisabled()); assert.ok(h.hasTimer());
  await h.success(); assert.ok(h.isEnabled()); assert.equal(h.elements.fatal.style.display, 'none'); assert.equal(h.hasTimer(), false);
});
test('rejected module import shows a retry screen and keeps actions disabled', async () => {
  const h = harness(); await h.failure(); assert.ok(h.isDisabled()); assert.equal(h.elements.fatal.style.display, 'flex');
  assert.match(h.elements.fatalMessage.textContent, /could not start/); assert.equal(h.hasTimer(), false);
  h.elements.fatalRetry.click(); assert.equal(h.reloads(), 1);
});
test('slow loading shows recovery screen and a late success dismisses it', async () => {
  const h = harness(); h.timeout(); assert.ok(h.isDisabled()); assert.equal(h.elements.fatal.style.display, 'flex');
  assert.match(h.elements.fatalMessage.textContent, /too long/); await h.success(); assert.ok(h.isEnabled()); assert.equal(h.elements.fatal.style.display, 'none');
});

test('release number matches document, home-screen name, menu and app manifest',()=>{
 const title=html.match(/<title>Iron Front (1D\.\d+) — Normandy<\/title>/)[1];
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
 assert.equal(manifest.name,'Iron Front '+title+' — Normandy');
 assert.equal(manifest.short_name,'Iron Front '+title);
 assert.ok(html.includes('content="Iron Front '+title+'"'));
 assert.ok(html.includes('DEVELOPMENT '+title));
 assert.ok(html.includes('./game.js?v='+title.toLowerCase().replace('.','')));
 assert.equal(manifest.start_url,'./');
});
