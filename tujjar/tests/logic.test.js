/* فحص منطق الحساب: node tests/logic.test.js */
const assert = require('assert');
const L = require('../src/logic.js');
let n = 0;
function t(name, fn) { fn(); n++; }
const eq = assert.strictEqual, deq = assert.deepStrictEqual;

t('weights parse', () => {
  eq(L.parseWeight('1.180'), 1180);
  eq(L.parseWeight('12'), 12000);
  eq(L.parseWeight('0.5'), 500);
  eq(L.parseWeight('.25'), 250);
  eq(L.parseWeight('١٢٫٣٥'), 12350);
  eq(L.parseWeight('۱۲.۳۵'), 12350);
  eq(L.parseWeight('3,5'), 3500);
  eq(L.parseWeight(''), null);
  assert(isNaN(L.parseWeight('1.2345')));
  assert(isNaN(L.parseWeight('1.2.3')));
  assert(isNaN(L.parseWeight('abc')));
  assert(isNaN(L.parseWeight('.')));
});
t('weights sanitize while typing', () => {
  eq(L.sanitizeWeight('١٢٫٣٥٠٩'), '12.350');
  eq(L.sanitizeWeight('1..2'), '1.2');
  eq(L.sanitizeWeight('abc12,5x'), '12.5');
  eq(L.sanitizeWeight('007'), '7');
  eq(L.sanitizeWeight('0.5'), '0.5');
  eq(L.sanitizeWeight('.5'), '.5');
  eq(L.sanitizeWeight('12.'), '12.');
  eq(L.sanitizeWeight('1234567.1'), '123456.1');
});
t('money parse and format', () => {
  eq(L.parseMoney('275,000'), 275000);
  eq(L.parseMoney('٢٥٠٠٠'), 25000);
  eq(L.parseMoney(''), null);
  assert(isNaN(L.parseMoney('25.5')));
  eq(L.sanitizeMoney('٢٧٥٠٠٠'), '275,000');
  eq(L.sanitizeMoney('0025000'), '25,000');
  eq(L.sanitizeMoney('1,2,3x4'), '1,234');
  eq(L.sanitizeMoney(''), '');
  eq(L.sanitizeMoney('0'), '0');
  eq(L.fmtMoney(1250000), '1,250,000');
  eq(L.fmtMoney(0), '0');
  eq(L.fmtMoney(-500), '-500');
  eq(L.fmtWeight(1180), '1.180');
  eq(L.fmtWeight(12350), '12.350');
  eq(L.fmtWeight(5), '0.005');
  eq(L.fmtWeight(1234567), '1,234.567');
  eq(L.fmtWeight(-3200), '-3.200');
  eq(L.wageFor(1180, 20000), 23600);
  eq(L.wageFor(2500, 15000), 37500);
  eq(L.wageFor(333, 10000), 3330);
});
t('round trip of every weight up to 30g', () => {
  for (let mg = 0; mg <= 30000; mg += 7) eq(L.parseWeight(L.fmtWeight(mg)), mg);
});
t('dates', () => {
  assert(L.isISO('2026-12-12'));
  assert(!L.isISO('2026-02-30'));
  assert(!L.isISO('2026-13-01'));
  assert(!L.isISO('12/12/2026'));
  assert(L.isISO('2028-02-29'));
  eq(L.fmtDate('2026-12-12'), '12/12/2026');
  eq(L.daysBetween('2026-12-10', '2026-12-12'), 2);
  eq(L.daysBetween('2026-02-27', '2026-03-01'), 2);
  eq(L.relDay('2026-12-12', '2026-12-12'), 'اليوم');
  eq(L.relDay('2026-12-11', '2026-12-12'), 'أمس');
  eq(L.relDay('2026-12-10', '2026-12-12'), 'قبل يومين');
  eq(L.relDay('2026-12-05', '2026-12-12'), 'قبل 7 أيام');
  eq(L.relDay('2026-11-25', '2026-12-12'), 'قبل 17 يوم');
  eq(L.relDay('2026-10-01', '2026-12-12'), '01/10/2026');
  eq(L.sinceDay('2026-12-09', '2026-12-12'), 'من 3 أيام');
  deq(L.monthRange('2026-12-12', 0), { from: '2026-12-01', to: '2026-12-31' });
  deq(L.monthRange('2026-12-12', -1), { from: '2026-11-01', to: '2026-11-30' });
  deq(L.monthRange('2026-01-15', -1), { from: '2025-12-01', to: '2025-12-31' });
  deq(L.monthRange('2028-03-31', -1), { from: '2028-02-01', to: '2028-02-29' });
});
t('counts in Arabic', () => {
  eq(L.count(1, L.W.orders), 'توصية واحدة');
  eq(L.count(2, L.W.orders), 'توصيتان');
  eq(L.count(5, L.W.orders), '5 توصيات');
  eq(L.count(11, L.W.orders), '11 توصية');
  eq(L.count(103, L.W.moves), '103 حركات');
});

