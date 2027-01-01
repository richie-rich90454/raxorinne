const physicsGravity = 9.81;
const physicsAirDensity = 1.225;
const physicsWheelInertia = 1.35;
const physicsPi2 = Math.PI * 2;
const physicsFixedMaxStep = 1 / 120;
const physicsHeaveDampingRate = 6;
const physicsTireCompoundGrip = 1.9;
const physicsEngineTorqueCalibration = 1.35;
const physicsReverseTorqueMultiplier = 1.4;
const physicsTractionSlipStart = 0.25;
const physicsTractionSlipFalloff = 0.8;
const physicsProtectedContactResponse = 0.04;
const physicsRivalContactResponse = 1.6;
const physicsProtectedContactDamageScale = 0.04;
const physicsSideslipLimit = 0.16;
const physicsDriftSideslipLimit = 0.34;
const physicsDriftStabilitySideslip = 0.3;
const physicsMinYawRate = 0.15;
const physicsMaxYawRate = 1;
const physicsMaxSteerRecovery = 0.7;
const physicsMinSuspensionTravel = 0.015;
const physicsMaxSuspensionTravel = 0.18;
const physicsLateralStiffnessFront = 12;
const physicsLateralStiffnessRearScale = 0.92;

interface PhysicsPoint {
  s: number;
  x: number;
}

interface PhysicsBodyAxes {
  forward: PhysicsPoint;
  right: PhysicsPoint;
}

interface PhysicsObb {
  center: PhysicsPoint;
  forward: PhysicsPoint;
  right: PhysicsPoint;
  halfLength: number;
  halfWidth: number;
  corners: [PhysicsPoint, PhysicsPoint, PhysicsPoint, PhysicsPoint];
}

interface PhysicsSatContact {
  normal: PhysicsPoint;
  penetration: number;
  point: PhysicsPoint;
}

interface PhysicsLoadState {
  downforce: number;
  normalGravity: number;
  baseLoad: number;
  totalNormalLoad: number;
}

interface PhysicsStepContext {
  driver: Driver;
  input: InputState;
  spec: CarPreset;
  course: Road;
  aids: PhysicsAids;
  h: number;
  mass: number;
  wheelbase: number;
  trackWidth: number;
  wheelRadius: number;
  inertia: number;
  frame: TrackFrame;
  axes: PhysicsBodyAxes;
  gas: number;
  brake: number;
  speed: number;
  grip: number;
  sideSlipAngle: number;
  driftMode: boolean;
  yawSafetyLimit: number;
  targetYawLimit: number;
  emergencyStability: boolean;
}

interface PhysicsDrivetrainState {
  direction: number;
  deliveredTorque: number;
  drivenCount: number;
  escSide: number;
  escTorquePerWheel: number;
  escEnabled: boolean;
  targetYawRate: number;
}

interface PhysicsWheelSummary {
  sumLongitudinal: number;
  sumLateral: number;
  totalEngineForce: number;
  totalBrakeForce: number;
  maximumCombinedSlip: number;
  yawMoment: number;
}

function physicsClamp(value: number, lower: number, upper: number): number {
  return Number.isFinite(value) ? Math.max(lower, Math.min(upper, value)) : lower;
}

function physicsSign(value: number, fallback = 1): number {
  return value < 0 ? -1 : value > 0 ? 1 : fallback;
}

function physicsDot(a: PhysicsPoint, b: PhysicsPoint): number {
  return a.s * b.s + a.x * b.x;
}

function physicsLength(a: PhysicsPoint): number {
  return Math.hypot(a.s, a.x);
}

function physicsNormalize(a: PhysicsPoint): PhysicsPoint {
  const length = physicsLength(a);
  return length > 1e-9 ? { s: a.s / length, x: a.x / length } : { s: 1, x: 0 };
}

function physicsAdd(a: PhysicsPoint, b: PhysicsPoint): PhysicsPoint {
  return { s: a.s + b.s, x: a.x + b.x };
}

function physicsSub(a: PhysicsPoint, b: PhysicsPoint): PhysicsPoint {
  return { s: a.s - b.s, x: a.x - b.x };
}

function physicsScale(a: PhysicsPoint, scale: number): PhysicsPoint {
  return { s: a.s * scale, x: a.x * scale };
}

function physicsDamp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function physicsWrap(angle: number): number {
  return ((((angle + Math.PI) % physicsPi2) + physicsPi2) % physicsPi2) - Math.PI;
}

function physicsMaxSideslip(driftMode: boolean): number {
  return driftMode ? physicsDriftSideslipLimit : physicsSideslipLimit;
}

function physicsConstrainDrivingState(
  driver: Driver,
  spec: CarPreset,
  course: Road,
  aids: PhysicsAids,
): void {
  const speed = Math.hypot(driver.v, driver.lat),
    grip = course.surfaceAt(driver.s, driver.x).friction * spec.grip * physicsTireCompoundGrip,
    lateralSpeedLimit = Math.max(
      1.2,
      Math.abs(driver.v) * Math.tan(physicsMaxSideslip(driver.drift > 0.25)),
    ),
    yawRateLimit = physicsClamp(
      (grip * physicsGravity * (aids.highSpeedSteer ? 1.5 : 1)) / Math.max(6, speed),
      physicsMinYawRate,
      physicsMaxYawRate,
    );
  driver.lat = physicsClamp(driver.lat, -lateralSpeedLimit, lateralSpeedLimit);
  driver.yawRate = physicsClamp(driver.yawRate, -yawRateLimit, yawRateLimit);
}

function physicsWheelAt(driver: Driver, index: number): WheelState {
  const wheel = driver.wheels[index];
  if (wheel) return wheel;
  const replacement = createWheelState();
  driver.wheels[index] = replacement;
  return replacement;
}

function physicsFiniteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function physicsEnsureDamage(driver: Driver): VehicleDamage {
  if (!driver.damage || !Array.isArray(driver.damage.tires) || driver.damage.tires.length !== 4) {
    driver.damage = createVehicleDamage();
  }
  return driver.damage;
}

function physicsEnsureState(driver: Driver, spec: CarPreset, road: Road): void {
  if (!Array.isArray(driver.wheels) || driver.wheels.length !== 4) {
    driver.wheels = [
      createWheelState(),
      createWheelState(),
      createWheelState(),
      createWheelState(),
    ];
  }
  physicsEnsureDamage(driver);
  for (let index = 0; index < 4; index++) {
    if (!driver.wheels[index]) driver.wheels[index] = createWheelState();
  }

  driver.yawRate = physicsFiniteOr(driver.yawRate, 0);
  driver.heave = physicsFiniteOr(driver.heave, 0);
  driver.heaveVelocity = physicsFiniteOr(driver.heaveVelocity, 0);
  driver.accelerationLong = physicsFiniteOr(driver.accelerationLong, 0);
  driver.accelerationLat = physicsFiniteOr(driver.accelerationLat, 0);
  driver.engineRpm = physicsFiniteOr(driver.engineRpm, spec.idleRpm);
  driver.collisionCooldown = physicsFiniteOr(driver.collisionCooldown, 0);

  // Seed new cars at static ride height so the first step does not drop the chassis.
  const fresh = driver.wheels.every(
    (wheel) => wheel.omega === 0 && wheel.suspension === 0 && wheel.normalLoad === 0,
  );
  if (fresh) {
    const frame = road.frame(driver.s);
    const downforce =
      0.5 *
      physicsAirDensity *
      Math.max(0, spec.downforceArea) *
      driver.v ** 2 *
      Math.max(0, frame.u[1]);
    const staticLoad = Math.max(0, (spec.mass * physicsGravity * frame.u[1] + downforce) / 4);
    const springRate = Math.max(1000, spec.springRate);
    const surface = road.surfaceAt(driver.s, driver.x).kind;
    for (const wheel of driver.wheels) {
      wheel.suspension = staticLoad / springRate;
      wheel.normalLoad = staticLoad;
      wheel.contact = true;
      wheel.surface = surface;
    }
    return;
  }

  for (let index = 0; index < 4; index++) {
    const wheel = physicsWheelAt(driver, index);
    const damage = physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1);
    const springRate = Math.max(3000, spec.springRate * (1 - damage * 0.58));
    if (wheel.suspension <= 0 && wheel.normalLoad > 0) {
      wheel.suspension = wheel.normalLoad / springRate;
    }
  }
}

