// Scenery is generated in short sections. Old GPU buffers are retired behind the car.
const chunkLength = 96, edge = 8.4;
function palm(m, p, h, rng) {
  let bend = (rng() - .5) * h * .4, axis = [bend, h, h * .07], tip = add(p, axis);
  let a = p;
  for (let j = 1; j <= 6; j++) {
    let t = j / 6, b = add(p, [bend * t * t, h * t, h * .07 * t]);
    m.tube(
        a, b, .023 * h * (1 - t * .34), .021 * h * (1 - t * .34), j % 2 ? 0x946b46 : 0x755442, 0, 6, false);
    a = b
  }
  for (let j = 0; j < 12; j++) {
    let ang = j * 2.4 + rng() * .18, v = [cos(ang), 0, sin(ang)], side = cross(up, v),
        L = h * (.31 + rng() * .27);
    let high = j > 7 ? .59 : .16, shade = [0x256735, 0x499739, 0x1b753e, 0x74ae3d, 0x33883d][j % 5];
    let last = tip, left = tip, rt = tip;
    for (let i = 1; i <= 5; i++) {
      let t = i * .2,
          a = add(tip, add(mul(v, L * t), mul(up, L * (sin(t * PI) * .306 + t * (high - .355)))));
      let wid = L * .13 * sin(PI * t), w = mul(side, wid), b = add(add(a, w), mul(up, -wid * .58)),
          c = add(sub(a, w), mul(up, -wid * .71));
      m.quad(last, left, b, a, shade);
      m.quad(last, a, c, rt, mul(rgb(shade), .78));
      if (i < 5 && i > 1) {
        for (let s of [-1, 1]) m.tri(last, a, add(a, add(mul(w, s * 1.46), mul(up, -wid * .86))), shade)
      }
      last = a;
      left = b;
      rt = c
    }
  }
}
function tree(m, p, h, rng) {
  m.tube(p, add(p, [0, h * .74, 0]), h * .044, h * .019, 0x643e29, 0, 5, false);
  for (let j = 0; j < 3; j++)
    m.tube(
        add(p, [0, h * (.18 + j * .212), 0]), add(p, [0, h * (.68 + j * .16), 0]), h * (.239 - j * .048),
        .014, [0x155a4e, 0x226e54, 0x368563][j], 0, 7, false)
}
function rock(m, p, w, h, depth, col, rng) {
  let n = 7, pt = (x, y, z) => add(p, [x * w, y * h, z * depth]), low = [], high = [];
  for (let j = 0; j < n; j++) {
    let t = j * TAU / n, l = .68 + rng() * .43;
    low.push(pt(cos(t) * l, -.1, sin(t) * l));
    high.push(pt(cos(t) * l * .76, .73 + rng() * .27, sin(t) * .73))
  }
  for (let j = 0; j < n; j++) {
    let k = (j + 1) % n;
    m.tri(low[j], low[k], high[j], col);
    m.tri(high[j], low[k], high[k], mul(rgb(col), .81 + rng() * .27));
    m.tri(high[j], high[k], pt(.06, 1.02, .06), mul(rgb(col), 1.18))
  }
}
function villa(m, p, rng, sz = 1) {
  let w = (6 + rng() * 9) * sz, h = (4 + rng() * 11) * sz, d = w * .73;
  m.box(add(p, [0, h * .5, 0]), w, h, d, 0xffecd6);
  m.box(add(p, [0, h, 0]), w * 1.11, .39, d * 1.11, 0xd76b46);
  for (let y = 2; y < h; y += 3.2) {
    m.box(add(p, [-w * .51, y, 0]), .13, 1.28, d * .81, 0x285772, GLASS);
    m.box(add(p, [0, y, -d * .512]), w * .77, 1.38, .13, 0x33516b, GLASS);
    m.box(add(p, [-w * .51, y - .82, 0]), w * .11, .24, d * .97, 0xfff0d8)
  }
}
function windmill(m, p, h) {
  let C = add(p, [0, h, 0]);
  m.tube(p, C, h * .043, h * .016, 0xfff8eb, 0, 7);
  for (let j = 0; j < 3; j++) {
    let t = p[0] + j * TAU / 3, q = add(C, [h * .4 * cos(t), h * .4 * sin(t), -.64]);
    m.tube(C, q, h * .032, .04, 0xfff9ee, 0, 4)
  }
}
function bridge(m, cx, cz) {
  const red = 0xe64129, dark = 0xa23725;
  const pos = (x, h, z = 0) => [x + cx, h, cz + .24 * x + z];
  for (let i of [-1, 1]) {
    let x = i * 55;
    for (let s of [-1, 1]) {
      m.tube(pos(x, 0, 6 * s), pos(x, 59, 6 * s), 1.65, .96, red, 0, 4);
      m.box(pos(x, 3, 6 * s), 6, 8, 6, 0xb8b8ab);
      m.box(pos(x, 59.4, 6 * s), 1.6, .47, 1.6, 0xff5a32, LIT)
    }
    for (let h of [16, 33, 49, 55]) m.beam(pos(x, h, -6), pos(x, h, 6), 1.3, red);
    for (let h = 19; h < 48; h += 15) {
      m.beam(pos(x, h, -6), pos(x, h + 10, 6), .53, dark);
      m.beam(pos(x, h, 6), pos(x, h + 10, -6), .53, dark)
    }
  }
  for (let s of [-1, 1]) {
    let prev = null;
    for (let x = -165; x <= 165; x += 5) {
      let h = abs(x) <= 55 ? 24 + 34 * (x / 55) ** 2 : 18 + 40 * ((165 - abs(x)) / 110) ** 2;
      let t = pos(x, h, s * 6);
      if (prev) m.beam(prev, t, .54, red);
      m.beam(pos(x, 16, s * 6), t, .136, red);
      prev = t;
      if (x % 40 === 0 && abs(x) > 60) m.beam(pos(x, 0, s * 4), pos(x, 16, s * 4), 1.86, 0xb6b9ab)
    }
    m.beam(pos(-165, 16, 6 * s), pos(165, 16, 6 * s), 1.15, red)
  }
  m.beam(pos(-165, 15), pos(165, 15), 12.5, 0x4b545e, 0, 1.52)
}
function yacht(m, p, w) {
  let at = (x, y, z = 0) => add(p, [x * w, y * w, z * w]);
  m.tube(at(-1, 0), at(1, .14), .25, .15, 0xfff1d5, 0, 6);
  m.beam(at(0, 0), at(0, 2.88), .067, carbon);
  m.tri(at(-1, .44), at(-.05, 2.75), at(-.05, .44), 0xffffff);
  m.tri(at(.87, .55), at(.07, 2.11), at(.07, .55), 0xfef5da)
}
function cacti(m, p, h) {
  let green = 0x407345;
  m.tube(p, add(p, [0, h, 0]), .28, .21, green);
  for (let s of [-1, 1]) {
    let a = add(p, [0, h * .41, 0]), b = add(a, [s * .65, .27, 0]);
    m.beam(a, b, .31, green);
    m.tube(b, add(b, [0, h * (s < 0 ? .41 : .27), 0]), .176, .155, green)
  }
}
function farWorld(kind = road.kind) {
  let m = new Mesh(), rng = random(road.seed + 91);
  const colors = [
    [0x5d8498, 0x598488, 0x59937b], [0xbd6955, 0xcf7659, 0xef9a66], [0x667a92, 0x5e8283, 0x96adb2]
  ][kind];
  for (let layer = 0; layer < 3; layer++) {
    let n = 86, prev;
    for (let i = 0; i <= n; i++) {
      let a = i * TAU / n, l = 490 - layer * 96, t = i === n ? 0 : i;
      let h = (kind === 2     ? 1.55 :
                   kind === 0 ? .57 :
                                1) *
          (38 + hash(road.seed + t * 77 + layer * 216) * 69 + 25 * cos(4 * a + layer)) * (1 - layer * .24);
      let v = [sin(a), 0, cos(a)], pt = (d, y) => add(mul(v, d), [0, y, 0]);
      let path = [pt(l * .62, -12), pt(l * .88, h * .37), pt(l * .997, h * .74), pt(l, h)];
      if (prev)
        for (let j = 0; j < 3; j++) {
          let c = kind === 2 && j === 2 ? 0xf2faff : colors[layer];
          m.tri(prev[j], path[j], prev[j + 1], mul(rgb(c), .9 + rng() * .28));
          m.tri(path[j], path[j + 1], prev[j + 1], c)
        }
      prev = path
    }
  }
  return m.upload()
}
function ground(k = road.kind) {
  let m = new Mesh();
  m.quad(
      [-850, 0, -850], [850, 0, -850], [850, 0, 850], [-850, 0, 850], [0x00acb8, 0xedac6c, 0x1889a0][k],
      k === 1 ? 0 : WATER);
  return m.upload()
}
function gates(m, i, finish = false) {
  let s = finish ? road.end : road.gateAt(i), fr = road.frame(s), at = fr.at;
  const Y = finish ? 6.5 : 5.8;
  for (let sign of [-1, 1]) {
    m.beam(at(sign * 8.82, -.5), at(sign * 8.82, Y + .3), .47, coal);
    m.beam(at(sign * 8.53, .3), at(sign * 8.53, Y), .162, 0xe1ff39, LIT)
  }
  m.beam(at(-9.1, Y), at(9.1, Y), .85, coal, 0, 1.86);
  if (finish) {
    m.sign(
        ...[[-4, Y - 1], [4, Y - 1], [4, Y + 1], [-4, Y + 1]].map(
            ([x, h]) => add(at(x, h), mul(fr.f, -.47))),
        10);
    for (let j of [-8, 4])
      m.sign(
          ...[[j, Y - 1], [j + 4, Y - 1], [j + 4, Y + 1], [j, Y + 1]].map(
              ([x, h]) => add(at(x, h), mul(fr.f, -.47))),
          12);
    for (let j = -8; j < 8; j++)
      for (let k = 0; k < 2; k++)
        m.quad(
            road.frame(s + k).at(j, .04), road.frame(s + k).at(j + 1, .04),
            road.frame(s + k + 1).at(j + 1, .04), road.frame(s + k + 1).at(j, .04),
            (j + k) % 2 ? 0xffffff : coal);
    return
  }
  for (let side of [-1, 1]) {
    let surge = road.gate(i) === side, col = surge ? 0x04daff : 0xd8ff29;
    let p = (x, y) => add(at(4.2 * side + x, y), mul(fr.f, -.459));
    m.sign(p(-3.1, Y - .91), p(3.1, Y - .91), p(3.1, Y + .91), p(-3.1, Y + .91), surge ? 8 : 9);
    m.beam(p(-4.16, Y - 1), p(4.16, Y - 1), .134, col, LIT);
    for (let n = 0; n < 4; n++) {
      let r = s - 3 * n;
      for (let sign of [-1, 1]) {
        let x = side * 4.17;
        m.quad(
            road.frame(r - 1.5).at(x + sign * 2.76, .034), road.frame(r).at(x, .034),
            road.frame(r + .85).at(x, .034), road.frame(r - .65).at(x + sign * 2.76, .034), col, LIT)
      }
    }
  }
}
function banner(m, fr, side) {
  const p = (x, y) => fr.at((10 + x) * side, y);
  m.beam(p(0, -.4), p(0, 6.82), .08, coal);
  m.quad(p(.074, 1.63), p(1.3, 1.97), p(1.3, 6.47), p(.074, 6.81), 0xe0ff2a, LIT);
  for (let i = 0; i < 3; i++)
    m.quad(
        ...[p(.063, 2.21 + i * .68), p(1.32, 2.55 + i * .68), p(1.32, 2.88 + i * .68),
            p(.063, 2.54 + i * .68)]
            .map(pt => sub(pt, mul(fr.f, .017))),
        coal)
}
function chunk(index) {
  let world = new Mesh(), lane = new Mesh(), near = new Mesh(),
      rng = random((index + 576) * 51793 + road.seed), kind = road.region(index * chunkLength);
  const tunnel = index > 0 && index % 12 === 11;
  const start = index * chunkLength;
  const left = [0xddba87, 0xd99961, 0x68a34f][kind], rightcol = [0x76a541, 0xf1ae6c, 0x65955e][kind];
  const points = [];
  for (let j = 0; j <= 32; j++) {
    const s = start + j * 3, f = road.frame(s), t = f.at;
    const verts = [
      t(9, -.07), t(11.75, -.18), t(16, 2 + 2 * sin(s * .038)), [f.x + 35, 35 + 8 * sin(s * .032), s],
      [f.x + 78, 51 + 10 * cos(s * .028), s]
    ];
    points.push({f, t, verts, s})
  }
  for (let j = 0; j < 32; j++) {
    const {f, t: a, verts: q, s} = points[j], {t: b, verts: w} = points[j + 1];
    lane.quad(
        a(-9), a(9), b(9), b(-9), tunnel ? 0x272636 : 0x515663, ROAD,
        [[-9, s], [9, s], [9, s + 3], [-9, s + 3]]);
    const strip = (x, w, h, col, k = 0) =>
        lane.quad(a(x - w, h), a(x + w, h), b(x + w, h), b(x - w, h), col, k);
    if (j % 3 === 0)
      for (let x of [-4.13, 0, 4.13]) strip(x, .076, .016, 0xe2e5df);
    for (let sign of [-1, 1]) {
      strip(sign * 7.96, .094, .019, 0xffffff);
      strip(sign * 8.46, .29, .022, (j + index * 32) % 2 ? 0xfbf4df : kind === 0 ? 0x0eadd2 : 0xe94b32);
      strip(sign * 8.96, .235, .015, 0xbab3a3);
      // Low crash barriers and small reflectors.
      let x = 9.14 * sign;
      world.quad(a(x, -.27), a(x, .4), b(x, .4), b(x, -.27), 0xc7d2cd);
      world.quad(a(x, .4), a(x + sign * .31, .42), b(x + sign * .31, .42), b(x, .4), 0xf9f6eb);
      world.quad(a(x, .47), a(x, .63), b(x, .63), b(x, .47), 0x8c9aa1, METAL);
      if (j % 2 === 0) {
        world.box(a(x, .37), .12, .71, .16, 0x65717a);
        world.box(a(x - sign * .081, .54), .05, .105, .225, sign > 0 ? 0xff4433 : 0xffedb5, LIT)
      }
      if (j % 8 === 0 && abs(f.bend) > .0041 && sign * f.bend < 0) {
        let R = mul(f.f, -.71), side = mul(f.side, sign);
        let p = (i, h) => add(a(sign * 9.59, h), add(mul(R, i * sign), mul(side, -i * .7)));
        world.sign(p(-1.53, .92), p(1.53, .92), p(1.53, 2.05), p(-1.53, 2.05), f.bend > 0 ? 1 : 2);
        world.beam(a(sign * 9.59, 0), a(sign * 9.59, 1.3), .096, coal)
      }
    }
    lane.quad(a(-9, -.07), a(-12, -.16), b(-12, -.16), b(-9, -.07), left);
    lane.quad(a(-12, -.16), [f.x - 19, -1, s], [points[j + 1].f.x - 19, -1, s + 3], b(-12, -.16), left);
    for (let k = 0; k < 4; k++)
      lane.quad(
          q[k], q[k + 1], w[k + 1], w[k],
          k < 2          ? rightcol :
              kind === 1 ? 0xc77952 :
              k === 2    ? 0x78955e :
                           0x8a958b);
    if (tunnel) {
      for (let side of [-1, 1]) {
        let x = 9.67 * side, inner = x * .83;
        world.quad(a(x, -1), a(x, 5.75), b(x, 5.75), b(x, -1), 0x333b4a);
        world.quad(a(x, 5.75), a(inner, 8), b(inner, 8), b(x, 5.75), 0x212733);
        world.quad(a(inner, 8), a(0, 8), b(0, 8), b(inner, 8), 0x1a2031);
        world.quad(
            a(x * .99, 1), a(x * .99, 1.16), b(x * .99, 1.16), b(x * .99, 1),
            side > 0 ? 0xff5a31 : 0x1cdcff, LIT);
        if (j % 2 === 0) {
          world.beam(a(side * 6, 7.83), b(side * 6, 7.83), .26, 0xe5faff, LIT, .09);
          world.beam(a(x * .99, 1.94), a(x * .99, 4.92), .109, 0x99b8ed, LIT)
        }
        if (j % 4 === 0 || j === 31) {
          let p = j === 31 ? b : a;
          world.beam(p(x, 0), p(x, 5.75), .72, 0x52657b);
          world.beam(p(x, 5.75), p(inner, 8), .72, 0x52657b);
          world.beam(p(inner, 8), p(0, 8), .72, 0x52657b);
          if (!j || j === 31) {
            world.beam(p(inner, 7.6), p(0, 7.6), .168, 0xd9ff23, LIT);
            world.beam(p(x, 5.7), p(side * 16, 5.7), 1.6, 0x4e5161);
            world.beam(p(x, 7.6), p(side * 16, 7.6), 1.6, 0x4e5161)
          }
        }
      }
      continue
    }
    if (j % 4 === 0) {
      let p = a(12 + rng() * 3, -.8);
      if (kind === 0)
        palm(near, p, 7 + rng() * 7, rng);
      else if (kind === 1)
        cacti(near, p, 2 + rng() * 3);
      else
        for (let i = 0; i < 3; i++) tree(near, a(11 + rng() * 6, -1), 7 + rng() * 11, rng);
      if ((j + 8) % 12 === 0) banner(world, f, 1);
      if (rng() < .45 && abs(s) > 22) {
        if (kind === 0)
          palm(near, a(-11, -.59), 6 + rng() * 5, rng);
        else if (kind === 2)
          tree(near, a(-11, -.52), 7 + rng() * 4, rng)
      }
    }
    if (j % 8 === 1) {
      if (kind === 0)
        villa(world, [f.x + 24 + rng() * 9, f.h + 4, s], rng);
      else
        rock(
            world, [f.x + 27, f.h, s], 11, kind === 1 ? 18 + rng() * 21 : 10, 13,
            kind === 1 ? 0xc1643d : 0x71847a, rng);
      if (kind === 2) tree(world, [f.x + 23, f.h + 5, s], 12 + rng() * 12, rng)
    }
    if (j % 12 === 3) {
      let side = rng() < .37 && abs(s) > 39 ? -1 : 1, x = 10.35 * side;
      let p = a(x, 0), top = a(x, 8.2), bulb = a(x - side * 2.6, 8.1);
      world.beam(p, top, .113, 0x364552, METAL);
      world.beam(top, bulb, .134, 0x435163);
      world.box(bulb, .936, .112, .371, 0xfff6d9, LIT)
    }
    if (j % 8 === 4 && abs(s) > 26) {
      let x = 9.039, txt = [0, 11, 14, 13][floor(rng() * 4)];
      world.sign(b(x, .19), a(x, .19), a(x, .98), b(x, .98), txt);
    }
  }
  if (index === 0 && kind === 0) {
    palm(near, [-10.96, 16.8, 16.7], 8.2, rng);
    palm(near, [-10.74, 16.85, -8], 8.9, rng);
    palm(near, [-12.5, 16.5, 23], 12.43, rng)
  }
  if (kind === 0) {
    if (wrap(index, 8) === 0) bridge(world, road.x(start) - 173, start + 110);
    for (let i = 0; i < 4; i++) yacht(world, [-83 - rng() * 109, .25, start + 96 * rng()], 2 + rng() * 4.3);
    let pos = [-289 - rng() * 23, 0, start];
    rock(world, pos, 42, 11 + rng() * 11, 57, 0x609269, rng);
    for (let j = 0; j < 8; j++) {
      let h = 9 + rng() * 39, p = add(pos, [rng() * 47, 0, rng() * 80]);
      world.box(add(p, [0, h * .5, 0]), 7 + rng() * 14, h, 9 + rng() * 8, 0xe9dfca);
      for (let y = 9; y < h; y += 4) world.box(add(p, [7, y, 0]), .7, 1.2, 9, 0x548da5)
    }
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++)
      rock(
          world, [-142 - rng() * 78, 0, start + 96 * rng()], 18 + rng() * 29, 16 + rng() * 41, 23, 0xc87549,
          rng);
    if (index % 4 < 2) windmill(world, [road.x(start) - 54, 0, start + 5], 44)
  } else {
    for (let i = 0; i < 3; i++)
      rock(world, [-205 - rng() * 65, 0, start + 96 * rng()], 44, 25 + rng() * 40, 52, 0x657f79, rng);
    if (index % 3 === 0) windmill(world, [-86, 0, start + 24], 44)
  }
  if (start >= 384 && (start - 384) % 576 === 0 && start < road.end - 60) gates(world, (start - 384) / 576);
  if (start === road.end) gates(world, 0, true);
  return { world: world.upload(), lane: lane.upload(), near: near.upload() }
}
let sectors = new Map(), groundMesh, horizon, activeKind = 0;
function resetWorld() {
  for (const set of sectors.values())
    for (const m of Object.values(set)) m.dispose();
  sectors.clear();
  if (groundMesh) {
    groundMesh.dispose();
    horizon.dispose()
  }
  road = new Road(cfg);
  activeKind = road.kind;
  groundMesh = ground();
  horizon = farWorld()
}
function scenery(s, lookBack, show) {
  if (activeKind !== road.region(s)) {
    activeKind = road.region(s);
    groundMesh.dispose();
    horizon.dispose();
    groundMesh = ground(activeKind);
    horizon = farWorld(activeKind)
  }
  let mid = floor(s / chunkLength),
      lo = mid -
      (lookBack ? 4 :
           show ? 3 :
                  1),
      hi = mid +
      (lookBack ? 1 :
           show ? 4 :
                  5);
  for (let [i, set] of sectors)
    if (i < mid - 5 || i > mid + 6) {
      for (let m of Object.values(set)) m.dispose();
      sectors.delete(i)
    }
  render.draw(groundMesh, basis([0, 0, s]), false);
  render.draw(horizon, basis([0, 0, s]), false);
  for (let i = lo; i <= hi; i++) {
    if (!sectors.has(i)) sectors.set(i, chunk(i));
    let a = sectors.get(i), near = abs(mid - i) < 2;
    render.draw(a.lane, identity, false);
    render.draw(a.world, identity, near);
    if (near || abs(mid - i) === 2 && cfg.quality === 2) render.draw(a.near, identity, near)
  }
}
