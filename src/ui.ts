type Scene =
  'home' | 'event' | 'garage' | 'controls' | 'settings' | 'pause' | 'drive' | 'results' | 'replay';
type BooleanConfigKey = {
  [K in keyof GameConfig]-?: GameConfig[K] extends boolean ? K : never;
}[keyof GameConfig];
type BooleanOptionKey = BooleanConfigKey | 'wing';
type NumericConfigKey = {
  [K in keyof GameConfig]-?: GameConfig[K] extends number ? K : never;
}[keyof GameConfig];
type SelectableConfigKey = NumericConfigKey | 'stripe';
type IconName = keyof typeof paths;
const booleanConfigKeys: ReadonlySet<string> = new Set([
  'cup',
  'mirror',
  'regions',
  'vibrate',
  'manual',
  'abs',
  'traction',
  'stability',
  'highSpeedSteer',
  'cornerBrake',
  'wallAssist',
  'sound',
  'rain',
  'auto',
  'ghost',
  'touch',
  'wing',
]);
const numericConfigKeys: ReadonlySet<string> = new Set([
  'car',
  'mode',
  'course',
  'bends',
  'terrain',
  'flow',
  'steerCurve',
  'time',
  'length',
  'difficulty',
  'assist',
  'damage',
  'sensitivity',
  'deadzone',
  'volume',
  'camera',
  'units',
  'quality',
  'shake',
  'brakes',
  'gearRatio',
  'grip',
  'stripe',
]);
function isBooleanConfigKey(key: string): key is BooleanOptionKey {
  return booleanConfigKeys.has(key);
}
function isNumericConfigKey(key: string): key is NumericConfigKey {
  return numericConfigKeys.has(key);
}

const ui = document.getElementById('ui') as HTMLDivElement;
const touchEl = document.getElementById('touch') as HTMLDivElement;
const paths = {
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M9 4 10 2h4l1 2 2 .9 2.3-.3 2 3.4L20 10v4l1.3 2-2 3.4-2.3-.3-2 .9-1 2h-4l-1-2-2-.9-2.3.3-2-3.4L4 14v-4L2.7 8l2-3.4L7 5Z"/>',
  full: '<path d="M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"/>',
  sound: '<path d="m3 9 4 0 5-5v16l-5-5H3Zm13-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>',
  mute: '<path d="m3 9 4 0 5-5v16l-5-5H3Zm13 1 5 5m0-5-5 5"/>',
  car: '<path d="M3 10 6 5h12l3 5 1 2v5H2v-5ZM3 10h18M4 18v2h2v-2m12 0v2h2v-2M5 13l3 .5m11-.5-3 .5M2 8h2m16 0h2"/>',
  controls:
    '<path d="M8 6h8c3 0 4 1.8 5 5l1 5c.6 3-2.2 4.8-4.5 2.4L15 16H9l-2.5 2.4C4.2 20.8 1.4 19 2 16l1-5c1-3.2 2-5 5-5Zm-3 5h5m-2.5-2.5v5M15 12h.01M18 10h.01"/>',
  map: '<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3Zm6-3v15m8-12v15"/>',
  enter: '<path d="M20 5v10H4m5-5-5 5 5 5"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.8"/>',
  replay: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  home: '<path d="M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9"/>',
  photo: '<path d="M3 7h5l2-3h4l2 3h5v13H3Z"/><circle cx="12" cy="13" r="4"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M8 16h.01m8 0h.01M12 12h.01" stroke-width="3"/>',
};
const icon = (id: IconName): string =>
  '<svg aria-hidden="true" viewBox="0 0 24 24">' + paths[id] + '</svg>';
const flag =
  '<svg aria-hidden="true" viewBox="0 0 26 20"><path d="M4 1h22l-4 14H4l-1 4H0L5 1zm4 2L7 7h5l1-4zm10 0-1 4h5l1-4zM6 12h5l1-5H7zm10 0h5l1-5h-5z" fill-rule="evenodd"/></svg>';
