/* AHMED FC - screens, settings, match wiring (part 1) */
var App = {
  settings: { difficulty: 'normal', length: 4, sound: true, btnScale: 1, hand: 'right' },
  pick: { you: 'ahmed', opp: 'cairo' },
  tour: null, career: null, history: [], topScorers: {},
  mode: 'quick', S: null, running: false, paused: false,
  teamA: null, teamB: null, pendingTour: null, pendingCareer: false
};

var UI = (function () {
  var STORE = 'ahmedfc.v1';
  var cur = 's-title';
  function $(id) { return document.getElementById(id); }
  function teamById(id) { return DATA.TEAMS.filter(function (t) { return t.id === id; })[0] || DATA.TEAMS[0]; }
  function teamIdx(id) { for (var i = 0; i < DATA.TEAMS.length; i++) if (DATA.TEAMS[i].id === id) return i; return 0; }

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d.settings) Object.assign(App.settings, d.settings);
      if (d.pick) Object.assign(App.pick, d.pick);
      if (d.tour) App.tour = d.tour;
      if (d.career) App.career = d.career;
      if (d.history) App.history = d.history;
      if (d.topScorers) App.topScorers = d.topScorers;
    } catch (e) { }
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        settings: App.settings, pick: App.pick, tour: App.tour,
        career: App.career, history: App.history.slice(0, 40), topScorers: App.topScorers
      }));
    } catch (e) { }
  }

  function go(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    var el = $(id);
    if (el) el.classList.add('active');
    cur = id;
    if (id === 's-tour' && window.TourUI) TourUI.render();
    if (id === 's-career' && window.CareerUI) CareerUI.render();
    if (id === 's-history') renderHistory();
    if (id === 's-quick') renderPick();
    if (id === 's-settings') renderSettings();
  }

  function pills(host, items, value, onPick) {
    host.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.className = 'pill' + (String(it.v) === String(value) ? ' on' : '');
      b.textContent = it.t;
      b.onclick = function () { Sfx.click(); onPick(it.v); };
      host.appendChild(b);
    });
  }

  function renderPick() {
    var youRow = $('row-you'), oppRow = $('row-opp');
    function build(host, sel, onSel) {
      host.innerHTML = '';
      DATA.TEAMS.forEach(function (t) {
        var d = document.createElement('div');
        d.className = 'team' + (t.id === sel ? ' sel' : '');
        d.innerHTML = '<div class="swatch" style="background:linear-gradient(160deg,' + t.c1 + ' 55%,' + t.c2 + ' 55%);--stripe:' + t.c2 + '"></div>' +
          '<div class="nm">' + t.ar + '</div><div class="en">' + t.short + ' ' + '★'.repeat(t.str) + '</div>';
        d.onclick = function () { Sfx.click(); onSel(t.id); };
        host.appendChild(d);
      });
    }
    build(youRow, App.pick.you, function (id) {
      App.pick.you = id;
      if (App.pick.opp === id) App.pick.opp = DATA.TEAMS.filter(function (t) { return t.id !== id; })[0].id;
      save(); renderPick();
    });
    build(oppRow, App.pick.opp, function (id) {
      App.pick.opp = id;
      if (App.pick.you === id) App.pick.you = DATA.TEAMS.filter(function (t) { return t.id !== id; })[0].id;
      save(); renderPick();
    });
    pills($('pill-diff'), [{ v: 'easy', t: 'سهل' }, { v: 'normal', t: 'متوسط' }, { v: 'hard', t: 'صعب' }],
      App.settings.difficulty, function (v) { App.settings.difficulty = v; save(); renderPick(); });
    pills($('pill-len'), DATA.LENGTHS.map(function (m) { return { v: m, t: m + ' د' }; }),
      App.settings.length, function (v) { App.settings.length = v; save(); renderPick(); });
  }

  function renderSettings() {
    pills($('set-diff'), [{ v: 'easy', t: 'سهل' }, { v: 'normal', t: 'متوسط' }, { v: 'hard', t: 'صعب' }],
      App.settings.difficulty, function (v) { App.settings.difficulty = v; save(); renderSettings(); });
    pills($('set-len'), DATA.LENGTHS.map(function (m) { return { v: m, t: m + ' دقائق' }; }),
      App.settings.length, function (v) { App.settings.length = v; save(); renderSettings(); });
    pills($('set-sound'), [{ v: 1, t: 'مفتوح' }, { v: 0, t: 'مقفول' }],
      App.settings.sound ? 1 : 0, function (v) { App.settings.sound = !!v; Sfx.setOn(!!v); save(); renderSettings(); });
    pills($('set-size'), [{ v: 0.85, t: 'صغير' }, { v: 1, t: 'وسط' }, { v: 1.18, t: 'كبير' }],
      App.settings.btnScale, function (v) { App.settings.btnScale = Number(v); save(); renderSettings(); Main.layout(); });
    pills($('set-hand'), [{ v: 'right', t: 'يمين' }, { v: 'left', t: 'شمال' }],
      App.settings.hand, function (v) { App.settings.hand = v; save(); renderSettings(); Main.layout(); });
  }

  // ---------- history ----------
  function renderHistory() {
    var host = $('history-body');
    var html = '';
    var top = Object.keys(App.topScorers).map(function (k) { return { n: k, g: App.topScorers[k] }; })
      .sort(function (a, b) { return b.g - a.g; }).slice(0, 8);
    if (top.length) {
      html += '<div class="group"><h4>هدافو اللعبة</h4><table class="tbl"><tbody>';
      top.forEach(function (t, i) {
        html += '<tr><td class="nm">' + (i + 1) + '. ' + t.n + '</td><td>' + t.g + ' هدف</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '<div class="group"><h4>آخر المباريات</h4>';
    if (!App.history.length) html += '<div class="empty">لسه مفيش مباريات متسجلة.</div>';
    App.history.slice(0, 20).forEach(function (h) {
      html += '<div class="hist-row"><span>' + h.a + '</span>' +
        '<span class="mid2">' + h.sa + ' - ' + h.sb + '</span>' +
        '<span>' + h.b + '</span></div>' +
        '<div class="hist-row"><span class="sub2">' + h.date + '</span><span class="sub2">' +
        (h.potm ? 'أفضل لاعب: ' + h.potm : '') + '</span><span class="sub2">' + (h.mode || '') + '</span></div>';
    });
    html += '</div>';
    host.innerHTML = html;
  }

  // ---------- match ----------
  function startMatch(teamA, teamB, opts) {
    opts = opts || {};
    App.teamA = teamA; App.teamB = teamB;
    Sfx.unlock(); Sfx.setOn(App.settings.sound);
    App.S = Sim.createMatch({
      difficulty: App.settings.difficulty,
      length: App.settings.length,
      teams: [teamA, teamB],
      training: App.mode === 'train'
    });
    App.S.userActive = true;
    App.S.cfg.mode = App.mode;
    if (opts.boosts) applyBoosts(App.S, opts.boosts);
    applyLineup(App.S, opts.lineup || App.lineup);
    App.running = true; App.paused = false;
    hide('ov-ft'); hide('ov-pause'); hide('ov-goal');
    go('s-match');
    Render.resize(); Main.start(App.S, App.mode);
    updateScoreboard(App.S);
    showMsg(App.mode === 'train' ? 'تدريب حر: سدّد على المرمى' : 'ضربة البداية', 1500);
  }

  function applyBoosts(S, boosts) {
    S.players.forEach(function (p) {
      if (p.team !== 0) return;
      var b = boosts[p.name];
      if (!b) return;
      p.shoot = Math.min(99, p.shoot + (b.shoot || 0));
      p.pace = Math.min(99, p.pace + (b.pace || 0));
      p.pass = Math.min(99, p.pass + (b.pass || 0));
      p.defend = Math.min(99, p.defend + (b.defend || 0));
    });
  }
  function applyLineup(S, lineup) {
    // lineup: array of 11 names in slot order
    if (!lineup || lineup.length !== 11) return;
    S.players.forEach(function (p) {
      if (p.team !== 0 || p.id > 10) return;
      var nm = lineup[p.id];
      if (nm && nm !== p.name) {
        var swap = S.players.filter(function (q) { return q.team === 0 && q.name === nm; })[0];
        if (swap) { var t = swap.name; swap.name = p.name; p.name = t; }
      }
    });
  }

  function show(id) { var e = $(id); if (e) e.classList.add('show'); }
  function hide(id) { var e = $(id); if (e) e.classList.remove('show'); }
  var msgT = 0;
  function showMsg(text, ms) {
    var el = $('msg-text'); el.textContent = text;
    show('ov-msg'); msgT = performance.now() + (ms || 1400);
  }
  function tickMsg() {
    if (msgT && performance.now() > msgT) { hide('ov-msg'); msgT = 0; }
  }

  function updateScoreboard(S) {
    $('sb-home').textContent = S.teamA.short;
    $('sb-away').textContent = S.teamB.short;
    $('dot-home').style.background = S.teamA.c2;
    $('dot-away').style.background = S.teamB.c2;
    $('sb-score').textContent = S.score[0] + ' - ' + S.score[1];
    var t = Math.min(S.t, S.cfg.length);
    var mm = Math.floor(t / 60), ss = Math.floor(t % 60);
    $('sb-clock').textContent = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function showGoal(S, team) {
    $('goal-team').textContent = team === 0 ? S.teamA.ar : S.teamB.ar;
    var sc = S.scorers[S.scorers.length - 1];
    $('goal-scorer').textContent = sc ? (sc.name + (sc.own ? ' (في مرماه)' : '') + ' • ' + sc.minute + "'") : '';
    var el = $('ov-goal');
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    setTimeout(function () { hide('ov-goal'); }, 2600);
  }

  function pause() { if (!App.running || App.paused) return; App.paused = true; show('ov-pause'); }
  function resume() { App.paused = false; hide('ov-pause'); }

  function pct(a, b) { var t = a + b; return t <= 0 ? 50 : Math.round(100 * a / t); }
  function statRow(label, a, b) {
    var pa = pct(a, b);
    return '<div class="stat-row"><span class="v">' + a + '</span><span class="k">' + label + '</span><span class="v">' + b + '</span></div>' +
      '<div class="stat-bar"><i style="width:' + pa + '%;background:var(--yellow)"></i><i style="width:' + (100 - pa) + '%;background:#3b4a6b"></i></div>';
  }

  function bestPlayer(S) {
    var best = null;
    S.players.forEach(function (p) { if (!best || p.rating > best.rating) best = p; });
    return best;
  }

  function fullTime(S) {
    App.running = false;
    var youWon = S.score[0] > S.score[1];
    var title = 'نهاية المباراة';
    var potm = bestPlayer(S);
    if (App.mode === 'tour' && window.TourUI) { title = TourUI.report(S); }
    else if (App.mode === 'career' && window.CareerUI) { title = CareerUI.report(S); }
    else if (App.mode === 'quick') { title = youWon ? 'فوز!' : (S.score[0] === S.score[1] ? 'تعادل' : 'خسارة'); }
    $('ft-title').textContent = title;
    $('ft-home').textContent = S.teamA.short;
    $('ft-away').textContent = S.teamB.short;
    $('ft-score').textContent = S.score[0] + ' - ' + S.score[1];
    $('ft-potm').innerHTML = potm ?
      '<span class="lbl2">أفضل لاعب في المباراة</span><span class="nm2">' + potm.name + '</span>' +
      '<span class="rt">' + potm.rating.toFixed(1) + ' • ' + (potm.g ? potm.g + ' هدف ' : '') + (potm.a ? potm.a + ' صناعة ' : '') + (potm.sv ? potm.sv + ' تصدي' : '') + '</span>' : '';
    var st = S.stats;
    var poss = pct(st.poss[0], st.poss[1]);
    $('ft-stats').innerHTML =
      '<div class="stat-row"><span class="v">' + poss + '%</span><span class="k">الاستحواذ</span><span class="v">' + (100 - poss) + '%</span></div>' +
      '<div class="stat-bar"><i style="width:' + poss + '%;background:var(--yellow)"></i><i style="width:' + (100 - poss) + '%;background:#3b4a6b"></i></div>' +
      statRow('التسديدات', st.shots[0], st.shots[1]) +
      statRow('على المرمى', st.onTarget[0], st.onTarget[1]) +
      statRow('تصديات', st.saves[0], st.saves[1]) +
      statRow('ركنيات', st.corners[0], st.corners[1]) +
      statRow('تدخلات', st.tackles[0], st.tackles[1]);
    var sc = S.scorers.map(function (x) {
      return '<div>' + x.minute + "' " + x.name + ' (' + teamById(S.cfg.teams[x.team]).short + ')' + (x.assist ? ' — صناعة ' + x.assist : '') + '</div>';
    }).join('');
    $('ft-scorers').innerHTML = sc;
    // history + top scorers
    S.scorers.forEach(function (x) {
      if (x.own) return;
      App.topScorers[x.name] = (App.topScorers[x.name] || 0) + 1;
    });
    App.history.unshift({
      a: S.teamA.ar, b: S.teamB.ar, sa: S.score[0], sb: S.score[1],
      potm: potm ? potm.name : '', mode: App.mode === 'career' ? 'مسيرة' : App.mode === 'tour' ? 'بطولة' : 'سريعة',
      date: new Date().toLocaleDateString('ar-EG')
    });
    App.history = App.history.slice(0, 40);
    show('ov-ft');
    save();
  }

  function quit() {
    App.running = false; App.paused = false; App.S = null;
    App.pendingTour = null; App.pendingCareer = false;
    hide('ov-ft'); hide('ov-pause'); hide('ov-goal');
    go('s-title');
  }

  function again() {
    hide('ov-ft');
    if (App.mode === 'tour' && window.TourUI) { go('s-tour'); TourUI.render(); return; }
    if (App.mode === 'career' && window.CareerUI) { go('s-career'); CareerUI.render(); return; }
    startMatch(App.teamA, App.teamB);
  }

  function init() {
    load();
    Sfx.setOn(App.settings.sound);
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () {
        Sfx.unlock(); Sfx.click();
        var g = b.getAttribute('data-go');
        if (g === 'quick') { App.mode = 'quick'; go('s-quick'); }
        else if (g === 'tour') { App.mode = 'tour'; go('s-tour'); }
        else if (g === 'career') { App.mode = 'career'; go('s-career'); }
        else if (g === 'train') { App.mode = 'train'; startMatch(App.pick.you, App.pick.opp); }
        else go('s-' + g);
      };
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.onclick = function () { Sfx.click(); go('s-title'); };
    });
    document.querySelectorAll('[data-back-squad]').forEach(function (b) {
      b.onclick = function () {
        Sfx.click();
        if (App.running) { go('s-match'); show('ov-pause'); } else go('s-title');
      };
    });
    $('btn-squad-done').onclick = function () {
      Sfx.click();
      if (App.running) { go('s-match'); show('ov-pause'); } else go('s-title');
    };
    $('btn-start').onclick = function () { Sfx.click(); App.mode = 'quick'; startMatch(App.pick.you, App.pick.opp); };
    $('btn-quick-squad').onclick = function () { Sfx.click(); SquadUI.open('preview'); };
    $('btn-career-squad').onclick = function () { Sfx.click(); SquadUI.open('career'); };
    $('btn-pause').onclick = function () { Sfx.click(); pause(); };
    $('btn-resume').onclick = function () { Sfx.click(); resume(); };
    $('btn-subs').onclick = function () { Sfx.click(); SquadUI.open('match'); };
    $('btn-restart').onclick = function () {
      Sfx.click(); hide('ov-pause'); App.paused = false;
      startMatch(App.teamA, App.teamB);
    };
    $('btn-quit').onclick = function () { Sfx.click(); quit(); };
    $('btn-ft-quit').onclick = function () { Sfx.click(); quit(); };
    $('btn-again').onclick = function () { Sfx.click(); again(); };
    $('btn-reset-all').onclick = function () {
      Sfx.click();
      App.tour = null; App.career = null; App.history = []; App.topScorers = {};
      save();
      $('btn-reset-all').textContent = 'تم الحذف ✓';
      setTimeout(function () { $('btn-reset-all').textContent = 'حذف كل التقدم'; }, 1500);
    };
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && App.running && !App.paused) pause();
    });
  }

  return {
    init: init, go: go, startMatch: startMatch, showGoal: showGoal, fullTime: fullTime,
    updateScoreboard: updateScoreboard, showMsg: showMsg, tickMsg: tickMsg,
    pause: pause, resume: resume, hide: hide, show: show, save: save, load: load,
    teamById: teamById, teamIdx: teamIdx, renderHistory: renderHistory,
    get screen() { return cur; }
  };
})();

App.save = UI.save;
App.teamById = UI.teamById;