function physicsSpec(driver: Driver): CarPreset {
  const index = Math.round(physicsClamp(driver.car, 0, cars.length - 1));
  return cars[index] ?? cars[0];
}

function physicsBodyAxes(yaw: number): PhysicsBodyAxes {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { forward: { s: c, x: s }, right: { s: -s, x: c } };
}

function physicsWheelPosition(
  driver: Driver,
  forwardOffset: number,
  lateralOffset: number,
  axes: PhysicsBodyAxes,
): PhysicsPoint {
  return {
    s: driver.s + axes.forward.s * forwardOffset + axes.right.s * lateralOffset,
    x: driver.x + axes.forward.x * forwardOffset + axes.right.x * lateralOffset,
  };
}

function physicsWheelVelocity(
  driver: Driver,
  forwardOffset: number,
  lateralOffset: number,
  steer: number,
): { longitudinal: number; lateral: number } {
  const bodyLongitudinal = driver.v - driver.yawRate * lateralOffset,
    bodyLateral = driver.lat + driver.yawRate * forwardOffset,
    c = Math.cos(steer),
    s = Math.sin(steer);
  return {
    longitudinal: bodyLongitudinal * c + bodyLateral * s,
    lateral: -bodyLongitudinal * s + bodyLateral * c,
  };
}

function physicsSolveWheelContact(
  omega: number,
  driveTorque: number,
  brakeTorque: number,
  rotationDirection: number,
  radius: number,
  groundSpeed: number,
  rollingForce: number,
  maxForce: number,
  dt: number,
): { omega: number; slipRatio: number; demandedLong: number } {
  const freeOmega =
      omega + ((driveTorque - rotationDirection * brakeTorque) * dt) / physicsWheelInertia,
    freeSpeed = freeOmega * radius,
    denominator = Math.max(Math.abs(freeSpeed), Math.abs(groundSpeed), 1.4),
    stiffness = maxForce * 5.2,
    equivalentMass = physicsWheelInertia / Math.max(0.0144, radius * radius),
    response = (stiffness * dt) / (equivalentMass * denominator),
    wheelSpeed =
      (freeSpeed + response * groundSpeed - (rollingForce * dt) / equivalentMass) / (1 + response),
    slipRatio = physicsClamp((wheelSpeed - groundSpeed) / denominator, -2.5, 2.5),
    demandedLong = slipRatio * stiffness + rollingForce;
  return { omega: wheelSpeed / radius, slipRatio, demandedLong };
}

function physicsTorqueCurve(rpm: number, spec: CarPreset): number {
  const fraction = physicsClamp(
      (rpm - spec.idleRpm) / Math.max(1, spec.redline - spec.idleRpm),
      0,
      1,
    ),
    rise = physicsClamp(fraction / 0.42, 0, 1),
    fall = physicsClamp((fraction - 0.8) / 0.2, 0, 1);
  return 0.71 + 0.32 * (rise * rise * (3 - 2 * rise)) - 0.2 * (fall * fall * (3 - 2 * fall));
}

function physicsLocalImpulse(
  driver: Driver,
  impulse: PhysicsPoint,
  point: PhysicsPoint,
): { longitudinal: number; lateral: number; moment: number } {
  const axes = physicsBodyAxes(driver.yaw),
    arm = physicsSub(point, { s: driver.s, x: driver.x }),
    longitudinal = physicsDot(impulse, axes.forward),
    lateral = physicsDot(impulse, axes.right),
    armLongitudinal = physicsDot(arm, axes.forward),
    armLateral = physicsDot(arm, axes.right);
  return {
    longitudinal,
    lateral,
    moment: armLongitudinal * lateral - armLateral * longitudinal,
  };
}

function physicsApplyImpulse(driver: Driver, impulse: PhysicsPoint, point: PhysicsPoint): void {
  const spec = physicsSpec(driver),
    mass = Math.max(1, spec.mass),
    inertia = Math.max(1, spec.yawInertia),
    local = physicsLocalImpulse(driver, impulse, point);
  driver.v += local.longitudinal / mass;
  driver.lat += local.lateral / mass;
  driver.yawRate += local.moment / inertia;
}

function physicsVelocityAt(driver: Driver, point: PhysicsPoint): PhysicsPoint {
  const axes = physicsBodyAxes(driver.yaw),
    arm = physicsSub(point, { s: driver.s, x: driver.x }),
    armLongitudinal = physicsDot(arm, axes.forward),
    armLateral = physicsDot(arm, axes.right),
    longitudinal = driver.v - driver.yawRate * armLateral,
    lateral = driver.lat + driver.yawRate * armLongitudinal;
  return physicsAdd(physicsScale(axes.forward, longitudinal), physicsScale(axes.right, lateral));
}

function physicsInverseMassAt(driver: Driver, point: PhysicsPoint, axis: PhysicsPoint): number {
  const spec = physicsSpec(driver),
    mass = Math.max(1, spec.mass),
    inertia = Math.max(1, spec.yawInertia),
    local = physicsLocalImpulse(driver, axis, point);
  return 1 / mass + (local.moment * local.moment) / inertia;
}

function physicsApplyDamageForRegion(
  driver: Driver,
  region: CollisionEvent['regionA'],
  energy: number,
  severity: number,
): void {
  const spec = physicsSpec(driver);
  const damage = physicsEnsureDamage(driver);
  const energyPerMass = Math.max(0, energy) / Math.max(1, spec.mass);
  const delta =
    physicsClamp(severity, 0, 1) * 0.12 * Math.sqrt(physicsClamp(energyPerMass / 120, 0, 1));
  if (delta <= 0) return;

  damage.body = physicsClamp(damage.body + delta, 0, 1);
  damage[region] = physicsClamp(
    damage[region] + delta * (region === 'front' || region === 'rear' ? 1 : 0.7),
    0,
    1,
  );
  damage.engine = physicsClamp(damage.engine + delta * 0.18, 0, 1);

  const impacted: number[] =
    region === 'front' ? [0, 1] : region === 'rear' ? [2, 3] : region === 'left' ? [0, 2] : [1, 3];
  for (const index of impacted) {
    damage.tires[index] = physicsClamp((damage.tires[index] ?? 0) + delta * 0.5, 0, 1);
    damage.suspension[index] = physicsClamp((damage.suspension[index] ?? 0) + delta * 0.85, 0, 1);
  }
  if (region === 'front' || region === 'left' || region === 'right') {
    damage.steering = physicsClamp(damage.steering + delta * 0.42, 0, 1);
  }
  if (region === 'front' || region === 'rear') {
    damage.brakes = physicsClamp(damage.brakes + delta * 0.24, 0, 1);
  }
}

