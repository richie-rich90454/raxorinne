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

interface PhysicsPoint {
  s: number;
  x: number;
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

function physicsConstrainDrivingState(driver: Driver, spec: CarPreset, course: Road): void {
  const speed = Math.hypot(driver.v, driver.lat),
    grip = course.surfaceAt(driver.s, driver.x).friction * spec.grip * physicsTireCompoundGrip,
    lateralSpeedLimit = Math.max(1.6, Math.abs(driver.v) * Math.tan(0.24)),
    yawRateLimit = physicsClamp((grip * physicsGravity * 1.4) / Math.max(6, speed), 0.48, 0.82);
  driver.lat = physicsClamp(driver.lat, -lateralSpeedLimit, lateralSpeedLimit);
  driver.yawRate = physicsClamp(driver.yawRate, -yawRateLimit, yawRateLimit);
}

function physicsRecoverEdgeDrift(driver: Driver, dt: number): void {
  const outwardSpeed =
    driver.x * (driver.v * Math.sin(driver.yaw) + driver.lat * Math.cos(driver.yaw));
  if (
    driver.drift >= 0.25 ||
    Math.abs(driver.x) <= 6.6 ||
    (outwardSpeed <= 0.25 && Math.abs(driver.x) <= 7.5)
  )
    return;
  const recoveryAcceleration =
    -Math.sign(driver.x) *
    physicsClamp((Math.abs(driver.x) - 6.4) * 1.45 + Math.max(0, outwardSpeed) * 0.08, 0, 3.5);
  driver.v += recoveryAcceleration * Math.sin(driver.yaw) * dt;
  driver.lat += recoveryAcceleration * Math.cos(driver.yaw) * dt;
}

function physicsWheelAt(driver: Driver, index: number): WheelState {
  const wheel = driver.wheels[index];
  if (wheel) return wheel;
  const replacement = createWheelState();
  driver.wheels[index] = replacement;
  return replacement;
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
  if (!driver.damage || !Array.isArray(driver.damage.tires) || driver.damage.tires.length !== 4) {
    driver.damage = createVehicleDamage();
  }
  for (let i = 0; i < 4; i++) {
    const wheel = driver.wheels[i];
    if (!wheel) driver.wheels[i] = createWheelState();
  }

  driver.yawRate = Number.isFinite(driver.yawRate) ? driver.yawRate : 0;
  driver.heave = Number.isFinite(driver.heave) ? driver.heave : 0;
  driver.heaveVelocity = Number.isFinite(driver.heaveVelocity) ? driver.heaveVelocity : 0;
  driver.accelerationLong = Number.isFinite(driver.accelerationLong) ? driver.accelerationLong : 0;
  driver.accelerationLat = Number.isFinite(driver.accelerationLat) ? driver.accelerationLat : 0;
  driver.engineRpm = Number.isFinite(driver.engineRpm) ? driver.engineRpm : spec.idleRpm;
  driver.collisionCooldown = Number.isFinite(driver.collisionCooldown)
    ? driver.collisionCooldown
    : 0;

  const fresh = driver.wheels.every(
    (wheel) => wheel.omega === 0 && wheel.suspension === 0 && wheel.normalLoad === 0,
  );
  if (fresh) {
    const frame = road.frame(driver.s),
      downforce =
        0.5 *
        physicsAirDensity *
        Math.max(0, spec.downforceArea) *
        driver.v ** 2 *
        Math.max(0, frame.u[1]),
      staticLoad = Math.max(0, (spec.mass * physicsGravity * frame.u[1] + downforce) / 4),
      springRate = Math.max(1000, spec.springRate);
    for (const wheel of driver.wheels) {
      wheel.suspension = staticLoad / springRate;
      wheel.normalLoad = staticLoad;
      wheel.contact = true;
      wheel.surface = road.surfaceAt(driver.s, driver.x).kind;
    }
  } else {
    for (let index = 0; index < 4; index++) {
      const wheel = physicsWheelAt(driver, index),
        springRate = Math.max(
          3000,
          spec.springRate * (1 - physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1) * 0.58),
        );
      if (wheel.suspension <= 0 && wheel.normalLoad > 0) {
        wheel.suspension = wheel.normalLoad / springRate;
      }
    }
  }
}

