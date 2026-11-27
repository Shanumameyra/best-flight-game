// Every tuning number and colour for Cloudharbour Island Ring Rally, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
// Distances are feet, speeds are feet per second internally (the HUD shows knots).

export const FIELD = { width: 1280, height: 720, horizonY: 296, planeScreenX: 640, planeScreenY: 468 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Perspective focal length: screen scale for a point is FOCAL / distanceAhead. */
export const FOCAL = 1500;

/** Lateral world bounds (feet either side of the course centreline). */
export const LATERAL_LIMIT = 1700;

/** Altitude band (feet). Flying below 40 ft over open sea is a splash. */
export const ALTITUDE = { min: 0, max: 1500, seaDanger: 40, cruise: 620 };

export const PLANE = {
  lateralSpeed: 1150,
  climbRate: 380,
  descendRate: 420,
  turnRateDeg: 16,
  invulnerable: 1.6,
  hull: 3,
};

/** Throttle: Q/E (or , .) trim it; Shift is full boost. Speed = BASE + RANGE * throttle. */
export const THROTTLE = { min: 0.45, max: 1.0, start: 0.78, baseSpeed: 430, rangeSpeed: 520, boostSpeed: 1080 };

export const FUEL = { max: 100, drainPerSecond: 1.05, boostDrainPerSecond: 2.6, ringBonus: 14, lowWarning: 25 };

export const RING = { count: 12, spacing: 1450, firstZ: 1700, radiusLeg1: 300, radiusLeg2: 240, points: 100 };

export const LEGS = [
  { name: 'LEG 1 — HARBOUR RINGS', rings: 6, balloons: 5, storms: 0 },
  { name: 'LEG 2 — VOLCANO PASS', rings: 6, balloons: 9, storms: 4 },
  { name: 'LEG 3 — RUNWAY LANDING', rings: 0, balloons: 2, storms: 1 },
];

export const RUNWAY = { width: 300, length: 2600, alignLimit: 230, maxLandSpeed: 980, maxSinkRate: 150 };

export const SCORE = { distancePerFoot: 0.02, landingBase: 500, landingFuelBonus: 5, landingHullBonus: 200 };

/** Seconds of play per difficulty step; ring spacing and obstacle speed grow with it. */
export const LEVEL = { seconds: 25, max: 6 };

export const PALETTE = {
  skyTop: '#1c3f7d',
  skyMid: '#5f8fd0',
  skyHorizon: '#ffd9a0',
  sunCore: '#fff3c4',
  sunGlow: '#ffb347',
  seaDeep: '#0d4d6e',
  seaNear: '#1b7a9e',
  seaGlitter: '#ffe9a8',
  islandSand: '#e8d29a',
  islandGreen: '#3f9e57',
  islandDark: '#2a7a40',
  mountainRock: '#6b5a6e',
  mountainSnow: '#f4f6f8',
  volcanoRock: '#4a3a44',
  volcanoGlow: '#ff6a2a',
  ringGold: '#ffd94d',
  ringGlow: '#ff9d00',
  ringNext: '#ffe066',
  balloonRed: '#e5534b',
  balloonBlue: '#4fc3f7',
  storm: '#3a3f4d',
  cloud: '#ffffff',
  planeBody: '#f2f5f7',
  planeAccent: '#e84a3a',
  planeWing: '#dfe7ee',
  panel: '#101623',
  panelEdge: '#2c3a52',
  hudText: '#eef4ff',
  hudAmber: '#ffb347',
  hudGreen: '#7dff9a',
  hudRed: '#ff5a4d',
  muted: '#9fb2cc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'cloudharbour.best';
