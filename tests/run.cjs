// Run with Node 20 or later. The simulation has no DOM or renderer dependency.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const ts = require('typescript');
const src = ['core', 'physics', 'race', 'series']
  .map(
    (n) =>
      ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', n + '.ts'), 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
      }).outputText,
  )
  .join('\n');
const db = new Map();
const localStorage = { getItem: (key) => db.get(key) || null, setItem: (key, v) => db.set(key, v) };
function tests() {
  let count = 0;
  function check(label, run) {
    if (process.env.TEST_ONLY && process.env.TEST_ONLY !== label) return;
    cfg = fresh();
    cup = null;
    road = new Road(cfg);
    run();
    count++;
    console.log('PASS  ' + label);
  }
  function setup(set) {
    Object.assign(cfg, set);
    road = new Road(cfg);
    let game = new Race();
    game.count = 0;
    return game;
  }
  const dt = 1 / 120,
    base = { gas: 1, brake: 0, steer: 0, boost: false, drift: false, back: false, reverse: false };
  function advance(g, seconds, input = {}) {
    for (let i = 0; i < round(seconds / dt); i++) g.tick(dt, { ...base, ...input });
  }
  function drive(g, limit = 140) {
    let p = g.player;
    for (let i = 0; i < limit / dt && !g.done; i++) {
      const spec = itemAt(cars, p.car),
        f = road.frame(p.s + max(12, p.v * 0.8)),
        grip = road.surfaceAt(p.s, p.x).friction * spec.grip,
        curveSpeed = sqrt((grip * 9.81 * 0.4) / max(0.0008, abs(f.bend))),
        target = min(spec.v * 0.72, curveSpeed),
        targetHeading = atan2(-p.x, max(12, abs(p.v) * 0.8)),
        headingError = atan2(sin(targetHeading - p.yaw), cos(targetHeading - p.yaw)),
        steer = clamp(
          (atan(f.bend * spec.wheelbase) + headingError * 0.9) / spec.steerAngle,
          -0.78,
          0.78,
        ),
        gas = clamp((target - p.v + 1.5) * 0.26),
        brake = clamp((p.v - target - 1.5) * 0.2);
      g.tick(dt, {
        ...base,
        steer,
        gas,
        brake,
        boost: abs(f.bend) < 0.004,
      });
      assert.ok(Number.isFinite(p.v + p.x + p.s) && abs(p.x) <= 7.92);
      assert.ok(p.charge >= 0 && p.charge <= 1);
    }
  }
  function setSpeed(driver, speed) {
    driver.v = speed;
    const radius = itemAt(cars, driver.car).wheelRadius;
    for (const wheel of driver.wheels) wheel.omega = speed / radius;
  }
  function impactPair(speed, lateralOffset = 0) {
    const a = newDriver(0, 0, 0),
      b = newDriver(4.28, lateralOffset, 1);
    setSpeed(a, speed);
    setSpeed(b, -speed);
    return { a, b, events: solveVehicleContacts([a, b], dt) };
  }
  function collisionScenario(aPose, bPose) {
    const a = newDriver(aPose.s, aPose.x, 0),
      b = newDriver(bPose.s, bPose.x, 1);
    a.yaw = aPose.yaw;
    b.yaw = bPose.yaw;
    setSpeed(a, aPose.speed);
    setSpeed(b, bPose.speed);
    return { a, b, events: solveVehicleContacts([a, b], dt) };
  }
  check('Road seeds, mirrored curves, gradients and bank frames', () => {
    for (let i = 0; i < 36; i++) {
      const args = {
        ...cfg,
        seed: 'AZ' + i,
        course: i % 3,
        bends: floor(i / 3) % 3,
        terrain: floor(i / 9) % 3,
      };
      const a = new Road(args),
        b = new Road({ ...args, mirror: true }),
        c = new Road(args);
      for (let s = 0; s < 80000; s += 119) {
        let f = a.frame(s);
        assert.equal(a.x(s), c.x(s));
        assert.ok(abs(f.x + b.x(s)) < 1e-7);
        assert.ok(f.h >= 4 && abs(f.bend) < 0.08);
        assert.ok(abs(dot(f.u, f.side)) < 1e-8);
        assert.ok(abs(dot(f.u, f.f)) < 1e-8);
      }
    }
  });
  check('Seeding changes road layout and keeps gate polarity repeatable', () => {
    let a = new Road({ ...cfg, seed: 'MOUNTAIN' }),
      b = new Road({ ...cfg, seed: 'MOUNTAIN' });
    assert.notEqual(a.x(845), road.x(845));
    for (let j = 0; j < 105; j++) assert.equal(a.gate(j), b.gate(j));
  });
  check('Grid waits for countdown and all eight cars move', () => {
    let g = new Race();
    advance(g, 2);
    assert.equal(g.player.s, 0);
    assert.equal(g.traffic.length, 7);
    advance(g, 3);
    assert.ok(g.player.s > 5 && g.traffic.every((o) => o.v > 8));
  });
  check('Tire force stays inside the combined grip limit and suspension remains grounded', () => {
    const g = setup({ mode: 1 }),
      p = g.player,
      spec = itemAt(cars, p.car),
      dry = road.surfaceAt(80, 0),
      wetRoad = new Road({ ...cfg, rain: true }),
      wet = wetRoad.surfaceAt(80, 0),
      curb = road.surfaceAt(80, 8.46),
      shoulder = road.surfaceAt(80, 8.9),
      offroad = road.surfaceAt(80, 9.4);
    assert.ok(wet.friction < dry.friction);
    assert.ok(dry.friction > curb.friction && curb.friction > shoulder.friction);
    assert.ok(shoulder.friction > offroad.friction);
    setSpeed(p, 32);
    advance(g, 0.45, { gas: 0, steer: 0.55 });
    assert.ok(
      p.wheels.every((wheel) => wheel.contact && wheel.suspension >= 0 && wheel.suspension <= 0.18),
    );
    for (const wheel of p.wheels) {
      const surface = road.surfaceAt(p.s, p.x),
        force = hypot(wheel.forceLong, wheel.forceLat),
        available = surface.friction * spec.grip * wheel.normalLoad * 1.23;
      assert.ok(force <= available + 1e-6);
    }
    assert.ok(
      abs(p.roll) > 0.001,
      JSON.stringify({ roll: p.roll, lat: p.accelerationLat, yaw: p.yaw, v: p.v }),
    );
  });
  check('Reverse applies signed drivetrain force and stops before forward selection', () => {
    const g = setup({ mode: 1, manual: true });
    g.shift(-1);
    advance(g, 0.9, { gas: 1 });
    assert.equal(g.player.gear, -1);
    assert.ok(g.player.v < -2 && g.player.s < 0);
    advance(g, 2.2, { gas: 0, brake: 1 });
    assert.ok(abs(g.player.v) < 0.65);
    g.shift(1);
    advance(g, 0.9, { gas: 1 });
    assert.equal(g.player.gear, 1);
    assert.ok(g.player.v > 2);
  });
  check('Mechanical damage changes engine and brake response', () => {
    const g = setup({ mode: 1 }),
      spec = itemAt(cars, 0),
      healthyEngine = newDriver(0, 0, 0),
      damagedEngine = newDriver(0, 0, 0),
      healthyBrake = newDriver(0, 0, 0),
      damagedBrake = newDriver(0, 0, 0),
      aids = g.aids();
    setSpeed(healthyEngine, 20);
    setSpeed(damagedEngine, 20);
    damagedEngine.damage.engine = 0.8;
    stepVehiclePhysics(healthyEngine, { ...base }, spec, road, aids, dt);
    stepVehiclePhysics(damagedEngine, { ...base }, spec, road, aids, dt);
    assert.ok(healthyEngine.v > damagedEngine.v);
    setSpeed(healthyBrake, 25);
    setSpeed(damagedBrake, 25);
    damagedBrake.damage.brakes = 0.9;
    stepVehiclePhysics(healthyBrake, { ...base, gas: 0, brake: 1 }, spec, road, aids, dt);
    stepVehiclePhysics(damagedBrake, { ...base, gas: 0, brake: 1 }, spec, road, aids, dt);
    assert.ok(abs(healthyBrake.v) < abs(damagedBrake.v));
  });
  check('Impacts exchange momentum, dissipate energy, and scale damage with severity', () => {
    const light = impactPair(4),
      severe = impactPair(20);
    assert.equal(light.events.length, 1);
    assert.equal(severe.events.length, 1);
    const event = severe.events[0];
    assert.ok(event && event.closingSpeed > 35 && event.impulse > 450);
    const beforeEnergy = 0.5 * (cars[0].mass + cars[1].mass) * 20 ** 2,
      afterEnergy =
        0.5 * cars[0].mass * (severe.a.v ** 2 + severe.a.lat ** 2) +
        0.5 * cars[1].mass * (severe.b.v ** 2 + severe.b.lat ** 2) +
        0.5 * cars[0].yawInertia * severe.a.yawRate ** 2 +
        0.5 * cars[1].yawInertia * severe.b.yawRate ** 2;
    assert.ok(afterEnergy < beforeEnergy);
    assert.ok(
      abs(
        cars[0].mass * severe.a.v + cars[1].mass * severe.b.v - 20 * (cars[0].mass - cars[1].mass),
      ) < 1,
    );
    applyContactDamage(light.events[0], 0.35);
    applyContactDamage(event, 0.35);
    assert.ok(severe.a.damage.body > light.a.damage.body);
    assert.ok(severe.a.damage[event.regionA] > 0 && severe.b.damage[event.regionB] > 0);
  });
  check('Rear-end, side, and glancing contacts produce contact-specific response', () => {
    const rear = collisionScenario(
        { s: 0, x: 0, yaw: 0, speed: 8 },
        { s: -4.2, x: 0, yaw: 0, speed: 22 },
      ),
      side = collisionScenario(
        { s: 0, x: 0, yaw: 0, speed: 0 },
        { s: 0, x: 3.15, yaw: Math.PI / 2, speed: -14 },
      ),
      glancing = collisionScenario(
        { s: 0, x: 0, yaw: 0, speed: 24 },
        { s: 4.2, x: 1.6, yaw: 0, speed: 10 },
      );
    assert.ok(rear.events[0]?.closingSpeed > 10);
    assert.ok(side.events[0]?.closingSpeed > 10);
    assert.ok(glancing.events[0]?.closingSpeed > 5);
    assert.ok(abs(glancing.a.yawRate) + abs(glancing.b.yawRate) > 0.01);
  });
  check('Barrier contacts arrest outward motion and recovery restores a grounded car', () => {
    const g = setup({ mode: 1 }),
      p = g.player;
    p.x = 9.6;
    p.lat = 8;
    const before = p.lat,
      contacts = solveTrackBarriers([p], road, dt);
    assert.equal(contacts.length, 1);
    assert.ok(p.lat < before && contacts[0].closingSpeed > 0);
    p.damage.body = 0.7;
    p.damage.engine = 0.6;
    p.damage.steering = 0.5;
    p.roll = 0.1;
    p.pitch = -0.08;
    p.heave = 0.12;
    g.recover();
    assert.ok(abs(p.x) <= 6.45 && p.v === 0 && p.gear === 1);
    assert.ok(p.damage.body < 0.7 && p.damage.engine < 0.6 && p.damage.steering < 0.5);
    assert.ok(p.roll === 0 && p.pitch === 0 && p.heave === 0);
    assert.ok(p.wheels.every((wheel) => wheel.contact && wheel.normalLoad > 0));
  });
  check('Acceleration, automatic shifts, brake and steering', () => {
    let g = setup({ mode: 1 });
    advance(g, 4);
    assert.ok(g.player.gear >= 2);
    let v = g.player.v,
      x = g.player.x;
    advance(g, 0.29, { steer: 1 });
    assert.ok(g.player.x > x);
    advance(g, 4, { gas: 0, brake: 1 });
    assert.ok(abs(g.player.v) < 0.6);
    assert.ok(v > 20);
  });
  check('Manual limiter, shift interlock and boost drain', () => {
    let g = setup({ manual: true, mode: 1 });
    advance(g, 6);
    assert.equal(g.player.gear, 1);
    assert.ok(g.player.v < 35);
    g.shift(2);
    g.shift(3);
    assert.equal(g.player.gear, 2);
    advance(g, 0.6, { boost: true });
    assert.ok(g.player.v > 23 && g.player.charge < 0.54);
  });
  check('Surge and charge award different resources', () => {
    for (let d of [-1, 1]) {
      const g = setup({ mode: 1 });
      let p = g.player;
      Object.assign(p, { x: d * road.gate(0) * 3, s: 383.86, charge: 0.1 });
      setSpeed(p, 42);
      g.tick(dt, base);
      assert.equal(g.gates, 1);
      if (d === 1) assert.ok(p.burst > 1);
      else assert.equal(p.charge, 1);
    }
  });
  check('Draft refill and a clean close pass', () => {
    const g = setup({ mode: 0 });
    let o = g.traffic[0];
    g.traffic = [o];
    Object.assign(o, { x: 0, s: 20 });
    Object.assign(g.player, { x: 0 });
    setSpeed(o, 20);
    setSpeed(g.player, 40);
    g.tick(dt, base);
    assert.ok(g.draft && g.player.charge > 0.54);
    g.player.x = 3;
    g.player.s = 25;
    g.tick(dt, base);
    assert.equal(g.near, 1);
  });
  check('Drift banks on exit and a collision breaks the multiplier', () => {
    const g = setup({ mode: 2 });
    setSpeed(g.player, 24);
    advance(g, 0.38, { steer: 0.24, drift: true });
    advance(g, 0.42, { steer: -0.17, drift: true });
    assert.ok(g.combo > 30);
    advance(g, 1.5, { steer: -0.06 });
    assert.ok(g.points > 0);
    g.combo = 160;
    g.chain = 2;
    g.crash(0.8);
    assert.equal(g.combo, 0);
    assert.equal(g.chain, 1);
  });
  check('Time trial records and interpolates a matching ghost', () => {
    const g = setup({ mode: 1, length: 0 });
    drive(g);
    assert.ok(g.done && g.personal && g.ghostSaved);
    const fresh = new Race();
    fresh.elapsed = 5;
    assert.ok(fresh.getGhost().s > 20);
    const other = setup({ seed: 'NEW' });
    assert.equal(other.getGhost(), null);
  });
  check('Three courses finish with bounded state in dry and wet conditions', () => {
    for (let i = 0; i < 6; i++) {
      let g = setup({
        course: i % 3,
        seed: courses[i % 3].code,
        length: 0,
        mode: 0,
        car: i % 3,
        rain: i >= 3,
      });
      drive(g);
      assert.ok(
        g.done && g.rank <= 8 && g.rank >= 1 && g.gates >= 4,
        JSON.stringify({
          i,
          done: g.done,
          rank: g.rank,
          gates: g.gates,
          s: g.player.s,
          x: g.player.x,
          v: g.player.v,
          yaw: g.player.yaw,
          elapsed: g.elapsed,
        }),
      );
      assert.ok(g.elapsed > 15);
      assert.ok(g.traffic.every((o) => Number.isFinite(o.x + o.s + o.v)));
    }
  });
  check('Active driving outperforms throttle alone on the default Sport event', () => {
    let driveOnly = setup({ mode: 0, length: 0 });
    advance(driveOnly, 140);
    let active = setup({ mode: 0, length: 0 });
    drive(active);
    assert.ok(
      active.done &&
        active.elapsed < 140 &&
        active.player.s > driveOnly.player.s &&
        active.rank < driveOnly.rank,
      JSON.stringify({
        passive: {
          done: driveOnly.done,
          elapsed: driveOnly.elapsed,
          s: driveOnly.player.s,
          x: driveOnly.player.x,
          v: driveOnly.player.v,
          rank: driveOnly.rank,
        },
        active: {
          done: active.done,
          elapsed: active.elapsed,
          s: active.player.s,
          x: active.player.x,
          v: active.player.v,
          rank: active.rank,
        },
      }),
    );
  });
  check('Endless traffic stays bounded while regions cycle', () => {
    const g = setup({ mode: 3, flow: 2, regions: true, bends: 2 });
    drive(g, 430);
    assert.ok(
      g.player.s > 10000 && !g.done && g.pass > 20,
      JSON.stringify({
        s: g.player.s,
        v: g.player.v,
        x: g.player.x,
        yaw: g.player.yaw,
        pass: g.pass,
        elapsed: g.elapsed,
      }),
    );
    assert.ok(g.traffic.length <= 31);
    assert.equal(road.region(2310), 1);
    assert.equal(road.region(4670), 2);
    assert.equal(road.region(7000), 0);
    g.finish();
    assert.ok(g.done && g.stored);
  });
  check('Replay captures positions across cars and interpolates', () => {
    let g = setup({ mode: 0 }),
      r = new Replay();
    r.push(g);
    for (let i = 0; i < 480; i++) {
      g.tick(dt, base);
      r.push(g);
    }
    const cars = r.sample(2.5);
    assert.equal(cars.length, 8);
    assert.ok(cars[0].s > 5 && cars[0].s < g.player.s);
    assert.ok(r.samples.length < 64);
  });
  check('Cup tallies each stage once and preserves total awarded points', () => {
    globalThis.game = setup({ mode: 0, cup: true });
    cupStart();
    game.player.s = 300;
    cupPost();
    cupPost();
    assert.equal(cup.standings[0].pts, 15);
    assert.equal(
      cup.standings.reduce((t, o) => t + o.pts, 0),
      awards.reduce((a, b) => a + b, 0),
    );
  });
  assert.ok(count > 0, 'No simulation checks matched TEST_ONLY.');
  console.log(count + ' checks passed.');
}
vm.runInNewContext(src + '\n(' + tests.toString() + ')()', {
  console,
  localStorage,
  assert,
  process,
});
