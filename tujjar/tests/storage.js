/* فحص حالات تعطل الخزن */
const { chromium } = require('./pw').playwright;
const assert = require('assert');
const URL0 = process.env.DT_URL || 'http://localhost:8765/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // إذا العلم مضبوط: قاعدة البيانات ترفض الفتح (محاكاة لعطل الآيفون)
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('break-idb') === '1') { const orig = indexedDB.open.bind(indexedDB); IDBFactory.prototype.open = function () { throw new Error('simulated idb failure'); }; }
    if (sessionStorage.getItem('break-ls') === '1') { const set = Storage.prototype.setItem; window.__lsSet = set; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'daftar-tujjar:state') throw new Error('quota'); return set.call(this, k, v); }; }
  });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL0); await page.waitForSelector('.tray .app-name');
  await page.evaluate(async () => { const s = Store.state; const t = DT.addTrader(s, { name: 'محمد' }, Date.now()); DT.addMove(s, { traderId: t.id, kind: 'out', goldMg: 1234, money: 0, date: '2026-12-12' }, Date.now()); await Store.commit(); });

  // 1) قاعدة البيانات معطلة والنسخة الثانية سليمة: يشتغل مع تنبيه، والتعديلات تنحفظ
  await page.evaluate(() => sessionStorage.setItem('break-idb', '1'));
  await page.reload(); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => Store.idbOk), false);
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 1234);
  assert((await page.locator('.note').first().innerText()).includes('الخزن الدائم غير متاح'));
  await page.evaluate(async () => { const s = Store.state; DT.addMove(s, { traderId: s.traders[0].id, kind: 'out', goldMg: 1000, money: 0, date: '2026-12-12' }, Date.now()); await Store.commit(); });
  // 2) ترجع قاعدة البيانات: يأخذ الأحدث (النسخة الثانية) ويصلّح القاعدة
  await page.evaluate(() => sessionStorage.removeItem('break-idb'));
  await page.reload(); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => Store.idbOk), true);
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 2234);
  const idbRev = await page.evaluate(() => new Promise(res => { const r = indexedDB.open('daftar-tujjar'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('state'); g.onsuccess = () => res(JSON.parse(g.result).rev); }; }));
  assert.strictEqual(idbRev, await page.evaluate(() => Store.state.rev));
  // 3) النسخة الثانية ما تنكتب (امتلاء): تنحذف، والقاعدة تبقى المصدر
  await page.evaluate(() => sessionStorage.setItem('break-ls', '1'));
  await page.reload(); await page.waitForSelector('#list');
  await page.evaluate(async () => { const s = Store.state; DT.addMove(s, { traderId: s.traders[0].id, kind: 'in', goldMg: 234, money: 0, date: '2026-12-12' }, Date.now()); await Store.commit(); });
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('daftar-tujjar:state')), null);
  await page.reload(); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 2000);
  // 4) القاعدة معطلة والنسخة الثانية مفقودة: يوقف وما يفتح فارغ
  await page.evaluate(() => sessionStorage.setItem('break-idb', '1'));
  await page.reload(); await page.waitForSelector('#retry');
  assert((await page.locator('.gate h1').innerText()).includes('تعذر فتح البيانات'));
  await page.screenshot({ path: require('./pw').OUT + '40-storage-error.png' });
  // 5) بعد زوال العطل كل شي موجود
  await page.evaluate(() => { sessionStorage.removeItem('break-idb'); sessionStorage.removeItem('break-ls'); });
  await page.click('#retry'); await page.waitForSelector('#list');
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 2000);
  assert(await page.evaluate(() => !!localStorage.getItem('daftar-tujjar:state')), 'second copy restored');
  // 6) كل الخزن معطل: يظهر تنبيه أحمر وما ينهار
  await page.evaluate(() => { sessionStorage.setItem('break-ls', '1'); });
  await page.reload(); await page.waitForSelector('#list');
  await page.evaluate(() => { window.__open = IDBFactory.prototype.open; IDBFactory.prototype.open = function () { throw new Error('x'); }; });
  const failed = await page.evaluate(async () => { const real = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function () { throw new Error('tx fail'); }; try { document.querySelector('#list .row').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('.bar [data-act=move][data-kind=in]').click(); await new Promise(r => setTimeout(r, 200)); const f = document.querySelector('#sheets form'); f.elements.gold.value = '1'; f.querySelector('button[type=submit]').click(); await new Promise(r => setTimeout(r, 800)); return { err: (document.querySelector('#sheets .err') || {}).textContent || '', banner: (document.querySelector('.note.bad') || {}).textContent || '' }; } finally { IDBDatabase.prototype.transaction = real; } });
  console.log('total failure handled:', JSON.stringify(failed));
  assert(failed.err.includes('ما انحفظت') && failed.banner.includes('ما انحفظ'));
  // الذاكرة رجعت لآخر حالة محفوظة، وإعادة المحاولة بعد زوال العطل تضيف الحركة مرة وحدة فقط
  assert.strictEqual(await page.evaluate(() => DT.totals(Store.state).goldOn), 2000);
  const movesBefore = await page.evaluate(() => Store.state.moves.length);
  await page.evaluate(() => { IDBFactory.prototype.open = window.__open; Storage.prototype.setItem = window.__lsSet; sessionStorage.removeItem('break-ls'); });
  const retried = await page.evaluate(async () => { const f = document.querySelector('#sheets form'); f.querySelector('button[type=submit]').click(); await new Promise(r => setTimeout(r, 800)); return { moves: Store.state.moves.length, gold: DT.totals(Store.state).goldOn, sheets: document.querySelectorAll('#sheets .sheet-wrap').length, banner: !!document.querySelector('.note.bad') }; });
  console.log('retry:', JSON.stringify(retried));
  assert.strictEqual(retried.moves, movesBefore + 1); assert.strictEqual(retried.gold, 1000); assert.strictEqual(retried.sheets, 0); assert.strictEqual(retried.banner, false);
  await ctx.close(); await browser.close();
  if (errors.length) { console.log('ERRORS', errors); process.exit(1); }
  console.log('storage tests passed');
})().catch(e => { console.error('STORAGE TEST FAILED', e); process.exit(1); });
