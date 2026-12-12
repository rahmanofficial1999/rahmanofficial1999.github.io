/* فحص سجل الشغل الخاص: مراحل ونقص، تبويب «سجلي»، وعدم ظهور أي نقص للتاجر */
const { chromium } = require('./pw').playwright;
const fs = require('fs');
const assert = require('assert');
const URL0 = process.env.DT_URL || 'http://localhost:8765/';
const OUT = require('./pw').OUT;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const errors = [];
const txt = (page, sel) => page.locator(sel).first().innerText();
const top = (page) => page.locator('#sheets .sheet-wrap').last();
async function submit(page, label) { await top(page).locator('button[type=submit]', { hasText: label }).click(); }
async function sheets(page, n) { await page.waitForFunction((n) => document.querySelectorAll('#sheets .sheet-wrap').length === n, n); }
async function shot(page, name) { await page.waitForTimeout(350); await page.screenshot({ path: OUT + name + '.png' }); }
const flat = (s) => s.replace(/\s+/g, ' ');

(async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-IQ', timezoneId: 'Asia/Baghdad', userAgent: IPHONE, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL0); await page.waitForSelector('.tray .app-name');
  await page.evaluate(() => document.fonts.ready);

  // تاجر وتوصية
  await page.click('[data-act=newTrader]'); await page.fill('[name=name]', 'محمد الصائغ'); await submit(page, 'إضافة التاجر'); await page.waitForSelector('.t-name');
  await page.click('.bar [data-act=newOrder]'); await page.fill('[name=title]', 'قلادة اسم نور'); await submit(page, 'حفظ بقيد الشغل'); await sheets(page, 0);
  const ids = await page.evaluate(() => ({ t: Store.state.traders[0].id, o: Store.state.orders[0].id }));

  // تفاصيل التوصية: زر سجل الشغل بدون أي رقم
  await page.click('[data-act=order]'); await page.waitForSelector('#sheets [data-work]');
  assert(!(await top(page).innerText()).includes('نقص'), 'order detail shows no loss');
  await page.click('#sheets [data-work]'); await sheets(page, 2);
  assert(flat(await top(page).innerText()).includes('ما مسجّل شي بعد'));
  await shot(page, '50-work-empty');

  // مرحلة 1: قص ليزر من الوزن قبل وبعد
  await top(page).locator('[data-add]').click(); await sheets(page, 3);
  assert.strictEqual(await page.locator('#sheets input[name=stage]:checked').inputValue(), 'قص ليزر');
  await submit(page, 'حفظ');
  assert((await txt(page, '#sheets .sheet-wrap:last-child .err')).includes('اكتب النقص'));
  await page.fill('[name=before]', '٥'); await page.fill('[name=after]', '4.85');
  assert.strictEqual(await page.inputValue('[name=loss]'), '0.150');
  await shot(page, '51-stage-laser');
  await submit(page, 'حفظ'); await sheets(page, 2);
  // مرحلة 2: البولش تنختار تلقائياً، والوزن قبل يتعبأ من المرحلة السابقة، والنقص مباشر
  await top(page).locator('[data-add]').click(); await sheets(page, 3);
  assert.strictEqual(await page.locator('#sheets input[name=stage]:checked').inputValue(), 'بولش');
  assert.strictEqual(await page.inputValue('[name=before]'), '4.850');
  await page.fill('[name=before]', ''); await page.fill('[name=loss]', '0.05'); await page.fill('[name=note]', 'تلميع مرتين');
  await submit(page, 'حفظ'); await sheets(page, 2);
  // مرحلة 3: اسم جديد
  await top(page).locator('[data-add]').click(); await sheets(page, 3);
  await page.locator('#sheets input[name=stage][value=""]').check({ force: true });
  await page.waitForSelector('#sheets [data-other]:not([hidden])');
  await submit(page, 'حفظ');
  assert((await txt(page, '#sheets .sheet-wrap:last-child .err')).includes('اسم المرحلة'));
  await page.fill('[name=other]', 'نقش'); await page.fill('[name=loss]', '0.005');
  await submit(page, 'حفظ'); await sheets(page, 2);
  let o = await page.evaluate((id) => { const o = DT.find(Store.state.orders, id); return { loss: DT.orderLoss(o), names: o.stages.map(g => g.name), losses: o.stages.map(g => g.lossMg), set: Store.state.settings.stageNames }; }, ids.o);
  assert.deepStrictEqual(o, { loss: 205, names: ['قص ليزر', 'بولش', 'نقش'], losses: [150, 50, 5], set: ['قص ليزر', 'بولش', 'نقش'] });
  assert(flat(await top(page).innerText()).includes('مجموع النقص 0.205 غم'));
  await shot(page, '52-work-list');
  // وزن غلط: بعد أكبر من قبل
  await top(page).locator('[data-add]').click(); await sheets(page, 3);
  await page.fill('[name=before]', '1'); await page.fill('[name=after]', '2'); await page.fill('[name=loss]', '');
  await submit(page, 'حفظ');
  assert((await txt(page, '#sheets .sheet-wrap:last-child .err')).includes('أكبر من الوزن قبلها'));
  await top(page).locator('[data-x]').click(); await sheets(page, 2);
  // تعديل مرحلة ثم حذف مرحلة
  await top(page).locator('[data-stage]').nth(1).click(); await sheets(page, 3);
  assert.strictEqual(await page.inputValue('[name=loss]'), '0.050');
  await page.fill('[name=loss]', '0.08'); await submit(page, 'حفظ'); await sheets(page, 2);
  await top(page).locator('[data-stage]').nth(2).click(); await sheets(page, 3);
  await top(page).locator('button', { hasText: 'حذف المرحلة' }).click(); await sheets(page, 2);
  o = await page.evaluate((id) => { const o = DT.find(Store.state.orders, id); return { loss: DT.orderLoss(o), n: o.stages.length }; }, ids.o);
  assert.deepStrictEqual(o, { loss: 230, n: 2 });
  await top(page).locator('[data-x]').click(); await sheets(page, 1);
  await top(page).locator('[data-x]').click(); await sheets(page, 0);

  // صفحة التاجر ما بيها أي أثر للنقص
  const traderHtml = await page.evaluate(() => document.querySelector('#app').innerText);
  assert(!traderHtml.includes('نقص') && !traderHtml.includes('0.230') && !traderHtml.includes('بولش'), 'trader page shows nothing of the loss');
  assert.deepStrictEqual(await page.evaluate((id) => DT.balance(Store.state, id), ids.t), { gold: 0, money: 0 });

  // التسليم: الوزن ما يتعبأ تلقائياً، والنقص ما ينضاف على التاجر
  await page.click('[data-act=deliver]'); await page.waitForSelector('#sheets [name=weight]');
  assert.strictEqual(await page.inputValue('[name=weight]'), '');
  assert(!(await top(page).innerText()).includes('نقص'));
  await page.fill('[name=weight]', '1.18'); await page.fill('[name=wage]', '23600');
  await submit(page, 'تسليم وتسجيل على التاجر'); await sheets(page, 0);
  assert.deepStrictEqual(await page.evaluate((id) => DT.balance(Store.state, id), ids.t), { gold: 1180, money: 23600 });
  // سجل الشغل من تفاصيل الحركة المسلّمة: يظهر الذهب المستعمل
  await page.locator('[data-act=entry]').first().click(); await page.waitForSelector('#sheets [data-work]');
  assert(!(await top(page).innerText()).includes('نقص'), 'delivered entry detail shows no loss');
  await page.click('#sheets [data-work]'); await sheets(page, 2);
  const wtxt = flat(await top(page).innerText());
  assert(wtxt.includes('مجموع النقص 0.230 غم') && wtxt.includes('الوزن المسلّم 1.180 غم') && wtxt.includes('1.410 غم'), wtxt);
  await shot(page, '53-work-delivered');
  await top(page).locator('[data-x]').click(); await top(page).locator('[data-x]').click(); await sheets(page, 0);

  // كشف الحساب: نفس أرقام التاجر فقط، بدون أي نقص
  const st = await page.evaluate((id) => { const s = DT.statement(Store.state, id, '', ''); return { json: JSON.stringify(s), desc: s.rows.map(r => DT.describeFormal(r)), closing: s.closing }; }, ids.t);
  assert(!st.json.includes('نقص') && !st.json.includes('بولش') && !st.json.includes('stages') && !st.json.includes('230'), 'statement data carries no loss');
  assert.deepStrictEqual(st.desc, ['توصية: قلادة اسم نور']); assert.deepStrictEqual(st.closing, { gold: 1180, money: 23600 });
  await page.click('.tray-acts [data-act=go]');
  await page.waitForFunction(() => location.hash.endsWith('/k') && DTUI.ui.st && DTUI.ui.st.pdf && document.querySelectorAll('#pages img').length === 1, null, { timeout: 20000 });
  const b64 = await page.evaluate(async () => { const b = new Uint8Array(await DTUI.ui.st.pdf.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); });
  fs.writeFileSync(OUT + 'statement-v11.pdf', Buffer.from(b64, 'base64'));
  await page.goBack(); await page.waitForSelector('.t-name');

  // توصية ثانية قيد الشغل بنقص بتاريخ الشهر الماضي + تبويب «سجلي»
  await page.evaluate(async (tid) => { const s = Store.state; const o = DT.addOrder(s, { traderId: tid, title: 'قلادة اسم زهراء', receivedDate: '2026-11-20' }, Date.now()); DT.addStage(s, o.id, { name: 'قص ليزر', lossMg: 300, date: '2026-11-21' }, Date.now() + 1); await Store.commit(); }, ids.t);
  await page.goBack(); await page.waitForSelector('#list');
  await page.click('[data-act=tab][data-tab=mine]'); await page.waitForSelector('.loss');
  let mine = flat(await page.locator('.scroll').innerText());
  assert(mine.includes('مجموع النقص 0.230 غم') && mine.includes('قص ليزر 0.150 غم') && mine.includes('بولش 0.080 غم'), mine);
  assert(mine.includes('نقص 0.230 غم على وزن 1.180 غم، يعني 19.5% من وزنها'), mine);
  assert.strictEqual(await page.locator('[data-act=work]').count(), 1);
  await shot(page, '54-mine-month');
  await page.click('[data-act=mine][data-mode=prev]'); await page.waitForFunction(() => document.querySelector('.loss-num').textContent.includes('0.300'));
  mine = flat(await page.locator('.scroll').innerText()); assert(mine.includes('قيد الشغل') && !mine.includes('من وزنها'));
  await page.click('[data-act=mine][data-mode=all]'); await page.waitForFunction(() => document.querySelector('.loss-num').textContent.includes('0.530'));
  assert.strictEqual(await page.locator('[data-act=work]').count(), 2);
  await shot(page, '55-mine-all');
  // فتح سجل الشغل من التبويب وإضافة مرحلة يحدّث المجموع
  await page.locator('[data-act=work]').first().click(); await sheets(page, 1);
  await top(page).locator('[data-add]').click(); await sheets(page, 2);
  await page.fill('[name=loss]', '0.02'); await submit(page, 'حفظ'); await sheets(page, 1);
  await page.waitForFunction(() => document.querySelector('.loss-num').textContent.includes('0.550'));
  await top(page).locator('[data-x]').click(); await sheets(page, 0);

  // يبقى بعد إعادة الفتح، وبالنسخة الاحتياطية
  await page.reload(); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => DT.lossReport(Store.state, '', '').total), 550);
  const json = await page.evaluate(async () => JSON.stringify(await Store.exportBackup()));
  const back = await page.evaluate((j) => { const b = Store.readBackup(j); return { total: DT.lossReport(b.state, '', '').total, names: b.state.settings.stageNames }; }, json);
  assert.deepStrictEqual(back, { total: 550, names: ['قص ليزر', 'بولش', 'نقش'] });
  // التبويب فارغ برسالة واضحة إذا ماكو نقص بالفترة
  await page.evaluate(async () => { Store.state.orders.forEach(o => { o.stages = []; }); await Store.commit(); DTUI.render(); });
  await page.click('[data-act=tab][data-tab=mine]');
  assert(flat(await page.locator('.scroll').innerText()).includes('ما مسجّل نقص بهذه الفترة'));

  await ctx.close(); await browser.close();
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
  console.log('e2e3 (work log) passed');
})().catch(e => { console.error('E2E3 FAILED:', e); if (errors.length) console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); });
