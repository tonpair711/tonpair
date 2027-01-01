/* 技能庫試算工具（2027-01-01）。欄位 id 對應 _build/skills_tools.py；計算全在瀏覽器，不送出任何資料 */
(function (root) {
  'use strict';
  var n0 = function (x) { return Math.round(x).toLocaleString('zh-TW'); };
  var money = function (x) { return (x < 0 ? '−' : '') + 'NT$' + n0(Math.abs(x)); };
  var up = function (x) { return Math.ceil(x - 1e-9).toLocaleString('zh-TW'); };   // 人數、單數一律進位
  var bad = function (msg) { return { error: msg }; };

  // 每支回傳 { main:[標題, 數字], rows:[[名稱, 數字]], say: 一句話 } 或 { error }
  var calc = {
    breakeven: function (v) {
      var fixed = v.be_rent + v.be_staff + v.be_owner + v.be_other, c = v.be_cost / 100, f = v.be_fee / 100, d = v.be_disc / 100;
      if (!(v.be_ticket > 0) || !(v.be_days > 0)) return bad('客單價和營業天數要大於 0。');
      if (c + f >= 1) return bad('進貨成本加手續費已經超過售價，賣越多賠越多，請先調整售價或成本。');
      var rev = fixed / (1 - c - f), daily = rev / v.be_days / v.be_ticket;
      var out = { main: ['每天至少要', up(daily) + ' 位客人'], rows: [['每月固定支出', money(fixed)], ['每月兩平營業額', money(rev)], ['每天兩平營業額', money(rev / v.be_days)]] };
      if (d > 0 && d < 1) {
        var left = 1 - f - c / (1 - d);
        if (left <= 0) { out.say = '打這個折扣後，每賣一份都在賠，來再多客人也補不回來。'; return out; }
        var dd = fixed / left / v.be_days / (v.be_ticket * (1 - d));
        out.rows.push(['打折後每天要', up(dd) + ' 位客人']);
        out.say = '降價 ' + v.be_disc + '％，每天要多 ' + up(Math.ceil(dd - 1e-9) - Math.ceil(daily - 1e-9)) + ' 位客人才打平。';
      } else if (d >= 1) return bad('折扣要小於 100％。');
      return out;
    },
    delivery: function (v) {
      var f = v.dv_fee / 100;
      if (f >= 1) return bad('平台抽成要小於 100％。');
      var store = v.dv_price - v.dv_cost, same = v.dv_price * (1 - f) - v.dv_cost - v.dv_pack, price = (v.dv_price + v.dv_pack) / (1 - f);
      return { main: ['外送要賣', 'NT$' + up(price)], rows: [['店內每份剩下', money(store)], ['同價上架每份剩下', money(same)], ['要調高', v.dv_price > 0 ? Math.round((price / v.dv_price - 1) * 100) + '％' : '無法計算']],
        say: same < 0 ? '跟店內同價上架，每賣一份會賠 ' + money(-same) + '。' : '跟店內同價上架，每份少賺 ' + money(store - same) + '。' };
    },
    roas: function (v) {
      if (!(v.ro_price > 0)) return bad('售價要大於 0。');
      var left = v.ro_price * (1 - v.ro_fee / 100) - v.ro_cost - v.ro_ship;
      if (left <= 0) return bad('扣掉成本後每單已經沒有剩，任何廣告都會賠，請先調整售價或成本。');
      var line = v.ro_price / left, out = { main: ['損益兩平 ROAS', (Math.ceil(line * 100 - 1e-9) / 100).toFixed(2)], rows: [['每單最多能花的廣告費', money(left)]] };
      if (v.ro_spend > 0) {
        var real = v.ro_rev / v.ro_spend, profit = v.ro_rev * left / v.ro_price - v.ro_spend;
        out.rows.push(['你現在的 ROAS', real.toFixed(2)], ['扣掉廣告費後', money(profit)]);
        out.say = Math.abs(profit) < 0.5 ? '目前剛好打平，還沒扣人事和房租。' : profit > 0 ? '廣告帶回的錢有多出來，還沒扣人事和房租。' : '目前廣告是賠的，先查商品頁和成本，再決定要不要關。';
      }
      return out;
    },
    target: function (v) {
      if (!(v.tg_margin > 0) || v.tg_margin > 100) return bad('毛利率要在 1 到 100 之間。');
      if (!(v.tg_ticket > 0) || !(v.tg_days > 0)) return bad('每單金額和營業天數要大於 0。');
      if (!(v.tg_conv > 0) || v.tg_conv > 100) return bad('成交比例要在 1 到 100 之間。');
      var rev = (v.tg_profit + v.tg_fixed) / (v.tg_margin / 100), orders = rev / v.tg_ticket, ask = orders / (v.tg_conv / 100);
      return { main: ['每天要成交', up(orders / v.tg_days) + ' 單'], rows: [['這個月營業額', money(rev)], ['這個月單數', up(orders) + ' 單'], ['每天要有人詢問', up(ask / v.tg_days) + ' 位']],
        say: '只把每單金額拉高一成，每天就變成 ' + up(orders / 1.1 / v.tg_days) + ' 單。' };
    },
    opening: function (v) {
      var month = v.op_rent + v.op_month, keep = month * v.op_keep, start = v.op_rent * (1 + v.op_dep), left = v.op_total - start - v.op_equip - v.op_pre - keep;
      var rows = [['第一個月租金與押金', money(start)], ['週轉金', money(keep)], ['設備與開幕前支出', money(v.op_equip + v.op_pre)]];
      if (left <= 0) return { main: ['還差', money(-left)], rows: rows, say: '照這個計畫沒有裝潢預算。先看租金、設備和週轉月數能調哪一個。' };
      rows.push(['其中先留一成五預備', money(left * 0.15)]);
      return { main: ['裝潢先抓', money(left * 0.85)], rows: rows, say: '跟設計師談的時候，先講 ' + money(left * 0.85) + '，預備金不要先說出去。' };
    }
  };
  if (typeof module !== 'undefined') { module.exports = calc; return; }

  // 試算表單要解鎖後才出現。解鎖可能比這支檔案下載完還早，所以通知時做一次、載入完也做一次
  function init() { Array.prototype.forEach.call(document.querySelectorAll('.sk-tool'), function (form) {
    if (form.dataset.ready) return;
    form.dataset.ready = '1';
    var out = form.querySelector('.sk-out');
    function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
    function run() {
      var v = {}, miss = null;
      Array.prototype.forEach.call(form.elements, function (i) {
        if (!i.name) return;
        v[i.name] = i.valueAsNumber;
        if (!(v[i.name] >= 0) && !miss) miss = form.querySelector('label[for="' + i.id + '"]').textContent;
      });
      var r = miss ? bad('請填「' + miss + '」，沒有就填 0。') : calc[form.dataset.tool](v);
      out.innerHTML = r.error ? '<p class="sk-out-err">' + esc(r.error) + '</p>'
        : '<p class="sk-out-main"><span>' + esc(r.main[0]) + '</span><b>' + esc(r.main[1]) + '</b></p><dl>'
          + r.rows.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>'
          + (r.say ? '<p class="sk-out-say">' + esc(r.say) + '</p>' : '');
    }
    form.addEventListener('input', run);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    run();
  }); }
  document.addEventListener('sk:open', init);
  init();
})(this);
