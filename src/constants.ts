/**
 * Every colour, timing and tuning number lives here.
 * Colours are 0xRRGGBB. Times are seconds since the Start click.
 * NOTE: no reference picture was attached to the brief, so the room colours
 * are the palette from the brief. Swap values here if your picture differs.
 */

export const COLORS = {
  // ---- palette from the brief ----
  wallPanel: 0x8a6a45, // warm oak slats
  seat: 0xd9b27c, // light oak seats
  seatFrame: 0x3a3a3c, // dark grey frames
  carpet: 0x8c8c8e, // mid grey carpet
  offWhite: 0xf1efe9, // ceiling, screen, doors
  spotFixture: 0x111111, // black track spotlights
  concertBg: 0x0b1233, // deep navy / indigo
  beamBlue: 0x4a6dff,
  beamViolet: 0x7a4dff,
  beamHot: 0xdfe8ff, // beam hot-spots
  beamAmber: 0xffb347,
  djHair: 0xb5602f, // ginger-auburn hair and beard
  djJacket: 0x16181d,
  djHoodie: 0xf4f4f4,
  ledOrange: 0xff8a1f,
  ledBlue: 0x2f8bff,
  // ---- extra colours chosen for this build ----
  preShowBg: 0x05060a,
  outsideBackdrop: 0x7f8fb8,
  outsideGround: 0x1a1c22,
  doorGlass: 0x4a5a70,
  doorMetal: 0x9a9a9e,
  speaker: 0x25262b,
  deskWood: 0xb88b57,
  deskGear: 0x1b1c21,
  deskGearLight: 0x2d2f36,
  skin: 0xf0c8a0,
  skinShade: 0xd9a77f,
  trousers: 0x23252b,
  shoes: 0x0d0d10,
  carBody: 0xc9482c,
  carGlass: 0x1b2733,
  carInterior: 0x14161b,
  laptopLid: 0xbdbdc2,
  laptopGlow: 0xcfe0ff,
};

export const CONFETTI_COLORS = [0xc9482c, 0xe68a2e, 0xf2b632, 0x8b4a1f, 0xa33b20, 0x6b7a2a];

export const STUDENT_PALETTE = {
  shirts: [0x4a6dff, 0xe8e8ec, 0xc9482c, 0x2f8b6a, 0xe6b422, 0x6b4aa8, 0x2b2f3a, 0xd96aa0, 0x4fb3d9],
  hair: [0x1b1410, 0x3a2416, 0x6b4a2a, 0xc9a35a, 0x8a3b1e, 0x222226, 0xe8d9a8],
  skin: [0xf0c8a0, 0xd9a77f, 0xb07a52, 0x8a5a3a, 0x5e3a24],
  pants: [0x23252b, 0x34506e, 0x5a4a3a, 0x3a3a3c],
};

// ---------------------------------------------------------------- rendering
export const PIXEL_SIZE = 3; // size of one rendered "pixel" in capped device pixels. 1 = no pixelation
export const MAX_DPR = 1.5; // device pixel ratio cap
export const FOV = 70;
export const NEAR = 0.08;
export const FAR = 80;
/** Beam cones fade inside this range (metres from the camera) so the near plane never cuts a hard edge. */
export const BEAM_FADE = { inner: 0.3, outer: 1.75 } as const;
export const BLOOM = { strength: 0.95, radius: 0.55, threshold: 0.8 };

const params = new URLSearchParams(window.location.search);
export const DEBUG = params.has('debug');
const low = params.get('q') === 'low';
/** ?q=low -> chunkier pixels, no bloom, fewer beams, students and confetti. */
export const QUALITY = {
  name: low ? 'low' : 'high',
  pixelSize: low ? PIXEL_SIZE * 1.5 : PIXEL_SIZE,
  bloom: !low,
  beamScale: low ? 0.5 : 1,
  studentFill: low ? 0.5 : 0.86, // share of seats that are occupied
  confetti: low ? 90 : 260,
};

