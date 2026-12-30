/* 共通の道具と保存。数値の計算はすべて logic.js。文字は textContent で入れ、HTMLとして解釈させない */
'use strict';
var L = window.Logic;
var KEY = 'saisen-quest:events:v1';
var events = [], S = null, tab = 'week', weekShift = 0, saveError = false, showAllToday = false, openLedger = null;
var zview = 'enemy', zfield = 'all';
var $main = document.getElementById('main'), $sheet = document.getElementById('sheet'), $toast = document.getElementById('toast'), $nav = document.getElementById('nav');

function h(tag, attrs) {
  var e = document.createElement(tag);
  for (var k in attrs || {}) {
    var v = attrs[k];
    if (v == null || v === false) continue;
    if (k.slice(0, 2) === 'on') e[k] = v;
    else if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = true;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, Array.prototype.slice.call(arguments, 2));
  return e;
}
function add(e, kids) {
  kids.forEach(function (c) {
    if (Array.isArray(c)) add(e, c);
    else if (c != null && c !== false && c !== '') e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  });
}
function btn(label, fn, cls, attrs) { var a = { type: 'button', class: cls || '', onclick: fn }; for (var k in attrs || {}) a[k] = attrs[k]; return h('button', a, label); }
function now() { return Date.now(); }
function today() { return L.dayOf(now()); }
var DOW = ['日', '月', '火', '水', '木', '金', '土'];
function md(day) { var d = L.toDate(day); return (d.getMonth() + 1) + '/' + d.getDate(); }
function mdw(day) { return md(day) + '（' + DOW[L.toDate(day).getDay()] + '）'; }
function hm(t) { var d = new Date(t); return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
function uid(p) { return p + now().toString(36) + Math.random().toString(36).slice(2, 7); }
function field(label, control, hint) { return h('label', { class: 'field' }, h('span', null, label), control, hint ? h('small', null, hint) : null); }
function input(type, attrs) { var a = { type: type }; for (var k in attrs || {}) a[k] = attrs[k]; return h('input', a); }
function select(options, value, attrs) {
  var s = h('select', attrs || {});
  options.forEach(function (o) { s.appendChild(h('option', { value: o[0] }, o[1])); });
  s.value = value == null ? '' : String(value);
  return s;
}
function radios(name, options, value, legend) {
  return h('fieldset', { class: 'seg' }, h('legend', null, legend), h('div', null, options.map(function (o) {
    return h('label', null, input('radio', { name: name, value: o[0], checked: String(o[0]) === String(value) }), h('span', null, o[1]));
  })));
}
function picked(root, name) { var r = root.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : null; }
function pick(list, seed) { return list[Math.abs(seed) % list.length]; }

/* ---------- 保存 ---------- */
function load() {
  var raw = localStorage.getItem(KEY);
  if (raw == null) return [];
  var data = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('形式が違います');
  return data;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(events)); saveError = false; }
  catch (e) { saveError = true; }
}
function push(type, data) {
  var e = { id: uid('e'), type: type, t: now() };
  for (var k in data || {}) e[k] = data[k];
  events.push(e); save(); S = L.replay(events);
  return e;
}
function undo(id) {
  if (!L.canUndo(events, id, now())) { toast('この操作は取り消せません。受注の取り消しは5分以内です。'); return false; }
  push('undo', { target: id }); render(); toast('取り消しました。数値と解放も記録どおりに戻しました。');
  return true;
}

/* ---------- 知らせ ---------- */
var toastTimer = 0;
function toast(text, undoId) {
  clearTimeout(toastTimer); $toast.textContent = '';
  /* 開いている画面の上には出せないので、そのときは画面の中に移す */
  ($sheet.open ? $sheet : document.body).appendChild($toast);
  add($toast, [h('p', null, text), h('div', null, undoId ? btn('取り消す', function () { hideToast(); if (undo(undoId) && $sheet.open) closeSheet(); }) : null, btn('閉じる', hideToast))]);
  $toast.classList.add('show');
  toastTimer = setTimeout(hideToast, undoId ? 8000 : 5000);
}
function hideToast() { $toast.classList.remove('show'); $toast.textContent = ''; }

