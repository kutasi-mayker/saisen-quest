/* 図鑑: 再戦の記録、身につけたこと、使い方の傾向 */
'use strict';
var TL = { today: '今日はできた', again: 'もう一度', relearned: 'またできた', learned: 'できた' };
var TYPE_WORD = { learned: 'できるようになったこと', experienced: '経験したこと' };
function kindTag(type) { return h('span', { class: 'kind ' + type }, TYPE_WORD[type]); }
function itemArt(type, scale) { return art('item', scale, TYPE_WORD[type] + 'の巻物', { itemType: type }); }
function itemButton(it, tail) {
  return h('button', { type: 'button', class: 'item', onclick: function () { openItem(it.key); } }, itemArt(it.type, 1.6),
    h('span', null, h('b', null, it.name), h('small', null, kindTag(it.type), tail || '')), h('span', { class: 'lv' }, 'Lv ' + it.level));
}
/* 開き直した回数。手に入れた直後は数えない */
function openItem(key) {
  var it = L.items(S).filter(function (x) { return x.key === key; })[0];
  if (it && now() - it.t >= 2 * 60e3) push('itemOpen', { key: key });
  itemSheet(key);
}
function itemSheet(key, shortNote) {
  var it = L.items(S).filter(function (x) { return x.key === key; })[0];
  if (!it) { closeSheet(); return; }
  var body = sheet('身につけたこと');
  var y = it.yid ? S.yets[it.yid] : null, q = it.qid ? S.quests[it.qid] : null, t = today();
  var got = L.dayOf(it.t), usable = got < t && it.lastDay < t;
  var name = input('text', { maxlength: 60, value: it.name });
  add(body, [
    h('div', { class: 'zhead' }, itemArt(it.type, 2.4), h('div', null, kindTag(it.type), h('p', { class: 'lead' }, it.name), h('p', { class: 'lv' }, 'Lv ' + it.level))),
    shortNote ? h('p', { class: 'lead', role: 'status' }, shortNote) : null,
    btn('また使えた（手がかりを見ずに）', function () {
      var e = push('reuse', { key: it.key, from: null }); render();
      var lv = L.items(S).filter(function (x) { return x.key === key; })[0].level;
      itemSheet(key, 'Lv ' + lv + ' に上がりました。'); toast('また使えた記録を残しました。', e.id);
    }, 'primary wide', { disabled: !usable }),
    usable ? null : h('p', { class: 'note' }, got >= t ? '手に入れた日は上がりません。日をあけて使えたら押してください。' : '今日の分は数えました。'),
    h('dl', null,
      y ? [h('dt', null, '落とした敵'), h('dd', null, '結び目の主: ' + y.text), h('dt', null, '止まった日'), h('dd', null, md(L.dayOf(y.createdAt)))]
        : [h('dt', null, '落とした敵'), h('dd', null, q ? 'ランク' + rankOf(q) + 'のモンスター' : '')],
      h('dt', null, 'できた日'), h('dd', null, md(got)),
      y && y.note ? [h('dt', null, '一言'), h('dd', null, y.note)] : null,
      h('dt', null, '元のクエスト'), h('dd', null, q ? q.name : fieldName(it.long)),
      y && y.history.length > 1 ? [h('dt', null, '経過'), h('dd', null, y.history.map(function (x) { return md(L.dayOf(x.t)) + ' ' + TL[x.type]; }).join('、'))] : null),
    h('h3', null, '使った日'),
    it.uses.length ? h('ul', { class: 'rows' }, it.uses.slice().reverse().map(function (u) {
      return h('li', null, h('span', null, md(u.day) + (u.from ? '　' + u.from : '')),
        u.eventId ? btn('取り消す', function () { if (undo(u.eventId)) itemSheet(key); }, 'quiet', { 'aria-label': md(u.day) + 'の「また使えた」を取り消す' }) : null);
    })) : h('p', { class: 'note' }, 'まだありません。'),
    y && y.defeated ? btn('もう一度（使えなくなった）', function () { again(y); }, 'wide') : null,
    y && !y.defeated && !L.triedOn(y, today()) ? btn('手がかりなしでできた（再挑戦）', function () { retry(y); }, 'wide') : null,
    h('details', null, h('summary', null, '名前を直す'), field('何ができるようになった?', name),
      btn('直した名前を保存', function () {
        var v = name.value.trim(); if (!v || v === it.name) return;
        var e = y ? push('itemName', { yid: y.id, name: v }) : push('item', { qid: q.id, name: v });
        render(); itemSheet(key); toast('名前を直しました。', e.id);
      }, 'wide'))]);
}

