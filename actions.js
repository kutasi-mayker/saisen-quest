/* 操作と、そのときに下から出る画面 */
'use strict';
/* ---------- 言葉: 事実と、必要なら次の一手まで ---------- */
function onTimeStarts(q) {
  return L.live(events).filter(function (e) { return e.type === 'start' && e.qid === q.id; }).filter(function (e) {
    var before = L.replay(events.slice(0, events.indexOf(e) + 1)).quests[q.id];
    var p = before && before.startPlan;
    return p && Math.abs(e.t - L.atTime(p.day, p.time)) <= 30 * 60e3;
  }).length;
}
function doneWords(q, eventId) {
  var o = S.outcome[eventId] || {}, n = events.length, extra;
  var times = onTimeStarts(q);
  if (o.late) extra = '期限の後に終えた記録として残しました。';
  else if (q.due) extra = '期限（' + md(q.due) + '）の中で終えた記録です。';
  else if (times) extra = '決めた時刻に始めた回が' + times + '回ありました。';
  else extra = 'やり切る力に' + (o.finish || 0) + '点が加わりました。';
  return [pick(['「' + q.name + '」、完了。', '「' + q.name + '」を終えました。', '「' + q.name + '」が「できた」になりました。'], n), extra];
}

/* 同じ文が続かないように、場面ごとに数種類を順に使う */
function yetWords(v) {
  var d = md(L.addDays(today(), 3));
  return pick(['「' + v + '」を「まだ」に残しました。' + d + 'の再挑戦を候補に入れます。',
    '「まだ」の一覧に「' + v + '」を足しました。次の候補は' + d + 'です。',
    '「' + v + '」を記録しました。' + d + 'にもう一度挑めるよう、候補に入れます。'], S.yetOrder.length);
}

