const coal = 0x10131b,
  trim = 0x232631,
  carbon = 0x181d27,
  chrome = 0xb9c3cc,
  tail = 0xff1431;
type CarSection = [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3, Vec3, Vec3, Vec3];
function carAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError('Car geometry index out of range.');
  return item;
}
function carLength(id: number): number {
  return carAt([2.28, 2.17, 2.43], id);
}
function carBody(id: number, color: number, stripe: number, wing: boolean, detail = true): Mesh {
  const m = new Mesh(),
    retro = id === 1,
    lm = id === 2,
    H = retro ? 0.095 : lm ? -0.09 : 0,
    L = carLength(id);
  const axle = carAt(cars, id).wheelbase * 0.5;
  const profiles: [number, number, number, number][] = [
    [-L, 0.945, 0.785, 0.19],
    [-L + 0.09, 1.005, 0.835, 0.16],
    [-axle - 0.455, 1.044, 0.864, 0.16],
    [-axle - 0.41, 1.065, 0.886, 0.44],
    [-axle - 0.316, 1.078, 0.913, 0.652],
    [-axle - 0.18, 1.089, 0.93, 0.765],
    [-axle, 1.091, 0.941, 0.812],
    [-axle + 0.18, 1.08, 0.92, 0.765],
    [-axle + 0.316, 1.065, 0.88, 0.652],
    [-axle + 0.41, 1.042, 0.852, 0.44],
    [-axle + 0.455, 1.03, 0.839, 0.14],
    [-0.62, 1.01, 0.828, 0.14],
    [0.45, 0.993, 0.803, 0.14],
    [axle - 0.455, 1.015, 0.816, 0.14],
    [axle - 0.41, 1.028, 0.837, 0.44],
    [axle - 0.316, 1.047, 0.855, 0.652],
    [axle - 0.18, 1.058, 0.869, 0.765],
    [axle, 1.061, 0.873, 0.809],
    [axle + 0.18, 1.056, 0.851, 0.765],
    [axle + 0.316, 1.045, 0.795, 0.652],
    [axle + 0.41, 1.033, 0.736, 0.44],
    [axle + 0.455, 1.026, 0.702, 0.145],
    [L - 0.12, 1.001, 0.608, 0.145],
    [L, 0.935, 0.522, 0.175],
  ];
  const curve: CarSection[] = profiles.map(([z, w, h, floorY]): CarSection => {
    h += H * 0.38 + (retro && z > 0.86 ? 0.078 : 0);
    let center = h - (abs(abs(z) - axle) < 0.5 ? 0.055 : 0.016);
    if (!retro && z > 0.8) center -= 0.066;
    return [
      [w - 0.039, floorY, z],
      [w - 0.008, mix(floorY, h, 0.4), z],
      [w, mix(floorY, h, 0.74), z],
      [w - 0.038, h - 0.029, z],
      [w - 0.135, h, z],
      [0.68, center, z],
      [0.26, center + 0.008, z],
      [0.043, center + 0.012, z],
      [0, center + 0.012, z],
    ];
  });
  function flip(p: Vec3, s: number): Vec3 {
    return [s * p[0], p[1], p[2]];
  }
  function band(p: CarSection, q: CarSection, i: number, s: number, c: number, k = PAINT): void {
    m.quad(
      flip(carAt(p, i), s),
      flip(carAt(q, i), s),
      flip(carAt(q, i + 1), s),
      flip(carAt(p, i + 1), s),
      c,
      k,
    );
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < curve.length - 1; j++) {
      const a = carAt(curve, j),
        b = carAt(curve, j + 1);
      for (let i = 0; i < a.length - 1; i++) {
        const racing = (stripe === 1 && i === 6) || (stripe === 2 && i === 7);
        band(a, b, i, s, racing ? (stripe === 1 ? coal : 0xf4f5ed) : color, racing ? METAL : PAINT);
      }
      const A = flip(a[0], s),
        B = flip(b[0], s);
      m.quad(A, B, [0.68 * s, B[1], B[2]], [0.68 * s, A[1], A[2]], coal);
      if (abs(abs(A[2]) - axle) < 0.46 && abs(abs(B[2]) - axle) < 0.46) m.beam(A, B, 0.021, coal);
    }
  }
  m.box([0, 0.27, 0], 1.68, 0.255, 2 * L - 0.095, coal);
  m.box([0, 0.461, -0.27], 1.52, 0.35, 2 * L - 0.83, carbon);
  // The roof, pillars and glass share a set of cross sections.
  const canopy: [number, number, number, number][] = [
    [-1.68, 0.72, 0.826, 0.87],
    [-1.27, 0.757, 0.865, 0.964],
    [retro ? -0.84 : -0.78, 0.724, 1.156 + H, 1.231 + H],
    [-0.6, 0.712, 1.201 + H, 1.265 + H],
    [-0.22, 0.69, 1.223 + H, 1.279 + H],
    [0.12, 0.663, 1.207 + H, 1.264 + H],
    [0.214, 0.674, 1.189 + H, 1.247 + H],
    [retro ? 0.88 : 1.126, 0.768, 0.796, 0.811],
  ];
  if (retro) {
    carAt(canopy, 0)[0] = -1.43;
    carAt(canopy, 1)[0] = -1.18;
  }
  for (const s of [-1, 1]) {
    const top = canopy.map(([z, w, h, t]): Vec3[] => [
      [s * 0.828, z < -0.7 ? 0.831 : 0.774, z],
      [s * w, h, z],
      [s * w * 0.881, mix(h, t, 0.72), z],
      [s * 0.26, t, z],
      [s * 0.043, t + 0.004, z],
      [0, t + 0.005, z],
    ]);
    for (let j = 0; j < top.length - 1; j++) {
      const a = carAt(top, j),
        b = carAt(top, j + 1),
        rear = j < 2,
        glass = rear || j === 6;
      for (let i = 0; i < 5; i++) {
        const window = i === 0 ? j >= 3 : glass;
        const line = !window && ((stripe === 1 && i === 3) || (stripe === 2 && i === 4));
        m.quad(
          carAt(a, i),
          carAt(b, i),
          carAt(b, i + 1),
          carAt(a, i + 1),
          window ? 0x112338 : line ? (stripe === 1 ? coal : 0xffffff) : color,
          window ? GLASS : PAINT,
        );
      }
      m.beam(carAt(a, 0), carAt(b, 0), 0.032, color, PAINT);
      m.beam(carAt(a, 1), carAt(b, 1), 0.035, j === 6 ? coal : color, PAINT);
    }
    m.beam(carAt(carAt(top, 3), 0), carAt(carAt(top, 3), 1), 0.055, coal);
    m.beam(carAt(carAt(top, 4), 0), carAt(carAt(top, 4), 1), 0.034, coal);
    m.beam(carAt(carAt(top, 6), 1), carAt(carAt(top, 7), 0), 0.05, color, PAINT);
    m.beam([s * 0.83, 0.849, -1.68], carAt(carAt(top, 3), 1), 0.044, color, PAINT);
    m.tri([s * 0.83, 0.849, -1.68], carAt(carAt(top, 3), 1), carAt(carAt(top, 3), 0), color, PAINT);
    // Door inlets, skirts, mirror stalks and handles.
    const intake = lm ? 0.28 : 0;
    const p: [Vec3, Vec3, Vec3, Vec3] = [
      flip([1.034, 0.265, -axle + 0.5], s),
      flip([1.04, 0.695, -axle + 0.53], s),
      flip([1.032, 0.736, -0.34 + intake], s),
      flip([1.018, 0.53, -0.493 + intake], s),
    ];
    m.quad(p[0], p[1], p[2], p[3], coal);
    m.beam(p[0], p[3], 0.043, trim, METAL);
    m.beam([1.032 * s, 0.235, -axle + 0.5], [1.005 * s, 0.235, axle - 0.49], 0.058, color, PAINT);
    m.box([s * 1.008, 0.148, 0], 0.117, 0.1, axle * 2 - 0.81, carbon, METAL);
    m.beam([0.807 * s, 0.846, 0.502], [1.028 * s, 0.934, 0.494], 0.043, coal);
    m.box([1.052 * s, 0.964, 0.498], 0.215, 0.099, 0.14, color, PAINT);
    m.box([1.05 * s, 0.967, 0.425], 0.197, 0.071, 0.01, 0x3d5366, GLASS);
    m.box([s * 1.012, 0.694, -0.222], 0.015, 0.027, 0.18, trim, METAL);
    if (detail) {
      m.beam([s * 1.015, 0.77, 0.628], [s * 1.007, 0.255, 0.574], 0.011, trim);
      m.beam([s * 1.014, 0.25, -0.538], [s * 1.013, 0.774, -0.357], 0.012, trim);
      m.sign(
        [1.026 * s, 0.326, -0.271 * s],
        [1.026 * s, 0.326, 0.55 * s],
        [1.026 * s, 0.662, 0.55 * s],
        [1.026 * s, 0.662, -0.271 * s],
        7,
      );
    }
    if (!retro) {
      for (let j = 0; j < 5; j++)
        m.box(
          [s * 0.863, 0.925 - 0.011 * abs(j - 2) + 0.38 * H, -axle - 0.213 + j * 0.095],
          0.124,
          0.028,
          0.048,
          coal,
        );
    }
  }
  // Rear fascia and the inset light assembly.
  const z = -L - 0.012,
    hi = 0.783 + H * 0.34;
  m.box([0, 0.484, z + 0.051], 1.88, 0.563, 0.112, color, PAINT);
  m.box([0, hi - 0.155, z - 0.017], 1.867, 0.244, 0.05, 0x080d13, GLASS);
  m.box([0, hi - 0.055, z - 0.049], 1.837, 0.018, 0.014, tail, LIT);
  m.box([0, hi - 0.208, z - 0.05], 0.324, 0.073, 0.008, coal);
  m.sign(
    [-0.157, hi - 0.244, z - 0.056],
    [0.157, hi - 0.244, z - 0.056],
    [0.157, hi - 0.162, z - 0.056],
    [-0.157, hi - 0.162, z - 0.056],
    4 + id,
  );
  m.box([0, 0.337, z - 0.025], 0.675, 0.219, 0.064, coal);
  m.sign(
    [-0.228, 0.27, z - 0.06],
    [0.228, 0.27, z - 0.06],
    [0.228, 0.415, z - 0.06],
    [-0.228, 0.415, z - 0.06],
    3,
  );
  m.box([0, 0.151, z + 0.102], 2.013, 0.123, 0.354, carbon, METAL);
  m.box([0, 0.208, z + 0.003], 1.554, 0.041, 0.13, coal);
  m.box([0, 0.118, z - 0.051], 1.684, 0.02, 0.092, color, PAINT);
  for (let i = -3; i <= 3; i++) m.box([i * 0.142, 0.127, z + 0.02], 0.025, 0.141, 0.269, coal);
  for (const s of [-1, 1]) {
    if (retro) {
      for (let i = 0; i < 2; i++) {
        const x = s * (0.56 + i * 0.215);
        m.tube([x, hi - 0.149, z - 0.05], [x, hi - 0.149, z - 0.07], 0.092, 0.091, tail, LIT, 18);
        m.tube(
          [x, hi - 0.149, z - 0.073],
          [x, hi - 0.149, z - 0.08],
          0.058,
          0.055,
          0x590925,
          0,
          16,
        );
      }
    } else {
      for (let i = 0; i < (lm ? 3 : 2); i++) {
        const y = hi - 0.092 - i * 0.052;
        m.beam(
          [s * (0.263 + i * 0.098), y, z - 0.066],
          [s * 0.887, y + (0.01 + Number(lm) * 0.014), z - 0.066],
          0.021,
          0xff1028,
          LIT,
          0.029,
        );
        m.beam(
          [s * 0.887, y + 0.009, z - 0.066],
          [s * 0.982, y + 0.059, z + 0.126],
          0.026,
          tail,
          LIT,
        );
      }
      m.beam(
        [s * 0.88, hi - 0.077, z - 0.06],
        [s * 0.762, hi - 0.207, z - 0.063],
        0.024,
        tail,
        LIT,
      );
    }
    m.box([s * 0.696, 0.349, z - 0.017], 0.506, 0.192, 0.057, coal);
    for (let i = 0; i < 4; i++)
      m.box([s * 0.682, 0.286 + 0.041 * i, z - 0.049], 0.437, 0.012, 0.019, trim, METAL);
    m.box([s * 0.935, 0.465, z + 0.021], 0.094, 0.541, 0.124, color, PAINT);
    for (let i = 0; i < 2; i++) {
      const x = s * (0.54 + i * 0.167);
      m.tube([x, 0.245, z], [x, 0.245, z - 0.112], 0.083, 0.085, chrome, METAL, 12);
      m.tube([x, 0.245, z - 0.114], [x, 0.245, z - 0.121], 0.064, 0.068, 0x030405, 0, 12);
    }
    if (wing) {
      const wh = lm ? 1.17 : retro ? 1.08 : 1.027;
      m.beam([s * 0.61, 0.768, z + 0.28], [s * 0.63, wh, z + 0.102], 0.046, coal, METAL, 0.078);
      m.box([s * 1.054, wh + 0.018, z + 0.133], 0.027, 0.141, 0.313, coal, METAL);
      m.box([s * 1.07, wh + 0.052, z + 0.133], 0.009, 0.022, 0.214, color, LIT);
    }
    // Headlamps wrap around the fenders.
    const nose = carAt(curve, curve.length - 1);
    for (let j = 3; j < 8; j++) {
      const a = flip(carAt(nose, j), s),
        b = flip(carAt(nose, j + 1), s);
      m.quad(a, b, [b[0], 0.153, L], [a[0], 0.153, L], color, PAINT);
    }
    m.box([s * 0.474, 0.316, L - 0.036], 0.949, 0.313, 0.079, color, PAINT);
    m.box([0, 0.164, L - 0.058], 1.981, 0.086, 0.254, coal, METAL);
    m.box([s * 0.699, 0.355, L + 0.01], 0.392, 0.18, 0.041, coal);
    m.box([0, 0.314, L + 0.005], 0.849, 0.201, 0.058, coal);
    m.beam([s * 0.307, 0.197, L + 0.044], [s * 0.466, 0.431, L + 0.044], 0.045, color, PAINT);
    m.box([s * 0.669, 0.18, L + 0.064], 0.58, 0.02, 0.056, color, PAINT);
    m.box([s * 0.716, 0.465, L + 0.015], 0.432, 0.136, 0.033, coal, GLASS);
    for (let j = 0; j < 3; j++)
      m.box([s * 0.698, 0.283 + j * 0.043, L + 0.037], 0.361, 0.015, 0.015, trim, METAL);
    for (let j = 0; j < 6; j++)
      m.box([s * (0.03 + j * 0.059), 0.314, L + 0.036], 0.012, 0.165, 0.013, trim, METAL);
    m.box([0, 0.466, L + 0.013], 0.091, 0.041, 0.036, chrome, METAL);
    m.beam([s * 0.546, 0.445, L + 0.047], [s * 0.854, 0.477, L + 0.049], 0.017, 0xbce2f9, LIT);
    m.beam([s * 0.873, 0.455, L + 0.043], [s * 0.908, 0.304, L + 0.045], 0.016, 0xeaffff, LIT);
    m.beam([s * 0.465, 0.503, L + 0.045], [s * 0.919, 0.539, L + 0.04], 0.038, 0xedfdff, LIT);
    m.beam([s * 0.919, 0.539, L - 0.025], [s * 0.943, 0.709, L - 0.389], 0.026, 0xdfffff, LIT);
  }
  if (lm) m.tri([0, 1.202, -0.38], [0, 0.906, -2.19], [0, 0.85, -0.38], color, PAINT);
  if (wing) {
    const wh = lm ? 1.17 : retro ? 1.08 : 1.027;
    m.box([0, wh, z + 0.135], 2.117, 0.05, 0.222, coal, METAL);
    m.box([0, wh + 0.03, z + 0.02], 2.093, 0.032, 0.049, trim, METAL);
  } else m.box([0, hi + 0.043, z + 0.069], 1.866, 0.059, 0.157, color, PAINT);
  if (!retro) {
    for (let i = 0; i < 5; i++)
      m.box([0, 0.876 + i * 0.029, z + 0.458 + i * 0.122], 1.214, 0.044, 0.092, carbon, METAL);
  }
  return m.upload();
}
function makeWheel(detail = true): Mesh {
  const m = new Mesh(),
    n = detail ? 32 : 14;
  const ring = (a: number, b: number, r: number, t: number, c: number, k = METAL): void =>
    m.tube([a, 0, 0], [b, 0, 0], r, t, c, k, n, false);
  ring(-0.167, 0.104, 0.385, 0.385, 0x15171b, RUBBER);
  ring(0.104, 0.14, 0.385, 0.353, 0x1b1e25, RUBBER);
  ring(0.14, 0.143, 0.353, 0.293, 0x14171b, RUBBER);
  ring(0.143, 0.143, 0.293, 0.266, 0x6e7784);
  ring(0.143, 0.14, 0.266, 0.249, 0x282d34);
  ring(0.138, 0.056, 0.255, 0.255, 0x191b1d);
  m.tube([-0.16, 0, 0], [0.035, 0, 0], 0.385, 0.343, 0x0a0c10, 0, n);
  m.tube([0.037, 0, 0], [0.064, 0, 0], 0.229, 0.229, 0x52535a, METAL, n);
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10;
    for (const s of detail ? [-1, 1] : [0]) {
      const p: Vec3 = [0.129, 0.068 * cos(a), 0.068 * sin(a)],
        q: Vec3 = [0.145, 0.27 * cos(a + s * 0.164 + 0.097), 0.27 * sin(a + s * 0.164 + 0.097)];
      m.beam(p, q, detail ? 0.021 : 0.041, 0x7f8790, METAL, 0.028);
    }
  }
  m.tube([0.044, 0, 0], [0.15, 0, 0], 0.106, 0.079, 0x343843, METAL, 12);
  m.tube([0.15, 0, 0], [0.156, 0, 0], 0.054, 0.054, 0xbbc2cb, METAL, 12);
  m.tube([0.156, 0, 0], [0.16, 0, 0], 0.039, 0.039, 0x171f29, METAL, 12);
  if (detail)
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      m.box([0.157, 0.063 * cos(a), 0.063 * sin(a)], 0.012, 0.017, 0.017, chrome, METAL);
    }
  return m.upload();
}
interface CosmeticDamageMeshes {
  body: Mesh;
  front: Mesh;
  rear: Mesh;
  left: Mesh;
  right: Mesh;
}
function makeCosmeticDamage(id: number): CosmeticDamageMeshes {
  const body = new Mesh(),
    front = new Mesh(),
    rear = new Mesh(),
    left = new Mesh(),
    right = new Mesh(),
    length = carLength(id);
  const scratch = (mesh: Mesh, a: Vec3, b: Vec3, halfWidth: Vec3): void => {
    mesh.quad(
      add(a, halfWidth),
      add(b, halfWidth),
      sub(b, halfWidth),
      sub(a, halfWidth),
      0xbcc1c2,
      PAINT,
    );
  };

  scratch(body, [0.12, 0.934, length - 1.04], [0.28, 0.918, length - 0.68], [0, 0.005, 0]);
  scratch(body, [-0.22, 0.938, length - 0.91], [-0.09, 0.927, length - 0.58], [0, 0.005, 0]);
  for (const side of [-1, 1]) {
    scratch(
      front,
      [side * 0.28, 0.236, length + 0.058],
      [side * 0.48, 0.281, length + 0.058],
      [0, 0.006, 0],
    );
    scratch(
      rear,
      [side * 0.48, 0.207, -length - 0.056],
      [side * 0.31, 0.254, -length - 0.056],
      [0, 0.006, 0],
    );
    scratch(
      side < 0 ? left : right,
      [side * 1.025, 0.411, 0.32],
      [side * 1.025, 0.461, -0.19],
      [0, 0.006, 0],
    );
    scratch(
      side < 0 ? left : right,
      [side * 1.026, 0.365, 0.16],
      [side * 1.026, 0.394, -0.34],
      [0, 0.004, 0],
    );
  }
  return {
    body: body.upload(),
    front: front.upload(),
    rear: rear.upload(),
    left: left.upload(),
    right: right.upload(),
  };
}
function damageLevel(value: number): number {
  const normalized = value > 1 ? value * 0.01 : value;
  return Number.isFinite(normalized) ? clamp(normalized) : 0;
}
function drawCosmeticDamage(obj: Driver, id: number, model: Float32Array): void {
  const damage = obj.damage;
  if (!damage) return;
  const body = damageLevel(damage.body),
    parts: readonly [keyof CosmeticDamageMeshes, number][] = [
      ['body', body],
      ['front', max(body, damageLevel(damage.front))],
      ['rear', max(body, damageLevel(damage.rear))],
      ['left', max(body, damageLevel(damage.left))],
      ['right', max(body, damageLevel(damage.right))],
    ],
    meshes = carAt(cosmeticDamage, id);
  for (const [part, severity] of parts) {
    if (severity > 0.035)
      render.draw(meshes[part], model, false, 0.08 + min(0.37, severity * 0.37));
  }
}
let wheels: Mesh[] = [];
let lowWheels: Mesh[] = [];
let playerCars: Mesh[] = [];
let shadowMesh: Mesh | undefined;
let brakeMesh: Mesh | undefined;
let reverseMesh: Mesh | undefined;
let flameMesh: Mesh | undefined;
let opponents: Mesh[][] = [];
let cosmeticDamage: CosmeticDamageMeshes[] = [];
function buildCars(): void {
  if (!wheels.length) {
    wheels = [0, 1, 2].map(() => makeWheel());
    lowWheels = [0, 1, 2].map(() => makeWheel(false));
    const shadow = new Mesh();
    shadow.quad(
      [-1.58, 0.037, -3.18],
      [1.58, 0.037, -3.18],
      [1.58, 0.037, 3.18],
      [-1.58, 0.037, 3.18],
      0x010617,
      SHADOW,
    );
    shadowMesh = shadow.upload();
    const brake = new Mesh(),
      reverse = new Mesh(),
      flame = new Mesh();
    for (const s of [-1, 1]) {
      brake.box([s * 0.59, 0.67, -0.083], 0.56, 0.055, 0.018, 0xff4032, LIT);
      reverse.box([s * 0.31, 0.641, -0.084], 0.135, 0.041, 0.018, 0xe8f4ff, LIT);
      for (let j = 0; j < 2; j++) {
        const x = s * (0.54 + j * 0.167);
        flame.tube([x, 0.244, -0.131], [x, 0.244, -0.86], 0.078, 0.006, 0x0abaff, LIT, 8);
        flame.tube([x, 0.244, -0.135], [x, 0.244, -0.47], 0.092, 0.007, 0xf1ffff, LIT, 8);
      }
    }
    brakeMesh = brake.upload();
    reverseMesh = reverse.upload();
    flameMesh = flame.upload();
    const colors = [0xec3442, 0x19bcdd, 0xfaf8ea, 0x753dce, 0xff7631, 0x54cf63, 0x2a60e5, 0xc6d7de];
    opponents = colors.map((color, i) =>
      [0, 1, 2].map((id) => carBody(id, color, (i + 1) % 3, i % 2 === 0, false)),
    );
    cosmeticDamage = [0, 1, 2].map(makeCosmeticDamage);
  }
  for (const mesh of playerCars) mesh.dispose();
  playerCars = [0, 1, 2].map((id) =>
    carBody(id, carAt(cfg.paint, id), carAt(cfg.stripe, id), carAt(cfg.wing, id)),
  );
}
function pose(obj: Driver): { p: Vec3; r: Vec3; u: Vec3; f: Vec3; fr: TrackFrame } {
  const fr = road.frame(obj.s),
    yaw = obj.yaw || 0;
  const f = norm(add(mul(fr.f, cos(yaw)), mul(fr.side, sin(yaw)))),
    r = norm(cross(fr.u, f)),
    u = cross(f, r);
  return {
    p: fr.at(obj.x, Number.isFinite(obj.heave) ? obj.heave : 0),
    r,
    u,
    f,
    fr,
  };
}
function carVisualId(obj: Driver, index: number, mine: boolean): number {
  const requested = obj.car;
  if (Number.isInteger(requested) && requested >= 0 && requested < cars.length) return requested;
  return mine ? cfg.car : index % 3;
}

