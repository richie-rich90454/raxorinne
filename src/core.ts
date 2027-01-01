'use strict';
const PI = Math.PI,
  TAU = 2 * PI,
  { cos, sin, abs, hypot, sqrt, min, max, floor, pow, exp, round, atan2, atan, tan } = Math;
const clamp = (x: number, lo = 0, hi = 1): number => max(lo, min(x, hi)),
  mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const damp = (a: number, b: number, rate: number, t: number): number =>
  mix(a, b, 1 - exp(-rate * t));
const smooth = (t: number): number => ((t = clamp(t)), t * t * (3 - 2 * t));
const wrap = (i: number, n: number): number => ((i % n) + n) % n;
function createWheelState(normalLoad = 0, contact = false): WheelState {
  return {
    omega: 0,
    rotation: 0,
    suspension: 0,
    suspensionVelocity: 0,
    normalLoad,
    slipRatio: 0,
    slipAngle: 0,
    forceLong: 0,
    forceLat: 0,
    contact,
    surface: 'asphalt',
  };
}
function createVehicleDamage(): VehicleDamage {
  return {
    body: 0,
    front: 0,
    rear: 0,
    left: 0,
    right: 0,
    engine: 0,
    steering: 0,
    brakes: 0,
    tires: [0, 0, 0, 0],
    suspension: [0, 0, 0, 0],
  };
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, v: number): Vec3 => [a[0] * v, a[1] * v, a[2] * v];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3): Vec3 => mul(a, 1 / (hypot(...a) || 1)),
  blend = (a: Vec3, b: Vec3, t: number): Vec3 => add(mul(a, 1 - t), mul(b, t));
const rgb = (c: ColorValue): Vec3 =>
  typeof c === 'number' ? [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255] : c;
function hash(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function random(seed: number): () => number {
  return () => hash((seed += 0x9e3779b9));
}
function codeSeed(s: string): number {
  let a = 1779033703;
  for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 3432918353);
  return a >>> 0;
}
const up: Vec3 = [0, 1, 0],
  right: Vec3 = [1, 0, 0],
  front: Vec3 = [0, 0, 1],
  zero: Vec3 = [0, 0, 0];
const clock = (t: number): string =>
  floor(t / 60) +
  ':' +
  String(floor(t % 60)).padStart(2, '0') +
  '.' +
  String(floor(t * 1000) % 1000).padStart(3, '0');
