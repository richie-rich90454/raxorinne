const names: readonly [string, string, string, string, string, string, string, string] = [
  'AYO',
  'RIO',
  'NOA',
  'MIA',
  'JIN',
  'LEX',
  'SOL',
  'ZEE',
];
function newDriver(s = 0, x = 0, car = cfg.car): Driver {
  const spec = itemAt(cars, car),
    staticLoad = (spec.mass * 9.81) / 4;
  return {
    s,
    x,
    previousS: s,
    previousX: x,
    previousYaw: 0,
    v: 0,
    lat: 0,
    yaw: 0,
    steer: 0,
    spin: 0,
    roll: 0,
    pitch: 0,
    yawRate: 0,
    heave: 0,
    heaveVelocity: 0,
    accelerationLong: 0,
    accelerationLat: 0,
    engineRpm: spec.idleRpm,
    car,
    pendingGear: 0,
    collisionCooldown: 0,
    stuckTime: 0,
    reverseTime: 0,
    wheels: [
      createWheelState(staticLoad, true),
      createWheelState(staticLoad, true),
      createWheelState(staticLoad, true),
      createWheelState(staticLoad, true),
    ],
    damage: createVehicleDamage(),
    drift: 0,
    gear: 1,
    rpm: 0.14,
    shifting: 0,
    charge: 0.54,
    boosting: false,
    braking: false,
    burst: 0,
    wall: 0,
    hit: 0,
  };
}
class Race {
  player: Driver;
  elapsed: number;
  count: number;
  traffic: TrafficDriver[];
  done: boolean;
  events: { text: string; style: string; until: number };
  near: number;
  drafted: number;
  top: number;
  draft: boolean;
  combo: number;
  points: number;
  chain: number;
  cleanTime: number;
  pass: number;
  slipTime: number;
  impact: number;
  rank: number;
  gates: number;
  lastGate: number;
  region: number;
  previous: BestRecord | null;
  history: GhostSample[];
  ghost: GhostSample[] | null;
  rng: () => number;
  personal: boolean;
  aiContactCount: number;
  lastAiContact: {
    a: number;
    b: number;
    closingSpeed: number;
    impulse: number;
    gap: number;
    sideGap: number;
  } | null;
  finishStandings: {
    id: number;
    name: string;
    place: number;
    distance: number;
    speed: number;
    finished: boolean;
  }[];
  stored: boolean | undefined = undefined;
  ghostSaved: boolean | undefined = undefined;
  nextTraffic = 0;
  reverseHeld = false;
  onSound: ((name: string) => void) | undefined;

