/* 週の画面、週の計画、振り返り */
'use strict';
/* 予定日か期限を過ぎて、まだ終えていない単発 */
function carriedOver(shown) {
  var t = today();
  return quests().filter(function (q) {
    if (q.kind !== 'task' || !q.acceptedAt || !L.isActive(q) || shown.indexOf(q) >= 0) return false;
    var p = q.plans[0];
    return p ? p.day < t : !!(q.due && q.due < t);
  });
}
function questCard(q, day, next) {
  var working = q.startAt != null;
  var acts = [];
  acts.push(working ? h('span', { class: 'badge' }, (L.dayOf(q.startAt) === today() ? '' : md(L.dayOf(q.startAt)) + ' ') + hm(q.startAt) + 'に開始') : btn('始める', function () { start(q); }, 'primary'));
  if (q.kind === 'task') acts.push(btn('完了', function () { finishSheet(q); }, working ? 'primary' : ''));
  if (working || q.kind === 'long') acts.push(btn('今日はここまで', function () { pause(q); }, working && q.kind === 'long' ? 'primary' : ''));
  if (q.kind === 'long') {
    acts.push(btn('まだを残す', function () { yetSheet(q.id); }));
    acts.push(btn('解けた数', function () { solvedSheet(q); }));
  }
  acts.push(btn('ずらす・手放す', function () { moveSheet(q, day); }, 'quiet'));
  return h('article', { class: 'card' + (next ? ' next' : '') },
    next ? h('p', { class: 'kicker' }, '次の一歩') : null,
    h('button', { type: 'button', class: 'title', onclick: function () { questSheet(q.id); } },
      q.kind === 'task' ? art(rankOf(q), 1, 'モンスターの絵') : null,
      h('span', null, h('b', null, q.name), h('small', null, meta(q, day)))),
    h('div', { class: 'acts' }, acts));
}
function retryCard(y) {
  return h('article', { class: 'card yet' },
    h('button', { type: 'button', class: 'title', onclick: function () { yetDetail(y.id); } }, art('yet', 0.8, '結び目の主の絵'),
      h('span', null, h('b', null, y.text), h('small', null, '再挑戦 / ' + md(L.dayOf(y.createdAt)) + 'から「まだ」' + (y.long && S.quests[y.long] ? ' / ' + S.quests[y.long].name : '')))),
    h('div', { class: 'acts' }, btn('手がかりなしでできた', function () { retry(y); }, 'primary'), btn('日を変える', function () { retryDaySheet(y); }, 'quiet')));
}

/* 週の計画の1行。長期は日を3つまで選べる */
function planRow(q, days) {
  var olds = q.plans.filter(function (p) { return p.day >= days[0] && p.day <= days[6]; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; });
  var check = input('checkbox', { checked: !!q.acceptedAt });
  check.disabled = !!q.acceptedAt;
  var slots = [], list = h('div'), firstPlace = olds[0] ? olds[0].place : '';
  var place = input('text', { value: firstPlace, maxlength: 30, placeholder: 'どこで（任意）', 'aria-label': q.name + 'の場所' });
  var max = q.kind === 'long' ? Math.max(3, olds.length) : 1;
  var more = q.kind === 'long' ? btn('日を足す', function () { slot(null); }, 'quiet', { 'aria-label': q.name + 'の日を足す' }) : null;
  function slot(p) {
    var n = slots.length + 1, tail = n > 1 ? '（' + n + '回目）' : '';
    var day = select([['', '決めない']].concat(days.map(function (d) { return [d, mdw(d)]; })), p ? p.day : '', { 'aria-label': q.name + 'をいつ' + tail });
    var time = input('time', { value: p ? p.time : '', 'aria-label': q.name + 'の時刻' + tail });
    slots.push({ day: day, time: time });
    list.appendChild(h('div', { class: 'when' }, day, time));
    if (more) more.hidden = slots.length >= max;
  }
  (olds.length ? olds : [null]).forEach(slot);
  var detail = h('div', null, list, more, h('div', { class: 'when' }, place));
  detail.hidden = !q.acceptedAt;
  check.onchange = function () { detail.hidden = !check.checked; };
  var el = h('li', null, h('label', { class: 'check' }, check, h('span', null, h('b', null, q.name), h('small', null, (q.acceptedAt ? (L.isCarried(q, days[0], weekOf(0)) ? '持ち越し・受注済み / ' : '受注済み / ') : '') + meta(q)))), detail);
  function diff() {
    var next = {};
    slots.forEach(function (s) { if (s.day.value) next[s.day.value] = s.time.value; });
    var keep = {}; olds.forEach(function (p) { keep[p.day] = p; });
    var newPlace = place.value.trim(), placeEdited = newPlace !== firstPlace;
    var changed = Object.keys(next).map(function (d) { return { day: d, time: next[d], place: !placeEdited && keep[d] ? keep[d].place : newPlace }; })
      .filter(function (p) { var o = keep[p.day]; return !o || o.time !== p.time || o.place !== p.place; });
    return { changed: changed, removed: Object.keys(keep).filter(function (d) { return !(d in next); }), count: Object.keys(next).length };
  }
  return { q: q, el: el, check: check, diff: diff };
}

