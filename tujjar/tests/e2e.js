/* فحص كامل للبرنامج بمتصفح حقيقي: node tests/e2e.js */
const { chromium } = require('./pw').playwright;
const fs = require('fs');
const assert = require('assert');
const URL0 = process.env.DT_URL || 'http://localhost:8765/';
const OUT = require('./pw').OUT;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const errors = [];
let shots = 0;

async function newCtx(browser, o = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-IQ', timezoneId: 'Asia/Baghdad',
    userAgent: IPHONE, hasTouch: true, isMobile: true, colorScheme: o.dark ? 'dark' : 'light', serviceWorkers: 'allow'
  });
  if (o.standalone !== false) await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  return ctx;
}
function watch(page, tag) {
  page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });
}
async function shot(page, name) { shots++; await page.waitForTimeout(350); await page.screenshot({ path: OUT + name + '.png' }); }
const txt = (page, sel) => page.locator(sel).first().innerText();
async function submit(page, label) { await page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]', { hasText: label }).click(); }
async function sheetGone(page) { await page.waitForFunction(() => document.querySelectorAll('#sheets .sheet-wrap').length === 0); }
async function totals(page) { return page.evaluate(() => { const s = Store.state; return { t: DT.totals(s), c: DT.counts(s), rev: s.rev }; }); }