// ---------------------------------------------------------------- video / audio
export const MP4_URL = 'media/set.mp4'; // relative to the site root (public/media/set.mp4)
/** Playback begins here when the show starts. 0 plays set.mp4 from the first frame. */
export const MP4_START_OFFSET_SEC = 0;
/** Musical drop inside set.mp4. The show drop uses this, because playback starts with the clock. */
export const MP4_DROP_SEC = 18;
export const BPM = 128; // used when the analyser reads silence, and for "reduce flashing"
export const AUDIO = { master: 0.9, hum: 0.05, engine: 0.12 };

// ---------------------------------------------------------------- room geometry (metres)
export const ROOM = { halfW: 9, frontZ: -10, backZ: 8.5, height: 8 } as const;
export const DOORS = { cx: 6.5, halfW: 1.3, height: 3.6, openAngle: 1.75 } as const;
export const SCREEN = { w: 7.4, h: 4.1, y: 4.5 } as const;
export const TIERS = { rows: 8, firstZ: -1.5, depth: 1, step: 0.35, perSide: 7, aisle: 0.9, pitch: 0.95 } as const;
export const tierY = (r: number): number => (r + 1) * TIERS.step; // floor height of seat row r
export const rowZ = (r: number): number => TIERS.firstZ + r * TIERS.depth;
export const DESK = { x: -1.5, z: -6.2, djZ: -7.2 } as const;
/** Car route (x, z): drives in through the right-hand door, then along the front floor. */
export const CAR_PATH: [number, number][] = [
  [6.5, -19],
  [6.5, -11],
  [6.3, -7.9],
  [5.5, -5.9],
  [4.4, -5.1],
  [3.2, -5.0],
];
/** DJ walk: out of the car door, around the car, behind the lecturer's desk. */
export const DJ_PATH: [number, number][] = [
  [3.2, -4.5],
  [3.2, -3.6],
  [0.8, -3.6],
  [0.8, -7.2],
  [-1.5, -7.2],
];

// ---------------------------------------------------------------- camera
export const ENABLE_MOVEMENT = true; // false: look only, no walking
export const CAMERA = {
  start: [0, 4.7, 7.2] as const,
  yaw: 0,
  pitch: -0.12,
  maxYaw: 1.6, // used only while ENABLE_MOVEMENT is false
  minPitch: -1.05,
  maxPitch: 1.2,
  damping: 8,
  dragSens: 0.004,
  idleSec: 2.5, // auto-pan hints only kick in after this long without input
  autoRate: 1.6,
  eye: 1.55,
};
/** Front floor (z from ROOM.frontZ + frontInset to the first tier) plus the centre aisle. */
export const MOVEMENT = {
  speed: 3.6,
  playerR: 0.28,
  personR: 0.48,
  deskR: 0.72,
  deskOff: 0.95,
  carR: 1.05,
  carOff: 0.8,
  frontInset: 1,
  wall: 0.55,
  back: 0.45,
  aisleHalf: 0.4,
  heightDamp: 8,
  hintHold: 3.5,
  stick: 46,
} as const;

// ---------------------------------------------------------------- timeline (seconds)
export const TIMELINE = {
  duration: 30,
  titleIn: [0.3, 1.2],
  titleOut: [3.2, 4.0],
  car: { start: 4, stop: 9 },
  doors: [4, 5.2],
  carDoor: [9, 9.8],
  dj: { exit: 9.6, walkStart: 9.6, walkEnd: 13.6, equipment: 12.4 },
  look: { car: [4.8, 5.8] },
  lowerThird: [10.2, 14.4],
  countdown: 14, // shows 3, 2, 1 at 14, 15, 16
  ramp: 14, // lights start building
  drop: MP4_DROP_SEC,
  endCard: 30,
} as const;

// ---------------------------------------------------------------- lighting
export const ROOM_LIGHT = { dim: 0.5, tense: 0.2 }; // house-light level before the drop
export const LIGHT = {
  hemi: 2.0,
  hemiConcert: 0.35,
  key: 1.8,
  rim: 30,
  fill: 16,
  strobeBoost: 2.0,
  fogMax: 0.03,
  beamLength: 16,
  carSpot: 70,
};
/** Strobe bursts. Ignored while "reduce flashing" is ON (default). */
export const STROBE = { hz: 9, windows: [[21.5, 23], [25.5, 27]] } as const;
export const LASER = { count: 9, windows: [[20, 25.5], [27, 30]] } as const;
export const CROWD = { armsUpShare: 0.6, laptopShare: 0.28, bob: 0.07 };
export const CONFETTI = { start: 19, end: 30 };

