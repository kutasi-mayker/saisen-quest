/* 記録（アバター・能力値・指標）、設定、最初の設定 */
'use strict';
function reasonSheet(key, title) {
  var u = S.unlocks[key], body = sheet(title + 'を手に入れた記録');
  add(body, [h('dl', null, h('dt', null, '日付'), h('dd', null, md(L.dayOf(u.t))), h('dt', null, '理由'), h('dd', null, u.why), h('dt', null, '経過'), h('dd', null, u.past))]);
}
function setSetting(o) { push('settings', o); render(); }
function meView() {
  var a = S.settings.avatar, u = S.unlocks, av = avatar();
  var items = [['ruler', '定規の剣', 'どれかの長期で「できるようになった」1件'], ['pen', 'ペン先の槍', '着手力がレベル2'], ['skin', '衣装の色ちがい', 'やり切る力がレベル2']];
  var marks = items.map(function (it) {
    var key = it[0], got = !!u[key], on = key === 'skin' ? got && S.settings.skin === 1 : av.weapon === key;
    return h('li', null, h('span', null, h('b', null, it[1]), h('small', null, got ? '手に入れました' : '条件: ' + it[2])),
      got ? h('span', { class: 'acts' },
        btn(on ? '外す' : '身につける', function () { setSetting(key === 'skin' ? { skin: on ? 0 : 1 } : { weapon: on ? null : key }); }, '', { 'aria-pressed': on ? 'true' : 'false', 'aria-label': it[1] + (on ? 'を外す' : 'を身につける') }),
        btn('理由', function () { reasonSheet(key, it[1]); }, '', { 'aria-label': it[1] + 'を手に入れた理由' })) : null);
  });
  var HOW = { keep: '日をあけて「できた」で上がります。', start: '「始める」から5分以上たって、完了か「今日はここまで」で上がります。', finish: '単発を「できた」「一部できた」で上がります。' };
  var attrs = ['keep', 'start', 'finish'].map(function (k) {
    var lv = S.levels[k], list = S.ledger.filter(function (x) { return x.attr === k; }).reverse();
    var d = h('details', { class: 'card' }, h('summary', null, h('b', null, L.ATTR_NAME[k] + '　レベル' + lv.level), h('small', null, '合計' + lv.value + ' / 次まで' + lv.next),
      h('span', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.round((L.STEP[k] - lv.next) / L.STEP[k] * 100) + '%' }))),
      list.length ? h('ul', { class: 'rows' }, list.slice(0, 40).map(function (x) { return h('li', null, h('span', null, md(L.dayOf(x.t)) + ' ' + x.text), h('small', null, '+' + x.n)); })) : h('p', { class: 'note' }, HOW[k]));
    d.open = openLedger === k;
    d.ontoggle = function () { if (d.open) openLedger = k; else if (openLedger === k) openLedger = null; };
    return d;
  });
  var m = L.metrics(events, now());
  var headSeg = radios('head', [[0, '装い1'], [1, '装い2']], a.head, '頭の装い'), colorSeg = radios('color', [[0, '色1'], [1, '色2'], [2, '色3']], a.color, '色');
  headSeg.onchange = colorSeg.onchange = function (e) {
    var next = { head: a.head, color: a.color }; next[e.target.name] = +e.target.value; setSetting({ avatar: next });
  };
  return [
    h('section', { 'aria-labelledby': 'h-av' }, h('h2', { id: 'h-av' }, 'アバター'),
      h('div', { class: 'hero' }, art('avatar', 4, 'あなたのアバター')), headSeg, colorSeg,
      h('h3', null, '記録の証'), h('ul', { class: 'rows' }, marks)),
    h('section', { 'aria-labelledby': 'h-at' }, h('h2', { id: 'h-at' }, '能力値'), attrs,
      h('p', null, '解けた数: 今週' + weekSolved(null, 0) + '問、累計' + S.solved.reduce(function (n, x) { return n + x.n; }, 0) + '問')),
    m ? h('section', { 'aria-labelledby': 'h-m' }, h('h2', { id: 'h-m' }, '試用の指標'),
      h('p', { class: 'note' }, md(m.start) + 'から' + md(m.end) + 'まで（今日は' + m.day + '日目）。合格の線は仮の値です。'),
      h('ul', { class: 'metrics' }, m.main.map(function (x) { return h('li', null, h('span', null, x.name), h('b', null, x.value), h('span', { class: 'judge j-' + ({ '合格': 'ok', '直す': 'mid', '不合格': 'ng' }[x.judge] || 'na') }, x.judge), h('small', null, x.line)); })),
      h('p', { class: 'lead' }, m.verdict),
      h('h3', null, '参考の値'), h('ul', { class: 'rows' }, m.ref.map(function (r) { return h('li', null, h('span', null, r[0]), h('b', null, r[1])); })),
      !S.motivation.day14 && m.day >= 14 ? btn('14日目の3問に答える', day14Sheet, 'primary wide') : null) : null
  ];
}