(async () => {
  const browser = await chromium.launch();

  /* ---------- 1) صفحة التثبيت تظهر بمتصفح الآيفون قبل التثبيت ---------- */
  {
    const ctx = await newCtx(browser, { standalone: false });
    const page = await ctx.newPage(); watch(page, 'gate');
    await page.goto(URL0);
    await page.waitForSelector('.gate');
    assert((await txt(page, '.gate h1')).includes('ثبّت دفتر التجار'));
    await shot(page, '01-gate');
    await page.click('[data-act=gateSkip]');
    await page.waitForSelector('.tray .app-name');
    await ctx.close();
  }

  /* ---------- 2) الاستعمال الكامل ---------- */
  const ctx = await newCtx(browser);
  const page = await ctx.newPage(); watch(page, 'main');
  await page.goto(URL0);
  await page.waitForSelector('.tray .app-name');
  await page.evaluate(() => document.fonts.ready);
  await shot(page, '02-home-empty');

  // تاجر جديد
  await page.click('[data-act=newTrader]');
  await page.fill('[name=name]', 'محمد الصائغ');
  await page.fill('[name=phone]', '٠٧٧٠١٢٣٤٥٦٧');
  await shot(page, '03-new-trader');
  await submit(page, 'إضافة التاجر');
  await page.waitForSelector('.t-name');
  assert.strictEqual(await txt(page, '.t-name'), 'محمد الصائغ');
  await shot(page, '04-trader-empty');

  // اسم مكرر مرفوض
  await page.goBack(); await page.waitForSelector('#list');
  await page.click('[data-act=newTrader]');
  await page.fill('[name=name]', 'محمد  الصائغ');
  await submit(page, 'إضافة التاجر');
  assert((await txt(page, '#sheets .err')).includes('بهذا الاسم'));
  await page.click('#sheets [data-x]'); await sheetGone(page);
  await page.click('#list .row');
  await page.waitForSelector('.t-name');

  // توصيتان قيد الشغل
  await page.click('.bar [data-act=newOrder]');
  await submit(page, 'حفظ بقيد الشغل');
  assert((await txt(page, '#sheets .err')).includes('شنو التوصية'));
  await page.fill('[name=title]', 'قلادة اسم نور');
  await page.fill('[name=note]', 'خط ديواني، سلسلة 45');
  await page.fill('[name=receivedDate]', '2026-12-01');
  await shot(page, '05-new-order');
  await submit(page, 'حفظ بقيد الشغل'); await sheetGone(page);
  await page.click('.bar [data-act=newOrder]');
  await page.fill('[name=title]', 'قلادة اسم زهراء');
  await page.fill('[name=qty]', '٢');
  await page.fill('[name=receivedDate]', '2026-12-03');
  await submit(page, 'حفظ بقيد الشغل'); await sheetGone(page);
  assert.strictEqual(await page.locator('[data-act=deliver]').count(), 2);
  let tt = await totals(page);
  assert.strictEqual(tt.t.goldOn, 0); assert.strictEqual(tt.t.pending, 2);
  await shot(page, '06-trader-pending');

  // تسليم الأولى: أرقام عربية وفاصلة عربية
  await page.locator('[data-act=deliver]').first().click();
  await page.fill('[name=weight]', '١٫١٨');
  assert.strictEqual(await page.inputValue('[name=weight]'), '1.18');
  await page.fill('[name=pg]', '٢٠٠٠٠');
  assert.strictEqual(await page.inputValue('[name=pg]'), '20,000');
  assert.strictEqual(await page.inputValue('[name=wage]'), '23,600');
  assert((await txt(page, '#sheets .preview')).replace(/\s+/g, ' ').includes('1.180 غم عليه'));
  await page.fill('[name=date]', '2026-12-05');
  await shot(page, '07-deliver');
  await submit(page, 'تسليم وتسجيل على التاجر'); await sheetGone(page);
  tt = await totals(page);
  assert.strictEqual(tt.t.goldOn, 1180); assert.strictEqual(tt.t.moneyOn, 23600);

  // تسليم الثانية: أجور الغرام تتذكر آخر قيمة
  await page.locator('[data-act=deliver]').first().click();
  assert.strictEqual(await page.inputValue('[name=pg]'), '20,000');
  await page.fill('[name=weight]', '3.250');
  assert.strictEqual(await page.inputValue('[name=wage]'), '65,000');
  await page.fill('[name=date]', '2026-12-08');
  await submit(page, 'تسليم وتسجيل على التاجر'); await sheetGone(page);

  // استلام ذهب وفلوس
  await page.click('.bar [data-act=move][data-kind=in]');
  await submit(page, 'تسجيل الاستلام');
  assert((await txt(page, '#sheets .err')).includes('وزن الذهب أو المبلغ'));
  await page.fill('[name=gold]', '3');
  await page.fill('[name=money]', '50000');
  await page.fill('[name=date]', '2026-12-09');
  await page.fill('[name=note]', 'كسر');
  assert((await txt(page, '#sheets .preview')).replace(/\s+/g, ' ').includes('1.430 غم عليه'));
  await shot(page, '08-receive');
  await submit(page, 'تسجيل الاستلام'); await sheetGone(page);
  // تسليم ذهب
  await page.click('.bar [data-act=move][data-kind=out]');
  await page.fill('[name=gold]', '0.5'); await page.fill('[name=date]', '2026-12-10');
  await submit(page, 'تسجيل التسليم'); await sheetGone(page);
  // استلام يقلب الرصيد
  await page.click('.bar [data-act=move][data-kind=in]');
  await page.fill('[name=gold]', '4.000'); await page.fill('[name=date]', '2026-12-11');
  assert((await txt(page, '#sheets .preview')).replace(/\s+/g, ' ').includes('2.070 غم له'));
  await submit(page, 'تسجيل الاستلام'); await sheetGone(page);
  assert.strictEqual((await txt(page, '.scale-cap')).trim(), 'ذهب له عليك');
  assert.strictEqual((await txt(page, '.scale-num bdi')).trim(), '2.070');
  assert((await txt(page, '.scale-2')).includes('38,600'));
  await shot(page, '09-trader-full');

  // تاجر ثاني برصيد سابق + توصية من الرئيسية
  await page.goBack(); await page.waitForSelector('#list');
  await page.click('[data-act=newTrader]');
  await page.fill('[name=name]', 'علي');
  await page.click('details.more summary');
  await page.fill('[name=og]', '5');
  await page.fill('[name=om]', '40000');
  await page.locator('.seg input[name=omd][value=for]').check({ force: true });
  await shot(page, '10-opening');
  await submit(page, 'إضافة التاجر');
  await page.waitForFunction(() => document.querySelector('.t-name') && document.querySelector('.t-name').textContent === 'علي');
  assert.strictEqual((await txt(page, '.scale-num bdi')).trim(), '5.000');
  assert.strictEqual((await txt(page, '.scale-2 .cap')).trim(), 'فلوس له عليك');
  await page.goBack(); await page.waitForSelector('#list');
  await page.click('.bar [data-act=newOrder]');
  await submit(page, 'حفظ بقيد الشغل');
  assert((await txt(page, '#sheets .err')).includes('اختر التاجر'));
  await page.selectOption('[name=traderId]', { label: 'علي' });
  await page.fill('[name=title]', 'قداحة باسم حسين');
  await submit(page, 'حفظ بقيد الشغل'); await sheetGone(page);
  await page.waitForSelector('[data-act=deliver]');
  await shot(page, '11-home-pending');
  await page.click('[data-act=tab][data-tab=traders]');
  await shot(page, '12-home-traders');
  tt = await totals(page);
  assert.deepStrictEqual([tt.t.goldOn, tt.t.goldFor, tt.t.moneyOn, tt.t.moneyFor, tt.t.pending], [5000, 2070, 38600, 40000, 1]);
  assert.strictEqual((await txt(page, '.scale-num bdi')).trim(), '5.000');

  /* ---------- 3) البيانات تبقى بعد الإغلاق وإعادة الفتح ---------- */
  const before = await totals(page);
  await page.reload(); await page.waitForSelector('#list');
  let after = await totals(page);
  assert.deepStrictEqual(after.t, before.t); assert.deepStrictEqual(after.c, before.c);
  // وتبقى حتى لو انمسحت وحدة من النسختين
  await page.evaluate(() => localStorage.removeItem('daftar-tujjar:state'));
  await page.reload(); await page.waitForSelector('#list');
  after = await totals(page); assert.deepStrictEqual(after.t, before.t);
  assert(await page.evaluate(() => !!localStorage.getItem('daftar-tujjar:state')), 'second copy healed');
  await page.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open('daftar-tujjar'); r.onsuccess = () => { const d = r.result; const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete('state'); t.oncomplete = () => { d.close(); res(); }; t.onerror = rej; }; r.onerror = rej; }));
  await page.reload(); await page.waitForSelector('#list');
  after = await totals(page); assert.deepStrictEqual(after.t, before.t);

  /* ---------- 4) كشف الحساب ---------- */
  await page.click('#list .row >> text=محمد الصائغ');
  await page.waitForSelector('.t-name');
  await page.click('.tray-acts [data-act=go]');
  await page.waitForSelector('#pages img', { timeout: 20000 });
  assert(await page.locator('[data-act=sharePdf]').isEnabled());
  await shot(page, '13-statement');
  const pdf = await page.evaluate(async () => { const b = new Uint8Array(await DTUI.ui.st.pdf.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return { b64: btoa(s), name: DTUI.ui.st.pdf.name, imgs: DTUI.ui.st.imgs.map(f => f.name + ':' + f.size) }; });
  fs.writeFileSync(OUT + 'statement.pdf', Buffer.from(pdf.b64, 'base64'));
  console.log('pdf:', pdf.name, Buffer.from(pdf.b64, 'base64').length, 'bytes; images:', pdf.imgs.join(' | '));
  // فترة محددة
  await page.click('[data-act=range][data-mode=custom]');
  await page.fill('[data-range=from]', '2026-12-09'); await page.fill('[data-range=to]', '2026-12-10');
  await page.waitForTimeout(1500);
  await page.waitForSelector('#pages img');
  const pdf2 = await page.evaluate(async () => { const b = new Uint8Array(await DTUI.ui.st.pdf.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); });
  fs.writeFileSync(OUT + 'statement-range.pdf', Buffer.from(pdf2, 'base64'));
  await page.goBack(); await page.waitForSelector('.t-name');

  /* ---------- 5) الحذف والتراجع وسلة المحذوفات ---------- */
  await page.locator('[data-act=entry]').first().click();   // أحدث حركة: استلام 4.000
  await page.waitForSelector('#sheets [data-del]');
  await shot(page, '14-entry');
  await page.click('#sheets [data-del]'); await sheetGone(page);
  assert.strictEqual((await txt(page, '.scale-num bdi')).trim(), '1.930');
  await page.click('#toast button');                           // تراجع
  await page.waitForFunction(() => document.querySelector('.scale-num bdi').textContent.trim() === '2.070');
  await page.locator('[data-act=entry]').first().click();
  await page.click('#sheets [data-del]'); await sheetGone(page);
  await page.goBack(); await page.waitForSelector('#list');
  await page.click('[data-act=go][data-to="#/s"]');
  await page.waitForSelector('.card');
  await shot(page, '15-settings');
  await page.click('[data-act=go][data-to="#/trash"]');
  await page.waitForSelector('[data-act=trashItem]');
  await shot(page, '16-trash');
  await page.click('[data-act=trashItem]');
  await page.click('#sheets .menu-item >> text=استرجاع'); await sheetGone(page);
  after = await totals(page); assert.deepStrictEqual(after.t, before.t);

  /* ---------- 6) النسخة الاحتياطية: حفظ، مسح كل شي، استرجاع ---------- */
  const backupJson = await page.evaluate(async () => JSON.stringify(await Store.exportBackup()));
  fs.writeFileSync(OUT + 'backup.json', backupJson);
  await page.evaluate(() => { location.hash = '#/s'; });
  await page.waitForSelector('[data-act=backup]');
  await page.click('.card [data-act=backup]');
  await page.waitForFunction(() => { const b = document.querySelector('#sheets [data-go]'); return b && !b.disabled; });
  await shot(page, '17-backup');
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('#sheets [data-go]');
  const d = await dl;
  if (d) { console.log('backup download:', d.suggestedFilename()); await sheetGone(page); assert.strictEqual((await totals(page)).t.goldOn, before.t.goldOn); assert.strictEqual(await page.evaluate(() => Store.state.backup.changes), 0); }
  else console.log('backup: no download event (share sheet path)');
  // مسح كامل
  await page.evaluate(() => new Promise(res => { localStorage.clear(); const r = indexedDB.deleteDatabase('daftar-tujjar'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
  await page.goto(URL0 + '#/'); await page.reload();
  await page.waitForSelector('.empty');
  assert.strictEqual((await totals(page)).c.traders, 0);
  // ملف غلط
  await page.click('[data-act=go][data-to="#/s"]');
  await page.click('[data-act=restore]');
  await page.setInputFiles('#sheets [data-file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await page.waitForFunction(() => { const e = document.querySelector('#sheets .err'); return e && !e.hidden; });
  assert((await txt(page, '#sheets .err')).includes('مو نسخة'));
  // الملف الصحيح
  await page.setInputFiles('#sheets [data-file]', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupJson) });
  await page.waitForSelector('#sheets .sheet-wrap >> text=تأكيد الاسترجاع');
  await shot(page, '18-restore-confirm');
  await page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]').click();
  await page.waitForSelector('#list');
  after = await totals(page);
  assert.deepStrictEqual(after.t, before.t); assert.deepStrictEqual(after.c, before.c);
  await page.reload(); await page.waitForSelector('#list');
  assert.deepStrictEqual((await totals(page)).t, before.t);

  /* ---------- 7) بدون نت ---------- */
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await page.reload(); await page.waitForSelector('#list');
  assert(await page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls the page');
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('#list');
  assert.deepStrictEqual((await totals(page)).t, before.t);
  await page.evaluate(() => document.fonts.ready);
  const fontOk = await page.evaluate(() => document.fonts.check('600 16px "Plex Arabic"', 'محمد 12'));
  assert(fontOk, 'font available offline');
  // إضافة حركة بدون نت وتبقى بعد إعادة الفتح
  await page.click('#list .row >> text=علي'); await page.waitForSelector('.t-name');
  await page.click('.bar [data-act=move][data-kind=in]');
  await page.fill('[name=gold]', '1.25'); await submit(page, 'تسجيل الاستلام'); await sheetGone(page);
  await page.reload(); await page.waitForSelector('.t-name');
  assert.strictEqual((await txt(page, '.scale-num bdi')).trim(), '3.750');
  await shot(page, '19-offline-trader');
  // كشف الحساب يشتغل بدون نت
  await page.click('.tray-acts [data-act=go]');
  await page.waitForSelector('#pages img', { timeout: 20000 });
  await ctx.setOffline(false);
  const snaps = await page.evaluate(() => Store.listSnapshots());
  console.log('auto snapshots:', snaps.map(s => s.name).join(', '));
  await ctx.close();

  /* ---------- 8) الوضع الليلي ---------- */
  {
    const c2 = await newCtx(browser, { dark: true });
    const p2 = await c2.newPage(); watch(p2, 'dark');
    await p2.goto(URL0); await p2.waitForSelector('.tray .app-name');
    await p2.evaluate(async (json) => { const bk = Store.readBackup(json); await Store.applyBackup(bk); }, backupJson);
    await p2.reload(); await p2.waitForSelector('#list');
    await p2.evaluate(() => document.fonts.ready);
    await shot(p2, '20-dark-home');
    await p2.click('#list .row >> text=محمد الصائغ'); await p2.waitForSelector('.t-name');
    await shot(p2, '21-dark-trader');
    await p2.click('.bar [data-act=move][data-kind=in]');
    await shot(p2, '22-dark-sheet');
    await c2.close();
  }

  await browser.close();
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
  console.log('e2e passed, screenshots:', shots);
})().catch(async e => { console.error('E2E FAILED:', e); if (errors.length) console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); });