/* ---------- 操作 ---------- */
function acceptIfNeeded(q, week) { if (!S.quests[q.id].acceptedAt) return push('accept', week ? { qid: q.id, week: week } : { qid: q.id }); return null; }
function takeToday(q) {
  var a = acceptIfNeeded(q);
  var p = push('plan', { qid: q.id, day: today() });
  weekShift = 0; render();
  toast('「' + q.name + '」を今日の分に入れました。', a ? a.id : p.id);
}
function takeWeek(q) { var a = acceptIfNeeded(q); render(); if (a) toast('「' + q.name + '」を今週に入れました。', a.id); }
function start(q) {
  acceptIfNeeded(q);
  var e = push('start', { qid: q.id }); closeSheet(); render();
  toast('「' + q.name + '」を始めました。5分以上で着手力に数えます。', e.id);
}
function pause(q) {
  acceptIfNeeded(q);
  var e = push('pause', { qid: q.id }); closeSheet(); render();
  var got = (S.outcome[e.id] || {}).start;
  var text = pick(['今日はここまで。「' + q.name + '」に取りかかった記録を残しました。',
    '「' + q.name + '」の今日の分を記録しました。', '今日取り組んだこととして「' + q.name + '」が残りました。'], events.length) + (got ? '着手力 +' + got + '。' : '');
  afterSheet({ q: S.quests[q.id], undoId: e.id, text: text });
}
function finishSheet(q) {
  var body = sheet('完了の記録');
  var made = input('text', { maxlength: 40, placeholder: '例: 会場予約の段取り' });
  var go = function (r) { finish(q, r, made.value.trim()); };
  add(body, [h('p', { class: 'lead' }, q.name),
    btn('できた', function () { go('done'); }, 'primary wide'),
    btn('一部できた', function () { go('partial'); }, 'wide'),
    btn('できなかった', function () { go('fail'); }, 'wide'),
    field('何ができるようになった?（任意）', made, '書いて「できた」を押すと、図鑑に「経験したこと」として残ります。空のままでもかまいません。'),
    h('p', { class: 'note' }, 'どれを選んでも減点はありません。後から続きをして「できた」にできます。')]);
}
function finish(q, result, itemName) {
  acceptIfNeeded(q);
  var e = push('result', { qid: q.id, result: result });
  var o = S.outcome[e.id];
  if (!o) { closeSheet(); render(); return; }
  var item = null;
  if (result === 'done' && itemName) { push('item', { qid: q.id, name: itemName }); item = { name: itemName, itemType: 'experienced' }; }
  var after = function (text, noReuse) { render(); afterSheet({ q: S.quests[q.id], undoId: e.id, text: text, fromTask: q.id, noReuse: noReuse }); };
  if (result === 'fail') { closeSheet(); after('「' + q.name + '」は記録に残りました。ずらすか手放すかは、後から選べます。', true); return; }
  var words = result === 'done' ? doneWords(S.quests[q.id], e.id)
    : ['「' + q.name + '」、一部できた。', '残りは後から続けられます。'];
  play({ kind: result === 'done' ? o.rank : 'partial', monster: o.rank, title: words[0], lines: [words[1]], item: item }).then(function () { after(words.join('')); });
}
/* 完了・今日はここまでの後。何も選ばず「閉じる」1回で終われる */
function afterSheet(o) {
  var q = o.q, longId = q.kind === 'long' ? q.id : q.parent;
  var candidates = o.noReuse ? [] : reuseCandidates(longId);
  var yetForm = o.fromTask && q.parent && S.quests[q.parent];
  if (!candidates.length && !yetForm) { toast(o.text, o.undoId); return; }
  var body = sheet('記録しました');
  add(body, [h('p', { class: 'lead' }, o.text), btn('閉じる', closeSheet, 'primary wide', { id: 'after-close' }),
    candidates.length ? reuseBlock(candidates, o.fromTask || q.id) : null,
    yetForm ? h('div', { class: 'box' }, h('h3', null, '「まだできない」があれば残す（' + S.quests[q.parent].name + 'へ）'), yetFields(q.parent, q.id, true)) : null,
    o.undoId ? btn('押し間違い。この記録を取り消す', function () { if (undo(o.undoId)) closeSheet(); }, 'wide quiet') : null]);
}
/* 同じ分野の落とし物。手に入れた日と、今日すでに数えた分は出さない。最近使っていない順 */
function reuseCandidates(longId) {
  var t = today();
  return L.items(S).filter(function (i) { return !i.hidden && (i.long || '') === (longId || '') && L.dayOf(i.t) < t && i.lastDay < t; })
    .sort(function (a, b) { return a.lastDay < b.lastDay ? -1 : a.lastDay > b.lastDay ? 1 : a.t - b.t; });
}
function reuseBlock(candidates, fromId) {
  function row(it) {
    var used = null;
    var b = btn('', function () {
      if (used) { push('undo', { target: used.id }); used = null; }
      else used = push('reuse', { key: it.key, from: fromId });
      label(); render();
    }, 'wide');
    function label() {
      var lv = L.items(S).filter(function (x) { return x.key === it.key; })[0].level;
      b.textContent = used ? '使えた: ' + it.name + '　Lv ' + lv + ' に上がりました' : it.name + '　Lv ' + lv;
      b.setAttribute('aria-pressed', used ? 'true' : 'false');
    }
    label(); return b;
  }
  var rest = candidates.slice(5), more = rest.length ? h('div', null, btn('ほかを見る（また使えたもの）', function () { more.textContent = ''; add(more, [rest.map(row)]); }, 'wide quiet')) : null;
  return h('div', { class: 'box' }, h('h3', null, '手がかりを見ずに使えたものは?（任意）'), candidates.slice(0, 5).map(row), more);
}
function letgo(q) {
  var e = push('letgo', { qid: q.id });
  play({ kind: 'letgo', monster: rankOf(q), title: '「' + q.name + '」を手放しました。', lines: ['記録は残ります。いつでも続きにできます。'] })
    .then(function () { render(); toast('「' + q.name + '」を手放しました。', e.id); });
}
function retry(y) {
  var e = push('retry', { yid: y.id });
  var o = S.outcome[e.id]; if (!o) { render(); return; }
  if (o.kind === 'today') {
    play({ kind: 'yetToday', title: '今日はできた。', lines: [pick(['日をあけてもう一度できたら、「できるようになった」に数えます。', '別の日にもできたら、図鑑に残ります。', '次は日を置いて、手がかりなしで試せます。'], events.length)] })
      .then(function () { render(); toast('「' + y.text + '」: 今日はできた。', e.id); });
    return;
  }
  var t = today(), from = L.dayOf(y.createdAt);
  var line = md(from) + 'に止まった「' + y.text + '」が、' + md(t) + 'はできました。';
  var name = S.yets[y.id].itemName || y.text;
  /* 落とし物は最初の1回だけ落ちる */
  play({ kind: 'done', boss: o.boss, title: 'できるようになった', lines: [line], record: { stopDate: from, doneDate: t, days: L.diffDays(from, t), text: y.text, note: '手がかりなしでできた' },
    item: o.kind === 'learned' ? { name: name, itemType: 'learned' } : null })
    .then(function () { render(); noteSheet(y.id, line, e.id); });
}
function noteSheet(yid, line, undoId) {
  var y = S.yets[yid]; if (!y) return;
  var body = sheet(undoId ? '図鑑に残しました' : '名前と一言');
  var name = input('text', { maxlength: 60, value: y.itemName || y.text });
  var note = input('text', { maxlength: 80, value: y.note });
  add(body, [h('p', { class: 'lead' }, line),
    h('form', { onsubmit: function (ev) {
      ev.preventDefault();
      var n = name.value.trim(), m = note.value.trim();
      if (n && n !== (S.yets[yid].itemName || S.yets[yid].text)) push('itemName', { yid: yid, name: n });
      if (m !== S.yets[yid].note) push('note', { yid: yid, text: m });
      closeSheet(); render();
    } },
      field('何ができるようになった?', name, '自分の言葉に直せます。そのままでも大丈夫です。'),
      field('一言（任意）', note, '何を見直したら解けたか、など'),
      h('button', { type: 'submit', class: 'primary wide' }, '図鑑に残す')),
    undoId ? btn('押し間違い。「できた」を取り消す', function () { if (undo(undoId)) closeSheet(); }, 'wide quiet') : null]);
}
function again(y) {
  var e = push('again', { yid: y.id }); closeSheet(); render();
  toast('「' + y.text + '」をもう一度、再挑戦の候補に戻しました。前の「できた」の日付も落とし物も残ります。', e.id);
}
function solvedSheet(q) {
  var body = sheet('解けた数');
  var n = input('number', { inputmode: 'numeric', min: 1, max: 9999, step: 1, required: true });
  add(body, [h('p', { class: 'lead' }, q.name), h('form', { onsubmit: function (ev) {
    ev.preventDefault();
    var v = Math.floor(+n.value); if (!(v > 0)) return;
    acceptIfNeeded(q);
    var before = weekSolved(q.id, -1), e = push('solved', { qid: q.id, n: v });
    closeSheet(); render();
    toast('解けた数を残しました。この範囲は、先週' + before + '問、今週' + weekSolved(q.id, 0) + '問です。', e.id);
  } }, field('今回解けた数', n, '点や能力値には使いません'), h('button', { type: 'submit', class: 'primary wide' }, '残す'))]);
  n.focus();
}
function yetFields(longId, fromTask, fixed) {
  var text = input('text', { maxlength: 60, required: true, placeholder: '例: 置換積分の問3' });
  var sel = select([['', '入れない']].concat(longList().map(function (q) { return [q.id, q.name]; })), longId || '');
  return h('form', { onsubmit: function (ev) {
    ev.preventDefault();
    var v = text.value.trim(); if (!v) return;
    var e = push('yet', { yid: uid('y'), long: (fixed ? longId : sel.value) || null, fromTask: fromTask || null, text: v });
    if (fixed) { text.value = ''; render(); } else { closeSheet(); render(); }
    toast(yetWords(v), e.id);
  } }, field('まだできないこと（1行）', text, '病気・通院・個人名は書かなくて大丈夫です'), fixed ? null : field('入れる長期', sel),
  h('button', { type: 'submit', class: fixed ? 'wide' : 'primary wide' }, '「まだ」に残す'));
}
function yetSheet(longId) { add(sheet('「まだ」を残す'), [yetFields(longId, null, false)]); }

