/* فحص التحديث: نسخة جديدة توصل، البيانات تبقى، والبرنامج يشتغل بدون نت بعد التحديث */
const { chromium } = require('./pw').playwright;
const { execSync } = require('child_process');
const assert = require('assert');
const URL0 = process.env.DT_URL || 'http://localhost:8765/';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
(async () => {
  execSync('DT_VERSION=1.0.0 python3 -I build.py', { cwd: require('./pw').ROOT });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: IPHONE, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL0); await page.waitForSelector('.tray .app-name');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForSelector('.tray .app-name');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async () => { const s = Store.state; const t = DT.addTrader(s, { name: 'محمد' }, Date.now()); DT.addMove(s, { traderId: t.id, kind: 'out', goldMg: 7777, money: 1000, date: '2026-12-12' }, Date.now()); await Store.commit(); });
  const caches1 = await page.evaluate(() => caches.keys());
  console.log('caches before:', caches1.join(','));
  // نسخة جديدة على السيرفر (ننتظر شوي حتى يختلف وقت تعديل الملف بالثواني؛ سيرفر الفحص يقارن بالثانية)
  await page.waitForTimeout(2500);
  execSync('DT_VERSION=1.0.1 python3 -I build.py', { cwd: require('./pw').ROOT });
  await page.waitForTimeout(1200);
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await page.waitForSelector('#toast button', { timeout: 20000 });
  assert((await page.locator('#toast').innerText()).includes('وصل تحديث'));
  await page.click('#toast button');
  await page.waitForLoadState('load'); await page.waitForSelector('#list');
  await page.click('[data-act=go][data-to="#/s"]'); await page.waitForSelector('.foot-note');
  const foot = await page.locator('.foot-note').innerText();
  assert(foot.includes('1.0.1'), 'new version shown: ' + foot);
  const st = await page.evaluate(() => ({ b: DT.totals(Store.state), c: DT.counts(Store.state) }));
  assert.strictEqual(st.b.goldOn, 7777); assert.strictEqual(st.c.traders, 1);
  const caches2 = await page.evaluate(() => caches.keys());
  console.log('caches after:', caches2.join(','));
  assert.strictEqual(caches2.length, 1); assert(caches2[0].startsWith('dt-1.0.1-'));
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('.foot-note');
  assert((await page.locator('.foot-note').innerText()).includes('1.0.1'));
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 7777);
  await ctx.close(); await browser.close();
  execSync('DT_VERSION=1.0.0 python3 -I build.py', { cwd: require('./pw').ROOT });
  if (errors.length) { console.log('ERRORS', errors); process.exit(1); }
  console.log('update test passed');
})().catch(e => { console.error('UPDATE TEST FAILED', e); try { execSync('DT_VERSION=1.0.0 python3 -I build.py', { cwd: require('./pw').ROOT }); } catch (_) {} process.exit(1); });
