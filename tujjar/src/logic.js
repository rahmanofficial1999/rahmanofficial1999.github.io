/* دفتر التجار — منطق الحساب (بدون واجهة، يشتغل بالمتصفح وبالفحص الآلي) */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DT = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var L = {};
  L.APP = 'daftar-tujjar';
  L.SCHEMA = 1;
  L.STAGES = ['قص ليزر', 'بولش'];

  /* ---------- أدوات صغيرة ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function int(v, d) { v = Number(v); return isFinite(v) ? Math.round(v) : (d || 0); }
  function str(v, max) { v = v == null ? '' : String(v); return v.length > max ? v.slice(0, max) : v; }
  function clean(v, max) { return str(v, max || 300).replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  L.find = find;
  L.clean = clean;

  L.uid = function () {
    var c = (typeof crypto !== 'undefined') ? crypto : null;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    var s = Date.now().toString(36) + '-';
    for (var i = 0; i < 14; i++) s += Math.floor(Math.random() * 36).toString(36);
    return s;
  };

  /* ---------- الأرقام ---------- */
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';
  L.toLatinDigits = function (s) {
    return String(s == null ? '' : s)
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); });
  };

  /* يرتب ما يكتبه المستخدم بخانة الوزن: أرقام وفاصلة عشرية وحدة وثلاث مراتب */
  L.sanitizeWeight = function (s) {
    var t = L.toLatinDigits(s).replace(/[٫,،]/g, '.').replace(/[^0-9.]/g, '');
    var i = t.indexOf('.');
    if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '');
    var p = t.split('.');
    p[0] = p[0].replace(/^0+(?=\d)/, '').slice(0, 6);
    if (p.length > 1) return p[0] + '.' + p[1].slice(0, 3);
    return p[0];
  };
  /* يرتب خانة المبلغ: أرقام فقط مع فواصل الآلاف */
  L.sanitizeMoney = function (s) {
    var t = L.toLatinDigits(s).replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
    return t === '' ? '' : L.group(t);
  };
  /* نص الوزن إلى ملّيغرام: null للفارغ و NaN للخطأ */
  L.parseWeight = function (s) {
    var t = L.toLatinDigits(s).replace(/[\s‎‏]/g, '').replace(/[٫,،]/g, '.');
    if (t === '') return null;
    if (!/^\d*\.?\d*$/.test(t) || t === '.') return NaN;
    var p = t.split('.');
    var frac = p[1] || '';
    if (frac.length > 3) return NaN;
    frac = (frac + '000').slice(0, 3);
    var v = parseInt(p[0] || '0', 10) * 1000 + parseInt(frac, 10);
    return isFinite(v) ? v : NaN;
  };
  /* نص المبلغ إلى دنانير صحيحة */
  L.parseMoney = function (s) {
    var t = L.toLatinDigits(s).replace(/[\s,٬‎‏]/g, '');
    if (t === '') return null;
    if (!/^\d+$/.test(t)) return NaN;
    var v = parseInt(t, 10);
    return isFinite(v) ? v : NaN;
  };
  L.group = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  L.fmtWeight = function (mg) {
    mg = Math.round(Number(mg) || 0);
    var neg = mg < 0; mg = Math.abs(mg);
    return (neg ? '-' : '') + L.group(Math.floor(mg / 1000)) + '.' + ('000' + (mg % 1000)).slice(-3);
  };
  L.fmtMoney = function (n) {
    n = Math.round(Number(n) || 0);
    var neg = n < 0; n = Math.abs(n);
    return (neg ? '-' : '') + L.group(n);
  };
  /* الأجور = الوزن × أجور الغرام */
  L.wageFor = function (weightMg, perGram) { return Math.round((weightMg * perGram) / 1000); };

  /* ---------- التواريخ ---------- */
  L.todayISO = function (d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  L.isISO = function (s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    if (m < 1 || m > 12 || d < 1) return false;
    var dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return d <= dim;
  };
  L.fmtDate = function (iso) { return L.isISO(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; };
  function dayNum(iso) { return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000); }
  L.daysBetween = function (a, b) { return dayNum(b) - dayNum(a); };
  L.relDay = function (iso, today) {
    if (!L.isISO(iso)) return '';
    var d = L.daysBetween(iso, today || L.todayISO());
    if (d === 0) return 'اليوم';
    if (d === 1) return 'أمس';
    if (d === 2) return 'قبل يومين';
    if (d >= 3 && d <= 10) return 'قبل ' + d + ' أيام';
    if (d >= 11 && d <= 30) return 'قبل ' + d + ' يوم';
    return L.fmtDate(iso);
  };
  L.sinceDay = function (iso, today) {
    if (!L.isISO(iso)) return '';
    var d = L.daysBetween(iso, today || L.todayISO());
    if (d <= 0) return 'اليوم';
    if (d === 1) return 'من أمس';
    if (d === 2) return 'من يومين';
    if (d <= 10) return 'من ' + d + ' أيام';
    return 'من ' + d + ' يوم';
  };
  L.monthRange = function (todayIso, offset) {
    var y = +todayIso.slice(0, 4), m = +todayIso.slice(5, 7) - 1 + (offset || 0);
    var a = new Date(Date.UTC(y, m, 1)), b = new Date(Date.UTC(y, m + 1, 0));
    function iso(d) { return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
    return { from: iso(a), to: iso(b) };
  };

  /* ---------- صيغ العدد ---------- */
  L.count = function (n, f) {
    if (n === 1) return f[0];
    if (n === 2) return f[1];
    var r = n % 100;
    if (r >= 3 && r <= 10) return n + ' ' + f[2];
    return n + ' ' + f[3];
  };
  L.W = {
    orders: ['توصية واحدة', 'توصيتان', 'توصيات', 'توصية'],
    moves: ['حركة واحدة', 'حركتان', 'حركات', 'حركة'],
    traders: ['تاجر واحد', 'تاجران', 'تجار', 'تاجر'],
    photos: ['صورة واحدة', 'صورتان', 'صور', 'صورة'],
    entries: ['قيد واحد', 'قيدان', 'قيود', 'قيد']
  };

  /* ---------- شكل البيانات ---------- */
  L.emptyState = function () {
    return {
      app: L.APP, v: L.SCHEMA, rev: 0, savedAt: 0,
      traders: [], orders: [], moves: [],
      settings: { shopName: 'مجوهرات الأزهر', shopOwner: 'عبدالرحمن الأزهر', shopPhone: '07849221192', stageNames: L.STAGES.slice() },
      backup: { at: 0, changes: 0 }
    };
  };

  /* مراحل الشغل داخل التوصية (سجل خاص بصاحب المحل) */
  function normStages(list) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (g) {
      if (!g || typeof g !== 'object' || !g.id || seen[g.id]) return;
      var name = clean(g.name, 40);
      if (!name) return;
      seen[g.id] = 1;
      out.push({
        id: str(g.id, 64), name: name, beforeMg: Math.max(0, int(g.beforeMg)), afterMg: Math.max(0, int(g.afterMg)), lossMg: Math.max(0, int(g.lossMg)),
        note: clean(g.note, 300), date: L.isISO(g.date) ? g.date : L.todayISO(), at: Math.max(0, int(g.at))
      });
    });
    return out;
  }

  /* يفحص بيانات قادمة من الخزن أو من نسخة احتياطية ويرجعها بشكل سليم */
  L.normalize = function (o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('bad-state');
    if (o.app !== L.APP) throw new Error('other-app');
    var s = L.emptyState();
    s.rev = Math.max(0, int(o.rev));
    s.savedAt = Math.max(0, int(o.savedAt));
    var ids = {};
    (Array.isArray(o.traders) ? o.traders : []).forEach(function (t) {
      if (!t || typeof t !== 'object' || !t.id || ids[t.id]) return;
      ids[t.id] = 1;
      s.traders.push({
        id: str(t.id, 64), name: clean(t.name, 80) || 'بدون اسم', phone: clean(t.phone, 30), note: clean(t.note, 500),
        lastWagePerGram: Math.max(0, int(t.lastWagePerGram)), createdAt: Math.max(0, int(t.createdAt)), deletedAt: Math.max(0, int(t.deletedAt))
      });
    });
    var oids = {};
    (Array.isArray(o.orders) ? o.orders : []).forEach(function (x) {
      if (!x || typeof x !== 'object' || !x.id || oids[x.id] || !ids[x.traderId]) return;
      oids[x.id] = 1;
      var delivered = x.status === 'delivered';
      s.orders.push({
        id: str(x.id, 64), traderId: str(x.traderId, 64), title: clean(x.title, 200) || 'توصية', qty: Math.max(1, int(x.qty, 1)), note: clean(x.note, 500),
        photoId: str(x.photoId, 64), receivedDate: L.isISO(x.receivedDate) ? x.receivedDate : L.todayISO(),
        status: delivered ? 'delivered' : 'pending',
        weightMg: delivered ? Math.max(0, int(x.weightMg)) : 0, wage: delivered ? Math.max(0, int(x.wage)) : 0,
        wagePerGram: Math.max(0, int(x.wagePerGram)),
        deliveredDate: delivered ? (L.isISO(x.deliveredDate) ? x.deliveredDate : L.todayISO()) : '',
        deliveredAt: delivered ? Math.max(0, int(x.deliveredAt)) : 0,
        stages: normStages(x.stages),
        createdAt: Math.max(0, int(x.createdAt)), updatedAt: Math.max(0, int(x.updatedAt)), deletedAt: Math.max(0, int(x.deletedAt))
      });
    });
    var mids = {};
    (Array.isArray(o.moves) ? o.moves : []).forEach(function (x) {
      if (!x || typeof x !== 'object' || !x.id || mids[x.id] || !ids[x.traderId]) return;
      if (x.kind !== 'in' && x.kind !== 'out' && x.kind !== 'opening') return;
      mids[x.id] = 1;
      var opening = x.kind === 'opening';
      s.moves.push({
        id: str(x.id, 64), traderId: str(x.traderId, 64), kind: x.kind,
        date: L.isISO(x.date) ? x.date : L.todayISO(),
        goldMg: opening ? int(x.goldMg) : Math.max(0, int(x.goldMg)),
        money: opening ? int(x.money) : Math.max(0, int(x.money)),
        note: clean(x.note, 500),
        createdAt: Math.max(0, int(x.createdAt)), updatedAt: Math.max(0, int(x.updatedAt)), deletedAt: Math.max(0, int(x.deletedAt))
      });
    });
    var st = o.settings && typeof o.settings === 'object' ? o.settings : {};
    if (typeof st.shopName === 'string') s.settings.shopName = clean(st.shopName, 80);
    if (typeof st.shopOwner === 'string') s.settings.shopOwner = clean(st.shopOwner, 80);
    if (typeof st.shopPhone === 'string') s.settings.shopPhone = clean(st.shopPhone, 40);
    if (Array.isArray(st.stageNames)) {
      var names = [];
      st.stageNames.forEach(function (x) { x = clean(x, 40); if (x && names.indexOf(x) < 0 && names.length < 20) names.push(x); });
      if (names.length) s.settings.stageNames = names;
    }
    var b = o.backup && typeof o.backup === 'object' ? o.backup : {};
    s.backup.at = Math.max(0, int(b.at));
    s.backup.changes = Math.max(0, int(b.changes));
    return s;
  };

  /* ---------- التعديلات ---------- */
  L.addTrader = function (s, d, now) {
    var t = { id: L.uid(), name: clean(d.name, 80), phone: clean(d.phone, 30), note: clean(d.note, 500), lastWagePerGram: 0, createdAt: now, deletedAt: 0 };
    s.traders.push(t);
    if (int(d.openingGoldMg) || int(d.openingMoney)) {
      s.moves.push({
        id: L.uid(), traderId: t.id, kind: 'opening', date: L.isISO(d.openingDate) ? d.openingDate : L.todayISO(new Date(now)),
        goldMg: int(d.openingGoldMg), money: int(d.openingMoney), note: '', createdAt: now, updatedAt: now, deletedAt: 0
      });
    }
    return t;
  };
  L.updateTrader = function (s, id, d) {
    var t = find(s.traders, id); if (!t) return null;
    if (d.name != null) t.name = clean(d.name, 80);
    if (d.phone != null) t.phone = clean(d.phone, 30);
    if (d.note != null) t.note = clean(d.note, 500);
    return t;
  };
  L.addOrder = function (s, d, now) {
    var o = {
      id: L.uid(), traderId: d.traderId, title: clean(d.title, 200), qty: Math.max(1, int(d.qty, 1)), note: clean(d.note, 500),
      photoId: d.photoId || '', receivedDate: L.isISO(d.receivedDate) ? d.receivedDate : L.todayISO(new Date(now)),
      status: 'pending', weightMg: 0, wage: 0, wagePerGram: 0, deliveredDate: '', deliveredAt: 0, stages: [],
      createdAt: now, updatedAt: now, deletedAt: 0
    };
    s.orders.push(o);
    return o;
  };
  L.updateOrder = function (s, id, d, now) {
    var o = find(s.orders, id); if (!o) return null;
    if (d.title != null) o.title = clean(d.title, 200);
    if (d.qty != null) o.qty = Math.max(1, int(d.qty, 1));
    if (d.note != null) o.note = clean(d.note, 500);
    if (d.photoId != null) o.photoId = d.photoId;
    if (d.receivedDate != null && L.isISO(d.receivedDate)) o.receivedDate = d.receivedDate;
    o.updatedAt = now;
    return o;
  };
  L.deliverOrder = function (s, id, d, now) {
    var o = find(s.orders, id); if (!o) return null;
    o.status = 'delivered';
    o.weightMg = Math.max(0, int(d.weightMg));
    o.wage = Math.max(0, int(d.wage));
    o.wagePerGram = Math.max(0, int(d.wagePerGram));
    o.deliveredDate = L.isISO(d.deliveredDate) ? d.deliveredDate : L.todayISO(new Date(now));
    if (!o.deliveredAt) o.deliveredAt = now;
    o.updatedAt = now;
    var t = find(s.traders, o.traderId);
    if (t && o.wagePerGram) t.lastWagePerGram = o.wagePerGram;
    return o;
  };
  L.undeliverOrder = function (s, id, now) {
    var o = find(s.orders, id); if (!o) return null;
    o.status = 'pending'; o.weightMg = 0; o.wage = 0; o.deliveredDate = ''; o.deliveredAt = 0; o.updatedAt = now;
    return o;
  };
  L.addMove = function (s, d, now) {
    var opening = d.kind === 'opening';
    var m = {
      id: L.uid(), traderId: d.traderId, kind: d.kind, date: L.isISO(d.date) ? d.date : L.todayISO(new Date(now)),
      goldMg: opening ? int(d.goldMg) : Math.max(0, int(d.goldMg)), money: opening ? int(d.money) : Math.max(0, int(d.money)),
      note: clean(d.note, 500), createdAt: now, updatedAt: now, deletedAt: 0
    };
    s.moves.push(m);
    return m;
  };
  L.updateMove = function (s, id, d, now) {
    var m = find(s.moves, id); if (!m) return null;
    var opening = m.kind === 'opening';
    if (d.date != null && L.isISO(d.date)) m.date = d.date;
    if (d.goldMg != null) m.goldMg = opening ? int(d.goldMg) : Math.max(0, int(d.goldMg));
    if (d.money != null) m.money = opening ? int(d.money) : Math.max(0, int(d.money));
    if (d.note != null) m.note = clean(d.note, 500);
    m.updatedAt = now;
    return m;
  };
  /* ---------- سجل الشغل: مراحل ونقص (خاص، لا يدخل بحساب التاجر ولا بكشفه) ---------- */
  function stageData(d, now) {
    return {
      name: clean(d.name, 40), beforeMg: Math.max(0, int(d.beforeMg)), afterMg: Math.max(0, int(d.afterMg)), lossMg: Math.max(0, int(d.lossMg)),
      note: clean(d.note, 300), date: L.isISO(d.date) ? d.date : L.todayISO(new Date(now))
    };
  }
  L.rememberStage = function (s, name) {
    name = clean(name, 40);
    var list = s.settings.stageNames || (s.settings.stageNames = L.STAGES.slice());
    if (name && list.indexOf(name) < 0 && list.length < 20) list.push(name);
  };
  L.addStage = function (s, orderId, d, now) {
    var o = find(s.orders, orderId); if (!o) return null;
    var g = stageData(d, now);
    g.id = L.uid(); g.at = now;
    if (!o.stages) o.stages = [];
    o.stages.push(g);
    o.updatedAt = now;
    L.rememberStage(s, g.name);
    return g;
  };
  L.updateStage = function (s, orderId, stageId, d, now) {
    var o = find(s.orders, orderId); if (!o) return null;
    var g = find(o.stages || [], stageId); if (!g) return null;
    var n = stageData(d, now);
    g.name = n.name; g.beforeMg = n.beforeMg; g.afterMg = n.afterMg; g.lossMg = n.lossMg; g.note = n.note; g.date = n.date;
    o.updatedAt = now;
    L.rememberStage(s, g.name);
    return g;
  };
  L.removeStage = function (s, orderId, stageId, now) {
    var o = find(s.orders, orderId); if (!o || !o.stages) return false;
    var before = o.stages.length;
    o.stages = o.stages.filter(function (g) { return g.id !== stageId; });
    o.updatedAt = now;
    return o.stages.length < before;
  };
  L.orderLoss = function (o) { var t = 0; (o.stages || []).forEach(function (g) { t += g.lossMg; }); return t; };
  /* آخر وزن مسجّل بعد مرحلة: يفيد كبداية للمرحلة الجاية وكوزن نهائي عند التسليم */
  L.lastAfter = function (o) { var st = o.stages || []; for (var i = st.length - 1; i >= 0; i--) if (st[i].afterMg > 0) return st[i].afterMg; return 0; };
  /* سجل النقص لفترة حسب تاريخ المرحلة */
  L.lossReport = function (s, from, to) {
    var names = {}, act = {}, by = {}, seq = [];
    var out = { total: 0, stages: [], orders: [], deliveredWeight: 0, deliveredLoss: 0 };
    s.traders.forEach(function (t) { names[t.id] = t.name; if (!t.deletedAt) act[t.id] = 1; });
    s.orders.forEach(function (o) {
      if (o.deletedAt || !act[o.traderId] || !o.stages || !o.stages.length) return;
      var loss = 0, last = '', any = false;
      o.stages.forEach(function (g) {
        if ((from && g.date < from) || (to && g.date > to)) return;
        any = true;
        loss += g.lossMg;
        if (g.date > last) last = g.date;
        if (!by[g.name]) { by[g.name] = { name: g.name, loss: 0, count: 0 }; seq.push(g.name); }
        by[g.name].loss += g.lossMg; by[g.name].count++;
      });
      if (!any) return;
      out.total += loss;
      out.orders.push({ order: o, trader: names[o.traderId], loss: loss, last: last });
      if (o.status === 'delivered' && o.weightMg > 0) { out.deliveredWeight += o.weightMg; out.deliveredLoss += loss; }
    });
    out.stages = seq.map(function (k) { return by[k]; }).sort(function (a, b) { return b.loss - a.loss; });
    out.orders.sort(function (a, b) { if (a.last !== b.last) return a.last < b.last ? 1 : -1; return (b.order.updatedAt || 0) - (a.order.updatedAt || 0); });
    return out;
  };

  function listOf(s, type) { return type === 'trader' ? s.traders : type === 'order' ? s.orders : s.moves; }
  L.trash = function (s, type, id, now) { var x = find(listOf(s, type), id); if (x) x.deletedAt = now; return x; };
  L.restore = function (s, type, id) { var x = find(listOf(s, type), id); if (x) x.deletedAt = 0; return x; };
  /* حذف نهائي: يرجع أرقام الصور اللي لازم تنحذف وياه */
  L.purge = function (s, type, id) {
    var photos = [];
    if (type === 'trader') {
      s.orders = s.orders.filter(function (o) { if (o.traderId === id) { if (o.photoId) photos.push(o.photoId); return false; } return true; });
      s.moves = s.moves.filter(function (m) { return m.traderId !== id; });
      s.traders = s.traders.filter(function (t) { return t.id !== id; });
    } else if (type === 'order') {
      s.orders = s.orders.filter(function (o) { if (o.id === id) { if (o.photoId) photos.push(o.photoId); return false; } return true; });
    } else {
      s.moves = s.moves.filter(function (m) { return m.id !== id; });
    }
    return photos;
  };

  /* ---------- الاستعلامات ---------- */
  L.activeTraders = function (s) { return s.traders.filter(function (t) { return !t.deletedAt; }); };
  function activeIds(s) { var a = {}; s.traders.forEach(function (t) { if (!t.deletedAt) a[t.id] = 1; }); return a; }

  /* كل حركات التاجر مرتبة من الأقدم، مع الرصيد بعد كل حركة. الموجب = على التاجر، السالب = له */
  L.ledger = function (s, traderId) {
    var rows = [];
    s.moves.forEach(function (m) {
      if (m.deletedAt || m.traderId !== traderId) return;
      var k = m.kind === 'in' ? -1 : 1;
      rows.push({ ref: 'move', id: m.id, kind: m.kind, date: m.date, at: m.createdAt, gold: k * m.goldMg, money: k * m.money, note: m.note, title: '', qty: 1 });
    });
    s.orders.forEach(function (o) {
      if (o.deletedAt || o.traderId !== traderId || o.status !== 'delivered') return;
      rows.push({ ref: 'order', id: o.id, kind: 'order', date: o.deliveredDate, at: o.deliveredAt || o.createdAt, gold: o.weightMg, money: o.wage, note: o.note, title: o.title, qty: o.qty });
    });
    rows.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if ((a.kind === 'opening') !== (b.kind === 'opening')) return a.kind === 'opening' ? -1 : 1;
      return a.at - b.at;
    });
    var g = 0, m = 0;
    rows.forEach(function (r) { g += r.gold; m += r.money; r.balGold = g; r.balMoney = m; });
    return rows;
  };
  L.balance = function (s, traderId) {
    var g = 0, m = 0;
    s.moves.forEach(function (x) { if (x.deletedAt || x.traderId !== traderId) return; var k = x.kind === 'in' ? -1 : 1; g += k * x.goldMg; m += k * x.money; });
    s.orders.forEach(function (o) { if (o.deletedAt || o.traderId !== traderId || o.status !== 'delivered') return; g += o.weightMg; m += o.wage; });
    return { gold: g, money: m };
  };
  L.pendingOrders = function (s, traderId) {
    var act = activeIds(s);
    return s.orders.filter(function (o) { return !o.deletedAt && o.status === 'pending' && act[o.traderId] && (!traderId || o.traderId === traderId); })
      .sort(function (a, b) { if (a.receivedDate !== b.receivedDate) return a.receivedDate < b.receivedDate ? -1 : 1; return a.createdAt - b.createdAt; });
  };
  /* ملخص كل تاجر: الرصيد، عدد قيد الشغل، وآخر حركة */
  L.summaries = function (s) {
    var map = {}, out = [];
    s.traders.forEach(function (t) { if (t.deletedAt) return; var x = { t: t, gold: 0, money: 0, pending: 0, last: t.createdAt, lastDate: '' }; map[t.id] = x; out.push(x); });
    s.moves.forEach(function (m) {
      var x = map[m.traderId]; if (!x || m.deletedAt) return;
      var k = m.kind === 'in' ? -1 : 1; x.gold += k * m.goldMg; x.money += k * m.money;
      if (m.createdAt > x.last) x.last = m.createdAt;
      if (m.date > x.lastDate) x.lastDate = m.date;
    });
    s.orders.forEach(function (o) {
      var x = map[o.traderId]; if (!x || o.deletedAt) return;
      if (o.status === 'delivered') { x.gold += o.weightMg; x.money += o.wage; if (o.deliveredDate > x.lastDate) x.lastDate = o.deliveredDate; }
      else { x.pending++; if (o.receivedDate > x.lastDate) x.lastDate = o.receivedDate; }
      var at = Math.max(o.updatedAt || 0, o.createdAt || 0);
      if (at > x.last) x.last = at;
    });
    out.sort(function (a, b) { return b.last - a.last; });
    return out;
  };
  L.totals = function (s) {
    var r = { goldOn: 0, goldFor: 0, moneyOn: 0, moneyFor: 0, pending: 0, traders: 0 };
    L.summaries(s).forEach(function (x) {
      r.traders++; r.pending += x.pending;
      if (x.gold > 0) r.goldOn += x.gold; else r.goldFor -= x.gold;
      if (x.money > 0) r.moneyOn += x.money; else r.moneyFor -= x.money;
    });
    return r;
  };
  /* كشف حساب لفترة: رصيد أول الفترة، الحركات، المجاميع، رصيد آخر الفترة */
  L.statement = function (s, traderId, from, to) {
    var all = L.ledger(s, traderId), open = { gold: 0, money: 0 }, rows = [];
    var sums = { goldOn: 0, goldFor: 0, moneyOn: 0, moneyFor: 0 };
    all.forEach(function (r) {
      if (from && r.date < from) { open.gold = r.balGold; open.money = r.balMoney; return; }
      if (to && r.date > to) return;
      rows.push(r);
      if (r.gold > 0) sums.goldOn += r.gold; else sums.goldFor -= r.gold;
      if (r.money > 0) sums.moneyOn += r.money; else sums.moneyFor -= r.money;
    });
    var close = rows.length ? { gold: rows[rows.length - 1].balGold, money: rows[rows.length - 1].balMoney } : { gold: open.gold, money: open.money };
    return { opening: open, rows: rows, sums: sums, closing: close, from: from || '', to: to || '' };
  };
  L.trashItems = function (s) {
    var act = {}, names = {}, out = [];
    s.traders.forEach(function (t) { names[t.id] = t.name; if (!t.deletedAt) act[t.id] = 1; else out.push({ type: 'trader', id: t.id, at: t.deletedAt, item: t, trader: t.name }); });
    s.orders.forEach(function (o) { if (o.deletedAt && act[o.traderId]) out.push({ type: 'order', id: o.id, at: o.deletedAt, item: o, trader: names[o.traderId] }); });
    s.moves.forEach(function (m) { if (m.deletedAt && act[m.traderId]) out.push({ type: 'move', id: m.id, at: m.deletedAt, item: m, trader: names[m.traderId] }); });
    out.sort(function (a, b) { return b.at - a.at; });
    return out;
  };
  L.counts = function (s) {
    var act = activeIds(s), o = 0, m = 0, t = 0;
    for (var k in act) t++;
    s.orders.forEach(function (x) { if (!x.deletedAt && act[x.traderId]) o++; });
    s.moves.forEach(function (x) { if (!x.deletedAt && act[x.traderId]) m++; });
    return { traders: t, orders: o, moves: m };
  };

  /* ---------- النصوص ---------- */
  L.dirWord = function (v) { return v > 0 ? 'عليه' : v < 0 ? 'له' : ''; };
  function what(r, cash) {
    var g = r.gold !== 0, m = r.money !== 0;
    return g && m ? 'ذهب و' + cash : g ? 'ذهب' : m ? cash : '';
  }
  /* وصف الحركة داخل البرنامج (من جهة صاحب المحل) */
  L.describe = function (r) {
    if (r.kind === 'order') return 'توصية: ' + r.title + (r.qty > 1 ? ' (عدد ' + r.qty + ')' : '');
    if (r.kind === 'in') return 'استلمت منه ' + what(r, 'فلوس');
    if (r.kind === 'out') return 'سلّمته ' + what(r, 'فلوس');
    return 'رصيد سابق';
  };
  /* وصف الحركة بكشف الحساب المرسل للتاجر */
  L.describeFormal = function (r) {
    var base;
    if (r.kind === 'order') return 'توصية: ' + r.title + (r.qty > 1 ? ' (عدد ' + r.qty + ')' : '');
    if (r.kind === 'in') base = 'استلام ' + what(r, 'نقد');
    else if (r.kind === 'out') base = 'تسليم ' + what(r, 'نقد');
    else return 'رصيد سابق';
    return r.note ? base + ': ' + r.note : base;
  };
  /* تبسيط النص العربي للبحث */
  L.fold = function (s) {
    return String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  };
  /* رقم الهاتف العراقي بصيغة دولية لفتح واتساب */
  L.intlPhone = function (p) {
    var d = L.toLatinDigits(p).replace(/[^0-9+]/g, '');
    if (d.indexOf('+') === 0) return d.slice(1);
    if (d.indexOf('00') === 0) return d.slice(2);
    if (d.indexOf('0') === 0) return '964' + d.slice(1);
    return d;
  };

  return L;
});