function exportData() {
  var text = JSON.stringify({ app: 'saisen-quest', version: 1, exportedAt: new Date().toISOString(), events: events }, null, 1);
  var name = 'saisen-quest-' + today() + '.json';
  var done = function () { toast('書き出しました。'); };
  try {
    var file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(done, function (err) { if (!err || err.name !== 'AbortError') copySheet(text); });
      return;
    }
  } catch (e) { /* 下の保存に進む */ }
  var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  var a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  done();
}
/* 共有できないときは、内容を写して控える */
function copySheet(text) {
  var body = sheet('書き出し');
  var box = h('textarea', { rows: 8, readonly: true, 'aria-label': '書き出す内容' }); box.value = text;
  add(body, [h('p', null, '共有できませんでした。下の内容をコピーして、メモなどに貼って残してください。'), box,
    btn('コピーする', function () {
      box.select();
      var ok = function () { toast('コピーしました。'); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () { toast('コピーできませんでした。内容を長押しして選んでください。'); });
      else { document.execCommand('copy'); ok(); }
    }, 'primary wide')]);
}
function wipeSheet() {
  var body = sheet('全削除');
  add(body, [h('p', null, 'この端末の記録をすべて消します。元に戻せません。先に書き出しておくと、控えが残ります。'),
    S && S.startDate ? btn('先に書き出す', exportData, 'wide') : null,
    btn('すべて消す', function () {
      /* 再読み込みの直前の「操作時間」の記録で、消した内容を書き戻さないように先に手放す */
      events = []; S = null;
      localStorage.removeItem(KEY); location.reload();
    }, 'wide danger')]);
}
function settingsView() {
  var font = select([[1, '標準'], [1.15, '大きい'], [1.3, '特大']], S.settings.font, { onchange: function () { setSetting({ font: +font.value }); } });
  var dow = select([0, 1, 2, 3, 4, 5, 6].map(function (i) { return [i, DOW[i] + '曜日']; }), S.settings.dow, { onchange: function () { weekShift = 0; setSetting({ dow: +dow.value }); } });
  var hidden = S.order.map(function (i) { return S.quests[i]; }).filter(function (q) { return q.hidden; }).map(function (q) { return { id: { qid: q.id }, name: q.name }; })
    .concat(S.yetOrder.map(function (i) { return S.yets[i]; }).filter(function (y) { return y.hidden; }).map(function (y) { return { id: { yid: y.id }, name: y.text }; }));
  return [
    h('section', { 'aria-labelledby': 'h-s' }, h('h2', { id: 'h-s' }, '設定'), field('文字の大きさ', font), field('週の初めの曜日', dow)),
    h('section', { 'aria-labelledby': 'h-d' }, h('h2', { id: 'h-d' }, 'データ'),
      h('p', null, '記録はこの端末の中だけに保存し、外へは送りません。週に1回、書き出して控えを残してください。'),
      btn('書き出す', exportData, 'primary wide'), btn('全削除', wipeSheet, 'wide danger')),
    h('section', { 'aria-labelledby': 'h-hid' }, h('h2', { id: 'h-hid' }, '一覧から隠したもの'),
      hidden.length ? h('ul', { class: 'rows' }, hidden.map(function (x) { return h('li', null, h('span', null, x.name), btn('戻す', function () { var o = { hidden: false }; for (var k in x.id) o[k] = x.id[k]; push('hide', o); render(); }, '', { 'aria-label': x.name + 'を戻す' })); })) : h('p', { class: 'note' }, 'ありません。')),
    h('section', { 'aria-labelledby': 'h-use' }, h('h2', { id: 'h-use' }, '使い方の約束'),
      h('p', null, '通知はありません。開く時刻を決めて、時計アプリに入れておくのがおすすめです。'),
      h('p', null, 'iPhoneではホーム画面に追加してから使ってください。Safariのタブとは保存場所が別になることがあります。'))
  ];
}

function setupView() {
  var av = { head: 0, color: 0 };
  var cv = h('canvas', { role: 'img', 'aria-label': 'あなたのアバター', class: 'art' });
  function paint() { try { window.Art.draw(cv, 'avatar', { scale: 4, avatar: { head: av.head, color: av.color, weapon: null, skin: 0 } }); } catch (e) { /* 絵がなくても進める */ } }
  var err = h('p', { class: 'error', role: 'alert' });
  var dow = select([0, 1, 2, 3, 4, 5, 6].map(function (i) { return [i, DOW[i] + '曜日']; }), 1);
  var standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
  var form = h('form', { onsubmit: function (ev) {
    ev.preventDefault();
    var a = answers(form); if (!a) { err.textContent = '3問すべてに答えてください。'; return; }
    push('setup', { dow: +dow.value, avatar: av });
    push('motivation', { when: 'start', answers: a });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    render(); window.scrollTo(0, 0); addSheet();
  } },
  h('section', null, h('h2', null, 'アバターを作る'), h('div', { class: 'hero' }, cv),
    radios('head', [[0, '装い1'], [1, '装い2']], 0, '頭の装い'), radios('color', [[0, '色1'], [1, '色2'], [2, '色3']], 0, '色')),
  h('section', null, h('h2', null, '週の初め'), field('計画を立てる曜日', dow)),
  h('section', null, h('h2', null, '今の感じを3問'), h('p', { class: 'note' }, '14日目にも同じことを聞きます。'), motivationFields()),
  err, h('button', { type: 'submit', class: 'primary wide' }, '始める'));
  form.onchange = function () { av.head = +picked(form, 'head'); av.color = +picked(form, 'color'); paint(); };
  paint();
  return [h('p', null, '「できなかったことが、できるようになった」を残します。記録はこの端末の中だけです。'),
    standalone ? null : h('div', { class: 'notice' }, h('p', null, 'iPhoneでは、先に共有ボタンから「ホーム画面に追加」して、そのアイコンから始めてください。ここで始めた記録は移らないことがあります。')),
    form];
}
