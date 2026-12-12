/* فحص الترقية من نسخة منشورة قديمة إلى النسخة الحالية، ببيانات مدخلة بالنسخة القديمة.
   الاستعمال: OLD_SITE=<مجلد النسخة القديمة> node tests/upgrade.js
   يشغّل سيرفر مؤقت على مجلد، يفتح النسخة القديمة، يدخل بيانات، يبدّل الملفات بالنسخة الجديدة، ويتأكد أن التحديث يوصل والبيانات تبقى. */
const { chromium } = require('./pw').playwright;
const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ROOT = require('./pw').ROOT;
const OLD = process.env.OLD_SITE;
const PORT = 8779, DIR = '/tmp/dt-upgrade-site';
const URL0 = 'http://localhost:' + PORT + '/';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
function fill(src) { execSync('rm -rf ' + DIR + ' && mkdir -p ' + DIR + ' && cp -r ' + JSON.stringify(src) + '/. ' + DIR + '/'); }

(async () => {
  assert(OLD && fs.existsSync(path.join(OLD, 'index.html')), 'OLD_SITE must point to the old build');
  execSync('python3 -I ' + JSON.stringify(path.join(ROOT, 'build.py')), { cwd: ROOT });
  fill(OLD);
  const server = spawn('python3', ['-I', '-m', 'http.server', String(PORT), '--directory', DIR], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 900));
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: IPHONE, hasTouch: true, isMobile: true, locale: 'ar-IQ', timezoneId: 'Asia/Baghdad' });
    await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL0); await page.waitForSelector('.tray .app-name');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForSelector('.tray .app-name');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const oldVer = await page.evaluate(() => document.querySelector('meta[name="dt-version"]').content);
    // بيانات بالواجهة القديمة
    const sub = async (label) => page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]', { hasText: label }).click();
    const gone = async () => page.waitForFunction(() => document.querySelectorAll('#sheets .sheet-wrap').length === 0);
    await page.click('[data-act=newTrader]'); await page.fill('[name=name]', 'محمد الصائغ'); await sub('إضافة التاجر'); await page.waitForSelector('.t-name');
    await page.click('.bar [data-act=newOrder]'); await page.fill('[name=title]', 'قلادة اسم نور'); await sub('حفظ بقيد الشغل'); await gone();
    await page.click('.bar [data-act=newOrder]'); await page.fill('[name=title]', 'قلادة اسم زهراء'); await sub('حفظ بقيد الشغل'); await gone();
    await page.locator('[data-act=deliver]').first().click(); await page.fill('[name=weight]', '1.18'); await page.fill('[name=wage]', '23600'); await sub('تسليم وتسجيل على التاجر'); await gone();
    await page.click('.bar [data-act=move][data-kind=in]'); await page.fill('[name=gold]', '0.5'); await page.fill('[name=money]', '10000'); await sub('تسجيل الاستلام'); await gone();
    const before = await page.evaluate(() => ({ t: DT.totals(Store.state), c: DT.counts(Store.state), hasStages: 'stages' in Store.state.orders[0], names: Store.state.settings.stageNames || null }));
    console.log('old version', oldVer, 'data:', JSON.stringify(before));
    assert.strictEqual(before.hasStages, false, 'old build has no stages field');
    // النسخة الجديدة توصل
    await page.waitForTimeout(2500);
    fill(path.join(ROOT, 'site'));
    await page.waitForTimeout(1200);
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await page.waitForSelector('#toast button', { timeout: 20000 });
    assert((await page.locator('#toast').innerText()).includes('وصل تحديث'));
    await page.click('#toast button');
    await page.waitForLoadState('load'); await page.waitForSelector('.t-name');
    const newVer = await page.evaluate(() => document.querySelector('meta[name="dt-version"]').content);
    assert.notStrictEqual(newVer, oldVer);
    const after = await page.evaluate(() => ({ t: DT.totals(Store.state), c: DT.counts(Store.state), stages: Store.state.orders.map(o => o.stages.length), names: Store.state.settings.stageNames }));
    console.log('new version', newVer, 'data:', JSON.stringify(after));
    assert.deepStrictEqual(after.t, before.t); assert.deepStrictEqual(after.c, before.c);
    assert.deepStrictEqual(after.stages, [0, 0]); assert.deepStrictEqual(after.names, ['قص ليزر', 'بولش']);
    // الإضافة الجديدة تشتغل على توصية قديمة
    await page.click('[data-act=order]'); await page.waitForSelector('#sheets [data-work]'); await page.click('#sheets [data-work]');
    await page.locator('#sheets .sheet-wrap').last().locator('[data-add]').click();
    await page.fill('[name=loss]', '0.12'); await sub('حفظ');
    await page.waitForFunction(() => DT.lossReport(Store.state, '', '').total === 120);
    assert.deepStrictEqual(await page.evaluate(() => DT.totals(Store.state)), before.t);
    // بدون نت بعد الترقية، والبيانات كلها موجودة
    await ctx.setOffline(true);
    await page.reload(); await page.waitForSelector('.t-name');
    assert.strictEqual(await page.evaluate(() => DT.lossReport(Store.state, '', '').total), 120);
    assert.deepStrictEqual(await page.evaluate(() => DT.totals(Store.state)), before.t);
    assert.strictEqual((await page.evaluate(() => caches.keys())).length, 1);
    await ctx.close();
  } finally {
    await browser.close(); server.kill();
  }
  if (errors.length) { console.log('ERRORS', errors); process.exit(1); }
  console.log('upgrade test passed');
})().catch(e => { console.error('UPGRADE TEST FAILED', e); process.exit(1); });
