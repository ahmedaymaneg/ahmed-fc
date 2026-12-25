/* AHMED FC - game loop, input, on-screen controls */
var Main = (function () {
  var cv, ctx, S = null, mode = 'quick';
  var last = 0, acc = 0, running = false, ended = false;
  var W = 0, H = 0, dpr = 1;
  var stick = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
  var buttons = [];
  var charge = 0, charging = false, chargeId = -1;
  var keys = {};
  var shownGoal = 0;

  function layout() {
    W = cv.clientWidth; H = cv.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var base = Math.min(W, H);
    var pad = Math.max(12, base * 0.035);
    var rs = Math.max(34, Math.min(base * 0.115, 58));
    var shoot = { id: 'shoot', x: W - pad - rs, y: H - pad - rs, r: rs, label: 'تسديد', kind: 'primary' };
    var pass = { id: 'pass', x: shoot.x - rs * 2.15, y: shoot.y - rs * 0.10, r: rs * 0.76, label: 'تمرير', kind: 'soft' };
    var sprint = { id: 'sprint', x: shoot.x - rs * 0.25, y: shoot.y - rs * 2.05, r: rs * 0.66, label: 'جري', kind: 'soft' };
    var sw = { id: 'switch', x: pass.x - rs * 1.45, y: pass.y - rs * 1.35, r: rs * 0.60, label: 'تبديل', kind: 'soft' };
    buttons = [shoot, pass, sprint, sw];
    stick.home = { x: pad + rs * 1.15, y: H - pad - rs * 1.15, r: rs };
  }

  function start(sim, m) {
    layout();
    S = sim; mode = m; ended = false; running = true;
    last = performance.now(); acc = 0;
    stick.active = false; stick.id = -1; stick.dx = 0; stick.dy = 0;
    charging = false; charge = 0; chargeId = -1;
    S.userInput.ax = 0; S.userInput.ay = 0; S.userInput.sprint = false;
  }

  function stop() { running = false; S = null; }

  function hit(px, py) {
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      var d = Math.hypot(px - b.x, py - b.y);
      if (d < b.r * 1.22) return b;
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
      else if (b.id === 'pass') { S.userInput.pass = true; }
      else if (b.id === 'sprint') { S.userInput.sprint = true; }
      else if (b.id === 'switch') { S.userInput.switchP = true; }
      try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    if (x < W * 0.46 && !stick.active) {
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
      if (S) { S.userInput.shootRelease = Math.max(0.28, charge); }
      charge = 0;
    }
    if (S) {
      var b = hit(e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top);
      if (b && b.id === 'sprint') S.userInput.sprint = false;
    }
  }

  function updateInput(dt) {
    if (!S) return;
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
    if (charging) charge = Math.min(1, charge + dt * 1.45);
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
        shownGoal = performance.now();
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
    var base = Math.min(W, H);
    // joystick
    var jx, jy, jr, alpha;
    if (stick.active) { jx = stick.ox; jy = stick.oy; jr = stick.home.r; alpha = 0.95; }
    else { jx = stick.home.x; jy = stick.home.y; jr = stick.home.r; alpha = 0.42; }
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(jx, jy, jr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,14,28,0.42)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.stroke();
    var kx = jx + stick.dx * jr * 0.62, ky = jy + stick.dy * jr * 0.62;
    if (!stick.active) { kx = jx; ky = jy; }
    var kg = ctx.createRadialGradient(kx, ky, 2, kx, ky, jr * 0.46);
    kg.addColorStop(0, 'rgba(255,255,255,0.92)');
    kg.addColorStop(1, 'rgba(200,215,240,0.55)');
    ctx.beginPath(); ctx.arc(kx, ky, jr * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = kg; ctx.fill();

    buttons.forEach(function (b) {
      ctx.globalAlpha = 1;
      var grad = ctx.createRadialGradient(b.x, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      if (b.kind === 'primary') {
        grad.addColorStop(0, 'rgba(255,231,102,0.95)');
        grad.addColorStop(1, 'rgba(255,180,0,0.82)');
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
    });

    // shot power ring
    if (charging) {
      var sb = buttons[0];
      ctx.beginPath();
      ctx.arc(sb.x, sb.y, sb.r * 1.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.strokeStyle = charge > 0.85 ? '#ff6b4a' : '#ffd400';
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 1;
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
    if (window.ResizeObserver) {
      new ResizeObserver(function () { layout(); }).observe(cv);
    }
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
      if (e.key === 'Escape') UI.pause();
    });
    window.addEventListener('keyup', function (e) {
      keys[e.key] = false;
      if (e.key === ' ') {
        if (S && charging) { S.userInput.shootRelease = Math.max(0.3, charge); charging = false; charge = 0; }
      }
      if (e.key === 'Shift' && S) S.userInput.sprint = false;
    });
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
