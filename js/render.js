/* AHMED FC - renderer: pitch, stands, players, ball, effects */
var Render = (function () {
  var P = Sim.P, clamp = Sim.clamp, len = Sim.len;
  var cv, ctx, W = 0, H = 0, dpr = 1;
  var cam = { x: P.w / 2, y: P.h / 2, s: 18, z: 0 };
  var stands = null, crowdSeed = 1, confetti = [], flash = 0, shake = 0;

  function rng(seed) {
    var s = seed;
    return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  }

  function buildStands() {
    var M = 24, mppm = 5;
    var wpx = Math.round((P.w + M * 2) * mppm), hpx = Math.round((P.h + M * 2) * mppm);
    var c = document.createElement('canvas');
    c.width = wpx; c.height = hpx;
    var g = c.getContext('2d');
    var r = rng(20260907);
    // outer concrete
    g.fillStyle = '#0a1020'; g.fillRect(0, 0, wpx, hpx);
    // stand bands
    var bands = 5;
    for (var b = 0; b < bands; b++) {
      var inset = b * 2.1 * mppm;
      var alpha = 0.10 + b * 0.055;
      g.fillStyle = 'rgba(28,42,74,' + (0.55 + b * 0.08).toFixed(2) + ')';
      roundRect(g, inset, inset, wpx - inset * 2, hpx - inset * 2, 8 * mppm);
      g.fill();
    }
    // crowd dots
    for (var i = 0; i < 5200; i++) {
      var x = r() * wpx, y = r() * hpx;
      var inPitch = x > M * mppm - 12 && x < wpx - M * mppm + 12 && y > M * mppm - 12 && y < hpx - M * mppm + 12;
      if (inPitch) continue;
      var cols = ['#e8edf7', '#ffd400', '#8fb3ff', '#ff6b6b', '#9ae6b4', '#c4b5fd', '#fbbf24'];
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.globalAlpha = 0.25 + r() * 0.55;
      var s = 1.6 + r() * 2.6;
      g.fillRect(x, y, s, s);
    }
    g.globalAlpha = 1;
    // dark inner lip
    g.fillStyle = '#060a14';
    g.fillRect(M * mppm - 6, M * mppm - 6, wpx - (M * mppm - 6) * 2, hpx - (M * mppm - 6) * 2);
    stands = { c: c, M: M, mppm: mppm };
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function init(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    buildStands();
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }

  function updateCamera(S, dt, opts) {
    opts = opts || {};
    var visMeters = opts.visMeters || 64;
    var targetS = W / visMeters;
    var minS = 9, maxS = 30;
    targetS = clamp(targetS, minS, maxS);
    if (S.state === 'goal') targetS *= 1.04;
    cam.s += (targetS - cam.s) * Math.min(1, dt * 4);
    var bx = S.ball.x, by = S.ball.y;
    var tx = bx, ty = by;
    if (S.ball.owner >= 0) {
      var o = S.players[S.ball.owner];
      tx = o.x + o.vx * 0.35; ty = o.y + o.vy * 0.35;
    } else {
      tx = bx + S.ball.vx * 0.22; ty = by + S.ball.vy * 0.22;
    }
    var halfW = W / cam.s / 2, halfH = H / cam.s / 2;
    var minX = -6 + halfW, maxX = P.w + 6 - halfW;
    var minY = -6 + halfH, maxY = P.h + 6 - halfH;
    if (minX > maxX) { minX = maxX = P.w / 2; }
    if (minY > maxY) { minY = maxY = P.h / 2; }
    tx = clamp(tx, minX, maxX); ty = clamp(ty, minY, maxY);
    cam.x += (tx - cam.x) * Math.min(1, dt * 5.2);
    cam.y += (ty - cam.y) * Math.min(1, dt * 5.2);
    cam.x = clamp(cam.x, minX, maxX); cam.y = clamp(cam.y, minY, maxY);
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);
    if (flash > 0) flash = Math.max(0, flash - dt * 1.6);
  }

  function applyWorld() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(W / 2, H / 2);
    var sx = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
    var sy = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
    ctx.translate(sx, sy);
    ctx.scale(cam.s, cam.s);
    ctx.translate(-cam.x, -cam.y);
  }

  function drawStands() {
    if (!stands) return;
    ctx.drawImage(stands.c, -stands.M, -stands.M, P.w + stands.M * 2, P.h + stands.M * 2);
  }

  function drawPitch() {
    var s = cam.s;
    // grass base
    var g = ctx.createLinearGradient(0, 0, 0, P.h);
    g.addColorStop(0, '#155f2e');
    g.addColorStop(0.5, '#1c7d3c');
    g.addColorStop(1, '#155f2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, P.w, P.h);
    // mowing stripes
    var stripes = 14, sw = P.w / stripes;
    for (var i = 0; i < stripes; i++) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      ctx.fillRect(i * sw, 0, sw, P.h);
    }
    // mow sheen
    ctx.save();
    ctx.globalAlpha = 0.05;
    for (var k = 0; k < 6; k++) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, (k * P.h) / 6, P.w, 0.5);
    }
    ctx.restore();
    // floodlight pools
    var lg = ctx.createRadialGradient(P.w / 2, P.h / 2, P.h * 0.1, P.w / 2, P.h / 2, P.w * 0.62);
    lg.addColorStop(0, 'rgba(255,255,255,0.10)');
    lg.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, P.w, P.h);

    // lines
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = Math.max(0.12, 1.2 / s);
    ctx.lineJoin = 'round';
    var m = 0.35;
    ctx.strokeRect(-m, -m, P.w + m * 2, P.h + m * 2);
    ctx.beginPath();
    ctx.moveTo(P.w / 2, 0); ctx.lineTo(P.w / 2, P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.w / 2, P.h / 2, P.centerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.w / 2, P.h / 2, 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    // boxes
    var bx = P.boxW, bh = P.boxH / 2, sx6 = P.sixW, sh6 = P.sixH / 2;
    ctx.strokeRect(0, P.h / 2 - bh, bx, bh * 2);
    ctx.strokeRect(P.w - bx, P.h / 2 - bh, bx, bh * 2);
    ctx.strokeRect(0, P.h / 2 - sh6, sx6, sh6 * 2);
    ctx.strokeRect(P.w - sx6, P.h / 2 - sh6, sx6, sh6 * 2);
    // penalty spots + arcs
    ctx.beginPath(); ctx.arc(11, P.h / 2, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(P.w - 11, P.h / 2, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, P.h / 2, 9.15, -0.93, 0.93); ctx.stroke();
    ctx.beginPath(); ctx.arc(P.w - 11, P.h / 2, 9.15, Math.PI - 0.93, Math.PI + 0.93); ctx.stroke();
    // corner arcs
    var cr = 1;
    ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(P.w, 0, cr, Math.PI / 2, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, P.h, cr, -Math.PI / 2, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(P.w, P.h, cr, Math.PI, Math.PI * 1.5); ctx.stroke();
  }

  function drawGoal(side) {
    var gw = P.goalW, d = P.goalDepth, y0 = P.h / 2 - gw / 2;
    var x = side === 0 ? 0 : P.w;
    var dir = side === 0 ? -1 : 1;
    ctx.save();
    // net backdrop
    ctx.fillStyle = 'rgba(4,10,8,0.42)';
    ctx.fillRect(Math.min(x, x + dir * d), y0, d, gw);
    // net
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = Math.max(0.05, 0.7 / cam.s);
    for (var i = 0; i <= 10; i++) {
      var y = y0 + (gw / 10) * i;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * d, y);
      ctx.stroke();
    }
    for (var j = 0; j <= 6; j++) {
      var xx = x + dir * (d / 6) * j;
      ctx.beginPath();
      ctx.moveTo(xx, y0);
      ctx.lineTo(xx, y0 + gw);
      ctx.stroke();
    }
    // frame
    ctx.strokeStyle = '#f4f7ff';
    ctx.lineWidth = Math.max(0.16, 2.2 / cam.s);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + dir * d, y0);
    ctx.moveTo(x, y0 + gw);
    ctx.lineTo(x + dir * d, y0 + gw);
    ctx.moveTo(x + dir * d, y0);
    ctx.lineTo(x + dir * d, y0 + gw);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoards() {
    var texts = ['AHMED FC', 'أحمد أيمن', 'FC 27', 'AHMED FC', 'يلا نلعب', 'AHMED FC'];
    var bh = 1.9, gap = 0.4;
    var totalW = P.w + 8;
    var bw = (totalW / texts.length) - gap;
    ctx.save();
    for (var side = 0; side < 2; side++) {
      var y = side === 0 ? -bh - 2.2 : P.h + 2.2;
      for (var i = 0; i < texts.length; i++) {
        var x = -4 + i * (bw + gap);
        ctx.fillStyle = i % 2 === 0 ? '#ffd400' : '#12203f';
        ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = i % 2 === 0 ? '#0b1736' : '#ffd400';
        var fs = bh * 0.55;
        ctx.font = '800 ' + fs + 'px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(texts[i], x + bw / 2, y + bh * 0.54, bw * 0.86);
      }
    }
    ctx.restore();
  }

  function drawShadow(x, y, r, a) {
    ctx.fillStyle = 'rgba(0,0,0,' + (a || 0.3) + ')';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.34, y + r * 0.5, r * 1.06, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(S, p, isCtrl) {
    drawPlayerRaw(p.x, p.y, p.face, p.num, p.team, p.isGK, S, isCtrl, p.stamina);
  }

  function drawPlayerRaw(px, py, face, num, team, isGK, S, isCtrl, stamina) {
    var s = cam.s;
    var r = Math.max(0.85, 16 / s);
    var kit = isGK ? (team === 0 ? S.teamA.gk : S.teamB.gk) : (team === 0 ? S.teamA.c1 : S.teamB.c1);
    var trim = isGK ? (team === 0 ? S.teamA.gk2 : S.teamB.gk2) : (team === 0 ? S.teamA.c2 : S.teamB.c2);
    var numCol = isGK ? '#ffffff' : (team === 0 ? S.teamA.text : S.teamB.text);
    var glove = isGK ? '#ff9a3d' : null;
    var lw = Math.max(0.06, 1.5 / s);

    // soft shadow
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#03120a';
    ctx.beginPath(); ctx.ellipse(px + r * 0.24, py + r * 0.36, r * 1.16, r * 0.88, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.14;
    ctx.beginPath(); ctx.ellipse(px + r * 0.24, py + r * 0.36, r * 1.62, r * 1.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(face);

    // shorts (behind the torso)
    ctx.fillStyle = shade(kit, 0.55);
    rr(-r * 1.00, -r * 0.58, r * 0.95, r * 1.16, r * 0.24); ctx.fill();
    // legs
    ctx.fillStyle = 'rgba(28,20,14,0.85)';
    rr(-r * 1.22, -r * 0.46, r * 0.55, r * 0.30, r * 0.13); ctx.fill();
    rr(-r * 1.22, r * 0.16, r * 0.55, r * 0.30, r * 0.13); ctx.fill();
    // torso
    ctx.beginPath(); ctx.ellipse(r * 0.06, 0, r * 0.92, r * 1.0, 0, 0, Math.PI * 2);
    ctx.fillStyle = kit; ctx.fill();
    ctx.lineWidth = lw * 1.6; ctx.strokeStyle = trim; ctx.stroke();
    // shoulders / sleeves
    ctx.fillStyle = kit;
    ctx.strokeStyle = trim;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(r * 0.04, -r * 0.88, r * 0.27, r * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.04, r * 0.88, r * 0.27, r * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // keeper gloves
    if (glove) {
      ctx.fillStyle = glove;
      ctx.beginPath(); ctx.arc(r * 0.02, -r * 1.18, r * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.02, r * 1.18, r * 0.24, 0, Math.PI * 2); ctx.fill();
    }
    // shirt number, upright on screen
    ctx.save();
    ctx.rotate(-face);
    ctx.fillStyle = numCol;
    ctx.font = '900 ' + (r * 0.56) + 'px Cairo, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.96;
    ctx.fillText(String(num), -Math.cos(face) * r * 0.74, -Math.sin(face) * r * 0.74 + r * 0.04);
    ctx.restore();
    // head with hair at the back
    ctx.beginPath(); ctx.arc(r * 0.30, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#2a1810'; ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.40, 0, r * 0.27, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b892'; ctx.fill();
    ctx.lineWidth = lw * 0.9; ctx.strokeStyle = 'rgba(40,24,14,0.45)'; ctx.stroke();
    // facing chevron
    ctx.beginPath();
    ctx.moveTo(r * 1.26, 0);
    ctx.lineTo(r * 1.00, -r * 0.20);
    ctx.lineTo(r * 1.00, r * 0.20);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fill();
    ctx.restore();

    if (isCtrl) {
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = Math.max(0.10, 2.6 / s);
      ctx.beginPath(); ctx.arc(px, py, r * 1.52, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = stamina > 45 ? '#ffd400' : '#ff6b4a';
      ctx.beginPath(); ctx.arc(px, py, r * 1.52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ((stamina == null ? 100 : stamina) / 100)); ctx.stroke();
      var bob = Math.sin(performance.now() / 220) * 0.12;
      var my = py - r * 2.4 - bob;
      ctx.fillStyle = '#ffd400';
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = Math.max(0.05, 1.2 / s);
      ctx.beginPath();
      ctx.moveTo(px, my + r * 0.55);
      ctx.lineTo(px - r * 0.5, my - r * 0.2);
      ctx.lineTo(px + r * 0.5, my - r * 0.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  function shade(hex, k) {
    if (!hex || hex[0] !== '#') return hex;
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function rr(x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  var trail = [];
  function drawBall(S) {
    var b = S.ball, s = cam.s;
    var spd = Math.hypot(b.vx, b.vy);
    if (spd > 5 && b.owner < 0) {
      trail.push({ x: b.x, y: b.y, z: b.z, t: performance.now() });
      if (trail.length > 9) trail.shift();
    }
    var now = performance.now();
    for (var ti = 0; ti < trail.length; ti++) {
      var tp = trail[ti];
      var age = (now - tp.t) / 320;
      if (age >= 1) continue;
      ctx.globalAlpha = (1 - age) * 0.30;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tp.x, tp.y - tp.z * 0.55, Math.max(0.12, 5 / s) * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    var r = Math.max(0.18, 6.2 / s);
    drawShadow(b.x, b.y, r * 1.15, 0.34 - Math.min(0.2, b.z * 0.03));
    ctx.save();
    ctx.translate(b.x, b.y - b.z * 0.55);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a2233';
    var t = performance.now() / 600;
    for (var i = 0; i < 3; i++) {
      var a = t + i * 2.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = r * 0.14;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); ctx.stroke();
    // spin indicator
    if (Math.abs(b.spin) > 0.25) {
      ctx.strokeStyle = 'rgba(255,212,0,0.85)';
      ctx.lineWidth = r * 0.22;
      var a0 = performance.now() / 120 * Math.sign(b.spin);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.5, a0, a0 + 1.1); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRadar(S) {
    var w = Math.min(W * 0.155, 168), h = w * (P.h / P.w);
    var pad = Math.min(W, H) * 0.035;
    var x = pad + 4, y = pad + 46;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(6,11,24,0.62)';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,212,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.16, 0, Math.PI * 2); ctx.stroke();
    S.players.forEach(function (p) {
      var px = x + (p.x / P.w) * w, py = y + (p.y / P.h) * h;
      var col = p.team === 0 ? S.teamA.c2 : S.teamB.c2;
      ctx.fillStyle = p.isGK ? '#ffffff' : col;
      ctx.beginPath(); ctx.arc(px, py, p.id === S.ctrlId ? 3.2 : 2.2, 0, Math.PI * 2); ctx.fill();
    });
    var bx = x + (S.ball.x / P.w) * w, by = y + (S.ball.y / P.h) * h;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawConfetti(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = confetti.length - 1; i >= 0; i--) {
      var c = confetti[i];
      c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y > H + 40) { confetti.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.c; ctx.globalAlpha = c.a;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
  }

  function burstConfetti(n) {
    var cols = ['#ffd400', '#ffffff', '#ff8a3d', '#4ea8ff', '#7ce7a8'];
    for (var i = 0; i < n; i++) {
      confetti.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
        vx: (Math.random() - 0.5) * 140, vy: Math.random() * 60,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        w: 5 + Math.random() * 7, h: 8 + Math.random() * 10,
        c: cols[(Math.random() * cols.length) | 0], a: 0.75 + Math.random() * 0.25
      });
    }
  }

  function drawFrame(fr, S, isReplay) {
    if (!fr) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05080f'; ctx.fillRect(0, 0, W, H);
    cam.x = clamp(fr.b.x, 0, P.w);
    cam.y = clamp(fr.b.y, 0, P.h);
    applyWorld();
    drawStands(); drawPitch(); drawGoal(0); drawGoal(1); drawBoards();
    fr.p.forEach(function (a) {
      drawPlayerRaw(a[0], a[1], a[2], a[3], a[4], a[5] === 1, S, false, 100);
    });
    var r = Math.max(0.18, 6.2 / cam.s);
    ctx.save();
    ctx.translate(fr.b.x, fr.b.y - fr.b.z * 0.55);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (isReplay) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(6,11,24,0.8)';
      roundRect(ctx, W / 2 - 70, 14, 140, 34, 17); ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffd400';
      ctx.font = '800 16px Cairo, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('إعادة الهدف', W / 2, 32);
    }
  }

  function draw(S, dt, opts) {
    opts = opts || {};
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, W, H);
    applyWorld();
    drawStands();
    drawPitch();
    drawGoal(0); drawGoal(1);
    drawBoards();
    // players sorted by y for a natural overlap
    var order = S.players.slice().sort(function (a, b) { return a.y - b.y; });
    order.forEach(function (p) {
      drawPlayer(S, p, p.id === S.ctrlId && p.team === S.cfg.userTeam);
    });
    drawBall(S);
    // out of play marker
    if (S.state === 'restart' && S.restart) {
      var r = S.restart;
      ctx.strokeStyle = 'rgba(255,212,0,0.9)';
      ctx.lineWidth = Math.max(0.08, 1.6 / cam.s);
      ctx.beginPath(); ctx.arc(r.x, r.y, 1.4, 0, Math.PI * 2); ctx.stroke();
    }
    drawConfetti(dt);
    drawRadar(S);
    if (flash > 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.55) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  return {
    init: init, draw: draw, drawFrame: drawFrame, updateCamera: updateCamera, resize: resize,
    burstConfetti: burstConfetti,
    setFlash: function (v) { flash = v; },
    setShake: function (v) { shake = v; },
    cam: cam
  };
})();