function remainText(n) { var m = L.nextMilestone(n); return '次の節目（' + m.next + '）まで あと' + m.remaining + 'つ'; }
function itemsView() {
  var all = L.items(S), shown = all.filter(function (i) { return !i.hidden; });
  function count(list, type) { return list.filter(function (i) { return i.type === type; }).length; }
  var total = count(all, 'learned'), exp = count(all, 'experienced');
  var fields = [];
  shown.forEach(function (i) { var k = i.long || ''; if (fields.indexOf(k) < 0) fields.push(k); });
  return [h('section', { 'aria-labelledby': 'h-items' }, h('h2', { id: 'h-items' }, '身につけたこと'),
    h('div', { class: 'stats' }, h('p', null, h('small', null, 'できるようになったこと'), h('b', null, String(total)), h('small', null, remainText(total)))),
    h('p', { class: 'note' }, '経験したこと: ' + exp),
    fields.length ? null : h('p', { class: 'note' }, '「まだ」を日をあけてできると、巻物が1つ手に入ります。')),
    fields.map(function (k) {
      var mine = all.filter(function (i) { return (i.long || '') === k; }), n = count(mine, 'learned');
      return h('section', null, h('h3', null, fieldName(k)),
        h('p', null, 'できるようになったこと ' + n + '　/　' + remainText(n)),
        count(mine, 'experienced') ? h('p', { class: 'note' }, '経験したこと: ' + count(mine, 'experienced')) : null,
        shown.filter(function (i) { return (i.long || '') === k; }).map(function (i) { return itemButton(i, md(L.dayOf(i.t))); }));
    })];
}

function trendsView() {
  var all = L.items(S), keys = [];
  all.forEach(function (i) { var k = i.long || ''; if (!i.hidden && keys.indexOf(k) < 0) keys.push(k); });
  yets().forEach(function (y) { var k = y.long || ''; if (keys.indexOf(k) < 0) keys.push(k); });
  if (zfield !== 'all' && keys.indexOf(zfield) < 0) zfield = 'all';
  var sel = select([['all', 'すべての分野']].concat(keys.map(function (k) { return [k, fieldName(k)]; })), zfield, { onchange: function () { zfield = sel.value; render(); } });
  var tr = L.trends(S, today(), zfield === 'all' ? undefined : zfield);
  function wait() { return h('p', { class: 'note' }, '記録がたまると、傾向が見えてきます（「また使えた」の記録が5件から）。'); }
  return [h('section', { 'aria-labelledby': 'h-tr' }, h('h2', { id: 'h-tr' }, '使い方の傾向'), field('分野', sel),
    h('p', { class: 'note' }, '記録の事実を並べています。よく使う＝得意とは限りません。')),
    h('section', null, h('h3', null, 'よく使っている（直近30日）'),
      !tr.enough ? wait() : tr.often.length ? tr.often.map(function (x) { return itemButton(x.item, '使った日 ' + x.days + '日'); }) : h('p', { class: 'note' }, '直近30日の記録はありません。')),
    h('section', null, h('h3', null, 'しばらく使っていない（14日以上）'),
      !tr.enough ? wait() : tr.idle.length ? tr.idle.map(function (x) { return itemButton(x.item, x.days + '日前から'); }) : h('p', { class: 'note' }, '当てはまるものはありません。')),
    h('section', null, h('h3', null, 'つまずきやすいところ'),
      tr.stuck.length ? h('ul', { class: 'rows' }, tr.stuck.map(function (r) {
        return h('li', null, btn(fieldName(r.long), function () { zfield = r.long; zview = 'enemy'; render(); window.scrollTo(0, 0); }, 'link'), h('span', null, '「まだ」' + r.open + '件・「もう一度」' + r.again + '回'));
      })) : h('p', { class: 'note' }, '残っている「まだ」はありません。'))];
}

