// Skycrest Rings — the island: terrain, sea, runway, town, clouds and rings.
// Everything is built from Three.js geometry in code, so the whole island is
// original art. The terrain height function is deterministic and shared with
// the flight code, which uses it for ground collision.
SKY.World = (function () {
  var C = SKY.Config.colours;
  var SEED = SKY.Config.seed;
  var runway = SKY.Config.runway;

  // A small seeded random source, so the island looks the same every load.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(ix, iz) {
    var s = Math.sin(ix * 127.1 + iz * 311.7 + SEED * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function smooth(t) { return t * t * (3 - 2 * t); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function noise2(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z);
    var fx = x - ix, fz = z - iz;
    var a = hash2(ix, iz), b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    var u = smooth(fx), v = smooth(fz);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbm(x, z) {
    return noise2(x, z) * 0.65 + noise2(x * 2.3 + 5.2, z * 2.3 + 1.3) * 0.35;
  }

  // Height of the island at (x, z). The runway strip is flattened to its own
  // height so a plane can sit on it.
  function heightAt(x, z) {
    var d = Math.hypot(x, z);
    var t = clamp((d - 240) / (SKY.Config.islandRadius - 240), 0, 1);
    var fall = 1 - t * t * (3 - 2 * t);
    var h = fall * (10 + 46 * fbm(x * 0.004, z * 0.004) + 12 * fbm(x * 0.015 + 3.7, z * 0.015 + 8.1));
    var dx = Math.max(Math.abs(x - runway.x) - runway.length / 2, 0);
    var dz = Math.max(Math.abs(z - runway.z) - runway.width / 2, 0);
    var dist = Math.hypot(dx, dz);
    // A wide flat apron around the airfield: the fbm hills rise right up
    // to the strip, so a plane turning low beside the runway used to clip
    // ground that stood higher than the strip itself.
    var blend = 1 - smooth(clamp(dist / 100, 0, 1));
    h = h * (1 - blend) + runway.height * blend;
    return Math.max(h, -3);
  }

  // A gradient sky dome, so the sky has depth instead of one flat blue:
  // deep blue overhead fading to pale at the horizon, where it meets the fog.
  function buildSkyDome(scene) {
    var geo = new THREE.SphereGeometry(2600, 24, 16);
    var pos = geo.attributes.position;
    var colours = new Float32Array(pos.count * 3);
    var top = new THREE.Color(C.skyTop);
    var horizon = new THREE.Color(C.skyHorizon);
    var col = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      var t = clamp((pos.getY(i) / 2600 + 0.06) / 0.5, 0, 1);
      col.copy(horizon).lerp(top, smooth(t));
      colours[i * 3] = col.r; colours[i * 3 + 1] = col.g; colours[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    var dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.BackSide, fog: false,
    }));
    dome.name = 'sky dome';
    scene.add(dome);
  }

  function buildTerrain(scene) {
    var geo = new THREE.PlaneGeometry(1500, 1500, 128, 128);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colours = new Float32Array(pos.count * 3);
    var sand = new THREE.Color(C.sand);
    var sandDry = new THREE.Color(C.sandDry);
    var grass = new THREE.Color(C.grass);
    var grassDark = new THREE.Color(C.grassDark);
    var grassDry = new THREE.Color(C.grassDry);
    var rock = new THREE.Color(C.rock);
    var col = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var h = heightAt(x, z);
      pos.setY(i, h);
      // Patchy fields: a slow noise field tints the grass toward dry
      // yellow-green in places, so the island reads as farmland, not felt.
      var patch = fbm(x * 0.006 + 11.3, z * 0.006 + 2.9);
      if (h < 3.5) col.copy(sand).lerp(sandDry, patch);
      else if (h < 26) {
        col.copy(grass).lerp(grassDark, (h - 3.5) / 22.5);
        if (patch > 0.58) col.lerp(grassDry, (patch - 0.58) * 1.6);
      }
      else if (h < 45) col.copy(grassDark).lerp(rock, (h - 26) / 19);
      else col.copy(rock);
      colours[i * 3] = col.r; colours[i * 3 + 1] = col.g; colours[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geo.computeVertexNormals();
    var terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    terrain.name = 'island terrain';
    scene.add(terrain);
  }

  function buildSea(scene) {
    var sea = new THREE.Mesh(
      new THREE.CircleGeometry(1600, 48),
      new THREE.MeshPhongMaterial({ color: C.sea, shininess: 60, specular: 0x99ccff })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = 0;
    sea.name = 'sea';
    scene.add(sea);
    return sea;
  }

  function buildRunway(scene) {
    var group = new THREE.Group();
    group.name = 'runway';
    var strip = new THREE.Mesh(
      new THREE.BoxGeometry(runway.length, 0.6, runway.width),
      new THREE.MeshLambertMaterial({ color: C.runway })
    );
    strip.position.set(runway.x, runway.height + 0.1, runway.z);
    group.add(strip);
    var dashGeo = new THREE.BoxGeometry(10, 0.15, 1.6);
    var dashMat = new THREE.MeshLambertMaterial({ color: C.runwayMark });
    for (var x = runway.x - runway.length / 2 + 22; x < runway.x + runway.length / 2 - 10; x += 34) {
      var dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(x, runway.height + 0.5, runway.z);
      group.add(dash);
    }
    var edgeGeo = new THREE.BoxGeometry(runway.length - 8, 0.15, 1.1);
    [-1, 1].forEach(function (side) {
      var edge = new THREE.Mesh(edgeGeo, dashMat);
      edge.position.set(runway.x, runway.height + 0.5, runway.z + side * (runway.width / 2 - 1.6));
      group.add(edge);
    });
    // Windsock beside the strip.
    var pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 9, 6),
      new THREE.MeshLambertMaterial({ color: 0xdddddd })
    );
    pole.position.set(runway.x - 60, runway.height + 4.5, runway.z + 22);
    group.add(pole);
    var sock = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 4.5, 8),
      new THREE.MeshLambertMaterial({ color: 0xff7f2a })
    );
    sock.rotation.z = Math.PI / 2;
    sock.position.set(runway.x - 57.5, runway.height + 8.4, runway.z + 22);
    group.add(sock);
    scene.add(group);
  }

  function buildTown(scene) {
    var group = new THREE.Group();
    group.name = 'airfield buildings';
    var wallMat = new THREE.MeshLambertMaterial({ color: 0xf0e6cc });
    var roofMat = new THREE.MeshLambertMaterial({ color: 0xc65a3a });
    // Control tower.
    var tower = new THREE.Mesh(new THREE.BoxGeometry(9, 22, 9), wallMat);
    tower.position.set(58, heightAt(58, 62) + 11, 62);
    group.add(tower);
    var cab = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 5.5, 4.5, 8),
      new THREE.MeshLambertMaterial({ color: 0x2c4a66 })
    );
    cab.position.set(58, heightAt(58, 62) + 24, 62);
    group.add(cab);
    // Two hangars with curved roofs.
    [[178, -58], [214, -58]].forEach(function (p) {
      var base = new THREE.Mesh(new THREE.BoxGeometry(20, 7, 15), wallMat);
      base.position.set(p[0], heightAt(p[0], p[1]) + 3.5, p[1]);
      group.add(base);
      var roof = new THREE.Mesh(
        new THREE.CylinderGeometry(7.6, 7.6, 20, 12, 1, false, 0, Math.PI),
        new THREE.MeshLambertMaterial({ color: 0x7d8a99 })
      );
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.position.set(p[0], heightAt(p[0], p[1]) + 7, p[1]);
      group.add(roof);
    });
    // A row of small houses.
    var rand = mulberry32(SEED + 11);
    for (var i = 0; i < 7; i++) {
      var hx = 30 + i * 16 + rand() * 6;
      var hz = 118 + rand() * 26;
      var hy = heightAt(hx, hz);
      var house = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 6), wallMat);
      house.position.set(hx, hy + 2.25, hz);
      house.rotation.y = rand() * 0.6;
      group.add(house);
      var roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3.2, 4), roofMat);
      roof.position.set(hx, hy + 6, hz);
      roof.rotation.y = Math.PI / 4 + house.rotation.y;
      group.add(roof);
    }
    scene.add(group);
  }

  function buildHillsAndTrees(scene) {
    var rand = mulberry32(SEED + 23);
    // A few bare hills rising out of the green, squashed and varied so they
    // read as hills, not pyramids. All green: a tan rock cone read as a
    // sand pile from the air, so rock stays on the high terrain only.
    var hillCols = [C.grassDark, 0x6a8a52, 0x5d8a45, 0x7d8a6a, 0x4f8f3a];
    [[-300, -280, 60, 46], [420, 300, 70, 54], [-480, 60, 55, 40], [60, 470, 48, 36], [480, -60, 42, 32]].forEach(function (h, hi) {
      var hill = new THREE.Mesh(
        new THREE.ConeGeometry(h[2], h[3], 9),
        new THREE.MeshLambertMaterial({ color: hillCols[hi % hillCols.length] })
      );
      hill.position.set(h[0], heightAt(h[0], h[1]) + h[3] / 2 - 2, h[1]);
      hill.scale.y = 0.8;
      scene.add(hill);
    });
    // Trees as two instanced meshes: trunks and canopies, plus low bushes.
    var spots = [];
    var tries = 0;
    while (spots.length < 280 && tries < 6000) {
      tries++;
      var x = (rand() * 2 - 1) * 560;
      var z = (rand() * 2 - 1) * 560;
      var h = heightAt(x, z);
      if (h < 5 || h > 34) continue;
      var dx = Math.max(Math.abs(x - runway.x) - runway.length / 2, 0);
      var dz = Math.max(Math.abs(z - runway.z) - runway.width / 2, 0);
      if (Math.hypot(dx, dz) < 42) continue;
      spots.push({ x: x, z: z, h: h, s: 0.8 + rand() * 0.7, r: rand() * Math.PI * 2 });
    }
    var bushSpots = [];
    tries = 0;
    while (bushSpots.length < 90 && tries < 3000) {
      tries++;
      var bx = (rand() * 2 - 1) * 540;
      var bz = (rand() * 2 - 1) * 540;
      var bh = heightAt(bx, bz);
      if (bh < 4 || bh > 30) continue;
      var bdx = Math.max(Math.abs(bx - runway.x) - runway.length / 2, 0);
      var bdz = Math.max(Math.abs(bz - runway.z) - runway.width / 2, 0);
      if (Math.hypot(bdx, bdz) < 42) continue;
      bushSpots.push({ x: bx, z: bz, h: bh, s: 0.9 + rand() * 1.1 });
    }
    var trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 2.4, 6);
    var canopyGeo = new THREE.ConeGeometry(2.4, 6, 7);
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a5230 });
    var canopyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    var canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
    var m = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    var e = new THREE.Euler();
    var v = new THREE.Vector3();
    var sc = new THREE.Vector3();
    var greenA = new THREE.Color(0x3f7d2e), greenB = new THREE.Color(0x5a9a3c), gc = new THREE.Color();
    spots.forEach(function (s, i) {
      e.set(0, s.r, 0); q.setFromEuler(e);
      v.set(s.x, s.h + 1.2 * s.s, s.z); sc.set(s.s, s.s, s.s);
      m.compose(v, q, sc); trunks.setMatrixAt(i, m);
      v.set(s.x, s.h + (2.4 + 2.6) * s.s, s.z);
      m.compose(v, q, sc); canopies.setMatrixAt(i, m);
      gc.copy(greenA).lerp(greenB, rand());
      canopies.setColorAt(i, gc);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    scene.add(trunks);
    scene.add(canopies);
    var bushGeo = new THREE.SphereGeometry(1.8, 8, 6);
    var bushMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
    var bushA = new THREE.Color(0x3f7d2e), bushB = new THREE.Color(0x6a9a3c), bc = new THREE.Color();
    bushSpots.forEach(function (s, i) {
      e.set(0, rand() * Math.PI * 2, 0); q.setFromEuler(e);
      v.set(s.x, s.h + 0.9 * s.s, s.z); sc.set(s.s, s.s * 0.7, s.s);
      m.compose(v, q, sc); bushes.setMatrixAt(i, m);
      bc.copy(bushA).lerp(bushB, rand());
      bushes.setColorAt(i, bc);
    });
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    scene.add(bushes);
  }

  function buildClouds(scene) {
    var rand = mulberry32(SEED + 47);
    var clouds = [];
    for (var i = 0; i < 16; i++) {
      // Unlit white puffs: Lambert clouds came out grey-green under the
      // hemisphere light, so clouds are basic material, bright as the sky.
      var mat = new THREE.MeshBasicMaterial({
        color: C.cloud, transparent: true, opacity: 0.82 + rand() * 0.13, fog: false,
      });
      var group = new THREE.Group();
      var puffs = 3 + Math.floor(rand() * 3);
      for (var j = 0; j < puffs; j++) {
        var r = 7 + rand() * 9;
        var puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
        puff.position.set((j - puffs / 2) * 9 + rand() * 4, rand() * 3, rand() * 6 - 3);
        puff.scale.y = 0.55;
        group.add(puff);
      }
      group.position.set((rand() * 2 - 1) * 900, 130 + rand() * 60, (rand() * 2 - 1) * 900);
      group.name = 'cloud';
      scene.add(group);
      clouds.push(group);
    }
    return clouds;
  }

  // A striped lighthouse on the west coast, and three little sailboats
  // bobbing on the sea — landmarks that make the coast read from the air.
  function buildLighthouse(scene) {
    var group = new THREE.Group();
    group.name = 'lighthouse';
    var lx = -500, lz = -260;
    var ly = heightAt(lx, lz);
    var white = new THREE.MeshLambertMaterial({ color: 0xf5f2e8 });
    var red = new THREE.MeshLambertMaterial({ color: 0xd43d2a });
    var tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 18, 10), white);
    tower.position.set(lx, ly + 9, lz);
    group.add(tower);
    var band = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.0, 3.4, 10), red);
    band.position.set(lx, ly + 11, lz);
    group.add(band);
    var lamp = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe9a0, fog: false })
    );
    lamp.position.set(lx, ly + 19.5, lz);
    group.add(lamp);
    var cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 10), red);
    cap.position.set(lx, ly + 21.5, lz);
    group.add(cap);
    scene.add(group);
  }

  function buildBoats(scene) {
    var boats = [];
    var hullMat = new THREE.MeshLambertMaterial({ color: 0x8a5a30 });
    var sailMat = new THREE.MeshLambertMaterial({ color: 0xf5f2e8, side: THREE.DoubleSide });
    [[360, -520, 0.6], [-560, 180, 2.4], [120, 560, 4.2]].forEach(function (b, i) {
      var group = new THREE.Group();
      var hull = new THREE.Mesh(new THREE.BoxGeometry(7, 1.6, 2.6), hullMat);
      hull.position.y = 0.6;
      group.add(hull);
      var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6),
        new THREE.MeshLambertMaterial({ color: 0x5a4632 }));
      mast.position.y = 4.2;
      group.add(mast);
      var sail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.2), sailMat);
      sail.position.set(0, 4.4, 0.4);
      group.add(sail);
      group.position.set(b[0], 0, b[1]);
      group.rotation.y = b[2];
      group.name = 'sailboat';
      scene.add(group);
      boats.push({ group: group, phase: i * 2.1 });
    });
    return boats;
  }

  // A faint pillar of gold light over the next ring, so it can be found
  // from anywhere on the island — and it reads well in screenshots.
  function buildRingBeam(scene) {
    var beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 280, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: C.ringNext, transparent: true, opacity: 0.1,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        fog: false,
      })
    );
    beam.name = 'next-ring beam';
    scene.add(beam);
    return beam;
  }

  function buildRings(scene) {
    var rings = [];
    var defs = SKY.Config.rings;
    defs.forEach(function (def, i) {
      var group = new THREE.Group();
      var centre = new THREE.Vector3(def.x, def.y, def.z);
      var prev = i === 0
        ? new THREE.Vector3(runway.x - runway.length / 2, runway.height + 2, runway.z)
        : new THREE.Vector3(defs[i - 1].x, defs[i - 1].y, defs[i - 1].z);
      var torus = new THREE.Mesh(
        new THREE.TorusGeometry(SKY.Config.ringRadius, 1.1, 12, 42),
        new THREE.MeshBasicMaterial({ color: C.ringIdle })
      );
      var halo = new THREE.Mesh(
        new THREE.TorusGeometry(SKY.Config.ringRadius + 1.6, 0.55, 8, 42),
        new THREE.MeshBasicMaterial({ color: C.ringIdle, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      group.add(torus);
      group.add(halo);
      group.position.copy(centre);
      group.lookAt(prev);
      group.name = 'ring ' + (i + 1);
      scene.add(group);
      rings.push({ group: group, torus: torus, halo: halo, centre: centre, passed: false });
    });
    return rings;
  }

  function build(scene) {
    scene.background = new THREE.Color(C.sky);
    scene.fog = new THREE.Fog(C.fog, 420, 1700);
    var sun = new THREE.DirectionalLight(0xfff2d8, 1.15);
    sun.position.set(420, 620, 240);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x6f8f5a, 0.75));
    var sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(46, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
    );
    sunDisc.position.set(1400, 900, 800);
    sunDisc.lookAt(0, 0, 0);
    scene.add(sunDisc);

    buildSkyDome(scene);
    buildTerrain(scene);
    var sea = buildSea(scene);
    buildRunway(scene);
    buildTown(scene);
    buildHillsAndTrees(scene);
    var clouds = buildClouds(scene);
    buildLighthouse(scene);
    var boats = buildBoats(scene);
    var beam = buildRingBeam(scene);
    var rings = buildRings(scene);

    return {
      heightAt: heightAt,
      rings: rings,
      update: function (dt, t, currentRing) {
        sea.position.y = Math.sin(t * 0.5) * 0.25;
        clouds.forEach(function (c) {
          c.position.x += dt * 2.2;
          if (c.position.x > 980) c.position.x = -980;
        });
        boats.forEach(function (b) {
          b.group.position.y = Math.sin(t * 0.8 + b.phase) * 0.4;
          b.group.rotation.z = Math.sin(t * 0.6 + b.phase) * 0.04;
        });
        var next = rings[currentRing % rings.length];
        beam.position.set(next.centre.x, next.centre.y + 140, next.centre.z);
        beam.material.opacity = 0.08 + Math.sin(t * 2.5) * 0.03;
        rings.forEach(function (ring, i) {
          if (i === currentRing) {
            var pulse = 1 + Math.sin(t * 4) * 0.045;
            ring.group.scale.set(pulse, pulse, pulse);
            ring.torus.material.color.setHex(C.ringNext);
            ring.halo.material.color.setHex(C.ringNext);
            ring.halo.material.opacity = 0.45;
          } else if (ring.passed) {
            ring.group.scale.set(1, 1, 1);
            ring.torus.material.color.setHex(0x2e8f7a);
            ring.halo.material.opacity = 0.12;
          } else {
            ring.group.scale.set(1, 1, 1);
            ring.torus.material.color.setHex(C.ringIdle);
            ring.halo.material.color.setHex(C.ringIdle);
            ring.halo.material.opacity = 0.3;
          }
        });
      },
    };
  }

  return { build: build, heightAt: heightAt };
})();
