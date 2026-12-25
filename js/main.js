/* AHMED FC - game loop, input, on-screen controls, replay */
var Main = (function () {
  var cv, ctx, S = null, mode = 'quick';
  var last = 0, acc = 0, running = false, ended = false;
  var W = 0, H = 0, dpr = 1;
  var stick = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
  var buttons = [];
  var charge = 0, charging = false, chargeId = -1;
  var passHold = 0, passDown = false, passId = -1, modHeld = false, modId = -1;
  var keys = {};
  var replayBuf = [], replayFrames = null, replayIdx = 0, replayT = 0, replayActive = false, replayStart = 0;

  function cfg() {
    var s = App.settings || {};
    return {
      scale: s.btnScale || 1,
      hand: s.hand || 'right'
    };
  }

  function layout() {
    W = cv.clientWidth; H = cv.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var base = Math.min(W, H);
    var c = cfg();
    var pad = Math.max(12, base * 0.035);
    var rs = Math.max(28, Math.min(base * 0.098, 50)) * c.scale;
    var right = c.hand !== 'left';
    var cx = right ? W - pad - rs : pad + rs;
    var sign = right ? -1 : 1;
    var shoot = { id: 'shoot', x: cx, y: H - pad - rs, r: rs, label: 'تسديد', kind: 'primary' };
    var pass = { id: 'pass', x: cx + sign * rs * 2.05, y: shoot.y - rs * 0.08, r: rs * 0.74, label: 'تمرير', kind: 'soft' };
    var sprint = { id: 'sprint', x: cx + sign * rs * 0.22, y: shoot.y - rs * 1.95, r: rs * 0.62, label: 'جري', kind: 'soft' };
    var sw = { id: 'switch', x: pass.x + sign * rs * 1.35, y: pass.y - rs * 1.25, r: rs * 0.56, label: 'تبديل', kind: 'soft' };
    var mod = { id: 'mod', x: sprint.x + sign * rs * 1.5, y: sprint.y - rs * 0.55, r: rs * 0.54, label: 'مهارة', kind: 'mod' };
    buttons = [shoot, pass, sprint, sw, mod];
    stick.home = { x: right ? pad + rs * 1.15 : W - pad - rs * 1.15, y: H - pad - rs * 1.15, r: rs };
  }

  function start(sim, m) {
    layout();
    S = sim; mode = m; ended = false; running = true;
    last = performance.now(); acc = 0;
    stick.active = false; stick.id = -1; stick.dx = 0; stick.dy = 0;
    charging = false; charge = 0; chargeId = -1;
    passDown = false; passHold = 0; modHeld = false;
    replayBuf = []; replayFrames = null; replayActive = false;
    S.userInput.ax = 0; S.userInput.ay = 0; S.userInput.sprint = false;
    S.userInput.mod = false; S.userInput.through = false; S.userInput.lob = false; S.userInput.finesse = false;
  }

  function stop() { running = false; S = null; }

  function hit(px, py) {
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (Math.hypot(px - b.x, py - b.y) < b.r * 1.24) return b;
    }
    return null;
  }

  function onDown(e) {
    if (!running || App.paused) return;
    var r = cv.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var b = hit(x, y);
    if (b) {
      e.preventDefault();
      if (b.id === 'shoot') { charging = true; charge = 0; chargeId = e.pointerId; }
      else if (b.id === 'pass') { passDown = true; passHold = 0; passId = e.pointerId; }
      else if (b.id === 'sprint') { S.userInput.sprint = true; }
      else if (b.id === 'switch') { S.userInput.switchP = true; }
      else if (b.id === 'mod') { modHeld = true; modId = e.pointerId; S.userInput.mod = true; }
      try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    var leftZone = cfg().hand !== 'left' ? x < W * 0.46 : x > W * 0.54;
    if (leftZone && !stick.active) {
      e.preventDefault();
      stick.active = true; stick.id = e.pointerId;
      stick.ox = x; stick.oy = y; stick.x = x; stick.y = y;
      stick.dx = 0; stick.dy = 0;
      try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (err) { }
    }
  }

  function onMove(e) {
    if (!running || App.paused) return;
    if (stick.active && e.pointerId === stick.id) {
      var r = cv.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var dx = x - stick.ox, dy = y - stick.oy;
      var d = Math.hypot(dx, dy), max = stick.home.r * 1.05;
      if (d > max) { dx *= max / d; dy *= max / d; }
      stick.x = stick.ox + dx; stick.y = stick.oy + dy;
      stick.dx = dx / max; stick.dy = dy / max;
      var m = Math.hypot(stick.dx, stick.dy);
      if (m > 1) { stick.dx /= m; stick.dy /= m; }
    }
  }

  function onUp(e) {
    if (!running) return;
    if (stick.active && e.pointerId === stick.id) {
      stick.active = false; stick.id = -1; stick.dx = 0; stick.dy = 0;
    }
    if (charging && e.pointerId === chargeId) {
      charging = false; chargeId = -1;
      if (S) {
        if (modHeld) S.userInput.finesse = Math.max(0.3, charge);
        else S.userInput.shootRelease = Math.max(0.28, charge);
      }
      charge = 0;
    }
    if (passDown && e.pointerId === passId) {
      passDown = false; passId = -1;
      if (S) {
        if (passHold > 0.30) S.userInput.through = true;
        else if (modHeld) S.userInput.lob = true;
        else S.userInput.pass = true;
      }
      passHold = 0;
    }
    if (modHeld && e.pointerId === modId) {
      modHeld = false; modId = -1;
      if (S) S.userInput.mod = false;
    }
    var rect = cv.getBoundingClientRect();
    var b = hit(e.clientX - rect.left, e.clientY - rect.top);
    if (b && b.id === 'sprint' && S) S.userInput.sprint = false;
  }

  function updateInput(dt) {
    if (!S) return;
    if (passDown) passHold += dt;
    var ax = 0, ay = 0;
    if (stick.active) { ax = stick.dx; ay = stick.dy; }
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) ax = -1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) ax = 1;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) ay = -1;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) ay = 1;
    var m = Math.hypot(ax, ay);
    if (m > 1) { ax /= m; ay /= m; }
    S.userInput.ax = ax; S.userInput.ay = ay;
    if (keys['Shift']) S.userInput.sprint = true;
    if (keys['f'] || keys['F']) S.userInput.mod = true;
    if (charging) charge = Math.min(1, charge + dt * 1.45);
  }

  function record() {
    if (!S || S.state !== 'play') return;
    if (S.t - (record.last || 0) < 0.05) return;
    record.last = S.t;
    replayBuf.push({
      t: S.t,
      b: { x: S.ball.x, y: S.ball.y, z: S.ball.z },
      p: S.players.map(function (q) { return [q.x, q.y, q.face, q.num, q.team, q.isGK ? 1 : 0]; })
    });
    if (replayBuf.length > 120) replayBuf.shift();
  }

  function drainEvents() {
    if (!S) return;
    for (var i = 0; i < S.events.length; i++) {
      var e = S.events[i];
      if (e.type === 'goal') {
        Sfx.goal();
        Render.setFlash(0.85); Render.setShake(1);
        Render.burstConfetti(110);
        UI.showGoal(S, e.team);
        replayFrames = replayBuf.slice(-70);
        replayIdx = 0; replayT = 0; replayActive = false;
        replayStart = performance.now() + 1400;
      } else if (e.type === 'kick') Sfx.kick(e.power || 0.5);
      else if (e.type === 'whistle') Sfx.whistle(e.soft);
      else if (e.type === 'save') Sfx.save();
      else if (e.type === 'tackle') Sfx.tackle();
      else if (e.type === 'switch') Sfx.click();
    }
    S.events.length = 0;
  }

  function drawControls() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var jx, jy, jr, alpha;
    if (stick.active) { jx = stick.ox; jy = stick.oy; jr = stick.home.r; alpha = 0.95; }
    else { jx = stick.home.x; jy = stick.home.y; jr = stick.home.r; alpha = 0.40; }
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(jx, jy, jr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,14,28,0.42)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.stroke();
    var kx = jx + stick.dx * jr * 0.60, ky = jy + stick.dy * jr * 0.60;
    if (!stick.active) { kx = jx; ky = jy; }
    var kg = ctx.createRadialGradient(kx, ky, 2, kx, ky, jr * 0.36);
    kg.addColorStop(0, 'rgba(255,255,255,0.85)');
    kg.addColorStop(1, 'rgba(190,208,236,0.45)');
    ctx.beginPath(); ctx.arc(kx, ky, jr * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = kg; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();

    buttons.forEach(function (b) {
      ctx.globalAlpha = 1;
      var grad = ctx.createRadialGradient(b.x, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      if (b.kind === 'primary') {
        grad.addColorStop(0, 'rgba(255,231,102,0.95)');
        grad.addColorStop(1, 'rgba(255,180,0,0.82)');
      } else if (b.kind === 'mod') {
        grad.addColorStop(0, 'rgba(60,80,140,0.85)');
        grad.addColorStop(1, 'rgba(16,28,58,0.8)');
      } else {
        grad.addColorStop(0, 'rgba(24,36,66,0.82)');
        grad.addColorStop(1, 'rgba(10,18,38,0.72)');
      }
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad; ctx.fill();
      ctx.lineWidth = b.kind === 'primary' ? 2.5 : 1.6;
      ctx.strokeStyle = b.kind === 'primary' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
      ctx.stroke();
      ctx.fillStyle = b.kind === 'primary' ? '#0a1024' : '#dfe8fb';
      ctx.font = '800 ' + (b.r * 0.42) + 'px Cairo, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y + b.r * 0.02);
      if (b.id === 'sprint' && S && S.userInput.sprint) {
        ctx.strokeStyle = 'rgba(255,212,0,0.9)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.96, 0, Math.PI * 2); ctx.stroke();
      }
      if (b.id === 'mod' && modHeld) {
        ctx.strokeStyle = 'rgba(120,170,255,0.95)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.96, 0, Math.PI * 2); ctx.stroke();
      }
    });

    if (charging) {
      var sb = buttons[0];
      ctx.beginPath();
      ctx.arc(sb.x, sb.y, sb.r * 1.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.strokeStyle = modHeld ? '#7ab4ff' : (charge > 0.85 ? '#ff6b4a' : '#ffd400');
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 1;
  }

  function replayStep(now) {
    if (!replayFrames || replayFrames.length < 4) return false;
    if (now < replayStart) return false;
    replayActive = true;
    replayT += 1 / 60;
    var speed = 0.55;
    replayIdx = Math.min(replayFrames.length - 1, Math.floor((replayT * speed) * 20));
    Render.drawFrame(replayFrames[replayIdx], S, true);
    return true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!S) return;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && !App.paused && S.state !== 'fulltime') {
      updateInput(dt);
      acc += dt;
      var guard = 0;
      while (acc >= 1 / 60 && guard < 6) {
        Sim.step(S, 1 / 60);
        acc -= 1 / 60;
        guard++;
      }
      record();
      drainEvents();
      UI.updateScoreboard(S);
      UI.tickMsg();
      var near = Math.max(0, 1 - Math.hypot(S.ball.x - 52.5, S.ball.y - 34) / 70);
      Sfx.crowd(0.02 + near * 0.03);
    }
    if (S.state === 'fulltime' && !ended) {
      ended = true;
      running = false;
      Sfx.whistle(false);
      setTimeout(function () { if (S) UI.fullTime(S); }, 700);
    }
    if (S.state === 'goal' && replayFrames && replayStep(now)) {
      drawControls();
      return;
    }
    Render.updateCamera(S, dt, { visMeters: 58 });
    Render.draw(S, dt, {});
    drawControls();
  }

  function init() {
    cv = document.getElementById('pitch');
    ctx = cv.getContext('2d');
    Render.init(cv);
    layout();
    window.addEventListener('resize', function () { layout(); Render.resize(); });
    if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(cv);
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { layout(); Render.resize(); }, 250);
    });
    cv.addEventListener('pointerdown', onDown, { passive: false });
    cv.addEventListener('pointermove', onMove, { passive: false });
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('keydown', function (e) {
      keys[e.key] = true;
      if (!S || !running) return;
      if (e.key === ' ') { e.preventDefault(); if (!charging) { charging = true; charge = 0; } }
      if (e.key === 'k' || e.key === 'K' || e.key === 'Enter') S.userInput.pass = true;
      if (e.key === 'c' || e.key === 'C') S.userInput.switchP = true;
      if (e.key === 'l' || e.key === 'L') S.userInput.lob = true;
      if (e.key === 't' || e.key === 'T') S.userInput.through = true;
      if (e.key === 'Escape') UI.pause();
    });
    window.addEventListener('keyup', function (e) {
      keys[e.key] = false;
      if (e.key === ' ') {
        if (S && charging) {
          if (keys['f'] || keys['F']) S.userInput.finesse = Math.max(0.3, charge);
          else S.userInput.shootRelease = Math.max(0.3, charge);
          charging = false; charge = 0;
        }
      }
      if (e.key === 'Shift' && S) S.userInput.sprint = false;
    });
    window.__back = function () {
      if (App.running && !App.paused) { UI.pause(); return true; }
      return false;
    };
    window.__onPause = function () { if (App.running && !App.paused) UI.pause(); };
    requestAnimationFrame(frame);
  }

  window.__MAIN = {
    stick: stick,
    get buttons() { return buttons; },
    get charge() { return charge; },
    get charging() { return charging; }
  };
  return { init: init, start: start, stop: stop, layout: layout };
})();

window.addEventListener('DOMContentLoaded', function () {
  UI.init();
  Main.init();
});