/* ---------- 追加 ---------- */
function addSheet() {
  var opened = now(), touched = false;
  var body = sheet('追加');
  var name = input('text', { maxlength: 60, placeholder: '例: 心理学レポートの下書き', enterkeyhint: 'done' });
  var kinds = radios('kind', [['task', '単発'], ['long', '長期'], ['yet', 'まだできない']], 'task', '種類');
  var longs = longList();
  var due = input('date');
  var parent = select([['', '入れない']].concat(longs.map(function (q) { return [q.id, q.name]; })), '');
  var size = select([[1, '小（一度で済む用事）'], [2, '中（作業1回）'], [3, '大（何回かに分ける）']], 2);
  var heavy = select([[1, '軽い'], [2, '少し重い'], [3, 'かなり重い']], 2);
  var per = select([[1, '週1回'], [2, '週2回'], [3, '週3回']], 2);
  var when = radios('when', [['today', '今日やる'], ['week', '今週に入れる'], ['later', 'あとで']], 'today', 'いつ');
  var fDue = field('期限（任意）', due), fParent = field('入れる長期（任意）', parent), fSize = field('大きさ', size), fHeavy = field('気の重さ', heavy), fPer = field('回数の目安', per);
  var hint = h('p', { class: 'note' });
  function kind() { return picked(kinds, 'kind'); }
  function refresh() {
    var k = kind();
    fDue.hidden = k !== 'task'; fSize.hidden = k !== 'task'; fParent.hidden = k === 'long' || !longs.length;
    fHeavy.hidden = k === 'yet'; fPer.hidden = k !== 'long'; when.hidden = k === 'yet'; hint.hidden = k === 'yet';
    hint.textContent = k === 'long' ? '気の重さは名前の言葉から入れた初期値です。今週に入れると固定されます。' : '大きさと重さは名前の言葉から入れた初期値です。「始める」か結果の記録までは直せます。';
    if (!touched && k !== 'yet') { var g = L.suggest(name.value, k); if (g.size) size.value = g.size; heavy.value = g.heavy; if (g.perWeek) per.value = g.perWeek; }
  }
  size.onchange = heavy.onchange = per.onchange = function () { touched = true; };
  name.oninput = kinds.onchange = refresh;
  var whenTouched = false;
  when.onchange = function (ev) { ev.stopPropagation(); whenTouched = true; };
  kinds.addEventListener('change', function () { if (!whenTouched) when.querySelector('input[value="' + (kind() === 'long' ? 'week' : 'today') + '"]').checked = true; });
  var err = h('p', { class: 'error', role: 'alert' });
  add(body, [h('form', { novalidate: true, onsubmit: function (ev) {
    ev.preventDefault();
    var v = name.value.trim(), k = kind();
    if (!v) { err.textContent = '名前を1行で入れてください。'; name.focus(); return; }
    var sec = Math.min(600, Math.max(1, Math.round((now() - opened) / 1000)));
    if (k === 'yet') {
      var ye = push('yet', { yid: uid('y'), long: parent.value || null, text: v });
      closeSheet(); render();
      toast(yetWords(v), ye.id);
      return;
    }
    var past = similar(v, k === 'task' ? parent.value : null);
    var id = uid('q');
    var c = push('create', { qid: id, kind: k, name: v, size: +size.value, heavy: +heavy.value, perWeek: +per.value, due: k === 'task' ? due.value || null : null, parent: k === 'task' ? parent.value || null : null, regSec: sec });
    var w = picked(when, 'when');
    if (w !== 'later') { push('accept', { qid: id }); if (w === 'today') push('plan', { qid: id, day: today() }); }
    weekShift = 0; closeSheet(); render();
    toast('「' + v + '」を登録しました。' + (past ? '前に「' + past.text + '」で止まって、できた記録があります。' : ''), c.id);
  } },
  field('名前（1行）', name, '病気・通院・個人名は書かなくて大丈夫です'), err, kinds, when, fDue, fParent, fSize, fHeavy, fPer, hint,
  h('div', { class: 'stick' }, h('button', { type: 'submit', class: 'primary wide' }, '登録する')))]);
  refresh(); name.focus();
}
/* 同じ長期か、3文字続けて同じ言葉がある過去の「できた」を探す(外れることがある) */
function similar(name, longId) {
  var found = null;
  yets().forEach(function (y) {
    if (!y.learnedAt) return;
    if (longId && y.long === longId) found = y;
    for (var k = 0; k + 3 <= name.length; k++) if (y.text.indexOf(name.slice(k, k + 3)) >= 0) found = y;
  });
  return found;
}

