/* 服務頁示範：刮刮卡、報價單。全部在瀏覽器裡跑，不送出任何資料 */
(function () {
  'use strict';

  function scratch(root) {
    var canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    var area = root.querySelector('.sc-area'), prize = root.querySelector('[data-prize]');
    var shopIn = root.querySelector('#scShop'), prizeIn = root.querySelector('#scPrize');
    var win = true, drawing = false, last = null, done = false, moves = 0, width = 0;

    function label() {
      root.querySelector('[data-shop]').textContent = shopIn.value.trim() || '你的店名';
      // 沒刮開之前不把結果放進畫面文字，免得報讀軟體先唸出答案
      prize.textContent = done || drawing || moves ? (win ? '恭喜，' + (prizeIn.value.trim() || '獎項') : '謝謝參加') : '';
    }
    function cover() {
      var r = area.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      width = r.width;
      canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#aab4c0'; ctx.fillRect(0, 0, r.width, r.height);
      ctx.fillStyle = '#2b3642'; ctx.font = '700 20px "Tonpair Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('刮這裡', r.width / 2, r.height / 2);
    }
    function reset(first) {
      win = first ? true : Math.random() < 0.5;   // 第一張固定中獎，讓人看到獎項長相
      done = false; moves = 0; last = null; drawing = false;
      area.classList.remove('done'); cover(); label();
    }
    function finish() { done = true; drawing = false; area.classList.add('done'); label(); }
    function cleared() {
      var px = ctx.getImageData(0, 0, canvas.width, canvas.height).data, n = 0, t = 0;
      for (var i = 3; i < px.length; i += 160) { t++; if (px[i] < 40) n++; }
      return n / t;
    }
    function at(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function rub(e) {
      if (!drawing || done) return;
      var p = at(e);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 40; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo((last || p).x, (last || p).y); ctx.lineTo(p.x + 0.1, p.y); ctx.stroke();
      last = p; moves++;
      if (moves % 8 === 0 && cleared() > 0.5) finish();
    }
    canvas.addEventListener('pointerdown', function (e) {
      drawing = true; last = null; label();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器沒有也能刮 */ }
      rub(e);
    });
    canvas.addEventListener('pointermove', rub);
    ['pointerup', 'pointercancel'].forEach(function (n) {
      canvas.addEventListener(n, function () { if (drawing && !done && cleared() > 0.5) finish(); drawing = false; last = null; });
    });
    root.querySelector('[data-again]').addEventListener('click', function () { reset(false); });
    root.querySelector('[data-open]').addEventListener('click', finish);
    shopIn.addEventListener('input', label); prizeIn.addEventListener('input', label);
    window.addEventListener('resize', function () {
      if (!done && Math.abs(area.getBoundingClientRect().width - width) > 1) { moves = 0; cover(); label(); }
    });
    reset(true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!moves && !done) cover(); });
  }

  function quote(root) {
    var q = function (s) { return root.querySelector(s); }, warn = q('[data-warn]'), sheet = q('[data-sheet]');
    var money = function (n) { return n.toLocaleString('zh-TW', { maximumFractionDigits: 2 }); };
    var day = function (add) {
      return new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(Date.now() + add * 864e5));
    };
    // 全形數字與千分位逗號都收；空白回 null，看不懂回 NaN
    var num = function (s) {
      s = s.normalize('NFKC').replace(/[,\s]/g, '');
      return s === '' ? null : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
    };
    function draw() {
      var miss = [], sub = 0, body = q('[data-rows]'), used = 0;
      var from = q('#qFrom').value.trim(), to = q('#qTo').value.trim();
      if (!from) miss.push('公司或店名');
      if (!to) miss.push('客戶名稱');
      q('[data-from]').textContent = from || '（未填）'; q('[data-to]').textContent = to || '（未填）';
      body.textContent = '';
      root.querySelectorAll('.q-row').forEach(function (row, i) {
        var f = row.querySelectorAll('input'), name = f[0].value.trim(), n = num(f[1].value), p = num(f[2].value);
        if (!name && n === null && p === null) return;
        used++;
        if (!name) miss.push('第 ' + (i + 1) + ' 項品項');
        if (n === null || isNaN(n)) miss.push('第 ' + (i + 1) + ' 項數量');
        if (p === null || isNaN(p)) miss.push('第 ' + (i + 1) + ' 項單價');
        var ok = n !== null && p !== null && !isNaN(n) && !isNaN(p), sum = ok ? Math.round(n * p) : 0, tr = document.createElement('tr');
        sub += sum;
        [name || '（未填）', n === null || isNaN(n) ? '？' : money(n), p === null || isNaN(p) ? '？' : money(p), ok ? money(sum) : '？'].forEach(function (t) {
          var td = document.createElement('td'); td.textContent = t; tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      if (!used) miss.push('至少一個品項');
      var tax = Math.round(sub * 0.05);
      q('[data-sub]').textContent = money(sub); q('[data-tax]').textContent = money(tax);
      q('[data-total]').textContent = 'NT$' + money(sub + tax);
      q('[data-date]').textContent = day(0); q('[data-until]').textContent = day(14);
      warn.textContent = miss.length ? '還沒填好：' + miss.join('、') : '';
      return !miss.length;
    }
    root.addEventListener('input', draw);
    q('[data-print]').addEventListener('click', function () {
      if (!draw()) { warn.scrollIntoView({ block: 'center' }); return; }
      var copy = sheet.cloneNode(true), html = document.documentElement;
      copy.id = 'qPrint'; document.body.appendChild(copy); html.classList.add('q-print');
      window.addEventListener('afterprint', function () { copy.remove(); html.classList.remove('q-print'); }, { once: true });
      window.print();
    });
    draw();
  }

  var s = document.getElementById('scratchDemo'), d = document.getElementById('quoteDemo');
  if (s) scratch(s);
  if (d) quote(d);
})();
