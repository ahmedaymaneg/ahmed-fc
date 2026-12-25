/* AHMED FC - tournament, career, squad screens */
var TourUI = (function () {
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function newTour() {
    var you = App.pick.you;
    var others = shuffle(DATA.TEAMS.filter(function (t) { return t.id !== you; }).map(function (t) { return t.id; })).slice(0, 15);
    var all = shuffle([you].concat(others));
    var groups = [], fixtures = [];
    for (var g = 0; g < 4; g++) {
      var grp = all.slice(g * 4, g * 4 + 4);
      groups.push(grp);
      var fx = [];
      for (var i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++) fx.push({ a: grp[i], b: grp[j], sa: null, sb: null, w: null });
      fixtures.push(shuffle(fx));
    }
    App.tour = {
      you: you, groups: groups, fixtures: fixtures, stage: 'group',
      gi: groups.findIndex(function (g) { return g.indexOf(you) >= 0; }),
      played: 0, ko: [null, null, null], koRound: 0, done: false, champ: null
    };
    App.save();
  }

  function userGroupFixtures() {
    var t = App.tour, fx = t.fixtures[t.gi];
    return fx.filter(function (m) { return m.a === t.you || m.b === t.you; });
  }
  function nextGroupMatch() {
    var list = userGroupFixtures();
    for (var i = 0; i < list.length; i++) if (list[i].w === null) return list[i];
    return null;
  }

  function table(grpIdx) {
    var t = App.tour, rows = {};
    t.groups[grpIdx].forEach(function (id) { rows[id] = { id: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
    t.fixtures[grpIdx].forEach(function (m) {
      if (m.w === null) return;
      var A = rows[m.a], B = rows[m.b];
      A.p++; B.p++; A.gf += m.sa; A.ga += m.sb; B.gf += m.sb; B.ga += m.sa;
      if (m.sa > m.sb) { A.w++; B.l++; A.pts += 3; }
      else if (m.sa < m.sb) { B.w++; A.l++; B.pts += 3; }
      else { A.d++; B.d++; A.pts++; B.pts++; }
    });
    return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) {
      return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
    });
  }

  function simMatch(m) {
    var ga = Math.floor(Math.random() * Math.random() * 5);
    var gb = Math.floor(Math.random() * Math.random() * 5);
    if (ga === gb) { if (Math.random() < 0.5) ga++; else gb++; }
    m.sa = ga; m.sb = gb; m.w = ga > gb ? m.a : m.b;
  }

  function buildKO() {
    var t = App.tour;
    var q = [];
    for (var g = 0; g < 4; g++) {
      var tb = table(g);
      q.push(tb[0].id, tb[1].id);
    }
    var r0 = [];
    for (var i = 0; i < 8; i += 2) r0.push({ a: q[i], b: q[i + 1], sa: null, sb: null, w: null });
    t.ko = [r0, [null, null], [null]];
    t.koRound = 0;
    t.stage = 'ko';
    // simulate any KO match that does not involve the user
    fillKO();
  }

  function fillKO() {
    var t = App.tour;
    var r = t.ko[t.koRound];
    if (!r) return;
    r.forEach(function (m) { if (m && m.w === null && m.a !== t.you && m.b !== t.you) simMatch(m); });
    if (r.every(function (m) { return m && m.w; })) advanceKO();
  }

  function advanceKO() {
    var t = App.tour;
    if (t.koRound === 2) { t.done = true; t.champ = t.ko[2][0].w; App.save(); return; }
    var r = t.ko[t.koRound], next = [];
    for (var i = 0; i < r.length; i += 2) next.push({ a: r[i].w, b: r[i + 1].w, sa: null, sb: null, w: null });
    t.ko[t.koRound + 1] = next;
    t.koRound++;
    fillKO();
  }

  function nextKOMatch() {
    var t = App.tour;
    if (!t || t.stage !== 'ko') return null;
    var r = t.ko[t.koRound];
    if (!r) return null;
    for (var i = 0; i < r.length; i++) {
      var m = r[i];
      if (m && m.w === null && (m.a === t.you || m.b === t.you)) return m;
    }
    return null;
  }

  function render() {
    var host = document.getElementById('tour-body');
    var btn = document.getElementById('btn-tour-play');
    var stageEl = document.getElementById('tour-stage');
    if (!App.tour) {
      host.innerHTML = '<div class="empty">بطولة من 16 فريق: 4 مجموعات، أول اتنين يتأهلوا، وبعدها خروج مغلوب لحد النهائي.</div>';
      btn.textContent = 'ابدأ البطولة';
      stageEl.textContent = '';
      btn.onclick = function () { Sfx.click(); newTour(); render(); };
      return;
    }
    var t = App.tour;
    var html = '';
    if (t.stage === 'group') {
      stageEl.textContent = 'دور المجموعات';
      for (var g = 0; g < 4; g++) {
        var tb = table(g);
        html += '<div class="group"><h4>مجموعة ' + (g + 1) + '</h4><table class="tbl"><thead><tr><th>الفريق</th><th>لعب</th><th>ف</th><th>ت</th><th>خ</th><th>+/-</th><th>نقاط</th></tr></thead><tbody>';
        tb.forEach(function (r, i) {
          var tm = UI.teamById(r.id);
          html += '<tr class="' + (r.id === t.you ? 'you ' : '') + (i < 2 ? 'qual' : '') + '">' +
            '<td class="nm">' + tm.ar + '</td><td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l + '</td>' +
            '<td>' + (r.gf - r.ga) + '</td><td><b>' + r.pts + '</b></td></tr>';
        });
        html += '</tbody></table></div>';
      }
      var nm = nextGroupMatch();
      if (nm) {
        html += '<div class="group"><h4>ماتشك الجاي</h4><div class="fixture you"><span>' + UI.teamById(nm.a).ar + '</span><span>ضد</span><span>' + UI.teamById(nm.b).ar + '</span></div></div>';
      }
      btn.textContent = nm ? 'العب الماتش' : 'استكمال';
      btn.onclick = function () {
        Sfx.click();
        var m = nextGroupMatch();
        if (m) { App.mode = 'tour'; App.pendingTour = m; UI.startMatch(m.a, m.b); }
        else { buildKO(); render(); }
      };
    } else {
      stageEl.textContent = ['ربع النهائي', 'نصف النهائي', 'النهائي'][t.koRound] || 'البطولة';
      var names = ['ربع النهائي', 'نصف النهائي', 'النهائي'];
      html += '<div class="ko">';
      for (var ri = 0; ri < 3; ri++) {
        html += '<div class="round"><h4>' + names[ri] + '</h4>';
        var round = t.ko[ri];
        var count = ri === 0 ? 4 : ri === 1 ? 2 : 1;
        for (var i = 0; i < count; i++) {
          var m = round && round[i];
          if (!m) { html += '<div class="match-card"><div class="t">—</div><div class="t">—</div></div>'; continue; }
          html += '<div class="match-card' + (m.w === null && (m.a === t.you || m.b === t.you) && ri === t.koRound ? ' live' : '') + '">' +
            '<div class="t ' + (m.w === m.a ? 'win' : '') + ' ' + (m.a === t.you ? 'you' : '') + '"><span>' + UI.teamById(m.a).short + '</span><span>' + (m.sa == null ? '' : m.sa) + '</span></div>' +
            '<div class="t ' + (m.w === m.b ? 'win' : '') + ' ' + (m.b === t.you ? 'you' : '') + '"><span>' + UI.teamById(m.b).short + '</span><span>' + (m.sb == null ? '' : m.sb) + '</span></div>' +
            '</div>';
        }
        html += '</div>';
      }
      html += '</div>';
      if (t.champ) html += '<div class="empty">' + (t.champ === t.you ? 'أنت بطل البطولة!' : 'البطل: ' + UI.teamById(t.champ).ar) + '</div>';
      var km = nextKOMatch();
      btn.textContent = t.done ? 'بطولة جديدة' : (km ? 'العب الماتش' : 'استكمال');
      btn.onclick = function () {
        Sfx.click();
        if (t.done) { newTour(); render(); return; }
        var m = nextKOMatch();
        if (m) { App.mode = 'tour'; App.pendingTour = m; UI.startMatch(m.a, m.b); }
        else { fillKO(); render(); }
      };
    }
    host.innerHTML = html;
  }

  function report(S) {
    var t = App.tour, m = App.pendingTour;
    if (!t || !m) return 'نهاية المباراة';
    var youA = m.a === t.you;
    var sa = S.score[0], sb = S.score[1];
    m.sa = youA ? sa : sb; m.sb = youA ? sb : sa;
    if (m.sa === m.sb) { if (Math.random() < 0.5) m.sa++; else m.sb++; }
    m.w = m.sa > m.sb ? m.a : m.b;
    var won = m.w === t.you;
    App.pendingTour = null;
    if (t.stage === 'group') {
      t.fixtures[t.gi].forEach(function (x) { if (x.w === null) simMatch(x); });
      t.played++;
      if (!userGroupFixtures().some(function (x) { return x.w === null; })) {
        var tb = table(t.gi);
        var pos = tb.findIndex(function (r) { return r.id === t.you; });
        if (pos >= 2) { buildKO(); App.save(); return won ? 'فوز! وكملت للمرحلة الجاية' : 'تعادل/خسارة بس لسه في البطولة'; }
        t.done = true; t.eliminated = true; App.save();
        return 'خرجت من دور المجموعات';
      }
      App.save();
      return won ? 'فوز!' : (sa === sb ? 'تعادل' : 'خسارة');
    }
    fillKO();
    if (!won) { t.done = true; t.eliminated = true; App.save(); return 'خرجت من البطولة'; }
    if (t.champ === t.you) return 'أنت بطل البطولة!';
    App.save();
    return 'فوز!';
  }

  return { render: render, report: report, newTour: newTour };
})();

var CareerUI = (function () {
  function newCareer(teamId) {
    var you = teamId || App.pick.you;
    var opps = DATA.TEAMS.filter(function (t) { return t.id !== you; }).map(function (t) { return t.id; });
    for (var i = opps.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = opps[i]; opps[i] = opps[j]; opps[j] = x; }
    App.career = {
      team: you, season: 1, round: 0, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0,
      fixtures: opps.slice(0, 9).map(function (id) { return { opp: id, sa: null, sb: null, played: false }; }),
      boosts: {}, done: false
    };
    App.save();
  }

  function nextFixture() {
    var c = App.career;
    if (!c) return null;
    for (var i = 0; i < c.fixtures.length; i++) if (!c.fixtures[i].played) return c.fixtures[i];
    return null;
  }

  function render() {
    var host = document.getElementById('career-body');
    var btn = document.getElementById('btn-career-play');
    if (!App.career) {
      host.innerHTML = '<div class="empty">المسيرة: 9 ماتشات في الموسم، فوزك بيرفع نقاطك ويطوّر لاعبيك. الفريق بيتحفظ بين الماتشات.</div>';
      btn.textContent = 'ابدأ المسيرة';
      btn.onclick = function () { Sfx.click(); newCareer(App.pick.you); render(); };
      return;
    }
    var c = App.career;
    var tm = UI.teamById(c.team);
    var html = '<div class="group"><h4>' + tm.ar + ' — الموسم ' + c.season + '</h4>' +
      '<div class="fixture"><span>نقاط</span><span class="sc">' + c.pts + '</span></div>' +
      '<div class="fixture"><span>ف / ت / خ</span><span class="sc">' + c.w + ' / ' + c.d + ' / ' + c.l + '</span></div>' +
      '<div class="fixture"><span>أهداف</span><span class="sc">' + c.gf + ' : ' + c.ga + '</span></div></div>';
    html += '<div class="group"><h4>الماتشات</h4>';
    c.fixtures.forEach(function (f, i) {
      var opp = UI.teamById(f.opp);
      html += '<div class="fixture' + (!f.played && nextFixture() === f ? ' you' : '') + '"><span>' + (i + 1) + '. ' + opp.ar + '</span>' +
        '<span class="sc">' + (f.played ? f.sa + ' - ' + f.sb : '—') + '</span></div>';
    });
    html += '</div>';
    var bnames = Object.keys(c.boosts || {});
    if (bnames.length) {
      html += '<div class="group"><h4>تطور اللاعبين</h4>';
      bnames.slice(0, 8).forEach(function (n) {
        var b = c.boosts[n];
        var parts = [];
        if (b.shoot) parts.push('تسديد +' + b.shoot);
        if (b.pass) parts.push('تمرير +' + b.pass);
        if (b.pace) parts.push('سرعة +' + b.pace);
        html += '<div class="fixture"><span>' + n + '</span><span class="sc">' + parts.join(' / ') + '</span></div>';
      });
      html += '</div>';
    }
    host.innerHTML = html;
    var nf = nextFixture();
    btn.textContent = nf ? 'العب الماتش الجاي' : 'موسم جديد';
    btn.onclick = function () {
      Sfx.click();
      var f = nextFixture();
      if (!f) { c.season++; c.round = 0; c.fixtures.forEach(function (x) { x.played = false; x.sa = null; x.sb = null; }); App.save(); render(); return; }
      App.mode = 'career';
      App.pendingCareer = true;
      UI.startMatch(c.team, f.opp, { boosts: c.boosts });
    };
  }

  function report(S) {
    var c = App.career;
    if (!c) return 'نهاية المباراة';
    var f = nextFixture();
    if (!f) return 'نهاية المباراة';
    f.sa = S.score[0]; f.sb = S.score[1]; f.played = true;
    c.gf += f.sa; c.ga += f.sb;
    if (f.sa > f.sb) { c.w++; c.pts += 3; } else if (f.sa === f.sb) { c.d++; c.pts += 1; } else c.l++;
    // player growth
    var best = null;
    S.players.forEach(function (p) {
      if (p.team !== 0) return;
      if (!best || p.rating > best.rating) best = p;
    });
    S.players.forEach(function (p) {
      if (p.team !== 0) return;
      if (!p.g && !p.a && (!best || best.id !== p.id)) return;
      var b = c.boosts[p.name] || (c.boosts[p.name] = {});
      if (p.g) b.shoot = (b.shoot || 0) + p.g * 2;
      if (p.a) b.pass = (b.pass || 0) + p.a * 2;
      if (best && best.id === p.id) b.pace = (b.pace || 0) + 1;
    });
    App.save();
    var title = f.sa > f.sb ? 'فوز في المسيرة' : (f.sa === f.sb ? 'تعادل' : 'خسارة');
    if (!nextFixture()) title = 'خلص الموسم ' + c.season + ' — نقاطك ' + c.pts;
    return title;
  }

  return { render: render, report: report, newCareer: newCareer, nextFixture: nextFixture };
})();

var SquadUI = (function () {
  var mode = 'preview';
  var selId = -1;
  var lineup = null;

  function open(m) {
    mode = m || 'preview';
    selId = -1;
    UI.go('s-squad');
    document.getElementById('squad-hint').textContent =
      mode === 'match' ? 'اختر لاعب أساسي وبعدين بديل من الدكة' : 'اختر لاعب وبعدين بديل لتبديل المراكز';
    render();
  }

  function rowsFor() {
    if (mode === 'match' && App.S) {
      return {
        xi: App.S.players.filter(function (p) { return p.team === 0; }),
        bench: App.S.bench[0],
        live: true
      };
    }
    var idx = App.mode === 'career' && App.career ? UI.teamIdx(App.career.team) : UI.teamIdx(App.pick.you);
    var sq = DATA.squad(idx);
    return { xi: sq.slice(0, 11), bench: sq.slice(11), live: false };
  }

  function render() {
    var host = document.getElementById('squad-body');
    var data = rowsFor();
    var html = '<div class="squad-title"><span>الأساسيين</span><span>' + data.xi.length + ' لاعب</span></div>';
    data.xi.forEach(function (p, i) {
      var st = p.stamina == null ? 100 : p.stamina;
      html += '<div class="p-row' + (selId === p.id ? ' sel' : '') + '" data-id="' + p.id + '" data-side="xi">' +
        '<span class="num">' + p.num + '</span><span class="pos">' + p.pos + '</span>' +
        '<span class="nm">' + p.name + '</span>' +
        '<span class="stam"><i style="width:' + st + '%;background:' + (st > 55 ? '#4ade80' : st > 30 ? '#fbbf24' : '#f87171') + '"></i></span>' +
        '<span class="ovr">' + (p.ovr || Math.round((p.pace + p.shoot + p.pass + p.defend + p.physical) / 5)) + '</span></div>';
    });
    html += '<div class="squad-title"><span>الدكة</span><span>' + data.bench.length + ' لاعب</span></div>';
    data.bench.forEach(function (p) {
      html += '<div class="p-row bench' + (selId === p.id ? ' sel' : '') + '" data-id="' + p.id + '" data-side="bench">' +
        '<span class="num">' + p.num + '</span><span class="pos">' + p.pos + '</span>' +
        '<span class="nm">' + p.name + '</span>' +
        '<span class="stam"><i style="width:100%"></i></span>' +
        '<span class="ovr">' + (p.ovr || Math.round((p.pace + p.shoot + p.pass + p.defend + p.physical) / 5)) + '</span></div>';
    });
    host.innerHTML = html;
    host.querySelectorAll('.p-row').forEach(function (el) {
      el.onclick = function () {
        Sfx.click();
        var id = Number(el.getAttribute('data-id'));
        var side = el.getAttribute('data-side');
        if (selId < 0) { selId = id; render(); return; }
        if (selId === id) { selId = -1; render(); return; }
        doSwap(selId, id);
      };
    });
  }

  function doSwap(a, b) {
    if (mode === 'match' && App.S) {
      var outP = App.S.players.filter(function (p) { return p.id === a; })[0];
      var inP = App.S.bench[0].filter(function (p) { return p.id === b; })[0];
      if (outP && inP) {
        if (App.S.subsUsed[0] >= 5) { UI.showMsg('خلصت التبديلات (5)', 1600); selId = -1; render(); return; }
        Sim.sub(App.S, 0, a, b);
        UI.showMsg(inP.name + ' دخل بدل ' + outP.name, 1600);
      } else if (App.S.players.some(function (p) { return p.id === b; })) {
        var o = App.S.players.filter(function (p) { return p.id === b; })[0];
        var bp = App.S.bench[0].filter(function (p) { return p.id === a; })[0];
        if (bp && o) { Sim.sub(App.S, 0, b, a); UI.showMsg(o.name + ' خرج و' + bp.name + ' دخل', 1600); }
      }
      selId = -1; render(); return;
    }
    // pre-match: swap names in the stored lineup
    var data = rowsFor();
    var xiP = data.xi.filter(function (p) { return p.id === a; })[0];
    var bnP = data.bench.filter(function (p) { return p.id === b; })[0];
    if (xiP && bnP) {
      var t = xiP.name; xiP.name = bnP.name; bnP.name = t;
      var t2 = xiP.num; xiP.num = bnP.num; bnP.num = t2;
      App.lineup = data.xi.map(function (p) { return p.name; });
      App.save();
      UI.showMsg('تم التبديل', 1200);
    }
    selId = -1; render();
  }

  return { open: open, render: render };
})();