/* ---------- ずらす ---------- */
function moveSheet(q, fromDay) {
  var body = sheet('ずらす・手放す');
  var from = fromDay || (q.plans[0] && q.plans[0].day) || null;
  var old = from ? planOn(q, from) : null;
  var date = input('date', { value: today() }), time = input('time', { value: (old && old.time) || '' });
  var res = reserveDay(weekOf(0)); if (res <= today()) res = reserveDay(weekOf(1));
  function go(day) {
    acceptIfNeeded(q);
    var e = push('plan', { qid: q.id, day: day, from: from, time: time.value || '', place: (old && old.place) || '' });
    closeSheet(); render();
    toast('「' + q.name + '」を' + mdw(day) + 'へ移しました。ここまでの記録は残ります。', e.id);
  }
  add(body, [h('p', { class: 'lead' }, q.name),
    q.kind === 'task' && q.due && q.due < today() && q.status !== 'done' ? h('p', null, '期限を過ぎました。ここまでの作業は記録に残っています。') : null,
    btn('予備日へ ' + mdw(res), function () { go(res); }, 'primary wide'),
    btn('明日へ ' + mdw(L.addDays(today(), 1)), function () { go(L.addDays(today(), 1)); }, 'wide'),
    h('div', { class: 'box' }, field('日を選ぶ', date), field('時刻（任意）', time), btn('この日にする', function () { if (date.value) go(date.value); }, 'wide')),
    q.kind === 'task' && q.status !== 'done' && q.status !== 'letgo' ? btn('手放す', function () { acceptIfNeeded(q); letgo(q); }, 'wide quiet') : null]);
}
function retryDaySheet(y) {
  var body = sheet('再挑戦の日');
  var date = input('date', { value: L.addDays(today(), 3), min: today() });
  var res = reserveDay(weekOf(0)); if (res <= today()) res = reserveDay(weekOf(1));
  function go(day) { push('retryDay', { yid: y.id, day: day }); closeSheet(); render(); toast('再挑戦を' + mdw(day) + 'にしました。'); }
  add(body, [h('p', { class: 'lead' }, y.text), btn('明日', function () { go(L.addDays(today(), 1)); }, 'wide'),
    btn('予備日 ' + mdw(res), function () { go(res); }, 'wide'),
    field('日を選ぶ', date), btn('この日にする', function () { if (date.value) go(date.value); }, 'primary wide')]);
}