function planSheet() {
  var w = weekOf(weekShift), body = sheet('週の計画 ' + md(w) + 'から');
  var days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return L.addDays(w, i); });
  var cands = quests().filter(function (q) { return q.kind === 'long' || q.status !== 'done' && q.status !== 'letgo'; });
  var retries = yets().filter(function (y) { return !y.defeated && L.retryDue(y) < L.addDays(w, 7); }).slice(0, 3);
  var rows = cands.map(function (q) { return planRow(q, days); });
  var res = select(days.map(function (d) { return [d, mdw(d)]; }), reserveDay(w));
  var err = h('p', { class: 'error', role: 'alert' });
  add(body, [h('p', null, '今週の目標を2〜3個選びます。「いつ・どこで」は大事な1〜3件だけで大丈夫です。'),
    retries.length ? h('p', { class: 'note' }, '再挑戦の候補: ' + retries.map(function (y) { return y.text; }).join('、')) : null,
    rows.length ? h('ul', { class: 'plan' }, rows.map(function (r) { return r.el; })) : h('p', { class: 'note' }, 'まだ登録がありません。下の「追加」から入れてください。'),
    field('予備日（ずれた分を入れる日）', res), err,
    btn('この計画にする', function () {
      var picks = rows.map(function (r) { return r.check.checked ? r.diff() : { removed: [], changed: [], count: 0 }; });
      var decided = picks.filter(function (p) { return p.count; }).length;
      if (decided > 3 && picks.some(function (p) { return p.changed.length; })) { err.textContent = '「いつ」を決めるのは3件までにします。ほかは「決めない」にしてください。'; return; }
      rows.forEach(function (r, i) {
        if (!r.check.checked) return;
        /* 先の週の目標として入れた分は、その週を覚えておく(持ち越しの判定に使う) */
        acceptIfNeeded(r.q, w > weekOf(0) ? w : null);
        /* 「決めない」にした日は予定を外す */
        picks[i].removed.forEach(function (day) { push('plan', { qid: r.q.id, day: null, from: day }); });
        picks[i].changed.forEach(function (p) { push('plan', { qid: r.q.id, day: p.day, time: p.time, place: p.place }); });
      });
      push('reserve', { week: w, day: res.value });
      push('planWeek', { week: w });
      closeSheet(); render(); toast('今週の計画を残しました。');
    }, 'primary wide')]);
}
function reviewSheet(shift) {
  if (typeof shift !== 'number') shift = weekShift;
  var w = weekOf(shift), body = sheet('週の振り返り ' + md(w) + 'から');
  var learned = weekLearned(shift);
  var done = quests().filter(function (q) { return q.kind === 'task' && q.status === 'done' && inWeek(q.doneAt, w); });
  var old = S.reviews[w] || { good: '', change: '', voice: '' };
  var good = h('textarea', { rows: 2, maxlength: 200 }), change = h('textarea', { rows: 2, maxlength: 200 }), voice = h('textarea', { rows: 2, maxlength: 200 });
  good.value = old.good; change.value = old.change; voice.value = old.voice;
  add(body, [
    h('h3', null, '図鑑に入ったこと'),
    learned.length ? h('ul', { class: 'rows' }, learned.map(function (y) { return h('li', null, art('yet', 0.6, '結び目の主の絵'), h('span', null, y.text + '（' + md(L.dayOf(y.createdAt)) + ' → ' + md(L.dayOf(y.learnedAt)) + '）')); })) : h('p', { class: 'note' }, '今週はありません。'),
    h('h3', null, '出せたもの'),
    done.length ? h('ul', { class: 'rows' }, done.map(function (q) { return h('li', null, h('span', null, q.name)); })) : h('p', { class: 'note' }, '今週はありません。'),
    h('p', { class: 'lead' }, '今週は' + done.length + '件を完了し、「まだ」の' + learned.length + '件ができるようになりました。解けた数は' + weekSolved(null, shift) + '問です。'),
    h('form', { onsubmit: function (ev) {
      ev.preventDefault();
      var e = push('review', { week: w, good: good.value.trim(), change: change.value.trim(), voice: voice.value.trim() });
      closeSheet(); render(); toast('振り返りを残しました。', e.id);
    } }, field('うまくいった条件', good), field('来週変えること', change), field('アプリの言葉について（任意）', voice, '役に立った、うるさい、子ども扱いだ、など'),
    h('button', { type: 'submit', class: 'primary wide' }, '残す'))]);
}
function motivationFields() {
  var qs = ['課題に取りかかる気になる', '始めるのがおっくうでない', '自分は進められていると感じる'];
  return qs.map(function (q, i) { return radios('m' + i, [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], null, q + '（1 全くそう思わない〜5 とてもそう思う）'); });
}
function answers(root) { var a = [0, 1, 2].map(function (i) { return +picked(root, 'm' + i); }); return a.every(function (x) { return x; }) ? a : null; }
function day14Sheet() {
  var body = sheet('14日目の3問');
  var err = h('p', { class: 'error', role: 'alert' });
  var voice = h('textarea', { rows: 2, maxlength: 200 });
  var form = h('form', { onsubmit: function (ev) {
    ev.preventDefault();
    var a = answers(form), u = +picked(form, 'useful');
    if (!a || !u) { err.textContent = '4つすべてに答えてください。'; return; }
    push('motivation', { when: 'day14', answers: a, useful: u, voice: voice.value.trim() });
    closeSheet(); tab = 'me'; render(); toast('回答を残しました。下の「試用の指標」で結果を見られます。');
  } }, motivationFields(), radios('useful', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], null, '成長の記録は自分の役に立つ'),
  field('言葉で役に立った・うるさいと感じたもの（任意）', voice), err, h('button', { type: 'submit', class: 'primary wide' }, '回答する'));
  add(body, [h('p', null, '開始日と同じ3問です。前の回答を思い出さずに、今の感じで選んでください。図鑑も一度開いて見返してください。'), form]);
}