/* ---- سيناريو كامل ---- */
const s = L.emptyState();
let clock = 1000;
const now = () => (clock += 1000);
const mo = L.addTrader(s, { name: '  محمد   الصائغ ', phone: '0770 123 4567' }, now());
const ali = L.addTrader(s, { name: 'علي', openingGoldMg: 5000, openingMoney: -40000, openingDate: '2026-11-01' }, now());

t('trader basics', () => {
  eq(mo.name, 'محمد الصائغ');
  eq(L.intlPhone(mo.phone), '9647701234567');
  deq(L.balance(s, mo.id), { gold: 0, money: 0 });
  deq(L.balance(s, ali.id), { gold: 5000, money: -40000 });
});

const o1 = L.addOrder(s, { traderId: mo.id, title: 'قلادة اسم نور', qty: 1, receivedDate: '2026-12-01' }, now());
const o2 = L.addOrder(s, { traderId: mo.id, title: 'قلادة اسم زهراء', qty: 2, receivedDate: '2026-12-03' }, now());
const o3 = L.addOrder(s, { traderId: ali.id, title: 'قداحة اسم', qty: 1, receivedDate: '2026-12-02' }, now());

t('pending orders do not count as debt', () => {
  deq(L.balance(s, mo.id), { gold: 0, money: 0 });
  eq(L.pendingOrders(s).length, 3);
  eq(L.pendingOrders(s)[0].id, o1.id);
  eq(L.pendingOrders(s, mo.id).length, 2);
  eq(L.totals(s).pending, 3);
});

L.deliverOrder(s, o1.id, { weightMg: 1180, wage: 23600, wagePerGram: 20000, deliveredDate: '2026-12-05' }, now());
L.deliverOrder(s, o2.id, { weightMg: 3250, wage: 65000, wagePerGram: 20000, deliveredDate: '2026-12-08' }, now());

t('delivered orders add weight and wage', () => {
  deq(L.balance(s, mo.id), { gold: 4430, money: 88600 });
  eq(L.find(s.traders, mo.id).lastWagePerGram, 20000);
  eq(L.pendingOrders(s, mo.id).length, 0);
});

const m1 = L.addMove(s, { traderId: mo.id, kind: 'in', goldMg: 3000, money: 50000, date: '2026-12-09', note: 'كسر' }, now());
const m2 = L.addMove(s, { traderId: mo.id, kind: 'out', goldMg: 500, money: 0, date: '2026-12-10' }, now());
const m3 = L.addMove(s, { traderId: mo.id, kind: 'in', goldMg: 4000, money: 0, date: '2026-12-11' }, now());

t('receipts reduce, handovers add, and the balance can flip to "له"', () => {
  // gold: 4430 - 3000 + 500 - 4000 = -2070 ; money: 88600 - 50000 = 38600
  deq(L.balance(s, mo.id), { gold: -2070, money: 38600 });
  const led = L.ledger(s, mo.id);
  eq(led.length, 5);
  deq(led.map(r => r.balGold), [1180, 4430, 1430, 1930, -2070]);
  deq(led.map(r => r.balMoney), [23600, 88600, 38600, 38600, 38600]);
  eq(L.describe(led[0]), 'توصية: قلادة اسم نور');
  eq(L.describe(led[1]), 'توصية: قلادة اسم زهراء (عدد 2)');
  eq(L.describe(led[2]), 'استلمت منه ذهب وفلوس');
  eq(L.describe(led[3]), 'سلّمته ذهب');
  eq(L.describeFormal(led[2]), 'استلام ذهب ونقد: كسر');
  eq(L.dirWord(-2070), 'له');
  eq(L.dirWord(38600), 'عليه');
});

t('totals across traders', () => {
  const tot = L.totals(s);
  // mo: gold -2070 (له), money 38600 (عليه); ali: gold 5000 (عليه), money -40000 (له)
  eq(tot.goldOn, 5000); eq(tot.goldFor, 2070); eq(tot.moneyOn, 38600); eq(tot.moneyFor, 40000);
  eq(tot.traders, 2); eq(tot.pending, 1);
  const sum = L.summaries(s);
  eq(sum.length, 2);
  eq(sum[0].t.id, mo.id); // آخر نشاط
});