const mark =
  '<div class="logo"><svg viewBox="0 0 56 32" aria-hidden="true"><path d="M13 0h11L11 32H0zm15 0h11L26 32H15zm15 0h13L43 32H30z"/></svg><span>Raxorinne</span></div>';
const tool = (cmd: string, ico: IconName, label: string, cl = ''): string =>
  '<button class="tool ' +
  cl +
  '" data-do="' +
  cmd +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(ico) +
  '</button>';
const action = (cmd: string, ico: IconName, label: string): string =>
  '<button data-do="' + cmd + '">' + icon(ico) + label + '</button>';
const primary = (cmd: string, label: string, enter = false): string =>
  '<button class="primary" data-do="' +
  cmd +
  '"><span class="heavy">' +
  label +
  '</span>' +
  (enter ? '<kbd aria-hidden="true">' + icon('enter') + '</kbd>' : '') +
  '</button>';
const vehicle = (): string =>
  '<div class="vehicle">' +
  tool('prev', 'left', 'Previous car') +
  '<div class="inner"><span class="badge">' +
  itemAt(cars, cfg.car).class +
  '</span><span class="heavy">' +
  itemAt(cars, cfg.car).name +
  '</span></div>' +
  tool('next', 'right', 'Next car') +
  '</div>';
const formatSpeed = (m: number): number => round(abs(m) * (cfg.units ? 2.236936 : 3.6));
const unit = (): string => (cfg.units ? 'MPH' : 'KM/H');
const kmLabel = (m: number): string =>
  cfg.units ? (m * 0.000621371).toFixed(2) + ' mi' : (m / 1000).toFixed(1) + ' km';
const distanceLabel = (): string => (cfg.mode === 3 ? 'Open road' : kmLabel(road.end));
const labelBest = (v: number): string =>
  cfg.mode === 3 ? kmLabel(v) : cfg.mode === 2 ? v.toLocaleString() + ' pts' : clock(v);
const row = (name: string, html: string): string =>
  '<div class="row"><span>' + name + '</span>' + html + '</div>';
const toggle = (k: BooleanOptionKey, name: string, override: boolean | null = null): string => {
  const value = override ?? (k === 'wing' ? itemAt(cfg.wing, cfg.car) : cfg[k]);
  return row(
    name,
    '<button class="sw ' +
      (value ? 'on' : '') +
      '" data-toggle="' +
      k +
      '" aria-pressed="' +
      value +
      '">' +
      (value ? 'On' : 'Off') +
      '</button>',
  );
};
const choices = (
  k: SelectableConfigKey,
  names: readonly string[],
  active: number = k === 'stripe' ? itemAt(cfg.stripe, cfg.car) : cfg[k],
): string =>
  '<div class="seg">' +
  names
    .map(
      (s, i) =>
        '<button data-set="' +
        k +
        '" data-val="' +
        i +
        '" class="' +
        (active === i ? 'chosen' : '') +
        '" aria-pressed="' +
        (active === i) +
        '">' +
        s +
        '</button>',
    )
    .join('') +
  '</div>';
const select = (k: NumericConfigKey, label: string, values: readonly string[]): string =>
  row(
    label,
    '<select aria-label="' +
      label +
      '" data-select="' +
      k +
      '">' +
      values
        .map(
          (s, i) =>
            '<option value="' + i + '" ' + (i === cfg[k] ? 'selected' : '') + '>' + s + '</option>',
        )
        .join('') +
      '</select>',
  );
const slider = (k: NumericConfigKey, name: string, lo = 0, hi = 100): string =>
  row(
    name,
    '<div class="slide"><input type="range" data-slide="' +
      k +
      '" aria-label="' +
      name +
      '" min="' +
      lo +
      '" max="' +
      hi +
      '" value="' +
      cfg[k] +
      '"><output>' +
      cfg[k] +
      '</output></div>',
  );
