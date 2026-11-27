// Skycrest Rings — tuning, the ring course and the look of the island.
// One namespace for the whole game: every source file adds its part to SKY.
var SKY = window.SKY || {};

SKY.Config = {
  name: 'Skycrest Rings',
  seed: 1337,

  // The island and the sea around it.
  islandRadius: 620,
  seaLevel: 0,
  runway: { x: 110, z: 0, length: 300, width: 24, height: 6 },

  // Arcade flight tuning.
  maxSpeed: 95,          // m/s at full throttle
  minSpeed: 22,          // below this the plane sinks
  cruiseThrottle: 0.55,
  throttleRate: 0.45,    // throttle units per second
  maxPitch: 0.45,        // radians, nose up/down
  maxRoll: 0.95,         // radians of bank
  turnFactor: 0.85,      // yaw rate per radian of bank
  boostMultiplier: 1.45,

  // Fuel: a sortie is a decision. Rings pay fuel back.
  fuelMax: 100,
  fuelDrainBase: 0.55,      // per second
  fuelDrainThrottle: 0.85,  // per second at full throttle
  fuelDrainBoost: 2.6,      // per second while boosting
  fuelPerRing: 14,

  // Rings and scoring.
  ringRadius: 13,
  ringScore: 100,
  lapBonus: 500,

  // The course: ten rings around the island, in flying order.
  // Each ring is flown from the one before it, so the course loops home.
  rings: [
    { x: 150,  y: 40,  z: -120 },
    { x: 330,  y: 65,  z: 80   },
    { x: 210,  y: 95,  z: 330  },
    { x: -90,  y: 75,  z: 390  },
    { x: -390, y: 105, z: 200  },
    { x: -430, y: 85,  z: -170 },
    { x: -190, y: 55,  z: -390 },
    { x: 60,   y: 115, z: -330 },
    { x: 370,  y: 50,  z: -250 },
    { x: 250,  y: 38,  z: -30  },
  ],

  // One sunny palette for the whole island, so terrain and sky read as one place.
  colours: {
    sky: 0x8ec3ea,
    skyTop: 0x3f8fd2,
    skyHorizon: 0xd8ecf7,
    fog: 0xbddcf2,
    sea: 0x2e7fb8,
    seaDeep: 0x1d5f8f,
    sand: 0xe8d49a,
    sandDry: 0xdcc382,
    grass: 0x6fae4e,
    grassDark: 0x4f8f3a,
    grassDry: 0x9dbb58,
    rock: 0x8a7d6b,
    runway: 0x3c4148,
    runwayMark: 0xf2f2e8,
    planeCream: 0xf5ead0,
    planeRed: 0xd43d2a,
    canopy: 0x22384f,
    ringNext: 0xffc93c,
    ringIdle: 0x37e0c8,
    cloud: 0xffffff,
  },
};
