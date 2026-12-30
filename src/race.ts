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
const ratios: readonly [number, number, number, number, number, number, number] = [
  0, 0.249, 0.396, 0.55, 0.705, 0.855, 1,
];
function newDriver(s = 0, x = 0): Driver {
  return {
    s,
    x,
    v: 0,
    lat: 0,
    yaw: 0,
    steer: 0,
    spin: 0,
    roll: 0,
    pitch: 0,
    drift: 0,
    gear: 1,
    rpm: 0.14,
    shifting: 0,
    charge: 0.54,
    boosting: false,
    braking: false,
    burst: 0,
    wall: 0,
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
  stored: boolean | undefined = undefined;
  ghostSaved: boolean | undefined = undefined;
  nextTraffic = 0;
  onSound: ((name: string) => void) | undefined;

  constructor() {
    this.player = newDriver(0, -1.96);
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
    if (cfg.mode === 0)
      for (let i = 0; i < 7; i++) {
        const o = newDriver(7 + i * 9, itemAt([2, -5.86, 5.93, -1.91, 2.05, -5.91, 2.1], i));
        const traffic = Object.assign(o, {
          id: i,
          skill: 0.95 + i * 0.009,
          goal: o.x,
          decide: i * 0.27,
          level: 0,
          hit: 0,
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
    if (a.shifting > 0 || n < 1 || n > 6 || n === a.gear) return;
    a.gear = n;
    a.shifting = 0.146;
    this.sound('shift');
  }
  spawn(): void {
    this.nextTraffic = max(this.nextTraffic, this.player.s + 110);
    while (this.nextTraffic < this.player.s + 610 && this.traffic.length < 30) {
      const s = this.nextTraffic,
        l = floor(this.rng() * 4),
        v = 20 + this.rng() * 19;
      const put = (lane: number, speed: number): void => {
        if (this.traffic.some((o) => o.lane === lane && abs(s - o.s) < 31)) return;
        const o = newDriver(s, lane * 4.08 - 6.12);
        const traffic = Object.assign(o, {
          v: speed,
          id: floor(this.rng() * names.length),
          hit: 0,
          lane,
        });
        this.traffic.push(traffic);
      };
      put(l, v);
      if (this.rng() < itemAt([0.19, 0.4, 0.72], cfg.flow))
        put((l + 1 + floor(2 * this.rng())) % 4, v);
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
  predict(o: TrafficDriver): void {
    const v = o.v,
      far = road.frame(o.s + max(20, v * 0.88)),
      next = road.frame(o.s + max(32, v * 1.67));
    o.level = max(abs(far.bend), abs(next.bend) * 0.91, abs(road.frame(o.s).bend) * 0.85);
    const options: readonly [number, number, number, number] = [-6.04, -2.03, 2.03, 6.04];
    let best = Infinity;
    for (const d of options) {
      let cost = abs(d - o.x) * 0.44 + abs(d - Math.sign(far.bend) * 2) * 0.12 + this.rng() * 2;
      for (const other of [this.player, ...this.traffic])
        if (other !== o && other.s - o.s > -6 && other.s - o.s < 31 && abs(d - other.x) < 3.1)
          cost += 12;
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
      this.nextTraffic = min(this.nextTraffic + dt * min(26, p.v), p.s + 650);
      this.spawn();
    }
    let draft = false;
    for (const o of this.traffic) {
      let gap = o.s - p.s;
      o.hit = max(0, (o.hit ?? 0) - dt);
      if (!free) {
        o.decide = (o.decide ?? 0) - dt;
        if (o.decide <= 0) {
          this.predict(o);
          o.decide = 0.29 + this.rng() * 0.41;
        }
        const pace =
          itemAt([0.876, 0.982, 1.071], cfg.difficulty) * (o.skill ?? 0.95) * (cfg.rain ? 0.94 : 1);
        let maxV =
          (88.7 - max(0, (o.level ?? 0) - 0.003) * 1054) * pace + clamp(-gap * 0.02, -6, 5);
        for (const k of [p, ...this.traffic])
          if (k !== o && k.s > o.s && k.s - o.s < 10 && abs(k.x - o.x) < 2.19)
            maxV = min(maxV, max(9, k.v - 2.5));
        const prev = o.v;
        o.v += clamp((maxV - o.v) * 2.2, -21, (13.1 - o.v * 0.084) * pace) * dt;
        o.braking = o.v - prev < -dt * 3;
        o.lat = damp(o.lat, clamp(((o.goal ?? o.x) - o.x) * 2.1, -6.4, 6.4), 6.4, dt);
        o.x = clamp(o.x + o.lat * dt, -7.66, 7.66);
        o.yaw = atan2(o.lat, max(20, o.v));
      } else {
        for (const k of this.traffic)
          if (k !== o && k.lane === o.lane && k.s > o.s && k.s - o.s < 14) o.v = min(o.v, k.v);
      }
      o.spin = wrap(o.spin + (o.v * dt) / 0.385, TAU);
      o.s += o.v * dt;
      gap = o.s - p.s;
      const dx = p.x - o.x,
        dis = abs(dx);
      if (gap > 4.28 && gap < 28 && dis < 2.7 && p.v > 24) draft = true;
      if (abs(gap) < 4.41 && dis < 2.05 && (o.hit ?? 0) <= 0) {
        const side = dx >= 0 ? 1 : -1;
        if (gap > 2.65 && o.v < p.v) {
          p.v = max(o.v * 0.87, min(p.v * 0.79, o.v + 1.6));
          p.s = o.s - 4.45;
        } else if (gap < -2.65 && o.v > p.v) {
          o.v = p.v * 0.85;
          o.s = p.s - 4.52;
        } else {
          p.x = clamp(o.x + side * 2.09, -7.91, 7.91);
          p.lat = side * 4.7;
          if (!free) {
            o.x = clamp(o.x - side * 0.43, -7.48, 7.48);
            o.lat = -side * 4;
          }
          p.v *= 0.965;
        }
        o.hit = 0.33;
        o.touched = true;
        this.crash(0.58);
      }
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
      car = itemAt(cars, cfg.car);
    if (this.count > 0) {
      const last = Math.ceil(this.count);
      this.count = max(0, this.count - dt);
      p.rpm = damp(p.rpm, I.gas ? 0.76 + 0.1 * sin(this.count * 28) : 0.15, 12, dt);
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
    const fr = road.frame(p.s),
      v = p.v,
      last = p.s;
    const throttle = I.gas,
      brake = I.brake;
    const ratio = (cfg.gearRatio - 50) * 0.0023,
      top = car.v * (1 + ratio) + (50 - cfg.grip) * 0.067;
    if (!cfg.manual) {
      if (p.gear < 6 && v > itemAt(ratios, p.gear) * top * 0.975) this.shift(p.gear + 1);
      else if (p.gear > 1 && v < itemAt(ratios, p.gear - 1) * top * 0.79) this.shift(p.gear - 1);
    }
    p.shifting = max(0, p.shifting - dt);
    p.burst = max(0, p.burst - dt);
    p.wall = max(0, p.wall - dt);
    const redline = itemAt(ratios, p.gear) * top,
      load = clamp(v / redline);
    p.rpm = damp(p.rpm, clamp(load + 0.094 * throttle, 0.135, 1), 17, dt);
    const burning = I.boost && p.charge > 0.002 && v > 5;
    if ((burning || p.burst > 0) && !p.boosting) this.sound('boost');
    p.boosting = burning || p.burst > 0;
    if (burning && p.burst <= 0) p.charge = max(0, p.charge - dt * 0.258);
    const turn = clamp(I.steer, -1, 1),
      response = 6 + cfg.sensitivity * 0.138;
    p.steer = damp(p.steer, turn, abs(turn) < 0.04 ? response * 1.33 : response, dt);
    const grip = car.grip * (0.89 + cfg.grip * 0.0022) * (cfg.rain ? 0.855 : 1);
    const sliding = I.drift && v > 12 && (abs(p.steer) > 0.14 || p.drift > 0.27);
    p.drift = damp(p.drift, sliding ? 1 : 0, sliding ? 5.3 : 3.9, dt);
    const drag = 0.84 + v * v * 0.00084 + abs(p.steer) * v * 0.013 + p.drift * 3.4;
    const torque =
      car.acc *
      (1 - ratio) *
      (1 - 0.34 * load) *
      (cfg.manual ? clamp(0.37 + load * 1.4, 0.45, 1) : 1);
    const engine = p.shifting > 0 || v >= redline ? 0 : torque * throttle;
    let accel = engine - drag - brake * (13 + cfg.brakes * 0.22) - fr.f[1] * 9.81;
    if (!throttle) accel -= 1.86;
    if (p.boosting) accel += v < top ? 14.9 : 10.5;
    p.v = clamp(v + dt * accel, 0, top * 1.26);
    p.braking = brake > 0.1 || I.drift;
    const assist = cfg.assist / 100,
      steerPower = (11.8 + cfg.sensitivity * 0.051) * clamp(v / 28) * grip;
    const force = (clamp(fr.bend * v * v, -72, 72) * (1 - assist * 0.77)) / grip;
    const speedTarget =
      steerPower * p.steer * (1 + p.drift * 0.23) - force * 0.314 * (1 - p.drift * 0.38);
    p.lat = damp(p.lat, speedTarget, (6.4 + assist * 3.8) * grip * (1 - p.drift * 0.66), dt);
    p.x += p.lat * dt;
    if (abs(p.x) > 7.91) {
      const sign = Math.sign(p.x);
      p.x = sign * 7.89;
      if (p.wall === 0 && v > 7) {
        p.v *= 0.785 - abs(p.lat) * 0.0043;
        this.crash(0.84);
        p.wall = 0.53;
      }
      p.lat = -sign * max(1.9, abs(p.lat) * 0.45);
      p.v = max(0, p.v - dt * 45);
    }
    p.s +=
      dt *
      p.v *
      (1 + clamp(fr.bend * p.x, -0.06, 0.06)) *
      max(0.88, 1 - 0.45 * (p.lat / max(20, v)) ** 2);
    p.spin = wrap(p.spin + (dt * v) / 0.385, TAU);
    const driftYaw = car.drift * p.drift * (0.38 * p.steer + 0.19 * Math.sign(p.lat));
    p.yaw = damp(p.yaw, clamp(atan2(p.lat, max(24, v)) * 0.79 + driftYaw, -0.76, 0.76), 8.8, dt);
    p.roll = damp(p.roll, clamp(-0.0036 * force - 0.042 * p.steer, -0.075, 0.075), 7, dt);
    p.pitch = damp(p.pitch, clamp(accel * 0.00155, -0.034, 0.02) * clamp(v / 5), 8, dt);
    if (p.drift > 0.25 && abs(p.yaw) > 0.161 && p.v > 12 && p.wall <= 0) {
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