function physicsSpec(driver: Driver): CarPreset {
  const index = Math.round(physicsClamp(driver.car, 0, cars.length - 1));
  return cars[index] ?? cars[0];
}

function physicsBodyAxes(yaw: number): { forward: PhysicsPoint; right: PhysicsPoint } {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { forward: { s: c, x: s }, right: { s: -s, x: c } };
}

function physicsWheelPosition(
  driver: Driver,
  forwardOffset: number,
  lateralOffset: number,
  axes: { forward: PhysicsPoint; right: PhysicsPoint },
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
  axes: { forward: PhysicsPoint; right: PhysicsPoint },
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
  physicsEnsureState(driver, spec, road);
  const damage = driver.damage,
    energyPerMass = Math.max(0, energy) / Math.max(1, spec.mass),
    delta =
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
  const stepCount = Math.max(1, Math.min(8, Math.ceil(dt / physicsFixedMaxStep))),
    h = dt / stepCount;

  for (let substep = 0; substep < stepCount; substep++) {
    const mass = Math.max(1, spec.mass),
      wheelbase = Math.max(0.5, spec.wheelbase),
      trackWidth = Math.max(0.5, spec.track),
      radius = Math.max(0.12, spec.wheelRadius),
      inertia = Math.max(1, spec.yawInertia),
      gas = physicsClamp(input.gas, 0, 1),
      brake = physicsClamp(input.brake, 0, 1),
      frame = course.frame(driver.s),
      axes = physicsBodyAxes(driver.yaw),
      steeringAssist = physicsClamp(aids.steeringAssist, 0, 1),
      speed = Math.hypot(driver.v, driver.lat),
      availableSteeringGrip =
        course.surfaceAt(driver.s, driver.x).friction * spec.grip * physicsTireCompoundGrip,
      driftEngaged =
        input.drift && speed > 8 && (Math.abs(input.steer) > 0.06 || driver.drift > 0.27),
      curveFrame = course.frame(
        driver.s + physicsSign(driver.v, driver.gear) * Math.max(4, Math.abs(driver.v) * 0.22),
      ),
      curveSteer = Math.atan(curveFrame.bend * wheelbase) / Math.max(0.08, spec.steerAngle),
      sideSlipAngle = Math.atan2(driver.lat, Math.max(6, Math.abs(driver.v))),
      yawSafetyLimit = physicsClamp(
        (availableSteeringGrip * physicsGravity * 1.4) / Math.max(6, speed),
        0.48,
        0.82,
      ),
      emergencyStability =
        Math.abs(sideSlipAngle) > 0.22 || Math.abs(driver.yawRate) > yawSafetyLimit * 0.93,
      safeSteerLimit = physicsClamp(
        Math.atan(
          (availableSteeringGrip * physicsGravity * 1.15 * wheelbase) / Math.max(36, speed * speed),
        ) / Math.max(0.08, spec.steerAngle),
        0.32,
        1,
      ),
      counterSteerRecovery =
        driver.yawRate * input.steer < 0 ||
        driver.yaw * input.steer < 0 ||
        sideSlipAngle * input.steer < 0,
      steeringSafetyLimit = counterSteerRecovery ? Math.max(safeSteerLimit, 0.7) : safeSteerLimit,
      driftSlipAuthority =
        input.drift || driver.drift > 0.05
          ? Math.max(driver.drift, physicsClamp((Math.abs(sideSlipAngle) - 0.08) / 0.2, 0, 0.5))
          : 0,
      driftSlipSteer = (sideSlipAngle / Math.max(0.08, spec.steerAngle)) * 0.7 * driftSlipAuthority,
      edgeSteer =
        aids.stability &&
        !input.drift &&
        Math.abs(driver.x) > 3.8 &&
        (driver.x * (driver.v * Math.sin(driver.yaw) + driver.lat) > 0 ||
          (Math.abs(driver.x) > 6.2 && driver.x * driver.yaw > 0.2))
          ? -Math.sign(driver.x) *
            physicsClamp(
              (Math.abs(driver.x) - 3.8) * 0.4 +
                Math.abs(driver.v * Math.sin(driver.yaw) + driver.lat) * 0.07 +
                Math.max(0, driver.x * driver.yaw - 0.2) * 0.16,
              0,
              0.72,
            )
          : 0,
      stabilitySteerLimit = emergencyStability ? 0.58 : edgeSteer === 0 ? 0.42 : 0.85,
      stabilitySteer =
        aids.stability || emergencyStability
          ? physicsClamp(
              (-driver.yawRate * wheelbase * 1.8) / Math.max(6, Math.abs(driver.v)) +
                driftSlipSteer +
                edgeSteer,
              -stabilitySteerLimit,
              stabilitySteerLimit,
            )
          : 0,
      steerCommand =
        physicsClamp(
          physicsClamp(input.steer, -steeringSafetyLimit, steeringSafetyLimit) *
            (1 - steeringAssist * 0.06) +
            curveSteer * steeringAssist * 0.26 +
            stabilitySteer,
          -1,
          1,
        ) *
        (1 - physicsClamp(driver.damage.steering, 0, 1) * 0.58),
      steerRate = 9 + steeringAssist * 3;

    driver.steer = physicsDamp(driver.steer, steerCommand, steerRate, h);
    driver.drift = physicsDamp(driver.drift, driftEngaged ? 1 : 0, input.drift ? 5 : 2.8, h);
    const downforce =
        0.5 *
        physicsAirDensity *
        Math.max(0, spec.downforceArea) *
        speed *
        speed *
        physicsClamp(aids.downforce, 0.5, 1.5),
      normalGravity = physicsGravity * Math.max(0.1, frame.u[1]),
      baseLoad = (mass * normalGravity + downforce) / 4,
      springRates = driver.wheels.map((_wheel, index) =>
        Math.max(
          3000,
          spec.springRate * (1 - physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1) * 0.58),
        ),
      ),
      damperRates = driver.wheels.map((_wheel, index) =>
        Math.max(
          300,
          spec.damperRate * (1 - physicsClamp(driver.damage.suspension[index] ?? 0, 0, 1) * 0.62),
        ),
      ),
      longitudinalTransfer = (mass * driver.accelerationLong * spec.cgHeight) / wheelbase,
      lateralTransfer = (mass * driver.accelerationLat * spec.cgHeight) / trackWidth;

    let totalNormalLoad = 0;
    for (let index = 0; index < 4; index++) {
      const wheel = physicsWheelAt(driver, index),
        front = index < 2,
        left = index === 0 || index === 2,
        forwardOffset = front ? wheelbase * 0.5 : -wheelbase * 0.5,
        lateralOffset = left ? -trackWidth * 0.5 : trackWidth * 0.5,
        position = physicsWheelPosition(driver, forwardOffset, lateralOffset, axes),
        surface = course.surfaceAt(position.s, position.x),
        springRate = springRates[index] ?? spec.springRate,
        damperRate = damperRates[index] ?? spec.damperRate,
        suspensionDamper = damperRate * 1.6,
        staticCompression = baseLoad / Math.max(1000, springRate),
        axleTransfer = (front ? -1 : 1) * longitudinalTransfer * 0.5,
        sideTransfer = (left ? 1 : -1) * lateralTransfer * 0.5,
        transferCompression = (axleTransfer + sideTransfer) / Math.max(1000, springRate),
        heaveTarget = surface.height - driver.heave + transferCompression,
        rawTravelTarget = staticCompression + heaveTarget,
        travelTarget = surface.supported ? physicsClamp(rawTravelTarget, 0.015, 0.18) : 0,
        wheelMass = mass * 0.25,
        springAcceleration =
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
      } else if (wheel.suspension > 0.18) {
        bumpLoad = (wheel.suspension - 0.18) * springRate * 3.8;
        wheel.suspension = 0.18;
        wheel.suspensionVelocity = Math.min(0, wheel.suspensionVelocity);
      }

      const springLoad = springRate * wheel.suspension,
        damperLoad = physicsClamp(
          suspensionDamper * wheel.suspensionVelocity,
          -springLoad * 0.25,
          springLoad * 0.75,
        ),
        maxLoad = Math.max(1, baseLoad * 2.8),
        normalLoad = surface.supported
          ? physicsClamp(springLoad + damperLoad + bumpLoad, 0, maxLoad)
          : 0;
      wheel.normalLoad = normalLoad;
      wheel.contact = surface.supported && normalLoad > 1;
      totalNormalLoad += wheel.normalLoad;
    }

    const axleWheelIndices = spec.drive === 'awd' ? [0, 1, 2, 3] : [2, 3],
      drivenCount = axleWheelIndices.length,
      drivenOmega =
        axleWheelIndices.reduce(
          (sum, index) => sum + Math.abs(driver.wheels[index]?.omega ?? 0),
          0,
        ) / Math.max(1, drivenCount),
      gear = Math.trunc(driver.gear),
      gearIndex = Math.max(0, Math.min(spec.gearRatios.length - 1, Math.abs(gear) - 1)),
      gearRatio = gear === 0 ? 0 : (spec.gearRatios[gearIndex] ?? spec.gearRatios[0] ?? 1),
      coupledRpm = drivenOmega * gearRatio * Math.max(0.1, spec.finalDrive) * (60 / physicsPi2),
      freeRpm = spec.idleRpm + gas * (spec.redline - spec.idleRpm) * 0.31,
      rpmTarget = driver.shifting > 0 ? freeRpm : Math.max(spec.idleRpm, coupledRpm),
      corneringLoad =
        (speed * speed * Math.abs(Math.tan(driver.steer * spec.steerAngle))) /
        Math.max(1, availableSteeringGrip * physicsGravity * wheelbase),
      boostStabilityScale = physicsClamp(
        1 -
          Math.max(0, corneringLoad - 0.35) * 0.2 -
          Math.max(0, Math.abs(sideSlipAngle) - 0.06) * 1.6 -
          Math.max(0, Math.abs(driver.yawRate) - yawSafetyLimit * 0.55) * 0.24,
        0,
        1,
      ),
      boostRequested =
        (input.boost && driver.charge > 0.002 && Math.abs(driver.v) > 5) || driver.burst > 0,
      boostActive = boostRequested && boostStabilityScale > 0.08,
      engineRpmTarget = physicsClamp(rpmTarget, spec.idleRpm, spec.redline * 1.08);

    driver.engineRpm = physicsDamp(driver.engineRpm, engineRpmTarget, 12, h);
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
        (driver.shifting > 0 ? 0 : 1),
      direction = gear < 0 ? -1 : gear > 0 ? 1 : 0,
      engineTorque =
        spec.peakTorque *
        gas *
        gearRatio *
        spec.finalDrive *
        0.9 *
        physicsEngineTorqueCalibration *
        (direction < 0 ? physicsReverseTorqueMultiplier : 1) *
        torqueMultiplier *
        direction,
      maxDriveSlip = axleWheelIndices.reduce(
        (maxSlip, index) => Math.max(maxSlip, physicsWheelAt(driver, index).slipRatio * direction),
        0,
      ),
      tractionScale =
        aids.traction && maxDriveSlip > physicsTractionSlipStart
          ? physicsClamp(
              1 - (maxDriveSlip - physicsTractionSlipStart) * physicsTractionSlipFalloff,
              0.15,
              1,
            )
          : 1,
      slipSafetyScale = physicsClamp(
        1 -
          Math.max(0, Math.abs(sideSlipAngle) - 0.12) * 1.4 -
          Math.max(0, Math.abs(driver.yawRate) - yawSafetyLimit * 0.7) * 0.15,
        0.45,
        1,
      ),
      deliveredTorque = engineTorque * tractionScale * slipSafetyScale,
      rawTargetYawRate = (driver.v * Math.tan(driver.steer * spec.steerAngle)) / wheelbase,
      targetYawRate = physicsClamp(
        rawTargetYawRate,
        -(availableSteeringGrip * physicsGravity * 0.65) / Math.max(6, speed),
        (availableSteeringGrip * physicsGravity * 0.65) / Math.max(6, speed),
      ),
      yawError = targetYawRate - driver.yawRate,
      escAuthority = emergencyStability ? 1 : 1 - driver.drift * 0.4,
      escMoment =
        aids.stability || emergencyStability
          ? physicsClamp(
              yawError * inertia * (emergencyStability ? 2.2 : 1.65) * escAuthority,
              -trackWidth * spec.brakeTorque * 2.4,
              trackWidth * spec.brakeTorque * 2.4,
            )
          : 0,
      travelDirection = physicsSign(driver.v, direction || 1),
      escSide = physicsSign(escMoment * travelDirection),
      escTorquePerWheel =
        (aids.stability || emergencyStability) && Math.abs(escMoment) > 1
          ? Math.min(
              spec.brakeTorque * 0.72,
              (Math.abs(escMoment) * radius) / Math.max(0.5, trackWidth),
            )
          : 0;

    let sumLongitudinal = 0,
      sumLateral = 0,
      totalEngineForce = 0,
      totalBrakeForce = 0,
      maximumCombinedSlip = 0,
      yawMoment = 0;
    for (let index = 0; index < 4; index++) {
      const wheel = physicsWheelAt(driver, index),
        front = index < 2,
        left = index === 0 || index === 2,
        forwardOffset = front ? wheelbase * 0.5 : -wheelbase * 0.5,
        lateralOffset = left ? -trackWidth * 0.5 : trackWidth * 0.5,
        wheelPosition = physicsWheelPosition(driver, forwardOffset, lateralOffset, axes),
        surface = course.surfaceAt(wheelPosition.s, wheelPosition.x),
        steer = front ? driver.steer * spec.steerAngle : 0,
        velocity = physicsWheelVelocity(driver, forwardOffset, lateralOffset, steer, axes),
        driven = spec.drive === 'awd' || !front,
        driveTorque = driven ? deliveredTorque / Math.max(1, drivenCount) : 0,
        brakeBias = front ? 1.18 : 0.82,
        baseBrakeTorque =
          spec.brakeTorque *
          2 *
          brake *
          brakeBias *
          (1 - physicsClamp(driver.damage.brakes, 0, 1) * 0.72),
        handbrakeTorque = !front ? spec.brakeTorque * 0.65 * driver.drift : 0,
        escTorque = aids.stability && (left ? -1 : 1) === escSide ? escTorquePerWheel : 0,
        rollingDirection = physicsSign(velocity.longitudinal, direction || 1),
        loadRatio = wheel.normalLoad / Math.max(1, baseLoad),
        loadSensitivity = physicsClamp(Math.pow(Math.max(0.1, loadRatio), -0.12), 0.78, 1.22),
        damageGrip = 1 - physicsClamp(driver.damage.tires[index] ?? 0, 0, 1) * 0.58,
        driftGrip = !front ? 1 - driver.drift * 0.28 : 1,
        maxLongForce = Math.max(
          0,
          surface.friction *
            spec.grip *
            physicsTireCompoundGrip *
            damageGrip *
            driftGrip *
            loadSensitivity *
            wheel.normalLoad,
        ),
        maxLateralForce = Math.max(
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
      const brakingSlip = wheel.slipRatio * physicsSign(driver.v, direction || 1);
      if (aids.abs && brake > 0 && brakingSlip < -0.16) {
        absScale = physicsClamp(1 - (-brakingSlip - 0.16) * 1.7, 0.12, 1);
      }
      const actualBrakeTorque = baseBrakeTorque * absScale + handbrakeTorque + escTorque,
        actualWheelDirection = physicsSign(
          wheel.omega,
          physicsSign(driveTorque, physicsSign(driver.v, direction || 1)),
        ),
        rollingForce =
          -rollingDirection *
          surface.rollingResistance *
          wheel.normalLoad *
          (Math.abs(velocity.longitudinal) > 0.6 ? 1 : 0),
        contact = physicsSolveWheelContact(
          wheel.omega,
          driveTorque,
          actualBrakeTorque,
          actualWheelDirection,
          radius,
          velocity.longitudinal,
          rollingForce,
          maxLongForce,
          h,
        ),
        actualSlipAngle = Math.atan2(
          velocity.lateral,
          Math.max(Math.abs(velocity.longitudinal), 1.2),
        ),
        lateralStiffness = maxLateralForce * 4.1 * (front ? 1 : 0.92),
        demandedLong = contact.demandedLong,
        demandedLateral = -actualSlipAngle * lateralStiffness,
        longRatio = maxLongForce > 1 ? demandedLong / maxLongForce : 0,
        lateralRatio = maxLateralForce > 1 ? demandedLateral / maxLateralForce : 0,
        combined = Math.hypot(longRatio, lateralRatio),
        ellipseScale = combined > 1 ? 1 / combined : 1,
        forceLong = demandedLong * ellipseScale,
        forceLat = demandedLateral * ellipseScale,
        wheelForwardForce = forceLong * Math.cos(steer) - forceLat * Math.sin(steer),
        wheelLateralForce = forceLong * Math.sin(steer) + forceLat * Math.cos(steer);

      wheel.slipRatio = contact.slipRatio;
      wheel.slipAngle = actualSlipAngle;
      wheel.forceLong = forceLong;
      wheel.forceLat = forceLat;
      wheel.omega = contact.omega + ((demandedLong - forceLong) * radius * h) / physicsWheelInertia;
      wheel.omega = physicsClamp(wheel.omega, -spec.redline / 20, spec.redline / 20);
      wheel.rotation = physicsWrap(wheel.rotation + wheel.omega * h);

      const slipDemand = Math.hypot(
        maxLongForce > 1 ? demandedLong / maxLongForce : 0,
        maxLateralForce > 1 ? demandedLateral / maxLateralForce : 0,
      );
      maximumCombinedSlip = Math.max(maximumCombinedSlip, slipDemand);
      totalEngineForce += Math.abs(driveTorque / radius);
      totalBrakeForce += actualBrakeTorque / radius;
      sumLongitudinal += wheelForwardForce;
      sumLateral += wheelLateralForce;
      yawMoment += forwardOffset * wheelLateralForce - lateralOffset * wheelForwardForce;
    }

    const aeroDrag =
        0.5 * physicsAirDensity * Math.max(0, spec.dragArea) * driver.v * Math.abs(driver.v),
      lateralAeroDrag =
        0.5 *
        physicsAirDensity *
        Math.max(0, spec.dragArea) *
        0.16 *
        driver.lat *
        Math.abs(driver.lat),
      gravityLong =
        -physicsGravity *
        (frame.f[1] * Math.cos(driver.yaw) + frame.side[1] * Math.sin(driver.yaw)),
      gravityLat =
        -physicsGravity *
        (-frame.f[1] * Math.sin(driver.yaw) + frame.side[1] * Math.cos(driver.yaw)),
      longitudinalForce = sumLongitudinal - aeroDrag,
      lateralForce = sumLateral - lateralAeroDrag,
      accelerationLong = longitudinalForce / mass + gravityLong,
      accelerationLat = lateralForce / mass + gravityLat,
      bodyAccelerationLong = accelerationLong + driver.yawRate * driver.lat,
      bodyAccelerationLat = accelerationLat - driver.yawRate * driver.v,
      yawAcceleration = yawMoment / inertia;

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
    const lateralSpeedLimit = Math.max(1.6, Math.abs(driver.v) * Math.tan(0.24));
    driver.lat = physicsClamp(driver.lat, -lateralSpeedLimit, lateralSpeedLimit);
    driver.yawRate = physicsClamp(
      driver.yawRate + yawAcceleration * h,
      -yawSafetyLimit,
      yawSafetyLimit,
    );

    const metric = Math.max(0.45, 1 + frame.bend * driver.x),
      rateS = (driver.v * Math.cos(driver.yaw) - driver.lat * Math.sin(driver.yaw)) / metric,
      rateX = driver.v * Math.sin(driver.yaw) + driver.lat * Math.cos(driver.yaw);
    driver.s += rateS * h;
    driver.x += rateX * h;
    driver.yaw = physicsWrap(driver.yaw + (driver.yawRate - frame.bend * rateS) * h);

    const downDemand = mass * normalGravity + downforce,
      heaveDampingForce = -mass * physicsHeaveDampingRate * driver.heaveVelocity,
      heaveAcceleration = (totalNormalLoad + heaveDampingForce - downDemand) / mass;
    driver.heaveVelocity = physicsClamp(driver.heaveVelocity + heaveAcceleration * h, -3.4, 3.4);
    driver.heave = physicsClamp(driver.heave + driver.heaveVelocity * h, -0.16, 0.18);
    const rollTarget = physicsClamp(
        Math.atan((driver.accelerationLat * spec.cgHeight) / (physicsGravity * trackWidth * 0.42)),
        -0.18,
        0.18,
      ),
      pitchTarget = physicsClamp(
        Math.atan((driver.accelerationLong * spec.cgHeight) / (physicsGravity * wheelbase * 4)),
        -0.055,
        0.055,
      );
    driver.roll = physicsDamp(driver.roll, rollTarget, 7, h);
    driver.pitch = physicsDamp(driver.pitch, pitchTarget, 5, h);
    driver.braking = brake > 0.1 || input.drift;
    driver.spin = physicsWheelAt(driver, 0).rotation;

    telemetry.engineForce += totalEngineForce / stepCount;
    telemetry.brakeForce += totalBrakeForce / stepCount;
    telemetry.longitudinalForce += (sumLongitudinal - aeroDrag + mass * gravityLong) / stepCount;
    telemetry.lateralForce += (sumLateral - lateralAeroDrag + mass * gravityLat) / stepCount;
    telemetry.normalLoad += totalNormalLoad / stepCount;
    telemetry.combinedSlip = Math.max(telemetry.combinedSlip, maximumCombinedSlip);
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

function solveTrackBarriers(drivers: Driver[], _course: Road, _dt: number): CollisionEvent[] {
  const events: CollisionEvent[] = [],
    barrier = trackProfile.barrier;
  for (const driver of drivers) {
    const spec = physicsSpec(driver),
      shape = physicsObb(driver, spec);
    for (const side of [-1, 1]) {
      const outward = { s: 0, x: side },
        farthest = physicsSupport(shape.corners, outward, true),
        penetration = side * farthest.x - barrier;
      if (penetration <= 0) continue;
      const point = { s: farthest.s, x: side * barrier },
        velocity = physicsVelocityAt(driver, point),
        closingSpeed = Math.max(0, physicsDot(velocity, outward)),
        inverseNormal = physicsInverseMassAt(driver, point, outward),
        restitution = closingSpeed > 3 ? 0.08 : 0,
        normalImpulse =
          closingSpeed > 0.025 && inverseNormal > 1e-9
            ? ((1 + restitution) * closingSpeed) / inverseNormal
            : 0;
      let tangentImpulse = 0;
      if (normalImpulse > 0) {
        physicsApplyImpulse(driver, physicsScale(outward, -normalImpulse), point);
        const tangent = { s: 1, x: 0 },
          tangentVelocity = physicsDot(physicsVelocityAt(driver, point), tangent),
          inverseTangent = physicsInverseMassAt(driver, point, tangent);
        if (inverseTangent > 1e-9) {
          tangentImpulse = physicsClamp(
            -tangentVelocity / inverseTangent,
            -0.48 * normalImpulse,
            0.48 * normalImpulse,
          );
          physicsApplyImpulse(driver, physicsScale(tangent, tangentImpulse), point);
        }
      }

      const correction = Math.max(0, penetration - 0.012);
      if (correction > 0) driver.x -= side * correction;
      if (closingSpeed > 0.05 && normalImpulse > 0) {
        const energy = (0.5 * closingSpeed * closingSpeed) / Math.max(1e-8, inverseNormal);
        events.push({
          a: driver,
          b: null,
          kind: 'barrier',
          impulse: Math.hypot(normalImpulse, tangentImpulse),
          energy,
          closingSpeed,
          contactX: point.x,
          contactS: point.s,
          regionA: physicsContactRegion(driver, point, spec),
        });
      }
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
