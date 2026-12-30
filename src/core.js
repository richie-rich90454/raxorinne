'use strict';
const PI = Math.PI, TAU = 2 * PI,
      {cos, sin, abs, hypot, sqrt, min, max, floor, pow, exp, round, atan2, atan, tan} = Math;
const clamp = (x, lo = 0, hi = 1) => max(lo, min(x, hi)), mix = (a, b, t) => a + (b - a) * t;
const damp = (a, b, rate, t) => mix(a, b, 1 - exp(-rate * t));
const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
const wrap = (i, n) => (i % n + n) % n;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, v) => [a[0] * v, a[1] * v, a[2] * v];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / (hypot(...a) || 1)), blend = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
const rgb = c => typeof c === 'number' ? [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255] : c;
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function random(seed) { return () => hash(seed += 0x9e3779b9) }
function codeSeed(s) {
  let a = 1779033703;
  for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 3432918353);
  return a >>> 0
}
const up = [0, 1, 0], right = [1, 0, 0], front = [0, 0, 1], zero = [0, 0, 0];
const clock = t => floor(t / 60) + ':' + String(floor(t % 60)).padStart(2, '0') + '.' +
    String(floor(t * 1000) % 1000).padStart(3, '0');
const km = t => (t / 1000).toFixed(2) + ' km';
const cars = [
  {
    name: 'Veloce R',
    class: 'GT',
    v: 85,
    acc: 13.8,
    grip: 1,
    drift: 1,
    paint: 0xffae00,
    desc: 'Balanced mid-engine V8. Quick off the line and stable through long bends.'
  },
  {
    name: 'Kestrel 90',
    class: 'RS',
    v: 78,
    acc: 15.7,
    grip: 1.16,
    drift: 1.32,
    paint: 0xf23550,
    desc: 'Short wheelbase, fast turn-in and a lively rear axle. Built for linking slides.'
  },
  {
    name: 'Arden LM',
    class: 'LM',
    v: 95,
    acc: 12.4,
    grip: .93,
    drift: .84,
    paint: 0x16d8d3,
    desc: 'Long gearing and a low roofline. Carry speed through corners to make the most of the straights.'
  }
];
const courses = [
  {
    name: 'Azure Coast',
    code: 'RIVIERA',
    desc: 'Fast sweepers, cliffside villas and the red spans of Pelican Bay.',
    curve: 1
  },
  {
    name: 'Copper Mesa',
    code: 'REDROCK',
    desc: 'Long sightlines between sandstone stacks. Watch for tight turns after the wind farm.',
    curve: 1.23
  },
  {
    name: 'Alpine Pass',
    code: 'GLACIER',
    desc: 'Steep climbs through the pine forest and quick transitions above the lake.',
    curve: 1.44
  }
];
const modes = [
  {name: 'Sprint', desc: 'Beat seven rivals to the finish. Tuck in behind a car to refill boost.'}, {
    name: 'Time trial',
    desc: 'Set your fastest time. Your local best returns as a ghost on the same course.'
  },
  {
    name: 'Drift',
    desc: 'Hold a slide to build a combo. Link corners and straighten up to bank your points.'
  },
  {
    name: 'Endless',
    desc: 'Weave through traffic on an open road. Chain clean passes and go as far as you like.'
  }
];
const lights = ['Daylight', 'Sunset', 'Midnight'], lengths = [2400, 4800, 9600, 19200];
const defaults = {
  car: 0,
  paint: cars.map(c => c.paint),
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
  seed: 'RIVIERA',
  length: 1,
  difficulty: 1,
  manual: false,
  assist: 65,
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
  touch: false
};
const fresh = () => JSON.parse(JSON.stringify(defaults));
function read(k, f) {
  try {
    return JSON.parse(localStorage.getItem('switchtide.1.' + k)) ?? f
  } catch {
    return f
  }
}
function save(k, v) {
  try {
    localStorage.setItem('switchtide.1.' + k, JSON.stringify(v));
    return true
  } catch {
    return false
  }
}
let cfg = Object.assign(fresh(), read('settings', {}));
cfg.seed = String(cfg.seed).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'RIVIERA';
function storeSettings() { save('settings', cup ? {...cfg, ...cup.base} : cfg) }
function courseID() {
  return [
    cfg.course, cfg.seed, cfg.time, +cfg.rain, cfg.mode, cfg.mode === 3 ? 0 : cfg.length,
    cfg.mode === 0 ? cfg.difficulty : 0, cfg.bends, cfg.terrain, +cfg.mirror,
    cfg.mode === 3 ? cfg.flow + 3 * Number(cfg.regions) : 0
  ].join('-')
}
function bestKey() { return 'best.' + courseID() }
function roadNoise(x, seed) {
  const i = floor(x), a = hash(seed + i), b = hash(seed + i + 1);
  return mix(a, b, (1 - cos(PI * (x - i))) * .5) * 2 - 1
}
// Road distance is the course coordinate. Segment frames also carry slope and bank.
class Road {
  constructor(o) {
    this.kind = o.course;
    this.seed = codeSeed(o.seed) + o.course * 12239;
    this.scale = courses[o.course].curve * [.76, 1, 1.107][o.bends];
    this.altitude = [.38, 1, 1.26][o.terrain];
    this.sign = o.mirror ? -1 : 1;
    this.tour = o.regions && o.mode === 3;
    this.r = random(this.seed);
    this.phi = Array.from({length: 5}, () => this.r() * TAU);
    this.end = o.mode === 3 ? Infinity : lengths[o.length];
  }
  x(s) {
    const [a, b, c, d] = this.phi, t = s * this.scale;
    const start = smooth((s - 52) / 168);
    return this.sign *
        mix(-14 * (1 - cos(s / 71)),
            51 * sin(t / 126 + a) + 17 * sin(t / 63 + b) + 6.8 * sin(t / 35 + c) +
                22 * roadNoise(t / 182, this.seed + 5) + 7 * cos(t / 48 + d),
            start)
  }
  y(s) {
    const [a, b, c] = this.phi;
    let h = 18 +
        this.altitude *
            (-2.2 * sin(s / 77) +
             smooth((s - 35) / 235) * (this.kind === 2 ? 1.55 : 1) *
                 (6.5 * sin(s / 141 + a) + 2.2 * sin(s / 63 + b) +
                  2.4 * roadNoise(s / 260, this.seed + 178)))
    return 4 + Math.log1p(exp(h - 4))
  }
  region(s) { return this.tour ? (this.kind + max(0, floor((s + 48) / 2304))) % 3 : this.kind }
  frame(s) {
    const x = this.x(s), h = this.y(s), l = this.x(s - 2), r = this.x(s + 2), slope = (r - l) * .25;
    const bend = (r + l - 2 * x) * .25 / pow(1 + slope * slope, 1.5);
    const f = norm([slope, (this.y(s + 2) - this.y(s - 2)) * .25, 1]);
    const bank = clamp(-bend * 7, -.075, .075);
    const side = norm([1, bank * hypot(1, slope), -slope]), u = norm(cross(f, side));
    return {
      x, h, bend, f, u, side, s,
          at: (
              d = 0,
              y = 0) => [x + side[0] * d + u[0] * y, h + side[1] * d + u[1] * y, s + side[2] * d + u[2] * y]
    }
  }
  // Alternating gate colors reward either an immediate surge or stored energy.
  gate(i) { return this.sign * (hash(this.seed + i * 727) < .5 ? -1 : 1) }
  gateAt(i) { return 384 + i * 576 }
}
let road = new Road(cfg);
