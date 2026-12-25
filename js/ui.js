/* AHMED FC - screens, settings, tournament, match wiring */
var App = {
  settings: { difficulty: 'normal', length: 4, sound: true },
  pick: { you: 'ahmed', opp: 'cairo' },
  tour: null,
  mode: 'quick',
  S: null,
  running: false,
  paused: false,
  teamA: null,
  teamB: null
};

var UI = (function () {
  var STORE = 'ahmedfc.v1';
  var cur = 's-title';

  function $(id) { return document.getElementById(id); }

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d.settings) Object.assign(App.settings, d.settings);
      if (d.pick) Object.assign(App.pick, d.pick);
      if (d.tour) App.tour = d.tour;
    } catch (e) { }
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        settings: App.settings, pick: App.pick, tour: App.tour
      }));
    } catch (e) { }
  }

  function go(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    var el = $(id);
    if (el) el.classList.add('active');
    cur = id;
    if (id === 's-tour') renderBracket();
    if (id === 's-quick') renderPick();
    if (id === 's-settings') renderSettings();
    if (id !== 's-match' && App.running) { /* keep match running only on match screen */ }
  }

  // ---------- pills ----------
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
          '<div class="nm">' + t.ar + '</div><div class="en">' + t.short + '</div>';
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
    pills($('pill-diff'), [
      { v: 'easy', t: 'سهل' }, { v: 'normal', t: 'متوسط' }, { v: 'hard', t: 'صعب' }
    ], App.settings.difficulty, function (v) { App.settings.difficulty = v; save(); renderPick(); });
    pills($('pill-len'), DATA.LENGTHS.map(function (m) { return { v: m, t: m + ' د' }; }),
      App.settings.length, function (v) { App.settings.length = v; save(); renderPick(); });
  }

  function renderSettings() {
    pills($('set-diff'), [
      { v: 'easy', t: 'سهل' }, { v: 'normal', t: 'متوسط' }, { v: 'hard', t: 'صعب' }
    ], App.settings.difficulty, function (v) { App.settings.difficulty = v; save(); renderSettings(); });
    pills($('set-len'), DATA.LENGTHS.map(function (m) { return { v: m, t: m + ' دقائق' }; }),
      App.settings.length, function (v) { App.settings.length = v; save(); renderSettings(); });
    pills($('set-sound'), [{ v: 1, t: 'مفتوح' }, { v: 0, t: 'مقفول' }],
      App.settings.sound ? 1 : 0, function (v) {
        App.settings.sound = !!v; Sfx.setOn(!!v); save(); renderSettings();
      });
  }

  // ---------- tournament ----------
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function newTournament() {
    var you = App.pick.you;
    var others = shuffle(DATA.TEAMS.filter(function (t) { return t.id !== you; }).map(function (t) { return t.id; })).slice(0, 7);
    var teams = [you].concat(others);
    var r0 = [];
    for (var i = 0; i < 8; i += 2) r0.push({ a: teams[i], b: teams[i + 1], sa: null, sb: null, w: null });
    App.tour = { you: you, teams: teams, rounds: [r0, [null, null], [null]], round: 0, done: false, champ: null };
    save();
  }

  function teamById(id) {
    return DATA.TEAMS.filter(function (t) { return t.id === id; })[0] || DATA.TEAMS[0];
  }

  function simOther(m) {
    var ga = Math.floor(Math.random() * Math.random() * 5);
    var gb = Math.floor(Math.random() * Math.random() * 5);
    if (ga === gb) { if (Math.random() < 0.5) ga++; else gb++; }
    m.sa = ga; m.sb = gb; m.w = ga > gb ? m.a : m.b;
  }

  function userMatch() {
    if (!App.tour || App.tour.done) return null;
    var r = App.tour.rounds[App.tour.round];
    if (!r) return null;
    for (var i = 0; i < r.length; i++) {
      var m = r[i];
      if (m && m.w === null && (m.a === App.tour.you || m.b === App.tour.you)) return m;
    }
    return null;
  }

  function renderBracket() {
    var host = $('bracket');
    var btn = $('btn-tour-start');
    if (!App.tour) {
      host.innerHTML = '<div class="champ">بطولة من 8 فرق. اكسب 3 ماتشات وتبقى البطل.</div>';
      btn.textContent = 'ابدأ البطولة';
      btn.onclick = function () { Sfx.click(); newTournament(); renderBracket(); };
      return;
    }
    var t = App.tour;
    var names = ['ربع النهائي', 'نصف النهائي', 'النهائي'];
    var html = '';
    for (var ri = 0; ri < 3; ri++) {
      html += '<div class="round"><h4>' + names[ri] + '</h4>';
      var round = t.rounds[ri];
      for (var i = 0; i < (round ? round.length : Math.pow(2, 2 - ri)); i++) {
        var m = round && round[i];
        if (!m) { html += '<div class="match-card"><div class="t">—</div><div class="t">—</div></div>'; continue; }
        var A = teamById(m.a), B = teamById(m.b);
        var live = m.w === null && (m.a === t.you || m.b === t.you) && ri === t.round;
        html += '<div class="match-card' + (live ? ' live' : '') + '">' +
          '<div class="t ' + (m.w === m.a ? 'win' : '') + ' ' + (m.a === t.you ? 'you' : '') + '"><span>' + A.ar + '</span><span>' + (m.sa === null ? '' : m.sa) + '</span></div>' +
          '<div class="t ' + (m.w === m.b ? 'win' : '') + ' ' + (m.b === t.you ? 'you' : '') + '"><span>' + B.ar + '</span><span>' + (m.sb === null ? '' : m.sb) + '</span></div>' +
          '</div>';
      }
      html += '</div>';
    }
    html += '<div class="round"><h4>البطل</h4><div class="champ">' + (t.champ ? teamById(t.champ).ar + '<br>🏆' : '؟') + '</div></div>';
    host.innerHTML = html;

    if (t.done) {
      btn.textContent = 'بطولة جديدة';
      btn.onclick = function () { Sfx.click(); newTournament(); renderBracket(); };
    } else if (userMatch()) {
      btn.textContent = 'العب الماتش';
      btn.onclick = function () { Sfx.click(); startTourMatch(); };
    } else {
      btn.textContent = 'استكمال';
      btn.onclick = function () { Sfx.click(); advanceRound(); renderBracket(); };
    }
  }

  function startTourMatch() {
    var m = userMatch();
    if (!m) return;
    var youHome = m.a === App.tour.you;
    App.mode = 'tour';
    App.pendingTourMatch = m;
    startMatch(m.a, m.b);
  }

  function advanceRound() {
    var t = App.tour;
    if (!t || t.done) return;
    var round = t.rounds[t.round];
    var allDone = round.every(function (m) { return m && m.w; });
    if (!allDone) return;
    if (t.round === 2) {
      t.done = true;
      t.champ = round[0].w;
      save();
      return;
    }
    var next = [];
    for (var i = 0; i < round.length; i += 2) {
      next.push({ a: round[i].w, b: round[i + 1].w, sa: null, sb: null, w: null });
    }
    t.rounds[t.round + 1] = next;
    t.round++;
    save();
  }

  function reportTourResult(S) {
    var m = App.pendingTourMatch;
    if (!m) return;
    var you = App.tour.you;
    var youAreA = m.a === you;
    var ga = S.score[0], gb = S.score[1];
    m.sa = youAreA ? ga : gb;
    m.sb = youAreA ? gb : ga;
    if (m.sa === m.sb) { if (Math.random() < 0.5) m.sa++; else m.sb++; }
    m.w = m.sa > m.sb ? m.a : m.b;
    // simulate the rest of this round
    App.tour.rounds[App.tour.round].forEach(function (mm) {
      if (mm && mm.w === null) simOther(mm);
    });
    var youWon = m.w === you;
    advanceRound();
    App.pendingTourMatch = null;
    if (!youWon) {
      App.tour.eliminated = true;
      App.tour.done = true;
      save();
    }
  }

  // ---------- match ----------
  function startMatch(teamA, teamB) {
    App.teamA = teamA; App.teamB = teamB;
    Sfx.unlock();
    Sfx.setOn(App.settings.sound);
    App.S = Sim.createMatch({
      difficulty: App.settings.difficulty,
      length: App.settings.length,
      teams: [teamA, teamB],
      training: App.mode === 'train'
    });
    App.S.userActive = true;
    App.S.userInput.ax = 0; App.S.userInput.ay = 0;
    App.running = true;
    App.paused = false;
    hide('ov-ft'); hide('ov-pause'); hide('ov-goal');
    go('s-match');
    Render.resize();
    Main.start(App.S, App.mode);
    updateScoreboard(App.S);
    showMsg(App.mode === 'train' ? 'تدريب حر: سدّد على المرمى' : 'ضربة البداية', 1500);
  }

  function show(id) { var e = $(id); if (e) e.classList.add('show'); }
  function hide(id) { var e = $(id); if (e) e.classList.remove('show'); }
  var msgT = 0;
  function showMsg(text, ms) {
    var el = $('msg-text');
    el.textContent = text;
    show('ov-msg');
    msgT = performance.now() + (ms || 1400);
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
    var el = $('ov-goal');
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(function () { hide('ov-goal'); }, 2600);
  }

  function pause() {
    if (!App.running || App.paused) return;
    App.paused = true;
    show('ov-pause');
  }
  function resume() {
    App.paused = false;
    hide('ov-pause');
  }

  function pct(a, b) {
    var t = a + b;
    return t <= 0 ? 50 : Math.round(100 * a / t);
  }

  function statRow(label, a, b, suffix) {
    var pa = pct(a, b);
    return '<div class="stat-row"><span class="v">' + a + (suffix || '') + '</span>' +
      '<span class="k">' + label + '</span>' +
      '<span class="v">' + b + (suffix || '') + '</span></div>' +
      '<div class="stat-bar"><i style="width:' + pa + '%;background:var(--yellow)"></i>' +
      '<i style="width:' + (100 - pa) + '%;background:#3b4a6b"></i></div>';
  }

  function fullTime(S) {
    App.running = false;
    var youWon = S.score[0] > S.score[1];
    var title = 'نهاية المباراة';
    if (App.mode === 'tour') {
      title = S.score[0] === S.score[1] ? 'نهاية المباراة' : (youWon ? 'فوز!' : 'خسارة');
      reportTourResult(S);
      if (App.tour && App.tour.champ === App.tour.you) title = 'أنت بطل البطولة!';
      else if (App.tour && App.tour.eliminated) title = 'خرجت من البطولة';
    }
    $('ft-title').textContent = title;
    $('ft-home').textContent = S.teamA.short;
    $('ft-away').textContent = S.teamB.short;
    $('ft-score').textContent = S.score[0] + ' - ' + S.score[1];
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
    show('ov-ft');
    save();
  }

  function quit() {
    App.running = false;
    App.paused = false;
    App.S = null;
    App.pendingTourMatch = null;
    hide('ov-ft'); hide('ov-pause'); hide('ov-goal');
    go('s-title');
  }

  function again() {
    hide('ov-ft');
    if (App.mode === 'tour') {
      if (App.tour && App.tour.done) { go('s-tour'); renderBracket(); return; }
      startTourMatch();
      return;
    }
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
        else if (g === 'train') { App.mode = 'train'; startMatch(App.pick.you, App.pick.opp); }
        else go('s-' + g);
      };
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.onclick = function () { Sfx.click(); go('s-title'); };
    });
    $('btn-start').onclick = function () {
      Sfx.click();
      App.mode = 'quick';
      startMatch(App.pick.you, App.pick.opp);
    };
    $('btn-pause').onclick = function () { Sfx.click(); pause(); };
    $('btn-resume').onclick = function () { Sfx.click(); resume(); };
    $('btn-restart').onclick = function () {
      Sfx.click();
      hide('ov-pause'); App.paused = false;
      if (App.mode === 'tour') startTourMatch(); else startMatch(App.teamA, App.teamB);
    };
    $('btn-quit').onclick = function () { Sfx.click(); quit(); };
    $('btn-ft-quit').onclick = function () { Sfx.click(); quit(); };
    $('btn-again').onclick = function () { Sfx.click(); again(); };
    $('btn-reset-tour').onclick = function () {
      Sfx.click();
      App.tour = null; save();
      $('btn-reset-tour').textContent = 'تم الحذف ✓';
      setTimeout(function () { $('btn-reset-tour').textContent = 'حذف تقدم البطولة'; }, 1500);
    };
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && App.running && !App.paused) pause();
    });
  }

  return {
    init: init, go: go, startMatch: startMatch, showGoal: showGoal, fullTime: fullTime,
    updateScoreboard: updateScoreboard, showMsg: showMsg, tickMsg: tickMsg,
    pause: pause, resume: resume, hide: hide, show: show,
    renderBracket: renderBracket, get screen() { return cur; }
  };
})();
