/* صور معاينة نظيفة ببيانات تجريبية */
const { chromium } = require('../tests/pw').playwright;
const fs = require('fs');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-IQ', timezoneId: 'Asia/Baghdad', userAgent: IPHONE, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  const page = await ctx.newPage();
  await page.goto('http://localhost:8765/'); await page.waitForSelector('.tray .app-name');
  const id = await page.evaluate(async () => {
    const s = Store.state; let now = Date.now() - 100000;
    const add = (name, phone) => DT.addTrader(s, { name, phone }, now++);
    const m = add('محمد الصائغ', '07701234567'), a = add('علي الجبوري', ''), h = add('حيدر', ''), k = add('كرار النجفي', '');
    const ord = (t, title, qty, rec, w, wage, del) => { const o = DT.addOrder(s, { traderId: t.id, title, qty, receivedDate: rec }, now++); if (w) DT.deliverOrder(s, o.id, { weightMg: w, wage, wagePerGram: 20000, deliveredDate: del }, now++); return o; };
    ord(k, 'قلادة اسم رقية', 1, '2026-11-20', 1420, 28000, '2026-11-24');
    DT.addMove(s, { traderId: k.id, kind: 'in', goldMg: 1420, money: 28000, date: '2026-11-30' }, now++);
    ord(h, 'قداحة باسم حسين', 1, '2026-12-02', 950, 25000, '2026-12-04');
    DT.addMove(s, { traderId: h.id, kind: 'in', goldMg: 2000, money: 0, date: '2026-12-06', note: 'كسر' }, now++);
    ord(a, 'قلادة اسم بنين', 1, '2026-12-01', 2310, 46000, '2026-12-06');
    ord(a, 'قلادتين اسم ملاك', 2, '2026-12-10');
    ord(m, 'قلادة اسم نور', 1, '2026-12-01', 1180, 23600, '2026-12-05');
    ord(m, 'قلادة اسم زهراء', 2, '2026-12-03', 3250, 65000, '2026-12-08');
    DT.addMove(s, { traderId: m.id, kind: 'in', goldMg: 3000, money: 50000, date: '2026-12-09', note: 'كسر' }, now++);
    ord(m, 'قلادة اسم فاطمة', 1, '2026-12-11');
    await Store.commit(); await Store.markBackedUp(); DTUI.render(); return m.id;
  });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  await page.screenshot({ path: 'out/p1-home.png' });
  await page.click('#list .row >> text=محمد الصائغ'); await page.waitForSelector('.t-name'); await page.waitForTimeout(400);
  await page.screenshot({ path: 'out/p2-trader.png' });
  await page.locator('[data-act=deliver]').first().click(); await page.fill('[name=weight]', '1.35'); await page.waitForTimeout(400);
  await page.screenshot({ path: 'out/p3-deliver.png' });
  await page.click('#sheets [data-x]');
  await page.click('.tray-acts [data-act=go]'); await page.waitForSelector('#pages img'); await page.waitForTimeout(500);
  const b64 = await page.evaluate(async () => { const b = new Uint8Array(await DTUI.ui.st.imgs[0].arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); });
  fs.writeFileSync('out/p4-statement.jpg', Buffer.from(b64, 'base64'));
  await browser.close(); console.log('previews done');
})().catch(e => { console.error(e); process.exit(1); });
