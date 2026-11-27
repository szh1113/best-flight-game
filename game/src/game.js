// Skycrest Rings — flight, rings, fuel, crashes and the chase camera.
// Arcade flight: throttle sets speed, pitch and bank steer, banking turns
// the plane. Rings pay score and fuel; terrain, sea and an empty tank end
// the run. An autopilot flies the screenshot scenes.
SKY.Game = function (opts) {
  var scene = opts.scene;
  var camera = opts.camera;
  var world = opts.world;
  var plane = opts.plane;
  var hud = opts.hud;
  var input = opts.input;
  var audio = opts.audio;
  var C = SKY.Config;

  var mode = 'menu'; // menu | flying | paused | over
  var flightMode = 'rings'; // rings: the scored course · free: explore, no fuel burn
  var pos = new THREE.Vector3();
  var yaw = 0, pitch = 0, roll = 0;
  var speed = 0, throttle = 0;
  var fuel = C.fuelMax;
  var score = 0, ringsHit = 0, lap = 1, lapTime = 0, time = 0;
  var boosting = false;
  var grounded = false;
  var wasAirborne = false;
  var autopilot = false;
  var best = loadBest();
  var crashT = 0;
  var menuAngle = 0;
  var fireball = null;
  var debris = [];
  var ringRespawn = [];
  var shake = 0;
  var shot = null;

  // Best score, kept on the machine between visits.
  function loadBest() {
    try {
      var v = window.localStorage && window.localStorage.getItem('skycrest-best');
      return v ? Math.max(0, parseInt(v, 10) || 0) : 0;
    } catch (e) { return 0; }
  }
  function saveBest() {
    try {
      if (window.localStorage) window.localStorage.setItem('skycrest-best', String(best));
    } catch (e) { /* private mode: the score just does not persist */ }
  }

  var forward = new THREE.Vector3();
  var camTarget = new THREE.Vector3();
  var camPos = new THREE.Vector3();
  var upVec = new THREE.Vector3();
  var tmpVec = new THREE.Vector3();

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function runwayStart() {
    pos.set(C.runway.x - C.runway.length / 2 + 20, C.runway.height + 1.6, C.runway.z);
    yaw = Math.PI / 2; // down the runway, east
    pitch = 0; roll = 0;
    speed = 0; throttle = 0;
    grounded = true;
  }

  function resetRun() {
    fuel = C.fuelMax;
    score = 0; ringsHit = 0; lap = 1; lapTime = 0; time = 0;
    autopilot = false;
    wasAirborne = false;
    ringRespawn = [];
    world.rings.forEach(function (r) { r.passed = false; });
    if (fireball) { scene.remove(fireball); fireball = null; }
    debris.forEach(function (d) { scene.remove(d.mesh); });
    debris = [];
    plane.group.visible = true;
    runwayStart();
  }

  function currentRing() {
    return world.rings[ringsHit % world.rings.length];
  }

  // The ring the HUD and the world highlight: in the ring run it is the
  // next ring of the course; in free flight it is the nearest ring still
  // lit, since rings there can be flown in any order.
  function nextRingIndex() {
    if (flightMode !== 'free') return ringsHit % world.rings.length;
    var bestIdx = 0, bestDist = Infinity;
    world.rings.forEach(function (r, i) {
      if (r.passed) return;
      var d = pos.distanceTo(r.centre);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    });
    return bestIdx;
  }

  function startFlying(flight) {
    if (flight) flightMode = flight;
    resetRun();
    mode = 'flying';
    hud.hideScreens();
    hud.toast(flightMode === 'free'
      ? 'Free flight — explore the island, no fuel burn'
      : 'Fly through the gold ring!', 2200);
    audio.init();
  }

  function pauseGame() {
    if (mode !== 'flying') return;
    mode = 'paused';
    hud.showPause();
    audio.setEngine(0, false, false);
  }

  function resumeGame() {
    if (mode !== 'paused') return;
    mode = 'flying';
    hud.hideScreens();
  }

  function crash(reason) {
    if (mode !== 'flying') return;
    mode = 'over';
    crashT = 0;
    shake = 1;
    audio.crash();
    audio.setEngine(0, false, false);
    plane.group.visible = false;
    fireball = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff7722, transparent: true, opacity: 0.9 })
    );
    fireball.position.copy(pos);
    scene.add(fireball);
    // Wreckage: a few dark shards that scatter and fall, so the crash
    // reads as a crash and not a vanishing plane.
    var shardGeo = new THREE.TetrahedronGeometry(0.9);
    var shardMat = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
    for (var i = 0; i < 7; i++) {
      var shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.copy(pos);
      scene.add(shard);
      debris.push({
        mesh: shard,
        vel: new THREE.Vector3((Math.random() - 0.5) * 22, 6 + Math.random() * 12, (Math.random() - 0.5) * 22),
        spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
        life: 1.6,
      });
    }
    if (score > best) best = score;
    saveBest();
    hud.showOver({
      score: score,
      rings: ringsHit + (lap - 1) * world.rings.length,
      ringsTotal: world.rings.length,
      laps: lap,
      time: time,
      best: best,
      reason: reason,
    });
  }

  function collectRing(ring) {
    ring.passed = true;
    ringsHit++;
    score += C.ringScore;
    if (score > best) best = score;
    fuel = Math.min(C.fuelMax, fuel + C.fuelPerRing);
    audio.ring();
    if (flightMode === 'free') {
      // In free flight the ring lights up again a few seconds later, so
      // there is always something to fly through.
      ringRespawn.push({ ring: ring, at: time + 4 });
      hud.toast('RING  +100', 1200);
      return;
    }
    if (ringsHit >= world.rings.length) {
      var bonus = C.lapBonus + Math.max(0, Math.round((300 - lapTime) * 2));
      score += bonus;
      hud.toast('COURSE COMPLETE! +' + bonus + ' — LAP ' + (lap + 1), 2600);
      audio.lap();
      lap++;
      lapTime = 0;
      ringsHit = 0;
      world.rings.forEach(function (r) { r.passed = false; });
    } else {
      hud.toast('RING ' + ringsHit + ' / ' + world.rings.length + '  +100', 1400);
    }
  }

  function autopilotInputs() {
    // Takeoff hold: just after a ?shot=takeoff start the plane is slow and
    // low over the strip — hold the runway heading and climb gently until
    // it is high enough to turn for the rings. Without this the
    // autopilot banks for ring 1 at once and clips the rising ground
    // beside the runway. The exit is on altitude alone: the plane must
    // be well clear of the hills before it is allowed to turn.
    if (shot === 'takeoff' && pos.y < 45) {
      return {
        pitch: clamp((0.12 - pitch) * 2.2, -1, 1),
        roll: clamp(wrapAngle(Math.PI / 2 - yaw) * 1.4, -1, 1),
        throttle: 0.85,
      };
    }
    var ring = currentRing();
    tmpVec.copy(ring.centre).sub(pos);
    var dist = tmpVec.length();
    tmpVec.normalize();
    var desiredYaw = Math.atan2(tmpVec.x, tmpVec.z);
    var desiredPitch = Math.asin(clamp(tmpVec.y, -1, 1));
    var rollIn = clamp(wrapAngle(desiredYaw - yaw) * 1.4, -1, 1);
    var pitchIn = clamp((desiredPitch - pitch) * 2.2, -1, 1);
    return { pitch: pitchIn, roll: rollIn, throttle: dist > 120 ? 0.72 : 0.55 };
  }

  function step(dt) {
    if (mode === 'menu') {
      menuAngle += dt * 0.08;
      plane.propeller.rotation.z += dt * 0.5;
      return;
    }
    if (mode === 'paused' || mode === 'over') {
      if (mode === 'over' && fireball) {
        crashT += dt;
        var s = 1 + crashT * 7;
        fireball.scale.set(s, s, s);
        fireball.material.opacity = Math.max(0, 0.9 - crashT * 0.8);
        if (crashT > 1.2) { scene.remove(fireball); fireball = null; }
      }
      if (mode === 'over' && debris.length) {
        for (var di = debris.length - 1; di >= 0; di--) {
          var d = debris[di];
          d.life -= dt;
          d.vel.y -= 25 * dt;
          d.mesh.position.addScaledVector(d.vel, dt);
          d.mesh.rotation.x += d.spin.x * dt;
          d.mesh.rotation.y += d.spin.y * dt;
          d.mesh.rotation.z += d.spin.z * dt;
          if (d.life <= 0 || d.mesh.position.y < world.heightAt(d.mesh.position.x, d.mesh.position.z)) {
            scene.remove(d.mesh);
            debris.splice(di, 1);
          }
        }
      }
      return;
    }

    // --- flying ---
    time += dt;
    lapTime += dt;

    // Rings that were collected in free flight light up again.
    for (var ri = ringRespawn.length - 1; ri >= 0; ri--) {
      if (time >= ringRespawn[ri].at) {
        ringRespawn[ri].ring.passed = false;
        ringRespawn.splice(ri, 1);
      }
    }

    var pitchIn, rollIn;
    if (autopilot) {
      var auto = autopilotInputs();
      pitchIn = auto.pitch;
      rollIn = auto.roll;
      throttle = auto.throttle;
    } else {
      pitchIn = input.pitchInput();
      rollIn = input.rollInput();
      if (input.throttleUp()) throttle += C.throttleRate * dt;
      if (input.throttleDown()) throttle -= C.throttleRate * dt;
      throttle = clamp(throttle, 0.15, 1);
    }
    boosting = input.boost() && fuel > 0 && !autopilot;
    if (boosting) throttle = Math.min(1, throttle + 0.2 * dt);

    var targetSpeed = throttle * C.maxSpeed * (boosting ? C.boostMultiplier : 1);
    speed += (targetSpeed - speed) * Math.min(1, dt * 0.8);

    var targetPitch = pitchIn * C.maxPitch;
    // Hands-off climb-out: with no pitch input the plane holds a gentle
    // climb below 40 m, so a fresh takeoff never levels off at strip
    // height into the rising ground beside the runway. A real pitch
    // command always wins over it, so landing approaches are unaffected.
    if (!autopilot && Math.abs(pitchIn) < 0.05 && pos.y < 40) {
      targetPitch = Math.max(targetPitch, 0.12);
    }
    var targetRoll = rollIn * C.maxRoll;
    pitch += (targetPitch - pitch) * Math.min(1, dt * 3.5);
    roll += (targetRoll - roll) * Math.min(1, dt * 3.5);
    yaw -= roll * C.turnFactor * dt;

    forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    pos.addScaledVector(forward, speed * dt);
    if (speed < C.minSpeed) pos.y -= (C.minSpeed - speed) * 0.35 * dt;
    if (pos.y > 320) pos.y = 320;

    // Takeoff roll: stay on the strip until fast enough to lift. Rolling
    // past either end of the strip leaves the plane on rough ground.
    var ground = world.heightAt(pos.x, pos.z);
    if (grounded) {
      pos.y = C.runway.height + 1.6;
      if (speed > 32 && pitch > 0.04) grounded = false;
      if (Math.abs(pos.x - C.runway.x) > C.runway.length / 2 + 30) grounded = false;
    } else {
      wasAirborne = true;
    }

    // Fuel: throttle and boost burn it, rings pay it back. Free flight
    // never burns fuel — it is for exploring the island.
    var drain = 0;
    if (flightMode !== 'free') {
      drain = C.fuelDrainBase + throttle * C.fuelDrainThrottle + (boosting ? C.fuelDrainBoost : 0);
    }
    fuel -= drain * dt;
    if (fuel <= 0) {
      fuel = 0;
      throttle = 0.15;
      if (Math.floor(time * 2) % 2 === 0) hud.toast('OUT OF FUEL — GLIDE!', 700);
    }

    // Rings: in the ring run only the next ring of the course counts;
    // in free flight any lit ring counts, and a collected one relights.
    if (flightMode === 'free') {
      world.rings.forEach(function (r) {
        if (!r.passed && pos.distanceTo(r.centre) < C.ringRadius - 1) collectRing(r);
      });
    } else {
      var ring = currentRing();
      if (pos.distanceTo(ring.centre) < C.ringRadius - 1) collectRing(ring);
    }

    // Ground and sea.
    if (!grounded) {
      var overStrip = Math.abs(pos.x - C.runway.x) <= C.runway.length / 2 &&
                      Math.abs(pos.z - C.runway.z) <= C.runway.width / 2 + 2;
      var vy = Math.sin(pitch) * speed;
      if (overStrip && pos.y <= C.runway.height + 2.5 && vy < -0.5 && speed < 55 && Math.abs(pitch) < 0.3) {
        // Wheels down: a slow, nose-down approach onto the strip is a
        // landing, not a crash.
        // (vy < 0 matters: right after liftoff the plane is climbing, so
        // a fresh takeoff never re-grounds itself.)
        grounded = true;
        pos.y = C.runway.height + 1.6;
        // Touchdown: the tank is filled and a bonus is banked, so landing
        // is a decision, not just a way to crash. Once per landing: a
        // touch-and-go pays once, then the plane must leave the ground
        // again before another touchdown can pay.
        if (wasAirborne) {
          fuel = C.fuelMax;
          score += 150;
          if (score > best) best = score;
          hud.toast('TOUCHDOWN — REFUELLED  +150', 2000);
          audio.ring();
          wasAirborne = false;
        }
      } else if (ground < 1 && pos.y < 1.2) crash('You ditched in the sea.');
      else if (pos.y < ground + 1.6) crash(overStrip
        ? 'Too fast — you slammed into the strip.'
        : (fuel <= 0 ? 'Out of fuel — you glided into the hills.' : 'You clipped the terrain.'));
    }

    plane.propeller.rotation.z += dt * (8 + speed * 0.55);
    audio.setEngine(throttle, boosting, true);
  }

  function placeCamera(dt, t) {
    if (mode === 'menu') {
      // A wide, slow orbit: the parked plane, the strip and the island all
      // read around the title panel instead of a wall of green. The camera
      // looks at a point right of the plane, so the plane sits left of
      // frame, clear of the panel that sits on the right.
      var cx = pos.x + Math.cos(menuAngle) * 28;
      var cz = pos.z + Math.sin(menuAngle) * 28;
      camPos.set(cx, pos.y + 9, cz);
      camera.position.lerp(camPos, Math.min(1, dt * 2));
      camera.lookAt(pos.x + Math.sin(menuAngle) * 14, pos.y + 1.2, pos.z - Math.cos(menuAngle) * 14);
      camera.up.set(0, 1, 0);
      return;
    }
    forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    var dist = shot === 'ring' ? 10.5 : 12.5;
    camTarget.copy(pos).addScaledVector(forward, -dist);
    camTarget.y += 3.8;
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 5));
    upVec.set(0, 1, 0).applyAxisAngle(forward, -roll * 0.45);
    camera.up.copy(upVec);
    tmpVec.copy(pos).addScaledVector(forward, 20);
    tmpVec.y += 1.0;
    camera.lookAt(tmpVec);
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.8);
      camera.position.x += (Math.random() - 0.5) * shake * 1.6;
      camera.position.y += (Math.random() - 0.5) * shake * 1.6;
    }
  }

  function updateHud() {
    var ring = world.rings[nextRingIndex()];
    tmpVec.copy(ring.centre).sub(pos);
    var dist = tmpVec.length();
    var desiredYaw = Math.atan2(tmpVec.x, tmpVec.z);
    var bearing = wrapAngle(desiredYaw - yaw);
    var screen = null;
    tmpVec.copy(ring.centre).project(camera);
    if (tmpVec.z < 1 && Math.abs(tmpVec.x) < 1 && Math.abs(tmpVec.y) < 1) {
      screen = {
        x: (tmpVec.x * 0.5 + 0.5) * window.innerWidth,
        y: (-tmpVec.y * 0.5 + 0.5) * window.innerHeight,
      };
    }
    var headingDeg = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
    hud.update({
      alt: Math.max(0, pos.y),
      speed: speed,
      heading: headingDeg,
      pitch: pitch,
      roll: roll,
      score: score,
      time: time,
      ringsLeft: flightMode === 'free' ? ringsHit : world.rings.length - ringsHit,
      ringsTotal: flightMode === 'free' ? '∞' : world.rings.length,
      fuel: fuel,
      throttle: throttle,
      boosting: boosting,
      lowFuel: fuel < 25 && flightMode !== 'free',
      ringBearing: bearing,
      ringDist: dist,
      ringScreen: screen,
    });
  }

  function updatePlaneMesh() {
    plane.group.position.copy(pos);
    plane.group.rotation.order = 'YXZ';
    plane.group.rotation.y = yaw;
    plane.group.rotation.x = -pitch;
    plane.group.rotation.z = -roll;
  }

  // Screenshot scenes: deterministic starts, autopilot flies the plane.
  // The plane is placed on the approach to its next ring, with the rings
  // before it already collected, so the gold ring is ahead in frame.
  function setShot(name) {
    shot = name;
    if (name === 'play') {
      resetRun();
      world.rings[0].passed = true;
      world.rings[1].passed = true;
      ringsHit = 2;
      score = 200;
      pos.set(330, 72, -60);
      yaw = Math.atan2(210 - 330, 330 - (-60));
      pitch = 0.05; roll = 0;
      speed = 62; throttle = 0.65;
      grounded = false;
      autopilot = true;
      mode = 'flying';
      hud.hideScreens();
    } else if (name === 'ring') {
      resetRun();
      for (var i = 0; i < 4; i++) world.rings[i].passed = true;
      ringsHit = 4;
      score = 400;
      pos.set(-260, 102, 300);
      yaw = Math.atan2(-390 - (-260), 200 - 300);
      pitch = 0.02; roll = -0.2;
      speed = 68; throttle = 0.7;
      grounded = false;
      autopilot = true;
      mode = 'flying';
      hud.hideScreens();
    } else if (name === 'takeoff') {
      resetRun();
      pos.set(-20, C.runway.height + 1.6, 0);
      yaw = Math.PI / 2;
      pitch = 0.08; roll = 0;
      speed = 45; throttle = 0.85;
      grounded = false;
      autopilot = true;
      mode = 'flying';
      hud.hideScreens();
    }
    // 'start' (or anything else) leaves the menu as it is.
  }

  function handleKeys() {
    if (input.wasPressed('KeyP')) {
      if (mode === 'flying') pauseGame();
      else if (mode === 'paused') resumeGame();
    }
    if (input.wasPressed('KeyR')) {
      if (mode === 'flying' || mode === 'paused' || mode === 'over') {
        audio.click();
        startFlying();
      }
    }
    if (input.wasPressed('KeyM')) audio.toggleMute();
    if (mode === 'menu' && (input.wasPressed('Enter') || input.wasPressed('Space'))) {
      audio.click();
      startFlying();
    }
  }

  runwayStart();
  hud.showStart(best);

  return {
    get mode() { return mode; },
    get score() { return score; },
    get speed() { return speed; },
    get fuel() { return fuel; },
    get ringsHit() { return ringsHit; },
    get nextRingIndex() { return nextRingIndex(); },
    get yaw() { return yaw; },
    step: step,
    placeCamera: placeCamera,
    updateHud: updateHud,
    updatePlaneMesh: updatePlaneMesh,
    startFlying: startFlying,
    pauseGame: pauseGame,
    resumeGame: resumeGame,
    handleKeys: handleKeys,
    setShot: setShot,
    // Play-test hook: put the plane on an approach. Kept in the shipped
    // game because the same handle is how the entry is play-tested.
    teleport: function (x, y, z, yawDeg, spd, pitchDeg) {
      pos.set(x, y, z);
      yaw = yawDeg * Math.PI / 180;
      pitch = (pitchDeg || 0) * Math.PI / 180;
      roll = 0;
      speed = spd;
      throttle = 0.25;
      grounded = false;
    },
    debugState: function () {
      return {
        mode: mode,
        score: score,
        speed: Math.round(speed * 10) / 10,
        alt: Math.round(pos.y * 10) / 10,
        heading: Math.round((((yaw * 180 / Math.PI) % 360) + 360) % 360),
        ringsHit: ringsHit,
        lap: lap,
        fuel: Math.round(fuel),
        throttle: Math.round(throttle * 100) / 100,
        time: Math.round(time * 10) / 10,
        x: Math.round(pos.x), y: Math.round(pos.y), z: Math.round(pos.z),
      };
    },
  };
};