function drawCarWheel(
  obj: Driver,
  wheelMesh: Mesh,
  spec: CarPreset,
  wheelIndex: number,
  wheelScale: number,
): void {
  const yaw = obj.yaw || 0;
  const front = wheelIndex < 2;
  const left = wheelIndex % 2 === 0;
  const side = left ? -1 : 1;
  const wheel = obj.wheels?.[wheelIndex];
  const spinAngle = wheel && Number.isFinite(wheel.rotation) ? wheel.rotation : obj.spin || 0;
  const steerAngle = front ? clamp((obj.steer || 0) * spec.steerAngle, -0.58, 0.58) : 0;
  const axle = spec.wheelbase * 0.5;
  const forwardOffset = front ? axle : -axle;
  const lateralOffset = side * spec.track * 0.5;
  const wheelS = obj.s + forwardOffset * cos(yaw) - lateralOffset * sin(yaw);
  const wheelX = obj.x + forwardOffset * sin(yaw) + lateralOffset * cos(yaw);
  const wheelFrame = road.frame(wheelS);
  const surface = road.surfaceAt(wheelS, wheelX);
  // Static suspension compression is chassis state; keep the tire planted on the terrain.
  const surfaceHeight = Number.isFinite(surface.height) ? surface.height : 0;
  const position = wheelFrame.at(wheelX, surfaceHeight + spec.wheelRadius);
  const heading = norm(add(mul(wheelFrame.f, cos(yaw)), mul(wheelFrame.side, sin(yaw))));
  const rightAxis = norm(cross(wheelFrame.u, heading));
  const upAxis = cross(heading, rightAxis);
  const steerRight = add(mul(rightAxis, cos(steerAngle)), mul(heading, -sin(steerAngle)));
  const steerForward = add(mul(heading, cos(steerAngle)), mul(rightAxis, sin(steerAngle)));
  const wheelUp = add(mul(upAxis, cos(spinAngle)), mul(steerForward, sin(spinAngle)));
  const wheelForward = add(mul(steerForward, cos(spinAngle)), mul(upAxis, -sin(spinAngle)));
  render.draw(
    wheelMesh,
    basis(position, mul(steerRight, side), mul(wheelUp, wheelScale), mul(wheelForward, wheelScale)),
    false,
  );
}