function enemyView() {
  var only = zfield === 'all' ? null : zfield;
  var all = yets().filter(function (y) { return only === null || (y.long || '') === only; });
  var learned = all.filter(function (y) { return y.learnedAt; }).sort(function (a, b) { return b.learnedAt - a.learnedAt; });
  var open = all.filter(function (y) { return !y.defeated; });
  var done = quests().filter(function (q) { return q.kind === 'task' && q.status === 'done'; }).sort(function (a, b) { return b.doneAt - a.doneAt; });
  return [
    only === null ? null : h('div', { class: 'notice' }, h('p', null, '分野で絞り込み中: ' + fieldName(only)), btn('すべて表示する', function () { zfield = 'all'; render(); })),
    h('section', { 'aria-labelledby': 'h-z' }, h('h2', { id: 'h-z' }, '再戦図鑑'),
      learned.length ? learned.map(function (y) {
        var from = L.dayOf(y.createdAt), to = L.dayOf(y.learnedAt);
        return h('article', { class: 'card' },
          h('div', { class: 'zhead' }, art('yet', 0.9, '結び目の主の絵'), h('h3', null, '結び目の主: ' + y.text)),
          h('dl', null, h('dt', null, '止まった日'), h('dd', null, md(from)), h('dt', null, 'できた日'), h('dd', null, md(to) + '（' + L.diffDays(from, to) + '日後）'),
            y.long && S.quests[y.long] ? [h('dt', null, '長期'), h('dd', null, S.quests[y.long].name)] : null,
            y.note ? [h('dt', null, '一言'), h('dd', null, y.note)] : null,
            y.history.length > 1 ? [h('dt', null, '経過'), h('dd', null, y.history.map(function (x) { return md(L.dayOf(x.t)) + ' ' + TL[x.type]; }).join('、'))] : null),
          h('div', { class: 'acts' }, y.defeated ? btn('もう一度', function () { again(y); }) : h('span', { class: 'badge' }, '再挑戦の候補'), btn('名前・一言', function () { noteSheet(y.id, y.text); }, 'quiet'), btn('詳しく', function () { yetDetail(y.id); }, 'quiet')));
      }) : h('p', { class: 'note' }, '「まだできない」を日をあけてできると、ここに止まった日とできた日が並びます。')),
    h('section', { 'aria-labelledby': 'h-next' }, h('h2', { id: 'h-next' }, 'これからできること'),
      open.length ? h('ul', { class: 'rows' }, open.map(function (y) { return h('li', null, btn(y.text, function () { yetDetail(y.id); }, 'link'), h('small', null, '候補 ' + md(L.retryDue(y)))); })) : h('p', { class: 'note' }, '今はありません。'),
      btn('「まだ」を残す', function () { yetSheet(''); }, 'wide')),
    h('section', { 'aria-labelledby': 'h-done' }, h('h2', { id: 'h-done' }, '出せたもの'),
      done.length ? h('ul', { class: 'rows' }, done.slice(0, 50).map(function (q) { return h('li', null, art(rankOf(q), 0.8, 'モンスターの絵'), btn(q.name, function () { questSheet(q.id); }, 'link'), h('small', null, md(L.dayOf(q.doneAt)) + (q.late ? ' 期限後' : ''))); })) : h('p', { class: 'note' }, '完了した単発がここに並びます。'))
  ];
}

function zukanView() {
  var tabs = [['enemy', '敵の記録'], ['items', '身につけたこと'], ['trend', '使い方の傾向']];
  return [h('div', { class: 'switch', role: 'group', 'aria-label': '図鑑の中の切り替え' }, tabs.map(function (t) {
    return btn(t[1], function () { zview = t[0]; if (t[0] !== 'trend') zfield = 'all'; render(); window.scrollTo(0, 0); }, '', { 'aria-pressed': zview === t[0] ? 'true' : 'false' });
  })), zview === 'items' ? itemsView() : zview === 'trend' ? trendsView() : enemyView()];
}
