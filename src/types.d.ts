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
  mass: number;
  wheelbase: number;
  track: number;
  bodyLength: number;
  bodyWidth: number;
  cgHeight: number;
  wheelRadius: number;
  yawInertia: number;
  peakTorque: number;
  idleRpm: number;
  redline: number;
  finalDrive: number;
  gearRatios: readonly number[];
  drive: 'rwd' | 'awd';
  steerAngle: number;
  brakeTorque: number;
  dragArea: number;
  downforceArea: number;
  springRate: number;
  damperRate: number;
}

type SurfaceKind = 'asphalt' | 'curb' | 'shoulder' | 'sand' | 'gravel' | 'snow';

interface SurfaceProperties {
  kind: SurfaceKind;
  friction: number;
  rollingResistance: number;
  roughness: number;
  height: number;
  supported: boolean;
}

interface WheelState {
  omega: number;
  rotation: number;
  suspension: number;
  suspensionVelocity: number;
  normalLoad: number;
  slipRatio: number;
  slipAngle: number;
  forceLong: number;
  forceLat: number;
  contact: boolean;
  surface: SurfaceKind;
}

interface VehicleDamage {
  body: number;
  front: number;
  rear: number;
  left: number;
  right: number;
  engine: number;
  steering: number;
  brakes: number;
  tires: [number, number, number, number];
  suspension: [number, number, number, number];
}

interface PhysicsAids {
  abs: boolean;
  traction: boolean;
  stability: boolean;
  highSpeedSteer: boolean;
  cornerBrake: boolean;
  wallAssist: boolean;
  steeringAssist: number;
  sensitivity: number;
  downforce: number;
}

interface PhysicsTelemetry {
  engineForce: number;
  brakeForce: number;
  longitudinalForce: number;
  lateralForce: number;
  normalLoad: number;
  combinedSlip: number;
}

interface CollisionEvent {
  a: Driver;
  b: Driver | null;
  kind: 'vehicle' | 'barrier';
  impulse: number;
  energy: number;
  closingSpeed: number;
  contactX: number;
  contactS: number;
  regionA: 'front' | 'rear' | 'left' | 'right';
  regionB?: 'front' | 'rear' | 'left' | 'right';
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
  abs: boolean;
  traction: boolean;
  stability: boolean;
  highSpeedSteer: boolean;
  cornerBrake: boolean;
  wallAssist: boolean;
  damage: number;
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
  yawRate: number;
  heave: number;
  heaveVelocity: number;
  accelerationLong: number;
  accelerationLat: number;
  engineRpm: number;
  car: number;
  pendingGear: number;
  collisionCooldown: number;
  stuckTime: number;
  reverseTime: number;
  wheels: [WheelState, WheelState, WheelState, WheelState];
  damage: VehicleDamage;
  drift: number;
  gear: number;
  rpm: number;
  shifting: number;
  charge: number;
  boosting: boolean;
  braking: boolean;
  burst: number;
  wall: number;
  previousS: number;
  previousX: number;
  previousYaw: number;
  id?: number;
  skill?: number;
  goal?: number;
  laneGoal?: number;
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
  pace?: number;
  skill?: number;
  goal?: number;
  decide?: number;
  level?: number;
  lane?: number;
  aggression: number;
  caution: number;
  consistency: number;
}

interface InputState {
  gas: number;
  brake: number;
  steer: number;
  drift: boolean;
  boost: boolean;
  back: boolean;
  reverse: boolean;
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
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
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