function physicsCreateStepContext(
  driver: Driver,
  input: InputState,
  spec: CarPreset,
  course: Road,
  aids: PhysicsAids,
  h: number,
): PhysicsStepContext {
  const frame = course.frame(driver.s);
  const axes = physicsBodyAxes(driver.yaw);
  const gas = physicsClamp(input.gas, 0, 1);
  const brake = physicsClamp(input.brake, 0, 1);
  const speed = Math.hypot(driver.v, driver.lat);
  const grip = course.surfaceAt(driver.s, driver.x).friction * spec.grip * physicsTireCompoundGrip;
  const sideSlipAngle = Math.atan2(driver.lat, Math.max(6, Math.abs(driver.v)));
  const driftMode = input.drift || driver.drift > 0.05;
  const gripYawLimit = (grip * physicsGravity) / Math.max(6, speed);
  const yawSafetyLimit = physicsClamp(
    gripYawLimit * (aids.highSpeedSteer ? 1.5 : 1.1),
    physicsMinYawRate,
    physicsMaxYawRate,
  );
  const targetYawLimit = Math.min(
    yawSafetyLimit * 0.95,
    gripYawLimit * (aids.highSpeedSteer ? 1.35 : 0.95),
  );
  const emergencyStability =
    Math.abs(sideSlipAngle) > (driftMode ? physicsDriftStabilitySideslip : physicsSideslipLimit) ||
    Math.abs(driver.yawRate) > yawSafetyLimit * 0.97;
  return {
    driver,
    input,
    spec,
    course,
    aids,
    h,
    mass: Math.max(1, spec.mass),
    wheelbase: Math.max(0.5, spec.wheelbase),
    trackWidth: Math.max(0.5, spec.track),
    wheelRadius: Math.max(0.12, spec.wheelRadius),
    inertia: Math.max(1, spec.yawInertia),
    frame,
    axes,
    gas,
    brake,
    speed,
    grip,
    sideSlipAngle,
    driftMode,
    yawSafetyLimit,
    targetYawLimit,
    emergencyStability,
  };
}

function physicsWallAssistSteer(ctx: PhysicsStepContext, steeringAssist: number): number {
  if (!ctx.aids.wallAssist || ctx.input.drift) return 0;
  const side = physicsSign(ctx.driver.x, 0);
  if (side === 0) return 0;
  const distance = Math.abs(ctx.driver.x) - 6.2;
  if (distance <= 0) return 0;
  const worldLateral =
    ctx.driver.v * Math.sin(ctx.driver.yaw) + ctx.driver.lat * Math.cos(ctx.driver.yaw);
  const outward = side * worldLateral;
  const headingOut = side * Math.sin(ctx.driver.yaw);
  if (outward <= 0.15 && headingOut <= 0.08) return 0;
  const strength = physicsClamp(
    distance * 0.28 + Math.max(0, outward) * 0.11 + Math.max(0, headingOut) * 0.35,
    0,
    0.7,
  );
  return -side * strength * (0.6 + 0.4 * steeringAssist);
}

function physicsApplyCornerBrake(ctx: PhysicsStepContext): void {
  if (!ctx.aids.cornerBrake || ctx.input.drift) return;
  const speed = Math.abs(ctx.driver.v);
  if (speed < 8) return;
  const steering = Math.max(Math.abs(ctx.input.steer), Math.abs(ctx.driver.steer));
  if (steering <= 0.04) return;
  const direction = physicsSign(ctx.driver.v, ctx.driver.gear || 1);
  const nearLookahead = Math.max(18, speed * 0.8);
  const farLookahead = Math.max(36, speed * 1.6);
  const near = ctx.course.frame(ctx.driver.s + direction * nearLookahead);
  const far = ctx.course.frame(ctx.driver.s + direction * farLookahead);
  const bend = Math.max(Math.abs(ctx.frame.bend), Math.abs(near.bend), Math.abs(far.bend) * 0.9);
  if (bend < 0.0008) return;
  const gripFactor = ctx.aids.highSpeedSteer ? 1.05 : 0.78;
  const safeSpeed = Math.sqrt((ctx.grip * physicsGravity * gripFactor) / bend);
  if (speed <= safeSpeed * 1.02) return;
  const excess = physicsClamp((speed - safeSpeed * 1.02) / Math.max(2.5, safeSpeed * 0.12), 0, 1);
  ctx.brake = Math.max(ctx.brake, physicsClamp(excess * 2, 0, 1));
  ctx.gas = Math.min(ctx.gas, physicsClamp(1 - excess * 2, 0, 1));
}

function physicsUpdateSteering(ctx: PhysicsStepContext): void {
  const {
    driver,
    input,
    spec,
    course,
    aids,
    h,
    wheelbase,
    speed,
    grip,
    sideSlipAngle,
    driftMode,
    emergencyStability,
  } = ctx;
  const steeringAssist = physicsClamp(aids.steeringAssist, 0, 1);
  const driftEngaged =
    input.drift && speed > 8 && (Math.abs(input.steer) > 0.06 || driver.drift > 0.27);
  const curveLookahead =
    physicsSign(driver.v, driver.gear) * Math.max(4, Math.abs(driver.v) * 0.22);
  const curveSteer =
    Math.atan(course.frame(driver.s + curveLookahead).bend * wheelbase) /
    Math.max(0.08, spec.steerAngle);
  // Give the tires enough lock to reach the grip-limited yaw target at every speed.
  const steerLockFactor = aids.highSpeedSteer ? 1.5 : 1.15;
  const safeSteerLimit = physicsClamp(
    Math.atan((grip * physicsGravity * steerLockFactor * wheelbase) / Math.max(36, speed * speed)) /
      Math.max(0.08, spec.steerAngle),
    0.03,
    1,
  );
  const counterSteerRecovery =
    driver.yawRate * input.steer < 0 ||
    (Math.abs(driver.yaw) > 0.18 && driver.yaw * input.steer < 0);
  const steeringSafetyLimit = counterSteerRecovery
    ? Math.max(safeSteerLimit, physicsMaxSteerRecovery)
    : safeSteerLimit;
  const driftSlipAuthority = driftMode
    ? Math.max(driver.drift, physicsClamp((Math.abs(sideSlipAngle) - 0.08) / 0.2, 0, 0.5))
    : 0;
  const driftSlipSteer =
    (sideSlipAngle / Math.max(0.08, spec.steerAngle)) * 0.7 * driftSlipAuthority;
  const slipSteer = driftMode
    ? driftSlipSteer
    : (Math.sign(sideSlipAngle) * Math.max(0, Math.abs(sideSlipAngle) - 0.1) * 0.9) /
      Math.max(0.08, spec.steerAngle);
  const stabilitySteerLimit = emergencyStability ? 0.5 : 0.42;
  const stabilitySteer =
    aids.stability || emergencyStability
      ? physicsClamp(slipSteer, -stabilitySteerLimit, stabilitySteerLimit)
      : 0;
  const steerInput = physicsClamp(input.steer, -steeringSafetyLimit, steeringSafetyLimit);
  const curveAssistLimit = steeringSafetyLimit * 0.5;
  const curveAssist =
    physicsClamp(curveSteer * steeringAssist * 0.5, -curveAssistLimit, curveAssistLimit) *
    (1 - Math.abs(input.steer));
  const wallAssist = physicsWallAssistSteer(ctx, steeringAssist);
  const steerCommand =
    physicsClamp(
      steerInput * (1 - steeringAssist * 0.06) + curveAssist + stabilitySteer + wallAssist,
      -1,
      1,
    ) *
    (1 - physicsClamp(driver.damage.steering, 0, 1) * 0.58);
  const steerRate = 8 + physicsClamp(aids.sensitivity, 0, 100) * 0.12;
  driver.steer = physicsDamp(driver.steer, steerCommand, steerRate, h);
  driver.drift = physicsDamp(driver.drift, driftEngaged ? 1 : 0, input.drift ? 5 : 2.8, h);
}