function weekView() {
  var t = today(), w = weekOf(weekShift), out = [], cur = weekOf(0);
  if (S.startDate && !S.motivation.day14 && L.diffDays(S.startDate, t) >= 13) out.push(h('div', { class: 'notice' }, h('p', null, '使い始めて14日目です。'), btn('3問に答える', day14Sheet, 'primary')));
  if (S.lastAt && now() - S.lastAt > 3 * 86400e3) out.push(h('div', { class: 'notice' }, h('p', null, '前回の記録はそのまま残っています。今日は1件だけ選んで始められます。')));
  if (!S.plans[cur] && quests().length) out.push(h('div', { class: 'notice' }, h('p', null, '今週の計画はまだです。'), btn('週の計画をする', function () { weekShift = 0; planSheet(); }, 'primary')));
  if (!S.reviews[cur] && t >= L.addDays(cur, 6)) out.push(h('div', { class: 'notice' }, h('p', null, '週の終わりです。'), btn('振り返る', function () { reviewSheet(0); }, 'primary')));

  var prev = L.addDays(cur, -7);
  if (!S.reviews[prev] && S.startDate && S.startDate < cur && t <= L.addDays(cur, 2)) out.push(h('div', { class: 'notice' }, h('p', null, '前の週（' + md(prev) + 'から）の振り返りがまだです。'), btn('前の週を振り返る', function () { reviewSheet(-1); }, 'primary')));

  /* 今日 */
  var items = todayItems(), retries = dueRetries().slice(0, 3), limit = showAllToday ? items.length : 3;
  var sec = [h('h2', { id: 'h-today' }, '今日 ' + mdw(t))];
  items.slice(0, limit).forEach(function (q, i) { sec.push(questCard(q, t, i === 0)); });
  if (items.length > 3 && !showAllToday) sec.push(btn('ほかの予定も見る', function () { showAllToday = true; render(); }, 'wide quiet'));
  retries.forEach(function (y) { sec.push(retryCard(y)); });
  var carried = carriedOver(items);
  if (carried.length) sec.push(h('div', { class: 'card carried' }, h('h3', null, '持ち越し'), carried.slice(0, 3).map(function (q) {
    var late = q.due && q.due < t;
    return h('div', { class: 'carry' },
      h('button', { type: 'button', class: 'link', onclick: function () { questSheet(q.id); } }, q.name),
      h('small', null, late ? '期限（' + md(q.due) + '）を過ぎました' : '予定は' + md(q.plans[0].day) + 'でした'),
      h('div', { class: 'acts' }, btn('今日やる', function () { takeToday(q); }, '', { 'aria-label': q.name + 'を今日やる' }),
        btn('完了', function () { finishSheet(q); }, '', { 'aria-label': q.name + 'の完了' }),
        btn('ずらす・手放す', function () { moveSheet(q, q.plans[0] && q.plans[0].day); }, 'quiet', { 'aria-label': q.name + 'をずらす・手放す' })));
  }), carried.length > 3 ? h('p', { class: 'note' }, 'ほかは下の週の予定にあります。') : null));
  if (!items.length) {
    var sug = quests().filter(function (q) { return carried.indexOf(q) < 0 && (q.kind === 'long' ? !q.sessions[t] : L.isActive(q)); })
      .sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : 1; }).slice(0, 3);
    if (!quests().length && !retries.length) sec.push(h('div', { class: 'empty' }, art('avatar', 3, 'あなたのアバター'), h('p', null, '最初の1件を「追加」から入れてください。')));
    else if (sug.length) sec.push(h('div', { class: 'card' }, h('p', null, '今日の分はまだ決まっていません。1件だけ選んで始められます。'),
      h('ul', { class: 'rows' }, sug.map(function (q) { return h('li', null, btn(q.name, function () { questSheet(q.id); }, 'link'), btn('今日やる', function () { takeToday(q); }, '', { 'aria-label': q.name + 'を今日やる' })); }))));
    else if (!retries.length && !carried.length) sec.push(h('p', { class: 'note' }, '今日の予定はありません。'));
  }
  out.push(h('section', { 'aria-labelledby': 'h-today' }, sec));

  /* 今週の進み */
  var goals = quests().filter(function (q) {
    if (!q.acceptedAt || L.dayOf(q.acceptedAt) > L.addDays(w, 6)) return false;
    if (q.kind === 'long') return true;
    return q.status !== 'done' && q.status !== 'letgo' ? true : inWeek(q.resultAt, w);
  });
  var lines = goals.map(function (q) {
    var text;
    if (q.kind === 'long') {
      var k = Object.keys(q.sessions).filter(function (d) { return d >= w && d < L.addDays(w, 7); }).length;
      text = h('span', null, '別の日に ' + '■'.repeat(Math.min(k, q.perWeek)) + '□'.repeat(Math.max(0, q.perWeek - k)) + ' ' + k + '/' + q.perWeek + '回');
    } else text = h('span', null, q.status === 'done' ? '完了' : q.status === 'open' && q.due ? '未提出' : statusText(q));
    return h('li', null, btn(q.name, function () { questSheet(q.id); }, 'link'), text);
  });
  out.push(h('section', { 'aria-labelledby': 'h-prog' }, h('h2', { id: 'h-prog' }, weekShift ? '週の進み（' + md(w) + 'から）' : '今週の進み'),
    h('div', { class: 'stats' }, h('p', null, h('small', null, 'できるようになった'), h('b', null, weekLearned(weekShift).length + '')), h('p', null, h('small', null, '解けた'), h('b', null, weekSolved(null, weekShift) + '問'))),
    lines.length ? h('ul', { class: 'rows' }, lines) : h('p', { class: 'note' }, '今週に入れたクエストはまだありません。')));

  /* 7日 */
  var res = reserveDay(w), daysEls = [], placed = {};
  var allRetry = yets().filter(function (y) { return !y.defeated; });
  [0, 1, 2, 3, 4, 5, 6].forEach(function (i) {
    var d = L.addDays(w, i), rows = [];
    function row(label, name, fn, cls) { rows.push(h('li', { class: cls || '' }, h('button', { type: 'button', onclick: fn }, h('small', null, label), h('span', null, name)))); }
    quests().forEach(function (q) {
      var p = planOn(q, d), child = q.parent ? '└ ' : '';
      if (q.kind === 'long') {
        if (q.sessions[d]) { placed[q.id] = true; row('取り組んだ', q.name, function () { questSheet(q.id); }, 'fin'); }
        else if (p) { placed[q.id] = true; row(p.time || '長期', q.name, function () { questSheet(q.id); }); }
      } else if (q.status === 'done') { if (L.dayOf(q.doneAt) === d) row('できた', child + q.name, function () { questSheet(q.id); }, 'fin'); }
      else {
        if (p) { placed[q.id] = true; row((p.time ? p.time + ' ' : '') + (L.isActive(q) ? (q.startAt != null ? '作業中' : '予定') : statusText(q)), child + q.name, function () { questSheet(q.id); }); }
        if (q.due === d && !(p && p.day === d)) row('提出期限', child + q.name, function () { questSheet(q.id); }, 'due');
      }
    });
    if (d >= t) allRetry.filter(function (y) { var r = L.retryDue(y); return (r < t ? t : r) === d; }).slice(0, 3).forEach(function (y) { row('再挑戦', y.text, function () { yetDetail(y.id); }, 'again'); });
    daysEls.push(h('li', { class: 'day' + (d === t ? ' is-today' : '') },
      h('h3', null, mdw(d), d === t ? h('span', { class: 'tag' }, '今日') : null, d === res ? h('span', { class: 'tag' }, '予備日') : null, i === 6 ? h('span', { class: 'tag' }, '振り返り') : null),
      rows.length ? h('ul', null, rows) : null));
  });
  var loose = quests().filter(function (q) { return q.acceptedAt && !placed[q.id] && (q.kind === 'long' || q.status !== 'done' && q.status !== 'letgo') && !q.plans.some(function (p) { return p.day >= w && p.day < L.addDays(w, 7); }); });
  var later = quests().filter(function (q) { return q.kind === 'task' && !q.acceptedAt; });
  function nameList(list, title) {
    return list.length ? h('div', { class: 'loose' }, h('h3', null, title), h('ul', { class: 'rows' }, list.map(function (q) {
      return h('li', null, btn(q.name, function () { questSheet(q.id); }, 'link'), q.acceptedAt ? h('small', null, meta(q)) : btn('今週に入れる', function () { takeWeek(q); }, '', { 'aria-label': q.name + 'を今週に入れる' }));
    }))) : null;
  }
  out.push(h('section', { 'aria-labelledby': 'h-week' },
    h('h2', { id: 'h-week' }, '週の予定'),
    h('div', { class: 'weeknav' }, btn('前の週', function () { weekShift--; render(); }), btn('今週', function () { weekShift = 0; render(); }, '', { 'aria-pressed': weekShift === 0 ? 'true' : 'false' }), btn('次の週', function () { weekShift++; render(); })),
    h('ul', { class: 'days' }, daysEls), nameList(loose, '日を決めていない'), nameList(later, 'あとで'),
    h('div', { class: 'two' }, btn('週の計画', planSheet), btn('週の振り返り', function () { reviewSheet(weekShift); }))));
  return out;
}
