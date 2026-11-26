// Skycrest Rings — synthesised sound. No audio files: an engine hum, a ring
// chime and a crash thud are all built from oscillators and filtered noise.
SKY.Audio = (function () {
  var ctx = null;
  var engineOsc = null;
  var engineGain = null;
  var engineFilter = null;
  var muted = false;
  var started = false;

  function ensureContext() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  // Called from the first user gesture (click or keypress): browsers only let
  // audio start after one.
  function init() {
    var c = ensureContext();
    if (!c || started) return;
    started = true;
    if (c.state === 'suspended') c.resume();
    engineOsc = c.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    engineFilter = c.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = c.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(c.destination);
    engineOsc.start();
  }

  function setEngine(throttle, boosting, flying) {
    if (!ctx || !engineGain) return;
    var target = 0;
    if (flying && !muted) target = 0.05 + throttle * 0.075 + (boosting ? 0.04 : 0);
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    engineOsc.frequency.setTargetAtTime(48 + throttle * 78 + (boosting ? 26 : 0), ctx.currentTime, 0.1);
    engineFilter.frequency.setTargetAtTime(380 + throttle * 700, ctx.currentTime, 0.1);
  }

  function blip(freq, at, dur, type, vol) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol || 0.16, ctx.currentTime + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  function ring() {
    blip(880, 0, 0.22, 'sine', 0.2);
    blip(1318, 0.09, 0.3, 'sine', 0.18);
  }

  function lap() {
    blip(523, 0, 0.18, 'triangle', 0.18);
    blip(659, 0.1, 0.18, 'triangle', 0.18);
    blip(784, 0.2, 0.3, 'triangle', 0.2);
  }

  function click() {
    blip(660, 0, 0.07, 'square', 0.06);
  }

  function crash() {
    if (!ctx || muted) return;
    var len = Math.floor(ctx.sampleRate * 0.5);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var noise = ctx.createBufferSource();
    noise.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    var gain = ctx.createGain();
    gain.gain.value = 0.5;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    blip(70, 0, 0.5, 'sine', 0.3);
  }

  function toggleMute() {
    muted = !muted;
    if (engineGain) engineGain.gain.value = 0;
    return muted;
  }

  return {
    init: init,
    setEngine: setEngine,
    ring: ring,
    lap: lap,
    click: click,
    crash: crash,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
  };
})();