function physicsUpdateSuspension(ctx: PhysicsStepContext): PhysicsLoadState {
  const { driver, spec, course, aids, h, mass, wheelbase, trackWidth, axes, frame, speed } = ctx;
  const downforce =
    0.5 *
    physicsAirDensity *
    Math.max(0, spec.downforceArea) *
    speed *
    speed *
    physicsClamp(aids.downforce, 0.5, 1.5);
  const normalGravity = physicsGravity * Math.max(0.1, frame.u[1]);
  const baseLoad = (mass * normalGravity + downforce) / 4;
  const springRates = driver.wheels.map((_wheel, index) => {
    const damage = physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1);
    return Math.max(3000, spec.springRate * (1 - damage * 0.58));
  });
  const damperRates = driver.wheels.map((_wheel, index) => {
    const damage = physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1);
    return Math.max(300, spec.damperRate * (1 - damage * 0.62));
  });
  const longitudinalTransfer = (mass * driver.accelerationLong * spec.cgHeight) / wheelbase;
  const lateralTransfer = (mass * driver.accelerationLat * spec.cgHeight) / trackWidth;
  const wheelMass = mass * 0.25;

  let totalNormalLoad = 0;
  for (let index = 0; index < 4; index++) {
    const wheel = physicsWheelAt(driver, index);
    const front = index < 2;
    const left = index === 0 || index === 2;
    const forwardOffset = (front ? 1 : -1) * wheelbase * 0.5;
    const lateralOffset = (left ? -1 : 1) * trackWidth * 0.5;
    const position = physicsWheelPosition(driver, forwardOffset, lateralOffset, axes);
    const surface = course.surfaceAt(position.s, position.x);
    const springRate = springRates[index] ?? spec.springRate;
    const damperRate = damperRates[index] ?? spec.damperRate;
    const suspensionDamper = damperRate * 1.6;
    const staticCompression = baseLoad / Math.max(1000, springRate);
    const axleTransfer = (front ? -1 : 1) * longitudinalTransfer * 0.5;
    const sideTransfer = (left ? 1 : -1) * lateralTransfer * 0.5;
    const transferCompression = (axleTransfer + sideTransfer) / Math.max(1000, springRate);
    const heaveTarget = surface.height - driver.heave + transferCompression;
    const rawTravelTarget = staticCompression + heaveTarget;
    const travelTarget = surface.supported
      ? physicsClamp(rawTravelTarget, physicsMinSuspensionTravel, physicsMaxSuspensionTravel)
      : 0;
    const springAcceleration =
      (springRate * (travelTarget - wheel.suspension) -
        suspensionDamper * wheel.suspensionVelocity) /
      Math.max(20, wheelMass);

    wheel.surface = surface.kind;
    let bumpLoad = 0;
    wheel.suspensionVelocity += springAcceleration * h;
    wheel.suspension += wheel.suspensionVelocity * h;
    if (wheel.suspension < 0) {
      wheel.suspension = 0;
      wheel.suspensionVelocity = Math.max(0, wheel.suspensionVelocity);
    } else if (wheel.suspension > physicsMaxSuspensionTravel) {
      bumpLoad = (wheel.suspension - physicsMaxSuspensionTravel) * springRate * 3.8;
      wheel.suspension = physicsMaxSuspensionTravel;
      wheel.suspensionVelocity = Math.min(0, wheel.suspensionVelocity);
    }

    const springLoad = springRate * wheel.suspension;
    const damperLoad = physicsClamp(
      suspensionDamper * wheel.suspensionVelocity,
      -springLoad * 0.25,
      springLoad * 0.75,
    );
    const maxLoad = Math.max(1, baseLoad * 2.8);
    const normalLoad = surface.supported
      ? physicsClamp(springLoad + damperLoad + bumpLoad, 0, maxLoad)
      : 0;
    wheel.normalLoad = normalLoad;
    wheel.contact = surface.supported && normalLoad > 1;
    totalNormalLoad += wheel.normalLoad;
  }
  return { downforce, normalGravity, baseLoad, totalNormalLoad };
}