const km = (t: number): string => (t / 1000).toFixed(2) + ' km';
const cars: readonly [CarPreset, CarPreset, CarPreset] = [
  {
    name: 'Veloce R',
    class: 'GT',
    v: 85,
    acc: 13.8,
    grip: 1.14,
    drift: 1,
    paint: 0xffae00,
    desc: 'Balanced mid-engine V8. Quick off the line and stable through long bends.',
    mass: 1795,
    wheelbase: 2.78,
    track: 1.62,
    bodyLength: 4.56,
    bodyWidth: 2.18,
    cgHeight: 0.52,
    wheelRadius: 0.385,
    yawInertia: 3250,
    peakTorque: 650,
    idleRpm: 850,
    redline: 7800,
    finalDrive: 3.55,
    gearRatios: [3.18, 2.24, 1.68, 1.32, 1.05, 0.84],
    drive: 'rwd',
    steerAngle: 0.48,
    brakeTorque: 897,
    dragArea: 0.82,
    downforceArea: 0.58,
    springRate: 44_200,
    damperRate: 5_460,
  },
  {
    name: 'Kestrel 90',
    class: 'RS',
    v: 78,
    acc: 15.7,
    grip: 1.3,
    drift: 1.32,
    paint: 0xf23550,
    desc: 'Short wheelbase, fast turn-in and a lively rear axle. Built for linking slides.',
    mass: 1664,
    wheelbase: 2.54,
    track: 1.58,
    bodyLength: 4.34,
    bodyWidth: 2.16,
    cgHeight: 0.55,
    wheelRadius: 0.385,
    yawInertia: 2850,
    peakTorque: 694,
    idleRpm: 900,
    redline: 8200,
    finalDrive: 3.72,
    gearRatios: [3.31, 2.29, 1.72, 1.36, 1.09, 0.88],
    drive: 'rwd',
    steerAngle: 0.51,
    brakeTorque: 845,
    dragArea: 0.76,
    downforceArea: 0.45,
    springRate: 40_300,
    damperRate: 5_005,
  },
  {
    name: 'Arden LM',
    class: 'LM',
    v: 95,
    acc: 12.4,
    grip: 1.08,
    drift: 0.84,
    paint: 0x16d8d3,
    desc: 'Long gearing and a low roofline. Carry speed through corners to make the most of the straights.',
    mass: 1313,
    wheelbase: 3.0,
    track: 1.69,
    bodyLength: 4.86,
    bodyWidth: 2.16,
    cgHeight: 0.44,
    wheelRadius: 0.36,
    yawInertia: 2350,
    peakTorque: 681,
    idleRpm: 870,
    redline: 7600,
    finalDrive: 3.48,
    gearRatios: [3.05, 2.11, 1.59, 1.28, 1.02, 0.82],
    drive: 'awd',
    steerAngle: 0.46,
    brakeTorque: 806,
    dragArea: 0.72,
    downforceArea: 0.94,
    springRate: 36_400,
    damperRate: 4_550,
  },
];
const courses: readonly [CoursePreset, CoursePreset, CoursePreset] = [
  {
    name: 'Azure Coast',
    code: 'RIVIERA',
    desc: 'Fast sweepers, cliffside villas and the red spans of Pelican Bay.',
    curve: 1,
  },
  {
    name: 'Copper Mesa',
    code: 'REDROCK',
    desc: 'Long sightlines between sandstone stacks. Watch for tight turns after the wind farm.',
    curve: 1.23,
  },
  {
    name: 'Alpine Pass',
    code: 'GLACIER',
    desc: 'Steep climbs through the pine forest and quick transitions above the lake.',
    curve: 1.44,
  },
];
const modes: readonly [GameMode, GameMode, GameMode, GameMode] = [
  {
    name: 'Sprint',
    desc: 'Beat seven rivals to the finish. Tuck in behind a car to refill boost.',
  },
  {
    name: 'Time trial',
    desc: 'Set your fastest time. Your local best returns as a ghost on the same course.',
  },
  {
    name: 'Drift',
    desc: 'Hold a slide to build a combo. Link corners and straighten up to bank your points.',
  },
  {
    name: 'Endless',
    desc: 'Weave through traffic on an open road. Chain clean passes and go as far as you like.',
  },
];
const lights: readonly [string, string, string] = ['Daylight', 'Sunset', 'Midnight'];
const lengths: readonly [number, number, number, number] = [2400, 4800, 9600, 19200];
const trackProfile = {
  asphaltEdge: 7.96,
  curbCenter: 8.46,
  curbHalfWidth: 0.29,
  shoulderCenter: 8.9,
  shoulderHalfWidth: 0.2,
  shoulderEdge: 9.1,
  barrier: 9.14,
};
const defaults: GameConfig = {
  car: 0,
  paint: cars.map((c) => c.paint),
  stripe: [0, 1, 2],
  wing: [true, true, true],
  mode: 0,
  course: 0,
  cup: false,
  bends: 1,
  terrain: 1,
  mirror: false,
  flow: 1,
  regions: true,
  steerCurve: 1,
  vibrate: true,
  time: 0,
  seed: 'RAXORINNE',
  length: 1,
  difficulty: 1,
  manual: false,
  assist: 65,
  abs: true,
  traction: true,
  stability: true,
  highSpeedSteer: true,
  cornerBrake: true,
  wallAssist: true,
  damage: 35,
  sensitivity: 50,
  deadzone: 12,
  volume: 55,
  sound: true,
  camera: 0,
  units: 0,
  quality: 1,
  shake: 30,
  rain: false,
  auto: false,
  ghost: true,
  brakes: 60,
  gearRatio: 50,
  grip: 50,
  keys: {},
  pad: {},
  touch: false,
};
const fresh = (): GameConfig => ({
  ...defaults,
  paint: [...defaults.paint],
  stripe: [...defaults.stripe],
  wing: [...defaults.wing],
  keys: { ...defaults.keys },
  pad: { ...defaults.pad },
});
const storageNamespace = 'raxorinne.1.';
const legacyStorageNamespace = 'switchtide.1.';

interface StoredValue {
  raw: string;
  legacy: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumberArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'number' && Number.isFinite(item))
  );
}

function isBooleanArray(value: unknown): value is boolean[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'boolean');
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'string');
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === 'number' && Number.isFinite(item))
  );
}

function isNumberInRange(
  value: unknown,
  minimum: number,
  maximum: number,
  integer = false,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum &&
    (!integer || Number.isInteger(value))
  );
}

