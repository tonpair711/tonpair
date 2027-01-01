/* 技能庫 /skills/：唱片架、封面牆篩選、密碼、複製提示詞（2027-01-01 第二版）。改檔要升 _build/build_skills.py 的 JS_V */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* 無痕視窗 */ } } };

  /* ---------- 唱片架：pos 是目前翻到第幾張（可以是小數），其他位置都從它算 ---------- */
  function rack(stage) {
    var box = $('.sk-rack', stage), items = $$('li', box), now = $('.sk-now', stage), last = items.length - 1;
    var pos = 0, goal = 0, raf = 0, act = -1, drag = null, moved = false;
    stage.classList.add('on');
    function draw() {
      items.forEach(function (li, i) {
        var d = i - pos, t;
        if (d < 0) t = 'perspective(1500px) translate3d(' + d * 115 + '%,0,' + d * 60 + 'px) rotateY(' + Math.max(d, -1) * -38 + 'deg)';
        else { var k = Math.min(d, 1); t = 'perspective(1500px) translate3d(' + (k * 86 + Math.max(d - 1, 0) * 27) + '%,0,' + (-k * 300 - Math.max(d - 1, 0) * 110) + 'px) rotateY(' + -k * 52 + 'deg)'; }
        li.style.transform = t;
        li.style.opacity = d < -0.15 ? Math.max(0, 1 + (d + 0.15) * 1.6) : 1;
        li.style.visibility = d < -0.8 || d > 7 ? 'hidden' : 'visible';
        li.style.zIndex = 100 - Math.round(Math.abs(d) * 10);
      });
      var n = Math.max(0, Math.min(last, Math.round(pos)));
      if (n === act) return;
      act = n;
      items.forEach(function (li, i) {
        li.classList.toggle('on', i === n);
        var a = $('a', li); a.tabIndex = i === n ? 0 : -1;
        if (i === n) li.removeAttribute('aria-hidden'); else li.setAttribute('aria-hidden', 'true');
      });
      var cur = items[n];
      stage.style.setProperty('--c', cur.style.getPropertyValue('--c'));
      stage.style.setProperty('--ink', cur.style.getPropertyValue('--ink'));
      $('b', now).textContent = cur.dataset.title;
      $('span', now).textContent = cur.dataset.free === '1' ? '整篇免費' : '要密碼';
      $('[data-d="-1"]', now).disabled = n === 0;
      $('[data-d="1"]', now).disabled = n === last;
    }
    function tick() {
      pos += (goal - pos) * 0.13;
      if (Math.abs(goal - pos) < 0.002) { pos = goal; raf = 0; } else raf = requestAnimationFrame(tick);
      draw();
    }
    function to(n) {
      goal = Math.max(0, Math.min(last, n));
      if (calm) { pos = goal; draw(); } else if (!raf) raf = requestAnimationFrame(tick);
    }
    $$('button', now).forEach(function (b) { b.addEventListener('click', function () { to(Math.round(goal) + Number(b.dataset.d)); }); });
    box.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); to(Math.round(goal) + d); setTimeout(function () { var a = $('a', items[Math.round(goal)]); a.tabIndex = 0; a.focus({ preventScroll: true }); }, calm ? 0 : 350); }
    });
    box.addEventListener('dragstart', function (e) { e.preventDefault(); });
    box.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, from: goal }; moved = false; });
    addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 8) moved = true;
      if (moved) to(drag.from - dx / (items[0].offsetWidth * 0.55));
    });
    function drop() { if (drag && moved) to(Math.round(goal)); drag = null; }
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    box.addEventListener('click', function (e) {
      var li = e.target.closest('li'); if (!li) return;
      var n = items.indexOf(li);
      if (moved || n !== act) { e.preventDefault(); e.stopPropagation(); if (!moved) to(n); moved = false; }
    }, true);
    // 觸控板左右滑
    var wheel = 0;
    box.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); wheel += e.deltaX;
      if (Math.abs(wheel) > 60) { to(Math.round(goal) + (wheel > 0 ? 1 : -1)); wheel = 0; }
    }, { passive: false });
    // 進場：從第五張一路翻回第一張，只演一次
    if (!calm) { pos = 5; draw(); setTimeout(function () { to(0); }, 250); } else draw();
  }

  /* ---------- 封面牆 ---------- */
  function wall(sec) {
    var q = $('#skQ'), tiles = $$('.sk-tile:not(.sk-tile-pw)', sec), chips = $$('.sk-chips button', sec), pw = $('.sk-tile-pw', sec);
    var cat = new URLSearchParams(location.search).get('c') || '';
    if (!chips.some(function (b) { return b.dataset.f === cat; })) cat = '';
    function set() {
      var words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      tiles.forEach(function (t) {
        var hit = (!cat || t.dataset.c === cat) && words.every(function (w) { return t.dataset.t.indexOf(w) > -1; });
        t.hidden = !hit; if (hit) n++;
      });
      pw.hidden = !!(cat || words.length);
      chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === cat)); });
      $('.sk-count', sec).textContent = '顯示 ' + n + ' 招';
      $('.sk-empty', sec).hidden = n > 0;
    }
    chips.forEach(function (b) { b.addEventListener('click', function () {
      cat = b.dataset.f;
      if (document.startViewTransition && !calm) document.startViewTransition(set); else set();
    }); });
    q.addEventListener('input', set);
    $('.sk-search', sec).addEventListener('submit', function (e) { e.preventDefault(); });
    if (cat || q.value) set();
  }

  /* ---------- 密碼 ---------- */
  var ERR = { wrong: '密碼不對。密碼每個月會換，請確認是這個月的。', too_many: '試太多次了，請十五分鐘後再試。',
    not_configured: '現在打不開，請用 LINE 跟我們說。' };
  function opened() { document.documentElement.classList.add('sk-unlocked'); store.set('tp-skills', '1'); }
  function gate(box) {
    var slug = box.dataset.slug, form = $('.sk-form', box), err = $('.sk-err', box), btn = $('button', form), full = $('.sk-read', box);
    function load(byHand) {
      return fetch('/api/skills' + (slug ? '?id=' + encodeURIComponent(slug) : ''), { credentials: 'same-origin' }).then(function (r) {
        if (r.status === 401) { store.set('tp-skills', null); document.documentElement.classList.remove('sk-unlocked'); return false; }
        if (!r.ok) throw new Error(r.status);
        return r.json().then(function (d) {
          opened();
          if (!slug) { form.hidden = true; $('.sk-ask', box).hidden = true; $('.sk-done', box).hidden = false; return true; }
          full.innerHTML = d.html;   // 內容由我們自己的產生器跳脫過
          $('.sk-gate-in', box).hidden = true; full.hidden = false;
          document.dispatchEvent(new Event('sk:open'));
          if (byHand) { full.tabIndex = -1; full.focus({ preventScroll: true }); full.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }
          return true;
        });
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = ''; btn.disabled = true; btn.textContent = '確認中';
      fetch('/api/skills', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: form.password.value }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) { err.textContent = ERR[d.error] || '沒有打開，請再試一次。'; form.password.select(); return; }
          return load(true).then(function (ok) { if (!ok) err.textContent = '瀏覽器擋住了登入紀錄，請允許這個網站的 Cookie 再試一次。'; });
        })
        .catch(function () { err.textContent = '連線失敗，請檢查網路後再試一次。'; })
        .then(function () { btn.disabled = false; btn.textContent = '打開'; });
    });
    if (store.get('tp-skills')) load(false).catch(function () { /* 留著密碼框 */ });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.sk-copy');
    if (b) {
      var pre = $('pre', b.closest('figure'));
      var done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = '複製'; }, 1800); };
      var pick = function () { var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); done('已選取，請按複製'); };
      if (navigator.clipboard) navigator.clipboard.writeText(pre.textContent).then(function () { done('已複製'); }, pick); else pick();
      return;
    }
    // 點封面換頁時，那張封面直接放大成內頁的大圖（瀏覽器有支援才會演）
    var a = e.target.closest && e.target.closest('.sk a[href]');
    var img = a && !e.defaultPrevented && $('img', a);
    if (img) { $$('.sk img').forEach(function (i) { i.style.viewTransitionName = 'none'; }); img.style.viewTransitionName = 'sk-cover'; }
  });
  addEventListener('pageshow', function (e) { if (e.persisted) $$('.sk img').forEach(function (i) { i.style.viewTransitionName = ''; }); });

  if (store.get('tp-skills')) document.documentElement.classList.add('sk-unlocked');
  if ($('.sk-stage')) rack($('.sk-stage'));
  if ($('.sk-all')) wall($('.sk-all'));
  if ($('.sk-gate')) gate($('.sk-gate'));
})();
