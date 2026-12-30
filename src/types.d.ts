type Vec3 = [number, number, number];
type ColorValue = number | [number, number, number];

interface CarPreset {
  name: string;
  class: string;
  v: number;
  acc: number;
  grip: number;
  drift: number;
  paint: number;
  desc: string;
}

interface CoursePreset {
  name: string;
  code: string;
  desc: string;
  curve: number;
}

interface GameMode {
  name: string;
  desc: string;
}

interface GameConfig {
  car: number;
  paint: number[];
  stripe: number[];
  wing: boolean[];
  mode: number;
  course: number;
  cup: boolean;
  bends: number;
  terrain: number;
  mirror: boolean;
  flow: number;
  regions: boolean;
  steerCurve: number;
  vibrate: boolean;
  time: number;
  seed: string;
  length: number;
  difficulty: number;
  manual: boolean;
  assist: number;
  sensitivity: number;
  deadzone: number;
  volume: number;
  sound: boolean;
  camera: number;
  units: number;
  quality: number;
  shake: number;
  rain: boolean;
  auto: boolean;
  ghost: boolean;
  brakes: number;
  gearRatio: number;
  grip: number;
  keys: Record<string, string>;
  pad: Record<string, number>;
  touch: boolean;
}

interface Driver {
  s: number;
  x: number;
  v: number;
  lat: number;
  yaw: number;
  steer: number;
  spin: number;
  roll: number;
  pitch: number;
  drift: number;
  gear: number;
  rpm: number;
  shifting: number;
  charge: number;
  boosting: boolean;
  braking: boolean;
  burst: number;
  wall: number;
  id?: number;
  skill?: number;
  goal?: number;
  decide?: number;
  level?: number;
  hit?: number;
  lane?: number;
  passed?: boolean;
  touched?: boolean;
}

interface TrafficDriver extends Driver {
  id: number;
  hit: number;
  skill?: number;
  goal?: number;
  decide?: number;
  level?: number;
  lane?: number;
}

interface InputState {
  gas: number;
  brake: number;
  steer: number;
  drift: boolean;
  boost: boolean;
  back: boolean;
}

interface TrackFrame {
  x: number;
  h: number;
  bend: number;
  f: Vec3;
  u: Vec3;
  side: Vec3;
  s: number;
  at: (d?: number, y?: number) => Vec3;
}

type GhostSample = [number, number, number];
interface GhostRecord {
  data: GhostSample[];
  key: string;
}

interface BestRecord {
  value: number;
  car: number;
}

interface CupBase {
  course: number;
  seed: string;
  time: number;
}

interface CupStanding {
  name: string;
  id: number;
  pts: number;
  last: number;
}

interface CupState {
  base: CupBase;
  stage: number;
  standings: CupStanding[];
  posted: boolean;
}

type ReplayRow = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  boolean,
  boolean,
];
type ReplaySample = ReplayRow[];

interface ReplayCar extends Driver {
  id: number;
}

interface RaceSnapshot {
  player: Driver;
  traffic: TrafficDriver[];
  elapsed: number;
  done: boolean;
}
