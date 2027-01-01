/* 技能庫 /skills/：輪播、搜尋、上鎖內容、複製提示詞（2027-01-01）。改檔要升 _build/build_skills.py 的 JS_V */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* 無痕視窗 */ } } };

  function banner(ban) {
    var slides = $$('.sk-slide', ban), dots = $('.sk-dots', ban), play = $('.sk-play', ban), cur = 0, timer = null;
    dots.innerHTML = slides.map(function () { return '<i></i>'; }).join('');
    function show(n) {
      cur = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('on', i === cur); s.inert = i !== cur; });
      $$('i', dots).forEach(function (d, i) { d.classList.toggle('on', i === cur); });
    }
    function run(on) {
      clearInterval(timer);
      timer = on ? setInterval(function () { if (!document.hidden && !ban.matches(':hover, :focus-within')) show(cur + 1); }, 6000) : null;
      play.textContent = on ? '暫停' : '播放';
      play.setAttribute('aria-pressed', String(!on));
    }
    $$('[data-d]', ban).forEach(function (b) { b.addEventListener('click', function () { show(cur + Number(b.dataset.d)); run(false); }); });
    play.addEventListener('click', function () { run(!timer); });
    show(0);
    run(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function search(form) {
    var q = $('input', form), cards = $$('.sk-sec .sk-card'), count = $('.sk-count'), empty = $('.sk-empty');
    function apply() {
      var words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      cards.forEach(function (c) {
        var hit = words.every(function (w) { return c.dataset.t.indexOf(w) > -1; });
        c.hidden = !hit; if (hit) n++;
      });
      $$('.sk-sec').forEach(function (s) { s.hidden = !$('.sk-card:not([hidden])', s); });
      document.body.classList.toggle('sk-searching', words.length > 0);
      count.hidden = !words.length;
      count.textContent = words.length ? '找到 ' + n + ' 篇' : '';
      empty.hidden = n > 0;
    }
    q.addEventListener('input', apply);
    form.addEventListener('submit', function (e) { e.preventDefault(); apply(); $('.sk-main').scrollIntoView(); });
    // 搜尋中點目錄：先清掉搜尋，不然要去的那一區是隱藏的
    $$('.sk-chips a').forEach(function (a) { a.addEventListener('click', function () { if (q.value) { q.value = ''; apply(); } }); });
    if (q.value) apply();
  }

  var ERR = { wrong: '密碼不對。密碼每個月會換，請確認是這個月的。', too_many: '試太多次了，請十五分鐘後再試。',
    not_configured: '這一段暫時打不開，請用 LINE 跟我們說。' };
  function lock(box) {
    var form = $('.sk-form', box), err = $('.sk-err', box), full = $('.sk-full', box), btn = $('button', form);
    function load(moveFocus) {
      return fetch('/api/skills?id=' + encodeURIComponent(box.dataset.slug), { credentials: 'same-origin' }).then(function (r) {
        if (r.status === 401) { store.set('tp-skills', null); return false; }
        if (!r.ok) throw new Error(r.status);
        return r.json().then(function (d) {
          full.innerHTML = d.html;   // 內容由我們自己的產生器跳脫過
          full.hidden = false;
          $('.sk-lock-box', box).hidden = true;
          if (moveFocus) { full.tabIndex = -1; full.focus({ preventScroll: true }); full.scrollIntoView(); }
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
          store.set('tp-skills', '1');
          return load(true).then(function (ok) { if (!ok) err.textContent = '瀏覽器擋住了登入紀錄，請允許這個網站的 Cookie 再試一次。'; });
        })
        .catch(function () { err.textContent = '連線失敗，請檢查網路後再試一次。'; })
        .then(function () { btn.disabled = false; btn.textContent = '打開'; });
    });
    if (store.get('tp-skills')) load(false).catch(function () { /* 留著密碼框 */ });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.sk-copy');
    if (!b) return;
    var pre = $('pre', b.closest('figure'));
    function done(t) { b.textContent = t; setTimeout(function () { b.textContent = '複製'; }, 1800); }
    function pick() { var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); done('已選取，請按複製'); }
    if (navigator.clipboard) navigator.clipboard.writeText(pre.textContent).then(function () { done('已複製'); }, pick); else pick();
  });

  if ($('.sk-ban')) banner($('.sk-ban'));
  if ($('.sk-search')) search($('.sk-search'));
  if ($('.sk-lock')) lock($('.sk-lock'));
})();