  constructor() {
    this.player = newDriver(0, -1.96, cfg.car);
    this.elapsed = 0;
    this.count = 3;
    this.traffic = [];
    this.done = false;
    this.events = { text: '', style: '', until: 0 };
    this.near = 0;
    this.drafted = 0;
    this.top = 0;
    this.draft = false;
    this.combo = 0;
    this.points = 0;
    this.chain = 1;
    this.cleanTime = 0;
    this.pass = 0;
    this.slipTime = 0;
    this.impact = 0;
    this.rank = 8;
    this.gates = 0;
    this.lastGate = -1;
    this.region = road.kind;
    this.previous = read(bestKey(), null);
    this.history = [];
    this.ghost = null;
    this.rng = random(road.seed + 377);
    this.personal = false;
    this.aiContactCount = 0;
    this.lastAiContact = null;
    this.finishStandings = [];
    if (cfg.mode === 0)
      for (let i = 0; i < 7; i++) {
        const pack = floor(i / 2),
          laneGoal = itemAt([-5.7, 1.9, 5.7, -1.9], pack),
          o = newDriver(7 + pack * 9 + (i % 2) * 36, laneGoal, i % cars.length);
        const traffic = Object.assign(o, {
          id: i,
          goal: laneGoal,
          laneGoal,
          decide: i * 0.27,
          level: 0,
          hit: 0,
          aggression: clamp(0.22 + (i % 4) * 0.17 + (cfg.difficulty - 1) * 0.12, 0.08, 0.95),
          caution: clamp(0.22 + ((i + 2) % 4) * 0.12 - (cfg.difficulty - 1) * 0.1, 0.08, 0.9),
          consistency: clamp(0.68 + (i % 3) * 0.09 + (cfg.difficulty - 1) * 0.08, 0.4, 0.98),
        });
        this.traffic.push(traffic);
      }
    if (cfg.mode === 1 && cfg.ghost) {
      const trace = read('ghost', null);
      if (trace?.key === courseID() && trace.data?.length) this.ghost = trace.data;
    }
    if (cfg.mode === 3) {
      this.nextTraffic = 112;
      this.spawn();
    }
  }
  signal(text: string, style = '', life = 1.45): void {
    this.events = { text, style, until: this.elapsed + life };
  }
  sound(name: string): void {
    this.onSound?.(name);
  }
  shift(n: number): void {
    const a = this.player;
    if (n !== -1 && (n < 1 || n > 6)) return;
    if (a.shifting > 0 || n === a.gear || n === a.pendingGear) return;
    const leavingReverse = a.gear === -1;
    if ((n === -1 || leavingReverse) && abs(a.v) > 1.4) {
      a.pendingGear = n;
      this.signal(n === -1 ? 'BRAKING TO REVERSE' : 'BRAKING TO DRIVE', 'good', 1.1);
      return;
    }
    a.gear = n;
    a.pendingGear = 0;
    a.shifting = n === -1 || leavingReverse ? 0.06 : 0.146;
    if (n === -1) this.signal('REVERSE', 'good', 1.1);
    else if (leavingReverse) this.signal('DRIVE', 'good', 1.1);
    this.sound('shift');
  }
  aids(): PhysicsAids {
    return {
      abs: cfg.abs,
      traction: cfg.traction,
      stability: cfg.stability,
      steeringAssist: cfg.assist / 100,
      downforce: 0.65 + cfg.grip * 0.007,
    };
  }
  recover(): void {
    if (this.done || this.count > 0) return;
    const p = this.player,
      spec = itemAt(cars, p.car),
      hadDamage = p.damage.body + p.damage.engine + p.damage.steering + p.damage.brakes > 0.01;
    p.x = clamp(p.x, -6.45, 6.45);
    p.v = 0;
    p.lat = 0;
    p.yaw = 0;
    p.yawRate = 0;
    p.steer = 0;
    p.drift = 0;
    p.roll = 0;
    p.pitch = 0;
    p.heave = 0;
    p.gear = 1;
    p.pendingGear = 0;
    p.stuckTime = 0;
    p.reverseTime = 0;
    p.braking = false;
    p.boosting = false;
    p.heaveVelocity = 0;
    for (let index = 0; index < p.wheels.length; index++) {
      const wheel = p.wheels[index];
      if (!wheel) continue;
      wheel.omega = 0;
      wheel.suspension = (spec.mass * 9.81) / (4 * spec.springRate);
      wheel.normalLoad = (spec.mass * 9.81) / 4;
      wheel.contact = true;
      wheel.surface = road.surfaceAt(p.s, p.x).kind;
      wheel.suspensionVelocity = 0;
      wheel.slipRatio = 0;
      wheel.slipAngle = 0;
      wheel.forceLong = 0;
      wheel.forceLat = 0;
    }
    p.damage.body *= 0.82;
    p.damage.front *= 0.82;
    p.damage.rear *= 0.82;
    p.damage.left *= 0.82;
    p.damage.right *= 0.82;
    p.damage.engine *= 0.52;
    p.damage.steering *= 0.52;
    p.damage.brakes *= 0.52;
    p.damage.tires = p.damage.tires.map((value) => value * 0.68) as VehicleDamage['tires'];
    p.damage.suspension = p.damage.suspension.map(
      (value) => value * 0.52,
    ) as VehicleDamage['suspension'];
    this.crash(0.24);
    this.signal(hadDamage ? 'Recovered · repairs applied' : 'Recovered');
  }
  handleContacts(events: CollisionEvent[]): void {
    for (const event of events) {
      const a = event.a,
        b = event.b,
        nonPlayerVehicleContact = Boolean(b && a !== this.player && b !== this.player),
        cooldownActive = a.collisionCooldown > 0 || Boolean(b && b.collisionCooldown > 0);
      if (nonPlayerVehicleContact) {
        this.aiContactCount++;
        this.lastAiContact = {
          a: a.id ?? -1,
          b: b?.id ?? -1,
          closingSpeed: event.closingSpeed,
          impulse: event.impulse,
          gap: b ? b.s - a.s : 0,
          sideGap: b ? b.x - a.x : 0,
        };
      }
      if (cooldownActive) continue;
      if (event.closingSpeed < 0.5) continue;
      if (event.impulse < 450) {
        a.collisionCooldown = 0.32;
        if (b) b.collisionCooldown = 0.32;
        continue;
      }
      const severity = cfg.damage / 100,
        impact = clamp(event.closingSpeed / 18, 0.16, 1);
      a.collisionCooldown = 0.32;
      a.hit = 0.32;
      if (a !== this.player) a.touched = true;
      if (b) {
        b.collisionCooldown = 0.32;
        b.hit = 0.32;
        if (b !== this.player) b.touched = true;
      }
      if (severity > 0)
        applyContactDamage(event, severity, event.kind === 'vehicle' ? this.player : undefined);
      if (a === this.player || b === this.player) {
        this.crash(impact);
        const player = a === this.player ? a : b;
        if (player && severity > 0 && player.damage.body > 0.05)
          this.signal('Impact · check handling', 'warn', 1.8);
      }
    }
  }
  spawn(): void {
    this.nextTraffic = max(this.nextTraffic, this.player.s + 110);
    while (this.nextTraffic < this.player.s + 610 && this.traffic.length < 30) {
      const s = this.nextTraffic,
        l = floor(this.rng() * 2),
        v = 12 + this.rng() * 9;
      const put = (lane: number, speed: number): void => {
        if (this.traffic.some((o) => o.lane === lane && abs(s - o.s) < 120)) return;
        const id = floor(this.rng() * names.length),
          car = id % cars.length,
          o = newDriver(s, lane * 9.2 - 4.6, car);
        const traffic = Object.assign(o, {
          v: speed,
          id,
          hit: 0,
          pace: speed,
          lane,
          aggression: clamp(0.2 + (id % 4) * 0.17 + (cfg.difficulty - 1) * 0.12, 0.08, 0.95),
          caution: clamp(0.23 + ((id + 2) % 4) * 0.11 - (cfg.difficulty - 1) * 0.1, 0.08, 0.9),
          consistency: clamp(0.7 + (id % 3) * 0.08 + (cfg.difficulty - 1) * 0.08, 0.4, 0.98),
        });
        for (const wheel of traffic.wheels) wheel.omega = speed / itemAt(cars, car).wheelRadius;
        this.traffic.push(traffic);
      };
      put(l, v);
      this.nextTraffic += (54 + this.rng() * 104) * itemAt([1.46, 1, 0.68], cfg.flow);
    }
  }
  getGhost(): Driver | null {
    if (!this.ghost) return null;
    const i = floor(this.elapsed * 10),
      t = this.elapsed * 10 - i,
      a = this.ghost[i],
      b = this.ghost[i + 1];
    if (!a || !b) return null;
    return Object.assign(newDriver(mix(a[0], b[0], t) * 0.1, mix(a[1], b[1], t) * 0.01), {
      yaw: mix(a[2], b[2], t) * 0.001,
    });
  }
  predict(o: TrafficDriver, plannedGoals?: Map<TrafficDriver, number>): void {
    const v = o.v,
      look = max(14, abs(v) * (0.65 + o.caution * 0.2)),
      far = road.frame(o.s + look),
      next = road.frame(o.s + look * 1.8);
    o.level = max(abs(far.bend), abs(next.bend) * 0.91, abs(road.frame(o.s).bend) * 0.85);
    const options: readonly [number, number, number, number] = [-6.04, -2.03, 2.03, 6.04];
    let best = Infinity;
    const preferred = clamp(-Math.sign(far.bend) * (0.9 + o.aggression * 1.35), -5.6, 5.6);
    for (const d of options) {
      let cost =
        abs(d - o.x) * (0.38 + o.consistency * 0.16) +
        abs(d - (o.goal ?? o.x)) * 0.85 +
        abs(d - preferred) * 0.045;
      for (const other of [this.player, ...this.traffic])
        if (other !== o) {
          const time = 0.65,
            gap = other.s + other.v * time - (o.s + o.v * time),
            otherGoal =
              other === this.player
                ? other.x
                : (plannedGoals?.get(other as TrafficDriver) ??
                  (other as TrafficDriver).goal ??
                  other.x);
          const closing = gap > 0 ? max(0, o.v - other.v) : max(0, other.v - o.v);
          for (const time of [0.35, 0.7, 1.05, 1.4, 1.75]) {
            const projectedGap = gap + (other.v - o.v) * (time - 0.65),
              ownProgress = clamp(time * 0.55, 0, 1),
              otherProgress = clamp(time * 0.55, 0, 1),
              projectedOwnX =
                o.x + (d - o.x) * ownProgress + (o.v * sin(o.yaw) + o.lat) * time * 0.55,
              projectedOtherX =
                other.x +
                (otherGoal - other.x) * otherProgress +
                (other.v * sin(other.yaw) + other.lat) * time * 0.55,
              projectedSideGap = projectedOwnX - projectedOtherX,
              ownSpec = itemAt(cars, o.car),
              otherSpec = itemAt(cars, other.car),
              sideClearance =
                ownSpec.bodyWidth * 0.5 +
                otherSpec.bodyWidth * 0.5 +
                abs(sin(o.yaw)) * ownSpec.bodyLength * 0.5 +
                abs(sin(other.yaw)) * otherSpec.bodyLength * 0.5 +
                1.15,
              longitudinalRisk = clamp(1 - abs(projectedGap) / 6.2, 0, 1),
              lateralRisk = clamp(1 - abs(projectedSideGap) / sideClearance, 0, 1);
            cost += longitudinalRisk * lateralRisk * (58 + o.caution * 24 + closing * 1.1);
          }
        }
      cost += this.rng() * (1 - o.consistency) * 0.5;
      if (cost < best) {
        best = cost;
        o.goal = d;
      }
    }
  }
  updateOpponents(dt: number): void {
    const p = this.player,
      free = cfg.mode === 3;
    if (free) {
      this.traffic = this.traffic.filter((o) => o.s > p.s - 96 && o.s < p.s + 820);
      this.nextTraffic = min(this.nextTraffic + dt * min(26, max(0, p.v)), p.s + 650);
      this.spawn();
    }
    const plannedGoals = new Map(this.traffic.map((o) => [o, o.goal ?? o.x]));
    const dueForReplan: TrafficDriver[] = [];
    for (const o of this.traffic) {
      o.hit = max(0, (o.hit ?? 0) - dt);
      if (free) {
        if (o.lane !== undefined) o.goal = o.lane * 9.2 - 4.6;
        continue;
      }
      if (cfg.mode === 0) {
        if (o.laneGoal !== undefined) o.goal = o.laneGoal;
        continue;
      }
      o.decide = (o.decide ?? 0) - dt;
      if (o.decide <= 0) dueForReplan.push(o);
    }
    if (!free && dueForReplan.length > 0) {
      for (const o of dueForReplan) {
        this.predict(o, plannedGoals);
        plannedGoals.set(o, o.goal ?? o.x);
        o.decide = mix(0.16, 0.7, o.consistency) + this.rng() * 0.12;
      }
    }
    let draft = false;
    for (const o of this.traffic) {
      let gap = o.s - p.s;
      const spec = itemAt(cars, o.car),
        paceSlot = ((o.id ?? 0) % 7) - 3,
        lookAhead = road.frame(o.s + max(14, abs(o.v) * (0.8 + o.caution * 0.16))),
        surface = road.surfaceAt(o.s, o.x),
        cornerLimit = sqrt(
          (surface.friction *
            9.81 *
            (free
              ? 0.48
              : clamp(
                  0.3 + o.aggression * 0.08 + o.consistency * 0.06 + paceSlot * 0.008,
                  0.26,
                  0.5,
                ))) /
            max(0.0008, abs(lookAhead.bend)),
        ),
        suspensionDamage = o.damage.suspension.reduce((sum, value) => sum + value, 0) / 4,
        tireDamage = o.damage.tires.reduce((sum, value) => sum + value, 0) / 4,
        mechanicalDamage =
          o.damage.engine * 0.34 +
          o.damage.steering * 0.32 +
          suspensionDamage * 0.22 +
          tireDamage * 0.12,
        cruise = free
          ? (o.pace ?? spec.v * 0.38) *
            clamp(0.94 + o.consistency * 0.08 + o.aggression * 0.04, 0.92, 1.08)
          : spec.v *
            clamp(0.58 + o.consistency * 0.05 + o.aggression * 0.03 + paceSlot * 0.012, 0.55, 0.76);
      let targetSpeed = min(cruise, cornerLimit) * (1 - min(0.24, mechanicalDamage * 0.24));
      for (const other of [p, ...this.traffic]) {
        const ahead = other.s - o.s;
        if (other !== o && ahead > 0 && ahead < 100) {
          const otherGoal = other === p ? other.x : ((other as TrafficDriver).goal ?? other.x),
            pathGap = abs((o.goal ?? o.x) - otherGoal),
            closing = max(0, o.v - other.v);
          if (pathGap < (free ? 3.2 : 5.5)) {
            if (free) {
              const safeGap = 24 + closing * 0.85 + (closing * closing) / 16,
                response = clamp((safeGap + 18 - ahead) / 30),
                safeSpeed = other.v - max(2.6, closing * 0.9 + 1.8) * response;
              if (response > 0) targetSpeed = min(targetSpeed, max(0, safeSpeed));
            } else {
              const stoppingGap = 24 + closing * 0.7 + (closing * closing) / 14,
                response = clamp((stoppingGap + 12 - ahead) / max(8, stoppingGap * 0.4)),
                safeSpeed = other.v - max(2, closing * 0.8 + 1.5) * response;
              if (response > 0) targetSpeed = min(targetSpeed, max(0, safeSpeed));
            }
          }
        }
      }
      const error = (o.goal ?? o.x) - o.x,
        feedForward = atan(spec.wheelbase * lookAhead.bend),
        lateralVelocity = o.v * sin(o.yaw) + o.lat,
        targetLateralVelocity = clamp(error * 0.72, -4.5, 4.5),
        targetHeading = Math.asin(
          clamp(
            ((targetLateralVelocity - o.lat) / max(6, abs(o.v))) * (o.v < 0 ? -1 : 1),
            -0.55,
            0.55,
          ),
        ),
        headingError = atan2(sin(targetHeading - o.yaw), cos(targetHeading - o.yaw)),
        rawSteer = clamp(
          (feedForward + headingError * 2.3 - o.yawRate * 0.12) / spec.steerAngle,
          -1,
          1,
        ),
        steerDirection = o.gear === -1 ? -1 : 1,
        directedSteer = rawSteer * steerDirection,
        steer = directedSteer;
      if (abs(o.v) < 2 && (abs(error) > 1.8 || abs(o.yaw) > 0.8)) o.stuckTime += dt;
      else o.stuckTime = max(0, o.stuckTime - dt * 0.65);
      if (o.stuckTime > 1.2 && abs(o.v) < 1.4 && o.gear > 0) {
        o.pendingGear = -1;
        o.reverseTime = 0;
      }
      if (o.gear === -1) {
        o.reverseTime += dt;
        if (o.reverseTime > 1.2) o.pendingGear = 1;
      }
      const reversing = o.gear === -1,
        runoffBrake =
          cfg.stability && !reversing && abs(o.x) > 5.8 && o.x * lateralVelocity > 0
            ? clamp((abs(o.x) - 5.8) * 0.2 + abs(lateralVelocity) * 0.055, 0, 0.48)
            : 0,
        brakeForTarget = reversing ? 0 : max(runoffBrake, clamp((o.v - targetSpeed - 0.9) * 0.24)),
        gasForTarget = reversing ? 0.7 : clamp((targetSpeed - o.v + 1.1) * 0.28),
        pending = o.pendingGear !== 0,
        aiInput: InputState = {
          gas: pending ? 0 : gasForTarget,
          brake: pending ? 1 : brakeForTarget,
          steer,
          drift: false,
          boost:
            !reversing && o.charge > 0.45 && targetSpeed - o.v > 8 && abs(lookAhead.bend) < 0.003,
          back: false,
          reverse: false,
        };
      if (o.pendingGear && abs(o.v) < 1.4) {
        o.gear = o.pendingGear;
        o.pendingGear = 0;
        o.shifting = 0.08;
      }
      stepVehiclePhysics(o, aiInput, spec, road, this.aids(), dt);
      o.collisionCooldown = max(0, o.collisionCooldown - dt);
      gap = o.s - p.s;
      const dx = p.x - o.x,
        dis = abs(dx);
      if (gap > 4.28 && gap < 28 && dis < 2.7 && p.v > 24) draft = true;
      if (!o.passed && gap < -4.42) {
        o.passed = true;
        if (!o.touched && p.v > 25 && dis < 3.5) {
          this.near++;
          p.charge = clamp(p.charge + 0.138);
          this.signal('Close pass   +14%', 'good');
          this.sound('bonus');
        }
        if (free) {
          this.pass++;
          if (!o.touched) this.cleanTime++;
        }
      }
      if (!free && gap > 6) o.passed = false;
    }
    this.draft = draft;
    if (draft) {
      p.charge = clamp(p.charge + dt * 0.195);
      this.drafted += dt;
    }
    if (!free) this.rank = 1 + this.traffic.filter((o) => o.s > p.s).length;
  }
  crash(n: number): void {
    if (this.impact < 0.13) this.sound('hit');
    this.impact = max(n, this.impact);
    this.combo = 0;
    this.chain = 1;
    this.slipTime = 0;
    this.cleanTime = 0;
  }
  bank(): void {
    if (this.combo >= 30) {
      const earned = round(this.combo * this.chain);
      this.points += earned;
      this.signal('Drift   +' + earned.toLocaleString(), 'good');
      this.player.charge = clamp(this.player.charge + min(0.38, this.combo * 0.000064));
    }
    this.combo = 0;
    this.chain = 1;
  }
  tick(dt: number, I: InputState): void {
    if (this.done) return;
    const p = this.player,
      baseCar = itemAt(cars, p.car),
      car: CarPreset = {
        ...baseCar,
        finalDrive: baseCar.finalDrive * (0.7 + cfg.gearRatio * 0.006),
        brakeTorque: baseCar.brakeTorque * (0.72 + cfg.brakes * 0.0056),
      };
    if (this.count > 0) {
      const last = Math.ceil(this.count);
      this.count = max(0, this.count - dt);
      p.rpm = damp(p.rpm, I.gas ? 0.76 + 0.1 * sin(this.count * 28) : 0.15, 12, dt);
      this.reverseHeld = I.reverse;
      if (Math.ceil(this.count) < last) this.sound(this.count ? 'tick' : 'go');
      if (this.count === 0) {
        this.signal('GO!', 'go', 0.74);
        if (cfg.mode === 1) this.history.push([0, round(p.x * 100), 0]);
      }
      return;
    }
    this.elapsed += dt;
    if (road.tour && this.region !== road.region(p.s)) {
      this.region = road.region(p.s);
      if (p.s > 400) {
        this.signal(itemAt(courses, this.region).name, 'good', 2.6);
        this.sound('bonus');
      }
    }
    this.impact = max(0, this.impact - dt * 2.8);
    const last = p.s;
    if (I.reverse && !this.reverseHeld) this.shift(p.gear === -1 || p.pendingGear === -1 ? 1 : -1);
    this.reverseHeld = I.reverse;
    if (p.pendingGear && abs(p.v) < 1.4) {
      const wasReverse = p.gear === -1;
      p.gear = p.pendingGear;
      p.pendingGear = 0;
      p.shifting = wasReverse || p.gear === -1 ? 0.06 : 0.12;
      if (p.gear === -1) this.signal('REVERSE', 'good', 1.1);
      else if (wasReverse) this.signal('DRIVE', 'good', 1.1);
      this.sound('shift');
    }
    p.shifting = max(0, p.shifting - dt);
    p.burst = max(0, p.burst - dt);
    p.collisionCooldown = max(0, p.collisionCooldown - dt);
    if (!cfg.manual && p.gear > 0 && p.pendingGear === 0) {
      if (p.engineRpm > car.redline * 0.91 && p.gear < car.gearRatios.length)
        this.shift(p.gear + 1);
      else if (p.engineRpm < car.redline * 0.39 && p.gear > 1 && p.v > 12) this.shift(p.gear - 1);
    }
    const playerInput: InputState = p.pendingGear
      ? { ...I, gas: 0, brake: 1, boost: false, drift: false }
      : I;
    const wasBoosting = p.boosting,
      steeringSpeed = hypot(p.v, p.lat),
      steeringSurfaceGrip = road.surfaceAt(p.s, p.x).friction * car.grip,
      countersteering = abs(p.yaw) > 0.18 && playerInput.steer * p.yaw < 0,
      speedSteeringAuthority = clamp(
        max(
          0.2,
          atan(
            (steeringSurfaceGrip * 9.81 * car.wheelbase) / max(9, steeringSpeed * steeringSpeed),
          ) / car.steerAngle,
        ),
        0.2,
        1,
      ),
      steeringAuthority =
        cfg.stability && cfg.mode !== 2 && !playerInput.drift && p.drift <= 0.25
          ? countersteering
            ? max(speedSteeringAuthority, 0.65)
            : speedSteeringAuthority
          : 1,
      runoffBrake =
        cfg.stability &&
        cfg.mode !== 2 &&
        !playerInput.drift &&
        abs(p.x) > 6.8 &&
        (p.x * (p.v * sin(p.yaw) + p.lat) > 0 || (abs(p.x) > 6.5 && p.x * p.yaw > 0.1))
          ? clamp(
              (abs(p.x) - 6.8) * 0.12 +
                abs(p.v * sin(p.yaw) + p.lat) * 0.01 +
                max(0, p.x * p.yaw - 0.1) * 0.03,
              0,
              0.05,
            )
          : 0,
      assistedInput =
        runoffBrake > playerInput.brake ? { ...playerInput, brake: runoffBrake } : playerInput;
    p.steer = damp(
      p.steer,
      assistedInput.steer * steeringAuthority,
      6 + cfg.sensitivity * 0.138,
      dt,
    );
    stepVehiclePhysics(p, { ...assistedInput, steer: p.steer }, car, road, this.aids(), dt);
    if (p.boosting && !wasBoosting) this.sound('boost');
    p.braking = assistedInput.brake > 0.1 || assistedInput.drift;
    p.rpm = clamp((p.engineRpm - car.idleRpm) / (car.redline - car.idleRpm));
    if (p.drift > 0.25 && abs(p.yaw) > 0.161 && p.v > 12 && p.collisionCooldown <= 0) {
      this.combo += dt * p.v * abs(p.yaw) * 23;
      this.slipTime = 0.86;
      this.chain = 1 + min(4, floor(this.combo / 1500)) * 0.5;
      p.charge = clamp(p.charge + dt * 0.082);
    } else if (this.combo > 0) {
      this.slipTime -= dt;
      if (this.slipTime <= 0) this.bank();
    }
    this.top = max(this.top, p.v);
    this.updateOpponents(dt);
    const contacts = solveVehicleContacts([p, ...this.traffic], dt, p),
      barriers = solveTrackBarriers([p, ...this.traffic], road, dt);
    this.handleContacts([...contacts, ...barriers]);
    for (const driver of [p, ...this.traffic]) {
      physicsRecoverEdgeDrift(driver, dt);
      physicsConstrainDrivingState(driver, itemAt(cars, driver.car), road);
    }
    const g = this.lastGate + 1,
      at = road.gateAt(g);
    if (last <= at && p.s >= at && at < road.end - 60) {
      this.gates++;
      this.lastGate++;
      if (Math.sign(p.x || 1) === road.gate(g)) {
        p.burst = 2.04;
        this.signal('Surge   2s', 'surge');
      } else {
        p.charge = 1;
        this.signal('Boost full', 'good');
        this.sound('bonus');
      }
    }
    if (cfg.mode === 1 && this.history.length <= this.elapsed * 10)
      this.history.push([round(p.s * 10), round(p.x * 100), round(p.yaw * 1000)]);
    if (p.s >= road.end) this.finish();
  }
  finish(): void {
    if (this.done) return;
    if (cfg.mode === 0) {
      const order = [
        ...this.traffic.map((driver) => ({ id: driver.id, driver })),
        { id: 7, driver: this.player },
      ].sort((a, b) => b.driver.s - a.driver.s);
      this.finishStandings = order.map(({ id, driver }, index) => ({
        id,
        name: id === 7 ? 'YOU' : (names[id] ?? 'RIVAL'),
        place: index + 1,
        distance: max(0, road.end - driver.s),
        speed: driver.v,
        finished: driver.s >= road.end,
      }));
      this.rank = this.finishStandings.find((standing) => standing.id === 7)?.place ?? this.rank;
    }
    this.bank();
    this.done = true;
    this.player.boosting = false;
    this.sound('finish');
    const value = itemAt([this.elapsed, this.elapsed, this.points, this.player.s], cfg.mode);
    this.personal =
      !this.previous || (cfg.mode < 2 ? value < this.previous.value : value > this.previous.value);
    if (this.personal && value > 0) {
      this.stored = save(bestKey(), { value, car: cfg.car });
      if (cfg.mode === 1 && this.stored)
        this.ghostSaved = save('ghost', { data: this.history, key: courseID() });
    }
  }
}
