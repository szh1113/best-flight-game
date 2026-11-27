// Skycrest Rings — boot: renderer, scene, wiring, the render loop.
// ?shot=start shows the menu, ?shot=play starts an autopilot flight through
// the rings, ?shot=ring starts one just before a ring, for screenshots.
(function () {
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');

  var canvas = document.getElementById('scene');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 4000);
  camera.position.set(140, 26, 60);

  var world = SKY.World.build(scene);
  var plane = SKY.buildPlane();
  scene.add(plane.group);

  var game;
  SKY.Hud.init({
    onStart: function () { game.startFlying('rings'); },
    onFree: function () { game.startFlying('free'); },
    onResume: function () { game.resumeGame(); },
    onRestart: function () { game.startFlying(); },
  });

  game = SKY.Game({
    scene: scene,
    camera: camera,
    world: world,
    plane: plane,
    hud: SKY.Hud,
    input: SKY.Input,
    audio: SKY.Audio,
  });

  if (shot) game.setShot(shot);

  // A handle for play-testing: state, and a way to start from the console.
  window.__skycrest = {
    state: function () { return game.debugState(); },
    start: function () { game.startFlying(); },
    teleport: function (x, y, z, yawDeg, spd, pitchDeg) { game.teleport(x, y, z, yawDeg, spd, pitchDeg); },
    shot: shot,
  };

  var clock = new THREE.Clock();
  var elapsed = 0;

  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    game.handleKeys();
    game.step(dt);
    game.updatePlaneMesh();
    world.update(dt, elapsed, game.nextRingIndex);
    game.placeCamera(dt, elapsed);
    game.updateHud();
    SKY.Input.endFrame();
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  frame();
})();