/* ---------- 下から出す画面 ---------- */
function sheet(title) {
  hideToast(); document.body.appendChild($toast);
  $sheet.textContent = '';
  var body = h('div', { class: 'sheet-body' });
  add($sheet, [h('div', { class: 'sheet-head' }, h('h2', { id: 'sheet-title' }, title), btn('閉じる', closeSheet)), body]);
  if (!$sheet.open) $sheet.showModal();
  $sheet.scrollTop = 0;
  return body;
}
function closeSheet() { if ($sheet.open) $sheet.close(); }
/* close の知らせは後から届くので、ここで知らせを消さない(直後に出した知らせと「取り消す」が消える) */
$sheet.addEventListener('close', function () { if (!$sheet.open) document.body.appendChild($toast); });

/* ---------- 絵と演出 ---------- */
function avatar() {
  var a = S.settings.avatar, w = S.settings.weapon;
  return { head: a.head, color: a.color, weapon: w && S.unlocks[w] ? w : null, skin: S.unlocks.skin ? S.settings.skin : 0 };
}
function art(name, scale, label, extra) {
  var c = h('canvas', { role: 'img', 'aria-label': label, class: 'art' });
  var o = { scale: scale, avatar: avatar() };
  for (var k in extra || {}) o[k] = extra[k];
  try { window.Art.draw(c, name, o); } catch (e) { c.width = c.height = 1; }
  return c;
}
function play(o) {
  closeSheet(); hideToast();
  o.avatar = avatar();
  try { return window.Art.play(document.body, o); } catch (e) { return Promise.resolve(); }
}

/* ---------- 並べるもの ---------- */
function quests() { return S.order.map(function (i) { return S.quests[i]; }).filter(function (q) { return !q.hidden; }); }
function longList() { return quests().filter(function (q) { return q.kind === 'long'; }); }
function yets() { return S.yetOrder.map(function (i) { return S.yets[i]; }).filter(function (y) { return !y.hidden; }); }
function weekOf(shift) { return L.addDays(L.weekStart(today(), S.settings.dow), 7 * (shift || 0)); }
function inWeek(t, week) { var d = L.dayOf(t); return d >= week && d < L.addDays(week, 7); }
function reserveDay(week) { var d = S.reserve[week]; return d && d >= week && d < L.addDays(week, 7) ? d : L.addDays(week, 5); }
function weekSolved(qid, shift) {
  var w = weekOf(shift);
  return S.solved.reduce(function (n, x) { return n + ((!qid || x.qid === qid) && inWeek(x.t, w) ? x.n : 0); }, 0);
}
function weekLearned(shift) { var w = weekOf(shift); return yets().filter(function (y) { return y.learnedAt && inWeek(y.learnedAt, w); }); }
function planOn(q, day) { return q.plans.filter(function (p) { return p.day === day; })[0] || null; }
function dueRetries() { var t = today(); return yets().filter(function (y) { return !y.defeated && L.retryDue(y) <= t; }).sort(function (a, b) { return L.retryDue(a) < L.retryDue(b) ? -1 : 1; }); }
function todayItems() {
  var t = today();
  return quests().filter(function (q) {
    if (!q.acceptedAt) return false;
    if (q.startAt != null) return true;
    var p = planOn(q, t);
    if (q.kind === 'long') return !!p && !q.sessions[t];
    return L.isActive(q) && (!!p || (!q.plans.length && q.due === t));
  }).sort(function (a, b) {
    function key(q) { var p = planOn(q, t); return (q.startAt != null ? '0' : '1') + ((p && p.time) || '99:99') + (q.due || '9999'); }
    return key(a) < key(b) ? -1 : 1;
  });
}
function statusText(q) {
  if (q.kind === 'long') return '長期';
  return { open: '未着手', working: '作業中', done: '完了', partial: '一部できた', fail: 'できなかった', letgo: '手放した' }[q.status] + (q.late && q.resultAt ? '（期限後）' : '');
}
function rankOf(q) { return L.rank(L.points(q.size, q.heavy)); }
function meta(q, day) {
  var parts = [];
  var p = day ? planOn(q, day) : null;
  if (p && p.time) parts.push(p.time);
  if (p && p.place) parts.push(p.place);
  if (q.kind === 'task') {
    parts.push('ランク' + rankOf(q));
    if (q.due) parts.push((q.status !== 'done' && q.due <= L.addDays(today(), 2) && q.due >= today() ? '急ぎ・' : '') + '期限' + md(q.due));
    if (q.parent && S.quests[q.parent]) parts.push(S.quests[q.parent].name);
  } else parts.push('週' + q.perWeek + '回');
  return parts.join(' / ');
}
function fieldName(long) { return long && S.quests[long] ? S.quests[long].name : '分野なし'; }