function physicsUpdateDrivetrain(ctx: PhysicsStepContext): PhysicsDrivetrainState {
  const {
    driver,
    input,
    spec,
    aids,
    h,
    wheelbase,
    trackWidth,
    wheelRadius,
    inertia,
    gas,
    speed,
    grip,
    sideSlipAngle,
    yawSafetyLimit,
    emergencyStability,
  } = ctx;
  const axleWheelIndices = spec.drive === 'awd' ? [0, 1, 2, 3] : [2, 3];
  const drivenCount = axleWheelIndices.length;
  const drivenOmega =
    axleWheelIndices.reduce((sum, index) => sum + Math.abs(driver.wheels[index]?.omega ?? 0), 0) /
    Math.max(1, drivenCount);
  const gear = Math.trunc(driver.gear);
  const gearIndex = Math.max(0, Math.min(spec.gearRatios.length - 1, Math.abs(gear) - 1));
  const gearRatio = gear === 0 ? 0 : (spec.gearRatios[gearIndex] ?? spec.gearRatios[0] ?? 1);
  const coupledRpm = drivenOmega * gearRatio * Math.max(0.1, spec.finalDrive) * (60 / physicsPi2);
  const freeRpm = spec.idleRpm + gas * (spec.redline - spec.idleRpm) * 0.31;
  const rpmTarget = driver.shifting > 0 ? freeRpm : Math.max(spec.idleRpm, coupledRpm);
  const corneringLoad =
    (speed * speed * Math.abs(Math.tan(driver.steer * spec.steerAngle))) /
    Math.max(1, grip * physicsGravity * wheelbase);
  const boostStabilityScale = physicsClamp(
    1 -
      Math.max(0, corneringLoad - 0.35) * 0.2 -
      Math.max(0, Math.abs(sideSlipAngle) - 0.06) * 1.6 -
      Math.max(0, Math.abs(driver.yawRate) - yawSafetyLimit * 0.55) * 0.24,
    0,
    1,
  );
  const boostRequested =
    (input.boost && driver.charge > 0.002 && Math.abs(driver.v) > 5) || driver.burst > 0;
  const boostActive = boostRequested && boostStabilityScale > 0.08;
  driver.engineRpm = physicsDamp(
    driver.engineRpm,
    physicsClamp(rpmTarget, spec.idleRpm, spec.redline * 1.08),
    12,
    h,
  );
  driver.rpm = physicsClamp(driver.engineRpm / Math.max(1, spec.redline), 0, 1.12);
  driver.boosting = boostActive;
  if (input.boost && boostActive && driver.burst <= 0) {
    driver.charge = physicsClamp(driver.charge - h * 0.258, 0, 1);
  }

  const torqueMultiplier =
    physicsTorqueCurve(driver.engineRpm, spec) *
    (boostActive ? 1 + 0.45 * boostStabilityScale : 1) *
    (1 - physicsClamp(driver.damage.engine, 0, 1) * 0.62) *
    physicsClamp((spec.redline * 1.04 - coupledRpm) / (spec.redline * 0.08), 0, 1) *
    (driver.shifting > 0 ? 0 : 1);
  const direction = gear < 0 ? -1 : gear > 0 ? 1 : 0;
  const engineTorque =
    spec.peakTorque *
    gas *
    gearRatio *
    spec.finalDrive *
    0.9 *
    physicsEngineTorqueCalibration *
    (direction < 0 ? physicsReverseTorqueMultiplier : 1) *
    torqueMultiplier *
    direction;
  const maxDriveSlip = axleWheelIndices.reduce(
    (maxSlip, index) => Math.max(maxSlip, physicsWheelAt(driver, index).slipRatio * direction),
    0,
  );
  const tractionScale =
    aids.traction && maxDriveSlip > physicsTractionSlipStart
      ? physicsClamp(
          1 - (maxDriveSlip - physicsTractionSlipStart) * physicsTractionSlipFalloff,
          0.15,
          1,
        )
      : 1;
  const slipSafetyScale = physicsClamp(
    1 -
      Math.max(0, Math.abs(sideSlipAngle) - 0.12) * 1.4 -
      Math.max(0, Math.abs(driver.yawRate) - yawSafetyLimit * 0.7) * 0.15,
    0.45,
    1,
  );
  const deliveredTorque = engineTorque * tractionScale * slipSafetyScale;
  const rawTargetYawRate = (driver.v * Math.tan(driver.steer * spec.steerAngle)) / wheelbase;
  const targetYawRate = physicsClamp(rawTargetYawRate, -ctx.targetYawLimit, ctx.targetYawLimit);
  const yawError = targetYawRate - driver.yawRate;
  const escAuthority = emergencyStability ? 1 : 1 - driver.drift * 0.4;
  const escEnabled = aids.stability || emergencyStability;
  const escMoment = escEnabled
    ? physicsClamp(
        yawError * inertia * (emergencyStability ? 2.2 : 1.65) * escAuthority,
        -trackWidth * spec.brakeTorque * 2.4,
        trackWidth * spec.brakeTorque * 2.4,
      )
    : 0;
  const travelDirection = physicsSign(driver.v, direction || 1);
  const escSide = physicsSign(escMoment * travelDirection);
  const escTorquePerWheel =
    escEnabled && Math.abs(escMoment) > 1
      ? Math.min(
          spec.brakeTorque * 0.72,
          (Math.abs(escMoment) * wheelRadius) / Math.max(0.5, trackWidth),
        )
      : 0;
  return {
    direction,
    deliveredTorque,
    drivenCount,
    escSide,
    escTorquePerWheel,
    escEnabled,
    targetYawRate,
  };
}

function physicsUpdateWheelForces(
  ctx: PhysicsStepContext,
  load: PhysicsLoadState,
  drivetrain: PhysicsDrivetrainState,
): PhysicsWheelSummary {
  const { driver, spec, course, h, wheelbase, trackWidth, wheelRadius, axes, brake } = ctx;
  const summary: PhysicsWheelSummary = {
    sumLongitudinal: 0,
    sumLateral: 0,
    totalEngineForce: 0,
    totalBrakeForce: 0,
    maximumCombinedSlip: 0,
    yawMoment: 0,
  };
  for (let index = 0; index < 4; index++) {
    const wheel = physicsWheelAt(driver, index);
    const front = index < 2;
    const left = index === 0 || index === 2;
    const forwardOffset = (front ? 1 : -1) * wheelbase * 0.5;
    const lateralOffset = (left ? -1 : 1) * trackWidth * 0.5;
    const wheelPosition = physicsWheelPosition(driver, forwardOffset, lateralOffset, axes);
    const surface = course.surfaceAt(wheelPosition.s, wheelPosition.x);
    const steer = front ? driver.steer * spec.steerAngle : 0;
    const velocity = physicsWheelVelocity(driver, forwardOffset, lateralOffset, steer);
    const driven = spec.drive === 'awd' || !front;
    const driveTorque = driven
      ? drivetrain.deliveredTorque / Math.max(1, drivetrain.drivenCount)
      : 0;
    const brakeBias = front ? 1.18 : 0.82;
    const baseBrakeTorque =
      spec.brakeTorque *
      2 *
      brake *
      brakeBias *
      (1 - physicsClamp(driver.damage.brakes, 0, 1) * 0.72);
    const handbrakeTorque = !front ? spec.brakeTorque * 0.65 * driver.drift : 0;
    const escTorque =
      drivetrain.escEnabled && (left ? -1 : 1) === drivetrain.escSide
        ? drivetrain.escTorquePerWheel
        : 0;
    const rollingDirection = physicsSign(velocity.longitudinal, drivetrain.direction || 1);
    const loadRatio = wheel.normalLoad / Math.max(1, load.baseLoad);
    const loadSensitivity = physicsClamp(Math.pow(Math.max(0.1, loadRatio), -0.12), 0.78, 1.22);
    const damageGrip = 1 - physicsClamp(driver.damage.tires[index] ?? 0, 0, 1) * 0.58;
    const driftGrip = !front ? 1 - driver.drift * 0.28 : 1;
    const maxGripForce = Math.max(
      0,
      surface.friction *
        spec.grip *
        physicsTireCompoundGrip *
        damageGrip *
        driftGrip *
        loadSensitivity *
        wheel.normalLoad,
    );

    let absScale = 1;
    const brakingSlip = wheel.slipRatio * physicsSign(driver.v, drivetrain.direction || 1);
    if (ctx.aids.abs && brake > 0 && brakingSlip < -0.16) {
      absScale = physicsClamp(1 - (-brakingSlip - 0.16) * 1.7, 0.12, 1);
    }
    const actualBrakeTorque = baseBrakeTorque * absScale + handbrakeTorque + escTorque;
    const actualWheelDirection = physicsSign(
      wheel.omega,
      physicsSign(driveTorque, physicsSign(driver.v, drivetrain.direction || 1)),
    );
    const rollingForce =
      -rollingDirection *
      surface.rollingResistance *
      wheel.normalLoad *
      (Math.abs(velocity.longitudinal) > 0.6 ? 1 : 0);
    const contact = physicsSolveWheelContact(
      wheel.omega,
      driveTorque,
      actualBrakeTorque,
      actualWheelDirection,
      wheelRadius,
      velocity.longitudinal,
      rollingForce,
      maxGripForce,
      h,
    );
    const actualSlipAngle = Math.atan2(
      velocity.lateral,
      Math.max(Math.abs(velocity.longitudinal), 1.2),
    );
    const lateralStiffness =
      maxGripForce * physicsLateralStiffnessFront * (front ? 1 : physicsLateralStiffnessRearScale);
    const demandedLong = contact.demandedLong;
    const demandedLateral = -actualSlipAngle * lateralStiffness;
    const longRatio = maxGripForce > 1 ? demandedLong / maxGripForce : 0;
    const lateralRatio = maxGripForce > 1 ? demandedLateral / maxGripForce : 0;
    // Share the available grip between braking/drive and cornering demands.
    const combined = Math.hypot(longRatio, lateralRatio);
    const ellipseScale = combined > 1 ? 1 / combined : 1;
    const forceLong = demandedLong * ellipseScale;
    const forceLat = demandedLateral * ellipseScale;
    const wheelForwardForce = forceLong * Math.cos(steer) - forceLat * Math.sin(steer);
    const wheelLateralForce = forceLong * Math.sin(steer) + forceLat * Math.cos(steer);

    wheel.slipRatio = contact.slipRatio;
    wheel.slipAngle = actualSlipAngle;
    wheel.forceLong = forceLong;
    wheel.forceLat = forceLat;
    wheel.omega =
      contact.omega + ((demandedLong - forceLong) * wheelRadius * h) / physicsWheelInertia;
    wheel.omega = physicsClamp(wheel.omega, -spec.redline / 20, spec.redline / 20);
    wheel.rotation = physicsWrap(wheel.rotation + wheel.omega * h);

    summary.maximumCombinedSlip = Math.max(summary.maximumCombinedSlip, combined);
    summary.totalEngineForce += Math.abs(driveTorque / wheelRadius);
    summary.totalBrakeForce += actualBrakeTorque / wheelRadius;
    summary.sumLongitudinal += wheelForwardForce;
    summary.sumLateral += wheelLateralForce;
    summary.yawMoment += forwardOffset * wheelLateralForce - lateralOffset * wheelForwardForce;
  }
  return summary;
}

