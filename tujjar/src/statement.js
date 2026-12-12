/* دفتر التجار — رسم كشف الحساب كصفحات (صور) وتجميعها بملف PDF */
(function (root) {
  'use strict';
  var L = root.DT;
  var W = 794, H = 1123, SC = 2, MX = 44, MT = 42, MB = 44;
  var FF = '"Plex Arabic", system-ui, -apple-system, sans-serif';
  var C = { ink: '#14201A', ink2: '#5A665E', rule: '#C9D0C5', soft: '#EEF2EC', gold: '#7A5C0C', tray: '#0F2B23', line: '#B8962E', on: '#A8392A', fr: '#1F6B4A' };
  /* الأعمدة من اليمين لليسار */
  var COLS = [['date', 66], ['desc', 176], ['gOn', 62], ['gFor', 62], ['mOn', 78], ['mFor', 78], ['bG', 84], ['bM', 100]];
  var X = {};
  (function () { var r = W - MX; COLS.forEach(function (c) { X[c[0]] = { r: r, l: r - c[1], w: c[1], c: r - c[1] / 2 }; r -= c[1]; }); })();
  var ROW = 27, ROW2 = 41, HEAD = 46;

  function ensureFonts() {
    if (!root.document.fonts || !root.document.fonts.load) return Promise.resolve();
    return Promise.all([400, 500, 600, 700].map(function (w) { return root.document.fonts.load(w + ' 12px "Plex Arabic"', 'اب 12'); })).then(function () {}, function () {});
  }
  function page() {
    var c = root.document.createElement('canvas');
    c.width = W * SC; c.height = H * SC;
    var x = c.getContext('2d');
    x.scale(SC, SC);
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    x.textBaseline = 'alphabetic';
    return { c: c, x: x };
  }
  function font(x, w, s) { x.font = w + ' ' + s + 'px ' + FF; }
  function t(x, s, px, y, o) {
    o = o || {};
    font(x, o.w || 400, o.s || 11);
    x.fillStyle = o.c || C.ink;
    x.textAlign = o.a || 'right';
    x.direction = o.dir || 'rtl';
    x.fillText(s, px, y);
  }
  function num(x, s, px, y, o) { o = o || {}; o.dir = 'ltr'; o.a = o.a || 'right'; t(x, s, px, y, o); }
  function hline(x, x1, x2, y, color, lw) { x.strokeStyle = color || C.rule; x.lineWidth = lw || 1; x.beginPath(); x.moveTo(x1, y + 0.5); x.lineTo(x2, y + 0.5); x.stroke(); }
  function wrap(x, text, maxW, maxLines) {
    var words = String(text).split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var tr = cur ? cur + ' ' + w : w;
      if (x.measureText(tr).width <= maxW || !cur) cur = tr; else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    var cut = lines.length > maxLines;
    if (cut) lines = lines.slice(0, maxLines);
    lines = lines.map(function (ln, i) {
      var need = (cut && i === lines.length - 1) || x.measureText(ln).width > maxW;
      if (!need) return ln;
      var s = ln;
      while (s.length > 1 && x.measureText(s + '…').width > maxW) s = s.slice(0, -1);
      return s + '…';
    });
    return lines;
  }
  function balCell(x, col, v, fmt, y, bold) {
    if (!v) { t(x, 'خالص', X[col].c, y, { a: 'center', s: 10.5, c: C.ink2 }); return; }
    num(x, fmt(Math.abs(v)), X[col].r - 7, y, { s: 11, w: bold ? 600 : 500, c: col === 'bG' ? C.gold : C.ink });
    t(x, v > 0 ? 'عليه' : 'له', X[col].l + 6, y, { a: 'left', s: 9.5, w: 500, c: v > 0 ? C.on : C.fr });
  }

  function drawTop(x, d) {
    var R = W - MX, Lx = MX, y = MT;
    t(x, d.shop.name || 'كشف حساب', R, y + 24, { w: 700, s: 22 });
    var yy = y + 44;
    if (d.shop.owner) { t(x, d.shop.owner, R, yy, { s: 12, c: C.ink2 }); yy += 17; }
    if (d.shop.phone) { t(x, 'هاتف: ' + d.shop.phone, R, yy, { s: 12, c: C.ink2 }); }
    t(x, 'كشف حساب', Lx, y + 26, { w: 700, s: 26, a: 'left', c: C.tray });
    t(x, 'تاريخ الإصدار: ' + L.fmtDate(d.issued), Lx, y + 46, { s: 12, a: 'left', c: C.ink2 });
    hline(x, Lx, R, y + 84, C.line, 2);
    t(x, 'التاجر: ' + d.trader, R, y + 114, { w: 600, s: 16 });
    var per = d.from || d.to ? ('الفترة: ' + (d.from ? 'من ' + L.fmtDate(d.from) + ' ' : '') + (d.to ? 'إلى ' + L.fmtDate(d.to) : '')) : 'الفترة: كل الحركات';
    t(x, per, Lx, y + 113, { s: 12, a: 'left', c: C.ink2 });
    /* خانتا الرصيد */
    var bw = (R - Lx - 12) / 2, by = y + 130, bh = 62;
    [['رصيد الذهب', d.closing.gold, L.fmtWeight, 'غم', C.gold, R], ['رصيد الأجور', d.closing.money, L.fmtMoney, 'د.ع', C.ink, R - bw - 12]].forEach(function (b) {
      var xr = b[5], xl = xr - bw;
      x.fillStyle = C.soft; x.fillRect(xl, by, bw, bh);
      t(x, b[0], xr - 14, by + 22, { s: 11.5, c: C.ink2 });
      if (!b[1]) { t(x, 'خالص', xr - 14, by + 48, { w: 700, s: 19, c: C.ink }); return; }
      var txt = b[2](Math.abs(b[1])) + ' ' + b[3];
      t(x, txt, xr - 14, by + 48, { w: 700, s: 20, c: b[4] });
      t(x, b[1] > 0 ? 'عليه' : 'له', xl + 14, by + 48, { w: 600, s: 14, a: 'left', c: b[1] > 0 ? C.on : C.fr });
    });
    return by + bh + 18;
  }
  function drawSmallTop(x, d) {
    var R = W - MX, Lx = MX, y = MT;
    t(x, 'كشف حساب: ' + d.trader, R, y + 16, { w: 600, s: 14 });
    t(x, d.shop.name || '', Lx, y + 16, { s: 12, a: 'left', c: C.ink2 });
    hline(x, Lx, R, y + 28, C.line, 1.5);
    return y + 42;
  }
  function drawHead(x, y) {
    var R = W - MX, Lx = MX;
    x.fillStyle = C.soft; x.fillRect(Lx, y, R - Lx, HEAD);
    var o1 = { a: 'center', w: 600, s: 11 }, o2 = { a: 'center', w: 500, s: 10.5, c: C.ink2 };
    t(x, 'التاريخ', X.date.c, y + 28, o1);
    t(x, 'البيان', X.desc.c, y + 28, o1);
    t(x, 'الذهب (غم)', (X.gOn.r + X.gFor.l) / 2, y + 18, o1);
    t(x, 'الأجور (د.ع)', (X.mOn.r + X.mFor.l) / 2, y + 18, o1);
    t(x, 'الرصيد', (X.bG.r + X.bM.l) / 2, y + 18, o1);
    t(x, 'عليه', X.gOn.c, y + 37, o2); t(x, 'له', X.gFor.c, y + 37, o2);
    t(x, 'عليه', X.mOn.c, y + 37, o2); t(x, 'له', X.mFor.c, y + 37, o2);
    t(x, 'ذهب', X.bG.c, y + 37, o2); t(x, 'أجور', X.bM.c, y + 37, o2);
    hline(x, Lx, R, y + HEAD, C.ink2, 1);
    return y + HEAD;
  }
  function drawRow(x, r, y) {
    var base = y + 18;
    if (r.special) {
      if (r.special === 'total') { x.fillStyle = C.soft; x.fillRect(MX, y, W - 2 * MX, r.h); }
      t(x, r.label, X.desc.r - 6, base, { w: 600, s: 11 });
      if (r.special === 'total') {
        if (r.sums.goldOn) num(x, L.fmtWeight(r.sums.goldOn), X.gOn.r - 7, base, { w: 600, c: C.gold });
        if (r.sums.goldFor) num(x, L.fmtWeight(r.sums.goldFor), X.gFor.r - 7, base, { w: 600, c: C.gold });
        if (r.sums.moneyOn) num(x, L.fmtMoney(r.sums.moneyOn), X.mOn.r - 7, base, { w: 600 });
        if (r.sums.moneyFor) num(x, L.fmtMoney(r.sums.moneyFor), X.mFor.r - 7, base, { w: 600 });
      }
      balCell(x, 'bG', r.balGold, L.fmtWeight, base, true);
      balCell(x, 'bM', r.balMoney, L.fmtMoney, base, true);
      hline(x, MX, W - MX, y + r.h, r.special === 'total' ? C.ink2 : C.rule, 1);
      return;
    }
    num(x, L.fmtDate(r.date), X.date.c, base, { a: 'center', s: 10.5, c: C.ink2 });
    r.lines.forEach(function (ln, i) { t(x, ln, X.desc.r - 6, base + i * 14, { s: 11 }); });
    if (r.gold > 0) num(x, L.fmtWeight(r.gold), X.gOn.r - 7, base, { c: C.gold, w: 500 });
    if (r.gold < 0) num(x, L.fmtWeight(-r.gold), X.gFor.r - 7, base, { c: C.gold, w: 500 });
    if (r.money > 0) num(x, L.fmtMoney(r.money), X.mOn.r - 7, base, { w: 500 });
    if (r.money < 0) num(x, L.fmtMoney(-r.money), X.mFor.r - 7, base, { w: 500 });
    balCell(x, 'bG', r.balGold, L.fmtWeight, base);
    balCell(x, 'bM', r.balMoney, L.fmtMoney, base);
    hline(x, MX, W - MX, y + r.h, C.rule, 1);
  }
  function drawFoot(x, d, n, total) {
    var y = H - MB;
    hline(x, MX, W - MX, y, C.rule, 1);
    t(x, 'صفحة ' + n + ' من ' + total, MX, y + 18, { a: 'left', s: 10, c: C.ink2 });
    t(x, '«عليه»: مطلوب من التاجر. «له»: مطلوب للتاجر.', W - MX, y + 18, { s: 10, c: C.ink2 });
  }

  /* يرسم الكشف ويرجع الصفحات كلوحات رسم */
  function render(d) {
    return ensureFonts().then(function () {
      var probe = page().x;
      font(probe, 400, 11);
      var rows = [];
      if (d.from) rows.push({ special: 'open', label: 'رصيد أول الفترة', balGold: d.opening.gold, balMoney: d.opening.money, h: ROW });
      d.rows.forEach(function (r) {
        var lines = wrap(probe, L.describeFormal(r), X.desc.w - 12, 2);
        rows.push({ date: r.date, lines: lines, gold: r.gold, money: r.money, balGold: r.balGold, balMoney: r.balMoney, h: lines.length > 1 ? ROW2 : ROW });
      });
      rows.push({ special: 'total', label: d.from || d.to ? 'مجموع الفترة' : 'المجموع', sums: d.sums, balGold: d.closing.gold, balMoney: d.closing.money, h: ROW + 2 });
      var limit = H - MB - 10;
      /* توزيع الصفوف على الصفحات */
      var pagesRows = [[]], y = 0, first = true;
      function startY() { return (first ? MT + 210 : MT + 42) + HEAD; }
      y = startY();
      rows.forEach(function (r) {
        if (y + r.h > limit) { pagesRows.push([]); first = false; y = startY(); }
        pagesRows[pagesRows.length - 1].push(r);
        y += r.h;
      });
      var out = [];
      pagesRows.forEach(function (pr, i) {
        var p = page(), x = p.x;
        var yy = i === 0 ? drawTop(x, d) : drawSmallTop(x, d);
        yy = drawHead(x, yy);
        pr.forEach(function (r) { drawRow(x, r, yy); yy += r.h; });
        if (!d.rows.length && i === 0) t(x, 'لا توجد حركات في هذه الفترة', W / 2, yy + 40, { a: 'center', s: 13, c: C.ink2 });
        drawFoot(x, d, i + 1, pagesRows.length);
        out.push(p.c);
      });
      return out;
    });
  }

  function toJpeg(canvas) {
    return new Promise(function (res, rej) {
      if (canvas.toBlob) canvas.toBlob(function (b) { if (b) res(b); else rej(new Error('no-blob')); }, 'image/jpeg', 0.92);
      else rej(new Error('no-toBlob'));
    });
  }
  function toBuf(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error); }; fr.readAsArrayBuffer(blob); });
  }
  /* ملف PDF بسيط: كل صفحة صورة JPEG بحجم A4 */
  function buildPdf(imgs) {
    var enc = new TextEncoder(), parts = [], offs = [], pos = 0;
    function push(v) { var b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); pos += b.length; }
    function obj(n, body) { offs[n] = pos; push(n + ' 0 obj\n' + body + '\nendobj\n'); }
    push('%PDF-1.4\n%âãÏÓ\n');
    var n = imgs.length, kids = [];
    for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    imgs.forEach(function (im, i) {
      var p = 3 + i * 3, content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      obj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
      obj(p + 1, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
      offs[p + 2] = pos;
      push((p + 2) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n');
      push(im.bytes);
      push('\nendstream\nendobj\n');
    });
    var total = 3 + n * 3, xref = pos, s = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var k = 1; k < total; k++) s += ('0000000000' + offs[k]).slice(-10) + ' 00000 n \n';
    s += 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    push(s);
    return new Blob(parts, { type: 'application/pdf' });
  }

  /* يجهز كل شي للمشاركة: صور الصفحات + ملف PDF */
  function build(d) {
    return render(d).then(function (canvases) {
      return Promise.all(canvases.map(toJpeg)).then(function (blobs) {
        return Promise.all(blobs.map(toBuf)).then(function (bufs) {
          var imgs = bufs.map(function (b, i) { return { bytes: new Uint8Array(b), w: canvases[i].width, h: canvases[i].height }; });
          var pdf = buildPdf(imgs);
          canvases.forEach(function (c) { c.width = 1; c.height = 1; });
          return { jpegs: blobs, pdf: pdf, pages: blobs.length };
        });
      });
    });
  }

  root.Statement = { build: build, render: render, buildPdf: buildPdf };
})(typeof self !== 'undefined' ? self : this);
