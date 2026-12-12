/* دفتر التجار — الواجهة */
(function (root) {
  'use strict';
  var L = root.DT, S = root.Store, ST = root.Statement, doc = root.document, nav = root.navigator;
  var VERSION = '__VERSION__';

  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var ua = nav.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  var standalone = nav.standalone === true || (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches);

  var ui = {
    tab: 'traders', mine: 'month', q: '', key: '', showAll: {}, range: { mode: 'all', from: '', to: '' },
    st: null, stToken: 0, gate: false, offlineReady: false, saveError: false, storageWarn: false
  };
  try { ui.gate = isIOS && !standalone && root.sessionStorage.getItem('dt-skip-gate') !== '1'; } catch (e) { ui.gate = isIOS && !standalone; }

  /* ---------- الأيقونات ---------- */
  function ic(d, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + d + '</svg>'; }
  var IC = {
    back: ic('<path d="M9 5l7 7-7 7"/>'),
    go: ic('<path d="M15 5l-7 7 7 7"/>'),
    x: ic('<path d="M18 6L6 18M6 6l12 12"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    more: ic('<circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/>', 'fill'),
    gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    share: ic('<path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    camera: ic('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'),
    trash: ic('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
    phone: ic('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
    chat: ic('<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/>'),
    doc: ic('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>'),
    edit: ic('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    undo: ic('<path d="M3 7v6h6"/><path d="M3.5 13a9 9 0 1 0 2.6-6.4L3 9"/>'),
    image: ic('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'),
    work: ic('<path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/>'),
    iosShare: '<svg class="ios-share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>'
  };

  /* ---------- عرض الأرقام ---------- */
  function n(s) { return '<bdi class="n" dir="ltr">' + s + '</bdi>'; }
  function dirTag(v) { return v > 0 ? '<span class="d on">عليه</span>' : v < 0 ? '<span class="d for">له</span>' : ''; }
  function goldAmt(v) { return '<span class="amt g">' + n(L.fmtWeight(Math.abs(v))) + '<span class="u">غم</span>' + dirTag(v) + '</span>'; }
  function moneyAmt(v) { return '<span class="amt m">' + n(L.fmtMoney(Math.abs(v))) + '<span class="u">د.ع</span>' + dirTag(v) + '</span>'; }
  function figs(g, m, zero) {
    if (!g && !m) return '<span class="amt z">' + (zero || 'خالص') + '</span>';
    return (g ? goldAmt(g) : '') + (m ? moneyAmt(m) : '');
  }
  /* الرصيد كسطرين: للمعاينة داخل النماذج */
  function balLines(g, m) {
    if (!g && !m) return '<span class="pv-l"><b>خالص</b></span>';
    return (g ? '<span class="pv-l"><span class="k">ذهب</span><b class="g">' + n(L.fmtWeight(Math.abs(g))) + '</b><span class="u">غم</span><b>' + L.dirWord(g) + '</b></span>' : '<span class="pv-l"><span class="k">ذهب</span><b>خالص</b></span>') +
      (m ? '<span class="pv-l"><span class="k">أجور</span><b>' + n(L.fmtMoney(Math.abs(m))) + '</b><span class="u">د.ع</span><b>' + L.dirWord(m) + '</b></span>' : '<span class="pv-l"><span class="k">أجور</span><b>خالص</b></span>');
  }
  /* جملة الرصيد كنص */
  function balText(g, m) {
    if (!g && !m) return '<b>خالص</b>';
    var p = [];
    if (g) p.push('ذهب <span class="g">' + n(L.fmtWeight(Math.abs(g))) + ' غم</span> <b>' + L.dirWord(g) + '</b>');
    if (m) p.push('أجور <b>' + n(L.fmtMoney(Math.abs(m))) + ' د.ع ' + L.dirWord(m) + '</b>');
    return p.join('، ');
  }

  /* ---------- التنقل ---------- */
  function route() {
    var h = (root.location.hash || '').replace(/^#\/?/, ''), p = h.split('/');
    if (p[0] === 't' && p[1]) return p[2] === 'k' ? { name: 'statement', id: p[1] } : { name: 'trader', id: p[1] };
    if (p[0] === 's') return { name: 'settings' };
    if (p[0] === 'trash') return { name: 'trash' };
    return { name: 'home' };
  }
  var stack = [root.location.hash || '#/'], replacing = false;
  function go(hash) { if ((root.location.hash || '#/') === hash) render(); else root.location.hash = hash; }
  function replaceTo(hash) { if ((root.location.hash || '#/') === hash) { render(); return; } replacing = true; root.location.replace(hash); }
  function back(fallback) {
    if (stack.length > 1) root.history.back();
    else replaceTo(fallback || '#/');
  }

  /* ---------- الحفظ ---------- */
  function save(isChange) {
    return S.commit(isChange).then(function (r) {
      ui.saveError = false;
      ui.storageWarn = !r.idb;
      return r;
    }, function (e) {
      ui.saveError = true;
      render();
      throw e;
    });
  }
  function now() { return Date.now(); }

  /* ---------- التنبيه السريع ---------- */
  var toastTimer = null, toastSticky = false;
  function toast(msg, o) {
    o = o || {};
    toastSticky = !!o.sticky;
    var box = $('#toast');
    box.innerHTML = '<div class="t"><span>' + esc(msg) + '</span>' + (o.action ? '<button type="button">' + esc(o.action) + '</button>' : '') + '</div>';
    if (o.action) $('button', box).onclick = function () { box.innerHTML = ''; toastSticky = false; o.fn(); };
    clearTimeout(toastTimer);
    if (!o.sticky) toastTimer = setTimeout(function () { box.innerHTML = ''; }, o.ms || (o.action ? 6000 : 2600));
  }

  /* ---------- الصفحات المنزلقة ---------- */
  var sheets = [];
  function closeSheet(el) {
    var i = sheets.indexOf(el);
    if (i >= 0) sheets.splice(i, 1);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (el && el._onClose) el._onClose();
  }
  function closeAllSheets() { sheets.slice().forEach(closeSheet); }
  function values(form) {
    var v = {};
    Array.prototype.forEach.call(form.elements, function (e) {
      if (!e.name) return;
      if (e.type === 'radio') { if (e.checked) v[e.name] = e.value; }
      else if (e.type === 'checkbox') v[e.name] = e.checked;
      else if (e.type !== 'file') v[e.name] = e.value;
    });
    return v;
  }
  /* o: {title, html, submit, onSubmit(values, el) -> رسالة خطأ أو لا شيء, onOpen(el), compact, focus, submitClass} */
  function sheet(o) {
    var el = doc.createElement('div');
    el.className = 'sheet-wrap' + (o.compact ? ' compact' : '');
    el.innerHTML = '<div class="sheet-bg"></div><form class="sheet" novalidate autocomplete="off">' +
      '<div class="sheet-head"><h2>' + esc(o.title) + '</h2><button type="button" class="icon-btn dark" data-x aria-label="إغلاق">' + IC.x + '</button></div>' +
      '<div class="sheet-body">' + o.html + '<div class="err" role="alert" hidden></div>' +
      (o.submit ? '<button class="btn big ' + (o.submitClass || 'primary') + '" type="submit">' + esc(o.submit) + '</button>' : '') +
      '</div></form>';
    var form = $('form', el), err = $('.err', el), busy = false;
    el._fail = function (msg) { err.textContent = msg; err.hidden = false; try { err.scrollIntoView({ block: 'nearest' }); } catch (e) {} };
    el._close = function () { closeSheet(el); };
    $('[data-x]', el).onclick = el._close;
    $('.sheet-bg', el).onclick = function () { if (o.compact) el._close(); };
    form.addEventListener('input', function () { err.hidden = true; });
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); try { e.target.blur(); } catch (ex) {} }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy || !o.onSubmit) return;
      err.hidden = true;
      var res;
      try { res = o.onSubmit(values(form), el, e.submitter); } catch (ex) { el._fail('صار خطأ غير متوقع. حاول مرة ثانية.'); return; }
      if (typeof res === 'string') { el._fail(res); return; }
      if (res && res.then) {
        busy = true;
        res.then(function (r) { busy = false; if (typeof r === 'string') el._fail(r); }, function () { busy = false; el._fail('ما انحفظت. حاول مرة ثانية.'); });
      }
    });
    if (!toastSticky) $('#toast').innerHTML = '';
    $('#sheets').appendChild(el);
    sheets.push(el);
    if (o.onOpen) o.onOpen(el, form);
    if (o.focus) { var f = $(o.focus, el); if (f) { try { f.focus(); } catch (e) {} } }
    return el;
  }
  function confirmSheet(o) {
    return new Promise(function (res) {
      var done = false;
      var el = sheet({
        title: o.title, compact: true,
        html: '<p class="lead">' + o.html + '</p><div class="btn-row"><button type="button" class="btn ghost" data-no>' + esc(o.no || 'إلغاء') + '</button><button type="submit" class="btn ' + (o.danger ? 'danger solid' : 'primary') + '">' + esc(o.yes) + '</button></div>',
        onSubmit: function () { done = true; el._close(); res(true); }
      });
      $('[data-no]', el).onclick = el._close;
      el._onClose = function () { if (!done) res(false); };
    });
  }
  function menuSheet(title, items) {
    var el = sheet({
      title: title, compact: true,
      html: items.map(function (it, i) { return '<button type="button" class="menu-item' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' + (it.icon || '') + '<span>' + esc(it.label) + '</span></button>'; }).join('')
    });
    $$('.menu-item', el).forEach(function (b) { b.onclick = function () { var it = items[+b.getAttribute('data-i')]; el._close(); it.fn(); }; });
    return el;
  }

  /* ---------- عناصر النماذج ---------- */
  function field(label, inner, hint) { return '<label class="f"><span class="f-l">' + label + '</span>' + inner + (hint ? '<span class="f-h">' + hint + '</span>' : '') + '</label>'; }
  function group(label, inner, hint) { return '<div class="f"><span class="f-l">' + label + '</span>' + inner + (hint ? '<span class="f-h">' + hint + '</span>' : '') + '</div>'; }
  function inText(name, val, ph, extra) { return '<input class="in" name="' + name + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '" enterkeyhint="done" ' + (extra || '') + '>'; }
  function inNum(name, kind, val, unit, label) {
    return '<span class="in-wrap' + (kind === 'weight' ? ' gold' : '') + '"><input class="in" name="' + name + '" data-num="' + kind + '" inputmode="' + (kind === 'weight' ? 'decimal' : 'numeric') + '" dir="ltr" value="' + esc(val || '') + '" placeholder="' + (kind === 'weight' ? '0.000' : '0') + '" enterkeyhint="done"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '><span class="in-u">' + unit + '</span></span>';
  }
  function inDate(name, val) { return '<input class="in" type="date" name="' + name + '" value="' + esc(val) + '" min="2000-01-01" max="2100-12-31">'; }
  function seg(name, opts, val) {
    return '<span class="seg">' + opts.map(function (o) { return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === val ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</span>';
  }
  function wIn(mg) { return mg ? L.fmtWeight(mg).replace(/,/g, '') : ''; }
  function mIn(v) { return v ? L.fmtMoney(v) : ''; }

  /* ترتيب خانات الأرقام أثناء الكتابة (يقبل الأرقام العربية ويحولها) */
  doc.addEventListener('input', function (e) {
    var el = e.target, kind = el && el.getAttribute && el.getAttribute('data-num');
    if (!kind) return;
    var before = el.value, caret = el.selectionStart;
    var digitsBefore = caret == null ? null : L.toLatinDigits(before.slice(0, caret)).replace(/[^0-9.٫،,]/g, '').replace(/[٫،,]/g, kind === 'weight' ? '.' : '').length;
    var v = kind === 'weight' ? L.sanitizeWeight(before) : L.sanitizeMoney(before);
    if (v !== before) {
      el.value = v;
      if (digitsBefore != null) {
        var pos = 0, seen = 0;
        while (pos < v.length && seen < digitsBefore) { if (v.charAt(pos) !== ',') seen++; pos++; }
        try { el.setSelectionRange(pos, pos); } catch (ex) {}
      }
    }
  }, true);

  /* ---------- الصور ---------- */
  function shrinkPhoto(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var max = 1100, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          var c = doc.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
          var x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          x.drawImage(img, 0, 0, c.width, c.height);
          var data = c.toDataURL('image/jpeg', 0.74);
          c.width = 1; c.height = 1;
          URL.revokeObjectURL(url);
          res(data);
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  function loadThumbs(scope) {
    $$('img[data-photo]', scope).forEach(function (im) {
      S.getPhoto(im.getAttribute('data-photo')).then(function (d) { if (d) im.src = d; else if (im.parentNode) im.parentNode.hidden = true; });
    });
  }
  function viewPhoto(id) {
    S.getPhoto(id).then(function (d) {
      if (!d) { toast('الصورة غير موجودة'); return; }
      var v = doc.createElement('div');
      v.className = 'viewer';
      v.innerHTML = '<img alt="صورة التوصية"><button type="button" class="icon-btn" aria-label="إغلاق">' + IC.x + '</button>';
      $('img', v).src = d;
      v.onclick = function () { if (v.parentNode) v.parentNode.removeChild(v); };
      doc.body.appendChild(v);
    });
  }

  /* ============================================================
     الشاشات
     ============================================================ */
  function banners() {
    var h = '';
    if (ui.saveError) h += '<div class="note bad"><span>آخر تعديل ما انحفظ. أغلق البرنامج تماماً وافتحه من جديد، ثم أعد التعديل.</span></div>';
    else if (ui.storageWarn) h += '<div class="note"><span>الخزن الدائم غير متاح بهذا المتصفح، والبيانات ممكن تضيع. افتح البرنامج من أيقونته المثبّتة واحفظ نسخة احتياطية.</span></div>';
    return h;
  }
  function backupDue() {
    var b = S.state.backup, c = b.changes;
    if (!c) return 0;
    if (c >= 10) return c;
    if (b.at && Date.now() - b.at > 7 * 86400000) return c;
    if (!b.at && c >= 5) return c;
    return 0;
  }

  function viewHome() {
    var st = S.state, sums = L.summaries(st), tot = L.totals(st), pend = L.pendingOrders(st), today = L.todayISO();
    var h = '<header class="tray"><div class="tray-top"><h1 class="app-name">دفتر التجار</h1><button class="icon-btn" data-act="go" data-to="#/s" aria-label="الإعدادات">' + IC.gear + '</button></div>';
    if (!sums.length) {
      h += '<p class="intro">سجّل توصيات التجار، واعرف كم باقي على كل واحد من ذهب وأجور.</p>';
    } else {
      h += '<div class="scale"><div class="scale-cap">ذهب على التجار</div><div class="scale-num">' + n(L.fmtWeight(tot.goldOn)) + '<span class="u">غم</span></div>' +
        '<div class="scale-2"><span class="cap">أجور على التجار</span>' + n(L.fmtMoney(tot.moneyOn)) + '<span class="u">د.ع</span></div>';
      if (tot.goldFor || tot.moneyFor) {
        var p = [];
        if (tot.goldFor) p.push(n(L.fmtWeight(tot.goldFor)) + ' غم ذهب');
        if (tot.moneyFor) p.push(n(L.fmtMoney(tot.moneyFor)) + ' د.ع');
        h += '<div class="scale-3">وللتجار عليك: ' + p.join(' و ') + '</div>';
      }
      h += '</div>';
    }
    h += '</header>';
    if (sums.length) {
      h += '<nav class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="' + (ui.tab === 'traders') + '" data-act="tab" data-tab="traders">التجار<span class="count">' + sums.length + '</span></button>' +
        '<button class="tab" role="tab" aria-selected="' + (ui.tab === 'pending') + '" data-act="tab" data-tab="pending">قيد الشغل<span class="count">' + pend.length + '</span></button>' +
        '<button class="tab" role="tab" aria-selected="' + (ui.tab === 'mine') + '" data-act="tab" data-tab="mine">سجلي</button></nav>';
    }
    h += '<main class="scroll">' + banners();
    var due = backupDue();
    if (due) h += '<button class="note" data-act="backup"><span>عندك ' + L.count(due, L.W.moves) + ' بدون نسخة احتياطية.</span><b>احفظ نسخة</b></button>';
    if (!sums.length) {
      h += '<div class="empty"><h3>ابدأ بأول تاجر</h3><p>أضف التاجر، وبعدها سجّل توصياته وكل ما تستلمه منه أو تسلّمه له.</p></div>';
    } else if (ui.tab === 'traders') {
      if (sums.length > 6) h += '<label class="search">' + ic('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>') + '<input type="search" placeholder="ابحث عن تاجر" value="' + esc(ui.q) + '" data-search aria-label="ابحث عن تاجر" enterkeyhint="search"></label>';
      h += '<div id="list">' + sums.map(function (x) {
        var sub = (x.pending ? '<span class="chip">' + x.pending + ' قيد الشغل</span>' : '') + (x.lastDate ? 'آخر حركة: ' + L.relDay(x.lastDate, today) : 'بدون حركات بعد');
        return '<button class="row" data-act="go" data-to="#/t/' + x.t.id + '" data-name="' + esc(L.fold(x.t.name)) + '"><span class="row-main"><span class="row-name">' + esc(x.t.name) + '</span><span class="row-sub">' + sub + '</span></span><span class="row-fig">' + figs(x.gold, x.money) + '</span></button>';
      }).join('') + '</div><div class="empty" id="no-match" hidden><p>ما لقيت تاجر بهذا الاسم.</p></div>';
    } else if (ui.tab === 'pending') {
      if (!pend.length) h += '<div class="empty"><h3>ماكو توصيات قيد الشغل</h3><p>أي توصية جديدة تسجلها تظهر هنا لحد ما تسلّمها للتاجر.</p></div>';
      else h += pend.map(function (o) { return pendRow(o, true, today); }).join('');
    } else {
      h += mineHtml(today);
    }
    h += '<div class="scroll-end"></div></main>';
    h += '<footer class="bar">' + (sums.length ? '<button class="btn primary" data-act="newOrder">' + IC.plus + 'توصية جديدة</button><button class="btn ghost" data-act="newTrader">' + IC.plus + 'تاجر جديد</button>' : '<button class="btn primary" data-act="newTrader">' + IC.plus + 'أضف أول تاجر</button>') + '</footer>';
    return h;
  }

  /* تبويب «سجلي»: نقص الشغل. خاص بصاحب المحل ولا يدخل بكشف الحساب */
  function pct(a, b) { return (Math.round((a / b) * 1000) / 10) + '%'; }
  function mineHtml(today) {
    var m = ui.mine, rg = m === 'month' ? L.monthRange(today, 0) : m === 'prev' ? L.monthRange(today, -1) : { from: '', to: '' };
    var rep = L.lossReport(S.state, rg.from, rg.to);
    function chip(k, label) { return '<button class="chip-btn" aria-pressed="' + (m === k) + '" data-act="mine" data-mode="' + k + '">' + label + '</button>'; }
    var h = '<div class="chips">' + chip('month', 'هذا الشهر') + chip('prev', 'الشهر الماضي') + chip('all', 'الكل') + '</div>';
    h += '<p class="hint">سجل شغلك ونقصه. إلك بس، وما يطلع منه شي بكشف حساب التاجر.</p>';
    if (!rep.orders.length) return h + '<div class="empty"><h3>ما مسجّل نقص بهذه الفترة</h3><p>افتح أي توصية واضغط «سجل الشغل»، وسجّل قص الليزر والبولش ونقص كل مرحلة.</p></div>';
    h += '<section class="loss"><div class="loss-cap">مجموع النقص</div><div class="loss-num">' + n(L.fmtWeight(rep.total)) + '<span class="u">غم</span></div>';
    h += rep.stages.map(function (g) { return '<div class="stat"><span>' + esc(g.name) + '</span><span class="amt g">' + n(L.fmtWeight(g.loss)) + '<span class="u">غم</span></span></div>'; }).join('');
    if (rep.deliveredWeight > 0) h += '<p class="loss-note">بالقطع المسلّمة: نقص ' + n(L.fmtWeight(rep.deliveredLoss)) + ' غم على وزن ' + n(L.fmtWeight(rep.deliveredWeight)) + ' غم، يعني ' + n(pct(rep.deliveredLoss, rep.deliveredWeight)) + ' من وزنها.</p>';
    h += '</section><h2 class="sec">التوصيات<span class="count">' + rep.orders.length + '</span></h2>';
    h += rep.orders.map(function (x) {
      var o = x.order;
      return '<button class="row" data-act="work" data-id="' + o.id + '"><span class="row-main"><span class="row-name">' + esc(o.title) + '</span><span class="row-sub">' + esc(x.trader) + '، ' + (o.status === 'delivered' ? 'مسلّمة ' + L.fmtDate(o.deliveredDate) : 'قيد الشغل') + '</span></span><span class="row-fig"><span class="amt g">' + n(L.fmtWeight(x.loss)) + '<span class="u">غم</span></span></span></button>';
    }).join('');
    return h;
  }

  function pendRow(o, withTrader, today) {
    var t = L.find(S.state.traders, o.traderId);
    var sub = (withTrader && t ? esc(t.name) + '، ' : '') + 'استلمتها ' + L.sinceDay(o.receivedDate, today);
    return '<div class="row">' + (o.photoId ? '<button class="thumb" data-act="photo" data-photo-id="' + esc(o.photoId) + '" aria-label="صورة التوصية"><img alt="" data-photo="' + esc(o.photoId) + '"></button>' : '') +
      '<button class="row-main" data-act="order" data-id="' + o.id + '"><span class="row-name">' + esc(o.title) + (o.qty > 1 ? ' <span class="chip">عدد ' + o.qty + '</span>' : '') + '</span><span class="row-sub">' + sub + '</span></button>' +
      '<button class="pend-btn" data-act="deliver" data-id="' + o.id + '">تسليم</button></div>';
  }

  function viewTrader(id) {
    var st = S.state, t = L.find(st.traders, id);
    if (!t || t.deletedAt) return viewMissing();
    var led = L.ledger(st, id), bal = led.length ? { gold: led[led.length - 1].balGold, money: led[led.length - 1].balMoney } : { gold: 0, money: 0 };
    var pend = L.pendingOrders(st, id), today = L.todayISO();
    var h = '<header class="tray"><div class="tray-top"><button class="icon-btn" data-act="back" aria-label="رجوع">' + IC.back + '</button><span class="app-name"></span><button class="icon-btn" data-act="traderMenu" data-id="' + id + '" aria-label="خيارات التاجر">' + IC.more + '</button></div>' +
      '<h1 class="t-name">' + esc(t.name) + '</h1>' + (t.note ? '<div class="t-sub">' + esc(t.note) + '</div>' : '');
    h += '<div class="scale"><div class="scale-cap">' + (bal.gold > 0 ? 'ذهب عليه' : bal.gold < 0 ? 'ذهب له عليك' : 'الذهب') + '</div>' +
      (bal.gold ? '<div class="scale-num">' + n(L.fmtWeight(Math.abs(bal.gold))) + '<span class="u">غم</span></div>' : '<div class="scale-num word">خالص</div>') +
      '<div class="scale-2"><span class="cap">' + (bal.money > 0 ? 'أجور عليه' : bal.money < 0 ? 'فلوس له عليك' : 'الأجور') + '</span>' + (bal.money ? n(L.fmtMoney(Math.abs(bal.money))) + '<span class="u">د.ع</span>' : '<bdi>خالص</bdi>') + '</div></div>';
    h += '<div class="tray-acts"><button class="tbtn" data-act="go" data-to="#/t/' + id + '/k">' + IC.doc + 'كشف حساب</button>' +
      (t.phone ? '<a class="tbtn" href="tel:' + esc(L.toLatinDigits(t.phone).replace(/[^0-9+]/g, '')) + '">' + IC.phone + 'اتصال</a><a class="tbtn" href="whatsapp://send?phone=' + esc(L.intlPhone(t.phone)) + '">' + IC.chat + 'واتساب</a>' : '') + '</div></header>';
    h += '<main class="scroll">' + banners();
    if (pend.length) h += '<h2 class="sec">قيد الشغل<span class="count">' + pend.length + '</span></h2>' + pend.map(function (o) { return pendRow(o, false, today); }).join('');
    if (led.length) {
      var all = ui.showAll[id], list = led.slice().reverse(), cut = !all && list.length > 60;
      h += '<h2 class="sec">الحركات<span class="count">' + led.length + '</span></h2>' + (cut ? list.slice(0, 60) : list).map(entryRow).join('');
      if (cut) h += '<button class="more-btn" data-act="showAll" data-id="' + id + '">عرض كل الحركات (' + list.length + ')</button>';
    } else if (!pend.length) {
      h += '<div class="empty"><h3>حساب جديد</h3><p>سجّل أول توصية لهذا التاجر، أو سجّل ما استلمته منه أو سلّمته له.</p></div>';
    } else {
      h += '<div class="empty"><p>التوصيات تنحسب على التاجر من تسلّمها له.</p></div>';
    }
    h += '<div class="scroll-end"></div></main>';
    h += '<footer class="bar three"><button class="btn primary" data-act="newOrder" data-trader="' + id + '">توصية جديدة</button><button class="btn ghost" data-act="move" data-kind="in" data-trader="' + id + '">استلمت منه</button><button class="btn ghost" data-act="move" data-kind="out" data-trader="' + id + '">سلّمته</button></footer>';
    return h;
  }
  function entryRow(r) {
    return '<button class="row" data-act="entry" data-ref="' + r.ref + '" data-id="' + r.id + '"><span class="row-main"><span class="row-date">' + n(L.fmtDate(r.date)) + '</span><span class="row-name wrap">' + esc(L.describe(r)) + '</span>' + (r.note ? '<span class="row-sub">' + esc(r.note) + '</span>' : '') + '</span><span class="row-fig">' + figs(r.gold, r.money, '') + '</span></button>';
  }
  function viewMissing() {
    return '<header class="tray"><div class="tray-top"><button class="icon-btn" data-act="go" data-to="#/" aria-label="رجوع">' + IC.back + '</button><span class="app-name">دفتر التجار</span></div></header><main class="scroll"><div class="empty"><h3>هذا التاجر غير موجود</h3><p>يمكن انحذف. تلقاه بسلة المحذوفات من الإعدادات.</p></div></main>';
  }

  function rangeOf() {
    var r = ui.range, today = L.todayISO();
    if (r.mode === 'month') return L.monthRange(today, 0);
    if (r.mode === 'prev') return L.monthRange(today, -1);
    if (r.mode === 'custom') return { from: L.isISO(r.from) ? r.from : '', to: L.isISO(r.to) ? r.to : '' };
    return { from: '', to: '' };
  }
  function viewStatement(id) {
    var t = L.find(S.state.traders, id);
    if (!t || t.deletedAt) return viewMissing();
    var m = ui.range.mode;
    function chip(k, label) { return '<button class="chip-btn" aria-pressed="' + (m === k) + '" data-act="range" data-mode="' + k + '">' + label + '</button>'; }
    var h = '<header class="tray"><div class="tray-top"><button class="icon-btn" data-act="back" data-fallback="#/t/' + id + '" aria-label="رجوع">' + IC.back + '</button><h1 class="app-name">كشف حساب ' + esc(t.name) + '</h1></div></header>';
    h += '<div class="chips">' + chip('all', 'الكل') + chip('month', 'هذا الشهر') + chip('prev', 'الشهر الماضي') + chip('custom', 'من – إلى') + '</div>';
    if (m === 'custom') h += '<div class="range">' + field('من', '<input class="in" type="date" data-range="from" value="' + esc(ui.range.from) + '">') + field('إلى', '<input class="in" type="date" data-range="to" value="' + esc(ui.range.to) + '">') + '</div>';
    h += '<main class="scroll"><p class="hint">اضغط على الصفحة للتكبير والتصغير.</p><div class="pages" id="pages" data-act="zoom"><div class="wait">جاري تجهيز الكشف…</div></div><div class="scroll-end"></div></main>';
    h += '<footer class="bar"><button class="btn primary" data-act="sharePdf" disabled>' + IC.share + 'مشاركة ملف</button><button class="btn ghost" data-act="shareImg" disabled>' + IC.image + 'مشاركة صورة</button></footer>';
    return h;
  }
  function prepareStatement(id) {
    var token = ++ui.stToken, t = L.find(S.state.traders, id);
    if (!t) return;
    if (ui.st && ui.st.urls) ui.st.urls.forEach(function (u) { URL.revokeObjectURL(u); });
    ui.st = null;
    var rg = rangeOf(), data = L.statement(S.state, id, rg.from, rg.to), set = S.state.settings;
    var d = { shop: { name: set.shopName, owner: set.shopOwner, phone: set.shopPhone }, trader: t.name, issued: L.todayISO(), from: data.from, to: data.to, opening: data.opening, rows: data.rows, sums: data.sums, closing: data.closing };
    ST.build(d).then(function (out) {
      if (token !== ui.stToken) return;
      var base = 'كشف حساب ' + t.name.replace(/[\\/:*?"<>|]/g, ' ') + ' ' + L.todayISO();
      var urls = out.jpegs.map(function (b) { return URL.createObjectURL(b); });
      var imgs = out.jpegs.map(function (b, i) { return new File([b], base + (out.jpegs.length > 1 ? ' ' + (i + 1) : '') + '.jpg', { type: 'image/jpeg' }); });
      ui.st = { urls: urls, pdf: new File([out.pdf], base + '.pdf', { type: 'application/pdf' }), imgs: imgs, title: 'كشف حساب ' + t.name };
      var box = $('#pages');
      if (box) box.innerHTML = urls.map(function (u, i) { return '<img src="' + u + '" alt="صفحة ' + (i + 1) + ' من كشف الحساب">'; }).join('');
      $$('[data-act="sharePdf"],[data-act="shareImg"]').forEach(function (b) { b.disabled = false; });
    }, function () {
      if (token !== ui.stToken) return;
      var box = $('#pages');
      if (box) box.innerHTML = '<div class="wait">تعذر تجهيز الكشف. ارجع وافتحه مرة ثانية.</div>';
    });
  }

  function yesNo(v, y, nn) { return v === true ? '<span class="yes">' + y + '</span>' : v === false ? '<span class="no">' + nn + '</span>' : '<span class="na">غير معروف</span>'; }
  function viewSettings() {
    var st = S.state, b = st.backup, c = L.counts(st), tr = L.trashItems(st).length;
    var last = b.at ? 'آخر نسخة: ' + L.relDay(L.todayISO(new Date(b.at))) + (b.changes ? '، وبعدها ' + L.count(b.changes, L.W.moves) : '، وما تغيّر شي بعدها') : (c.traders ? 'ما حفظت أي نسخة لحد الآن.' : 'ماكو بيانات بعد.');
    var h = '<header class="tray"><div class="tray-top"><button class="icon-btn" data-act="back" aria-label="رجوع">' + IC.back + '</button><h1 class="app-name">الإعدادات</h1></div></header><main class="scroll">' + banners();
    h += '<section class="card"><h3>النسخة الاحتياطية</h3><p>البيانات محفوظة على هذا الموبايل فقط. احفظ نسخة كل فترة، وخزّنها بالملفات أو أرسلها لنفسك، حتى ترجع كل شي لو تبدّل الموبايل أو انمسح البرنامج.</p><p style="margin-top:8px"><b>' + last + '</b></p>' +
      '<div class="btn-row"><button class="btn primary" data-act="backup">حفظ نسخة</button><button class="btn ghost" data-act="restore">استرجاع نسخة</button></div></section>';
    h += '<section class="card"><h3>بيانات المحل بكشف الحساب</h3><div class="stat"><span>اسم المحل</span><span>' + esc(st.settings.shopName || 'بدون') + '</span></div><div class="stat"><span>الاسم</span><span>' + esc(st.settings.shopOwner || 'بدون') + '</span></div><div class="stat"><span>الهاتف</span><span>' + n(esc(st.settings.shopPhone || '')) + '</span></div><div class="btn-row"><button class="btn ghost" data-act="shopInfo">تعديل</button></div></section>';
    h += '<section class="card"><button class="link-row" data-act="go" data-to="#/trash"><span>سلة المحذوفات' + (tr ? ' (' + tr + ')' : '') + '</span>' + IC.go + '</button></section>';
    h += '<section class="card"><h3>حالة البرنامج</h3>' +
      '<div class="stat"><span>مثبّت على الشاشة الرئيسية</span>' + yesNo(!!standalone, 'نعم', 'لا') + '</div>' +
      '<div class="stat"><span>يشتغل بدون نت</span>' + yesNo(ui.offlineReady ? true : ('serviceWorker' in nav ? false : null), 'جاهز', 'غير جاهز بعد') + '</div>' +
      '<div class="stat"><span>حماية البيانات من المسح التلقائي</span>' + (S.persisted === true ? '<span class="yes">مفعّلة</span>' : '<span class="na">' + (S.persisted === false ? 'غير مفعّلة' : 'غير معروف') + '</span>') + '</div>' +
      '<div class="stat"><span>الخزن على الجهاز</span>' + yesNo(S.idbOk, 'سليم', 'محدود') + '</div>' +
      '<div class="stat"><span>البيانات</span><span>' + L.count(c.traders, L.W.traders) + (c.orders + c.moves ? '، ' + L.count(c.orders + c.moves, L.W.entries) : '') + '</span></div></section>';
    h += '<p class="foot-note">دفتر التجار، إصدار ' + n(VERSION) + '</p><div class="scroll-end"></div></main>';
    return h;
  }

  function viewTrash() {
    var items = L.trashItems(S.state);
    var h = '<header class="tray"><div class="tray-top"><button class="icon-btn" data-act="back" data-fallback="#/s" aria-label="رجوع">' + IC.back + '</button><h1 class="app-name">سلة المحذوفات</h1></div></header><main class="scroll">';
    if (!items.length) h += '<div class="empty"><h3>السلة فارغة</h3><p>أي شي تحذفه يبقى هنا وتكدر ترجعه.</p></div>';
    else h += items.map(function (it) {
      var title, sub, fg = '';
      if (it.type === 'trader') { title = 'التاجر: ' + it.item.name; sub = 'مع كل توصياته وحركاته'; }
      else if (it.type === 'order') { title = 'توصية: ' + it.item.title; sub = it.trader + (it.item.status === 'delivered' ? '، مسلّمة ' + L.fmtDate(it.item.deliveredDate) : '، قيد الشغل'); if (it.item.status === 'delivered') fg = figs(it.item.weightMg, it.item.wage, ''); }
      else { var k = it.item.kind, sg = k === 'in' ? -1 : 1; title = k === 'in' ? 'استلام' : k === 'out' ? 'تسليم' : 'رصيد سابق'; sub = it.trader + '، ' + L.fmtDate(it.item.date); fg = figs(sg * it.item.goldMg, sg * it.item.money, ''); }
      return '<button class="row" data-act="trashItem" data-type="' + it.type + '" data-id="' + it.id + '"><span class="row-main"><span class="row-name wrap">' + esc(title) + '</span><span class="row-sub">' + esc(sub) + '</span></span><span class="row-fig">' + fg + '</span></button>';
    }).join('');
    h += '<div class="scroll-end"></div></main>';
    return h;
  }

  function viewGate() {
    return '<div class="gate"><h1>ثبّت دفتر التجار على الآيفون</h1><p>حتى يشتغل مثل تطبيق، بدون نت، وتبقى بياناتك محفوظة.</p><ol>' +
      '<li><span>اضغط زر المشاركة ' + IC.iosShare + ' بشريط المتصفح.</span></li>' +
      '<li><span>اختر «إضافة إلى الشاشة الرئيسية».</span></li>' +
      '<li><span>افتح البرنامج من أيقونته الجديدة والنت شغّال أول مرة.</span></li></ol>' +
      '<div class="warn">لا تسجّل بياناتك هنا بالمتصفح. البرنامج المثبّت له خزن منفصل، وما ينتقل له اللي تكتبه هنا.</div>' +
      '<p>إذا فتحت الرابط من واتساب أو تطبيق ثاني وما لقيت «إضافة إلى الشاشة الرئيسية»، افتح الرابط بمتصفح سفاري أولاً.</p>' +
      '<button class="skip" data-act="gateSkip">أكمل بالمتصفح على أي حال</button></div>';
  }

  /* ---------- الرسم ---------- */
  function render() {
    var r = route(), app = $('#app'), key = r.name + ':' + (r.id || '') + ':' + (r.name === 'home' ? ui.tab : '');
    var sc = $('.scroll', app), keep = (sc && ui.key === key) ? sc.scrollTop : 0;
    ui.key = key;
    var html;
    if (ui.gate) html = viewGate();
    else if (r.name === 'trader') html = viewTrader(r.id);
    else if (r.name === 'statement') html = viewStatement(r.id);
    else if (r.name === 'settings') html = viewSettings();
    else if (r.name === 'trash') html = viewTrash();
    else html = viewHome();
    app.innerHTML = html;
    var sc2 = $('.scroll', app);
    if (sc2 && keep) sc2.scrollTop = keep;
    if (r.name !== 'statement' && ui.st) { ui.stToken++; ui.st.urls.forEach(function (u) { URL.revokeObjectURL(u); }); ui.st = null; }
    if (ui.gate) return;
    loadThumbs(app);
    if (r.name === 'home' && ui.q) applySearch();
    if (r.name === 'statement') prepareStatement(r.id);
  }
  function applySearch() {
    var q = L.fold(ui.q), any = false;
    $$('#list .row').forEach(function (row) { var ok = !q || row.getAttribute('data-name').indexOf(q) >= 0; row.hidden = !ok; if (ok) any = true; });
    var nm = $('#no-match'); if (nm) nm.hidden = any;
  }

  /* ============================================================
     النماذج
     ============================================================ */
  function traderSheet(t) {
    var isNew = !t;
    sheet({
      title: isNew ? 'تاجر جديد' : 'تعديل بيانات التاجر', focus: isNew ? '[name=name]' : null,
      html: field('اسم التاجر', inText('name', t && t.name, 'مثلاً: محمد', 'maxlength="60"')) +
        field('رقم الهاتف (اختياري)', '<input class="in" name="phone" type="tel" inputmode="tel" dir="ltr" style="text-align:right" value="' + esc(t ? t.phone : '') + '" placeholder="07" maxlength="20">') +
        field('ملاحظة (اختياري)', inText('note', t && t.note, 'مثلاً: محله بسوق الصاغة', 'maxlength="120"')) +
        (isNew ? '<details class="more"><summary>عنده حساب سابق؟</summary><p class="f-h">اكتب الباقي بينكم من قبل، حتى يبدأ حسابه بالبرنامج صحيح. «عليه» يعني هو مطلوب لك، و«له» يعني أنت مطلوب له.</p>' +
          group('ذهب سابق', '<span class="pair">' + inNum('og', 'weight', '', 'غم', 'ذهب سابق') + seg('ogd', [['on', 'عليه'], ['for', 'له']], 'on') + '</span>') +
          group('أجور سابقة', '<span class="pair">' + inNum('om', 'money', '', 'د.ع', 'أجور سابقة') + seg('omd', [['on', 'عليه'], ['for', 'له']], 'on') + '</span>') + '</details>' : ''),
      submit: isNew ? 'إضافة التاجر' : 'حفظ',
      onSubmit: function (v, el) {
        var name = L.clean(v.name, 80);
        if (!name) return 'اكتب اسم التاجر.';
        var dup = L.activeTraders(S.state).some(function (x) { return x.id !== (t && t.id) && L.fold(x.name) === L.fold(name); });
        if (dup) return 'عندك تاجر بهذا الاسم. ميّزه بلقب أو اسم المحل.';
        if (isNew) {
          var og = L.parseWeight(v.og || ''), om = L.parseMoney(v.om || '');
          if (og !== null && isNaN(og)) return 'وزن الذهب السابق غير صحيح.';
          if (om !== null && isNaN(om)) return 'مبلغ الأجور السابقة غير صحيح.';
          var nt = L.addTrader(S.state, { name: name, phone: L.toLatinDigits(v.phone), note: v.note, openingGoldMg: (og || 0) * (v.ogd === 'for' ? -1 : 1), openingMoney: (om || 0) * (v.omd === 'for' ? -1 : 1) }, now());
          return save().then(function () { el._close(); go('#/t/' + nt.id); toast('انضاف التاجر'); });
        }
        L.updateTrader(S.state, t.id, { name: name, phone: L.toLatinDigits(v.phone), note: v.note });
        return save().then(function () { el._close(); render(); toast('انحفظ'); });
      }
    });
  }

  function photoField(existingId) {
    return '<div class="photo-f"><span class="thumb" data-prev ' + (existingId ? '' : 'hidden') + '><img alt="صورة التوصية"' + (existingId ? ' data-photo="' + esc(existingId) + '"' : '') + '></span><input type="file" accept="image/*" data-file hidden><button type="button" class="btn ghost" data-pick>' + IC.camera + '<span>' + (existingId ? 'تبديل الصورة' : 'أضف صورة (اختياري)') + '</span></button><button type="button" class="icon-btn dark" data-rm aria-label="حذف الصورة" ' + (existingId ? '' : 'hidden') + '>' + IC.trash + '</button></div>';
  }
  function wirePhoto(el, state) {
    var file = $('[data-file]', el), prev = $('[data-prev]', el), rm = $('[data-rm]', el), pick = $('[data-pick]', el);
    pick.onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files && file.files[0];
      if (!f) return;
      shrinkPhoto(f).then(function (d) { state.data = d; state.removed = false; $('img', prev).src = d; prev.hidden = false; rm.hidden = false; $('span', pick).textContent = 'تبديل الصورة'; }, function () { toast('تعذر قراءة الصورة'); });
      file.value = '';
    };
    rm.onclick = function () { state.data = null; state.removed = true; prev.hidden = true; rm.hidden = true; $('span', pick).textContent = 'أضف صورة (اختياري)'; };
    loadThumbs(el);
  }
  /* يحفظ صورة النموذج ويرجع رقمها الجديد (أو القديم إذا ما تغيرت) */
  function commitPhoto(state, oldId) {
    if (state.data) {
      var id = L.uid();
      return S.putPhoto(id, state.data).then(function () { if (oldId) S.delPhoto(oldId); return id; }, function () { toast('الصورة ما انحفظت، بس التوصية انحفظت'); return oldId || ''; });
    }
    if (state.removed && oldId) { S.delPhoto(oldId); return Promise.resolve(''); }
    return Promise.resolve(oldId || '');
  }

  function orderSheet(o, traderId) {
    var isNew = !o, traders = L.summaries(S.state).map(function (x) { return x.t; });
    if (isNew && !traders.length) { traderSheet(null); return; }
    var fixed = o ? o.traderId : traderId, ph = { data: null, removed: false };
    var tSel = fixed ? '<input type="hidden" name="traderId" value="' + esc(fixed) + '">' :
      field('التاجر', '<select class="in" name="traderId"><option value="">اختر التاجر</option>' + traders.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + '</option>'; }).join('') + '</select>');
    var ft = fixed ? L.find(S.state.traders, fixed) : null;
    sheet({
      title: isNew ? (ft ? 'توصية جديدة من ' + ft.name : 'توصية جديدة') : 'تعديل التوصية',
      html: tSel + field('شنو التوصية؟', inText('title', o && o.title, 'مثلاً: قلادة اسم نور', 'maxlength="120"')) +
        field('العدد', '<span class="in-wrap"><input class="in" name="qty" data-num="money" inputmode="numeric" dir="ltr" value="' + (o ? o.qty : 1) + '" aria-label="العدد"><span class="in-u">قطعة</span></span>') +
        field('ملاحظة (اختياري)', '<textarea class="in" name="note" maxlength="300" placeholder="الخط، المقاس، أي تفاصيل">' + esc(o ? o.note : '') + '</textarea>') +
        photoField(o && o.photoId) +
        field('تاريخ استلام التوصية', inDate('receivedDate', o ? o.receivedDate : L.todayISO())) +
        (isNew ? '<input type="hidden" name="after" value="">' : ''),
      submit: isNew ? 'حفظ بقيد الشغل' : 'حفظ',
      onOpen: function (el, form) {
        wirePhoto(el, ph);
        if (isNew) {
          var b = doc.createElement('button');
          b.type = 'submit'; b.className = 'btn big ghost'; b.textContent = 'حفظ وتسليم الآن';
          b.onclick = function () { form.elements.after.value = 'deliver'; };
          $('.sheet-body', el).appendChild(b);
          $('button[type=submit].primary', el).onclick = function () { form.elements.after.value = ''; };
        }
      },
      onSubmit: function (v, el) {
        if (!v.traderId) return 'اختر التاجر.';
        var title = L.clean(v.title, 200);
        if (!title) return 'اكتب شنو التوصية.';
        var qty = L.parseMoney(v.qty || '');
        if (!qty || isNaN(qty)) return 'اكتب عدد القطع.';
        if (!L.isISO(v.receivedDate)) return 'اختر تاريخ الاستلام.';
        return commitPhoto(ph, o && o.photoId).then(function (pid) {
          var saved;
          if (isNew) saved = L.addOrder(S.state, { traderId: v.traderId, title: title, qty: qty, note: v.note, photoId: pid, receivedDate: v.receivedDate }, now());
          else saved = L.updateOrder(S.state, o.id, { title: title, qty: qty, note: v.note, photoId: pid, receivedDate: v.receivedDate }, now());
          return save().then(function () {
            el._close();
            if (isNew && !fixed) ui.tab = 'pending';
            render();
            if (isNew && v.after === 'deliver') deliverSheet(saved);
            else toast(isNew ? 'انضافت لقيد الشغل' : 'انحفظ');
          });
        });
      }
    });
  }

  /* معاينة الرصيد بعد الحركة */
  function wirePreview(el, traderId, calc) {
    var box = $('.preview', el);
    function upd() {
      var b = L.balance(S.state, traderId), d = calc(values($('form', el)));
      box.innerHTML = '<span class="pv-t">الرصيد بعد الحفظ</span>' + balLines(b.gold + d.gold, b.money + d.money);
    }
    $('form', el).addEventListener('input', upd);
    upd();
  }

  function deliverSheet(o, edit) {
    var t = L.find(S.state.traders, o.traderId);
    var wasG = edit ? o.weightMg : 0, wasM = edit ? o.wage : 0;
    var pg = edit ? o.wagePerGram : (t && t.lastWagePerGram) || 0;
    sheet({
      title: edit ? 'تعديل التسليم' : 'تسليم التوصية', focus: edit ? null : '[name=weight]',
      html: '<p class="lead"><b>' + esc(o.title) + (o.qty > 1 ? ' (عدد ' + o.qty + ')' : '') + '</b><br>' + esc(t ? t.name : '') + '</p>' +
        field('الوزن النهائي', inNum('weight', 'weight', wIn(o.weightMg), 'غم')) +
        field('أجور الغرام (اختياري)', inNum('pg', 'money', mIn(pg), 'د.ع'), 'إذا كتبتها ينحسب مجموع الأجور تلقائياً.') +
        field('مجموع الأجور', inNum('wage', 'money', mIn(o.wage), 'د.ع')) +
        field('تاريخ التسليم', inDate('date', edit ? o.deliveredDate : L.todayISO())) +
        '<div class="preview"></div>',
      submit: edit ? 'حفظ' : 'تسليم وتسجيل على التاجر',
      onOpen: function (el, form) {
        function calcWage() {
          var w = L.parseWeight(form.elements.weight.value), p = L.parseMoney(form.elements.pg.value);
          if (w && p && !isNaN(w) && !isNaN(p)) form.elements.wage.value = L.sanitizeMoney(String(L.wageFor(w, p)));
        }
        form.elements.weight.addEventListener('input', calcWage);
        form.elements.pg.addEventListener('input', calcWage);
        if (!edit) calcWage();
        wirePreview(el, o.traderId, function (v) {
          var w = L.parseWeight(v.weight), m = L.parseMoney(v.wage);
          return { gold: (w && !isNaN(w) ? w : 0) - wasG, money: (m && !isNaN(m) ? m : 0) - wasM };
        });
      },
      onSubmit: function (v, el) {
        var w = L.parseWeight(v.weight), m = L.parseMoney(v.wage), p = L.parseMoney(v.pg);
        if (w === null || isNaN(w) || w <= 0) return 'اكتب الوزن النهائي بالغرام.';
        if (m !== null && isNaN(m)) return 'مبلغ الأجور غير صحيح.';
        if (!L.isISO(v.date)) return 'اختر تاريخ التسليم.';
        L.deliverOrder(S.state, o.id, { weightMg: w, wage: m || 0, wagePerGram: p && !isNaN(p) ? p : 0, deliveredDate: v.date }, now());
        return save().then(function () { el._close(); closeAllSheets(); render(); toast(edit ? 'انحفظ' : 'تسجلت على ' + (t ? t.name : 'التاجر')); });
      }
    });
  }

  function moveSheet(traderId, kind, mv) {
    var t = L.find(S.state.traders, traderId), sign = kind === 'in' ? -1 : 1;
    var wasG = mv ? sign * mv.goldMg : 0, wasM = mv ? sign * mv.money : 0;
    sheet({
      title: (mv ? 'تعديل: ' : '') + (kind === 'in' ? 'استلمت من ' : 'سلّمت ') + (t ? t.name : ''), focus: mv ? null : '[name=gold]',
      html: '<p class="lead">' + (kind === 'in' ? 'ما استلمته من التاجر ينقص من اللي عليه.' : 'ما سلّمته للتاجر (غير التوصيات) ينضاف على اللي عليه.') + '</p>' +
        field('ذهب', inNum('gold', 'weight', mv ? wIn(mv.goldMg) : '', 'غم')) +
        field('فلوس', inNum('money', 'money', mv ? mIn(mv.money) : '', 'د.ع')) +
        field('التاريخ', inDate('date', mv ? mv.date : L.todayISO())) +
        field('ملاحظة (اختياري)', inText('note', mv && mv.note, '', 'maxlength="200"')) +
        '<div class="preview"></div>',
      submit: mv ? 'حفظ' : (kind === 'in' ? 'تسجيل الاستلام' : 'تسجيل التسليم'),
      onOpen: function (el) {
        wirePreview(el, traderId, function (v) {
          var g = L.parseWeight(v.gold), m = L.parseMoney(v.money);
          return { gold: sign * (g && !isNaN(g) ? g : 0) - wasG, money: sign * (m && !isNaN(m) ? m : 0) - wasM };
        });
      },
      onSubmit: function (v, el) {
        var g = L.parseWeight(v.gold), m = L.parseMoney(v.money);
        if (g !== null && isNaN(g)) return 'وزن الذهب غير صحيح.';
        if (m !== null && isNaN(m)) return 'المبلغ غير صحيح.';
        if (!g && !m) return 'اكتب وزن الذهب أو المبلغ.';
        if (!L.isISO(v.date)) return 'اختر التاريخ.';
        if (mv) L.updateMove(S.state, mv.id, { goldMg: g || 0, money: m || 0, date: v.date, note: v.note }, now());
        else L.addMove(S.state, { traderId: traderId, kind: kind, goldMg: g || 0, money: m || 0, date: v.date, note: v.note }, now());
        return save().then(function () { el._close(); closeAllSheets(); render(); toast(mv ? 'انحفظ' : (kind === 'in' ? 'تسجل الاستلام' : 'تسجل التسليم')); });
      }
    });
  }

  function openingSheet(mv) {
    var t = L.find(S.state.traders, mv.traderId);
    sheet({
      title: 'تعديل الرصيد السابق',
      html: '<p class="lead">الباقي بينك وبين ' + esc(t ? t.name : 'التاجر') + ' قبل لا تبدأ تسجّل بالبرنامج.</p>' +
        group('ذهب سابق', '<span class="pair">' + inNum('og', 'weight', wIn(Math.abs(mv.goldMg)), 'غم', 'ذهب سابق') + seg('ogd', [['on', 'عليه'], ['for', 'له']], mv.goldMg < 0 ? 'for' : 'on') + '</span>') +
        group('أجور سابقة', '<span class="pair">' + inNum('om', 'money', mIn(Math.abs(mv.money)), 'د.ع', 'أجور سابقة') + seg('omd', [['on', 'عليه'], ['for', 'له']], mv.money < 0 ? 'for' : 'on') + '</span>') +
        field('التاريخ', inDate('date', mv.date)),
      submit: 'حفظ',
      onSubmit: function (v, el) {
        var og = L.parseWeight(v.og || ''), om = L.parseMoney(v.om || '');
        if (og !== null && isNaN(og)) return 'وزن الذهب غير صحيح.';
        if (om !== null && isNaN(om)) return 'المبلغ غير صحيح.';
        if (!L.isISO(v.date)) return 'اختر التاريخ.';
        L.updateMove(S.state, mv.id, { goldMg: (og || 0) * (v.ogd === 'for' ? -1 : 1), money: (om || 0) * (v.omd === 'for' ? -1 : 1), date: v.date }, now());
        return save().then(function () { el._close(); closeAllSheets(); render(); toast('انحفظ'); });
      }
    });
  }

  function removeItem(type, id, label) {
    L.trash(S.state, type, id, now());
    return save().then(function () {
      closeAllSheets();
      if (type === 'trader') replaceTo('#/'); else render();
      toast(label, { action: 'تراجع', fn: function () { L.restore(S.state, type, id); save().then(render); } });
    });
  }

  function entrySheet(ref, id) {
    var st = S.state, isOrder = ref === 'order', item = L.find(isOrder ? st.orders : st.moves, id);
    if (!item) return;
    var row = null;
    L.ledger(st, item.traderId).forEach(function (r) { if (r.ref === ref && r.id === id) row = r; });
    if (!row) return;
    var h = '<dl>';
    h += '<div class="kv"><dt>التاريخ</dt><dd>' + n(L.fmtDate(row.date)) + '</dd></div>';
    if (row.gold) h += '<div class="kv"><dt>الذهب</dt><dd>' + goldAmt(row.gold) + '</dd></div>';
    if (row.money) h += '<div class="kv"><dt>' + (isOrder ? 'الأجور' : 'الفلوس') + '</dt><dd>' + moneyAmt(row.money) + '</dd></div>';
    if (isOrder && item.wagePerGram) h += '<div class="kv"><dt>أجور الغرام</dt><dd>' + n(L.fmtMoney(item.wagePerGram)) + ' د.ع</dd></div>';
    if (isOrder) h += '<div class="kv"><dt>تاريخ استلام التوصية</dt><dd>' + n(L.fmtDate(item.receivedDate)) + '</dd></div>';
    if (item.note) h += '<div class="kv"><dt>ملاحظة</dt><dd>' + esc(item.note) + '</dd></div>';
    h += '<div class="kv"><dt>الرصيد بعدها</dt><dd>' + balText(row.balGold, row.balMoney) + '</dd></div></dl>';
    if (isOrder && item.photoId) h += '<div class="photo-f"><button type="button" class="thumb" data-view><img alt="صورة التوصية" data-photo="' + esc(item.photoId) + '"></button><span class="lead">صورة التوصية</span></div>';
    h += '<div class="btn-row"><button type="button" class="btn ghost" data-edit>' + IC.edit + 'تعديل</button><button type="button" class="btn danger" data-del>' + IC.trash + 'حذف</button></div>';
    if (isOrder) h += '<button type="button" class="btn big ghost" data-work>' + IC.work + 'سجل الشغل</button><button type="button" class="btn big ghost" data-undo>' + IC.undo + 'رجّعها لقيد الشغل</button>';
    var el = sheet({ title: L.describe(row), compact: true, html: h });
    loadThumbs(el);
    var wk = $('[data-work]', el); if (wk) wk.onclick = function () { workSheet(id); };
    var vw = $('[data-view]', el); if (vw) vw.onclick = function () { viewPhoto(item.photoId); };
    $('[data-edit]', el).onclick = function () {
      el._close();
      if (isOrder) deliverSheet(item, true); else if (item.kind === 'opening') openingSheet(item); else moveSheet(item.traderId, item.kind, item);
    };
    $('[data-del]', el).onclick = function () { removeItem(isOrder ? 'order' : 'move', id, isOrder ? 'انحذفت التوصية' : 'انحذفت الحركة'); };
    var un = $('[data-undo]', el);
    if (un) un.onclick = function () { L.undeliverOrder(S.state, id, now()); save().then(function () { el._close(); render(); toast('رجعت لقيد الشغل'); }); };
  }

  function pendingOrderSheet(id) {
    var o = L.find(S.state.orders, id);
    if (!o) return;
    var t = L.find(S.state.traders, o.traderId);
    var h = '<dl><div class="kv"><dt>التاجر</dt><dd>' + esc(t ? t.name : '') + '</dd></div><div class="kv"><dt>العدد</dt><dd>' + n(String(o.qty)) + '</dd></div><div class="kv"><dt>استلمتها</dt><dd>' + n(L.fmtDate(o.receivedDate)) + '</dd></div>' + (o.note ? '<div class="kv"><dt>ملاحظة</dt><dd>' + esc(o.note) + '</dd></div>' : '') + '</dl>';
    if (o.photoId) h += '<div class="photo-f"><button type="button" class="thumb" data-view><img alt="صورة التوصية" data-photo="' + esc(o.photoId) + '"></button><span class="lead">صورة التوصية</span></div>';
    h += '<button type="button" class="btn big primary" data-deliver>تسليم التوصية</button><button type="button" class="btn big ghost" data-work>' + IC.work + 'سجل الشغل</button><div class="btn-row"><button type="button" class="btn ghost" data-edit>' + IC.edit + 'تعديل</button><button type="button" class="btn danger" data-del>' + IC.trash + 'حذف</button></div>';
    var el = sheet({ title: o.title, compact: true, html: h });
    loadThumbs(el);
    $('[data-work]', el).onclick = function () { workSheet(id); };
    var vw = $('[data-view]', el); if (vw) vw.onclick = function () { viewPhoto(o.photoId); };
    $('[data-deliver]', el).onclick = function () { el._close(); deliverSheet(o); };
    $('[data-edit]', el).onclick = function () { el._close(); orderSheet(o); };
    $('[data-del]', el).onclick = function () { removeItem('order', id, 'انحذفت التوصية'); };
  }

  /* ---------- سجل الشغل (خاص): مراحل التوصية ونقص كل مرحلة ---------- */
  function workSheet(orderId) {
    var o = L.find(S.state.orders, orderId);
    if (!o) return;
    var t = L.find(S.state.traders, o.traderId), st = o.stages || [], loss = L.orderLoss(o);
    var h = '<p class="lead"><b>' + esc(o.title) + '</b><br>' + esc(t ? t.name : '') + '</p><p class="f-h">إلك بس. ما يطلع بكشف حساب التاجر.</p>';
    if (!st.length) h += '<p class="lead" style="margin-top:14px">ما مسجّل شي بعد. سجّل كل مرحلة ونقصها: قص الليزر، البولش، وغيرها.</p>';
    else {
      h += '<div class="stages">' + st.map(function (g) {
        var sub = L.fmtDate(g.date) + (g.beforeMg && g.afterMg ? '، من ' + L.fmtWeight(g.beforeMg) + ' إلى ' + L.fmtWeight(g.afterMg) : '') + (g.note ? '، ' + g.note : '');
        return '<button type="button" class="menu-item stage" data-stage="' + esc(g.id) + '"><span class="st-main"><span>' + esc(g.name) + '</span><span class="row-sub">' + esc(sub) + '</span></span><span class="amt g">' + n(L.fmtWeight(g.lossMg)) + '<span class="u">غم</span></span></button>';
      }).join('') + '</div>';
      h += '<dl><div class="kv"><dt>مجموع النقص</dt><dd><span class="g">' + n(L.fmtWeight(loss)) + ' غم</span></dd></div>';
      if (o.status === 'delivered') h += '<div class="kv"><dt>الوزن المسلّم</dt><dd>' + n(L.fmtWeight(o.weightMg)) + ' غم</dd></div><div class="kv"><dt>الذهب المستعمل (الوزن + النقص)</dt><dd><b>' + n(L.fmtWeight(o.weightMg + loss)) + ' غم</b></dd></div>';
      h += '</dl>';
    }
    h += '<button type="button" class="btn big primary" data-add>' + IC.plus + 'أضف مرحلة شغل</button>';
    var el = sheet({ title: 'سجل الشغل', compact: true, html: h });
    function refresh() { el._close(); workSheet(orderId); if (route().name === 'home') render(); }
    $('[data-add]', el).onclick = function () { stageSheet(orderId, null, refresh); };
    $$('[data-stage]', el).forEach(function (b) { b.onclick = function () { stageSheet(orderId, b.getAttribute('data-stage'), refresh); }; });
    return el;
  }

  function stageSheet(orderId, stageId, done) {
    var o = L.find(S.state.orders, orderId);
    if (!o) return;
    var g = stageId ? L.find(o.stages || [], stageId) : null, isNew = !g;
    var names = (S.state.settings.stageNames || L.STAGES).slice(), used = {};
    (o.stages || []).forEach(function (x) { used[x.name] = 1; });
    if (g && names.indexOf(g.name) < 0) names.push(g.name);
    var cur = g ? g.name : (names.filter(function (x) { return !used[x]; })[0] || names[0]);
    var before = g ? g.beforeMg : L.lastAfter(o);
    var opts = '<span class="opts">' + names.map(function (x) { return '<label><input type="radio" name="stage" value="' + esc(x) + '"' + (x === cur ? ' checked' : '') + '><span>' + esc(x) + '</span></label>'; }).join('') + '<label><input type="radio" name="stage" value=""><span>غيرها</span></label></span>';
    sheet({
      title: isNew ? 'مرحلة شغل' : 'تعديل المرحلة', focus: isNew ? '[name=loss]' : null,
      html: '<p class="lead"><b>' + esc(o.title) + '</b></p>' + group('المرحلة', opts) +
        '<div data-other hidden>' + field('اسم المرحلة', inText('other', '', 'مثلاً: نقش', 'maxlength="30"')) + '</div>' +
        field('النقص', inNum('loss', 'weight', g ? (wIn(g.lossMg) || '0') : '', 'غم'), 'اكتب النقص مباشرة، أو اكتب الوزن قبل وبعد وهو ينحسب.') +
        '<div class="two">' + field('الوزن قبل', inNum('before', 'weight', before ? wIn(before) : '', 'غم')) + field('الوزن بعد', inNum('after', 'weight', g && g.afterMg ? wIn(g.afterMg) : '', 'غم')) + '</div>' +
        field('ملاحظة (اختياري)', inText('note', g && g.note, '', 'maxlength="120"')) +
        field('التاريخ', inDate('date', g ? g.date : L.todayISO())),
      submit: 'حفظ',
      onOpen: function (el, form) {
        var box = $('[data-other]', el);
        function other() { var show = form.elements.stage.value === ''; box.hidden = !show; if (show) { try { form.elements.other.focus(); } catch (e) {} } }
        $$('input[name=stage]', el).forEach(function (r) { r.addEventListener('change', other); });
        function calc() {
          var b = L.parseWeight(form.elements.before.value), a = L.parseWeight(form.elements.after.value);
          if (b && a && !isNaN(b) && !isNaN(a) && b >= a) form.elements.loss.value = wIn(b - a) || '0';
        }
        form.elements.before.addEventListener('input', calc);
        form.elements.after.addEventListener('input', calc);
        if (!isNew) {
          var del = doc.createElement('button');
          del.type = 'button'; del.className = 'btn big danger'; del.textContent = 'حذف المرحلة';
          del.onclick = function () { L.removeStage(S.state, orderId, stageId, now()); save().then(function () { el._close(); done(); toast('انحذفت المرحلة'); }, function () { el._fail('ما انحفظت. حاول مرة ثانية.'); }); };
          $('.sheet-body', el).appendChild(del);
        }
      },
      onSubmit: function (v, el) {
        var name = v.stage !== '' && v.stage != null ? v.stage : L.clean(v.other, 40);
        if (!name) return 'اكتب اسم المرحلة.';
        var loss = L.parseWeight(v.loss), b = L.parseWeight(v.before), a = L.parseWeight(v.after);
        if ((b !== null && isNaN(b)) || (a !== null && isNaN(a))) return 'الوزن غير صحيح.';
        if (loss !== null && isNaN(loss)) return 'النقص غير صحيح.';
        if (b && a && a > b) return 'الوزن بعد المرحلة أكبر من الوزن قبلها.';
        if (!loss && !(b && a)) return 'اكتب النقص، أو الوزن قبل وبعد.';
        if (loss === null) loss = b - a;
        if (!L.isISO(v.date)) return 'اختر التاريخ.';
        var d = { name: name, lossMg: loss || 0, beforeMg: b || 0, afterMg: a || 0, note: v.note, date: v.date };
        if (isNew) L.addStage(S.state, orderId, d, now()); else L.updateStage(S.state, orderId, stageId, d, now());
        return save().then(function () { el._close(); done(); toast(isNew ? 'تسجلت المرحلة' : 'انحفظ'); });
      }
    });
  }

  function shopSheet() {
    var s = S.state.settings;
    sheet({
      title: 'بيانات المحل بكشف الحساب',
      html: '<p class="lead">تظهر برأس كشف الحساب اللي ترسله للتاجر.</p>' + field('اسم المحل', inText('shopName', s.shopName, '', 'maxlength="60"')) + field('الاسم', inText('shopOwner', s.shopOwner, '', 'maxlength="60"')) +
        field('الهاتف', '<input class="in" name="shopPhone" type="tel" inputmode="tel" dir="ltr" style="text-align:right" value="' + esc(s.shopPhone) + '" maxlength="30">'),
      submit: 'حفظ',
      onSubmit: function (v, el) {
        var cur = S.state.settings;
        cur.shopName = L.clean(v.shopName, 80); cur.shopOwner = L.clean(v.shopOwner, 80); cur.shopPhone = L.clean(L.toLatinDigits(v.shopPhone), 40);
        return save(false).then(function () { el._close(); render(); toast('انحفظ'); });
      }
    });
  }

  /* ---------- المشاركة ---------- */
  function canShareFiles(files) { try { return !!(nav.canShare && nav.share && nav.canShare({ files: files })); } catch (e) { return false; } }
  function download(file) {
    var a = doc.createElement('a'), u = URL.createObjectURL(file);
    a.href = u; a.download = file.name; a.style.display = 'none';
    doc.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 5000);
  }
  /* يرجع وعد: true إذا تمت المشاركة أو التنزيل، false إذا ألغاها المستخدم */
  function shareFiles(files, title) {
    if (canShareFiles(files)) {
      return nav.share({ files: files }).then(function () { return true; }, function (e) {
        if (e && e.name === 'AbortError') return false;
        if (isIOS) { toast('تعذرت المشاركة. اضغط الزر مرة ثانية.'); return false; }
        files.forEach(download); return true;
      });
    }
    files.forEach(download);
    return Promise.resolve(true);
  }

  /* ---------- النسخة الاحتياطية ---------- */
  function cnt2(c) { var e = c.orders + c.moves; return (c.traders ? L.count(c.traders, L.W.traders) : 'بدون تجار') + (e ? ' و' + L.count(e, L.W.entries) : ''); }
  function fmtSize(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
  function backupSheet() {
    var c = L.counts(S.state);
    if (!c.traders) { toast('ماكو بيانات حتى تنحفظ'); return; }
    var el = sheet({
      title: 'حفظ نسخة احتياطية', compact: true,
      html: '<p class="lead" data-info>جاري تجهيز النسخة…</p><button type="button" class="btn big primary" data-go disabled>' + IC.share + 'حفظ الملف</button><p class="f-h">اختر «حفظ في الملفات»، أو أرسل الملف لنفسك بواتساب أو تيليغرام. كل نسخة جديدة تغنيك عن القديمة.</p>'
    });
    S.exportBackup().then(function (bk) {
      var json = JSON.stringify(bk), np = Object.keys(bk.photos).length;
      var file = new File([json], 'دفتر التجار نسخة ' + L.todayISO() + '.json', { type: 'application/json' });
      if (!canShareFiles([file]) && isIOS) file = new File([json], 'دفتر التجار نسخة ' + L.todayISO() + '.txt', { type: 'text/plain' });
      var info = $('[data-info]', el), btn = $('[data-go]', el);
      if (!info) return;
      info.innerHTML = 'النسخة جاهزة: <b>' + L.count(c.traders, L.W.traders) + '</b>' + (c.orders + c.moves ? '، ' + L.count(c.orders + c.moves, L.W.entries) : '') + (np ? '، ' + L.count(np, L.W.photos) : '') + ' (' + n(fmtSize(file.size)) + ').';
      btn.disabled = false;
      btn.onclick = function () {
        shareFiles([file], 'نسخة دفتر التجار').then(function (ok) {
          if (!ok) return;
          S.markBackedUp().then(function () { el._close(); render(); toast('انحفظت النسخة'); });
        });
      };
    }, function () { var info = $('[data-info]', el); if (info) info.textContent = 'تعذر تجهيز النسخة. حاول مرة ثانية.'; });
  }

  function restoreSheet() {
    var el = sheet({
      title: 'استرجاع نسخة', compact: true,
      html: '<p class="lead">الاسترجاع يبدّل البيانات الحالية ببيانات النسخة. البيانات الحالية تبقى محفوظة جوّه باسم «قبل آخر استرجاع» حتى ترجع لها إذا غلطت.</p><input type="file" data-file hidden><button type="button" class="btn big primary" data-pick>اختيار ملف النسخة</button><div data-snaps></div>'
    });
    var file = $('[data-file]', el);
    $('[data-pick]', el).onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var bk;
        try { bk = S.readBackup(String(fr.result)); } catch (e) { el._fail('هذا الملف مو نسخة من دفتر التجار.'); return; }
        var cur = L.counts(S.state);
        confirmSheet({
          title: 'تأكيد الاسترجاع',
          html: 'النسخة مأخوذة يوم <b>' + n(L.fmtDate(L.todayISO(new Date(bk.exportedAt || Date.now())))) + '</b> وبيها <b>' + cnt2(bk.counts) + '</b>.<br>البيانات الحالية: ' + cnt2(cur) + '، وتتبدّل بالنسخة.',
          yes: 'استرجاع', danger: true
        }).then(function (ok) {
          if (!ok) return;
          S.applyBackup(bk).then(function () { closeAllSheets(); replaceTo('#/'); toast('رجعت بيانات النسخة'); }, function () { el._fail('تعذر الاسترجاع. حاول مرة ثانية.'); });
        });
      };
      fr.onerror = function () { el._fail('تعذر قراءة الملف.'); };
      fr.readAsText(f);
      file.value = '';
    };
    S.listSnapshots().then(function (list) {
      var box = $('[data-snaps]', el);
      if (!box || !list.length) return;
      box.innerHTML = '<h3 class="sec" style="padding:22px 0 4px">نسخ تلقائية محفوظة على هذا الموبايل</h3>' + list.map(function (s) {
        var label = s.name === 'pre-restore' ? 'قبل آخر استرجاع' : 'يوم ' + L.fmtDate(s.name);
        return '<button type="button" class="menu-item" data-snap="' + esc(s.key) + '">' + IC.undo + '<span>' + label + '<span class="row-sub">' + cnt2(s) + '</span></span></button>';
      }).join('');
      $$('[data-snap]', box).forEach(function (b) {
        b.onclick = function () {
          confirmSheet({ title: 'استرجاع نسخة تلقائية', html: 'ترجع البيانات مثل ما كانت بهذه النسخة، وتتبدّل البيانات الحالية.', yes: 'استرجاع', danger: true }).then(function (ok) {
            if (!ok) return;
            S.restoreSnapshot(b.getAttribute('data-snap')).then(function () { closeAllSheets(); replaceTo('#/'); toast('رجعت بيانات النسخة'); }, function () { el._fail('تعذر الاسترجاع.'); });
          });
        };
      });
    });
  }

  /* ============================================================
     الأفعال
     ============================================================ */
  var ACT = {
    go: function (b) { go(b.getAttribute('data-to')); },
    back: function (b) { back(b.getAttribute('data-fallback')); },
    tab: function (b) { ui.tab = b.getAttribute('data-tab'); render(); },
    newTrader: function () { traderSheet(null); },
    newOrder: function (b) { orderSheet(null, b.getAttribute('data-trader') || ''); },
    order: function (b) { pendingOrderSheet(b.getAttribute('data-id')); },
    deliver: function (b) { var o = L.find(S.state.orders, b.getAttribute('data-id')); if (o) deliverSheet(o); },
    move: function (b) { moveSheet(b.getAttribute('data-trader'), b.getAttribute('data-kind')); },
    entry: function (b) { entrySheet(b.getAttribute('data-ref'), b.getAttribute('data-id')); },
    photo: function (b) { viewPhoto(b.getAttribute('data-photo-id')); },
    showAll: function (b) { ui.showAll[b.getAttribute('data-id')] = true; render(); },
    work: function (b) { workSheet(b.getAttribute('data-id')); },
    mine: function (b) { ui.mine = b.getAttribute('data-mode'); render(); },
    traderMenu: function (b) {
      var id = b.getAttribute('data-id'), t = L.find(S.state.traders, id);
      if (!t) return;
      menuSheet(t.name, [
        { label: 'تعديل بيانات التاجر', icon: IC.edit, fn: function () { traderSheet(t); } },
        { label: 'كشف حساب', icon: IC.doc, fn: function () { go('#/t/' + id + '/k'); } },
        { label: 'حذف التاجر', icon: IC.trash, danger: true, fn: function () {
          var bal = L.balance(S.state, id);
          confirmSheet({ title: 'حذف ' + t.name + '؟', html: (bal.gold || bal.money ? 'حسابه مو خالص: ' + balText(bal.gold, bal.money) + '.<br>' : '') + 'ينتقل التاجر مع كل توصياته وحركاته لسلة المحذوفات، وتكدر ترجعه منها.', yes: 'حذف', danger: true }).then(function (ok) { if (ok) removeItem('trader', id, 'انحذف التاجر'); });
        } }
      ]);
    },
    range: function (b) {
      ui.range.mode = b.getAttribute('data-mode');
      if (ui.range.mode === 'custom' && !ui.range.from) { var mr = L.monthRange(L.todayISO(), 0); ui.range.from = mr.from; ui.range.to = L.todayISO(); }
      render();
    },
    zoom: function (b) { if ($('img', b)) b.classList.toggle('zoom'); },
    sharePdf: function () { if (ui.st) shareFiles([ui.st.pdf], ui.st.title); },
    shareImg: function () { if (ui.st) shareFiles(ui.st.imgs, ui.st.title); },
    backup: function () { backupSheet(); },
    restore: function () { restoreSheet(); },
    shopInfo: function () { shopSheet(); },
    trashItem: function (b) {
      var type = b.getAttribute('data-type'), id = b.getAttribute('data-id');
      menuSheet('من سلة المحذوفات', [
        { label: 'استرجاع', icon: IC.undo, fn: function () { L.restore(S.state, type, id); save().then(function () { render(); toast('رجع'); }); } },
        { label: 'حذف نهائي', icon: IC.trash, danger: true, fn: function () {
          confirmSheet({ title: 'حذف نهائي؟', html: 'ينحذف من البرنامج تماماً وما ترجع تلقاه بالسلة.', yes: 'حذف نهائي', danger: true }).then(function (ok) {
            if (!ok) return;
            var photos = L.purge(S.state, type, id);
            save().then(function () { photos.forEach(function (p) { S.delPhoto(p); }); render(); toast('انحذف نهائياً'); });
          });
        } }
      ]);
    },
    gateSkip: function () { try { root.sessionStorage.setItem('dt-skip-gate', '1'); } catch (e) {} ui.gate = false; render(); }
  };

  doc.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || b.disabled) return;
    var fn = ACT[b.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(b, e); }
  });
  doc.addEventListener('input', function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-search')) { ui.q = el.value; applySearch(); }
  });
  doc.addEventListener('change', function (e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-range');
    if (!k) return;
    ui.range[k] = el.value;
    var r = route();
    if (r.name === 'statement') prepareStatement(r.id);
  });
  doc.addEventListener('touchstart', function () {}, { passive: true });
  /* منع التكبير بالقرص وبالضغط المزدوج */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { doc.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false }); });
  root.addEventListener('hashchange', function () {
    var h = root.location.hash || '#/';
    if (replacing) { replacing = false; stack[stack.length - 1] = h; }
    else if (stack.length > 1 && stack[stack.length - 2] === h) stack.pop();
    else if (stack[stack.length - 1] !== h) stack.push(h);
    closeAllSheets();
    render();
  });

  /* مساحة الكيبورد حتى ما يغطي آخر النموذج */
  if (root.visualViewport) {
    var vv = root.visualViewport, onVV = function () { var kb = Math.max(0, root.innerHeight - vv.height - vv.offsetTop); doc.documentElement.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); };
    vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV);
  }
  doc.addEventListener('visibilitychange', function () {
    if (doc.visibilityState !== 'visible' || !S.state) return;
    S.reloadIfNewer().then(function (changed) { if (changed && !sheets.length) render(); });
    if (ui.swReg && ui.swReg.update) { try { ui.swReg.update(); } catch (e) {} }
  });

  /* ---------- العمل بدون نت ---------- */
  function registerSW() {
    if (!('serviceWorker' in nav)) return;
    var had = !!nav.serviceWorker.controller;
    nav.serviceWorker.register('sw.js').then(function (reg) { ui.swReg = reg; }, function () {});
    nav.serviceWorker.ready.then(function () {
      ui.offlineReady = true;
      if (route().name === 'settings' && !sheets.length) render();
      var first = false;
      try { first = root.localStorage.getItem('dt-offline-told') !== '1'; if (first) root.localStorage.setItem('dt-offline-told', '1'); } catch (e) {}
      if (first && !ui.gate) toast('البرنامج جاهز يشتغل بدون نت');
    });
    nav.serviceWorker.addEventListener('controllerchange', function () {
      if (!had) { had = true; return; }
      toast('وصل تحديث للبرنامج', { action: 'تحديث', sticky: true, fn: function () { root.location.reload(); } });
    });
  }

  /* ---------- التشغيل ---------- */
  function boot() {
    S.load().then(function () {
      ui.storageWarn = !S.idbOk;
      render();
      S.requestPersist().then(function () { if (route().name === 'settings' && !sheets.length) render(); });
      S.dailySnapshot();
      registerSW();
    }, function () {
      $('#app').innerHTML = '<div class="gate"><h1>تعذر فتح البيانات الآن</h1><p>بياناتك موجودة على الموبايل، بس الخزن ما انفتح هذه المرة. أغلق البرنامج تماماً وافتحه من جديد.</p><div class="warn">لا تحذف أيقونة البرنامج، حتى ما تنحذف البيانات وياها.</div><button class="skip" id="retry">حاول مرة ثانية</button></div>';
      var b = $('#retry'); if (b) b.onclick = function () { root.location.reload(); };
    });
  }
  root.DTUI = { render: render, ui: ui };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof self !== 'undefined' ? self : this);
