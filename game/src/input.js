// Skycrest Rings — keyboard and mouse. Arrows or WASD fly the plane,
// Shift/Ctrl work the throttle, Space boosts, P pauses, R restarts, M mutes.
// The mouse steers gently: where the cursor sits relative to the middle of
// the screen adds a little pitch and roll.
SKY.Input = (function () {
  var keys = {};
  var pressed = {};
  var mouse = { x: 0, y: 0, active: false };
  var anyGesture = false;

  function onKeyDown(e) {
    var code = e.code;
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' ||
        code === 'ArrowRight' || code === 'Space') e.preventDefault();
    if (!keys[code]) pressed[code] = true;
    keys[code] = true;
    anyGesture = true;
    SKY.Audio.init();
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  function onMouseMove(e) {
    var w = window.innerWidth || 1;
    var h = window.innerHeight || 1;
    mouse.x = (e.clientX / w) * 2 - 1;
    mouse.y = (e.clientY / h) * 2 - 1;
    mouse.active = true;
  }

  function onMouseDown() {
    anyGesture = true;
    SKY.Audio.init();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);

  function down(code) { return !!keys[code]; }

  function wasPressed(code) {
    var p = !!pressed[code];
    pressed[code] = false;
    return p;
  }

  function endFrame() {
    for (var code in pressed) pressed[code] = false;
  }

  // Pitch input: -1 is nose down, +1 is nose up.
  function pitchInput() {
    var v = 0;
    if (down('ArrowUp') || down('KeyW')) v += 1;
    if (down('ArrowDown') || down('KeyS')) v -= 1;
    if (mouse.active) v -= mouse.y * 0.55;
    return Math.max(-1, Math.min(1, v));
  }

  // Roll input: -1 is left, +1 is right.
  function rollInput() {
    var v = 0;
    if (down('ArrowLeft') || down('KeyA')) v -= 1;
    if (down('ArrowRight') || down('KeyD')) v += 1;
    if (mouse.active) v += mouse.x * 0.6;
    return Math.max(-1, Math.min(1, v));
  }

  function throttleUp() { return down('ShiftLeft') || down('ShiftRight'); }
  function throttleDown() { return down('ControlLeft') || down('ControlRight'); }
  function boost() { return down('Space'); }

  return {
    keys: keys,
    mouse: mouse,
    down: down,
    wasPressed: wasPressed,
    endFrame: endFrame,
    pitchInput: pitchInput,
    rollInput: rollInput,
    throttleUp: throttleUp,
    throttleDown: throttleDown,
    boost: boost,
    hasGesture: function () { return anyGesture; },
  };
})();
