/* AHMED FC - AI: positioning, decisions, keeper */
var AI = (function () {
  var P = Sim.P, len = Sim.len, clamp = Sim.clamp, rnd = Sim.rnd;

  function nearestOpp(S, p) {
    var best = 1e9, who = null;
    for (var i = 0; i < S.players.length; i++) {
      var q = S.players[i];
      if (q.team === p.team) continue;
      var d = len(q.x - p.x, q.y - p.y);
      if (d < best) { best = d; who = q; }
    }
    return { d: best, p: who };
  }

  function prepare(S) {
    if (S._aiT === S.t) return;
    S._aiT = S.t;
    var ball = S.ball;
    var chase = [[], []];
    for (var t = 0; t < 2; t++) {
      var list = S.players.filter(function (p) { return p.team === t && !p.isGK; });
      list.sort(function (a, b) {
        return len(a.x - ball.x, a.y - ball.y) - len(b.x - ball.x, b.y - ball.y);
      });
      chase[t] = list.slice(0, 2);
    }
    S._chase = chase;
  }

  function isChaser(S, p) {
    var c = S._chase && S._chase[p.team];
    if (!c) return false;
    var n = S.cfg.difficulty.press || 1;
    for (var i = 0; i < Math.min(n, c.length); i++) if (c[i].id === p.id) return true;
    return false;
  }

  function homeTarget(S, p) {
    var ball = S.ball;
    var attackDir = p.team === 0 ? 1 : -1;
    var hasPoss = S.possTeam === p.team;
    var shiftX = (ball.x - P.w / 2) * (hasPoss ? 0.40 : 0.55);
    var shiftY = (ball.y - P.h / 2) * (hasPoss ? 0.32 : 0.46);
    var tx = p.hx + shiftX, ty = p.hy + shiftY;
    if (hasPoss) {
      if (p.role === 'FW') tx += attackDir * 4.5;
      if (p.role === 'MF') tx += attackDir * 2.2;
    } else {
      if (p.role === 'FW') tx -= attackDir * 4;
      if (p.role === 'DF') tx -= attackDir * 1.5;
    }
    // never let the line go past the ball on the wrong side
    if (p.role === 'DF') {
      tx = clamp(tx, 3, P.w - 3);
      if (p.team === 0) tx = Math.min(tx, Math.max(6, ball.x + 12));
      else tx = Math.max(tx, Math.min(P.w - 6, ball.x - 12));
    }
    // spread away from the closest teammate
    var near = null, nd = 7;
    for (var i = 0; i < S.players.length; i++) {
      var q = S.players[i];
      if (q.team !== p.team || q.id === p.id || q.isGK) continue;
      var d = len(q.x - tx, q.y - ty);
      if (d < nd) { nd = d; near = q; }
    }
    if (near && nd < 6) {
      var ax = tx - near.x, ay = ty - near.y, al = Math.max(0.001, len(ax, ay));
      tx += (ax / al) * (6 - nd) * 0.9;
      ty += (ay / al) * (6 - nd) * 0.9;
    }
    return { x: clamp(tx, 1.5, P.w - 1.5), y: clamp(ty, 1.5, P.h - 1.5) };
  }

  function keeper(S, p, dt) {
    var diff = S.cfg.difficulty;
    p.saveCd = Math.max(0, (p.saveCd || 0) - dt);
    var goalX = p.team === 0 ? 0 : P.w;
    var dir = p.team === 0 ? 1 : -1;
    var ball = S.ball;
    var bx = ball.x, by = ball.y;

    // holding the ball: distribute quickly
    if (ball.owner === p.id) {
      p.hold = (p.hold || 0) + dt;
      Sim.movePlayer(S, p, goalX + dir * 2.5, clamp(p.y, P.h / 2 - 8, P.h / 2 + 8), dt, 0.6);
      if (p.hold > 0.75) {
        p.hold = 0;
        var mate = Sim.bestPass(S, p, false);
        if (mate && Math.random() < 0.55) {
          var d0 = len(mate.x - p.x, mate.y - p.y);
          Sim.kickBall(S, p, mate.x, mate.y, clamp(d0 * 1.4, 12, 24), d0 > 24 ? 3.4 : 0, 0);
          S.stats.passes[p.team]++;
        } else {
          var tx0 = p.team === 0 ? rnd(45, 70) : rnd(35, 60);
          var ty0 = rnd(12, 56);
          Sim.kickBall(S, p, tx0, ty0, 24, 7.5, 0);
        }
        S.events.push({ type: 'kick', power: 0.7 });
      }
      return;
    }
    p.hold = 0;

    // shot incoming?
    var incoming = false, crossY = by, tHit = 9;
    if (ball.owner < 0) {
      var toLine = (goalX - bx) * dir;
      var vAlong = ball.vx * dir;
      if (vAlong > 4 && toLine > 0) {
        tHit = toLine / vAlong;
        crossY = by + ball.vy * tHit;
        if (tHit < 0.9 && Math.abs(crossY - P.h / 2) < P.goalW / 2 + 2.2) incoming = true;
      }
    }

    var tx, ty;
    if (incoming) {
      tx = goalX + dir * 0.7;
      ty = clamp(crossY, P.h / 2 - P.goalW / 2 - 0.8, P.h / 2 + P.goalW / 2 + 0.8);
      Sim.movePlayer(S, p, tx, ty, dt, 1.55);
      p.face = dir > 0 ? 0 : Math.PI;
    } else {
      var ownPoss = ball.owner >= 0 && S.players[ball.owner].team === p.team;
      var depth = ownPoss ? 1.2 : 1.6;
      if (!ownPoss && Math.abs(bx - goalX) < 26) depth = 2.4;
      tx = goalX + dir * depth;
      ty = clamp(P.h / 2 + (by - P.h / 2) * 0.42, P.h / 2 - P.goalW / 2 - 1.2, P.h / 2 + P.goalW / 2 + 1.2);
      // sweep loose balls in the box
      var dB = len(bx - p.x, by - p.y);
      if (!ownPoss && Math.abs(bx - goalX) < 16 && Math.abs(by - P.h / 2) < 18 && dB < 9 && ball.z < 2.5) {
        tx = bx; ty = by;
        Sim.movePlayer(S, p, tx, ty, dt, 1.25);
      } else {
        Sim.movePlayer(S, p, tx, ty, dt, ownPoss ? 0.7 : 0.95);
      }
      p.face = dir > 0 ? 0 : Math.PI;
    }

    // save
    var d = len(ball.x - p.x, ball.y - p.y);
    if (d < 2.0 && ball.z < 2.3 && ball.owner < 0) {
      var sp = len(ball.vx, ball.vy);
      if (sp > 3) {
        var towardGoal = ball.vx * dir > 1;
        if (towardGoal) {
          var chance = diff.keeper * (0.55 + Math.min(0.45, sp / 60));
          if (Math.random() < chance) {
            Sim.gain(S, p);
            if (p.saveCd <= 0) { S.stats.saves[p.team]++; p.saveCd = 1.2; }
            S.events.push({ type: 'save' });
            p.cd = 0.55;
          } else {
            var nx = ball.vx / sp, ny = ball.vy / sp;
            ball.vx = -nx * sp * 0.35 + rnd(-3, 3);
            ball.vy = -ny * sp * 0.35 + rnd(-4, 4);
            ball.vz = rnd(1, 4);
            ball.lastTeam = p.team; ball.lastTouch = p.id;
            if (p.saveCd <= 0) { S.stats.saves[p.team]++; p.saveCd = 1.2; }
            S.events.push({ type: 'save' });
          }
        } else if (sp < 12 && Math.random() < 0.7) {
          Sim.gain(S, p);
        }
      } else if (ball.z < 1.6) {
        Sim.gain(S, p);
      }
    }
  }

  function shootAI(S, p, power, accuracy) {
    var goalX = p.team === 0 ? P.w + 0.6 : -0.6;
    var aimY = P.h / 2 + rnd(-1, 1) * (P.goalW * 0.62);
    var err = (1 - accuracy) * rnd(-6, 6);
    aimY += err;
    var d = len(goalX - p.x, aimY - p.y);
    if (d > 36) return false;
    Sim.kickBall(S, p, goalX, aimY, 22 + power * 13, power > 0.7 ? 1.4 : 0, rnd(-0.5, 0.5));
    S.stats.shots[p.team]++;
    if (Math.abs(aimY - P.h / 2) < P.goalW / 2) S.stats.onTarget[p.team]++;
    S.events.push({ type: 'kick', power: power });
    p.cd = 0.34;
    return true;
  }

  function withBall(S, p, dt) {
    var diff = S.cfg.difficulty;
    var mul = diff.speed;
    var opp = nearestOpp(S, p);
    var goalX = p.team === 0 ? P.w : 0;
    var dGoal = len(goalX - p.x, P.h / 2 - p.y);

    p.dec -= dt;
    if (p.dec <= 0) {
      p.dec = diff.react * rnd(0.75, 1.3);
      // shoot?
      if (dGoal < 25 && opp.d > 1.1) {
        var angle = Math.abs(p.y - P.h / 2);
        if (angle < 16 || dGoal < 12) {
          if (Math.random() < diff.shoot * 0.55) {
            shootAI(S, p, rnd(0.55, 1), 0.55 + diff.shoot * 0.4);
            return;
          }
        }
      }
      // pass?
      var mate = Sim.bestPass(S, p, false);
      var underPressure = opp.d < 2.4;
      if (mate && (underPressure || Math.random() < 0.42)) {
        var d = len(mate.x - p.x, mate.y - p.y);
        var err = diff.passErr * (underPressure ? 1.3 : 1);
        var tx = mate.x + rnd(-1, 1) * err * 9 + mate.vx * 0.2;
        var ty = mate.y + rnd(-1, 1) * err * 9 + mate.vy * 0.2;
        Sim.kickBall(S, p, tx, ty, clamp(d * 1.4, 11, 26), d > 24 ? 3.4 : 0, 0);
        S.stats.passes[p.team]++;
        S.events.push({ type: 'kick', power: 0.45 });
        p.dec = 0.5;
        return;
      }
    }

    // dribble toward goal, steering around the closest opponent
    var aimX = goalX, aimY = P.h / 2 + (p.y - P.h / 2) * 0.35;
    if (opp.p && opp.d < 4.5) {
      var ax = p.x - opp.p.x, ay = p.y - opp.p.y;
      var al = Math.max(0.001, len(ax, ay));
      aimX += (ax / al) * 7;
      aimY += (ay / al) * 9;
    }
    var spd = opp.d < 3 ? 1.28 : 1.05;
    Sim.movePlayer(S, p, aimX, aimY, dt, spd * mul);
    // lose control when sprinting into contact
    if (opp.d < 1.5 && Math.random() < 0.02) {
      S.ball.owner = -1;
      S.ball.vx = p.vx * 0.8 + rnd(-2, 2);
      S.ball.vy = p.vy * 0.8 + rnd(-2, 2);
      S.ball.lastTeam = p.team; S.ball.lastTouch = p.id;
      p.cd = 0.3;
    }
  }

  function step(S, p, dt) {
    prepare(S);
    if (p.isGK) { keeper(S, p, dt); return; }
    var diff = S.cfg.difficulty;
    var mul = diff.speed;
    var ball = S.ball;

    if (ball.owner === p.id) { withBall(S, p, dt); return; }

    // press the man on the ball
    if (ball.owner >= 0 && S.players[ball.owner].team !== p.team) {
      var owner = S.players[ball.owner];
      var dOwner = len(owner.x - p.x, owner.y - p.y);
      if (isChaser(S, p) && dOwner < 22) {
        // approach from the goal side
        var gx = p.team === 0 ? 0 : P.w;
        var ax = owner.x - gx, ay = owner.y - P.h / 2;
        var al = Math.max(0.001, len(ax, ay));
        var tx = owner.x + (ax / al) * 0.5, ty = owner.y + (ay / al) * 0.5;
        Sim.movePlayer(S, p, tx, ty, dt, 1.3 * mul);
        if (dOwner < 1.7 && p.tackleCd <= 0) Sim.tackleAttempt(S, p, owner);
        return;
      }
    }

    // loose ball near: go get it
    var dBall = len(ball.x - p.x, ball.y - p.y);
    if (ball.owner < 0 && isChaser(S, p)) {
      var tx2 = ball.x + ball.vx * 0.16, ty2 = ball.y + ball.vy * 0.16;
      Sim.movePlayer(S, p, tx2, ty2, dt, 1.35 * mul);
      return;
    }

    var t = homeTarget(S, p);
    var dist = len(t.x - p.x, t.y - p.y);
    var spd = dist > 12 ? 1.22 : dist > 4 ? 1.0 : 0.72;
    Sim.movePlayer(S, p, t.x, t.y, dt, spd * mul);

    // an attacker in the box looking for a rebound
    if (p.role === 'FW' && ball.owner < 0 && dBall < 5 && ball.z < 2) {
      Sim.movePlayer(S, p, ball.x, ball.y, dt, 1.4 * mul);
    }
  }

  return { step: step, prepare: prepare, keeper: keeper };
})();
if (typeof module !== 'undefined') module.exports = AI;
