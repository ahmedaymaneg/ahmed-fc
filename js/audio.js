/* AHMED FC - synthesized sound (no external audio files) */
var Sfx = (function () {
  var ac = null, master = null, crowdGain = null, crowdSrc = null, on = true;

  function ensure() {
    if (ac) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.55;
    master.connect(ac.destination);
    startCrowd();
    return true;
  }

  function noiseBuffer(sec) {
    var n = Math.floor(ac.sampleRate * sec);
    var buf = ac.createBuffer(1, n, ac.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startCrowd() {
    var src = ac.createBufferSource();
    src.buffer = noiseBuffer(4);
    src.loop = true;
    var f = ac.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6;
    crowdGain = ac.createGain();
    crowdGain.gain.value = 0.02;
    src.connect(f); f.connect(crowdGain); crowdGain.connect(master);
    src.start();
    crowdSrc = src;
  }

  function env(node, peak, a, d) {
    var t = ac.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function kick(power) {
    if (!on || !ensure()) return;
    var t = ac.currentTime;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(190 + power * 90, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    env(g, 0.35 + power * 0.3, 0.004, 0.13);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
    var n = ac.createBufferSource(); n.buffer = noiseBuffer(0.09);
    var nf = ac.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 1200;
    var ng = ac.createGain(); env(ng, 0.14 + power * 0.16, 0.002, 0.06);
    n.connect(nf); nf.connect(ng); ng.connect(master); n.start(t);
  }

  function whistle(soft) {
    if (!on || !ensure()) return;
    var t = ac.currentTime, dur = soft ? 0.18 : 0.42;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(2350, t);
    var vib = ac.createOscillator(), vg = ac.createGain();
    vib.frequency.value = 28; vg.gain.value = 90;
    vib.connect(vg); vg.connect(o.frequency);
    env(g, soft ? 0.10 : 0.17, 0.01, dur);
    o.connect(g); g.connect(master);
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }

  function goal() {
    if (!on || !ensure()) return;
    var t = ac.currentTime;
    var n = ac.createBufferSource(); n.buffer = noiseBuffer(2.6);
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 0.5;
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.30, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.10, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
    var notes = [523.25, 659.25, 783.99];
    notes.forEach(function (hz, i) {
      var o = ac.createOscillator(), og = ac.createGain();
      o.type = 'triangle'; o.frequency.value = hz;
      var st = t + i * 0.09;
      og.gain.setValueAtTime(0.0001, st);
      og.gain.exponentialRampToValueAtTime(0.13, st + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0001, st + 0.7);
      o.connect(og); og.connect(master); o.start(st); o.stop(st + 0.8);
    });
  }

  function save() {
    if (!on || !ensure()) return;
    var t = ac.currentTime;
    var n = ac.createBufferSource(); n.buffer = noiseBuffer(0.14);
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    var g = ac.createGain(); env(g, 0.22, 0.003, 0.12);
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
  }

  function tackle() {
    if (!on || !ensure()) return;
    var t = ac.currentTime;
    var n = ac.createBufferSource(); n.buffer = noiseBuffer(0.10);
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    var g = ac.createGain(); env(g, 0.18, 0.002, 0.09);
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
  }

  function click() {
    if (!on || !ensure()) return;
    var t = ac.currentTime;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 660;
    env(g, 0.06, 0.002, 0.05);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08);
  }

  function setOn(v) {
    on = !!v;
    if (master) master.gain.value = on ? 0.55 : 0;
  }

  function crowdLevel(v) {
    if (crowdGain && ac) crowdGain.gain.setTargetAtTime(clamp(v, 0, 0.14), ac.currentTime, 0.4);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function unlock() {
    if (!ensure()) return;
    if (ac.state === 'suspended') ac.resume();
  }

  return {
    kick: kick, whistle: whistle, goal: goal, save: save, tackle: tackle,
    click: click, setOn: setOn, unlock: unlock, crowd: crowdLevel,
    isOn: function () { return on; }
  };
})();
