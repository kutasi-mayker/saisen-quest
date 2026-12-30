/* 計算だけを置くファイル。画面・保存には触れない。
   状態はすべて出来事の列(events)から replay で作り直す。ブラウザでは Logic、Node では require で使う。 */
(function (root) {
'use strict';

var H12 = 12 * 3600e3, MIN = 60e3;
var SIZE_PT = { 1: 10, 2: 20, 3: 40 };
var WEIGHT = { 1: 1.0, 2: 1.25, 3: 1.5 };
var SIZE_NAME = { 1: '小', 2: '中', 3: '大' };
var HEAVY_NAME = { 1: '軽い', 2: '少し重い', 3: 'かなり重い' };
var STEP = { keep: 5, start: 10, finish: 100 };
var ATTR_NAME = { finish: 'やり切る力', start: '着手力', keep: '定着力' };
var BOSS = { 1: 'C', 5: 'B', 15: 'A' };

/* ---- 日付 ---- */
function pad(n) { return (n < 10 ? '0' : '') + n; }
function dayOf(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function toDate(day) { var p = String(day).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
function addDays(day, n) { var d = toDate(day); d.setDate(d.getDate() + n); return dayOf(d.getTime()); }
function diffDays(a, b) { return Math.round((toDate(b) - toDate(a)) / 86400e3); }
function weekStart(day, dow) { return addDays(day, -((toDate(day).getDay() - dow + 7) % 7)); }
function atTime(day, hm) { var d = toDate(day), p = hm.split(':'); d.setHours(+p[0], +p[1], 0, 0); return d.getTime(); }
function isDay(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function isTime(s) { return typeof s === 'string' && /^\d{2}:\d{2}$/.test(s); }

/* ---- 点とランク ---- */
function points(size, heavy) { return Math.round((SIZE_PT[size] || 20) * (WEIGHT[heavy] || 1.25)); }
function rank(pt) { return pt >= 50 ? 'S' : pt >= 30 ? 'A' : pt >= 15 ? 'B' : 'C'; }
function level(attr, v) { var s = STEP[attr]; return { value: v, level: Math.floor(v / s) + 1, next: s - (v % s) }; }

/* ---- 難易度の初期値(言葉から。文の意味は理解しない) ---- */
var TASK_WORDS = [
  [/レポート|論文|卒論|ES|エントリーシート/i, 3, 3], [/発表|スライド|プレゼン|資料/, 3, 2], [/テスト勉強|試験勉強/, 3, 3],
  [/返信|連絡|出欠|返事|メール|LINE/i, 1, 1], [/申し込み|申込|支払|提出物を出す|コピー|印刷/, 1, 2],
  [/予約|問い合わせ|面接|相談/, 2, 3], [/宿題|課題|小テスト|予習|復習/, 2, 2], [/掃除|洗濯|買い/, 2, 1]
];
var LONG_WORDS = [
  [/数学|微分|積分|物理|統計/, 3, 3], [/語学|英語|英会話|TOEIC|単語/i, 2, 3], [/筋トレ|運動|ランニング|懸垂/, 2, 3],
  [/楽器|ピアノ|ギター|制作|作曲|絵/, 1, 3], [/プログラミング|コード/, 2, 2]
];
function suggest(name, kind) {
  var table = kind === 'long' ? LONG_WORDS : TASK_WORDS;
  for (var i = 0; i < table.length; i++) if (table[i][0].test(name)) {
    return kind === 'long' ? { heavy: table[i][1], perWeek: table[i][2] } : { size: table[i][1], heavy: table[i][2] };
  }
  return kind === 'long' ? { heavy: 2, perWeek: 2 } : { size: 2, heavy: 2 };
}

/* ---- 出来事から状態を作る ---- */
function voided(events) {
  var v = {};
  events.forEach(function (e) { if (e && e.type === 'undo') v[e.target] = true; });
  return v;
}
function live(events) {
  var v = voided(events);
  return events.filter(function (e) { return e && typeof e === 'object' && typeof e.t === 'number' && isFinite(e.t) && e.type !== 'undo' && !v[e.id]; });
}

function replay(events) {
  var s = {
    settings: { dow: 1, avatar: { head: 0, color: 0 }, skin: 0, weapon: null, font: 1 },
    startDate: null, motivation: {}, quests: {}, order: [], yets: {}, yetOrder: [],
    attrs: { finish: 0, start: 0, keep: 0 }, ledger: [], solved: [], reserve: {}, plans: {}, reviews: {},
    lastAt: null, outcome: {}, uses: {}
  };
  function give(attr, n, e, text) { if (n > 0) { s.attrs[attr] += n; s.ledger.push({ attr: attr, n: n, t: e.t, text: text, eventId: e.id }); } }
  function quest(id) { return Object.prototype.hasOwnProperty.call(s.quests, id) ? s.quests[id] : null; }
  function yet(id) { return Object.prototype.hasOwnProperty.call(s.yets, id) ? s.yets[id] : null; }
  /* 着手力: 始めるから5分以上。単発は1件1回、長期は1日1回 */
  function awardStart(q, e) {
    if (q.startAt == null) return 0;
    var st = q.startAt, plan = q.startPlan; q.startAt = null; q.startPlan = null;
    if (e.t - st < 5 * MIN) return 0;
    var day = dayOf(st);
    if (q.kind === 'task' ? q.startGiven : q.startDays[day]) return 0;
    var n = q.heavy;
    if (plan) { var p = atTime(plan.day, plan.time); if (p - plan.setAt >= 30 * MIN && Math.abs(st - p) <= 30 * MIN) n += 1; }
    if (q.kind === 'task') q.startGiven = true; else q.startDays[day] = true;
    give('start', n, e, q.name);
    return n;
  }

  live(events).forEach(function (e) {
    var q, y;
    if (e.type !== 'use') s.lastAt = e.t;
    switch (e.type) {
      case 'setup':
        s.startDate = dayOf(e.t);
        if (e.dow >= 0 && e.dow <= 6) s.settings.dow = e.dow;
        if (e.avatar) s.settings.avatar = { head: e.avatar.head ? 1 : 0, color: [0, 1, 2].indexOf(e.avatar.color) >= 0 ? e.avatar.color : 0 };
        break;
      case 'settings':
        ['dow', 'avatar', 'skin', 'weapon', 'font'].forEach(function (k) { if (e[k] !== undefined) s.settings[k] = e[k]; });
        break;
      case 'motivation':
        if (e.when === 'start' || e.when === 'day14') s.motivation[e.when] = { answers: e.answers || [], useful: e.useful, voice: e.voice, t: e.t };
        break;
      case 'create':
        if (!e.qid || typeof e.name !== 'string') break;
        q = { id: e.qid, kind: e.kind === 'long' ? 'long' : 'task', name: e.name, size: SIZE_PT[e.size] ? e.size : 2, heavy: WEIGHT[e.heavy] ? e.heavy : 2,
          perWeek: e.perWeek || 2, parent: e.parent || null, due: isDay(e.due) ? e.due : null, createdAt: e.t, acceptedAt: null,
          plans: [], acceptedWeek: null, startedAt: null, recordedAs: null, status: 'open', resultAt: null, doneAt: null, late: false, earned: 0, startAt: null, startGiven: false, startDays: {},
          sessions: {}, hidden: false, regSec: e.regSec, item: null };
        s.quests[q.id] = q; s.order.push(q.id);
        break;
      case 'edit':
        q = quest(e.qid); if (!q) break;
        if (typeof e.name === 'string' && e.name) q.name = e.name;
        if (e.due !== undefined) q.due = isDay(e.due) ? e.due : null;
        if (e.parent !== undefined && q.kind === 'task') q.parent = e.parent || null;
        if (!sizeLock(q)) { if (SIZE_PT[e.size]) q.size = e.size; if (WEIGHT[e.heavy]) q.heavy = e.heavy; }
        if (e.perWeek) q.perWeek = e.perWeek;
        break;
      case 'accept':
        q = quest(e.qid); if (q && !q.acceptedAt) { q.acceptedAt = e.t; q.acceptedWeek = isDay(e.week) ? e.week : null; }
        break;
      case 'plan': /* from があれば、その日の予定を移す */
        q = quest(e.qid); if (!q || !q.acceptedAt) break;
        if (q.kind === 'task') q.plans = [];
        else q.plans = q.plans.filter(function (p) { return p.day !== e.from && p.day !== e.day; });
        if (isDay(e.day)) q.plans.push({ day: e.day, time: isTime(e.time) ? e.time : '', place: e.place || '', setAt: e.t });
        if (isDay(e.day)) q.active = true;
        break;
      case 'start':
        q = quest(e.qid); if (!q || !q.acceptedAt) break;
        q.startAt = e.t; q.startedAt = e.t;
        var today = dayOf(e.t);
        q.startPlan = null;
        q.plans.forEach(function (p) { if (p.day === today && p.time) q.startPlan = p; });
        if (q.status !== 'done') q.status = 'working';
        break;
      case 'pause': /* 今日はここまで */
        q = quest(e.qid); if (!q || !q.acceptedAt) break;
        q.sessions[dayOf(e.t)] = true;
        q.recordedAs = q.recordedAs || 'pause';
        s.outcome[e.id] = { start: awardStart(q, e) };
        break;
      case 'result':
        q = quest(e.qid); if (!q || q.kind !== 'task' || !q.acceptedAt || q.status === 'done') break;
        var got = awardStart(q, e), full = points(q.size, q.heavy), add = 0;
        if (e.result === 'done') add = full - q.earned;
        else if (e.result === 'partial') add = Math.max(0, Math.round(full / 2) - q.earned);
        else if (e.result !== 'fail') break;
        /* 一部できた後の「できなかった」は、前の一部できたを消さない */
        q.status = (e.result === 'fail' && q.earned > 0) ? 'partial' : e.result;
        q.earned += add; q.resultAt = e.t; q.active = false; q.recordedAs = 'result';
        q.late = !!(q.due && dayOf(e.t) > q.due);
        if (e.result === 'done') { q.doneAt = e.t; }
        give('finish', add, e, q.name);
        s.outcome[e.id] = { start: got, finish: add, late: q.late, rank: rank(full) };
        break;
      case 'letgo':
        q = quest(e.qid); if (!q || q.status === 'done') break;
        q.status = 'letgo'; q.recordedAs = 'letgo'; q.resultAt = e.t; q.startAt = null; q.active = false; q.plans = q.kind === 'long' ? [] : q.plans;
        break;
      case 'yet':
        if (!e.yid || typeof e.text !== 'string') break;
        y = { id: e.yid, long: e.long || null, fromTask: e.fromTask || null, text: e.text, createdAt: e.t, baseAt: e.t, retryDay: null,
          learnedAt: null, doneAt: null, defeated: false, note: '', itemName: null, history: [], hidden: false };
        s.yets[y.id] = y; s.yetOrder.push(y.id);
        break;
      case 'retryDay':
        y = yet(e.yid); if (y && isDay(e.day)) y.retryDay = e.day;
        break;
      case 'retry': /* できた */
        y = yet(e.yid); if (!y || y.defeated) break;
        var ok = e.t - y.baseAt >= H12 && dayOf(e.t) > dayOf(y.baseAt), kind = 'today', boss = null;
        if (ok) {
          y.defeated = true; y.doneAt = e.t;
          if (!y.learnedAt) {
            kind = 'learned'; y.learnedAt = e.t; give('keep', 1, e, y.text);
            if (y.long) boss = BOSS[learnedCount(s, y.long)] || null;
          } else kind = 'relearned';
        }
        y.history.push({ t: e.t, type: kind });
        s.outcome[e.id] = { kind: kind, boss: boss };
        break;
      case 'note':
        y = yet(e.yid); if (y) y.note = e.text || '';
        break;
      case 'itemName': /* 長期の落とし物の名前。能力値と点には使わない */
        y = yet(e.yid); if (y && typeof e.name === 'string' && e.name.trim()) y.itemName = e.name.trim();
        break;
      case 'item': /* 単発の落とし物(任意)。できた単発だけ */
        q = quest(e.qid);
        if (q && q.kind === 'task' && q.status === 'done' && typeof e.name === 'string' && e.name.trim()) q.item = { name: e.name.trim(), t: q.item ? q.item.t : e.t };
        break;
      case 'reuse': /* また使えた。日数の数え方は items() */
        if (typeof e.key === 'string') (s.uses['$' + e.key] = s.uses['$' + e.key] || []).push({ t: e.t, from: e.from || null, eventId: e.id });
        break;
      case 'again':
        y = yet(e.yid); if (!y || !y.defeated) break;
        y.defeated = false; y.baseAt = e.t; y.retryDay = null; y.history.push({ t: e.t, type: 'again' });
        break;
      case 'solved':
        q = quest(e.qid); var n = Math.floor(+e.n);
        if (q && n > 0 && n <= 9999) s.solved.push({ qid: e.qid, n: n, t: e.t, eventId: e.id });
        break;
      case 'hide':
        q = quest(e.qid) || yet(e.yid); if (q) q.hidden = !!e.hidden;
        break;
      case 'reserve':
        if (isDay(e.week) && isDay(e.day)) s.reserve[e.week] = e.day;
        break;
      case 'planWeek':
        if (isDay(e.week)) s.plans[e.week] = e.t;
        break;
      case 'review':
        if (isDay(e.week)) s.reviews[e.week] = { good: e.good || '', change: e.change || '', voice: e.voice || '', t: e.t };
        break;
    }
  });
  s.levels = { finish: level('finish', s.attrs.finish), start: level('start', s.attrs.start), keep: level('keep', s.attrs.keep) };
  s.unlocks = unlocks(s);
  return s;
}

function learnedCount(s, longId) {
  return s.yetOrder.filter(function (i) { var y = s.yets[i]; return y.long === longId && y.learnedAt; }).length;
}

/* 身につけたこと。長期は「まだ→できた」で必ず1つ、単発は本人が書いたときだけ。状態から毎回作る */
function items(s) {
  var list = [];
  s.yetOrder.forEach(function (i) {
    var y = s.yets[i]; if (!y.learnedAt) return;
    list.push({ key: 'y:' + y.id, type: 'learned', yid: y.id, qid: y.fromTask, long: y.long, name: y.itemName || y.text,
      renamed: !!y.itemName && y.itemName !== y.text, t: y.learnedAt, hidden: y.hidden });
  });
  s.order.forEach(function (i) {
    var q = s.quests[i]; if (q.kind !== 'task' || q.status !== 'done' || !q.item) return;
    list.push({ key: 'q:' + q.id, type: 'experienced', yid: null, qid: q.id, long: q.parent, name: q.item.name, renamed: false, t: q.doneAt, hidden: q.hidden });
  });
  list.forEach(function (it) {
    var got = dayOf(it.t), byDay = {};
    var recs = (s.uses['$' + it.key] || []).slice();
    if (it.yid) s.yets[it.yid].history.forEach(function (x) { if (x.type === 'relearned') recs.push({ t: x.t, from: null, eventId: null }); });
    recs.sort(function (a, b) { return a.t - b.t; }).forEach(function (r) {
      var d = dayOf(r.t);
      if (d > got && !byDay[d]) byDay[d] = { day: d, t: r.t, from: r.from && s.quests[r.from] ? s.quests[r.from].name : '', eventId: r.eventId };
    });
    it.uses = Object.keys(byDay).sort().map(function (d) { return byDay[d]; });
    it.level = 1 + it.uses.length;
    it.lastDay = it.uses.length ? it.uses[it.uses.length - 1].day : got;
  });
  return list.sort(function (a, b) { return b.t - a.t; });
}

/* 使い方の傾向。field: undefined=全部、''=分野なし、長期のid */
function trends(s, day, field) {
  function inField(long) { return field === undefined || (long || '') === field; }
  var all = items(s), records = all.reduce(function (n, i) { return n + i.uses.length; }, 0);
  var shown = all.filter(function (i) { return !i.hidden && inField(i.long); });
  var enough = records >= 5;
  var often = enough ? shown.map(function (i) {
    return { item: i, days: i.uses.filter(function (u) { var d = diffDays(u.day, day); return d >= 0 && d < 30; }).length };
  }).filter(function (x) { return x.days > 0; }).sort(function (a, b) { return b.days - a.days || (a.item.lastDay < b.item.lastDay ? 1 : -1); }).slice(0, 5) : [];
  var idle = enough ? shown.map(function (i) { return { item: i, days: diffDays(i.lastDay, day) }; })
    .filter(function (x) { return x.days >= 14; }).sort(function (a, b) { return b.days - a.days; }).slice(0, 5) : [];
  var stuck = {};
  s.yetOrder.forEach(function (id) {
    var y = s.yets[id]; if (y.hidden || !inField(y.long)) return;
    var open = y.defeated ? 0 : 1, again = y.history.filter(function (x) { return x.type === 'again'; }).length;
    if (!open && !again) return;
    var k = y.long || '', row = stuck[k] = stuck[k] || { long: k, open: 0, again: 0 };
    row.open += open; row.again += again;
  });
  return { records: records, enough: enough, often: often, idle: idle,
    stuck: Object.keys(stuck).map(function (k) { return stuck[k]; }).sort(function (a, b) { return b.open - a.open || b.again - a.again; }) };
}

/* 次の節目。1・5・15、その後は10ごと */
function nextMilestone(n) {
  var next = n < 1 ? 1 : n < 5 ? 5 : n < 15 ? 15 : 15 + 10 * (Math.floor((n - 15) / 10) + 1);
  return { next: next, remaining: next - n };
}

/* 解放物は条件から毎回決める。取り消しで条件を割れば戻る */
function unlocks(s) {
  var first = null;
  s.yetOrder.forEach(function (i) { var y = s.yets[i]; if (y.long && y.learnedAt && (!first || y.learnedAt < first.learnedAt)) first = y; });
  function crossed(attr) {
    var sum = 0;
    for (var i = 0; i < s.ledger.length; i++) if (s.ledger[i].attr === attr) { sum += s.ledger[i].n; if (sum >= STEP[attr]) return s.ledger[i]; }
    return null;
  }
  var pen = crossed('start'), skin = crossed('finish');
  return {
    ruler: first ? { t: first.learnedAt, why: '「' + first.text + '」ができるようになった', past: dayOf(first.createdAt) + ' は「まだ」でした' } : null,
    pen: pen ? { t: pen.t, why: '着手力がレベル2になった', past: '「' + pen.text + '」に取りかかった記録で届きました' } : null,
    skin: skin ? { t: skin.t, why: 'やり切る力がレベル2になった', past: '「' + skin.text + '」の記録で届きました' } : null
  };
}

function triedOn(y, day) { return y.history.some(function (x) { return x.type === 'today' && x.t >= y.baseAt && dayOf(x.t) === day; }); }
function retryDue(y) {
  var due = y.retryDay || addDays(dayOf(y.baseAt), 3), last = y.history[y.history.length - 1];
  /* 「今日はできた」の日は候補から外し、早くて翌日にする */
  return last && last.type === 'today' && due <= dayOf(last.t) ? addDays(dayOf(last.t), 1) : due;
}

/* 単発が「これからやる」状態か */
function isActive(q) { return q.status === 'open' || q.status === 'working' || (q.status !== 'done' && q.active === true); }

/* 大きさと重さを直せない理由。直せるときは null。
   単発は「始める」か結果の記録(手放しを含む)があるまで直せる。長期は受注で固定。
   取り消した出来事は replay に入らないので、取り消せばまた直せる */
function sizeLock(q) {
  if (q.kind === 'long') return q.acceptedAt ? 'accept' : null;
  if (q.recordedAs === 'result' || q.recordedAs === 'letgo') return q.recordedAs;
  return q.startedAt != null || q.recordedAs ? 'start' : null;
}

/* 週の計画の「持ち越し」: その週(先の週なら今週)より前の週の目標に入れ、まだ終えていないもの */
function isCarried(q, week, currentWeek) {
  if (!q.acceptedAt || q.status === 'done' || q.status === 'letgo') return false;
  return (q.acceptedWeek || dayOf(q.acceptedAt)) < (week < currentWeek ? week : currentWeek);
}

/* 取り消せる出来事か(受注は5分以内だけ) */
function canUndo(events, id, now) {
  var e = live(events).filter(function (x) { return x.id === id; })[0];
  if (!e) return false;
  if (e.type === 'accept') return now >= e.t && now - e.t <= 5 * MIN;
  return ['create', 'start', 'pause', 'result', 'letgo', 'yet', 'retry', 'again', 'solved', 'plan', 'review', 'planWeek', 'item', 'itemName', 'reuse'].indexOf(e.type) >= 0;
}

/* ---- 10章の指標 ---- */
function metrics(events, now) {
  var s = replay(events), ev = live(events);
  if (!s.startDate) return null;
  var end = addDays(s.startDate, 13);
  function inWin(t) { var d = dayOf(t); return d >= s.startDate && d <= end; }
  var days = {}, pr = {}, zukan = 0, useMs = 0, itemOpens = 0;
  ev.forEach(function (e) {
    /* 週の計画と振り返りは「どの週の分か」で数える。最後の週は3日後まで受け付ける */
    if ((e.type === 'planWeek' || e.type === 'review') && e.week <= end && addDays(e.week, 6) >= s.startDate && dayOf(e.t) <= addDays(end, 3)) pr[e.type + e.week] = true;
    if (!inWin(e.t)) return;
    if (['accept', 'start', 'pause', 'result', 'yet', 'retry'].indexOf(e.type) >= 0) days[dayOf(e.t)] = true;
    if (e.type === 'zukan') zukan++;
    if (e.type === 'itemOpen') itemOpens++;
    if (e.type === 'use') useMs += +e.ms || 0;
  });
  var learned = s.yetOrder.filter(function (i) { var y = s.yets[i]; return y.learnedAt && inWin(y.learnedAt); }).length;
  var sum = function (m) { return m && m.answers.length === 3 ? m.answers.reduce(function (a, b) { return a + b; }, 0) : null; };
  var a = sum(s.motivation.start), b = sum(s.motivation.day14);
  var diff = a == null || b == null ? null : b - a;
  var useful = s.motivation.day14 && s.motivation.day14.useful ? s.motivation.day14.useful : null;
  function judge(v, pass, fix) { return v == null ? '未回答' : v >= pass ? '合格' : v >= fix ? '直す' : '不合格'; }
  var tasks = s.order.map(function (i) { return s.quests[i]; }).filter(function (q) { return q.kind === 'task'; });
  var counted = tasks.filter(function (q) { return q.acceptedAt && !(q.status === 'done' && q.doneAt - q.acceptedAt <= 5 * MIN); });
  var done = counted.filter(function (q) { return q.status === 'done'; }).length;
  var today = dayOf(now);
  var dued = tasks.filter(function (q) { return q.due && q.acceptedAt && (q.status === 'done' || q.due < today); });
  var onTime = dued.filter(function (q) { return q.status === 'done' && dayOf(q.doneAt) <= q.due; }).length;
  var regs = ev.filter(function (e) { return e.type === 'create' && e.regSec > 0; });
  var elapsed = Math.max(1, Math.min(14, diffDays(s.startDate, today) + 1));
  var pct = function (n, d) { return d ? Math.round(n / d * 100) + '%（' + n + '/' + d + '）' : 'まだなし'; };
  var main = [
    { name: 'やる気の合計（開始日との差）', value: diff == null ? '14日目に回答' : (diff > 0 ? '+' : '') + diff + '点（' + a + '→' + b + '）', judge: judge(diff, 2, -1), line: '+2以上で合格、-2以下で不合格' },
    { name: '操作した日（14日中）', value: Object.keys(days).length + '日', judge: judge(Object.keys(days).length, 9, 5), line: '9日以上で合格、4日以下で不合格' },
    { name: '週の計画と振り返り', value: Object.keys(pr).length + '回', judge: judge(Object.keys(pr).length, 3, 2), line: '3回以上で合格、1回以下で不合格' },
    { name: 'できるようになった数', value: learned + '件', judge: judge(learned, 2, 1), line: '2件以上で合格、0件で不合格' },
    { name: '成長の記録は自分の役に立つ', value: useful == null ? '14日目に回答' : useful + ' / 5', judge: judge(useful, 4, 3), line: '4以上で合格、2以下で不合格' }
  ];
  var ref = [
    ['受注した単発の完了率', pct(done, counted.length)],
    ['「まだ」を残した数', s.yetOrder.length + '件'],
    ['解けた数', s.solved.reduce(function (n, x) { return n + x.n; }, 0) + '問'],
    ['登録1件の時間（目標30秒以内）', regs.length ? '平均' + Math.round(regs.reduce(function (n, e) { return n + e.regSec; }, 0) / regs.length) + '秒' : 'まだなし'],
    ['1週あたりの操作時間（目標10分以内）', (useMs / 60e3 / Math.max(1, elapsed / 7)).toFixed(1) + '分'],
    ['期限内に終えた割合', pct(onTime, dued.length)],
    ['登録全件の完了率', pct(tasks.filter(function (q) { return q.status === 'done'; }).length, tasks.length)],
    ['図鑑を開き直した回数', zukan + '回'],
    ['落とし物の名前を自分で直した割合', (function () { var l = items(s).filter(function (x) { return x.type === 'learned'; }); return pct(l.filter(function (x) { return x.renamed; }).length, l.length); })()],
    ['アイテムを開き直した回数', itemOpens + '回'],
    ['「また使えた」の回数（1日1回まで）', items(s).reduce(function (n, x) { return n + x.uses.length; }, 0) + '回']
  ];
  var verdict = '途中の値です。';
  if (diff != null && useful != null && today >= end) {
    if (main[0].judge === '不合格' || main[1].judge === '不合格') verdict = '判定: 終了';
    else if (main.every(function (m) { return m.judge === '合格'; })) verdict = '判定: 合計6〜8週まで継続';
    else verdict = '判定: 直す点を1〜2個に絞り、14日の再試用を1回';
  }
  return { start: s.startDate, end: end, day: Math.max(1, diffDays(s.startDate, today) + 1), main: main, ref: ref, verdict: verdict };
}

var Logic = {
  replay: replay, live: live, canUndo: canUndo, metrics: metrics, suggest: suggest, points: points, rank: rank, level: level,
  learnedCount: learnedCount, items: items, nextMilestone: nextMilestone, trends: trends, retryDue: retryDue, triedOn: triedOn, isActive: isActive, sizeLock: sizeLock, isCarried: isCarried,
  dayOf: dayOf, addDays: addDays, diffDays: diffDays, weekStart: weekStart, toDate: toDate, atTime: atTime,
  SIZE_NAME: SIZE_NAME, HEAVY_NAME: HEAVY_NAME, ATTR_NAME: ATTR_NAME, STEP: STEP
};
if (typeof module !== 'undefined' && module.exports) module.exports = Logic; else root.Logic = Logic;
})(this);
