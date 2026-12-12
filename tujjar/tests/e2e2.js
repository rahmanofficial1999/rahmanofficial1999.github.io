/* فحص إضافي: الصور، التعديلات، البحث، كشف طويل، التنقل، النسخ التلقائية */
const { chromium } = require('./pw').playwright;
const fs = require('fs');
const assert = require('assert');
const sharp = require('./pw').load('sharp');
const URL0 = process.env.DT_URL || 'http://localhost:8765/';
const OUT = require('./pw').OUT;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const errors = [];
const txt = (page, sel) => page.locator(sel).first().innerText();
async function submit(page, label) { await page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]', { hasText: label }).click(); }
async function sheetGone(page) { await page.waitForFunction(() => document.querySelectorAll('#sheets .sheet-wrap').length === 0); }
async function shot(page, name) { await page.waitForTimeout(350); await page.screenshot({ path: OUT + name + '.png' }); }
const bal = (page, id) => page.evaluate((id) => DT.balance(Store.state, id), id);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-IQ', timezoneId: 'Asia/Baghdad', userAgent: IPHONE, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL0); await page.waitForSelector('.tray .app-name');

  /* ---- صورة مع التوصية ---- */
  const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 200, g: 170, b: 60 } } }).jpeg().toBuffer();
  await page.click('[data-act=newTrader]'); await page.fill('[name=name]', 'حسن'); await submit(page, 'إضافة التاجر'); await page.waitForSelector('.t-name');
  const tid = await page.evaluate(() => Store.state.traders[0].id);
  await page.click('.bar [data-act=newOrder]');
  await page.fill('[name=title]', 'قلادة اسم فاطمة');
  await page.setInputFiles('#sheets [data-file]', { name: 'p.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.waitForFunction(() => { const i = document.querySelector('#sheets [data-prev] img'); return i && i.src.indexOf('data:image/jpeg') === 0; });
  await shot(page, '30-order-photo');
  await submit(page, 'حفظ بقيد الشغل'); await sheetGone(page);
  const ph = await page.evaluate(async () => { const o = Store.state.orders[0]; const d = await Store.getPhoto(o.photoId); const im = new Image(); im.src = d; await im.decode(); return { id: o.photoId, len: d.length, w: im.naturalWidth, h: im.naturalHeight }; });
  assert(ph.id && ph.w === 1100 && ph.h === 733, 'photo shrunk: ' + JSON.stringify(ph));
  console.log('photo stored', ph.w + 'x' + ph.h, Math.round(ph.len / 1024) + 'KB');
  await page.waitForFunction(() => { const i = document.querySelector('.row .thumb img'); return i && i.naturalWidth > 0; });
  await shot(page, '31-pending-photo');
  await page.click('.row .thumb'); await page.waitForSelector('.viewer img'); await page.click('.viewer'); 
  // تفاصيل التوصية ثم تعديلها وحذف الصورة
  await page.click('[data-act=order]'); await page.waitForSelector('#sheets [data-edit]');
  await shot(page, '32-pending-detail');
  await page.click('#sheets [data-edit]');
  await page.fill('[name=title]', 'قلادة اسم فاطمة الزهراء'); await page.fill('[name=qty]', '3');
  await page.click('#sheets [data-rm]');
  await submit(page, 'حفظ'); await sheetGone(page);
  const o1 = await page.evaluate(async (pid) => { const o = Store.state.orders[0]; return { title: o.title, qty: o.qty, photoId: o.photoId, old: await Store.getPhoto(pid) }; }, ph.id);
  assert.deepStrictEqual(o1, { title: 'قلادة اسم فاطمة الزهراء', qty: 3, photoId: '', old: null });

  /* ---- حفظ وتسليم الآن ---- */
  await page.click('.bar [data-act=newOrder]');
  await page.fill('[name=title]', 'خاتم');
  await page.locator('#sheets button[type=submit]', { hasText: 'حفظ وتسليم الآن' }).click();
  await page.waitForSelector('#sheets [name=weight]');
  await page.fill('[name=weight]', '2.5'); await page.fill('[name=wage]', '30000');
  await submit(page, 'تسليم وتسجيل على التاجر'); await sheetGone(page);
  assert.deepStrictEqual(await bal(page, tid), { gold: 2500, money: 30000 });
  /* ---- تعديل التسليم ---- */
  await page.locator('[data-act=entry]').first().click(); await page.click('#sheets [data-edit]');
  await page.fill('[name=weight]', '2.75'); await page.fill('[name=wage]', '35000');
  assert((await txt(page, '#sheets .preview')).replace(/\s+/g, ' ').includes('2.750 غم عليه'));
  await submit(page, 'حفظ'); await sheetGone(page);
  assert.deepStrictEqual(await bal(page, tid), { gold: 2750, money: 35000 });
  /* ---- رجّعها لقيد الشغل ---- */
  await page.locator('[data-act=entry]').first().click(); await page.click('#sheets [data-undo]'); await sheetGone(page);
  assert.deepStrictEqual(await bal(page, tid), { gold: 0, money: 0 });
  assert.strictEqual(await page.locator('[data-act=deliver]').count(), 2);
  /* ---- حركة ثم تعديلها ---- */
  await page.click('.bar [data-act=move][data-kind=out]'); await page.fill('[name=gold]', '10'); await submit(page, 'تسجيل التسليم'); await sheetGone(page);
  await page.locator('[data-act=entry]').first().click(); await page.click('#sheets [data-edit]');
  assert.strictEqual(await page.inputValue('[name=gold]'), '10.000');
  await page.fill('[name=gold]', '8'); await page.fill('[name=money]', '5000');
  assert((await txt(page, '#sheets .preview')).replace(/\s+/g, ' ').includes('8.000 غم عليه'));
  await submit(page, 'حفظ'); await sheetGone(page);
  assert.deepStrictEqual(await bal(page, tid), { gold: 8000, money: 5000 });
  /* ---- تعديل بيانات التاجر + حذف واسترجاع ---- */
  await page.click('[data-act=traderMenu]'); await page.click('#sheets .menu-item >> text=تعديل بيانات التاجر');
  await page.fill('[name=name]', 'حسن الكاظمي'); await page.fill('[name=phone]', '٠٧٨١ ٢٢٢ ٣٣٣٣'); await submit(page, 'حفظ'); await sheetGone(page);
  assert.strictEqual(await txt(page, '.t-name'), 'حسن الكاظمي');
  assert.strictEqual(await page.evaluate(() => Store.state.traders[0].phone), '0781 222 3333');
  assert.strictEqual(await page.getAttribute('.tray-acts a[href^="whatsapp"]', 'href'), 'whatsapp://send?phone=9647812223333');
  await shot(page, '33-trader-after-edits');
  await page.click('[data-act=traderMenu]'); await page.click('#sheets .menu-item >> text=حذف التاجر');
  await page.waitForSelector('#sheets .sheet-wrap >> text=حسابه مو خالص');
  await shot(page, '34-delete-trader');
  await page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]').click();
  await page.waitForSelector('.empty');
  assert.strictEqual(await page.evaluate(() => DT.activeTraders(Store.state).length), 0);
  assert.strictEqual(await page.evaluate(() => location.hash), '#/');
  await page.click('#toast button');   // تراجع
  await page.waitForSelector('#list .row');
  assert.deepStrictEqual(await bal(page, tid), { gold: 8000, money: 5000 });

  /* ---- بيانات المحل ---- */
  await page.click('[data-act=go][data-to="#/s"]'); await page.click('[data-act=shopInfo]');
  await page.fill('[name=shopName]', 'مجوهرات الأزهر'); await submit(page, 'حفظ'); await sheetGone(page);

  /* ---- التنقل: رجوع من الإعدادات للرئيسية، ومن الكشف للتاجر ---- */
  await page.click('[data-act=back]'); await page.waitForSelector('#list');
  await page.click('#list .row'); await page.waitForSelector('.t-name');
  await page.click('.tray-acts [data-act=go]'); await page.waitForSelector('#pages img');
  await page.click('#pages'); assert(await page.evaluate(() => document.querySelector('#pages').classList.contains('zoom')));
  await shot(page, '35-statement-zoom');
  await page.click('[data-act=back]'); await page.waitForSelector('.t-name');
  await page.click('[data-act=back]'); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => location.hash), '#/');
  // فتح رابط داخلي مباشرة ثم رجوع (بدون تاريخ تصفح)
  await page.goto(URL0 + '#/t/' + tid + '/k'); await page.reload(); await page.waitForSelector('#pages img');
  await page.click('[data-act=back]'); await page.waitForSelector('.t-name');
  await page.click('[data-act=back]'); await page.waitForSelector('#list');

  /* ---- بيانات كثيرة: 40 تاجر و 3000 حركة ---- */
  const big = await page.evaluate(async () => {
    const s = Store.state; let now = Date.now();
    const names = ['كريم', 'سجاد', 'مصطفى', 'أحمد', 'ياسر', 'عمر', 'زيد', 'حيدر', 'علاء', 'مهند'];
    let firstId = null;
    for (let i = 0; i < 40; i++) {
      const t = DT.addTrader(s, { name: names[i % 10] + ' ' + (i + 1) }, now++);
      if (!firstId) firstId = t.id;
      const count = i === 0 ? 400 : 67;
      for (let k = 0; k < count; k++) {
        const day = String(1 + (k % 28)).padStart(2, '0'), mon = String(1 + (Math.floor(k / 28) % 12)).padStart(2, '0');
        const date = '2026-' + mon + '-' + day;
        if (k % 3 === 0) { const o = DT.addOrder(s, { traderId: t.id, title: 'قلادة اسم رقم ' + k + (k % 9 === 0 ? ' بخط الثلث مع سلسلة طويلة وتطعيم إضافي' : ''), qty: 1 + (k % 3), receivedDate: date }, now++); DT.deliverOrder(s, o.id, { weightMg: 1000 + (k * 37) % 4000, wage: 20000 + (k % 7) * 2500, wagePerGram: 0, deliveredDate: date }, now++); }
        else DT.addMove(s, { traderId: t.id, kind: k % 3 === 1 ? 'in' : 'out', goldMg: (k * 53) % 3000, money: k % 2 ? 25000 : 0, date: date, note: k % 5 === 0 ? 'ملاحظة قصيرة' : '' }, now++);
      }
    }
    const t0 = performance.now(); await Store.commit(); const t1 = performance.now();
    DTUI.render(); const t2 = performance.now();
    return { firstId, save: Math.round(t1 - t0), render: Math.round(t2 - t1), bytes: JSON.stringify(s).length, c: DT.counts(s) };
  });
  console.log('big data:', JSON.stringify(big));
  await page.waitForSelector('[data-search]');
  await page.fill('[data-search]', 'احمد');
  assert.strictEqual(await page.locator('#list .row:not([hidden])').count(), 4);
  await shot(page, '36-search');
  await page.fill('[data-search]', 'ماكو هيج اسم');
  assert(await page.locator('#no-match').isVisible());
  await page.fill('[data-search]', '');
  await page.goto(URL0 + '#/t/' + big.firstId); await page.waitForSelector('.t-name');
  assert.strictEqual(await page.locator('[data-act=entry]').count(), 60);
  await page.click('[data-act=showAll]');
  assert.strictEqual(await page.locator('[data-act=entry]').count(), 400);
  const t0 = Date.now();
  await page.click('.tray-acts [data-act=go]');
  await page.waitForFunction(() => location.hash.endsWith('/k') && DTUI.ui.st && DTUI.ui.st.pdf && document.querySelectorAll('#pages img').length > 1, null, { timeout: 60000 });
  const info = await page.evaluate(async () => { const f = DTUI.ui.st.pdf; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return { size: f.size, pages: DTUI.ui.st.imgs.length, b64: btoa(s) }; });
  console.log('long statement:', info.pages, 'pages,', Math.round(info.size / 1024), 'KB, built in', Date.now() - t0, 'ms');
  fs.writeFileSync(OUT + 'statement-long.pdf', Buffer.from(info.b64, 'base64'));
  // تطابق مجاميع الكشف مع الرصيد
  const chk = await page.evaluate((id) => { const st = DT.statement(Store.state, id, '', ''); const b = DT.balance(Store.state, id); return st.sums.goldOn - st.sums.goldFor === b.gold && st.sums.moneyOn - st.sums.moneyFor === b.money && st.closing.gold === b.gold; }, big.firstId);
  assert(chk, 'statement sums equal balance');
  // إعادة فتح مع بيانات كثيرة
  const t1 = Date.now(); await page.goto(URL0 + '#/'); await page.reload(); await page.waitForSelector('#list'); console.log('reload with big data:', Date.now() - t1, 'ms');
  assert.strictEqual((await page.evaluate(() => DT.counts(Store.state))).traders, 41);

  /* ---- النسخ التلقائية: استرجاع نسخة اليوم يرجّع لما قبل البيانات الكثيرة؟ (النسخة تنأخذ أول فتح باليوم) ---- */
  const snaps = await page.evaluate(() => Store.listSnapshots());
  console.log('snapshots:', JSON.stringify(snaps.map(s => [s.name, s.traders, s.orders + s.moves])));
  await page.click('[data-act=go][data-to="#/s"]'); await page.click('[data-act=restore]');
  await page.waitForSelector('#sheets [data-snap]');
  await shot(page, '37-restore-snaps');
  await page.locator('#sheets [data-snap]').first().click();
  await page.locator('#sheets .sheet-wrap').last().locator('button[type=submit]').click();
  await page.waitForSelector('#list');
  const after = await page.evaluate(() => DT.counts(Store.state));
  console.log('after snapshot restore:', JSON.stringify(after));
  assert.strictEqual(after.traders, snaps[0].traders);
  const snaps2 = await page.evaluate(() => Store.listSnapshots());
  assert(snaps2.some(s => s.name === 'pre-restore' && s.traders === 41), 'pre-restore snapshot kept');

  await ctx.close(); await browser.close();
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
  console.log('e2e2 passed');
})().catch(e => { console.error('E2E2 FAILED:', e); if (errors.length) console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); });