function physicsIntegrateBody(
  ctx: PhysicsStepContext,
  load: PhysicsLoadState,
  drivetrain: PhysicsDrivetrainState,
  wheels: PhysicsWheelSummary,
  telemetry: PhysicsTelemetry,
  stepCount: number,
): void {
  // Inertial acceleration drives weight transfer and roll/pitch; body-frame acceleration
  // includes the rotating-frame terms used to integrate lateral and longitudinal speed.
  const { driver, input, spec, h, mass, wheelbase, trackWidth, inertia, frame, brake, driftMode } =
    ctx;
  const aeroDrag =
    0.5 * physicsAirDensity * Math.max(0, spec.dragArea) * driver.v * Math.abs(driver.v);
  const lateralAeroDrag =
    0.5 * physicsAirDensity * Math.max(0, spec.dragArea) * 0.16 * driver.lat * Math.abs(driver.lat);
  const gravityLong =
    -physicsGravity * (frame.f[1] * Math.cos(driver.yaw) + frame.side[1] * Math.sin(driver.yaw));
  const gravityLat =
    -physicsGravity * (-frame.f[1] * Math.sin(driver.yaw) + frame.side[1] * Math.cos(driver.yaw));
  const longitudinalForce = wheels.sumLongitudinal - aeroDrag;
  const lateralForce = wheels.sumLateral - lateralAeroDrag;
  const accelerationLong = longitudinalForce / mass + gravityLong;
  let accelerationLat = lateralForce / mass + gravityLat;
  let yawAcceleration = wheels.yawMoment / inertia;
  if (ctx.aids.highSpeedSteer && Math.abs(driver.v) > 4) {
    const steering = physicsClamp(Math.max(Math.abs(input.steer), Math.abs(driver.steer)), 0, 1);
    if (steering > 0.02) {
      const targetYawRate = drivetrain.targetYawRate;
      const desiredLatAccel = targetYawRate * driver.v;
      const maxAssistAccel = ctx.grip * physicsGravity * 0.55;
      accelerationLat += physicsClamp(
        (desiredLatAccel - accelerationLat) * 0.85 * steering,
        -maxAssistAccel * steering,
        maxAssistAccel * steering,
      );
      yawAcceleration += physicsClamp(
        (targetYawRate - driver.yawRate) * 4 * steering,
        -2.5 * steering,
        2.5 * steering,
      );
    }
  }
  const bodyAccelerationLong = accelerationLong + driver.yawRate * driver.lat;
  const bodyAccelerationLat = accelerationLat - driver.yawRate * driver.v;

  driver.accelerationLong = physicsClamp(accelerationLong, -45, 35);
  driver.accelerationLat = physicsClamp(accelerationLat, -42, 42);
  driver.v = physicsClamp(
    driver.v + physicsClamp(bodyAccelerationLong, -45, 35) * h,
    -spec.v * 1.18,
    spec.v * 1.18,
  );
  driver.lat = physicsClamp(
    driver.lat + physicsClamp(bodyAccelerationLat, -42, 42) * h,
    -spec.v * 0.48,
    spec.v * 0.48,
  );
  const lateralSpeedLimit = Math.max(
    1.2,
    Math.abs(driver.v) * Math.tan(physicsMaxSideslip(driftMode)),
  );
  driver.lat = physicsClamp(driver.lat, -lateralSpeedLimit, lateralSpeedLimit);
  // Keep a stationary car parked so gentle slopes do not creep it away from a stop.
  if (
    ctx.gas <= 0.02 &&
    ctx.brake <= 0.02 &&
    Math.abs(driver.v) < 0.5 &&
    Math.abs(driver.lat) < 0.5
  ) {
    driver.v = 0;
    driver.lat = 0;
  }
  driver.yawRate = physicsClamp(
    driver.yawRate + yawAcceleration * h,
    -ctx.yawSafetyLimit,
    ctx.yawSafetyLimit,
  );

  const metric = Math.max(0.45, 1 + frame.bend * driver.x);
  const rateS = (driver.v * Math.cos(driver.yaw) - driver.lat * Math.sin(driver.yaw)) / metric;
  const rateX = driver.v * Math.sin(driver.yaw) + driver.lat * Math.cos(driver.yaw);
  driver.s += rateS * h;
  driver.x += rateX * h;
  driver.yaw = physicsWrap(driver.yaw + (driver.yawRate - frame.bend * rateS) * h);

  const downDemand = mass * load.normalGravity + load.downforce;
  const heaveDampingForce = -mass * physicsHeaveDampingRate * driver.heaveVelocity;
  const heaveAcceleration = (load.totalNormalLoad + heaveDampingForce - downDemand) / mass;
  driver.heaveVelocity = physicsClamp(driver.heaveVelocity + heaveAcceleration * h, -3.4, 3.4);
  driver.heave = physicsClamp(driver.heave + driver.heaveVelocity * h, -0.16, 0.18);
  const rollTarget = physicsClamp(
    Math.atan((driver.accelerationLat * spec.cgHeight) / (physicsGravity * trackWidth * 4.5)),
    -0.06,
    0.06,
  );
  const pitchTarget = physicsClamp(
    Math.atan((driver.accelerationLong * spec.cgHeight) / (physicsGravity * wheelbase * 6)),
    -0.04,
    0.04,
  );
  driver.roll = physicsDamp(driver.roll, rollTarget, 7, h);
  driver.pitch = physicsDamp(driver.pitch, pitchTarget, 6, h);
  driver.braking = brake > 0.1 || input.drift;
  driver.spin = physicsWheelAt(driver, 0).rotation;

  telemetry.engineForce += wheels.totalEngineForce / stepCount;
  telemetry.brakeForce += wheels.totalBrakeForce / stepCount;
  telemetry.longitudinalForce +=
    (wheels.sumLongitudinal - aeroDrag + mass * gravityLong) / stepCount;
  telemetry.lateralForce += (wheels.sumLateral - lateralAeroDrag + mass * gravityLat) / stepCount;
  telemetry.normalLoad += load.totalNormalLoad / stepCount;
  telemetry.combinedSlip = Math.max(telemetry.combinedSlip, wheels.maximumCombinedSlip);
}

