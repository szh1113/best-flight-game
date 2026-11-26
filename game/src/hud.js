// Skycrest Rings — the instruments: a DOM HUD (altitude, speed, heading,
// score, time, rings, fuel and throttle), a ring-direction arrow, centre
// toasts, and the start / pause / game-over screens.
SKY.Hud = (function () {
  var el = {};
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function init(callbacks) {
    ['hud-alt', 'hud-spd', 'hud-hdg', 'hud-score', 'hud-time', 'hud-rings',
     'fuel-fill', 'fuel-text', 'thr-fill', 'ring-arrow', 'ring-dist',
     'ring-marker', 'toast', 'screen-start', 'screen-pause', 'screen-over',
     'over-score', 'over-rings', 'over-time', 'over-best', 'over-reason',
     'start-best', 'hud-fuel-warn'].forEach(function (id) { el[id] = $(id); });
    $('btn-start').addEventListener('click', function () { SKY.Audio.click(); callbacks.onStart(); });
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

  // state: {alt, speed, heading, score, time, ringsLeft, ringsTotal, fuel,
  // throttle, boosting, ringBearing (radians, relative), ringDist (m),
  // ringScreen (null or {x, y} in pixels), lowFuel}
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
  }

  function showStart(best) {
    hideScreens();
    el['start-best'].textContent = best > 0 ? 'Best score: ' + best : 'First flight — good luck, pilot.';
    el['screen-start'].classList.remove('hidden');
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
