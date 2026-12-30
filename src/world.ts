// Scenery is generated in short sections. Old GPU buffers are retired behind the car.
const chunkLength = 96;
interface ChunkPoint {
  f: TrackFrame;
  t: (d?: number, y?: number) => Vec3;
  verts: [Vec3, Vec3, Vec3, Vec3, Vec3];
  s: number;
}
interface WorldSector {
  world: Mesh;
  lane: Mesh;
  near: Mesh;
}
function palm(m: Mesh, p: Vec3, h: number, rng: () => number): void {
  const bend = (rng() - 0.5) * h * 0.4,
    axis: Vec3 = [bend, h, h * 0.07],
    tip = add(p, axis);
  let a = p;
  for (let j = 1; j <= 6; j++) {
    const t = j / 6,
      b = add(p, [bend * t * t, h * t, h * 0.07 * t]);
    m.tube(
      a,
      b,
      0.023 * h * (1 - t * 0.34),
      0.021 * h * (1 - t * 0.34),
      j % 2 ? 0x946b46 : 0x755442,
      0,
      6,
      false,
    );
    a = b;
  }
  for (let j = 0; j < 12; j++) {
    const ang = j * 2.4 + rng() * 0.18,
      v: Vec3 = [cos(ang), 0, sin(ang)],
      side = cross(up, v),
      L = h * (0.31 + rng() * 0.27);
    const high = j > 7 ? 0.59 : 0.16,
      shade = itemAt([0x256735, 0x499739, 0x1b753e, 0x74ae3d, 0x33883d], j % 5);
    let last = tip,
      left = tip,
      rt = tip;
    for (let i = 1; i <= 5; i++) {
      const t = i * 0.2,
        a = add(tip, add(mul(v, L * t), mul(up, L * (sin(t * PI) * 0.306 + t * (high - 0.355)))));
      const wid = L * 0.13 * sin(PI * t),
        w = mul(side, wid),
        b = add(add(a, w), mul(up, -wid * 0.58)),
        c = add(sub(a, w), mul(up, -wid * 0.71));
      m.quad(last, left, b, a, shade);
      m.quad(last, a, c, rt, mul(rgb(shade), 0.78));
      if (i < 5 && i > 1) {
        for (const s of [-1, 1])
          m.tri(last, a, add(a, add(mul(w, s * 1.46), mul(up, -wid * 0.86))), shade);
      }
      last = a;
      left = b;
      rt = c;
    }
  }
}
function tree(m: Mesh, p: Vec3, h: number, rng: () => number): void {
  m.tube(p, add(p, [0, h * 0.74, 0]), h * 0.044, h * 0.019, 0x643e29, 0, 5, false);
  for (let j = 0; j < 3; j++)
    m.tube(
      add(p, [0, h * (0.18 + j * 0.212), 0]),
      add(p, [0, h * (0.68 + j * 0.16), 0]),
      h * (0.239 - j * 0.048),
      0.014,
      itemAt([0x155a4e, 0x226e54, 0x368563], j),
      0,
      7,
      false,
    );
}
function rock(
  m: Mesh,
  p: Vec3,
  w: number,
  h: number,
  depth: number,
  col: ColorValue,
  rng: () => number,
): void {
  const n = 7,
    pt = (x: number, y: number, z: number): Vec3 => add(p, [x * w, y * h, z * depth]),
    low: Vec3[] = [],
    high: Vec3[] = [];
  for (let j = 0; j < n; j++) {
    const t = (j * TAU) / n,
      l = 0.68 + rng() * 0.43;
    low.push(pt(cos(t) * l, -0.1, sin(t) * l));
    high.push(pt(cos(t) * l * 0.76, 0.73 + rng() * 0.27, sin(t) * 0.73));
  }
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    const lowJ = itemAt(low, j),
      lowK = itemAt(low, k),
      highJ = itemAt(high, j),
      highK = itemAt(high, k);
    m.tri(lowJ, lowK, highJ, col);
    m.tri(highJ, lowK, highK, mul(rgb(col), 0.81 + rng() * 0.27));
    m.tri(highJ, highK, pt(0.06, 1.02, 0.06), mul(rgb(col), 1.18));
  }
}
function villa(m: Mesh, p: Vec3, rng: () => number, sz = 1): void {
  const w = (6 + rng() * 9) * sz,
    h = (4 + rng() * 11) * sz,
    d = w * 0.73;
  m.box(add(p, [0, h * 0.5, 0]), w, h, d, 0xffecd6);
  m.box(add(p, [0, h, 0]), w * 1.11, 0.39, d * 1.11, 0xd76b46);
  for (let y = 2; y < h; y += 3.2) {
    m.box(add(p, [-w * 0.51, y, 0]), 0.13, 1.28, d * 0.81, 0x285772, GLASS);
    m.box(add(p, [0, y, -d * 0.512]), w * 0.77, 1.38, 0.13, 0x33516b, GLASS);
    m.box(add(p, [-w * 0.51, y - 0.82, 0]), w * 0.11, 0.24, d * 0.97, 0xfff0d8);
  }
}
function windmill(m: Mesh, p: Vec3, h: number): void {
  const C = add(p, [0, h, 0]);
  m.tube(p, C, h * 0.043, h * 0.016, 0xfff8eb, 0, 7);
  for (let j = 0; j < 3; j++) {
    const t = p[0] + (j * TAU) / 3,
      q = add(C, [h * 0.4 * cos(t), h * 0.4 * sin(t), -0.64]);
    m.tube(C, q, h * 0.032, 0.04, 0xfff9ee, 0, 4);
  }
}
function bridge(m: Mesh, cx: number, cz: number): void {
  const red = 0xe64129,
    dark = 0xa23725;
  const pos = (x: number, h: number, z = 0): Vec3 => [x + cx, h, cz + 0.24 * x + z];
  for (const i of [-1, 1]) {
    const x = i * 55;
    for (const s of [-1, 1]) {
      m.tube(pos(x, 0, 6 * s), pos(x, 59, 6 * s), 1.65, 0.96, red, 0, 4);
      m.box(pos(x, 3, 6 * s), 6, 8, 6, 0xb8b8ab);
      m.box(pos(x, 59.4, 6 * s), 1.6, 0.47, 1.6, 0xff5a32, LIT);
    }
    for (const h of [16, 33, 49, 55]) m.beam(pos(x, h, -6), pos(x, h, 6), 1.3, red);
    for (let h = 19; h < 48; h += 15) {
      m.beam(pos(x, h, -6), pos(x, h + 10, 6), 0.53, dark);
      m.beam(pos(x, h, 6), pos(x, h + 10, -6), 0.53, dark);
    }
  }
  for (const s of [-1, 1]) {
    let prev = null;
    for (let x = -165; x <= 165; x += 5) {
      const h = abs(x) <= 55 ? 24 + 34 * (x / 55) ** 2 : 18 + 40 * ((165 - abs(x)) / 110) ** 2;
      const t = pos(x, h, s * 6);
      if (prev) m.beam(prev, t, 0.54, red);
      m.beam(pos(x, 16, s * 6), t, 0.136, red);
      prev = t;
      if (x % 40 === 0 && abs(x) > 60) m.beam(pos(x, 0, s * 4), pos(x, 16, s * 4), 1.86, 0xb6b9ab);
    }
    m.beam(pos(-165, 16, 6 * s), pos(165, 16, 6 * s), 1.15, red);
  }
  m.beam(pos(-165, 15), pos(165, 15), 12.5, 0x4b545e, 0, 1.52);
}
function yacht(m: Mesh, p: Vec3, w: number): void {
  const at = (x: number, y: number, z = 0): Vec3 => add(p, [x * w, y * w, z * w]);
  m.tube(at(-1, 0), at(1, 0.14), 0.25, 0.15, 0xfff1d5, 0, 6);
  m.beam(at(0, 0), at(0, 2.88), 0.067, carbon);
  m.tri(at(-1, 0.44), at(-0.05, 2.75), at(-0.05, 0.44), 0xffffff);
  m.tri(at(0.87, 0.55), at(0.07, 2.11), at(0.07, 0.55), 0xfef5da);
}
function cacti(m: Mesh, p: Vec3, h: number): void {
  const green = 0x407345;
  m.tube(p, add(p, [0, h, 0]), 0.28, 0.21, green);
  for (const s of [-1, 1]) {
    const a = add(p, [0, h * 0.41, 0]),
      b = add(a, [s * 0.65, 0.27, 0]);
    m.beam(a, b, 0.31, green);
    m.tube(b, add(b, [0, h * (s < 0 ? 0.41 : 0.27), 0]), 0.176, 0.155, green);
  }
}
function farWorld(kind = road.kind): Mesh {
  const m = new Mesh(),
    rng = random(road.seed + 91);
  const colorPresets: [number, number, number][] = [
    [0x5d8498, 0x598488, 0x59937b],
    [0xbd6955, 0xcf7659, 0xef9a66],
    [0x667a92, 0x5e8283, 0x96adb2],
  ];
  const colors = itemAt(colorPresets, kind);
  for (let layer = 0; layer < 3; layer++) {
    const n = 86;
    let prev: Vec3[] | undefined;
    for (let i = 0; i <= n; i++) {
      const a = (i * TAU) / n,
        l = 490 - layer * 96,
        t = i === n ? 0 : i;
      const h =
        (kind === 2 ? 1.55 : kind === 0 ? 0.57 : 1) *
        (38 + hash(road.seed + t * 77 + layer * 216) * 69 + 25 * cos(4 * a + layer)) *
        (1 - layer * 0.24);
      const v: Vec3 = [sin(a), 0, cos(a)],
        pt = (d: number, y: number): Vec3 => add(mul(v, d), [0, y, 0]);
      const path: Vec3[] = [
        pt(l * 0.62, -12),
        pt(l * 0.88, h * 0.37),
        pt(l * 0.997, h * 0.74),
        pt(l, h),
      ];
      if (prev)
        for (let j = 0; j < 3; j++) {
          const c = kind === 2 && j === 2 ? 0xf2faff : itemAt(colors, layer);
          m.tri(
            itemAt(prev, j),
            itemAt(path, j),
            itemAt(prev, j + 1),
            mul(rgb(c), 0.9 + rng() * 0.28),
          );
          m.tri(itemAt(path, j), itemAt(path, j + 1), itemAt(prev, j + 1), c);
        }
      prev = path;
    }
  }
  return m.upload();
}
function ground(k = road.kind): Mesh {
  const m = new Mesh();
  m.quad(
    [-850, 0, -850],
    [850, 0, -850],
    [850, 0, 850],
    [-850, 0, 850],
    itemAt([0x00acb8, 0xedac6c, 0x1889a0], k),
    k === 1 ? 0 : WATER,
  );
  return m.upload();
}
function gates(m: Mesh, i: number, finish = false): void {
  const s = finish ? road.end : road.gateAt(i),
    fr = road.frame(s),
    at = fr.at;
  const Y = finish ? 6.5 : 5.8;
  for (const sign of [-1, 1]) {
    m.beam(
      at(sign * (trackProfile.barrier - 0.32), -0.5),
      at(sign * (trackProfile.barrier - 0.32), Y + 0.3),
      0.47,
      coal,
    );
    m.beam(
      at(sign * (trackProfile.barrier - 0.61), 0.3),
      at(sign * (trackProfile.barrier - 0.61), Y),
      0.162,
      0xe1ff39,
      LIT,
    );
  }
  m.beam(at(-9.1, Y), at(9.1, Y), 0.85, coal, 0, 1.86);
  if (finish) {
    m.sign(
      add(at(-4, Y - 1), mul(fr.f, -0.47)),
      add(at(4, Y - 1), mul(fr.f, -0.47)),
      add(at(4, Y + 1), mul(fr.f, -0.47)),
      add(at(-4, Y + 1), mul(fr.f, -0.47)),
      10,
    );
    for (const j of [-8, 4])
      m.sign(
        add(at(j, Y - 1), mul(fr.f, -0.47)),
        add(at(j + 4, Y - 1), mul(fr.f, -0.47)),
        add(at(j + 4, Y + 1), mul(fr.f, -0.47)),
        add(at(j, Y + 1), mul(fr.f, -0.47)),
        12,
      );
    for (let j = -8; j < 8; j++)
      for (let k = 0; k < 2; k++)
        m.quad(
          road.frame(s + k).at(j, 0.04),
          road.frame(s + k).at(j + 1, 0.04),
          road.frame(s + k + 1).at(j + 1, 0.04),
          road.frame(s + k + 1).at(j, 0.04),
          (j + k) % 2 ? 0xffffff : coal,
        );
    return;
  }
  for (const side of [-1, 1]) {
    const surge = road.gate(i) === side,
      col = surge ? 0x04daff : 0xd8ff29;
    const p = (x: number, y: number): Vec3 => add(at(4.2 * side + x, y), mul(fr.f, -0.459));
    m.sign(p(-3.1, Y - 0.91), p(3.1, Y - 0.91), p(3.1, Y + 0.91), p(-3.1, Y + 0.91), surge ? 8 : 9);
    m.beam(p(-4.16, Y - 1), p(4.16, Y - 1), 0.134, col, LIT);
    for (let n = 0; n < 4; n++) {
      const r = s - 3 * n;
      for (const sign of [-1, 1]) {
        const x = side * 4.17;
        m.quad(
          road.frame(r - 1.5).at(x + sign * 2.76, 0.034),
          road.frame(r).at(x, 0.034),
          road.frame(r + 0.85).at(x, 0.034),
          road.frame(r - 0.65).at(x + sign * 2.76, 0.034),
          col,
          LIT,
        );
      }
    }
  }
}
function banner(m: Mesh, fr: TrackFrame, side: number): void {
  const p = (x: number, y: number): Vec3 => fr.at((10 + x) * side, y);
  m.beam(p(0, -0.4), p(0, 6.82), 0.08, coal);
  m.quad(p(0.074, 1.63), p(1.3, 1.97), p(1.3, 6.47), p(0.074, 6.81), 0xe0ff2a, LIT);
  for (let i = 0; i < 3; i++)
    m.quad(
      sub(p(0.063, 2.21 + i * 0.68), mul(fr.f, 0.017)),
      sub(p(1.32, 2.55 + i * 0.68), mul(fr.f, 0.017)),
      sub(p(1.32, 2.88 + i * 0.68), mul(fr.f, 0.017)),
      sub(p(0.063, 2.54 + i * 0.68), mul(fr.f, 0.017)),
      coal,
    );
}
function chunk(index: number): WorldSector {
  const world = new Mesh(),
    lane = new Mesh(),
    near = new Mesh(),
    rng = random((index + 576) * 51793 + road.seed),
    kind = road.region(index * chunkLength);
  const tunnel = index > 0 && index % 12 === 11;
  const start = index * chunkLength;
  const left = itemAt([0xddba87, 0xd99961, 0x68a34f], kind),
    rightcol = itemAt([0x76a541, 0xf1ae6c, 0x65955e], kind);
  const points: ChunkPoint[] = [];
  for (let j = 0; j <= 32; j++) {
    const s = start + j * 3,
      f = road.frame(s),
      t = f.at;
    const roadEdge = trackProfile.shoulderEdge,
      verts: [Vec3, Vec3, Vec3, Vec3, Vec3] = [
        t(roadEdge, -0.07),
        t(11.75, -0.18),
        t(16, 2 + 2 * sin(s * 0.038)),
        [f.x + 35, 35 + 8 * sin(s * 0.032), s],
        [f.x + 78, 51 + 10 * cos(s * 0.028), s],
      ];
    points.push({ f, t, verts, s });
  }
  for (let j = 0; j < 32; j++) {
    const { f, t: a, verts: q, s } = itemAt(points, j),
      { t: b, verts: w } = itemAt(points, j + 1);
    const roadEdge = trackProfile.shoulderEdge;
    lane.quad(
      a(-roadEdge),
      a(roadEdge),
      b(roadEdge),
      b(-roadEdge),
      tunnel ? 0x272636 : 0x515663,
      ROAD,
      [
        [-roadEdge, s],
        [roadEdge, s],
        [roadEdge, s + 3],
        [-roadEdge, s + 3],
      ],
    );
    const strip = (
      x: number,
      w: number,
      h: number,
      col: ColorValue,
      k = 0,
      followsSurface = false,
    ): void => {
      const leftA = followsSurface ? road.surfaceAt(s, x - w).height : h,
        rightA = followsSurface ? road.surfaceAt(s, x + w).height : h,
        leftB = followsSurface ? road.surfaceAt(s + 3, x - w).height : h,
        rightB = followsSurface ? road.surfaceAt(s + 3, x + w).height : h;
      lane.quad(a(x - w, leftA), a(x + w, rightA), b(x + w, rightB), b(x - w, leftB), col, k);
    };
    if (j % 3 === 0) for (const x of [-4.13, 0, 4.13]) strip(x, 0.076, 0.016, 0xe2e5df);
    for (const sign of [-1, 1]) {
      strip(sign * trackProfile.asphaltEdge, 0.094, 0.019, 0xffffff);
      strip(
        sign * trackProfile.curbCenter,
        trackProfile.curbHalfWidth,
        0.022,
        (j + index * 32) % 2 ? 0xfbf4df : kind === 0 ? 0x0eadd2 : 0xe94b32,
        0,
        true,
      );
      strip(
        sign * trackProfile.shoulderCenter,
        trackProfile.shoulderHalfWidth,
        0.015,
        0xbab3a3,
        0,
        true,
      );
      // Low crash barriers and small reflectors.
      const x = trackProfile.barrier * sign;
      world.quad(a(x, -0.27), a(x, 0.4), b(x, 0.4), b(x, -0.27), 0xc7d2cd);
      world.quad(
        a(x, 0.4),
        a(x + sign * 0.31, 0.42),
        b(x + sign * 0.31, 0.42),
        b(x, 0.4),
        0xf9f6eb,
      );
      world.quad(a(x, 0.47), a(x, 0.63), b(x, 0.63), b(x, 0.47), 0x8c9aa1, METAL);
      if (j % 2 === 0) {
        world.box(a(x, 0.37), 0.12, 0.71, 0.16, 0x65717a);
        world.box(
          a(x - sign * 0.081, 0.54),
          0.05,
          0.105,
          0.225,
          sign > 0 ? 0xff4433 : 0xffedb5,
          LIT,
        );
      }
      if (j % 8 === 0 && abs(f.bend) > 0.0041 && sign * f.bend < 0) {
        const R = mul(f.f, -0.71),
          side = mul(f.side, sign);
        const p = (i: number, h: number): Vec3 =>
          add(a(sign * 9.59, h), add(mul(R, i * sign), mul(side, -i * 0.7)));
        world.sign(
          p(-1.53, 0.92),
          p(1.53, 0.92),
          p(1.53, 2.05),
          p(-1.53, 2.05),
          f.bend > 0 ? 1 : 2,
        );
        world.beam(a(sign * 9.59, 0), a(sign * 9.59, 1.3), 0.096, coal);
      }
    }
    lane.quad(a(-9, -0.07), a(-12, -0.16), b(-12, -0.16), b(-9, -0.07), left);
    lane.quad(
      a(-12, -0.16),
      [f.x - 19, -1, s],
      [itemAt(points, j + 1).f.x - 19, -1, s + 3],
      b(-12, -0.16),
      left,
    );
    for (let k = 0; k < 4; k++)
      lane.quad(
        itemAt(q, k),
        itemAt(q, k + 1),
        itemAt(w, k + 1),
        itemAt(w, k),
        k < 2 ? rightcol : kind === 1 ? 0xc77952 : k === 2 ? 0x78955e : 0x8a958b,
      );
    if (tunnel) {
      for (const side of [-1, 1]) {
        const x = 9.67 * side,
          inner = x * 0.83;
        world.quad(a(x, -1), a(x, 5.75), b(x, 5.75), b(x, -1), 0x333b4a);
        world.quad(a(x, 5.75), a(inner, 8), b(inner, 8), b(x, 5.75), 0x212733);
        world.quad(a(inner, 8), a(0, 8), b(0, 8), b(inner, 8), 0x1a2031);
        world.quad(
          a(x * 0.99, 1),
          a(x * 0.99, 1.16),
          b(x * 0.99, 1.16),
          b(x * 0.99, 1),
          side > 0 ? 0xff5a31 : 0x1cdcff,
          LIT,
        );
        if (j % 2 === 0) {
          world.beam(a(side * 6, 7.83), b(side * 6, 7.83), 0.26, 0xe5faff, LIT, 0.09);
          world.beam(a(x * 0.99, 1.94), a(x * 0.99, 4.92), 0.109, 0x99b8ed, LIT);
        }
        if (j % 4 === 0 || j === 31) {
          const p = j === 31 ? b : a;
          world.beam(p(x, 0), p(x, 5.75), 0.72, 0x52657b);
          world.beam(p(x, 5.75), p(inner, 8), 0.72, 0x52657b);
          world.beam(p(inner, 8), p(0, 8), 0.72, 0x52657b);
          if (!j || j === 31) {
            world.beam(p(inner, 7.6), p(0, 7.6), 0.168, 0xd9ff23, LIT);
            world.beam(p(x, 5.7), p(side * 16, 5.7), 1.6, 0x4e5161);
            world.beam(p(x, 7.6), p(side * 16, 7.6), 1.6, 0x4e5161);
          }
        }
      }
      continue;
    }
    if (j % 4 === 0) {
      const p = a(12 + rng() * 3, -0.8);
      if (kind === 0) palm(near, p, 7 + rng() * 7, rng);
      else if (kind === 1) cacti(near, p, 2 + rng() * 3);
      else for (let i = 0; i < 3; i++) tree(near, a(11 + rng() * 6, -1), 7 + rng() * 11, rng);
      if ((j + 8) % 12 === 0) banner(world, f, 1);
      if (rng() < 0.45 && abs(s) > 22) {
        if (kind === 0) palm(near, a(-11, -0.59), 6 + rng() * 5, rng);
        else if (kind === 2) tree(near, a(-11, -0.52), 7 + rng() * 4, rng);
      }
    }
    if (j % 8 === 1) {
      if (kind === 0) villa(world, [f.x + 24 + rng() * 9, f.h + 4, s], rng);
      else
        rock(
          world,
          [f.x + 27, f.h, s],
          11,
          kind === 1 ? 18 + rng() * 21 : 10,
          13,
          kind === 1 ? 0xc1643d : 0x71847a,
          rng,
        );
      if (kind === 2) tree(world, [f.x + 23, f.h + 5, s], 12 + rng() * 12, rng);
    }
    if (j % 12 === 3) {
      const side = rng() < 0.37 && abs(s) > 39 ? -1 : 1,
        x = 10.35 * side;
      const p = a(x, 0),
        top = a(x, 8.2),
        bulb = a(x - side * 2.6, 8.1);
      world.beam(p, top, 0.113, 0x364552, METAL);
      world.beam(top, bulb, 0.134, 0x435163);
      world.box(bulb, 0.936, 0.112, 0.371, 0xfff6d9, LIT);
    }
    if (j % 8 === 4 && abs(s) > 26) {
      const x = 9.039,
        txt = itemAt([0, 11, 14, 13], floor(rng() * 4));
      world.sign(b(x, 0.19), a(x, 0.19), a(x, 0.98), b(x, 0.98), txt);
    }
  }
  if (index === 0 && kind === 0) {
    palm(near, [-10.96, 16.8, 16.7], 8.2, rng);
    palm(near, [-10.74, 16.85, -8], 8.9, rng);
    palm(near, [-12.5, 16.5, 23], 12.43, rng);
  }
  if (kind === 0) {
    if (wrap(index, 8) === 0) bridge(world, road.x(start) - 173, start + 110);
    for (let i = 0; i < 4; i++)
      yacht(world, [-83 - rng() * 109, 0.25, start + 96 * rng()], 2 + rng() * 4.3);
    const pos: Vec3 = [-289 - rng() * 23, 0, start];
    rock(world, pos, 42, 11 + rng() * 11, 57, 0x609269, rng);
    for (let j = 0; j < 8; j++) {
      const h = 9 + rng() * 39,
        p = add(pos, [rng() * 47, 0, rng() * 80]);
      world.box(add(p, [0, h * 0.5, 0]), 7 + rng() * 14, h, 9 + rng() * 8, 0xe9dfca);
      for (let y = 9; y < h; y += 4) world.box(add(p, [7, y, 0]), 0.7, 1.2, 9, 0x548da5);
    }
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++)
      rock(
        world,
        [-142 - rng() * 78, 0, start + 96 * rng()],
        18 + rng() * 29,
        16 + rng() * 41,
        23,
        0xc87549,
        rng,
      );
    if (index % 4 < 2) windmill(world, [road.x(start) - 54, 0, start + 5], 44);
  } else {
    for (let i = 0; i < 3; i++)
      rock(
        world,
        [-205 - rng() * 65, 0, start + 96 * rng()],
        44,
        25 + rng() * 40,
        52,
        0x657f79,
        rng,
      );
    if (index % 3 === 0) windmill(world, [-86, 0, start + 24], 44);
  }
  if (start >= 384 && (start - 384) % 576 === 0 && start < road.end - 60)
    gates(world, (start - 384) / 576);
  if (start === road.end) gates(world, 0, true);
  return { world: world.upload(), lane: lane.upload(), near: near.upload() };
}
const sectors = new Map<number, WorldSector>();
let groundMesh: Mesh | undefined;
let horizon: Mesh | undefined;
let activeKind = 0;
function resetWorld(): void {
  for (const set of sectors.values()) for (const m of Object.values(set)) m.dispose();
  sectors.clear();
  if (groundMesh && horizon) {
    groundMesh.dispose();
    horizon.dispose();
  }
  road = new Road(cfg);
  activeKind = road.kind;
  groundMesh = ground();
  horizon = farWorld();
}
function scenery(s: number, lookBack: boolean, show: boolean): void {
  if (activeKind !== road.region(s)) {
    activeKind = road.region(s);
    groundMesh?.dispose();
    horizon?.dispose();
    groundMesh = ground(activeKind);
    horizon = farWorld(activeKind);
  }
  const mid = floor(s / chunkLength),
    lo = mid - (lookBack ? 4 : show ? 3 : 1),
    hi = mid + (lookBack ? 1 : show ? 4 : 5);
  for (const [i, set] of sectors)
    if (i < mid - 5 || i > mid + 6) {
      for (const m of Object.values(set)) m.dispose();
      sectors.delete(i);
    }
  if (groundMesh) render.draw(groundMesh, basis([0, 0, s]), false);
  if (horizon) render.draw(horizon, basis([0, 0, s]), false);
  for (let i = lo; i <= hi; i++) {
    if (!sectors.has(i)) sectors.set(i, chunk(i));
    const a = sectors.get(i);
    if (!a) continue;
    const near = abs(mid - i) < 2;
    render.draw(a.lane, identity, false);
    render.draw(a.world, identity, near);
    if (near || (abs(mid - i) === 2 && cfg.quality === 2)) render.draw(a.near, identity, near);
  }
}