function stepVehiclePhysics(
  driver: Driver,
  input: InputState,
  spec: CarPreset,
  course: Road,
  aids: PhysicsAids,
  dt: number,
): PhysicsTelemetry {
  const telemetry: PhysicsTelemetry = {
    engineForce: 0,
    brakeForce: 0,
    longitudinalForce: 0,
    lateralForce: 0,
    normalLoad: 0,
    combinedSlip: 0,
  };
  if (!Number.isFinite(dt) || dt <= 0) return telemetry;

  driver.previousS = driver.s;
  driver.previousX = driver.x;
  driver.previousYaw = driver.yaw;
  physicsEnsureState(driver, spec, course);
  const stepCount = Math.max(1, Math.min(8, Math.ceil(dt / physicsFixedMaxStep)));
  const h = dt / stepCount;

  for (let step = 0; step < stepCount; step++) {
    const ctx = physicsCreateStepContext(driver, input, spec, course, aids, h);
    physicsUpdateSteering(ctx);
    physicsApplyCornerBrake(ctx);
    const load = physicsUpdateSuspension(ctx);
    const drivetrain = physicsUpdateDrivetrain(ctx);
    const wheels = physicsUpdateWheelForces(ctx, load, drivetrain);
    physicsIntegrateBody(ctx, load, drivetrain, wheels, telemetry, stepCount);
  }

  return telemetry;
}
function physicsObb(driver: Driver, spec: CarPreset): PhysicsObb {
  const axes = physicsBodyAxes(driver.yaw),
    halfLength = Math.max(0.5, spec.bodyLength * 0.5),
    halfWidth = Math.max(0.35, spec.bodyWidth * 0.5),
    center = { s: driver.s, x: driver.x },
    corner = (forward: number, side: number): PhysicsPoint =>
      physicsAdd(
        center,
        physicsAdd(physicsScale(axes.forward, forward), physicsScale(axes.right, side)),
      );
  return {
    center,
    forward: axes.forward,
    right: axes.right,
    halfLength,
    halfWidth,
    corners: [
      corner(-halfLength, -halfWidth),
      corner(-halfLength, halfWidth),
      corner(halfLength, -halfWidth),
      corner(halfLength, halfWidth),
    ],
  };
}

function physicsProject(points: PhysicsPoint[], axis: PhysicsPoint): { min: number; max: number } {
  let min = Infinity,
    max = -Infinity;
  for (const point of points) {
    const projection = physicsDot(point, axis);
    min = Math.min(min, projection);
    max = Math.max(max, projection);
  }
  return { min, max };
}

function physicsSupport(
  points: PhysicsPoint[],
  axis: PhysicsPoint,
  maximum: boolean,
): PhysicsPoint {
  let selected = points[0] ?? { s: 0, x: 0 },
    best = physicsDot(selected, axis);
  for (const point of points.slice(1)) {
    const value = physicsDot(point, axis);
    if ((maximum && value > best) || (!maximum && value < best)) {
      best = value;
      selected = point;
    }
  }
  return selected;
}

function physicsSat(a: PhysicsObb, b: PhysicsObb): PhysicsSatContact | null {
  const axes = [a.forward, a.right, b.forward, b.right];
  let smallest = Infinity,
    normal: PhysicsPoint | null = null;
  for (const candidate of axes) {
    const axis = physicsNormalize(candidate),
      projectionA = physicsProject(a.corners, axis),
      projectionB = physicsProject(b.corners, axis),
      overlap =
        Math.min(projectionA.max, projectionB.max) - Math.max(projectionA.min, projectionB.min);
    if (overlap <= 0) return null;
    if (overlap < smallest) {
      smallest = overlap;
      normal = axis;
    }
  }
  if (!normal) return null;
  if (physicsDot(physicsSub(b.center, a.center), normal) < 0) normal = physicsScale(normal, -1);
  const pointA = physicsSupport(a.corners, normal, true),
    pointB = physicsSupport(b.corners, normal, false);
  return { normal, penetration: smallest, point: physicsScale(physicsAdd(pointA, pointB), 0.5) };
}

function physicsContactRegion(
  driver: Driver,
  point: PhysicsPoint,
  spec: CarPreset,
): CollisionEvent['regionA'] {
  const axes = physicsBodyAxes(driver.yaw),
    arm = physicsSub(point, { s: driver.s, x: driver.x }),
    longitudinal = physicsDot(arm, axes.forward),
    lateral = physicsDot(arm, axes.right),
    lengthRatio = Math.abs(longitudinal) / Math.max(0.5, spec.bodyLength * 0.5),
    widthRatio = Math.abs(lateral) / Math.max(0.35, spec.bodyWidth * 0.5);
  if (lengthRatio >= widthRatio) return longitudinal >= 0 ? 'front' : 'rear';
  return lateral >= 0 ? 'right' : 'left';
}

function physicsApplyPositionCorrection(driver: Driver, delta: PhysicsPoint): void {
  driver.s += delta.s;
  driver.x += delta.x;
}

