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
    let stalledFor = 0,
      offroadFor = 0,
      previousS = p.s,
      recoveries = 0,
      reverseRecoveries = 0,
      stalledRecoveries = 0,
      offroadRecoveries = 0,
      recoverySamples = [];
    for (let i = 0; i < limit / dt && !g.done; i++) {
      const spec = itemAt(cars, p.car),
        f = road.frame(p.s + max(12, p.v * 0.8)),
        grip = road.surfaceAt(p.s, p.x).friction * spec.grip,
        curveSpeed = sqrt((grip * 9.81 * 0.4) / max(0.0008, abs(f.bend))),
        target = min(spec.v * 0.72, curveSpeed),
        nearby = g.traffic.filter((o) => o.s - p.s > -7 && o.s - p.s < 30),
        laneOptions = [-5.7, -2.0, 2.0, 5.7],
        targetX = laneOptions.reduce((best, candidate) => {
          const cost =
            abs(candidate - p.x) * 0.42 +
            nearby.reduce((sum, o) => {
              const gap = abs(o.s - p.s),
                distance = abs(candidate - o.x);
              return sum + (distance < 3.1 ? 30 / max(1, gap) : 0);
            }, 0);
          const bestCost =
            abs(best - p.x) * 0.42 +
            nearby.reduce((sum, o) => {
              const gap = abs(o.s - p.s),
                distance = abs(best - o.x);
              return sum + (distance < 3.1 ? 30 / max(1, gap) : 0);
            }, 0);
          return cost < bestCost ? candidate : best;
        }, 0),
        targetHeading = atan2(targetX - p.x, max(12, abs(p.v) * 0.8)),
        headingError =
          atan2(sin(targetHeading - p.yaw), cos(targetHeading - p.yaw)) -
          atan2(p.lat, max(8, abs(p.v))) * 0.3,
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
      const progress = p.s - previousS;
      previousS = p.s;
      stalledFor = abs(p.v) < 1.5 && abs(progress) < 0.04 ? stalledFor + dt : 0;
      offroadFor = abs(p.x) > 7.5 ? offroadFor + dt : 0;
      if (stalledFor >= 1.5 || offroadFor >= 0.5 || abs(p.x) > 7.92) {
        if (recoverySamples.length < 8)
          recoverySamples.push({
            elapsed: g.elapsed,
            s: p.s,
            x: p.x,
            v: p.v,
            lat: p.lat,
            yaw: p.yaw,
            yawRate: p.yawRate,
            steer,
            gas,
            brake,
            stalledFor,
            offroadFor,
            nearby: g.traffic
              .filter((o) => abs(o.s - p.s) < 14 && abs(o.x - p.x) < 5)
              .map((o) => ({ s: o.s, x: o.x, v: o.v, lat: o.lat, yaw: o.yaw })),
          });
        let backedOut = false;
        if (stalledFor >= 1.5 || offroadFor >= 0.5 || abs(p.x) > 7.92) {
          const startS = p.s,
            startAbsX = abs(p.x);
          for (let shiftStep = 0; shiftStep < 30 && p.shifting > 0; shiftStep++)
            g.tick(dt, { ...base, gas: 0, brake: 1, steer: 0, boost: false });
          if (p.gear !== -1 && p.pendingGear !== -1) g.shift(-1);
          for (
            let stopStep = 0;
            stopStep < 180 && (p.pendingGear !== 0 || abs(p.v) > 1.4);
            stopStep++
          )
            g.tick(dt, { ...base, gas: 0, brake: 1, steer: 0, boost: false });
          if (p.gear !== -1 && abs(p.v) < 1.4) g.shift(-1);
          if (p.gear === -1)
            for (let reverseStep = 0; reverseStep < 240; reverseStep++)
              g.tick(dt, {
                ...base,
                gas: 0.8,
                steer: clamp(p.yaw * 0.6, -0.65, 0.65),
                boost: false,
              });
          g.shift(1);
          backedOut = abs(p.x) <= 7.5 && (p.s < startS - 0.4 || abs(p.x) < startAbsX - 0.25);
          if (backedOut) reverseRecoveries++;
        }
        if (!backedOut) {
          g.recover();
          recoveries++;
          if (stalledFor >= 1.5) stalledRecoveries++;
          if (offroadFor >= 0.5 || abs(p.x) > 7.92) offroadRecoveries++;
        }
        stalledFor = 0;
        offroadFor = 0;
      }
      assert.ok(
        Number.isFinite(p.v + p.x + p.s) && abs(p.x) <= 7.92,
        JSON.stringify({
          s: p.s,
          x: p.x,
          v: p.v,
          yaw: p.yaw,
          steer,
          gas,
          brake,
          bend: f.bend,
          target,
          wheelLoads: p.wheels.map((wheel) => wheel.normalLoad),
        }),
      );
      assert.ok(p.charge >= 0 && p.charge <= 1);
    }
    return { recoveries, reverseRecoveries, stalledRecoveries, offroadRecoveries, recoverySamples };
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
  check('One-second launch stays within the original acceleration range', () => {
    const g = setup({ mode: 1 });
    advance(g, 1);
    assert.ok(
      g.player.v >= 9.44 && g.player.v <= 14.16,
      JSON.stringify({ speed: g.player.v, position: g.player.s, gear: g.player.gear }),
    );
  });
  check('Speed-sensitive steering assist leaves room for a strong countersteer', () => {
    const g = setup({ mode: 1 });
    setSpeed(g.player, 30);
    advance(g, 0.12, { steer: -1 });
    const initialSteer = g.player.steer;
    assert.ok(Math.abs(initialSteer) < 0.35, JSON.stringify({ initialSteer }));
    g.player.yaw = 0.32;
    g.player.yawRate = 0.7;
    advance(g, 0.08, { steer: -1 });
    assert.ok(
      g.player.steer < -0.35,
      JSON.stringify({ steer: g.player.steer, yaw: g.player.yaw, yawRate: g.player.yawRate }),
    );
  });
  check('Boost and full steering stay recoverable with menu assists off', () => {
    for (const rain of [false, true]) {
      for (let car = 0; car < cars.length; car++) {
        const g = setup({
            mode: 1,
            length: 0,
            rain,
            stability: false,
            traction: false,
            highSpeedSteer: false,
            cornerBrake: false,
            wallAssist: false,
          }),
          p = g.player,
          spec = itemAt(cars, car);
        p.car = car;
        p.s = 100;
        p.x = 0;
        p.yaw = 0;
        p.yawRate = 0;
        p.lat = 0;
        p.charge = 1;
        setSpeed(p, 30);
        let peakYawRate = 0,
          peakSlipAngle = 0;
        for (let i = 0; i < 6 / dt; i++) {
          const phase = Math.floor((i * dt) / 0.72) % 4,
            steer = phase % 2 === 0 ? 1 : -1;
          stepVehiclePhysics(
            p,
            { ...base, gas: 1, brake: phase % 2, steer, boost: true, drift: phase >= 2 },
            spec,
            road,
            g.aids(),
            dt,
          );
          peakYawRate = Math.max(peakYawRate, Math.abs(p.yawRate));
          peakSlipAngle = Math.max(
            peakSlipAngle,
            Math.abs(Math.atan2(p.lat, Math.max(6, Math.abs(p.v)))),
          );
        }
        assert.ok(
          peakYawRate < 1.06 && peakSlipAngle < 0.33,
          JSON.stringify({ car, rain, peakYawRate, peakSlipAngle, speed: p.v }),
        );
        assert.ok(Number.isFinite(p.v + p.lat + p.yaw + p.yawRate));
      }
    }
  });
  check('Road edge recovery reduces outward slide without a steering snap', () => {
    const g = setup({ mode: 1 }),
      p = g.player;
    g.traffic = [];
    p.x = 7.4;
    p.yaw = 0.14;
    p.yawRate = 0.38;
    p.lat = 2.6;
    p.charge = 1;
    setSpeed(p, 30);
    advance(g, 1, { gas: 1, steer: -1, boost: true });
    assert.ok(abs(p.x) < 7.5, JSON.stringify({ x: p.x, yaw: p.yaw, lat: p.lat }));
    assert.ok(abs(p.yawRate) <= 1.06);
  });
  check('Steering responds promptly across speeds and against road curvature', () => {
    const cases = [
      [12, 0.75],
      [25, 0.6],
      [45, 0.35],
      [70, 0.25],
    ];
    for (let car = 0; car < cars.length; car++) {
      for (const [speed, minimumYawRate] of cases) {
        for (const steer of [-1, 1]) {
          const g = setup({ mode: 1, car, length: 0 }),
            p = g.player;
          p.s = 40;
          p.x = 0;
          p.yaw = 0;
          p.lat = 0;
          p.yawRate = 0;
          p.steer = 0;
          setSpeed(p, speed);
          advance(g, 0.5, { steer });
          assert.ok(
            Math.sign(p.yawRate) === steer &&
              abs(p.yawRate) >= minimumYawRate &&
              Number.isFinite(p.x + p.yaw + p.lat),
            JSON.stringify({ car, speed, steer, yawRate: p.yawRate, yaw: p.yaw, x: p.x }),
          );
        }
      }
      for (const steer of [-1, 1]) {
        const g = setup({ mode: 1, car, length: 0 }),
          p = g.player;
        p.s = 100;
        p.x = 0;
        p.yaw = 0;
        p.lat = 0;
        p.yawRate = 0;
        p.steer = 0;
        setSpeed(p, 25);
        advance(g, 0.6, { steer });
        assert.ok(
          Math.sign(p.x) === steer && abs(p.x) > 0.3,
          JSON.stringify({ car, steer, x: p.x, yaw: p.yaw, yawRate: p.yawRate }),
        );
      }
    }
  });
  check('High-speed steering, corner braking, and wall guard assists are effective', () => {
    function runAssist(set, car, setupDriver, seconds, input) {
      cfg = fresh();
      Object.assign(cfg, { mode: 1, length: 0, car, ...set });
      cup = null;
      road = new Road(cfg);
      const game = new Race();
      game.count = 0;
      game.traffic = [];
      setupDriver(game.player);
      advance(game, seconds, input);
      return game.player;
    }
    for (let car = 0; car < cars.length; car++) {
      const radius = itemAt(cars, car).wheelRadius;
      const setSpeedAt = (p, s, speed, x = 0, yaw = 0) => {
        p.s = s;
        p.x = x;
        p.yaw = yaw;
        p.lat = 0;
        p.yawRate = 0;
        p.steer = 0;
        p.v = speed;
        for (const wheel of p.wheels) wheel.omega = speed / radius;
      };
      const assistedSteer = runAssist(
        { highSpeedSteer: true, cornerBrake: false, wallAssist: false },
        car,
        (p) => setSpeedAt(p, 40, 60),
        0.5,
        { steer: 1 },
      );
      const basicSteer = runAssist(
        { highSpeedSteer: false, cornerBrake: false, wallAssist: false },
        car,
        (p) => setSpeedAt(p, 40, 60),
        0.5,
        { steer: 1 },
      );
      assert.ok(
        assistedSteer.x > basicSteer.x + 0.5 &&
          abs(assistedSteer.yawRate) > abs(basicSteer.yawRate) + 0.1,
        JSON.stringify({
          car,
          assisted: { x: assistedSteer.x, yawRate: assistedSteer.yawRate },
          basic: { x: basicSteer.x, yawRate: basicSteer.yawRate },
        }),
      );
      const brakeAssist = runAssist(
        { highSpeedSteer: true, cornerBrake: true, wallAssist: false },
        car,
        (p) => setSpeedAt(p, 30, 80),
        0.6,
        { steer: 1 },
      );
      const noBrakeAssist = runAssist(
        { highSpeedSteer: true, cornerBrake: false, wallAssist: false },
        car,
        (p) => setSpeedAt(p, 30, 80),
        0.6,
        { steer: 1 },
      );
      assert.ok(
        brakeAssist.v < noBrakeAssist.v - 1,
        JSON.stringify({ car, brakeAssist: brakeAssist.v, noBrakeAssist: noBrakeAssist.v }),
      );
      const guarded = runAssist(
        { highSpeedSteer: true, cornerBrake: false, wallAssist: true },
        car,
        (p) => setSpeedAt(p, 40, 30, 7.0, 0.25),
        0.6,
        {},
      );
      const unguarded = runAssist(
        { highSpeedSteer: true, cornerBrake: false, wallAssist: false },
        car,
        (p) => setSpeedAt(p, 40, 30, 7.0, 0.25),
        0.6,
        {},
      );
      assert.ok(
        guarded.x < unguarded.x - 0.8 && guarded.x < 7 && Number.isFinite(guarded.x + guarded.yaw),
        JSON.stringify({ car, guarded: guarded.x, unguarded: unguarded.x }),
      );
    }
  });
  check('New driving assist settings validate and default on', () => {
    assert.equal(defaults.highSpeedSteer, true);
    assert.equal(defaults.cornerBrake, true);
    assert.equal(defaults.wallAssist, true);
    assert.ok(isGameConfigPatch({ highSpeedSteer: false, cornerBrake: false, wallAssist: true }));
    assert.ok(!isGameConfigPatch({ highSpeedSteer: 'yes' }));
    assert.ok(!isGameConfigPatch({ cornerBrake: 1 }));
    assert.ok(!isGameConfigPatch({ wallAssist: null }));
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
    advance(g, 0.45, { gas: 0, steer: 0.14 });
    assert.ok(
      p.wheels.every((wheel) => wheel.contact && wheel.suspension >= 0 && wheel.suspension <= 0.18),
      JSON.stringify({
        speed: p.v,
        lateralSpeed: p.lat,
        accelerationLat: p.accelerationLat,
        roll: p.roll,
        yawRate: p.yawRate,
        wheels: p.wheels.map((wheel) => ({
          contact: wheel.contact,
          suspension: wheel.suspension,
          suspensionVelocity: wheel.suspensionVelocity,
          normalLoad: wheel.normalLoad,
        })),
      }),
    );
    for (const wheel of p.wheels) {
      const surface = road.surfaceAt(p.s, p.x),
        force = hypot(wheel.forceLong, wheel.forceLat),
        available =
          surface.friction * spec.grip * physicsTireCompoundGrip * wheel.normalLoad * 1.23;
      assert.ok(force <= available + 1e-6);
    }
    assert.ok(
      abs(p.roll) > 0.001,
      JSON.stringify({ roll: p.roll, lat: p.accelerationLat, yaw: p.yaw, v: p.v }),
    );
  });
  check(
    'Sixty-second idle suspension keeps the tires supported across the car and road set',
    () => {
      const courses = ['RIVIERA', 'REDROCK', 'GLACIER'];
      const results = [];
      for (let car = 0; car < cars.length; car++) {
        for (let course = 0; course < courses.length; course++) {
          const rain = (car + course) % 2 === 1;
          const g = setup({ mode: 1, car, course, rain, seed: courses[course] });
          let allUnloadedFor = 0,
            longestAllWheelsUnloaded = 0,
            heaveLimitTicks = 0,
            wheelUnloadedTicks = 0;
          const wheelUnsupportedFor = [0, 0, 0, 0],
            wheelLongestUnsupported = [0, 0, 0, 0];
          for (let tick = 0; tick < 60 / dt; tick++) {
            g.tick(dt, { ...base, gas: 0, brake: 0, steer: 0, drift: false, boost: false });
            const p = g.player,
              totalLoad = p.wheels.reduce((sum, wheel) => sum + wheel.normalLoad, 0);
            assert.ok(
              [p.s, p.x, p.v, p.heave, p.heaveVelocity, totalLoad].every(Number.isFinite),
              JSON.stringify({ car, course, rain, tick, s: p.s, x: p.x, v: p.v, totalLoad }),
            );
            assert.ok(
              p.wheels.every(
                (wheel) =>
                  Number.isFinite(wheel.suspension) &&
                  wheel.suspension >= 0 &&
                  wheel.suspension <= 0.18 &&
                  Number.isFinite(wheel.normalLoad) &&
                  wheel.normalLoad >= 0,
              ),
              JSON.stringify({ car, course, rain, tick, wheels: p.wheels }),
            );
            if (totalLoad <= 1) {
              allUnloadedFor += dt;
              longestAllWheelsUnloaded = max(longestAllWheelsUnloaded, allUnloadedFor);
            } else allUnloadedFor = 0;
            for (let index = 0; index < p.wheels.length; index++) {
              const wheel = p.wheels[index];
              if (wheel && (!wheel.contact || wheel.normalLoad <= 1)) {
                wheelUnloadedTicks++;
                wheelUnsupportedFor[index] = (wheelUnsupportedFor[index] ?? 0) + dt;
                wheelLongestUnsupported[index] = max(
                  wheelLongestUnsupported[index] ?? 0,
                  wheelUnsupportedFor[index] ?? 0,
                );
              } else wheelUnsupportedFor[index] = 0;
            }
            if (abs(p.heave) >= 0.159) heaveLimitTicks++;
          }
          const result = {
            car,
            course,
            rain,
            longestAllWheelsUnloaded: round(longestAllWheelsUnloaded * 1000) / 1000,
            longestWheelUnloaded: round(max(...wheelLongestUnsupported) * 1000) / 1000,
            wheelUnloadedSeconds: round(wheelUnloadedTicks * dt * 1000) / 1000,
            heaveLimitSeconds: round(heaveLimitTicks * dt * 1000) / 1000,
          };
          results.push(result);
          assert.ok(
            longestAllWheelsUnloaded <= 0.12 &&
              max(...wheelLongestUnsupported) <= 0.12 &&
              heaveLimitTicks <= 60,
            'Suspension support or heave limit exceeded in ' + JSON.stringify(result),
          );
        }
      }
      console.log('Sixty-second suspension metrics ' + JSON.stringify(results));
    },
  );
  check('Reverse applies signed drivetrain force and stops before forward selection', () => {
    const g = setup({ mode: 1, manual: true });
    g.shift(-1);
    advance(g, 0.9, { gas: 1 });
    assert.equal(g.player.gear, -1);
    assert.ok(
      g.player.v < -2 && g.player.s < 0,
      JSON.stringify({
        v: g.player.v,
        s: g.player.s,
        gear: g.player.gear,
        wheels: g.player.wheels,
      }),
    );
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
  check('AI contact telemetry counts impacts during the cooldown window', () => {
    const g = setup({ mode: 0 }),
      { a, b, events } = collisionScenario(
        { s: 0, x: 0, yaw: 0, speed: 10 },
        { s: 4.2, x: 0, yaw: 0, speed: -10 },
      );
    a.id = 0;
    b.id = 1;
    a.collisionCooldown = 0.2;
    b.collisionCooldown = 0.2;
    assert.equal(events.length, 1);
    g.handleContacts(events);
    assert.equal(g.aiContactCount, 1);
    assert.deepEqual(g.lastAiContact && [g.lastAiContact.a, g.lastAiContact.b], [0, 1]);
  });
  check('Player can PIT rivals while rival contacts cannot PIT the player', () => {
    function pitPair(playerAttacks) {
      const player = newDriver(0, 0, 0),
        rival = newDriver(1.2, 1.85, 1);
      player.yaw = 0;
      rival.yaw = 0;
      setSpeed(player, playerAttacks ? 25 : 20);
      setSpeed(rival, playerAttacks ? 20 : 25);
      player.lat = playerAttacks ? 1.6 : 0;
      rival.lat = playerAttacks ? 0 : -1.6;
      const beforePlayerYaw = player.yawRate,
        beforeRivalYaw = rival.yawRate,
        events = solveVehicleContacts([player, rival], dt, player);
      applyContactDamage(events[0], 1, player);
      return {
        events,
        playerYawChange: abs(player.yawRate - beforePlayerYaw),
        rivalYawChange: abs(rival.yawRate - beforeRivalYaw),
        playerLateralChange: abs(player.lat - (playerAttacks ? 1.6 : 0)),
        rivalLateralChange: abs(rival.lat - (playerAttacks ? 0 : -1.6)),
        playerDamage: player.damage.body,
        rivalDamage: rival.damage.body,
      };
    }
    const playerAttack = pitPair(true),
      rivalAttack = pitPair(false);
    assert.equal(playerAttack.events.length, 1);
    assert.equal(rivalAttack.events.length, 1);
    assert.ok(playerAttack.rivalYawChange > playerAttack.playerYawChange * 15);
    assert.ok(rivalAttack.playerYawChange < rivalAttack.rivalYawChange * 0.05);
    assert.ok(playerAttack.rivalLateralChange > playerAttack.playerLateralChange);
    assert.ok(rivalAttack.playerLateralChange < rivalAttack.rivalLateralChange * 0.05);
    assert.ok(playerAttack.rivalDamage > playerAttack.playerDamage * 15);
    assert.ok(rivalAttack.rivalDamage > rivalAttack.playerDamage * 15);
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
    assert.ok(
      abs(p.x) + itemAt(cars, p.car).bodyWidth * 0.5 <= trackProfile.barrier + 0.02,
      'The full body should be moved back inside the barrier after a deep overlap.',
    );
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
  check('Hard driving keeps body roll and pitch subtle and bounded', () => {
    for (let car = 0; car < cars.length; car++) {
      const g = setup({ mode: 1, car, length: 0 }),
        p = g.player;
      let maxRoll = 0,
        maxPitch = 0;
      p.s = 100;
      p.x = 0;
      setSpeed(p, 30);
      for (let i = 0; i < 4 / dt; i++) {
        const phase = Math.floor((i * dt) / 0.35) % 4;
        g.tick(dt, {
          ...base,
          gas: phase === 2 ? 0 : 1,
          brake: phase === 2 ? 1 : 0,
          steer: phase % 2 === 0 ? 1 : -1,
          drift: phase === 3,
        });
        assert.ok(Number.isFinite(p.roll + p.pitch + p.yaw + p.lat));
        maxRoll = Math.max(maxRoll, Math.abs(p.roll));
        maxPitch = Math.max(maxPitch, Math.abs(p.pitch));
      }
      assert.ok(
        maxRoll <= 0.0601 && maxPitch <= 0.0401,
        JSON.stringify({ car, maxRoll, maxPitch }),
      );
    }
  });
  check('Barrier scrape keeps speed and aligns the car without spinning', () => {
    const g = setup({ mode: 1, length: 0 }),
      p = g.player,
      spec = itemAt(cars, p.car),
      startS = 140;
    p.s = startS;
    p.x = 7.0;
    p.yaw = 0.6;
    p.yawRate = 0;
    p.v = 30;
    for (const wheel of p.wheels) wheel.omega = 30 / spec.wheelRadius;
    const events = solveTrackBarriers([p], road, dt);
    assert.equal(events.length, 1);
    assert.ok(Math.abs(p.x) <= 7.0, JSON.stringify({ x: p.x }));
    assert.ok(Math.abs(p.yaw) < 1e-6, JSON.stringify({ yaw: p.yaw }));
    assert.ok(
      Math.hypot(p.v, p.lat) > 24.5 && Math.abs(p.yawRate) < 0.1,
      JSON.stringify({ v: p.v, lat: p.lat, yawRate: p.yawRate }),
    );
    for (let i = 0; i < 1.2 / dt; i++) {
      g.tick(dt, base);
      assert.ok(Number.isFinite(p.x + p.s + p.v + p.lat + p.yaw + p.yawRate));
      assert.ok(Math.abs(p.yawRate) <= 0.82);
      assert.ok(p.v > 10, JSON.stringify({ tick: i, s: p.s, x: p.x, v: p.v, yaw: p.yaw }));
    }
    assert.ok(p.s > startS + 20, JSON.stringify({ startS, s: p.s, v: p.v }));
  });
  check('Acceleration, automatic shifts, brake and steering', () => {
    let g = setup({ mode: 1 });
    advance(g, 4);
    assert.ok(g.player.gear >= 2);
    const v = g.player.v;
    g.player.s = 0;
    g.player.x = 0;
    g.player.yaw = 0;
    g.player.yawRate = 0;
    g.player.lat = 0;
    setSpeed(g.player, 22);
    const x = g.player.x;
    advance(g, 0.6, { steer: 0.18 });
    assert.ok(
      g.player.x > x,
      JSON.stringify({
        before: { x, v },
        road: { s: g.player.s, bend: road.frame(g.player.s).bend },
        after: {
          x: g.player.x,
          v: g.player.v,
          lat: g.player.lat,
          yaw: g.player.yaw,
          yawRate: g.player.yawRate,
          steer: g.player.steer,
          wheels: g.player.wheels.map((wheel) => ({
            force: wheel.forceLat,
            load: wheel.normalLoad,
            slip: wheel.slipAngle,
          })),
        },
      }),
    );
    advance(g, 4, { gas: 0, brake: 1 });
    assert.ok(abs(g.player.v) < 0.6);
    assert.ok(v > 20);
  });
  check('Manual limiter, shift interlock and boost drain', () => {
    let g = setup({ manual: true, mode: 1 });
    advance(g, 6);
    assert.equal(g.player.gear, 1);
    assert.ok(
      g.player.v < 35,
      JSON.stringify({
        v: g.player.v,
        rpm: g.player.engineRpm,
        wheels: g.player.wheels.map((wheel) => ({
          omega: wheel.omega,
          slip: wheel.slipRatio,
          load: wheel.normalLoad,
          force: wheel.forceLong,
        })),
      }),
    );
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
    assert.ok(
      g.combo > 30,
      JSON.stringify({
        combo: g.combo,
        v: g.player.v,
        x: g.player.x,
        yaw: g.player.yaw,
        yawRate: g.player.yawRate,
        steer: g.player.steer,
        drift: g.player.drift,
        wheels: g.player.wheels.map((wheel) => ({
          slipAngle: wheel.slipAngle,
          slipRatio: wheel.slipRatio,
          forceLat: wheel.forceLat,
          load: wheel.normalLoad,
        })),
      }),
    );
    advance(g, 1.5, { steer: -0.06 });
    assert.ok(
      g.points > 0,
      JSON.stringify({
        points: g.points,
        combo: g.combo,
        slipTime: g.slipTime,
        yaw: g.player.yaw,
        drift: g.player.drift,
        collisionCooldown: g.player.collisionCooldown,
      }),
    );
    g.combo = 160;
    g.chain = 2;
    g.crash(0.8);
    assert.equal(g.combo, 0);
    assert.equal(g.chain, 1);
  });
  check('Time trial records and interpolates a matching ghost', () => {
    const g = setup({ mode: 1, length: 0 }),
      recovery = drive(g);
    assert.ok(
      g.done && g.personal && g.ghostSaved && recovery.recoveries <= 2,
      JSON.stringify({
        done: g.done,
        s: g.player.s,
        x: g.player.x,
        v: g.player.v,
        yaw: g.player.yaw,
        elapsed: g.elapsed,
        gates: g.gates,
        rank: g.rank,
        ...recovery,
      }),
    );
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
        mode: 1,
        car: i % 3,
        rain: i >= 3,
      });
      drive(g, 200);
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
  check('Active Time Trial driving stays on track without recovery', () => {
    const active = setup({ mode: 1, length: 0 }),
      activeRecovery = drive(active);
    assert.ok(
      active.done &&
        active.elapsed < 140 &&
        Math.abs(active.player.x) < 7.5 &&
        activeRecovery.recoveries === 0,
      JSON.stringify({
        active: {
          done: active.done,
          elapsed: active.elapsed,
          s: active.player.s,
          x: active.player.x,
          v: active.player.v,
          recoveries: activeRecovery.recoveries,
          reverseRecoveries: activeRecovery.reverseRecoveries,
        },
      }),
    );
  });
  check('Sprint rivals keep clear and finish with distinct paces and places', () => {
    let g;
    for (const seed of ['RAXORINNE-AI-CLEAR', 'RAXORINNE-AI-WET', 'RAXORINNE-AI-SWEEP']) {
      g = setup({ mode: 0, seed });
      advance(g, 30, { gas: 0, brake: 0 });
      const speeds = g.traffic.map((driver) => driver.v),
        spread = Math.max(...speeds) - Math.min(...speeds);
      assert.ok(spread > 2.5, JSON.stringify({ seed, speeds, spread }));
      assert.equal(
        g.aiContactCount,
        0,
        JSON.stringify({
          seed,
          aiContacts: g.aiContactCount,
          lastAiContact: g.lastAiContact,
          traffic: g.traffic.map((driver) => ({
            id: driver.id,
            s: round(driver.s * 100) / 100,
            x: round(driver.x * 100) / 100,
            v: round(driver.v * 100) / 100,
            lat: round(driver.lat * 100) / 100,
            yaw: round(driver.yaw * 100) / 100,
            goal: round((driver.goal ?? driver.x) * 100) / 100,
          })),
        }),
      );
    }
    g.finish();
    assert.equal(g.finishStandings.length, 8);
    assert.deepEqual(
      g.finishStandings.map((standing) => standing.place),
      [1, 2, 3, 4, 5, 6, 7, 8],
    );
    assert.equal(new Set(g.finishStandings.map((standing) => standing.id)).size, 8);
    assert.ok(g.finishStandings.some((standing) => standing.id === 7 && standing.name === 'YOU'));
    assert.ok(new Set(g.finishStandings.map((standing) => round(standing.distance))).size > 4);
  });
  check('Endless traffic stays bounded while regions cycle', () => {
    const g = setup({ mode: 3, flow: 2, regions: true, bends: 2 });
    const recovery = drive(g, 450);
    assert.ok(
      g.player.s > 10000 && !g.done && g.pass > 20 && recovery.recoveries <= 2,
      JSON.stringify({
        s: g.player.s,
        v: g.player.v,
        x: g.player.x,
        yaw: g.player.yaw,
        pass: g.pass,
        elapsed: g.elapsed,
        aiContacts: g.aiContactCount,
        lastAiContact: g.lastAiContact,
        ...recovery,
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
