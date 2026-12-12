/* دفتر التجار — الخزن على الجهاز: قاعدة بيانات المتصفح + نسخة ثانية للأمان */
(function (root) {
  'use strict';
  var L = root.DT;
  var DB_NAME = 'daftar-tujjar', DB_VER = 1;
  var LS_STATE = 'daftar-tujjar:state', LS_REV = 'daftar-tujjar:rev';
  var SNAP_KEEP = 7;
  var db = null;
  var lastGood = null; /* آخر حالة تأكدنا إنها انحفظت، للرجوع لها إذا فشل الحفظ */
  var S = { state: null, idbOk: false, lsOk: true, persisted: null, source: 'new' };

  function timeout(p, ms) {
    return new Promise(function (res, rej) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, ms);
      p.then(function (v) { if (!done) { done = true; clearTimeout(t); res(v); } },
             function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } });
    });
  }
  function openDB() {
    return new Promise(function (res, rej) {
      var rq;
      try { rq = root.indexedDB.open(DB_NAME, DB_VER); } catch (e) { rej(e); return; }
      rq.onupgradeneeded = function () {
        var d = rq.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
      };
      rq.onsuccess = function () {
        var d = rq.result;
        d.onversionchange = function () { try { d.close(); } catch (e) {} if (db === d) db = null; };
        d.onclose = function () { if (db === d) db = null; };
        res(d);
      };
      rq.onerror = function () { rej(rq.error || new Error('idb-open')); };
      rq.onblocked = function () { rej(new Error('idb-blocked')); };
    });
  }
  function ensureDB() {
    if (db) return Promise.resolve(db);
    return timeout(openDB(), 6000).then(function (d) { db = d; return d; });
  }
  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      var t, out;
      try { t = db.transaction(store, mode); } catch (e) { rej(e); return; }
      t.oncomplete = function () { res(out); };
      t.onerror = function () { rej(t.error || new Error('idb-tx')); };
      t.onabort = function () { rej(t.error || new Error('idb-abort')); };
      try { fn(t.objectStore(store), function (v) { out = v; }); } catch (e) { try { t.abort(); } catch (_) {} rej(e); }
    });
  }
  /* ينفذ العملية، وإذا انقطع الاتصال بقاعدة البيانات (يصير بالآيفون بعد رجوع البرنامج من الخلفية) يعيد الفتح ويحاول مرة ثانية */
  function run(store, mode, fn) {
    return ensureDB().then(function () { return tx(store, mode, fn); }).catch(function () {
      try { if (db) db.close(); } catch (_) {}
      db = null;
      return ensureDB().then(function () { return tx(store, mode, fn); });
    });
  }
  function idbGet(store, key) { return run(store, 'readonly', function (os, set) { var r = os.get(key); r.onsuccess = function () { set(r.result); }; }); }
  function idbPut(store, key, val) { return run(store, 'readwrite', function (os) { os.put(val, key); }); }
  function idbDel(store, key) { return run(store, 'readwrite', function (os) { os.delete(key); }); }
  function idbEntries(store) {
    return run(store, 'readonly', function (os, set) {
      var out = {}; set(out);
      var rq = os.openCursor();
      rq.onsuccess = function () { var c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } };
    });
  }
  function idbKeys(store) {
    return run(store, 'readonly', function (os, set) {
      var out = []; set(out);
      var rq = os.openCursor();
      rq.onsuccess = function () { var c = rq.result; if (c) { out.push(c.key); c.continue(); } };
    });
  }

  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { root.localStorage.removeItem(k); } catch (e) {} }

  function parseState(raw) {
    if (!raw) return null;
    try { return L.normalize(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch (e) { return undefined; }
  }

  /* يكتب النسختين. رقم آخر حفظ ينكتب لحاله (صغير)، حتى نعرف بعدين إذا النسخة الثانية متأخرة.
     وإذا النسخة الثانية ما انكتبت (امتلاء مثلاً) تنحذف، حتى ما تبقى نسخة قديمة تنقرأ بالغلط */
  function writeBoth(json) {
    lsSet(LS_REV, String(S.state.rev));
    var okL = lsSet(LS_STATE, json);
    if (!okL) lsDel(LS_STATE);
    S.lsOk = okL;
    if (!S.idbOk) { if (!okL) return Promise.reject(new Error('save-failed')); return Promise.resolve({ ls: okL, idb: false }); }
    return idbPut('kv', 'state', json).then(function () { return { ls: okL, idb: true }; }, function () {
      if (!okL) throw new Error('save-failed');
      return { ls: okL, idb: false };
    });
  }

  /* تحميل البيانات عند فتح البرنامج: يقرأ النسختين ويأخذ الأحدث */
  S.load = function () {
    var rawL = lsGet(LS_STATE);
    var a = parseState(rawL), b = null, rawI = null;
    return ensureDB().then(function () {
      S.idbOk = true;
      return idbGet('kv', 'state');
    }).then(function (v) { rawI = v; b = parseState(v); }, function () { S.idbOk = false; }).then(function () {
      /* إذا وحدة من النسختين تالفة، نحتفظ بيها جانباً قبل لا تنكتب فوقها */
      var stamp = Date.now();
      if (a === undefined && rawL) lsSet('daftar-tujjar:corrupt-' + stamp, rawL);
      if (b === undefined && rawI && S.idbOk) idbPut('kv', 'corrupt-' + stamp, rawI).catch(function () {});
      a = a || null; b = b || null;
      /* قاعدة البيانات ما انفتحت والنسخة الثانية متأخرة أو مفقودة: نوقف بدل ما نشتغل على بيانات قديمة */
      var marker = parseInt(lsGet(LS_REV) || '0', 10) || 0;
      if (!S.idbOk && marker > 0 && (!a || a.rev < marker)) throw new Error('storage-unavailable');
      var pick = (a && b) ? (b.rev >= a.rev ? b : a) : (a || b);
      S.source = pick ? (pick === b ? 'idb' : 'ls') : 'new';
      S.state = pick || L.emptyState();
      lastGood = JSON.stringify(S.state);
      if (pick && (!a || !b || a.rev !== b.rev)) return writeBoth(JSON.stringify(S.state)).catch(function () {});
    }).then(function () { return S.state; });
  };

  /* حفظ بعد كل تعديل */
  S.commit = function (isChange) {
    var st = S.state;
    st.rev++;
    st.savedAt = Date.now();
    if (isChange !== false) st.backup.changes++;
    var json = JSON.stringify(st);
    return writeBoth(json).then(function (r) { lastGood = json; return r; }, function (e) {
      /* ما انحفظ: نرجع الذاكرة لآخر حالة محفوظة، حتى اللي على الشاشة يطابق اللي على الجهاز */
      try { S.state = lastGood ? L.normalize(JSON.parse(lastGood)) : L.emptyState(); } catch (x) {}
      throw e;
    });
  };

  /* إذا البيانات المخزونة أحدث من اللي بالذاكرة (نافذة ثانية مثلاً) نقرأها */
  S.reloadIfNewer = function () {
    if (!S.idbOk) return Promise.resolve(false);
    return idbGet('kv', 'state').then(function (v) {
      var o = parseState(v);
      if (o && o.rev > S.state.rev) { S.state = o; lastGood = JSON.stringify(o); return true; }
      return false;
    }, function () { return false; });
  };

  S.requestPersist = function () {
    try {
      if (root.navigator.storage && root.navigator.storage.persist) {
        return root.navigator.storage.persist().then(function (ok) { S.persisted = !!ok; return S.persisted; }, function () { S.persisted = null; return null; });
      }
    } catch (e) {}
    S.persisted = null;
    return Promise.resolve(null);
  };

  /* ---------- نسخ تلقائية داخل الجهاز (نسخة لكل يوم، آخر 7) ---------- */
  function hasData(st) { return st.traders.length > 0; }
  S.snapshot = function (name) {
    if (!S.idbOk || !hasData(S.state)) return Promise.resolve(false);
    var c = L.counts(S.state);
    var rec = { name: name, at: Date.now(), traders: c.traders, orders: c.orders, moves: c.moves, json: JSON.stringify(S.state) };
    return idbPut('kv', 'snap:' + name, rec).then(function () { return true; }, function () { return false; });
  };
  S.dailySnapshot = function () {
    if (!S.idbOk || !hasData(S.state)) return Promise.resolve(false);
    var today = L.todayISO();
    return idbKeys('kv').then(function (keys) {
      var days = keys.filter(function (k) { return typeof k === 'string' && /^snap:\d{4}-\d{2}-\d{2}$/.test(k); }).sort();
      if (days.indexOf('snap:' + today) >= 0) return false;
      return S.snapshot(today).then(function () {
        days.push('snap:' + today);
        var old = days.slice(0, Math.max(0, days.length - SNAP_KEEP));
        return Promise.all(old.map(function (k) { return idbDel('kv', k).catch(function () {}); })).then(function () { return true; });
      });
    }, function () { return false; });
  };
  S.listSnapshots = function () {
    if (!S.idbOk) return Promise.resolve([]);
    return idbEntries('kv').then(function (all) {
      var out = [];
      Object.keys(all).forEach(function (k) {
        if (k.indexOf('snap:') !== 0) return;
        var r = all[k];
        if (r && r.json) out.push({ key: k, name: r.name, at: r.at, traders: r.traders, orders: r.orders, moves: r.moves });
      });
      out.sort(function (a, b) { return b.at - a.at; });
      return out;
    }, function () { return []; });
  };
  S.restoreSnapshot = function (key) {
    return idbGet('kv', key).then(function (r) {
      if (!r || !r.json) throw new Error('no-snap');
      var st = parseState(r.json);
      if (!st) throw new Error('bad-snap');
      var rev = S.state.rev;
      return S.snapshot('pre-restore').then(function () {
        st.rev = Math.max(rev, st.rev);
        S.state = st;
        return S.commit(false);
      });
    });
  };

  /* ---------- الصور ---------- */
  S.putPhoto = function (id, dataUrl) { if (!S.idbOk) return Promise.reject(new Error('no-idb')); return idbPut('photos', id, dataUrl); };
  S.getPhoto = function (id) { if (!S.idbOk || !id) return Promise.resolve(null); return idbGet('photos', id).then(function (v) { return v || null; }, function () { return null; }); };
  S.delPhoto = function (id) { if (!S.idbOk || !id) return Promise.resolve(); return idbDel('photos', id).catch(function () {}); };
  S.allPhotos = function () { if (!S.idbOk) return Promise.resolve({}); return idbEntries('photos').catch(function () { return {}; }); };

  /* ---------- النسخة الاحتياطية (ملف) ---------- */
  S.exportBackup = function () {
    return S.allPhotos().then(function (photos) {
      var used = {};
      S.state.orders.forEach(function (o) { if (o.photoId && typeof photos[o.photoId] === 'string') used[o.photoId] = photos[o.photoId]; });
      return { app: L.APP, kind: 'backup', format: 1, exportedAt: Date.now(), state: S.state, photos: used };
    });
  };
  /* يقرأ نص ملف النسخة ويتأكد منه. يرمي خطأ إذا الملف مو لهذا البرنامج */
  S.readBackup = function (text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('not-json'); }
    if (!o || typeof o !== 'object' || o.app !== L.APP || !o.state) throw new Error('not-backup');
    var st = L.normalize(o.state);
    var photos = {};
    if (o.photos && typeof o.photos === 'object') {
      Object.keys(o.photos).forEach(function (k) { var v = o.photos[k]; if (typeof v === 'string' && v.indexOf('data:image/') === 0) photos[k] = v; });
    }
    return { state: st, photos: photos, exportedAt: Number(o.exportedAt) || 0, counts: L.counts(st) };
  };
  S.applyBackup = function (bk) {
    var rev = S.state.rev;
    return S.snapshot('pre-restore').then(function () {
      var ids = Object.keys(bk.photos);
      var p = Promise.resolve();
      if (S.idbOk) ids.forEach(function (id) { p = p.then(function () { return idbPut('photos', id, bk.photos[id]).catch(function () {}); }); });
      return p;
    }).then(function () {
      var st = bk.state;
      st.rev = Math.max(rev, st.rev);
      st.backup = { at: bk.exportedAt || Date.now(), changes: 0 };
      S.state = st;
      return S.commit(false);
    });
  };
  S.markBackedUp = function () {
    S.state.backup = { at: Date.now(), changes: 0 };
    return S.commit(false);
  };

  root.Store = S;
})(typeof self !== 'undefined' ? self : this);