t('statement for a period carries the opening balance', () => {
  const st = L.statement(s, mo.id, '2026-12-09', '2026-12-10');
  deq(st.opening, { gold: 4430, money: 88600 });
  eq(st.rows.length, 2);
  deq(st.sums, { goldOn: 500, goldFor: 3000, moneyOn: 0, moneyFor: 50000 });
  deq(st.closing, { gold: 1930, money: 38600 });
  const all = L.statement(s, mo.id, '', '');
  deq(all.opening, { gold: 0, money: 0 });
  deq(all.sums, { goldOn: 4930, goldFor: 7000, moneyOn: 88600, moneyFor: 50000 });
  deq(all.closing, { gold: -2070, money: 38600 });
  // opening + on - for = closing
  eq(all.opening.gold + all.sums.goldOn - all.sums.goldFor, all.closing.gold);
  eq(st.opening.gold + st.sums.goldOn - st.sums.goldFor, st.closing.gold);
  eq(st.opening.money + st.sums.moneyOn - st.sums.moneyFor, st.closing.money);
  const empty = L.statement(s, mo.id, '2027-01-01', '2027-01-31');
  eq(empty.rows.length, 0);
  deq(empty.closing, { gold: -2070, money: 38600 });
  const al = L.statement(s, ali.id, '', '');
  deq(al.sums, { goldOn: 5000, goldFor: 0, moneyOn: 0, moneyFor: 40000 });
  eq(L.describeFormal(al.rows[0]), 'رصيد سابق');
});

t('edit, undeliver, trash, restore, purge', () => {
  L.updateMove(s, m1.id, { goldMg: 2000 }, now());
  deq(L.balance(s, mo.id), { gold: -1070, money: 38600 });
  L.updateMove(s, m1.id, { goldMg: 3000 }, now());
  L.undeliverOrder(s, o2.id, now());
  deq(L.balance(s, mo.id), { gold: -5320, money: -26400 });
  eq(L.pendingOrders(s, mo.id).length, 1);
  L.deliverOrder(s, o2.id, { weightMg: 3250, wage: 65000, wagePerGram: 20000, deliveredDate: '2026-12-08' }, now());
  deq(L.balance(s, mo.id), { gold: -2070, money: 38600 });
  L.trash(s, 'move', m3.id, now());
  deq(L.balance(s, mo.id), { gold: 1930, money: 38600 });
  eq(L.trashItems(s).length, 1);
  L.restore(s, 'move', m3.id);
  deq(L.balance(s, mo.id), { gold: -2070, money: 38600 });
  L.trash(s, 'trader', ali.id, now());
  eq(L.activeTraders(s).length, 1);
  eq(L.totals(s).traders, 1);
  eq(L.pendingOrders(s).length, 0); // توصية علي تختفي وياه
  eq(L.trashItems(s).length, 1);
  L.restore(s, 'trader', ali.id);
  eq(L.pendingOrders(s).length, 1);
  deq(L.counts(s), { traders: 2, orders: 3, moves: 4 });
});

t('normalize keeps a valid state identical and rejects foreign data', () => {
  const copy = L.normalize(JSON.parse(JSON.stringify(s)));
  deq(copy.traders, s.traders); deq(copy.orders, s.orders); deq(copy.moves, s.moves);
  deq(L.balance(copy, mo.id), L.balance(s, mo.id));
  assert.throws(() => L.normalize({ app: 'something-else', traders: [] }));
  assert.throws(() => L.normalize(null));
  assert.throws(() => L.normalize([]));
  const dirty = L.normalize({ app: L.APP, rev: '7', traders: [{ id: 'a', name: '<b>x</b>' }, { id: 'a', name: 'dup' }, null], orders: [{ id: 'o', traderId: 'zz', title: 'orphan' }, { id: 'p', traderId: 'a', status: 'pending', weightMg: 999 }], moves: [{ id: 'm', traderId: 'a', kind: 'weird' }, { id: 'k', traderId: 'a', kind: 'in', goldMg: -5, money: '1000' }] });
  eq(dirty.rev, 7); eq(dirty.traders.length, 1); eq(dirty.orders.length, 1); eq(dirty.orders[0].weightMg, 0); eq(dirty.moves.length, 1); eq(dirty.moves[0].goldMg, 0); eq(dirty.moves[0].money, 1000);
});

t('purge removes a trader with everything and reports photos', () => {
  const c = L.normalize(JSON.parse(JSON.stringify(s)));
  L.find(c.orders, o3.id).photoId = 'ph1';
  deq(L.purge(c, 'trader', ali.id), ['ph1']);
  deq(L.counts(c), { traders: 1, orders: 2, moves: 3 });
});

t('search folding', () => {
  eq(L.fold('أحمد  الآغا'), 'احمد الاغا');
  eq(L.fold('مُصطفى'), 'مصطفي');
});

