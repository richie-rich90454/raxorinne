const coal = 0x10131b, trim = 0x232631, carbon = 0x181d27, chrome = 0xb9c3cc, tail = 0xff1431;
function carBody(id, color, stripe, wing, detail = true) {
  const m = new Mesh(), retro = id === 1, lm = id === 2,
        H = retro ? .095 :
      lm          ? -.09 :
                    0,
        L = lm ? 2.43 :
      retro    ? 2.17 :
                 2.28;
  const axle = lm ? 1.5 : retro ? 1.27 : 1.39;
  const profiles = [
    [-L, .945, .785, .19],
    [-L + .09, 1.005, .835, .16],
    [-axle - .455, 1.044, .864, .16],
    [-axle - .41, 1.065, .886, .44],
    [-axle - .316, 1.078, .913, .652],
    [-axle - .18, 1.089, .93, .765],
    [-axle, 1.091, .941, .812],
    [-axle + .18, 1.08, .92, .765],
    [-axle + .316, 1.065, .88, .652],
    [-axle + .41, 1.042, .852, .44],
    [-axle + .455, 1.03, .839, .14],
    [-.62, 1.01, .828, .14],
    [.45, .993, .803, .14],
    [axle - .455, 1.015, .816, .14],
    [axle - .41, 1.028, .837, .44],
    [axle - .316, 1.047, .855, .652],
    [axle - .18, 1.058, .869, .765],
    [axle, 1.061, .873, .809],
    [axle + .18, 1.056, .851, .765],
    [axle + .316, 1.045, .795, .652],
    [axle + .41, 1.033, .736, .44],
    [axle + .455, 1.026, .702, .145],
    [L - .12, 1.001, .608, .145],
    [L, .935, .522, .175]
  ];
  const curve = profiles.map(([z, w, h, floorY]) => {
    h += H * .38 + (retro && z > .86 ? .078 : 0);
    let center = h - (abs(abs(z) - axle) < .5 ? .055 : .016);
    if (!retro && z > .8) center -= .066;
    return [
      [w - .039, floorY, z], [w - .008, mix(floorY, h, .4), z], [w, mix(floorY, h, .74), z],
      [w - .038, h - .029, z], [w - .135, h, z], [.68, center, z], [.26, center + .008, z],
      [.043, center + .012, z], [0, center + .012, z]
    ]
  });
  function flip(p, s) { return [s * p[0], p[1], p[2]] }
  function band(p, q, i, s, c, k = PAINT) {
    m.quad(flip(p[i], s), flip(q[i], s), flip(q[i + 1], s), flip(p[i + 1], s), c, k)
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < curve.length - 1; j++) {
      let a = curve[j], b = curve[j + 1];
      for (let i = 0; i < a.length - 1; i++) {
        const racing = (stripe === 1 && i === 6) || (stripe === 2 && i === 7);
        band(a, b, i, s, racing ? (stripe === 1 ? coal : 0xf4f5ed) : color, racing ? METAL : PAINT);
      }
      let A = flip(a[0], s), B = flip(b[0], s);
      m.quad(A, B, [.68 * s, B[1], B[2]], [.68 * s, A[1], A[2]], coal);
      if (abs(abs(A[2]) - axle) < .46 && abs(abs(B[2]) - axle) < .46) m.beam(A, B, .021, coal)
    }
  }
  m.box([0, .27, 0], 1.68, .255, 2 * L - .095, coal);
  m.box([0, .461, -.27], 1.52, .35, 2 * L - .83, carbon);
  // The roof, pillars and glass share a set of cross sections.
  const canopy = [
    [-1.68, .72, .826, .87], [-1.27, .757, .865, .964], [retro ? -.84 : -.78, .724, 1.156 + H, 1.231 + H],
    [-.6, .712, 1.201 + H, 1.265 + H], [-.22, .69, 1.223 + H, 1.279 + H], [.12, .663, 1.207 + H, 1.264 + H],
    [.214, .674, 1.189 + H, 1.247 + H], [retro ? .88 : 1.126, .768, .796, .811]
  ];
  if (retro) {
    canopy[0][0] = -1.43;
    canopy[1][0] = -1.18
  }
  for (let s of [-1, 1]) {
    let top = canopy.map(
        ([z, w, h, t]) => [
            [s * .828, z < -.7 ? .831 : .774, z], [s * w, h, z], [s * w * .881, mix(h, t, .72), z],
            [s * .26, t, z], [s * .043, t + .004, z], [0, t + .005, z]]);
    for (let j = 0; j < top.length - 1; j++) {
      let a = top[j], b = top[j + 1], rear = j < 2, glass = rear || j === 6;
      for (let i = 0; i < 5; i++) {
        let window = i === 0 ? j >= 3 : glass;
        const line = !window && ((stripe === 1 && i === 3) || (stripe === 2 && i === 4));
        m.quad(
            a[i], b[i], b[i + 1], a[i + 1],
            window   ? 0x112338 :
                line ? (stripe === 1 ? coal : 0xffffff) :
                       color,
            window ? GLASS : PAINT)
      }
      m.beam(a[0], b[0], .032, color, PAINT);
      m.beam(a[1], b[1], .035, j === 6 ? coal : color, PAINT)
    }
    m.beam(top[3][0], top[3][1], .055, coal);
    m.beam(top[4][0], top[4][1], .034, coal);
    m.beam(top[6][1], top[7][0], .05, color, PAINT);
    m.beam([s * .83, .849, -1.68], top[3][1], .044, color, PAINT);
    m.tri([s * .83, .849, -1.68], top[3][1], top[3][0], color, PAINT);
    // Door inlets, skirts, mirror stalks and handles.
    const intake = lm ? .28 : 0;
    let p = [
      [1.034, .265, -axle + .5], [1.04, .695, -axle + .53], [1.032, .736, -.34 + intake],
      [1.018, .53, -.493 + intake]
    ].map(q => flip(q, s));
    m.quad(...p, coal);
    m.beam(p[0], p[3], .043, trim, METAL);
    m.beam([1.032 * s, .235, -axle + .5], [1.005 * s, .235, axle - .49], .058, color, PAINT);
    m.box([s * 1.008, .148, 0], .117, .1, axle * 2 - .81, carbon, METAL);
    m.beam([.807 * s, .846, .502], [1.028 * s, .934, .494], .043, coal);
    m.box([1.052 * s, .964, .498], .215, .099, .14, color, PAINT);
    m.box([1.05 * s, .967, .425], .197, .071, .01, 0x3d5366, GLASS);
    m.box([s * 1.012, .694, -.222], .015, .027, .18, trim, METAL);
    if (detail) {
      m.beam([s * 1.015, .77, .628], [s * 1.007, .255, .574], .011, trim);
      m.beam([s * 1.014, .25, -.538], [s * 1.013, .774, -.357], .012, trim);
      m.sign(
          [1.026 * s, .326, -.271 * s], [1.026 * s, .326, .55 * s], [1.026 * s, .662, .55 * s],
          [1.026 * s, .662, -.271 * s], 7)
    }
    if (!retro) {
      for (let j = 0; j < 5; j++)
        m.box(
            [s * .863, .925 - .011 * abs(j - 2) + .38 * H, -axle - .213 + j * .095], .124, .028, .048, coal)
    }
  }
  // Rear fascia and the inset light assembly.
  const z = -L - .012, hi = .783 + H * .34;
  m.box([0, .484, z + .051], 1.88, .563, .112, color, PAINT);
  m.box([0, hi - .155, z - .017], 1.867, .244, .05, 0x080d13, GLASS);
  m.box([0, hi - .055, z - .049], 1.837, .018, .014, tail, LIT);
  m.box([0, hi - .208, z - .05], .324, .073, .008, coal);
  m.sign(
      [-.157, hi - .244, z - .056], [.157, hi - .244, z - .056], [.157, hi - .162, z - .056],
      [-.157, hi - .162, z - .056], 4 + id);
  m.box([0, .337, z - .025], .675, .219, .064, coal);
  m.sign([-.228, .27, z - .060], [.228, .27, z - .060], [.228, .415, z - .06], [-.228, .415, z - .06], 3);
  m.box([0, .151, z + .102], 2.013, .123, .354, carbon, METAL);
  m.box([0, .208, z + .003], 1.554, .041, .13, coal);
  m.box([0, .118, z - .051], 1.684, .02, .092, color, PAINT);
  for (let i = -3; i <= 3; i++) m.box([i * .142, .127, z + .02], .025, .141, .269, coal);
  for (let s of [-1, 1]) {
    if (retro) {
      for (let i = 0; i < 2; i++) {
        let x = s * (.56 + i * .215);
        m.tube([x, hi - .149, z - .05], [x, hi - .149, z - .07], .092, .091, tail, LIT, 18);
        m.tube([x, hi - .149, z - .073], [x, hi - .149, z - .08], .058, .055, 0x590925, 0, 16)
      }
    } else {
      for (let i = 0; i < (lm ? 3 : 2); i++) {
        let y = hi - .092 - i * .052;
        m.beam(
            [s * (.263 + i * .098), y, z - .066], [s * .887, y + (.01 + lm * .014), z - .066], .021,
            0xff1028, LIT, .029);
        m.beam([s * .887, y + .009, z - .066], [s * .982, y + .059, z + .126], .026, tail, LIT)
      }
      m.beam([s * .88, hi - .077, z - .06], [s * .762, hi - .207, z - .063], .024, tail, LIT);
    }
    m.box([s * .696, .349, z - .017], .506, .192, .057, coal);
    for (let i = 0; i < 4; i++) m.box([s * .682, .286 + .041 * i, z - .049], .437, .012, .019, trim, METAL);
    m.box([s * .935, .465, z + .021], .094, .541, .124, color, PAINT);
    for (let i = 0; i < 2; i++) {
      let x = s * (.54 + i * .167);
      m.tube([x, .245, z], [x, .245, z - .112], .083, .085, chrome, METAL, 12);
      m.tube([x, .245, z - .114], [x, .245, z - .121], .064, .068, 0x030405, 0, 12);
    }
    if (wing) {
      const wh = lm ? 1.17 : retro ? 1.08 : 1.027;
      m.beam([s * .61, .768, z + .28], [s * .63, wh, z + .102], .046, coal, METAL, .078);
      m.box([s * 1.054, wh + .018, z + .133], .027, .141, .313, coal, METAL);
      m.box([s * 1.07, wh + .052, z + .133], .009, .022, .214, color, LIT)
    }
    // Headlamps wrap around the fenders.
    const nose = curve.at(-1);
    for (let j = 3; j < 8; j++) {
      let a = flip(nose[j], s), b = flip(nose[j + 1], s);
      m.quad(a, b, [b[0], .153, L], [a[0], .153, L], color, PAINT)
    }
    m.box([s * .474, .316, L - .036], .949, .313, .079, color, PAINT);
    m.box([0, .164, L - .058], 1.981, .086, .254, coal, METAL);
    m.box([s * .699, .355, L + .01], .392, .18, .041, coal);
    m.box([0, .314, L + .005], .849, .201, .058, coal);
    m.beam([s * .307, .197, L + .044], [s * .466, .431, L + .044], .045, color, PAINT);
    m.box([s * .669, .18, L + .064], .58, .02, .056, color, PAINT);
    m.box([s * .716, .465, L + .015], .432, .136, .033, coal, GLASS);
    for (let j = 0; j < 3; j++) m.box([s * .698, .283 + j * .043, L + .037], .361, .015, .015, trim, METAL);
    for (let j = 0; j < 6; j++)
      m.box([s * (.03 + j * .059), .314, L + .036], .012, .165, .013, trim, METAL);
    m.box([0, .466, L + .013], .091, .041, .036, chrome, METAL);
    m.beam([s * .546, .445, L + .047], [s * .854, .477, L + .049], .017, 0xbce2f9, LIT);
    m.beam([s * .873, .455, L + .043], [s * .908, .304, L + .045], .016, 0xeaffff, LIT);
    m.beam([s * .465, .503, L + .045], [s * .919, .539, L + .04], .038, 0xedfdff, LIT);
    m.beam([s * .919, .539, L + .04], [s * .943, .709, L - .389], .047, 0xdfffff, LIT);
  }
  if (lm) m.tri([0, 1.202, -.38], [0, .906, -2.19], [0, .85, -.38], color, PAINT);
  if (wing) {
    let wh = lm ? 1.17 : retro ? 1.08 : 1.027;
    m.box([0, wh, z + .135], 2.117, .05, .222, coal, METAL);
    m.box([0, wh + .03, z + .02], 2.093, .032, .049, trim, METAL)
  } else
    m.box([0, hi + .043, z + .069], 1.866, .059, .157, color, PAINT);
  if (!retro) {
    for (let i = 0; i < 5; i++)
      m.box([0, .876 + i * .029, z + .458 + i * .122], 1.214, .044, .092, carbon, METAL)
  }
  return m.upload()
}
function makeWheel(detail = true) {
  const m = new Mesh(), n = detail ? 32 : 14;
  const ring = (a, b, r, t, c, k = METAL) => m.tube([a, 0, 0], [b, 0, 0], r, t, c, k, n, false);
  ring(-.167, .104, .385, .385, 0x15171b, RUBBER);
  ring(.104, .14, .385, .353, 0x1b1e25, RUBBER);
  ring(.14, .143, .353, .293, 0x14171b, RUBBER);
  ring(.143, .143, .293, .266, 0x6e7784);
  ring(.143, .14, .266, .249, 0x282d34);
  ring(.138, .056, .255, .255, 0x191b1d);
  m.tube([-.16, 0, 0], [.035, 0, 0], .385, .343, 0x0a0c10, 0, n);
  m.tube([.037, 0, 0], [.064, 0, 0], .229, .229, 0x52535a, METAL, n);
  for (let j = 0; j < 10; j++) {
    let a = j * TAU / 10;
    for (let s of detail ? [-1, 1] : [0]) {
      let p = [.129, .068 * cos(a), .068 * sin(a)],
          q = [.145, .27 * cos(a + s * .164 + .097), .27 * sin(a + s * .164 + .097)];
      m.beam(p, q, detail ? .021 : .041, 0x7f8790, METAL, .028)
    }
  }
  m.tube([.044, 0, 0], [.15, 0, 0], .106, .079, 0x343843, METAL, 12);
  m.tube([.15, 0, 0], [.156, 0, 0], .054, .054, 0xbbc2cb, METAL, 12);
  m.tube([.156, 0, 0], [.16, 0, 0], .039, .039, 0x171f29, METAL, 12);
  if (detail)
    for (let j = 0; j < 5; j++) {
      let a = j * TAU / 5;
      m.box([.157, .063 * cos(a), .063 * sin(a)], .012, .017, .017, chrome, METAL)
    }
  return m.upload()
}
let wheel, lowWheel, carMesh, shadowMesh, brakeMesh, flameMesh, opponents = [];
function buildCars() {
  if (!wheel) {
    wheel = makeWheel();
    lowWheel = makeWheel(false);
    let shadow = new Mesh();
    shadow.quad(
        [-1.58, .037, -3.18], [1.58, .037, -3.18], [1.58, .037, 3.18], [-1.58, .037, 3.18], 0x010617,
        SHADOW);
    shadowMesh = shadow.upload();
    let brake = new Mesh(), flame = new Mesh();
    for (let s of [-1, 1]) {
      brake.box([s * .59, .67, -.083], .56, .055, .018, 0xff4032, LIT);
      for (let j = 0; j < 2; j++) {
        const x = s * (.54 + j * .167);
        flame.tube([x, .244, -.131], [x, .244, -.86], .078, .006, 0x0abaff, LIT, 8);
        flame.tube([x, .244, -.135], [x, .244, -.47], .092, .007, 0xf1ffff, LIT, 8)
      }
    }
    brakeMesh = brake.upload();
    flameMesh = flame.upload();
    opponents = [0xec3442, 0x19bcdd, 0xfaf8ea, 0x753dce, 0xff7631, 0x54cf63, 0x2a60e5, 0xc6d7de].map(
        (c, i) => carBody(i % 3, c, (i + 1) % 3, i % 2 === 0, false))
  }
  if (carMesh) carMesh.dispose();
  carMesh = carBody(cfg.car, cfg.paint[cfg.car], cfg.stripe[cfg.car], cfg.wing[cfg.car])
}
function pose(obj) {
  let fr = road.frame(obj.s), yaw = obj.yaw || 0;
  let f = norm(add(mul(fr.f, cos(yaw)), mul(fr.side, sin(yaw)))), r = norm(cross(fr.u, f)), u = cross(f, r);
  return { p: fr.at(obj.x), r, u, f, fr }
}
function showCar(obj, index = -1, ghost = false) {
  const {p, r, u, f} = pose(obj), mine = index === -1, id = mine ? cfg.car : index % 3;
  const a = id === 2 ? 1.5 : id === 1 ? 1.27 : 1.39;
  const shadow = basis(p, r, u, f);
  let roll = mine ? obj.roll || 0 : 0, bounce = mine ? obj.pitch || 0 : 0;
  let R = add(r, mul(u, roll)), F = add(f, mul(u, bounce)), U = norm(cross(F, R));
  let model = basis(p, R, U, F);
  if (!ghost) render.draw(shadowMesh, shadow, false, .74);
  render.draw(mine ? carMesh : opponents[index], model, !ghost, ghost ? .31 : 1);
  if (ghost) return;
  let b = basis(add(p, mul(F, -(id === 2 ? 2.43 : id === 1 ? 2.17 : 2.28))), R, U, F);
  if (obj.braking) render.draw(brakeMesh, b, false);
  if (obj.boosting) render.draw(flameMesh, b, false);
  for (let t of [-1, 1])
    for (let s of [-1, 1]) {
      let P = add(add(p, mul(r, s * (t < 0 ? .925 : .902))), add(mul(f, a * t), mul(u, .385)));
      let steer = t > 0 && mine ? (obj.steer || 0) * .26 - (obj.yaw || 0) * .6 : 0;
      let X = add(mul(r, cos(steer)), mul(f, -sin(steer))), Z = add(mul(f, cos(steer)), mul(r, sin(steer)));
      let angle = obj.spin || 0;
      render.draw(
          mine ? wheel : lowWheel,
          basis(
              P, mul(X, s), add(mul(u, cos(angle)), mul(Z, sin(angle))),
              add(mul(Z, cos(angle)), mul(u, -sin(angle)))),
          false)
    }
}
