// Skycrest Rings — the instruments: a DOM HUD (altitude, speed, heading,
// score, time, rings, fuel and throttle), a canvas compass strip and a
// canvas attitude indicator, a ring-direction arrow, centre toasts, and the
// start / pause / game-over screens.
SKY.Hud = (function () {
  var el = {};
  var toastTimer = null;
  var compassCtx = null;
  var attitudeCtx = null;

  function $(id) { return document.getElementById(id); }

  function init(callbacks) {
    ['hud-alt', 'hud-spd', 'hud-hdg', 'hud-score', 'hud-time', 'hud-rings',
     'fuel-fill', 'fuel-text', 'thr-fill', 'ring-arrow', 'ring-dist',
     'ring-nav', 'ring-marker', 'toast', 'screen-start', 'screen-pause', 'screen-over',
     'over-score', 'over-rings', 'over-time', 'over-best', 'over-reason',
     'start-best', 'hud-fuel-warn', 'compass', 'attitude'].forEach(function (id) { el[id] = $(id); });
    compassCtx = el.compass.getContext('2d');
    attitudeCtx = el.attitude.getContext('2d');
    $('btn-start').addEventListener('click', function () { SKY.Audio.click(); callbacks.onStart(); });
    $('btn-free').addEventListener('click', function () { SKY.Audio.click(); callbacks.onFree(); });
    $('btn-resume').addEventListener('click', function () { SKY.Audio.click(); callbacks.onResume(); });
    $('btn-restart').addEventListener('click', function () { SKY.Audio.click(); callbacks.onRestart(); });
    $('btn-again').addEventListener('click', function () { SKY.Audio.click(); callbacks.onRestart(); });
  }

  function pad(n, w) {
    var s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }

  function formatTime(seconds) {
    var s = Math.max(0, Math.floor(seconds));
    return pad(Math.floor(s / 60), 2) + ':' + pad(s % 60, 2);
  }

  function headingName(deg) {
    var names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return names[Math.round(deg / 45) % 8];
  }

  // A scrolling compass strip: ticks every 15°, cardinal labels, a gold
  // marker on the heading the nose is pointing at.
  function drawCompass(headingDeg) {
    var c = compassCtx;
    if (!c) return;
    var W = 360, H = 26, cx = W / 2, pxPerDeg = 3;
    c.clearRect(0, 0, W, H);
    var names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    c.textAlign = 'center';
    for (var d = 0; d < 360; d += 15) {
      var rel = d - headingDeg;
      while (rel > 180) rel -= 360;
      while (rel < -180) rel += 360;
      var x = cx + rel * pxPerDeg;
      if (x < 4 || x > W - 4) continue;
      if (names[d]) {
        c.fillStyle = '#ffd75e';
        c.font = 'bold 12px sans-serif';
        c.fillText(names[d], x, 11);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.fillRect(x - 1, 15, 2, 9);
      } else {
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.fillRect(x - 0.5, 18, 1, 6);
      }
    }
    c.fillStyle = '#ffc93c';
    c.beginPath();
    c.moveTo(cx - 6, 0); c.lineTo(cx + 6, 0); c.lineTo(cx, 7); c.closePath();
    c.fill();
  }

  // An artificial horizon: sky and ground roll with the bank and slide
  // with the pitch, under a fixed aircraft symbol. The instrument a pilot
  // actually flies by, drawn live every frame.
  function drawAttitude(pitch, roll) {
    var c = attitudeCtx;
    if (!c) return;
    var S = 150, C = S / 2, R = 70;
    c.clearRect(0, 0, S, S);
    c.save();
    c.beginPath();
    c.arc(C, C, R, 0, Math.PI * 2);
    c.clip();
    c.translate(C, C);
    c.rotate(-roll);
    var horizonY = pitch * 130;
    c.fillStyle = '#3f8fd2';
    c.fillRect(-160, -160 + horizonY, 320, 160);
    c.fillStyle = '#8a6a42';
    c.fillRect(-160, horizonY, 320, 160);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-160, horizonY); c.lineTo(160, horizonY); c.stroke();
    c.lineWidth = 1.5;
    [-20, -10, 10, 20].forEach(function (deg) {
      var y = horizonY + (deg * Math.PI / 180) * 130;
      var w = deg % 20 === 0 ? 34 : 20;
      c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y); c.stroke();
    });
    c.restore();
    // Fixed aircraft symbol, always level in the glass.
    c.strokeStyle = '#ffc93c';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(C - 34, C); c.lineTo(C - 10, C);
    c.moveTo(C + 10, C); c.lineTo(C + 34, C);
    c.stroke();
    c.fillStyle = '#ffc93c';
    c.beginPath(); c.arc(C, C, 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(140,200,255,0.8)';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(C, C, R, 0, Math.PI * 2); c.stroke();
  }

  // state: {alt, speed, heading, pitch, roll, score, time, ringsLeft,
  // ringsTotal, fuel, throttle, boosting, ringBearing (radians, relative),
  // ringDist (m), ringScreen (null or {x, y} in pixels), lowFuel}
  function update(state) {
    el['hud-alt'].textContent = Math.round(state.alt * 3.28084) + ' ft';
    el['hud-spd'].textContent = Math.round(state.speed * 1.94384) + ' kt';
    var deg = Math.round(state.heading);
    el['hud-hdg'].textContent = pad(deg, 3) + '° ' + headingName(deg);
    el['hud-score'].textContent = String(state.score);
    el['hud-time'].textContent = formatTime(state.time);
    el['hud-rings'].textContent = state.ringsLeft + ' / ' + state.ringsTotal;
    el['fuel-fill'].style.width = Math.max(0, state.fuel) + '%';
    el['fuel-fill'].className = 'fill' + (state.lowFuel ? ' low' : '');
    el['fuel-text'].textContent = 'FUEL ' + Math.round(state.fuel) + '%';
    el['thr-fill'].style.width = Math.round(state.throttle * 100) + '%';
    el['thr-fill'].className = 'fill thr' + (state.boosting ? ' boost' : '');
    el['hud-fuel-warn'].style.visibility = state.lowFuel ? 'visible' : 'hidden';
    el['ring-arrow'].style.transform = 'rotate(' + (state.ringBearing * 180 / Math.PI) + 'deg)';
    el['ring-dist'].textContent = state.ringDist < 1000
      ? Math.round(state.ringDist) + ' m'
      : (state.ringDist / 1000).toFixed(1) + ' km';
    drawCompass(state.heading);
    drawAttitude(state.pitch, state.roll);
    if (state.ringScreen) {
      el['ring-marker'].style.display = 'block';
      el['ring-marker'].style.left = state.ringScreen.x + 'px';
      el['ring-marker'].style.top = state.ringScreen.y + 'px';
    } else {
      el['ring-marker'].style.display = 'none';
    }
  }

  function toast(text, ms) {
    el.toast.textContent = text;
    el.toast.style.opacity = '1';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.style.opacity = '0'; }, ms || 1600);
  }

  function hideScreens() {
    el['screen-start'].classList.add('hidden');
    el['screen-pause'].classList.add('hidden');
    el['screen-over'].classList.add('hidden');
    // Instruments back on once a screen is gone.
    el['ring-nav'].style.visibility = 'visible';
    el.attitude.style.visibility = 'visible';
  }

  function showStart(best) {
    hideScreens();
    el['start-best'].textContent = best > 0 ? 'Best score: ' + best : 'First flight — good luck, pilot.';
    el['screen-start'].classList.remove('hidden');
    // The title panel sits on the right: park the ring navigator and the
    // attitude ball while the menu is up so they never collide with it.
    el['ring-nav'].style.visibility = 'hidden';
    el.attitude.style.visibility = 'hidden';
  }

  function showPause() {
    hideScreens();
    el['screen-pause'].classList.remove('hidden');
  }

  function showOver(stats) {
    hideScreens();
    el['over-score'].textContent = stats.score;
    el['over-rings'].textContent = stats.rings + ' / ' + stats.ringsTotal + (stats.laps > 1 ? '  ·  lap ' + stats.laps : '');
    el['over-time'].textContent = formatTime(stats.time);
    el['over-best'].textContent = 'Best: ' + stats.best;
    el['over-reason'].textContent = stats.reason;
    el['screen-over'].classList.remove('hidden');
  }

  return {
    init: init,
    update: update,
    toast: toast,
    showStart: showStart,
    showPause: showPause,
    showOver: showOver,
    hideScreens: hideScreens,
  };
})();
