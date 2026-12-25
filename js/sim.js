/* AHMED FC - match simulation core (no DOM) */
var Sim = (function () {
  var P = {
    w: 105, h: 68, goalW: 7.32, goalH: 2.44, goalDepth: 2.4,
    boxW: 16.5, boxH: 40.32, sixW: 5.5, sixH: 18.32, centerR: 9.15
  };
  var G = 17.5;
  var R = 0.58;           // player radius
  var BALL_R = 0.16;
  var CONTROL = 1.05;     // possession radius
  var BASE_SPD = 5.35;
  var SPRINT = 7.55;
  var ACCEL = 30;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var FORMS = {
    '4-3-3': [[0.045, .5], [0.20, .14], [0.17, .38], [0.17, .62], [0.20, .86],
      [0.36, .28], [0.32, .5], [0.36, .72], [0.58, .16], [0.62, .5], [0.58, .84]],
    '4-4-2': [[0.045, .5], [0.20, .14], [0.17, .38], [0.17, .62], [0.20, .86],
      [0.38, .14], [0.35, .40], [0.35, .60], [0.38, .86], [0.60, .40], [0.60, .60]],
    '4-2-3-1': [[0.045, .5], [0.20, .14], [0.17, .38], [0.17, .62], [0.20, .86],
      [0.32, .38], [0.32, .62], [0.48, .18], [0.46, .5], [0.48, .82], [0.62, .5]],
    '4-1-4-1': [[0.045, .5], [0.20, .14], [0.17, .38], [0.17, .62], [0.20, .86],
      [0.30, .5], [0.44, .14], [0.42, .38], [0.42, .62], [0.44, .86], [0.60, .5]]
  };

  function makePlayers(teamDef, side, teamIndex) {
    var slots = FORMS[teamDef.form] || FORMS['4-3-3'];
    var sq = DATA.squad(teamIndex);
    var need = teamDef.form.split('-').map(Number);
    var gks = sq.filter(function (p) { return p.pos === 'GK'; });
    var dfs = sq.filter(function (p) { return p.pos === 'DF'; });
    var mfs = sq.filter(function (p) { return p.pos === 'MF'; });
    var fws = sq.filter(function (p) { return p.pos === 'FW'; });
    var xi = [gks.shift()].concat(dfs.splice(0, need[0] || 4), mfs.splice(0, need[1] || 3), fws.splice(0, need[2] || 3));
    var bench = sq.filter(function (p) { return xi.indexOf(p) < 0; });
    var out = [];
    for (var i = 0; i < 11 && i < xi.length; i++) {
      var s = slots[i] || slots[10];
      var x = side === 0 ? s[0] * P.w : (1 - s[0]) * P.w;
      var y = s[1] * P.h;
      var d = xi[i];
      var role = i === 0 ? 'GK' : (i <= (need[0] || 4) ? 'DF' : (i <= (need[0] || 4) + (need[1] || 3) ? 'MF' : 'FW'));
      out.push(mkPlayer(d, side, role, x, y, i));
    }
    return { xi: out, bench: bench.map(function (d, k) { return mkPlayer(d, side, d.pos, side === 0 ? 20 : P.w - 20, P.h / 2 + (k - 3) * 4, 11 + k); }) };
  }

  function mkPlayer(d, side, role, x, y, idx) {
    return {
      id: 0, team: side, role: role, num: d.num, name: d.name, pos: d.pos,
      pace: d.pace, shoot: d.shoot, pass: d.pass, defend: d.defend, physical: d.physical, ovr: d.ovr,
      x: x, y: y, hx: x, hy: y, vx: 0, vy: 0,
      face: side === 0 ? 0 : Math.PI, stamina: 100, cd: 0, tackleCd: 0,
      dec: 0, isGK: d.pos === 'GK' && idx === 0, user: false, run: 0, holdCd: 0, hold: 0,
      g: 0, a: 0, tk: 0, sv: 0, ps: 0, rating: 6.2, onPitch: idx < 11
    };
  }

  function createMatch(opts) {
    opts = opts || {};
    var diff = DATA.DIFF[opts.difficulty || 'normal'] || DATA.DIFF.normal;
    var S = {
      cfg: {
        length: (opts.length || 4) * 60,
        difficulty: diff,
        training: !!opts.training,
        teams: opts.teams || ['ahmed', 'cairo'],
        userTeam: 0
      },
      t: 0, state: 'kickoff', stateT: 1.6, half: 1,
      score: [0, 0],
      stats: {
        shots: [0, 0], onTarget: [0, 0], saves: [0, 0], corners: [0, 0],
        passes: [0, 0], passesOk: [0, 0], tackles: [0, 0], poss: [0, 0], fouls: [0, 0]
      },
      players: [],
      ball: { x: P.w / 2, y: P.h / 2, z: BALL_R, vx: 0, vy: 0, vz: 0, spin: 0, owner: -1, lastTouch: -1, lastTeam: -1 },
      restart: null,
      scorers: [],
      subsUsed: [0, 0],
      events: [],
      ctrlId: -1,
      userActive: true,
      possTeam: -1,
      msg: '',
      userInput: { ax: 0, ay: 0, sprint: false, shootHeld: false, pass: false, switchP: false, shootRelease: 0 }
    };
    var a = DATA.TEAMS.find(function (t) { return t.id === S.cfg.teams[0]; }) || DATA.TEAMS[0];
    var b = DATA.TEAMS.find(function (t) { return t.id === S.cfg.teams[1]; }) || DATA.TEAMS[1];
    S.teamA = a; S.teamB = b;
    var ia = TEAM_INDEX(S.cfg.teams[0]), ib = TEAM_INDEX(S.cfg.teams[1]);
    var A = makePlayers(a, 0, ia), B = makePlayers(b, 1, ib);
    S.bench = [[], []];
    S.bench[0] = A.bench; S.bench[1] = B.bench;
    S.bench[0].forEach(function (p, i) { p.id = 100 + i; });
    S.bench[1].forEach(function (p, i) { p.id = 120 + i; });
    S.players = A.xi.concat(S.cfg.training ? [B.xi[0]] : B.xi);
    if (S.cfg.training) {
      S.bench[1] = [];
      S.players = S.players.filter(function (p) { return p.team === 0 || p.isGK; });
    }
    // reindex
    S.players.forEach(function (p, i) { p.id = i; });
    S.ctrlId = pickCtrl(S);
    kickoff(S, 0);
    return S;
  }

  function TEAM_INDEX(id) {
    for (var i = 0; i < DATA.TEAMS.length; i++) if (DATA.TEAMS[i].id === id) return i;
    return 0;
  }

  function pickCtrl(S) {
    var best = -1, bd = 1e9;
    for (var i = 0; i < S.players.length; i++) {
      var p = S.players[i];
      if (p.team !== S.cfg.userTeam || p.isGK) continue;
      var d = len(p.x - S.ball.x, p.y - S.ball.y);
      if (d < bd) { bd = d; best = p.id; }
    }
    return best;
  }

  function kickoff(S, team) {
    S.state = 'kickoff';
    S.stateT = 1.4;
    S.ball.x = P.w / 2; S.ball.y = P.h / 2; S.ball.z = BALL_R;
    S.ball.vx = S.ball.vy = S.ball.vz = 0; S.ball.spin = 0;
    S.ball.owner = -1; S.ball.lastTeam = -1;
    S.players.forEach(function (p) {
      p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; p.cd = 0; p.tackleCd = 0; p.dec = 0;
      p.face = p.team === 0 ? 0 : Math.PI;
    });
    // nudge the kicking team's striker onto the ball
    var st = S.players.filter(function (p) { return p.team === team && p.role === 'FW'; })[0];
    if (st) { st.x = P.w / 2 + (team === 0 ? -1.2 : 1.2); st.y = P.h / 2; }
    S.kickTeam = team;
    S.ctrlId = pickCtrl(S);
    S.events.push({ type: 'whistle', soft: true });
  }

  function goal(S, team) {
    S.score[team]++;
    var sc = S.ball.lastTouch >= 0 ? S.players[S.ball.lastTouch] : null;
    if (sc) {
      if (sc.team === team) { sc.g++; sc.rating = Math.min(10, sc.rating + 1.3); }
      else { sc.rating = Math.max(3, sc.rating - 1.0); }
      S.scorers.push({
        team: team, name: sc.name, num: sc.num,
        minute: Math.floor(S.t / 60) + 1, own: sc.team !== team,
        assist: (S.lastPasser >= 0 && S.lastPasser !== sc.id && S.players[S.lastPasser] && S.players[S.lastPasser].team === team) ? S.players[S.lastPasser].name : null
      });
      if (S.lastPasser >= 0 && S.players[S.lastPasser] && S.players[S.lastPasser].team === team && S.lastPasser !== sc.id) {
        S.players[S.lastPasser].a++;
        S.players[S.lastPasser].rating = Math.min(10, S.players[S.lastPasser].rating + 0.7);
      }
    }
    S.state = 'goal';
    S.stateT = 3.4;
    S.events.push({ type: 'goal', team: team });
    S.goalBy = team;
    S.ball.vx *= 0.2; S.ball.vy *= 0.2;
  }

  function restart(S, type, team, x, y) {
    S.state = 'restart';
    S.stateT = type === 'corner' ? 1.5 : 1.1;
    S.restart = { type: type, team: team, x: x, y: y };
    S.ball.x = x; S.ball.y = y; S.ball.z = BALL_R;
    S.ball.vx = S.ball.vy = S.ball.vz = 0; S.ball.owner = -1; S.ball.spin = 0;
    S.ball.lastTeam = -1;
    S.players.forEach(function (p) {
      p.vx = p.vy = 0;
      if (p.team === team && !p.isGK) {
        var dx = p.hx - x, dy = p.hy - y;
        if (len(dx, dy) > 34) { p.x = p.hx; p.y = p.hy; }
      }
    });
    S.events.push({ type: 'whistle', soft: true });
  }

  function endRestart(S) {
    var r = S.restart;
    if (!r) { S.state = 'play'; return; }
    // nearest player of the restart team takes it
    var taker = null, bd = 1e9;
    S.players.forEach(function (p) {
      if (p.team !== r.team || p.isGK) return;
      var d = len(p.x - r.x, p.y - r.y);
      if (d < bd) { bd = d; taker = p; }
    });
    if (taker) {
      taker.x = r.x - (r.team === 0 ? 0.8 : -0.8); taker.y = r.y;
      var mate = bestPass(S, taker, true);
      if (r.type === 'corner') {
        // corner: lofted ball into the box
        var gx = r.team === 0 ? P.w - 6 : 6;
        var gy = P.h / 2 + rnd(-6, 6);
        kickBall(S, taker, gx, gy, 17, 6.5, 0);
      } else if (r.type === 'goalkick') {
        var tx = r.team === 0 ? 52 : 53, ty = rnd(14, 54);
        kickBall(S, taker, tx, ty, 20, 7, 0);
      } else if (mate) {
        kickBall(S, taker, mate.x, mate.y, 15, 0, 0);
      }
      S.ball.lastTeam = r.team;
      S.ball.lastTouch = taker.id;
    }
    S.restart = null;
    S.state = 'play';
  }

  function kickBall(S, from, tx, ty, speed, loft, spin) {
    var dx = tx - from.x, dy = ty - from.y;
    var d = Math.max(0.001, len(dx, dy));
    var nx = dx / d, ny = dy / d;
    S.ball.owner = -1;
    S.ball.x = from.x + nx * 0.85; S.ball.y = from.y + ny * 0.85;
    S.ball.vx = nx * speed; S.ball.vy = ny * speed;
    S.ball.vz = loft || 0;
    S.ball.spin = spin || 0;
    S.ball.lastTouch = from.id; S.ball.lastTeam = from.team;
    from.holdCd = 0.32;
    from.cd = 0.22;
    S.lastPasser = from.id;
    return d;
  }

  // ---- passing helpers ----
  function passScore(S, from, mate) {
    var opp = 1 - from.team;
    var d = len(mate.x - from.x, mate.y - from.y);
    if (d < 3 || d > 45) return -99;
    var forward = (mate.x - from.x) * (from.team === 0 ? 1 : -1);
    var nearest = 99, block = 0;
    for (var i = 0; i < S.players.length; i++) {
      var q = S.players[i];
      if (q.team !== opp) continue;
      var dd = len(q.x - mate.x, q.y - mate.y);
      if (dd < nearest) nearest = dd;
      // lane blocked?
      var ax = mate.x - from.x, ay = mate.y - from.y;
      var t = ((q.x - from.x) * ax + (q.y - from.y) * ay) / (ax * ax + ay * ay);
      if (t > 0.05 && t < 0.95) {
        var px = from.x + ax * t, py = from.y + ay * t;
        if (len(q.x - px, q.y - py) < 1.6) block += 1;
      }
    }
    var s = forward * 0.55 + Math.min(nearest, 14) * 0.9 - d * 0.14 - block * 6;
    if (mate.isGK) s -= 12;
    return s;
  }

  function bestPass(S, from, safeOnly) {
    var best = null, bs = safeOnly ? -6 : 1.5;
    for (var i = 0; i < S.players.length; i++) {
      var m = S.players[i];
      if (m.team !== from.team || m.id === from.id) continue;
      var s = passScore(S, from, m);
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }

  // ---- possession / contact ----
  function gain(S, p) {
    S.ball.owner = p.id;
    S.ball.lastTouch = p.id;
    S.ball.lastTeam = p.team;
    S.ball.vx = S.ball.vy = 0; S.ball.vz = 0; S.ball.z = BALL_R; S.ball.spin = 0;
    p.holdCd = 0.18;
    S.possTeam = p.team;
  }

  function tackleAttempt(S, p, owner) {
    var diff = S.cfg.difficulty;
    var base = diff.tackle * (0.68 + (p.defend || 60) / 100 * 0.62);
    var ang = Math.atan2(p.y - owner.y, p.x - owner.x);
    var behind = Math.cos(ang - owner.face) < -0.2 ? 0.75 : 1;
    var chance = base * behind;
    p.tackleCd = 0.55;
    S.stats.tackles[p.team]++;
    p.tk++;
    S.events.push({ type: 'tackle' });
    if (Math.random() < chance) {
      // clean win
      var nx = owner.x - p.x, ny = owner.y - p.y;
      var d = Math.max(0.001, len(nx, ny));
      S.ball.owner = -1;
      S.ball.vx = (nx / d) * 4 + rnd(-2, 2);
      S.ball.vy = (ny / d) * 4 + rnd(-2, 2);
      S.ball.z = BALL_R;
      S.ball.lastTeam = p.team; S.ball.lastTouch = p.id;
      owner.cd = 0.5;
      p.holdCd = 0.12;
    } else {
      owner.cd = 0.2;
      if (Math.random() < 0.12) {
        S.stats.fouls[p.team]++;
        var defGoalX = owner.team === 0 ? 0 : P.w;
        var inBox = Math.abs(owner.x - defGoalX) < P.boxW && Math.abs(owner.y - P.h / 2) < P.boxH / 2;
        if (inBox) penalty(S, owner.team);
        else freeKick(S, owner.team, clamp(owner.x, 2, P.w - 2), clamp(owner.y, 2, P.h - 2));
      }
    }
  }

  function updateBall(S, dt) {
    var b = S.ball;
    if (b.owner >= 0) {
      var o = S.players[b.owner];
      if (!o) { b.owner = -1; return; }
      var fx = Math.cos(o.face), fy = Math.sin(o.face);
      b.x = o.x + fx * 0.78; b.y = o.y + fy * 0.78; b.z = BALL_R;
      b.vx = o.vx; b.vy = o.vy;
      return;
    }
    // air / ground integration
    var sp = len(b.vx, b.vy);
    if (sp > 0.001) {
      var ax = -b.spin * b.vy * 0.06, ay = b.spin * b.vx * 0.06;
      b.vx += ax * dt; b.vy += ay * dt;
    }
    var drag = b.z > BALL_R + 0.05 ? 0.10 : 0.62;
    var f = Math.exp(-drag * dt);
    b.vx *= f; b.vy *= f;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.z > BALL_R || b.vz > 0) {
      b.vz -= G * dt;
      b.z += b.vz * dt;
      if (b.z <= BALL_R) {
        b.z = BALL_R;
        if (Math.abs(b.vz) > 1.6) { b.vz = -b.vz * 0.48; b.events_bounce = 1; }
        else b.vz = 0;
      }
    }
    b.spin *= Math.exp(-1.6 * dt);
    var s2 = len(b.vx, b.vy);
    if (s2 > 42) { b.vx *= 42 / s2; b.vy *= 42 / s2; }
  }

  function checkGoal(S) {
    var b = S.ball;
    if (b.x > -BALL_R && b.x < P.w + BALL_R) return false;
    var yc = Math.abs(b.y - P.h / 2);
    if (yc < P.goalW / 2 - 0.05 && b.z < P.goalH - 0.05) {
      var team = b.x < 0 ? 1 : 0; // scored in the left goal => away team scores
      goal(S, team);
      return true;
    }
    return false;
  }

  function outOfPlay(S) {
    var b = S.ball;
    if (b.y < -BALL_R || b.y > P.h + BALL_R) {
      var toTeam = 1 - (b.lastTeam < 0 ? 0 : b.lastTeam);
      restart(S, 'throw', toTeam, clamp(b.x, 2, P.w - 2), b.y < 0 ? 0.6 : P.h - 0.6);
      return true;
    }
    if (b.x < -BALL_R || b.x > P.w + BALL_R) {
      var attacker = b.x < 0 ? 1 : 0;   // team attacking that goal
      var defender = 1 - attacker;
      if (b.lastTeam === defender) {
        S.stats.corners[attacker]++;
        restart(S, 'corner', attacker, b.x < 0 ? 0.8 : P.w - 0.8, b.y < P.h / 2 ? 0.8 : P.h - 0.8);
      } else {
        restart(S, 'goalkick', defender, b.x < 0 ? 5.5 : P.w - 5.5, P.h / 2);
      }
      return true;
    }
    return false;
  }

  function separate(S) {
    var ps = S.players;
    for (var i = 0; i < ps.length; i++) {
      for (var j = i + 1; j < ps.length; j++) {
        var a = ps[i], b = ps[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = len(dx, dy);
        var min = R * 2;
        if (d > 0.0001 && d < min) {
          var push = (min - d) * 0.5;
          dx /= d; dy /= d;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
    }
  }

  function movePlayer(S, p, tx, ty, dt, spdMul) {
    var dx = tx - p.x, dy = ty - p.y;
    var d = len(dx, dy);
    var sprint = spdMul > 1;
    var paceK = 0.84 + (p.pace || 60) / 100 * 0.34;
    var max = (sprint ? SPRINT : BASE_SPD) * paceK * (spdMul || 1) * (0.72 + 0.28 * p.stamina / 100);
    var want = d > 0.4 ? max : 0;
    if (d > 0.001) { dx /= d; dy /= d; } else { dx = 0; dy = 0; }
    var dvx = dx * want - p.vx, dvy = dy * want - p.vy;
    var dl = len(dvx, dvy);
    var maxA = ACCEL * dt;
    if (dl > maxA && dl > 0) { dvx *= maxA / dl; dvy *= maxA / dl; }
    p.vx += dvx; p.vy += dvy;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (len(p.vx, p.vy) > 0.6) p.face = Math.atan2(p.vy, p.vx);
    p.stamina = clamp(p.stamina + (sprint && d > 1 ? -7 : 5) * dt, 12, 100);
    p.x = clamp(p.x, -2, P.w + 2); p.y = clamp(p.y, -2, P.h + 2);
  }

  function sub(S, team, outId, inId) {
    var out = S.players[outId], bench = S.bench[team] || [];
    var bi = -1;
    for (var i = 0; i < bench.length; i++) if (bench[i].id === inId) bi = i;
    if (!out || bi < 0 || out.team !== team || out.isGK) return false;
    var inp = bench.splice(bi, 1)[0];
    inp.team = team; inp.x = out.x; inp.y = out.y; inp.hx = out.hx; inp.hy = out.hy;
    inp.vx = 0; inp.vy = 0; inp.id = out.id; inp.isGK = false; inp.stamina = Math.min(100, inp.stamina + 25);
    inp.onPitch = true;
    S.players[out.id] = inp;
    S.subsUsed[team] = (S.subsUsed[team] || 0) + 1;
    if (S.ctrlId === out.id) S.ctrlId = inp.id;
    S.events.push({ type: 'switch' });
    return true;
  }

  function setPiece(S, type, team, x, y) {
    S.state = 'setpiece';
    S.stateT = type === 'penalty' ? 2.2 : 1.6;
    S.setpiece = { type: type, team: team, x: x, y: y };
    S.ball.x = x; S.ball.y = y; S.ball.z = BALL_R;
    S.ball.vx = S.ball.vy = S.ball.vz = 0; S.ball.owner = -1; S.ball.spin = 0;
    S.events.push({ type: 'whistle', soft: false });
    if (type === 'penalty') {
      // clear the box, keeper on the line
      S.players.forEach(function (p) {
        if (p.isGK) { p.x = p.team === 0 ? 1.2 : P.w - 1.2; p.y = P.h / 2; }
        else if (p.team !== team && Math.abs(p.x - x) < 20) { p.x = p.team === 0 ? 12 : P.w - 12; p.y = P.h / 2 + (p.y - P.h / 2) * 1.4; }
      });
    }
  }

  function freeKick(S, team, x, y) {
    setPiece(S, 'freekick', team, x, y);
  }
  function penalty(S, team) {
    var gx = team === 0 ? P.w - 11 : 11;
    setPiece(S, 'penalty', team, gx, P.h / 2);
  }

  function runSetPiece(S) {
    var sp = S.setpiece;
    if (!sp) { S.state = 'play'; return; }
    var team = sp.team;
    var cands = S.players.filter(function (p) { return p.team === team && !p.isGK; });
    cands.sort(function (a, b) { return (b.pass + b.shoot) - (a.pass + a.shoot); });
    var taker = cands[0];
    if (!taker) { S.state = 'play'; return; }
    taker.x = sp.x - (team === 0 ? 0.9 : -0.9); taker.y = sp.y;
    var gx = team === 0 ? P.w + 0.8 : -0.8;
    var d = len(gx - sp.x, P.h / 2 - sp.y);
    if (sp.type === 'penalty') {
      var py = P.h / 2 + rnd(-1, 1) * 2.6;
      kickBall(S, taker, gx, py, 26, 0.4, rnd(-0.3, 0.3));
      S.stats.shots[team]++; S.stats.onTarget[team]++;
      S.events.push({ type: 'kick', power: 0.9 });
    } else if (sp.type === 'freekick') {
      if (d < 30) {
        var fy = P.h / 2 + rnd(-1, 1) * 2.2;
        kickBall(S, taker, gx, fy, 24, 2.2, rnd(-1.4, 1.4));
        S.stats.shots[team]++; S.stats.onTarget[team]++;
        S.events.push({ type: 'kick', power: 0.85 });
      } else {
        var boxX = team === 0 ? P.w - 12 : 12;
        var boxY = P.h / 2 + rnd(-6, 6);
        kickBall(S, taker, boxX, boxY, 19, 7.5, 0);
        S.events.push({ type: 'kick', power: 0.6 });
      }
    }
    S.setpiece = null;
    S.state = 'play';
  }

  // ---- extra pass / shot types ----
  function throughBall(S, from) {
    var dir = from.team === 0 ? 1 : -1;
    var best = null, bs = -1e9;
    for (var i = 0; i < S.players.length; i++) {
      var m = S.players[i];
      if (m.team !== from.team || m.id === from.id || m.isGK) continue;
      var ahead = (m.x - from.x) * dir;
      if (ahead < 2) continue;
      var nearOpp = 99;
      for (var j = 0; j < S.players.length; j++) {
        var q = S.players[j];
        if (q.team === m.team) continue;
        var dd = len(q.x - (m.x + dir * 6), q.y - m.y);
        if (dd < nearOpp) nearOpp = dd;
      }
      var sc = ahead * 0.5 + Math.min(nearOpp, 18) * 1.1 - len(m.x - from.x, m.y - from.y) * 0.08;
      if (sc > bs) { bs = sc; best = m; }
    }
    if (!best) return false;
    var tx = best.x + dir * 9 + best.vx * 0.4, ty = best.y + best.vy * 0.4;
    var d = len(tx - from.x, ty - from.y);
    kickBall(S, from, tx, ty, clamp(d * 1.15, 13, 22), 0, 0);
    S.stats.passes[from.team]++; from.ps++;
    S.events.push({ type: 'kick', power: 0.5 });
    return true;
  }

  function lobPass(S, from, mate) {
    var m = mate || bestPass(S, from, false);
    if (!m) return false;
    var d = len(m.x - from.x, m.y - from.y);
    kickBall(S, from, m.x + m.vx * 0.25, m.y + m.vy * 0.25, clamp(d * 0.95, 10, 20), 8.5, 0);
    S.stats.passes[from.team]++; from.ps++;
    S.events.push({ type: 'kick', power: 0.5 });
    return true;
  }

  function finesseShot(S, p, power) {
    var gx = p.team === 0 ? P.w + 0.8 : -0.8;
    var side = p.y > P.h / 2 ? -1 : 1;
    var aimY = P.h / 2 + side * (P.goalW * 0.42);
    var acc = 0.35 + (p.shoot || 60) / 100 * 0.55;
    aimY += rnd(-1, 1) * (1 - acc) * 4;
    var d = len(gx - p.x, aimY - p.y);
    if (d > 30) return false;
    kickBall(S, p, gx, aimY, 17 + power * 8, 1.0, side * 1.6);
    S.stats.shots[p.team]++;
    if (Math.abs(aimY - P.h / 2) < P.goalW / 2) S.stats.onTarget[p.team]++;
    S.events.push({ type: 'kick', power: 0.6 });
    p.cd = 0.3;
    return true;
  }

  function step(S, dt) {
    dt = Math.min(dt, 0.05);
    S.t += dt;
    var diff = S.cfg.difficulty;

    if (S.state === 'fulltime') return;

    if (S.state === 'goal') {
      S.stateT -= dt;
      updateBall(S, dt);
      if (S.stateT <= 0) { kickoff(S, 1 - S.goalBy); }
      return;
    }
    if (S.state === 'kickoff') {
      S.stateT -= dt;
      S.players.forEach(function (p) { p.vx *= 0.9; p.vy *= 0.9; });
      if (S.stateT <= 0) {
        S.state = 'play';
        var st = S.players.filter(function (p) { return p.team === S.kickTeam && p.role === 'FW'; })[0];
        if (st) {
          var mate = bestPass(S, st, true) || S.players.filter(function (q) { return q.team === st.team && !q.isGK; })[0];
          if (mate) kickBall(S, st, mate.x, mate.y, 12, 0, 0);
        }
      }
      return;
    }
    if (S.state === 'setpiece') {
      S.stateT -= dt;
      S.players.forEach(function (p) { p.vx *= 0.85; p.vy *= 0.85; });
      if (S.stateT <= 0) runSetPiece(S);
      return;
    }
    if (S.state === 'restart') {
      S.stateT -= dt;
      S.players.forEach(function (p) { p.vx *= 0.85; p.vy *= 0.85; });
      if (S.stateT <= 0) endRestart(S);
      return;
    }

    // ---- play ----
    if (S.t >= S.cfg.length) {
      S.state = 'fulltime';
      S.stateT = 0;
      S.events.push({ type: 'whistle', long: true });
      return;
    }

    // control switching / input handled by AI or player
    S.players.forEach(function (p) {
      p.cd = Math.max(0, p.cd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.holdCd = Math.max(0, p.holdCd - dt);
      if (S.userActive && p.id === S.ctrlId && p.team === S.cfg.userTeam && !p.isGK) {
        userStep(S, p, dt);
      } else {
        AI.step(S, p, dt);
      }
    });

    separate(S);
    updateBall(S, dt);

    // pick up loose ball
    if (S.ball.owner < 0 && S.ball.z < 1.4) {
      var cand = null, bd = CONTROL;
      for (var i = 0; i < S.players.length; i++) {
        var p = S.players[i];
        if (p.holdCd > 0 || p.cd > 0) continue;
        var d = len(p.x - S.ball.x, p.y - S.ball.y);
        if (d < bd) { bd = d; cand = p; }
      }
      if (cand) gain(S, cand);
    }

    // possession stats + auto switch
    if (S.ball.owner >= 0) {
      var ow = S.players[S.ball.owner];
      S.possTeam = ow.team;
      S.stats.poss[ow.team] += dt;
      S.lastPossTeam = ow.team;
      if (S.userActive && ow.team === S.cfg.userTeam && ow.id !== S.ctrlId && !ow.isGK) {
        // keep control on the man with the ball
        S.ctrlId = ow.id;
      }
    } else {
      S.possTeam = -1;
      // a loose ball belongs to whoever touched it last, so the split always sums to play time
      var lt = S.ball.lastTeam;
      if (lt === 0 || lt === 1) { S.stats.poss[lt] += dt; S.lastPossTeam = lt; }
    }

    if (checkGoal(S)) return;
    if (outOfPlay(S)) return;
  }

  function userStep(S, p, dt) {
    var inp = S.userInput;
    var mag = len(inp.ax, inp.ay);
    var sprint = inp.sprint && p.stamina > 8;
    if (mag > 0.12) {
      var max = (sprint ? SPRINT : BASE_SPD) * (0.84 + (p.pace || 60) / 100 * 0.34) * 1.03;
      var tx = p.x + inp.ax * 3, ty = p.y + inp.ay * 3;
      var dx = inp.ax / mag, dy = inp.ay / mag;
      var want = max * Math.min(1, mag);
      var dvx = dx * want - p.vx, dvy = dy * want - p.vy;
      var dl = len(dvx, dvy), maxA = ACCEL * 1.15 * dt;
      if (dl > maxA && dl > 0) { dvx *= maxA / dl; dvy *= maxA / dl; }
      p.vx += dvx; p.vy += dvy;
      p.face = Math.atan2(dy, dx);
      p.stamina = clamp(p.stamina + (sprint ? -8 : 3) * dt, 10, 100);
    } else {
      p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt);
      p.stamina = clamp(p.stamina + 6 * dt, 10, 100);
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = clamp(p.x, -2, P.w + 2); p.y = clamp(p.y, -2, P.h + 2);

    var hasBall = S.ball.owner === p.id;
    if (inp.through) {
      inp.through = false;
      if (hasBall && p.cd <= 0) Sim.throughBall(S, p);
    }
    if (inp.lob) {
      inp.lob = false;
      if (hasBall && p.cd <= 0) Sim.lobPass(S, p);
    }
    if (inp.finesse > 0) {
      var fw = clamp(inp.finesse, 0.25, 1);
      inp.finesse = 0;
      if (hasBall && p.cd <= 0) Sim.finesseShot(S, p, fw);
    }
    if (inp.pass) {
      inp.pass = false;
      if (hasBall && p.cd <= 0) {
        var mate = aimPass(S, p);
        if (mate) {
          var d = len(mate.x - p.x, mate.y - p.y);
          kickBall(S, p, mate.x + mate.vx * 0.18, mate.y + mate.vy * 0.18, clamp(d * 1.35, 11, 24), d > 22 ? 3.2 : 0, 0);
          S.stats.passes[p.team]++;
          S.events.push({ type: 'kick', power: 0.5 });
        }
      } else if (!hasBall) {
        S.ctrlId = pickCtrl(S);
        S.events.push({ type: 'switch' });
      }
    }
    if (inp.shootRelease > 0 && hasBall && p.cd <= 0) {
      var pw = clamp(inp.shootRelease, 0.25, 1);
      inp.shootRelease = 0;
      var gy = P.h / 2 + rnd(-1, 1) * (P.goalW * 0.42) * (1.15 - pw);
      var gx = p.team === 0 ? P.w + 1 : -1;
      var dist = len(gx - p.x, gy - p.y);
      if (dist < 34) {
        kickBall(S, p, gx, gy, 21 + pw * 15, pw > 0.75 ? 1.6 : 0, rnd(-0.4, 0.4));
        S.stats.shots[p.team]++;
        if (Math.abs(gy - P.h / 2) < P.goalW / 2) S.stats.onTarget[p.team]++;
        S.events.push({ type: 'kick', power: pw });
        p.cd = 0.3;
      }
    }
    if (inp.switchP) {
      inp.switchP = false;
      var cur = S.ctrlId;
      var list = S.players.filter(function (q) { return q.team === S.cfg.userTeam && !q.isGK && q.id !== cur; });
      list.sort(function (a, b) { return len(a.x - S.ball.x, a.y - S.ball.y) - len(b.x - S.ball.x, b.y - S.ball.y); });
      if (list.length) { S.ctrlId = list[0].id; S.events.push({ type: 'switch' }); }
    }
  }

  function aimPass(S, p) {
    // prefer a teammate roughly in the direction the stick is pushed
    var ax = S.userInput.ax, ay = S.userInput.ay;
    var aim = len(ax, ay) > 0.2 ? Math.atan2(ay, ax) : p.face;
    var best = null, bs = -1e9;
    for (var i = 0; i < S.players.length; i++) {
      var m = S.players[i];
      if (m.team !== p.team || m.id === p.id) continue;
      var ang = Math.atan2(m.y - p.y, m.x - p.x);
      var da = Math.abs(((ang - aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      var d = len(m.x - p.x, m.y - p.y);
      var s = (Math.PI - da) * 3.2 - d * 0.16 + (m.isGK ? -4 : 0);
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }

  return {
    P: P, R: R, BALL_R: BALL_R, G: G,
    createMatch: createMatch, step: step, kickoff: kickoff,
    pickCtrl: pickCtrl, gain: gain, kickBall: kickBall, bestPass: bestPass,
    passScore: passScore, movePlayer: movePlayer, len: len, clamp: clamp, rnd: rnd,
    tackleAttempt: tackleAttempt,
    sub: sub, throughBall: throughBall, lobPass: lobPass, finesseShot: finesseShot,
    freeKick: freeKick, penalty: penalty
  };
})();
if (typeof module !== 'undefined') module.exports = Sim;