function isGameConfigPatch(value: unknown): value is Partial<GameConfig> {
  if (!isRecord(value)) return false;
  for (const [key, item] of Object.entries(value)) {
    switch (key) {
      case 'car':
        if (!isNumberInRange(item, 0, cars.length - 1, true)) return false;
        break;
      case 'mode':
        if (!isNumberInRange(item, 0, modes.length - 1, true)) return false;
        break;
      case 'course':
        if (!isNumberInRange(item, 0, courses.length - 1, true)) return false;
        break;
      case 'bends':
      case 'terrain':
      case 'flow':
      case 'steerCurve':
      case 'time':
      case 'difficulty':
        if (!isNumberInRange(item, 0, 2, true)) return false;
        break;
      case 'length':
        if (!isNumberInRange(item, 0, lengths.length - 1, true)) return false;
        break;
      case 'camera':
        if (!isNumberInRange(item, 0, 3, true)) return false;
        break;
      case 'units':
        if (!isNumberInRange(item, 0, 1, true)) return false;
        break;
      case 'quality':
        if (!isNumberInRange(item, 0, 2, true)) return false;
        break;
      case 'assist':
      case 'damage':
      case 'sensitivity':
      case 'volume':
      case 'shake':
      case 'brakes':
      case 'gearRatio':
      case 'grip':
        if (!isNumberInRange(item, 0, 100)) return false;
        break;
      case 'deadzone':
        if (!isNumberInRange(item, 0, 40)) return false;
        break;
      case 'paint':
        if (
          !isNumberArray(item) ||
          item.length !== cars.length ||
          item.some((paint) => !isNumberInRange(paint, 0, 0xffffff, true))
        )
          return false;
        break;
      case 'stripe':
        if (
          !isNumberArray(item) ||
          item.length !== cars.length ||
          item.some((stripe) => !isNumberInRange(stripe, 0, 2, true))
        )
          return false;
        break;
      case 'wing':
        if (!isBooleanArray(item) || item.length !== cars.length) return false;
        break;
      case 'cup':
      case 'mirror':
      case 'regions':
      case 'vibrate':
      case 'manual':
      case 'abs':
      case 'traction':
      case 'stability':
      case 'highSpeedSteer':
      case 'cornerBrake':
      case 'wallAssist':
      case 'sound':
      case 'rain':
      case 'auto':
      case 'ghost':
      case 'touch':
        if (typeof item !== 'boolean') return false;
        break;
      case 'seed':
        if (typeof item !== 'string') return false;
        break;
      case 'keys':
        if (!isStringRecord(item)) return false;
        break;
      case 'pad':
        if (!isNumberRecord(item)) return false;
        break;
      default:
        return false;
    }
  }
  return true;
}

function isBestRecord(value: unknown): value is BestRecord {
  return (
    isRecord(value) &&
    typeof value.value === 'number' &&
    Number.isFinite(value.value) &&
    typeof value.car === 'number' &&
    Number.isFinite(value.car)
  );
}

function isGhostRecord(value: unknown): value is GhostRecord {
  return (
    isRecord(value) &&
    typeof value.key === 'string' &&
    Array.isArray(value.data) &&
    value.data.every(
      (sample) =>
        Array.isArray(sample) &&
        sample.length === 3 &&
        sample.every((part) => typeof part === 'number' && Number.isFinite(part)),
    )
  );
}

function storedValue(key: string): StoredValue | null {
  try {
    const current = localStorage.getItem(storageNamespace + key);
    if (current !== null) return { raw: current, legacy: false };
    const legacy = localStorage.getItem(legacyStorageNamespace + key);
    return legacy === null ? null : { raw: legacy, legacy: true };
  } catch {
    return null;
  }
}

function copyLegacyValue(key: string, stored: StoredValue): void {
  if (!stored.legacy) return;
  try {
    localStorage.setItem(storageNamespace + key, stored.raw);
  } catch {
    // Reading the legacy value still works when storage is full or unavailable for writes.
  }
}

