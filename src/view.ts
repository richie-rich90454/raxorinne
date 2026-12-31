interface DustParticle {
  p: Vec3;
  x: number;
  t: number;
}
interface TireMark {
  s: number;
  x: number;
  a: Vec3;
  b: Vec3;
}
const hud = document.getElementById('hud') as HTMLCanvasElement;
const ctx = hud.getContext('2d') as CanvasRenderingContext2D;
const acid = '#e1ff2c',
  cyan = '#44ebff';
let dust: DustParticle[] = [],
  marks: TireMark[] = [],
  trail: Mesh | undefined,
  life = 0,
  boostFov = 0;
function resetEffects(): void {
  dust = [];
  marks = [];
  boostFov = 0;
  life = 0;
}
function drawScene(t: number, dt: number, I: InputState): void {
  const driving = scene === 'drive',
    hold =
      scene === 'pause' || (prevScreen === 'pause' && ['settings', 'controls'].includes(scene));
  const home = !driving && !hold && scene !== 'results',
    show = !driving;
  const race = game;
  const source = home ? newDriver(0, 0, cfg.car) : (race?.player ?? newDriver()),
    alpha = clamp(simBank * 120),
    p: Driver =
      driving && race
        ? {
            ...source,
            s: mix(source.previousS, source.s, alpha),
            x: mix(source.previousX, source.x, alpha),
            yaw: mix(source.previousYaw, source.yaw, alpha),
          }
        : source;
  const { p: cp, r, u, f, fr } = pose(p);
  const back = driving && (I.back || (p.gear === -1 && cfg.camera < 2)),
    portrait = innerWidth <= innerHeight,
    aspect = innerWidth / innerHeight;
  scenery(p.s, back, show);
  let eye,
    target,
    fov,
    roll = 0;
  const time = race && !home ? race.elapsed : t;
  if (show) {
    const garage = scene === 'garage' || ['settings', 'event', 'controls'].includes(scene),
      idle = !hold && scene !== 'results',
      side = hold || scene === 'results';
    const angle = (side ? 0.63 : 0.692) + orbit + (idle ? 0.049 * sin(t * 0.175) : 0);
    let distance =
      (garage || side ? 7.6 : 7.06) * max(1, (garage && !portrait ? 1.85 : 1.61) / aspect);
    if (portrait) distance = (garage ? 8.5 : 7.39) * max(1, 0.719 / aspect);
    const alt = 1.91 + orbitHeight + (idle ? 0.086 * sin(t * 0.35) : 0);
    const forward = add(mul(f, cos(angle)), mul(r, -sin(angle))),
      across = norm(cross(u, forward));
    eye = add(add(cp, mul(forward, -distance)), mul(u, alt));
    let offset = portrait ? 0.008 : photo ? 0 : garage ? 0.121 : side ? 0.107 : 0.103;
    if (!portrait) offset *= min(1.89, aspect / 1.66);
    let height = portrait ? (garage ? -1.98 : 1.08) : 1.032;
    if (!portrait && aspect < 1.32) height = 1.27;
    target = add(add(cp, mul(across, -distance * offset * 2)), mul(u, height));
    fov = portrait ? 54 : 37;
    if (portrait && garage) {
      eye = add(eye, mul(u, 1.47));
      target = add(cp, mul(u, 0.18 - distance * 0.194));
    }
    if (portrait && !garage) {
      target = add(add(cp, mul(u, 0.82)), mul(across, -0.264));
    }
    if (!portrait && aspect > 2.15) fov = 34;
    if (side && abs(p.x) > 2) {
      const lateral = dot(sub(eye, fr.at()), fr.side);
      eye = add(eye, mul(fr.side, clamp(lateral, -8.66, 8.66) - lateral));
      if (hypot(...sub(cp, eye)) < 4.5) eye = add(eye, mul(fr.f, -4.2));
    }
  } else {
    const mode = cfg.camera,
      vel = clamp(p.v / 80);
    boostFov = damp(boostFov, p.boosting ? 1 : 0, 5, dt);
    if (!race) return;
    const strength = cfg.shake * 0.01 * (race.impact * 0.39 + p.drift * 0.063 + boostFov * 0.036);
    const a = road.frame(p.s + 17 + 7 * vel),
      dir = fr.f;
    let D = mode === 0 ? 6.92 : 5.65,
      H = mode === 0 ? 2.79 : 1.71;
    if (portrait) {
      D += 2.2;
      H += 0.53;
    }
    if (back) {
      eye = add(add(cp, mul(dir, 6.37)), mul(u, 2.32));
      target = add(road.frame(p.s - 13).at(p.x * 0.8), mul(u, -0.37));
      fov = 64;
    } else if (mode < 2) {
      const aim = add(cp, add(mul(dir, -D), mul(r, -p.yaw * 0.76)));
      eye = add(aim, mul(u, H + 0.23 * vel));
      const pos = add(cp, add(mul(dir, 17), mul(u, mode === 0 ? -1.18 : -0.65)));
      const bendTarget = a.at(p.x * 0.74, -0.26);
      target = blend(pos, bendTarget, 0.31);
      fov = 56 + vel * 9 + boostFov * 8 + (portrait ? 8 : 0);
      roll = -p.roll * 0.46 - p.drift * 0.021 * p.steer;
    } else {
      eye = add(add(cp, mul(f, mode === 2 ? 0.68 : 2.52)), mul(u, mode === 2 ? 1.276 : 0.682));
      target = add(add(cp, mul(norm(blend(dir, f, 0.61)), 20)), mul(u, 0.31));
      fov = 67 + vel * 8 + boostFov * 10;
      roll = -p.roll;
    }
    eye = add(eye, mul(r, (Math.random() - 0.5) * strength));
    eye[1] += (Math.random() - 0.5) * strength;
  }
  if (!home && race) {
    for (const o of race.traffic) {
      if (o.s - p.s > (back ? 26 : 265) || o.s - p.s < (back ? -240 : -19)) continue;
      showCar(
        {
          ...o,
          s: mix(o.previousS, o.s, alpha),
          x: mix(o.previousX, o.x, alpha),
          yaw: mix(o.previousYaw, o.yaw, alpha),
        },
        o.id,
      );
    }
    const ghost = race.getGhost();
    if (ghost && abs(ghost.s - p.s) < 260 && hypot(ghost.s - p.s, ghost.x - p.x) > 1.25)
      showCar(ghost, -1, true);
  }
  if (show || back || cfg.camera !== 3) showCar(p);
  if (!home) effects3D(p, driving ? dt : 0);
  render.paint({ eye, target, fov, roll, show }, time, cp, fr.f);
  if (driving) drawHUD(dt, p, back);
  else if (hud.width) ctx.clearRect(0, 0, innerWidth, innerHeight);
  if (cfg.rain) rainfall(time);
}
function effects3D(p: Driver, dt: number): void {
  const currentTrail = (trail ??= new Mesh());
  life += dt;
  if (dt > 0 && (p.drift > 0.21 || (p.braking && p.v > 16)) && life > 0.024) {
    for (const s of [-1, 1]) {
      const f = road.frame(p.s - 1.39),
        x = p.x + s * 0.899 - p.yaw * 1.12;
      if (marks.length > 1) {
        const prev = marks.at(-2);
        if (prev && abs(prev.s - p.s) < 4.1 && abs(prev.x - x) < 1.6) {
          currentTrail.quad(
            prev.a,
            prev.b,
            f.at(x + 0.109, 0.044),
            f.at(x - 0.109, 0.044),
            0x151926,
          );
        }
      }
      marks.push({ s: p.s, x, a: f.at(x - 0.109, 0.044), b: f.at(x + 0.109, 0.044) });
      dust.push({ p: f.at(x, 0.2), x: s * 0.65, t: 0 });
    }
    life = 0;
  }
  if (marks.length > 160) marks.splice(0, marks.length - 160);
  for (let i = 2; i < marks.length; i++) {
    const a = marks[i - 2],
      b = marks[i];
    if (a && b && abs(b.s - a.s) < 4.3 && abs(a.x - b.x) < 1.7)
      currentTrail.quad(a.a, a.b, b.b, b.a, 0x11141b);
  }
  dust = dust.filter((o) => o.t < 0.52);
  for (const o of dust) {
    o.t += dt;
    const v = o.t,
      r = 0.15 + v * 0.97,
      pt = add(o.p, [o.x * v, v * 1.34, 0]);
    const point = (x: number, y: number): Vec3 => add(pt, [x * r, y * r, -v]);
    currentTrail.quad(
      point(-1, -1),
      point(1, -1),
      point(1, 1),
      point(-1, 1),
      mixColor(0xabb6bc, 0x374655, v),
      TRAIL,
    );
  }
  if (currentTrail.a.length) render.draw(currentTrail.upload(true), identity, false, 0.32);
}
function mixColor(a: ColorValue, b: ColorValue, t: number): Vec3 {
  return blend(rgb(a), rgb(b), t);
}
function sizeHud(): void {
  const px = min(2, devicePixelRatio || 1);
  if (hud.width !== round(innerWidth * px) || hud.height !== round(innerHeight * px)) {
    hud.width = round(innerWidth * px);
    hud.height = round(innerHeight * px);
    ctx.setTransform(px, 0, 0, px, 0, 0);
  }
}
function label(
  text: string | number,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  align: CanvasTextAlign = 'left',
  heavy = false,
): void {
  const c = ctx;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font =
    (heavy ? 'italic 1000 ' : '700 ') +
    size +
    'px ' +
    (heavy ? '"Arial Black",Arial,sans-serif' : 'Bahnschrift,Arial,sans-serif');
  c.fillText(String(text), x, y);
}
function line(x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function arc(x: number, y: number, r: number, a: number, b: number, w: number, c: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, a, b);
  ctx.lineWidth = w;
  ctx.strokeStyle = c;
  ctx.stroke();
}
function panelFade(x: number, y: number, r: number): void {
  const c = ctx,
    g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#061228ac');
  g.addColorStop(1, '#06122800');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function rainfall(t: number): void {
  sizeHud();
  const w = innerWidth,
    h = innerHeight,
    c = ctx;
  c.save();
  c.strokeStyle = '#c4e6ff55';
  c.lineWidth = 1.2;
  c.beginPath();
  for (let i = 0; i < min(630, w * 0.31); i++) {
    const a = hash(i + 338),
      x = wrap(hash(i * 417) * w - t * (121 + a * 89), w),
      y = wrap(hash(i * 39) * h + t * (600 + 650 * a), h);
    c.moveTo(x, y);
    c.lineTo(x - 3, y + 7 + a * 19);
  }
  c.stroke();
  c.restore();
}
function speedometer(p: Driver, w: number, h: number, scale: number, touch: boolean): void {
  const c = ctx,
    reverseSelected = p.gear === -1,
    reversePending = p.pendingGear === -1 && !reverseSelected,
    gearLabel = reverseSelected || reversePending ? 'R' : 'G' + p.gear,
    gearColor = reverseSelected ? '#ff725e' : reversePending ? '#ffbd4a' : acid,
    small = w < 700,
    s = scale * (touch ? 0.83 : 1);
  if (h > w) {
    c.save();
    c.translate(18, h - (touch ? 149 : 64));
    panelFade(64, 5, 103);
    label(formatSpeed(p.v), 0, -5, 31, 'white', 'left', true);
    label(unit() + '   ' + gearLabel, 76, -3, 14, gearColor);
    line(0, 18, 151, 5, '#071220bf');
    line(0, 18, p.charge * 151, 5, p.boosting ? cyan : acid);
    label('BOOST', 0, 39, 12);
    if (reverseSelected || reversePending)
      label(
        reversePending ? 'STOPPING FOR REVERSE' : 'REVERSE',
        76,
        39,
        10,
        gearColor,
        'center',
        true,
      );
    c.restore();
    return;
  }
  c.save();
  c.translate(w - 139 * s - (small ? 0 : 12), h - 128 * s - (touch ? (small ? 126 : 105) : 0));
  c.scale(s, s);
  panelFade(0, 21, 195);
  const a = PI * 0.82,
    b = PI * 2.18;
  arc(0, 0, 99, a, b, 7, '#18263de0');
  arc(0, 0, 99, a, b - (b - a) * 0.12, 3, '#ffffff89');
  arc(0, 0, 99, b - (b - a) * 0.12, b, 4, '#ff455a');
  arc(0, 0, 99, a, mix(a, b, p.rpm), 6, p.rpm > 0.951 ? '#ff4052' : p.boosting ? cyan : '#fff');
  for (let i = 0; i <= 32; i++) {
    const t = mix(a, b, i / 32);
    arc(0, 0, i % 4 ? 89 : 87, t - 0.006, t + 0.006, i % 4 ? 5 : 9, i > 28 ? '#ff455d' : '#f0f1fa');
  }
  label(formatSpeed(p.v), -3, -6, 63, 'white', 'center', true);
  label(unit(), 0, 35, 14, '#dae2eb', 'center');
  label(gearLabel, 0, -58, 19, gearColor, 'center', true);
  if (reverseSelected || reversePending)
    label(
      reversePending ? 'STOPPING FOR REVERSE' : 'REVERSE',
      0,
      -36,
      10,
      gearColor,
      'center',
      true,
    );
  label('BOOST', -91, 75, 13, 'white');
  label(round(p.charge * 100) + '%', 91, 75, 13, p.boosting ? cyan : acid, 'right');
  c.transform(1, 0, -0.23, 1, 21, 0);
  for (let i = 0; i < 18; i++)
    line(-92 + i * 10.4, 87, 8.3, 8, i < p.charge * 18 ? (p.boosting ? cyan : acid) : '#d3e3f345');
  c.restore();
}
function minimap(p: Driver, w: number, h: number, s: number, touch: boolean): void {
  const race = game;
  if (!race) return;
  const c = ctx;
  c.save();
  c.translate(103 * s, h - 69 * s - (touch ? 110 : 0));
  c.scale(s, s);
  panelFade(0, -41, 145);
  const map = (s: number, d = 0): [number, number] => [
    (road.x(s) - road.x(p.s) + d) * 0.63,
    (p.s - s) * 0.36,
  ];
  const pen = (width: number, col: string): void => {
    c.lineWidth = width;
    c.strokeStyle = col;
    c.beginPath();
    for (let j = -54; j < 405; j += 5) {
      const s = min(p.s + j, road.end),
        [x, y] = map(s);
      if (j === -54) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  };
  pen(12, '#15253bc4');
  pen(8, '#ffffffcd');
  pen(4, '#14213995');
  const marker = (s: number, d: number, r: number, col: string): void => {
    const a = map(s, d);
    c.fillStyle = col;
    c.beginPath();
    c.arc(...a, r, 0, TAU);
    c.fill();
  };
  const gate = road.gateAt(race.lastGate + 1);
  if (gate - p.s < 400 && gate < road.end - 60) marker(gate, 0, 5, cyan);
  for (const o of race.traffic)
    if (o.s - p.s < 399 && o.s - p.s > -50) marker(o.s, o.x, 3.4, '#fe7656');
  c.translate(p.x * 0.63, 0);
  c.rotate(atan2(road.frame(p.s).f[0], 1));
  c.fillStyle = acid;
  c.beginPath();
  c.moveTo(0, -11);
  c.lineTo(8, 8);
  c.lineTo(0, 5);
  c.lineTo(-8, 8);
  c.closePath();
  c.fill();
  c.restore();
}
function drawHUD(dt: number, p: Driver, back: boolean): void {
  const race = game;
  if (!race) return;
  sizeHud();
  const c = ctx,
    w = innerWidth,
    h = innerHeight,
    touch = touchScreen || cfg.touch,
    small = w < 700,
    flat = h < 540;
  const s = clamp(min(w / 1260, h / 750), 0.68, 1.36),
    side = w * 0.043,
    y = h * 0.056 + 10;
  c.clearRect(0, 0, w, h);
  c.save();
  c.shadowColor = '#041326b0';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  if (p.boosting || race.impact > 0.07) {
    const g = c.createRadialGradient(w * 0.5, h * 0.48, h * 0.22, w * 0.5, h * 0.5, w * 0.58);
    g.addColorStop(0, '#00efff00');
    g.addColorStop(1, race.impact > 0.07 ? '#ff3b1282' : '#00dfff60');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  if (p.boosting || p.v > 74) {
    c.shadowBlur = 0;
    c.strokeStyle = p.boosting ? '#bdedff96' : '#ffffff42';
    c.lineWidth = 1.67;
    c.beginPath();
    for (let i = 0; i < (p.boosting ? 64 : 25); i++) {
      const a = hash(i) * TAU,
        x = cos(a) * w * 0.55,
        y = sin(a) * h * 0.62,
        b = 0.58 + wrap(hash(i * 49) + race.elapsed * 1.64, 0.55);
      c.moveTo(w * 0.5 + x * b, h * 0.44 + y * b);
      c.lineTo(w * 0.5 + x * (b + 0.123), h * 0.44 + y * (b + 0.123));
    }
    c.stroke();
  }
  const grad = c.createLinearGradient(0, 0, 0, 180 * s);
  grad.addColorStop(0, '#061326a0');
  grad.addColorStop(1, '#04162c00');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, 182 * s);
  const tag =
    cfg.mode === 0
      ? cup
        ? 'CUP ' + (cup.stage + 1) + '/3'
        : 'POSITION'
      : cfg.mode === 1
        ? 'TIME TRIAL'
        : cfg.mode === 2
          ? 'DRIFT SCORE'
          : 'PASSES';
  const stat =
    cfg.mode === 0
      ? race.rank + ' / 8'
      : cfg.mode === 1
        ? clock(race.elapsed)
        : cfg.mode === 2
          ? race.points.toLocaleString()
          : race.pass;
  label(tag, side, y, 14 * s + 1, acid);
  label(stat, side, y + 33 * s, (cfg.mode === 1 ? 27 : 40) * s, 'white', 'left', true);
  const topRight = w - (small ? 75 : 105 * s);
  label(cfg.mode === 1 ? 'BEST' : 'TIME', topRight, y, 14 * s + 1, acid, 'right');
  label(
    cfg.mode === 1 ? (race.previous ? clock(race.previous.value) : '—') : clock(race.elapsed),
    topRight,
    y + 31 * s,
    27 * s,
    'white',
    'right',
    true,
  );
  if (!small) {
    const W = min(330 * s, w * 0.31);
    label(
      cfg.mode === 3 ? kmLabel(p.s) : kmLabel(max(0, road.end - p.s)) + ' TO GO',
      w * 0.5,
      y,
      15 * s,
      '#fff',
      'center',
    );
    const prog = cfg.mode === 3 ? wrap(p.s, 1000) / 1000 : p.s / road.end;
    line((w - W) * 0.5, y + 20 * s, W, 4, '#0a1b2cd4');
    line((w - W) * 0.5, y + 20 * s, W * prog, 4, acid);
    line((w - W) * 0.5 + W * prog - 1, y + 17 * s, 3, 10, 'white');
  } else
    label(
      kmLabel(cfg.mode === 3 ? p.s : max(0, road.end - p.s)),
      w * 0.5,
      y + 66 * s,
      14,
      'white',
      'center',
    );
  c.shadowBlur = 3;
  if (!touch || !small) minimap(p, w, h, s * (flat ? 0.78 : 1), touch);
  speedometer(p, w, h, s * (flat ? 0.8 : 1), touch);
  c.shadowBlur = 7;
  const nameTags: [number, number, number][] = [];
  if (!back && cfg.mode === 0)
    for (const o of race.traffic) {
      const d = o.s - p.s;
      if (d < 3 || d > 69) continue;
      const a = render.project(road.frame(o.s).at(o.x, 2.13));
      if (
        !a ||
        a[1] < h * 0.15 ||
        nameTags.some((pt) => abs(pt[0] - a[0]) < 48 && abs(pt[1] - a[1]) < 24)
      )
        continue;
      nameTags.push(a);
      label(
        names[o.id] ?? '',
        a[0],
        a[1] - 12,
        clamp(18 - d * 0.13, 11, 16),
        '#fff',
        'center',
        true,
      );
      label('▼', a[0], a[1] + 1, 10, acid, 'center');
    }
  const event = race.events,
    held = race.count > 0;
  if (held) {
    const text = Math.ceil(race.count);
    label(text, w * 0.5, h * 0.345, clamp(h * 0.167, 60, 155), acid, 'center', true);
    if (!small && !touch) {
      const keys = gamepad
        ? padNames[binding('gas', true)] +
          '  Accelerate     •     Left stick  Steer     •     ' +
          padNames[binding('drift', true)] +
          '  Drift     •     ' +
          padNames[binding('boost', true)] +
          '  Boost'
        : keyName(binding('gas')) +
          '  Accelerate     •     ' +
          keyName(binding('left')) +
          ' / ' +
          keyName(binding('right')) +
          '  Steer     •     ' +
          keyName(binding('drift')) +
          '  Drift     •     ' +
          keyName(binding('boost')) +
          '  Boost';
      label(keys, w * 0.5, h - 42 * s, 17 * s, '#fff', 'center');
    }
  } else if (event.until > race.elapsed) {
    const go = event.style === 'go';
    label(
      event.text,
      w * 0.5,
      h * (go ? 0.32 : 0.235),
      go ? 78 * s : 30 * s,
      event.style === 'surge' ? cyan : acid,
      'center',
      true,
    );
  } else if (race.combo > 0) {
    label(
      'DRIFT  ' + floor(race.combo) + '  ×' + race.chain,
      w * 0.5,
      h * 0.234,
      24 * s,
      acid,
      'center',
      true,
    );
  } else if (race.draft) label('SLIPSTREAM', w * 0.5, h * 0.237, 21 * s, cyan, 'center', true);
  if (cfg.manual && p.gear > 0 && p.rpm > 0.964 && p.gear < 6)
    label('SHIFT UP', w * 0.5, h * 0.72, 18 * s, acid, 'center', true);
  const damage = max(
    p.damage.body,
    p.damage.engine,
    p.damage.steering,
    p.damage.brakes,
    ...p.damage.tires,
    ...p.damage.suspension,
  );
  if (damage > 0.06)
    label(
      'DAMAGE  ' + round(damage * 100) + '%',
      w * 0.5,
      h * 0.81,
      14 * s,
      '#ff6870',
      'center',
      true,
    );
  c.restore();
}
