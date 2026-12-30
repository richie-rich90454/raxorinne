// Run with Node 20 or later. The simulation has no DOM or renderer dependency.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const ts = require('typescript');
const src = ['core', 'race', 'series']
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
    base = { gas: 1, brake: 0, steer: 0, boost: false, drift: false };
  function advance(g, seconds, input = {}) {
    for (let i = 0; i < round(seconds / dt); i++) g.tick(dt, { ...base, ...input });
  }
  function drive(g, limit = 140) {
    let p = g.player;
    for (let i = 0; i < limit / dt && !g.done; i++) {
      const f = road.frame(p.s + 6);
      g.tick(dt, {
        ...base,
        steer: clamp(f.bend * p.v * p.v * 0.011 - p.x * 0.26 - p.lat * 0.033, -1, 1),
        boost: abs(f.bend) < 0.004,
      });
      assert.ok(Number.isFinite(p.v + p.x + p.s) && abs(p.x) <= 7.92);
      assert.ok(p.charge >= 0 && p.charge <= 1);
    }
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
  check('Acceleration, automatic shifts, brake and steering', () => {
    let g = setup({ mode: 1 });
    advance(g, 4);
    assert.ok(g.player.gear >= 2);
    let v = g.player.v,
      x = g.player.x;
    advance(g, 0.29, { steer: 1 });
    assert.ok(g.player.x > x);
    advance(g, 3, { gas: 0, brake: 1 });
    assert.equal(g.player.v, 0);
    assert.ok(v > 25);
  });
  check('Manual limiter, shift interlock and boost drain', () => {
    let g = setup({ manual: true, mode: 1 });
    advance(g, 6);
    assert.ok(g.player.v < 23);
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
      Object.assign(p, { x: d * road.gate(0) * 3, v: 42, s: 383.86, charge: 0.1 });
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
    Object.assign(o, { x: 0, s: 20, v: 20 });
    Object.assign(g.player, { x: 0, v: 40 });
    g.tick(dt, base);
    assert.ok(g.draft && g.player.charge > 0.54);
    g.player.x = 3;
    g.player.s = 25;
    g.tick(dt, base);
    assert.equal(g.near, 1);
  });
  check('Drift banks on exit and a collision breaks the multiplier', () => {
    let g = setup({ mode: 2 });
    g.player.v = 41;
    advance(g, 0.48, { steer: 0.74, drift: true });
    assert.ok(g.combo > 0);
    advance(g, 1.35);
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
        length: i % 2,
        mode: 0,
        car: i % 3,
        rain: i >= 3,
      });
      drive(g);
      assert.ok(g.done && g.rank <= 8 && g.rank >= 1 && g.gates >= 4);
      assert.ok(g.elapsed > 15);
      assert.ok(g.traffic.every((o) => Number.isFinite(o.x + o.s + o.v)));
    }
  });
  check('Active driving outperforms throttle alone on the default Sport event', () => {
    let driveOnly = setup({ mode: 0 });
    advance(driveOnly, 140);
    let active = setup({ mode: 0 });
    drive(active);
    assert.ok(driveOnly.done && active.elapsed < driveOnly.elapsed && active.rank < driveOnly.rank);
  });
  check('Endless traffic stays bounded while regions cycle', () => {
    const g = setup({ mode: 3, flow: 2, regions: true, bends: 2 });
    drive(g, 322);
    assert.ok(g.player.s > 10000 && !g.done && g.pass > 20);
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
  console.log(count + ' checks passed.');
}
vm.runInNewContext(src + '\n(' + tests.toString() + ')()', { console, localStorage, assert });