function read(key: 'settings', fallback: Partial<GameConfig>): Partial<GameConfig>;
function read(key: 'ghost', fallback: GhostRecord | null): GhostRecord | null;
function read(key: `best.${string}`, fallback: BestRecord | null): BestRecord | null;
function read(key: `cup.${string}`, fallback: number): number;
function read(
  key: string,
  fallback: Partial<GameConfig> | GhostRecord | BestRecord | number | null,
): Partial<GameConfig> | GhostRecord | BestRecord | number | null {
  const stored = storedValue(key);
  if (!stored) return fallback;
  try {
    const value: unknown = JSON.parse(stored.raw);
    if (key === 'settings' && isGameConfigPatch(value)) {
      copyLegacyValue(key, stored);
      return value;
    }
    if (key === 'ghost' && isGhostRecord(value)) {
      copyLegacyValue(key, stored);
      return value;
    }
    if (key.startsWith('best.') && isBestRecord(value)) {
      copyLegacyValue(key, stored);
      return value;
    }
    if (key.startsWith('cup.') && typeof value === 'number' && Number.isFinite(value)) {
      copyLegacyValue(key, stored);
      return value;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): boolean {
  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) return false;
    localStorage.setItem(storageNamespace + key, serialized);
    return true;
  } catch {
    return false;
  }
}
// eslint-disable-next-line prefer-const -- the simulation test harness resets this global between cases.
let cfg: GameConfig = Object.assign(fresh(), read('settings', {}));
cfg.damage = clamp(cfg.damage, 0, 100);
cfg.seed =
  String(cfg.seed)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16) || 'RAXORINNE';
function storeSettings(): void {
  save('settings', cup ? { ...cfg, ...cup.base } : cfg);
}
function courseID(): string {
  return [
    cfg.course,
    cfg.seed,
    cfg.time,
    +cfg.rain,
    cfg.mode,
    cfg.mode === 3 ? 0 : cfg.length,
    cfg.mode === 0 ? cfg.difficulty : 0,
    cfg.bends,
    cfg.terrain,
    +cfg.mirror,
    cfg.mode === 3 ? cfg.flow + 3 * Number(cfg.regions) : 0,
  ].join('-');
}
function bestKey(): `best.${string}` {
  return `best.${courseID()}`;
}
function roadNoise(x: number, seed: number): number {
  const i = floor(x),
    a = hash(seed + i),
    b = hash(seed + i + 1);
  return mix(a, b, (1 - cos(PI * (x - i))) * 0.5) * 2 - 1;
}
// Road distance is the course coordinate. Segment frames also carry slope and bank.
class Road {
  kind: number;
  seed: number;
  scale: number;
  altitude: number;
  sign: number;
  tour: boolean;
  rain: boolean;
  r: () => number;
  phi: [number, number, number, number, number];
  end: number;