/** Hotbar. Slot i shows ITEMS[i]. Raise `slots` and add a registry entry to grow it. */
export const INVENTORY = { slots: 1 } as const;

export interface InventoryItem {
  id: string;
  label: string;
  key: string;
}

export const ITEMS: readonly InventoryItem[] = [
  { id: 'confetti-gun', label: 'Confetti gun', key: '1' },
];

/**
 * Player confetti gun. The only dt-driven effect in the show.
 * poolLow / burstLow are used for ?q=low. viewX / viewY are fractions of the view.
 */
export const GUN = {
  unlockAt: 0,
  poolSize: 800,
  poolLow: 260,
  burstCount: 60,
  burstLow: 22,
  cooldown: 0.22,
  life: 2.15,
  lifeJitter: 0.22,
  speed: 8,
  speedJitter: 3.5,
  cone: 0.38,
  gravity: 11,
  drag: 0.9,
  groundDrag: 7,
  spin: 8,
  piece: 0.14,
  fade: 0.62,
  cheerRadius: 4.2,
  cheerTime: 0.8,
  dragPx: 8,
  dragMs: 280,
  popVoices: 3,
  popGain: 0.5,
  thumpGain: 0.62,
  viewZ: -0.52,
  viewX: 0.58,
  viewY: 0.66,
  modelScale: 0.36,
  slideRate: 11,
  recoil: 0.07,
  recoilPitch: 0.28,
  recoilRate: 16,
  sway: 0.012,
  swayHz: 1.5,
  glow: 0.7,
  glowRate: 22,
  body: 0x2c3038,
  barrel: 0xc9482c,
  accent: 0xf2b632,
  grip: 0x14161b,
  muzzle: 0xffd7a1,
  order: 20,
} as const;

/** Generic lecturer standing left of the desk. Pose numbers are radians or 0..1 blends. */
export const TEACHER = {
  x: -3.8,
  z: -6.6,
  yaw: 0,
  scale: 0.92,
  hair: 0x7a6a58,
  skin: 0xe4b898,
  skinShade: 0xc4926e,
  cardigan: 0x3a4d72,
  shirt: 0xf3f0e7,
  tie: 0x7c3034,
  trousers: 0x2a3144,
  shoes: 0x14161a,
  frame: 0x1a1a1e,
  lens: 0x9bb4cc,
  lensOpacity: 0.4,
  swayHz: 0.55,
  sway: 0.055,
  worryPitch: 0.22,
  worryArmX: -2.35,
  worryArmZ: -0.72,
  lookUp: 0.48,
  lookMax: 1.55,
  relief: 0.85,
  danceIn: 0.4,
  danceSway: 0.2,
  nod: 0.28,
  pump: 1.15,
} as const;

/**
 * Fictional "AFIB" chart drawn on the screen until the drop.
 * The shape is fixed to the timeline: it falls from t = 0, sits on the bottom
 * at TIMELINE.car.stop, rises from TIMELINE.dj.exit, and is exactly 1 (the top
 * of the plot) at TIMELINE.drop. Change TIMELINE to move those moments.
 * start/low/high are the open level (0..1) and the price labels at bottom and top.
 */
export const MARKET = {
  w: 512,
  h: 288,
  start: 0.58,
  low: 96,
  high: 242,
  noise: 0.04,
  noiseHz: 2.4,
  noiseClear: 0.7,
  seed: 17,
  hz: 12,
  hzLow: 4,
  step: 0.05,
  stepLow: 0.16,
  screen: 0.96,
  athIn: 0.9,
  bump: 0.38,
  bumpSoft: 0.12,
  bumpIn: 0.45,
  bumpOut: 0.6,
  bumpOutSoft: 1.1,
  bg: 0x07101c,
  grid: 0x243456,
  red: 0xff3b3b,
  green: 0x2ee56a,
  text: 0xf4f7ff,
  ath: 0xffd56a,
} as const;