const heading = (t: string): string => '<h3>' + t + '</h3>';
let scene: Scene = 'home',
  prevScreen: Scene = 'home',
  game: Race | null = null,
  simBank = 0,
  photo = false;
function landing(): string {
  const course = itemAt(courses, cfg.course).name.split(' ');
  return (
    '<header>' +
    mark +
    '<div class="tools">' +
    tool('sound', cfg.sound ? 'sound' : 'mute', cfg.sound ? 'Mute sound' : 'Enable sound') +
    tool('settings', 'settings', 'Settings') +
    (document.fullscreenEnabled ? tool('full', 'full', 'Fullscreen') : '') +
    '</div></header><main class="home"><div class="eyebrow"><span class="type">' +
    flag +
    (cfg.mode === 0 && cfg.cup ? 'Cup' : itemAt(modes, cfg.mode).name) +
    '</span><i></i>' +
    (cfg.mode === 0 && cfg.cup ? '3 × ' : '') +
    distanceLabel() +
    '</div>' +
    '<h1' +
    (cfg.course === 1 ? ' class="long"' : '') +
    '><span>' +
    course[0] +
    '</span><span>' +
    course[1] +
    '</span></h1>' +
    primary('start', 'Start race', true) +
    '<nav class="list">' +
    action('event', 'map', 'Change event') +
    action('garage', 'car', 'Garage') +
    action('controls', 'controls', 'Controls') +
    '</nav></main>' +
    vehicle()
  );
}
function eventOptions(): string {
  const record = read(bestKey(), null) as BestRecord | null;
  return (
    heading('Race type') +
    choices(
      'mode',
      modes.map((m) => m.name),
    ) +
    '<p>' +
    itemAt(modes, cfg.mode).desc +
    '</p>' +
    select(
      'course',
      'Location',
      courses.map((c) => c.name),
    ) +
    '<p>' +
    itemAt(courses, cfg.course).desc +
    '</p>' +
    (cfg.mode === 3 ? '' : select('length', 'Distance', lengths.map(kmLabel))) +
    (cfg.mode === 0
      ? select('difficulty', 'Rivals', ['Club', 'Sport', 'Pro']) +
        toggle('cup', 'Three-stage cup') +
        (cfg.cup
          ? '<p class="hint">Race every location against the same field. Top points after three stages win. Ties go to the better final finish. Cup best at this difficulty · ' +
            read(`cup.${cfg.difficulty}`, 0) +
            ' / 45</p>'
          : '')
      : cfg.mode === 1
        ? toggle('ghost', 'Personal ghost')
        : cfg.mode === 3
          ? select('flow', 'Traffic', ['Light', 'Normal', 'Heavy']) +
            toggle('regions', 'Cycle locations') +
            (cfg.regions
              ? '<p class="hint">Cross into a new landscape every 2.3 km. End the run from Pause to save your distance.</p>'
              : '')
          : '') +
    select('time', 'Lighting', lights) +
    toggle('rain', 'Rain') +
    heading('Route generator') +
    select('bends', 'Corners', ['Fast sweepers', 'Balanced', 'Technical']) +
    select('terrain', 'Elevation', ['Gentle', 'Rolling', 'Steep']) +
    toggle('mirror', 'Mirror bends') +
    row(
      'Route seed',
      '<div class="tools" style="flex-wrap:nowrap"><input type="text" maxlength="16" spellcheck="false" value="' +
        cfg.seed.toLowerCase() +
        '" aria-label="Route seed" id="seed"><button class="shuffle" data-do="shuffle" title="Generate a different route" aria-label="Generate a different route">' +
        icon('dice') +
        '</button></div>',
    ) +
    '<p class="hint">Use the same location and seed to run the same bends. The die rolls a new route.</p>' +
    '<button class="mini" data-do="original">Original route</button>' +
    row('Personal best', '<b>' + (record ? labelBest(record.value) : '—') + '</b>') +
    heading('Gate strategy') +
    '<p>Drive under cyan for an immediate surge. Lime fills your boost tank. Use the stored charge on a straight.</p>'
  );
}
function garageOptions(): string {
  const car = itemAt(cars, cfg.car),
    paints = [0xffae00, 0xf23737, 0x01cec0, 0x2969fa, 0x9a50dc, 0xf5f8ff, 0x232838, 0xa0dc23];
  return (
    '<div class="carSelect">' +
    tool('prev', 'left', 'Previous car') +
    '<span class="heavy">' +
    car.name +
    '</span>' +
    tool('next', 'right', 'Next car') +
    '</div><p>' +
    car.desc +
    '</p>' +
    '<div class="bars">' +
    (
      [
        ['Top speed', car.v / 98],
        ['Acceleration', car.acc / 16.2],
        ['Cornering', car.grip / 1.22],
      ] as [string, number][]
    )
      .map(([k, v]) => '<span>' + k + '</span><i style="--val:' + v * 100 + '%"></i>')
      .join('') +
    '</div>' +
    heading('Paint') +
    '<div class="paint">' +
    paints
      .map(
        (n, i) =>
          '<button data-paint="' +
          n +
          '" style="background:#' +
          n.toString(16).padStart(6, '0') +
          '" class="' +
          (n === itemAt(cfg.paint, cfg.car) ? 'selected' : '') +
          '" aria-label="' +
          ['Amber', 'Scarlet', 'Lagoon', 'Cobalt', 'Iris', 'Pearl', 'Graphite', 'Lime'][i] +
          '"></button>',
      )
      .join('') +
    '<input id="paint" type="color" aria-label="Custom paint" title="Custom paint" value="#' +
    itemAt(cfg.paint, cfg.car).toString(16).padStart(6, '0') +
    '"></div>' +
    heading('Livery') +
    choices('stripe', ['Solid', 'Twin black', 'White line'], itemAt(cfg.stripe, cfg.car)) +
    toggle('wing', 'Rear wing', itemAt(cfg.wing, cfg.car)) +
    heading('Tuning') +
    slider('gearRatio', 'Final drive') +
    '<p class="hint">Lower for acceleration, higher for top speed.</p>' +
    slider('grip', 'Downforce') +
    slider('brakes', 'Brake force') +
    slider('damage', 'Collision damage', 0, 100) +
    '<p class="hint">Added downforce trades top speed for grip. Damage ranges from cosmetic contact to mechanical consequences. Drag the car to look around.</p><button class="mini" data-do="resetTune">Reset tuning</button>'
  );
}
function controlOptions(): string {
  return (
    heading('Realistic physics') +
    toggle('abs', 'Anti-lock braking (ABS)') +
    toggle('traction', 'Traction control') +
    toggle('stability', 'Stability control') +
    toggle('highSpeedSteer', 'High-speed steering assist') +
    toggle('cornerBrake', 'Corner braking assist') +
    toggle('wallAssist', 'Wall guard assist') +
    slider('assist', 'Cornering assist') +
    '<p class="hint">Change each driving aid independently. High-speed steering boosts turn-in, corner braking slows for tight bends while steering, and wall guard nudges the car away from barriers. Tire grip, suspension, surface grip, and collision forces stay active when an aid is off.</p>' +
    heading('Input and transmission') +
    toggle('manual', 'Manual gears') +
    toggle('auto', 'Auto accelerate') +
    toggle('touch', 'Always show touch') +
    slider('sensitivity', 'Steering response') +
    slider('deadzone', 'Stick dead zone', 0, 40) +
    select('steerCurve', 'Stick response', ['Linear', 'Progressive', 'Fine control']) +
    toggle('vibrate', 'Gamepad vibration') +
    heading('Keyboard & controller') +
    '<p class="hint">Select a binding, then press a key or controller button. Esc cancels. Arrow keys also drive. Use the left stick for analog steering or drag sideways on the road.</p>' +
    (Object.keys(bindings) as ControlAction[])
      .map((id) => {
        const b = bindings[id];
        return (
          '<div class="row binding"><span>' +
          b[0] +
          '</span><div class="tools">' +
          [false, true]
            .map((p) => {
              const pending = listen?.id === id && listen?.pad === p;
              const valueLabel = p
                ? padNames[binding(id, true)] || 'Btn ' + binding(id, true)
                : keyName(binding(id));
              return (
                '<button class="key ' +
                (pending ? 'wait' : '') +
                '" aria-label="Bind ' +
                b[0] +
                ' ' +
                (p ? 'controller' : 'keyboard') +
                '" data-bind="' +
                id +
                '" data-pad="' +
                Number(p) +
                '">' +
                (pending ? 'Press…' : valueLabel) +
                '</button>'
              );
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('') +
    '<p class="hint">Esc pauses. R selects reverse; hold the accelerator to back down. R again returns to drive after the car slows. T recovers the car. The speedometer marks reverse while the rear lights are on. The right Shift key also boosts. Tap the handbrake as you turn to slide, then ease off and straighten up to bank points.</p><button class="mini" data-do="resetInput">Restore controls</button>'
  );
}
function settingOptions(): string {
  return (
    heading('Audio') +
    toggle('sound', 'Sound') +
    slider('volume', 'Volume') +
    heading('Driving view') +
    select('camera', 'Camera', ['Chase', 'Low chase', 'Hood', 'Bumper']) +
    select('units', 'Units', ['Metric', 'Imperial']) +
    slider('shake', 'Camera shake') +
    heading('Graphics') +
    select('quality', 'Quality', ['Performance', 'Balanced', 'High']) +
    '<p class="hint">Performance mode lowers resolution and turns off real-time shadows.</p>' +
    heading('Local data') +
    '<p class="hint">Your setup and records stay in this browser when local storage is available. The fastest run on your latest time trial route supplies the ghost.</p>' +
    '<button data-do="saveGame" class="mini">Download offline game</button>'
  );
}
function panelHTML(): string {
  const fromPause = prevScreen === 'pause' || scene === 'pause';
  let opts = '',
    title = '',
    call = 'Done';
  if (scene === 'event') {
    title = 'Change event';
    opts = eventOptions();
    call = 'Start race';
  }
  if (scene === 'garage') {
    title = 'Garage';
    opts = garageOptions();
  }
  if (scene === 'controls') {
    title = 'Controls';
    opts = controlOptions();
  }
  if (scene === 'settings') {
    title = 'Settings';
    opts = settingOptions();
  }
  if (scene === 'pause') {
    title = 'Paused';
    call = 'Resume';
    opts =
      heading(itemAt(courses, cfg.course).name + ' / ' + itemAt(modes, cfg.mode).name) +
      (cup ? heading('Cup stage ' + (cup.stage + 1) + ' of 3') : '') +
      row(kmLabel(game?.player.s ?? 0), '<b>' + clock(game?.elapsed ?? 0) + '</b>') +
      '<nav class="list">' +
      action('start', 'replay', 'Restart race') +
      action('controls', 'controls', 'Controls') +
      action('settings', 'settings', 'Settings') +
      action('photo', 'photo', 'Photo mode') +
      (cfg.mode === 3 ? action('finish', 'map', 'End run & save') : '') +
      action('home', 'home', 'Main menu') +
      '</nav>' +
      '<p class="hint">Cyan gates give a surge. Lime gates refill boost. Draft a rival or link a drift to earn more.</p>';
  }
  return (
    '<section class="panel"><div class="panelTop"><h2 class="heavy">' +
    title +
    '</h2>' +
    tool('close', 'close', fromPause && scene === 'pause' ? 'Resume' : 'Close') +
    '</div><div class="scroll">' +
    opts +
    '</div>' +
    primary(scene === 'event' ? 'start' : 'close', call) +
    '</section>'
  );
}
function resultsHTML(): string {
  const g = game;
  if (!g) return '';
  const t =
    cfg.mode === 0
      ? (['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][g.rank] ?? 'Finish')
      : cfg.mode === 3
        ? 'Run over'
        : 'Finish';
  const stat = (k: string, n: string | number): string => row(k, '<b>' + n + '</b>');
  return (
    '<section class="result"><div class="eyebrow"><span class="type">' +
    flag +
    itemAt(modes, cfg.mode).name +
    '</span><i></i>' +
    itemAt(courses, cfg.course).name +
    '</div><h1>' +
    t +
    '</h1>' +
    (g.personal ? '<h3>' + (g.stored ? 'New personal best' : 'Session best') + '</h3>' : '') +
    stat('Race time', clock(g.elapsed)) +
    stat('Top speed', formatSpeed(g.top) + ' ' + unit()) +
    stat('Drift score', g.points.toLocaleString()) +
    (cfg.mode === 3
      ? stat('Distance', kmLabel(g.player.s)) + stat('Cars passed', g.pass)
      : stat('Close passes', g.near)) +
    (g.previous ? stat('Previous best', labelBest(g.previous.value)) : '') +
    (cfg.mode === 0
      ? heading('Race leaderboard') +
        '<div class="finish-board" role="table" aria-label="Race leaderboard">' +
        '<div class="finish-head" role="row"><span>Place</span><span>Driver</span><span>Speed</span><span>Result</span></div>' +
        g.finishStandings
          .map(
            (standing) =>
              '<div class="finish-row ' +
              (standing.id === 7 ? 'you' : '') +
              '" role="row" data-place="' +
              standing.place +
              '"><b>' +
              standing.place +
              '</b><span>' +
              standing.name +
              '</span><span>' +
              formatSpeed(standing.speed) +
              ' ' +
              unit() +
              '</span><span>' +
              (standing.finished ? 'Finished' : '+' + kmLabel(standing.distance)) +
              '</span></div>',
          )
          .join('') +
        '</div>'
      : '') +
    (cup ? cupTable() : '') +
    (cup && cup.stage < 2
      ? primary('cupNext', 'Next stage', true)
      : primary('start', cup ? 'New cup' : 'Race again', true)) +
    '<nav class="list">' +
    (cfg.mode !== 3 && film.samples.length > 1 ? action('replay', 'replay', 'Watch replay') : '') +
    action('event', 'map', 'Change event') +
    action('home', 'home', 'Main menu') +
    '</nav></section>'
  );
}
function renderTouch(): void {
  const b = (id: ControlAction, label: string, cl = ''): string =>
    '<button data-hold="' +
    id +
    '" class="' +
    cl +
    '" aria-label="' +
    bindings[id][0] +
    '">' +
    label +
    '</button>';
  touchEl.innerHTML =
    scene === 'drive' && (touchScreen || cfg.touch)
      ? '<div class="controls">' +
        b('left', icon('left'), 'steer') +
        b('right', icon('right'), 'steer') +
        (cfg.manual ? '<div class="col">' + b('up', '+ 1') + b('down', '− 1') + '</div>' : '') +
        '<div class="col">' +
        b('reverse', 'Reverse') +
        b('reset', 'Recover') +
        '</div>' +
        '</div><div class="controls"><div class="col">' +
        b('boost', 'Boost') +
        b('drift', 'Drift') +
        '</div>' +
        b('brake', 'Brake', 'tall') +
        b('gas', 'Gas', 'tall pedal') +
        '</div>'
      : '';
}
function redrawPanel(keep = true): void {
  const y = keep ? ui.querySelector('.scroll')?.scrollTop : 0;
  document.body.dataset.scene = scene;
  document.body.classList.toggle('photo', photo);
  ui.innerHTML =
    scene === 'replay'
      ? film.html()
      : scene === 'home'
        ? landing()
        : scene === 'drive'
          ? tool('pause', 'pause', 'Pause', 'pausebtn')
          : scene === 'results'
            ? resultsHTML()
            : photo
              ? tool('photo', 'close', 'Leave photo mode', 'pausebtn')
              : panelHTML();
  const scroll = ui.querySelector<HTMLElement>('.scroll');
  if (y && scroll) scroll.scrollTop = y;
  renderTouch();
}
function openScreen(id: Scene): void {
  if (['event', 'home', 'garage'].includes(id)) cupLeave();
  if (scene !== 'pause' || id === 'home') prevScreen = 'home';
  else prevScreen = 'pause';
  listen = null;
  scene = id;
  orbit = orbitHeight = 0;
  photo = false;
  clearKeys();
  redrawPanel(false);
}
function closeScreen(): void {
  if (scene === 'replay') {
    filmButton('exitFilm');
    return;
  }
  if (scene === 'results') cupLeave();
  if (photo) {
    photo = false;
    redrawPanel();
    return;
  }
  if (scene === 'pause') {
    resume();
    return;
  }
  if (scene === 'home' || scene === 'drive') return;
  listen = null;
  scene = prevScreen === 'pause' && scene !== 'results' ? 'pause' : 'home';
  orbit = orbitHeight = 0;
  clearKeys();
  redrawPanel(false);
}
function start(): void {
  if (cup?.posted) {
    if (cup.stage < 2) {
      cupNext();
      return;
    }
    cupLeave();
  }
  if (!cup && cfg.cup && cfg.mode === 0) cupStart();
  film = new Replay();
  sound.unlock();
  game = new Race();
  film.push(game);
  game.onSound = (t) => sound.cue(t);
  scene = 'drive';
  prevScreen = 'home';
  simBank = 0;
  orbit = orbitHeight = 0;
  clearKeys();
  resetEffects();
  redrawPanel();
}
function pause(): void {
  if (scene === 'drive') {
    openScreen('pause');
    sound.sync(null, {});
  }
}
function resume(): void {
  if (scene !== 'pause') return;
  scene = 'drive';
  photo = false;
  prevScreen = 'home';
  orbit = orbitHeight = 0;
  clearKeys();
  redrawPanel();
}
function finish(): void {
  if (!game) return;
  game.finish();
  cupPost();
  scene = 'results';
  prevScreen = 'home';
  clearKeys();
  orbit = orbitHeight = 0;
  redrawPanel();
}
function cycleCar(n: number): void {
  cfg.car = wrap(cfg.car + n, 3);
  buildCars();
  storeSettings();
  redrawPanel();
}
function applyOption(
  k: BooleanOptionKey | NumericConfigKey | 'stripe' | 'seed',
  v: boolean | number | string,
): void {
  if (k === 'wing') cfg.wing[cfg.car] = Boolean(v);
  else if (k === 'stripe') cfg.stripe[cfg.car] = Number(v);
  else if (k === 'seed') cfg.seed = String(v);
  else if (isBooleanConfigKey(k)) cfg[k] = Boolean(v);
  else if (isNumericConfigKey(k)) cfg[k] = Number(v);
  if (k === 'course') cfg.seed = itemAt(courses, cfg.course).code;
  if (['length', 'course', 'seed', 'mode', 'mirror', 'bends', 'terrain', 'regions'].includes(k))
    resetWorld();
  if (['stripe', 'wing'].includes(k)) buildCars();
  if (k === 'sound' && cfg.sound) sound.unlock();
  if (k === 'quality') render.scale = 1;
  storeSettings();
  redrawPanel();
}
function setupUI(): void {
  ui.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const b = target.closest<HTMLButtonElement>('button');
    if (!b) return;
    const a = b.dataset,
      id = a.do;
    if (!listen) {
      sound.unlock();
      if (id !== 'sound') sound.cue('click');
    }
    if (a.bind && isControlAction(a.bind)) {
      listen = { id: a.bind, pad: !!Number(a.pad) };
      redrawPanel();
      return;
    }
    listen = null;
    if (a.toggle && isBooleanConfigKey(a.toggle))
      applyOption(a.toggle, !(a.toggle === 'wing' ? itemAt(cfg.wing, cfg.car) : cfg[a.toggle]));
    if (a.set && isNumericConfigKey(a.set)) applyOption(a.set, Number(a.val));
    if (a.paint) {
      cfg.paint[cfg.car] = +a.paint;
      buildCars();
      storeSettings();
      redrawPanel();
    }
    if (id === 'garage' || id === 'event' || id === 'settings' || id === 'controls') openScreen(id);
    if (id === 'start') start();
    if (id === 'cupNext') cupNext();
    if (id === 'replay') showReplay();
    if (id?.endsWith('Film')) filmButton(id);
    if (id === 'pause') pause();
    if (id === 'close') closeScreen();
    if (id === 'finish') finish();
    if (id === 'home') openScreen('home');
    if (id === 'prev' || id === 'next') cycleCar(id === 'prev' ? -1 : 1);
    if (id === 'photo') {
      photo = !photo;
      redrawPanel();
    }
    if (id === 'shuffle') {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
        bytes = crypto.getRandomValues(new Uint8Array(6)),
        suffix = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
      applyOption('seed', 'RAXORINNE-' + suffix);
    }
    if (id === 'original') applyOption('seed', itemAt(courses, cfg.course).code);
    if (id === 'sound') applyOption('sound', !cfg.sound);
    if (id === 'full') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen?.().catch(() => {});
    }
    if (id === 'resetTune' || id === 'resetInput') {
      const defaults = fresh();
      if (id === 'resetTune') {
        cfg.grip = defaults.grip;
        cfg.gearRatio = defaults.gearRatio;
        cfg.brakes = defaults.brakes;
        cfg.damage = defaults.damage;
      } else {
        cfg.keys = defaults.keys;
        cfg.pad = defaults.pad;
        cfg.manual = defaults.manual;
        cfg.auto = defaults.auto;
        cfg.touch = defaults.touch;
        cfg.sensitivity = defaults.sensitivity;
        cfg.assist = defaults.assist;
        cfg.abs = defaults.abs;
        cfg.traction = defaults.traction;
        cfg.stability = defaults.stability;
        cfg.highSpeedSteer = defaults.highSpeedSteer;
        cfg.cornerBrake = defaults.cornerBrake;
        cfg.wallAssist = defaults.wallAssist;
        cfg.deadzone = defaults.deadzone;
        cfg.steerCurve = defaults.steerCurve;
        cfg.vibrate = defaults.vibrate;
      }
      storeSettings();
      redrawPanel();
    }
    if (id === 'saveGame') {
      const link = document.createElement('a');
      link.download = 'raxorinne.html';
      link.href = URL.createObjectURL(new Blob([originalHTML], { type: 'text/html' }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    }
  });
  ui.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return;
    const k = el.dataset.slide;
    if (k && isNumericConfigKey(k)) {
      cfg[k] = Number(el.value);
      if (el.nextElementSibling) el.nextElementSibling.textContent = el.value;
      storeSettings();
    }
    if (el.id === 'seek') {
      film.at = Number(el.value);
    }
    if (el.id === 'paint') {
      cfg.paint[cfg.car] = parseInt(el.value.slice(1), 16);
      buildCars();
      storeSettings();
    }
  });
  ui.addEventListener('change', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return;
    if (el.dataset.select && isNumericConfigKey(el.dataset.select))
      applyOption(el.dataset.select, Number(el.value));
    if (el.id === 'paint') redrawPanel();
    if (el.id === 'seed') {
      cfg.seed =
        el.value
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 16) || itemAt(courses, cfg.course).code;
      el.value = cfg.seed.toLowerCase();
      resetWorld();
      storeSettings();
      const b = el.closest('.scroll')?.querySelector('.row:last-of-type b');
      if (b) {
        const r = read(bestKey(), null);
        b.textContent = r ? labelBest(r.value) : '—';
      }
    }
  });
}