  constructor(o: GameConfig) {
    this.kind = o.course;
    this.seed = codeSeed(o.seed) + o.course * 12239;
    this.scale = itemAt(courses, o.course).curve * itemAt([0.76, 1, 1.107], o.bends);
    this.altitude = itemAt([0.38, 1, 1.26], o.terrain);
    this.sign = o.mirror ? -1 : 1;
    this.tour = o.regions && o.mode === 3;
    this.rain = o.rain;
    this.r = random(this.seed);
    this.phi = [this.r() * TAU, this.r() * TAU, this.r() * TAU, this.r() * TAU, this.r() * TAU];
    this.end = o.mode === 3 ? Infinity : itemAt(lengths, o.length);
  }
  x(s: number): number {
    const [a, b, c, d] = this.phi,
      t = s * this.scale;
    const start = smooth((s - 52) / 168);
    return (
      this.sign *
      mix(
        -14 * (1 - cos(s / 71)),
        51 * sin(t / 126 + a) +
          17 * sin(t / 63 + b) +
          6.8 * sin(t / 35 + c) +
          22 * roadNoise(t / 182, this.seed + 5) +
          7 * cos(t / 48 + d),
        start,
      )
    );
  }
  y(s: number): number {
    const [a, b] = this.phi;
    const h =
      18 +
      this.altitude *
        (-2.2 * sin(s / 77) +
          smooth((s - 35) / 235) *
            (this.kind === 2 ? 1.55 : 1) *
            (6.5 * sin(s / 141 + a) +
              2.2 * sin(s / 63 + b) +
              2.4 * roadNoise(s / 260, this.seed + 178)));
    return 4 + Math.log1p(exp(h - 4));
  }
  region(s: number): number {
    return this.tour ? (this.kind + max(0, floor((s + 48) / 2304))) % 3 : this.kind;
  }
  frame(s: number): TrackFrame {
    const x = this.x(s),
      h = this.y(s),
      l = this.x(s - 2),
      r = this.x(s + 2),
      slope = (r - l) * 0.25;
    const bend = ((r + l - 2 * x) * 0.25) / pow(1 + slope * slope, 1.5);
    const f = norm([slope, (this.y(s + 2) - this.y(s - 2)) * 0.25, 1]);
    const bank = clamp(-bend * 7, -0.075, 0.075);
    const side = norm([1, bank * hypot(1, slope), -slope]),
      u = norm(cross(f, side));
    return {
      x,
      h,
      bend,
      f,
      u,
      side,
      s,
      at: (d = 0, y = 0) => [
        x + side[0] * d + u[0] * y,
        h + side[1] * d + u[1] * y,
        s + side[2] * d + u[2] * y,
      ],
    };
  }
  surfaceAt(s: number, lateral: number): SurfaceProperties {
    const distance = abs(lateral),
      wet = this.rain ? 0.72 : 1,
      roughnessNoise = roadNoise(s * 0.14, this.seed + 991),
      curbStart = trackProfile.curbCenter - trackProfile.curbHalfWidth,
      curbEnd = trackProfile.curbCenter + trackProfile.curbHalfWidth,
      shoulderStart = trackProfile.shoulderCenter - trackProfile.shoulderHalfWidth,
      curbBlend = smooth((distance - curbStart + 0.08) / 0.16),
      shoulderBlend = smooth((distance - shoulderStart + 0.08) / 0.16),
      offroadBlend = smooth((distance - trackProfile.shoulderEdge + 0.1) / 0.1),
      curbRaw = curbBlend * (1 - smooth((distance - curbEnd + 0.08) / 0.16)),
      shoulderRaw = shoulderBlend * (1 - offroadBlend),
      offroadRaw = offroadBlend;
    const region = this.region(s),
      kind = itemAt(['sand', 'gravel', 'snow'] as const, region),
      offroadFriction = itemAt([0.46, 0.58, 0.42] as const, region) * (this.rain ? 0.84 : 1),
      offroadResistance = itemAt([0.072, 0.058, 0.082] as const, region),
      asphaltRaw = max(0, 1 - curbRaw - shoulderRaw - offroadRaw),
      weightSum = asphaltRaw + curbRaw + shoulderRaw + offroadRaw || 1,
      asphaltWeight = asphaltRaw / weightSum,
      curbWeight = curbRaw / weightSum,
      shoulderWeight = shoulderRaw / weightSum,
      offroadWeight = offroadRaw / weightSum,
      friction =
        1.08 * wet * asphaltWeight +
        0.82 * wet * curbWeight +
        0.66 * wet * shoulderWeight +
        offroadFriction * offroadWeight,
      rollingResistance =
        0.012 * asphaltWeight +
        0.026 * curbWeight +
        0.047 * shoulderWeight +
        offroadResistance * offroadWeight,
      roughness =
        0.008 * asphaltWeight + 0.075 * curbWeight + 0.045 * shoulderWeight + 0.19 * offroadWeight,
      curbHeight = 0.022 * curbBlend * (1 - smooth((distance - curbEnd + 0.08) / 0.16)),
      shoulderHeight = 0.015 * smooth((distance - curbEnd + 0.08) / 0.16) * (1 - offroadBlend),
      transitionHeight =
        curbHeight + shoulderHeight + roughnessNoise * 0.004 * (curbWeight + shoulderWeight);
    if (distance < curbStart)
      return {
        kind: 'asphalt',
        friction,
        rollingResistance,
        roughness,
        height: transitionHeight,
        supported: true,
      };
    if (distance < curbEnd)
      return {
        kind: 'curb',
        friction,
        rollingResistance,
        roughness,
        height: transitionHeight,
        supported: true,
      };
    if (distance <= trackProfile.shoulderEdge)
      return {
        kind: 'shoulder',
        friction,
        rollingResistance,
        roughness,
        height: transitionHeight,
        supported: true,
      };
    return {
      kind,
      friction: offroadFriction,
      rollingResistance: offroadResistance,
      roughness: 0.19,
      height: roughnessNoise * 0.018 * smooth((distance - trackProfile.shoulderEdge) / 0.2),
      supported: true,
    };
  }
  // Alternating gate colors reward either an immediate surge or stored energy.
  gate(i: number): number {
    return this.sign * (hash(this.seed + i * 727) < 0.5 ? -1 : 1);
  }
  gateAt(i: number): number {
    return 384 + i * 576;
  }
}
function itemAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`No item at index ${index}`);
  return item;
}
// eslint-disable-next-line prefer-const -- resetWorld in world.ts replaces the current course.
let road: Road = new Road(cfg);
