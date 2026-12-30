/* 描画、画面の切り替え、操作時間、起動 */
'use strict';
function render() {
  S = L.replay(events);
  var y = window.scrollY, ae = document.activeElement;
  var focusName = ae && ae.type === 'radio' ? ae.name : null, focusValue = focusName ? ae.value : null;
  document.documentElement.style.fontSize = Math.round((+S.settings.font || 1) * 100) + '%';
  var setup = !S.startDate;
  $nav.hidden = setup;
  document.getElementById('title').textContent = setup ? '再戦クエスト（試作）' : { week: '今週', zukan: '図鑑', me: '記録', set: '設定' }[tab];
  var nodes = setup ? setupView() : tab === 'week' ? weekView() : tab === 'zukan' ? zukanView() : tab === 'me' ? meView() : settingsView();
  $main.textContent = '';
  if (saveError) $main.appendChild(h('div', { class: 'notice', role: 'alert' }, h('p', null, '保存に失敗しました。端末の空き容量を確かめ、設定から書き出してください。')));
  add($main, nodes);
  $nav.querySelectorAll('[data-tab]').forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  window.scrollTo(0, y);
  if (focusName) { var f = $main.querySelector('input[name="' + focusName + '"][value="' + focusValue + '"]'); if (f) f.focus({ preventScroll: true }); }
}
$nav.addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  if (b.id === 'add') { addSheet(); return; }
  var next = b.dataset.tab;
  if (next === 'zukan' && tab !== 'zukan') {
    zview = 'enemy'; zfield = 'all';
    var just = yets().some(function (y) { return y.doneAt && now() - y.doneAt < 2 * 60e3; });
    if (!just) push('zukan', {});
  }
  tab = next; showAllToday = false; hideToast(); render(); window.scrollTo(0, 0);
});

/* 操作時間(触っている間だけ。60秒以上の空きは2秒とみなす) */
var lastAct = 0, used = 0;
function touch() { var t = now(); if (lastAct) used += t - lastAct < 60e3 ? t - lastAct : 2000; lastAct = t; }
document.addEventListener('pointerdown', touch, true);
document.addEventListener('keydown', touch, true);
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') { if (S && S.startDate && used > 1000) push('use', { ms: Math.round(used) }); used = 0; lastAct = 0; }
  else if (S) render();
});
window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { try { events = load(); render(); } catch (err) { recover(); } } });

/* 読めないときの逃げ道。白い画面にしない */
function recover() {
  $nav.hidden = true; $main.textContent = '';
  var raw = localStorage.getItem(KEY) || '';
  var box = h('textarea', { rows: 8, readonly: true, 'aria-label': '保存されている内容' }); box.value = raw;
  add($main, [h('section', null, h('h2', null, '記録を読めませんでした'), h('p', null, '下の内容を控えてから、消してやり直せます。'), box,
    btn('内容を選ぶ', function () { box.select(); }, 'wide'), btn('消してやり直す', wipeSheet, 'wide danger'))]);
}
try { events = load(); render(); } catch (e) { if (window.console) console.error(e); recover(); }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('./sw.js');