t('work stages: private loss log never touches the trader account', () => {
  const w = L.emptyState(); let c = 5000; const nw = () => (c += 1000);
  const tr = L.addTrader(w, { name: 'سجاد' }, nw());
  const o = L.addOrder(w, { traderId: tr.id, title: 'قلادة اسم حوراء', receivedDate: '2026-12-01' }, nw());
  deq(o.stages, []);
  const g1 = L.addStage(w, o.id, { name: 'قص ليزر', beforeMg: 5000, afterMg: 4850, lossMg: 150, date: '2026-12-02' }, nw());
  const g2 = L.addStage(w, o.id, { name: 'بولش', lossMg: 50, date: '2026-12-03', note: 'تلميع ثاني' }, nw());
  L.addStage(w, o.id, { name: 'نقش', lossMg: 5, date: '2026-11-30' }, nw());
  eq(L.orderLoss(o), 205); eq(L.lastAfter(o), 4850);
  deq(w.settings.stageNames, ['قص ليزر', 'بولش', 'نقش']);
  deq(L.balance(w, tr.id), { gold: 0, money: 0 });               // قيد الشغل: ما على التاجر شي
  L.deliverOrder(w, o.id, { weightMg: 1180, wage: 23600, deliveredDate: '2026-12-04' }, nw());
  deq(L.balance(w, tr.id), { gold: 1180, money: 23600 });        // النقص ما ينضاف على التاجر
  const st = L.statement(w, tr.id, '', '');
  eq(st.rows.length, 1); eq(st.rows[0].gold, 1180);
  assert(!JSON.stringify(st).includes('نقص') && !JSON.stringify(st).includes('بولش') && !('stages' in st.rows[0]));
  eq(L.describeFormal(st.rows[0]), 'توصية: قلادة اسم حوراء');
  const dec = L.lossReport(w, '2026-12-01', '2026-12-31');
  eq(dec.total, 200); eq(dec.orders.length, 1); eq(dec.orders[0].loss, 200);
  deq(dec.stages, [{ name: 'قص ليزر', loss: 150, count: 1 }, { name: 'بولش', loss: 50, count: 1 }]);
  eq(dec.deliveredWeight, 1180); eq(dec.deliveredLoss, 200);
  const all = L.lossReport(w, '', '');
  eq(all.total, 205); eq(all.stages.length, 3);
  eq(L.lossReport(w, '2027-01-01', '2027-01-31').orders.length, 0);
  L.updateStage(w, o.id, g2.id, { name: 'بولش', lossMg: 80, date: '2026-12-03' }, nw());
  eq(L.orderLoss(o), 235);
  assert(L.removeStage(w, o.id, g1.id, nw())); eq(L.orderLoss(o), 85); eq(L.lastAfter(o), 0);
  assert(!L.removeStage(w, o.id, 'nope', nw()));
  deq(L.balance(w, tr.id), { gold: 1180, money: 23600 });
  // التوصية المحذوفة أو تاجرها المحذوف ما تدخل بالسجل
  L.trash(w, 'order', o.id, nw()); eq(L.lossReport(w, '', '').total, 0);
  L.restore(w, 'order', o.id); eq(L.lossReport(w, '', '').total, 85);
  L.trash(w, 'trader', tr.id, nw()); eq(L.lossReport(w, '', '').total, 0);
  L.restore(w, 'trader', tr.id);
  // بيانات النسخة القديمة (بدون مراحل) تنقرأ سليمة
  const old = JSON.parse(JSON.stringify(w)); old.orders.forEach(x => delete x.stages); delete old.settings.stageNames;
  const up = L.normalize(old);
  deq(up.orders[0].stages, []); deq(up.settings.stageNames, ['قص ليزر', 'بولش']);
  deq(L.balance(up, tr.id), { gold: 1180, money: 23600 });
  const rt = L.normalize(JSON.parse(JSON.stringify(w)));
  deq(rt.orders[0].stages, w.orders[0].stages); deq(rt.settings.stageNames, w.settings.stageNames);
  const dirty = L.normalize({ app: L.APP, traders: [{ id: 'a', name: 'x' }], orders: [{ id: 'o', traderId: 'a', title: 't', stages: [{ id: 's1', name: ' قص  ليزر ', lossMg: -5, beforeMg: '10' }, { id: 's1', name: 'dup' }, { name: 'noid' }, null, { id: 's2', name: '' }] }], settings: { stageNames: ['', 'بولش', 'بولش', 5] } });
  deq(dirty.orders[0].stages.map(g => [g.name, g.lossMg, g.beforeMg]), [['قص ليزر', 0, 10]]);
  deq(dirty.settings.stageNames, ['بولش', '5']);
});

console.log('logic tests passed:', n);