/* ---------- 詳細 ---------- */
var TYPE_NAME = { create: '登録', accept: '受注', start: '開始', pause: '今日はここまで', result: '完了の記録', letgo: '手放した', plan: '予定', solved: '解けた数', yet: '「まだ」を残した', retry: 'できた', again: 'もう一度', item: '落とし物', itemName: '落とし物の名前', reuse: 'また使えた' };
var RESULT_NAME = { done: 'できた', partial: '一部できた', fail: 'できなかった' };
function recordList(filter, after) {
  var list = L.live(events).filter(filter).filter(function (e) { return TYPE_NAME[e.type]; }).reverse();
  return h('details', null, h('summary', null, '記録と取り消し'), h('ul', { class: 'rows' }, list.map(function (e) {
    var label = TYPE_NAME[e.type] + (e.result ? '：' + RESULT_NAME[e.result] : '') + (e.n ? '：' + e.n + '問' : '') + (e.type === 'plan' ? (e.day ? '：' + mdw(e.day) : '：' + md(e.from) + 'を外した') : '');
    if (e.type === 'retry' && S.outcome[e.id] && S.outcome[e.id].kind === 'today') label = '今日はできた';
    var can = e.type !== 'create' && L.canUndo(events, e.id, now());
    return h('li', null, h('span', null, md(L.dayOf(e.t)) + ' ' + hm(e.t) + '　' + label),
      can ? btn('取り消す', function () { if (undo(e.id)) after(); }, 'quiet', { 'aria-label': label + 'を取り消す' }) : null);
  })));
}
var SIZE_LOCK_WORDS = {
  accept: '受注した後は、気の重さは固定です。',
  start: '「始める」を押した後は、大きさと重さは固定です。',
  result: '結果を記録した後は、大きさと重さは固定です。',
  letgo: '手放した後は、大きさと重さは固定です。'
};
function questSheet(id) {
  var q = S.quests[id]; if (!q) { closeSheet(); return; }
  var body = sheet(q.kind === 'long' ? '長期クエスト' : '単発クエスト');
  var name = input('text', { value: q.name, maxlength: 60 }), due = input('date', { value: q.due || '' });
  var size = select([[1, '小'], [2, '中'], [3, '大']], q.size), heavy = select([[1, '軽い'], [2, '少し重い'], [3, 'かなり重い']], q.heavy);
  var per = select([[1, '週1回'], [2, '週2回'], [3, '週3回']], q.perWeek);
  var t = today(), acts = [], lock = L.sizeLock(q);
  if (!q.acceptedAt) acts.push(btn('今日やる', function () { takeToday(q); closeSheet(); }, 'primary'), btn('今週に入れる', function () { takeWeek(q); closeSheet(); }));
  else if (q.kind === 'long' || L.isActive(q)) {
    acts.push(q.startAt != null ? btn('今日はここまで', function () { pause(q); }, 'primary') : btn('始める', function () { start(q); }, 'primary'));
    if (q.kind === 'long') { if (q.startAt == null) acts.push(btn('今日はここまで', function () { pause(q); })); }
    else acts.push(btn('完了', function () { finishSheet(q); }));
    if (!planOn(q, t)) acts.push(btn('今日やる', function () { takeToday(q); closeSheet(); }));
    acts.push(btn('ずらす・手放す', function () { moveSheet(q, q.plans.length ? q.plans[q.plans.length - 1].day : null); }));
  } else if (q.status !== 'done') acts.push(btn('続きをする（今日）', function () { takeToday(q); closeSheet(); }, 'primary'), btn('完了', function () { finishSheet(q); }));
  if (q.kind === 'long') acts.push(btn('まだを残す', function () { yetSheet(q.id); }), btn('解けた数', function () { solvedSheet(q); }));
  else if (q.parent && S.quests[q.parent] && q.resultAt) acts.push(btn('まだを残す', function () { yetSheet(q.parent); }));
  add(body, [h('p', { class: 'lead' }, q.name), h('p', { class: 'note' }, statusText(q) + ' / ' + meta(q) + (q.acceptedAt ? '' : ' / まだ受注していません')),
    h('div', { class: 'acts' }, acts),
    q.kind === 'long' ? h('p', null, '解けた数: 今週' + weekSolved(q.id, 0) + '問、累計' + S.solved.reduce(function (n, x) { return n + (x.qid === q.id ? x.n : 0); }, 0) + '問 / できるようになった: ' + L.learnedCount(S, q.id) + '件') : null,
    q.kind === 'long' ? h('ul', { class: 'rows' }, quests().filter(function (c) { return c.parent === q.id; }).map(function (c) { return h('li', null, btn(c.name, function () { questSheet(c.id); }, 'link'), h('span', null, statusText(c))); })) : null,
    h('details', null, h('summary', null, '名前・期限を直す'),
      field('名前', name), q.kind === 'task' ? field('期限', due) : field('回数の目安', per),
      lock ? h('p', { class: 'note' }, SIZE_LOCK_WORDS[lock]) : [q.kind === 'task' ? field('大きさ', size) : null, field('気の重さ', heavy)],
      btn('直した内容を保存', function () {
        var v = name.value.trim(); if (!v) return;
        push('edit', { qid: q.id, name: v, due: q.kind === 'task' ? due.value || null : undefined, size: lock ? undefined : +size.value, heavy: lock ? undefined : +heavy.value, perWeek: q.kind === 'long' ? +per.value : undefined });
        render(); questSheet(q.id);
      }, 'wide')),
    recordList(function (e) { return e.qid === q.id; }, function () { questSheet(q.id); }),
    btn('一覧から隠す', function () {
      push('hide', { qid: q.id, hidden: true }); closeSheet(); render();
      toast('一覧から隠しました。数値は変わりません。設定の画面から戻せます。');
    }, 'wide quiet')]);
}
function yetDetail(id) {
  var y = S.yets[id]; if (!y) { closeSheet(); return; }
  var body = sheet(y.defeated ? '図鑑の1件' : 'これからできること');
  add(body, [h('p', { class: 'lead' }, y.text),
    h('p', { class: 'note' }, md(L.dayOf(y.createdAt)) + 'に「まだ」' + (y.long && S.quests[y.long] ? ' / ' + S.quests[y.long].name : '') + (y.defeated ? '' : ' / 次の候補 ' + md(L.retryDue(y)))),
    y.defeated ? btn('もう一度（できなくなった）', function () { again(y); }, 'wide')
      : h('div', { class: 'acts' }, L.triedOn(y, today()) ? h('p', { class: 'note' }, '今日の分は記録しました。次は明日からです。') : btn('手がかりなしでできた', function () { retry(y); }, 'primary'), btn('日を変える', function () { retryDaySheet(y); })),
    recordList(function (e) { return e.yid === y.id; }, function () { yetDetail(y.id); }),
    btn('一覧から隠す', function () { push('hide', { yid: y.id, hidden: true }); closeSheet(); render(); toast('一覧から隠しました。数値は変わりません。'); }, 'wide quiet')]);
}