function showCar(obj: Driver, index = -1, ghost = false): void {
  const { p, r, u, f, fr } = pose(obj);
  const mine = index === -1;
  const id = carVisualId(obj, index, mine);
  const spec = carAt(cars, id);
  const wheelScale = spec.wheelRadius / 0.385;
  const bodyMesh = mine
    ? carAt(playerCars, id)
    : carAt(opponents[index] ?? carAt(opponents, 0), id);
  const shadow = basis(fr.at(obj.x), r, u, f);
  const roll = Number.isFinite(obj.roll) ? obj.roll : 0;
  const pitch = Number.isFinite(obj.pitch) ? obj.pitch : 0;
  const right = add(r, mul(u, roll));
  const forward = add(f, mul(u, pitch));
  const up = norm(cross(forward, right));
  const model = basis(p, right, up, forward);

  if (!ghost) render.draw(shadowMesh, shadow, false, 0.74);
  render.draw(bodyMesh, model, !ghost, ghost ? 0.31 : 1);
  if (ghost) return;

  drawCosmeticDamage(obj, id, model);
  const rear = basis(add(p, mul(forward, -carLength(id))), right, up, forward);
  if (obj.braking) render.draw(brakeMesh, rear, false);
  if (obj.gear < 0) render.draw(reverseMesh, rear, false);
  if (obj.boosting) render.draw(flameMesh, rear, false);

  const wheelMesh = carAt(mine ? wheels : lowWheels, id);
  for (const wheelIndex of [0, 1, 2, 3] as const) {
    drawCarWheel(obj, wheelMesh, spec, wheelIndex, wheelScale);
  }
}