function solveVehicleContacts(
  drivers: Driver[],
  _dt: number,
  protectedDriver?: Driver,
): CollisionEvent[] {
  const events: CollisionEvent[] = [],
    ordered = drivers
      .map((driver, index) => ({
        driver,
        index,
        spec: physicsSpec(driver),
        shape: physicsObb(driver, physicsSpec(driver)),
      }))
      .sort((a, b) => a.driver.s - b.driver.s || a.index - b.index);
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    if (!a) continue;
    const reachA = Math.hypot(a.shape.halfLength, a.shape.halfWidth);
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j];
      if (!b) continue;
      if (b.driver.s - a.driver.s > reachA + Math.hypot(b.shape.halfLength, b.shape.halfWidth))
        break;
      const contact = physicsSat(a.shape, b.shape);
      if (!contact) continue;

      const normal = contact.normal,
        tangent = { s: -normal.x, x: normal.s },
        playerContact = Boolean(
          protectedDriver && (a.driver === protectedDriver || b.driver === protectedDriver),
        ),
        responseA =
          playerContact && a.driver === protectedDriver
            ? physicsProtectedContactResponse
            : playerContact
              ? physicsRivalContactResponse
              : 1,
        responseB =
          playerContact && b.driver === protectedDriver
            ? physicsProtectedContactResponse
            : playerContact
              ? physicsRivalContactResponse
              : 1,
        velocityA = physicsVelocityAt(a.driver, contact.point),
        velocityB = physicsVelocityAt(b.driver, contact.point),
        relative = physicsSub(velocityB, velocityA),
        normalSpeed = physicsDot(relative, normal),
        closingSpeed = Math.max(0, -normalSpeed),
        inverseNormal =
          physicsInverseMassAt(a.driver, contact.point, normal) * responseA +
          physicsInverseMassAt(b.driver, contact.point, normal) * responseB,
        restitution = closingSpeed > 2.5 ? 0.1 : 0.02;
      let normalImpulse = 0,
        tangentImpulse = 0;
      if (normalSpeed < -0.025 && inverseNormal > 1e-9) {
        normalImpulse = (-(1 + restitution) * normalSpeed) / inverseNormal;
        const impulse = physicsScale(normal, normalImpulse);
        physicsApplyImpulse(a.driver, physicsScale(impulse, -responseA), contact.point);
        physicsApplyImpulse(b.driver, physicsScale(impulse, responseB), contact.point);
        const velocityAfterA = physicsVelocityAt(a.driver, contact.point),
          velocityAfterB = physicsVelocityAt(b.driver, contact.point),
          tangentialSpeed = physicsDot(physicsSub(velocityAfterB, velocityAfterA), tangent),
          inverseTangent =
            physicsInverseMassAt(a.driver, contact.point, tangent) * responseA +
            physicsInverseMassAt(b.driver, contact.point, tangent) * responseB,
          friction = physicsClamp(Math.sqrt(a.spec.grip * b.spec.grip) * 0.58, 0.25, 0.82),
          limit = friction * normalImpulse;
        if (inverseTangent > 1e-9) {
          tangentImpulse = physicsClamp(-tangentialSpeed / inverseTangent, -limit, limit);
          const frictionImpulse = physicsScale(tangent, tangentImpulse);
          physicsApplyImpulse(a.driver, physicsScale(frictionImpulse, -responseA), contact.point);
          physicsApplyImpulse(b.driver, physicsScale(frictionImpulse, responseB), contact.point);
        }
      }

      const correction = Math.min(0.12, Math.max(0, contact.penetration - 0.012) * 0.28),
        invMassA = 1 / Math.max(1, a.spec.mass),
        invMassB = 1 / Math.max(1, b.spec.mass),
        totalInverseMass = invMassA + invMassB;
      if (correction > 0 && totalInverseMass > 0) {
        const weightedInverseA = invMassA * responseA,
          weightedInverseB = invMassB * responseB,
          weightedTotal = weightedInverseA + weightedInverseB;
        physicsApplyPositionCorrection(
          a.driver,
          physicsScale(normal, (-correction * weightedInverseA) / Math.max(1e-9, weightedTotal)),
        );
        physicsApplyPositionCorrection(
          b.driver,
          physicsScale(normal, (correction * weightedInverseB) / Math.max(1e-9, weightedTotal)),
        );
      }

      if (closingSpeed > 0.05 && normalImpulse > 0) {
        const reducedMass = (a.spec.mass * b.spec.mass) / Math.max(1, a.spec.mass + b.spec.mass),
          regionA = physicsContactRegion(a.driver, contact.point, a.spec),
          regionB = physicsContactRegion(b.driver, contact.point, b.spec),
          energy = 0.5 * reducedMass * closingSpeed * closingSpeed;
        events.push({
          a: a.driver,
          b: b.driver,
          kind: 'vehicle',
          impulse: Math.hypot(normalImpulse, tangentImpulse),
          energy,
          closingSpeed,
          contactX: contact.point.x,
          contactS: contact.point.s,
          regionA,
          regionB,
        });
      }
    }
  }
  return events;
}

// Straighten a scraping car along the barrier and preserve its along-wall velocity.
function physicsAlignWithBarrier(driver: Driver): void {
  const oldYaw = driver.yaw;
  const cosOld = Math.cos(oldYaw);
  const sinOld = Math.sin(oldYaw);
  const alongRoad = driver.v * cosOld - driver.lat * sinOld;
  const acrossRoad = driver.v * sinOld + driver.lat * cosOld;
  const alignedYaw = physicsWrap(cosOld >= 0 ? 0 : Math.PI);
  const cosAligned = Math.cos(alignedYaw);
  const sinAligned = Math.sin(alignedYaw);
  driver.yaw = alignedYaw;
  driver.v = alongRoad * cosAligned + acrossRoad * sinAligned;
  driver.lat = -alongRoad * sinAligned + acrossRoad * cosAligned;
}

function physicsResolveBarrierSide(
  driver: Driver,
  spec: CarPreset,
  side: number,
  corner: PhysicsPoint,
): { contacted: boolean; event: CollisionEvent | null } {
  const barrier = trackProfile.barrier;
  const outward = { s: 0, x: side };
  const penetration = side * corner.x - barrier;
  if (penetration <= 0) return { contacted: false, event: null };

  const contactPoint = { s: corner.s, x: side * barrier };
  const center = { s: driver.s, x: driver.x };
  const closingSpeed = Math.max(0, physicsDot(physicsVelocityAt(driver, center), outward));
  const inverseNormal = physicsInverseMassAt(driver, center, outward);
  const restitution = closingSpeed > 2.5 ? 0.12 : 0;
  const normalImpulse =
    closingSpeed > 0.025 && inverseNormal > 1e-9
      ? ((1 + restitution) * closingSpeed) / inverseNormal
      : 0;

  if (normalImpulse > 0) {
    physicsApplyImpulse(driver, physicsScale(outward, -normalImpulse), center);
  }
  const correction = Math.max(0, penetration - 0.012);
  if (correction > 0) driver.x -= side * correction;

  const event =
    closingSpeed > 0.05 && normalImpulse > 0
      ? {
          a: driver,
          b: null,
          kind: 'barrier' as const,
          impulse: normalImpulse,
          energy: (0.5 * closingSpeed * closingSpeed) / Math.max(1e-8, inverseNormal),
          closingSpeed,
          contactX: contactPoint.x,
          contactS: contactPoint.s,
          regionA: physicsContactRegion(driver, contactPoint, spec),
        }
      : null;
  return { contacted: true, event };
}

function solveTrackBarriers(drivers: Driver[], _course: Road, dt: number): CollisionEvent[] {
  const events: CollisionEvent[] = [];
  for (const driver of drivers) {
    const spec = physicsSpec(driver);
    const shape = physicsObb(driver, spec);
    let touchingBarrier = false;
    for (const side of [-1, 1]) {
      const outward = { s: 0, x: side };
      const corner = physicsSupport(shape.corners, outward, true);
      const response = physicsResolveBarrierSide(driver, spec, side, corner);
      if (response.event) events.push(response.event);
      touchingBarrier = touchingBarrier || response.contacted;
    }
    if (touchingBarrier) {
      physicsAlignWithBarrier(driver);
      if (Number.isFinite(dt) && dt > 0) driver.yawRate = physicsDamp(driver.yawRate, 0, 8, dt);
    }
  }
  return events;
}

function applyContactDamage(
  event: CollisionEvent,
  severity: number,
  protectedDriver?: Driver,
  protectedDamageScale = physicsProtectedContactDamageScale,
): void {
  physicsApplyDamageForRegion(
    event.a,
    event.regionA,
    event.energy,
    severity * (event.a === protectedDriver ? protectedDamageScale : 1),
  );
  if (event.b && event.regionB) {
    physicsApplyDamageForRegion(
      event.b,
      event.regionB,
      event.energy,
      severity * (event.b === protectedDriver ? protectedDamageScale : 1),
    );
  }
}
