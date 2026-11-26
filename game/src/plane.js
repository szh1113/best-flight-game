// Skycrest Rings — the aircraft: a small stunt plane built from Three.js
// geometry, cream with red wings, a glass canopy and a spinning propeller.
SKY.buildPlane = function () {
  var C = SKY.Config.colours;
  var group = new THREE.Group();
  group.name = 'stunt plane';

  var cream = new THREE.MeshLambertMaterial({ color: C.planeCream });
  var red = new THREE.MeshLambertMaterial({ color: C.planeRed });
  var dark = new THREE.MeshLambertMaterial({ color: 0x333333 });
  var glass = new THREE.MeshPhongMaterial({ color: C.canopy, shininess: 120, specular: 0xbbddff });

  // Fuselage: a tapered cylinder along the flight axis, nose forward (+Z).
  var fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.95, 5.0, 10), cream);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = -0.3;
  group.add(fuselage);
  var nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 10), red);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.95;
  group.add(nose);
  var tail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.6, 10), cream);
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = -3.55;
  group.add(tail);

  // Canopy: a flattened glass dome over the front seat.
  var canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), glass);
  canopy.scale.set(0.85, 0.62, 1.35);
  canopy.position.set(0, 0.72, 1.05);
  group.add(canopy);

  // Main wing, with red tips so the bank reads from behind.
  var wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 1.7), cream);
  wing.position.set(0, 0.05, 0.35);
  group.add(wing);
  [-1, 1].forEach(function (side) {
    var tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.7), red);
    tip.position.set(side * 4.35, 0.05, 0.35);
    group.add(tip);
  });
  // Tailplane and fin.
  var tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 1.05), cream);
  tailplane.position.set(0, 0.15, -3.9);
  group.add(tailplane);
  var fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 1.35), red);
  fin.position.set(0, 0.95, -3.95);
  group.add(fin);

  // Propeller: hub and two blades, spun by the flight code.
  var propeller = new THREE.Group();
  propeller.name = 'propeller';
  var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), dark);
  hub.rotation.x = Math.PI / 2;
  propeller.add(hub);
  var bladeGeo = new THREE.BoxGeometry(0.34, 3.4, 0.1);
  var blade1 = new THREE.Mesh(bladeGeo, dark);
  var blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  propeller.add(blade1);
  propeller.add(blade2);
  propeller.position.z = 3.8;
  group.add(propeller);

  // Fixed landing gear, so the plane reads parked on the runway.
  [-1, 1].forEach(function (side) {
    var strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 6), dark);
    strut.position.set(side * 0.85, -0.85, 0.9);
    group.add(strut);
    var wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.85, -1.35, 0.9);
    group.add(wheel);
  });

  // The plane flies nose-forward along +Z; the camera sits behind at -Z.
  return { group: group, propeller: propeller };
};
