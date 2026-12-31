const bindings = {
  gas: ['Accelerate', 'KeyW', 7, 'ArrowUp'],
  brake: ['Brake', 'KeyS', 6, 'ArrowDown'],
  left: ['Steer left', 'KeyA', 14, 'ArrowLeft'],
  right: ['Steer right', 'KeyD', 15, 'ArrowRight'],
  boost: ['Boost', 'ShiftLeft', 0, 'ShiftRight'],
  drift: ['Handbrake', 'Space', 1],
  reverse: ['Reverse / back down', 'KeyR', 12],
  camera: ['Change camera', 'KeyC', 3],
  back: ['Look back', 'KeyB', 2],
  reset: ['Recover', 'KeyT', 8],
  up: ['Shift up', 'KeyE', 5],
  down: ['Shift down', 'KeyQ', 4],
  pause: ['Pause', 'KeyP', 9, 'Escape'],
} as const;
type ControlAction = keyof typeof bindings;
type BindingCapture = { id: ControlAction; pad: boolean };
type PointerDrag = { x: number; y: number; id: number; a: number; b: number };
type OscillatorVoice = { osc: OscillatorNode; level: GainNode; filter: BiquadFilterNode };
type NoiseVoice = { level: GainNode; filter: BiquadFilterNode };
type SoundCue = 'click' | 'tick' | 'go' | 'hit' | 'shift' | 'bonus' | 'finish' | 'boost';
const soundCues: ReadonlySet<string> = new Set([
  'click',
  'tick',
  'go',
  'hit',
  'shift',
  'bonus',
  'finish',
  'boost',
]);
function isControlAction(action: string): action is ControlAction {
  return Object.hasOwn(bindings, action);
}
function isSoundCue(cue: string): cue is SoundCue {
  return soundCues.has(cue);
}
const padNames = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Start',
  'LS',
  'RS',
  'D-up',
  'D-down',
  'D-left',
  'D-right',
  'Home',
];
const keyName = (s: string): string =>
  s
    .replace('Key', '')
    .replace('Digit', '')
    .replace('Arrow', '')
    .replace('ShiftLeft', 'L Shift')
    .replace('ShiftRight', 'R Shift')
    .replace('Control', 'Ctrl ');
function binding(id: ControlAction, pad: true): number;
function binding(id: ControlAction, pad?: false): string;
function binding(id: ControlAction, pad = false): number | string {
  const stored = pad ? cfg.pad[id] : cfg.keys[id];
  return stored ?? (pad ? bindings[id][2] : bindings[id][1]);
}
function findAction(key: string | number, pad = false): ControlAction | undefined {
  const actions = Object.keys(bindings) as ControlAction[];
  const match = actions.find((id) => (pad ? binding(id, true) : binding(id)) === key);
  if (match) return match;
  return pad ? undefined : actions.find((id) => bindings[id][3] === key);
}
const down = new Set<ControlAction>(),
  touches = new Map<number, ControlAction>();
let padState: Partial<Record<ControlAction, number>> = {},
  previousButtons: number[] = [],
  gamepad = false,
  listen: BindingCapture | null = null;
let touchScreen = navigator.maxTouchPoints > 0,
  orbit = 0,
  orbitHeight = 0,
  drag: PointerDrag | null = null,
  moveStick = 0;
function clearKeys() {
  down.clear();
  touches.clear();
  padState = {};
  moveStick = 0;
  drag = null;
  document.querySelectorAll('[data-hold]').forEach((x) => x.classList.remove('pressed'));
}
function getInput(): InputState {
  const value = (id: ControlAction): number =>
    max(padState[id] || 0, +down.has(id), +Array.from(touches.values()).includes(id));
  const b = value('brake'),
    gas = max(value('gas'), +(cfg.auto && !b));
  return {
    gas,
    brake: b,
    steer: clamp(value('right') - value('left') + moveStick, -1, 1),
    drift: value('drift') > 0.25,
    boost: value('boost') > 0.25,
    back: value('back') > 0.25,
    reverse: value('reverse') > 0.25,
  };
}
function bindTo(code: string | number): void {
  const capture = listen;
  if (!capture) return;
  const { id, pad } = capture,
    prev = pad ? binding(id, true) : binding(id),
    conflict = (Object.keys(bindings) as ControlAction[]).find(
      (k) => (pad ? binding(k, true) : binding(k)) === code,
    );
  if (conflict && pad) cfg.pad[conflict] = Number(prev);
  else if (conflict) cfg.keys[conflict] = String(prev);
  if (pad) cfg.pad[id] = Number(code);
  else cfg.keys[id] = String(code);
  storeSettings();
  listen = null;
  redrawPanel();
}
function pollPad(): void {
  let g: Gamepad | undefined;
  try {
    g = Array.from(navigator.getGamepads?.() || []).find(
      (q): q is Gamepad => q?.connected === true,
    );
  } catch {}
  if (!g) {
    padState = {};
    previousButtons = [];
    gamepad = false;
    return;
  }
  gamepad = true;
  const a = g.axes[0] ?? 0,
    z = cfg.deadzone / 100;
  padState = {};
  const now = g.buttons.map((b) => b.value);
  for (const [i, v] of now.entries()) {
    const press = v > 0.52 && !((previousButtons[i] ?? 0) > 0.52);
    if (listen) {
      if (listen.pad && press) bindTo(i);
      continue;
    }
    const id = findAction(i, true);
    if (scene === 'drive' && id) {
      padState[id] = v;
      if (press) once(id);
    } else if (press) {
      if (scene === 'pause' && (i === 9 || i === 1)) resume();
      else if (scene === 'home' && (i === 0 || i === 9)) start();
      else if (scene === 'home' && (i === 4 || i === 5)) cycleCar(i === 4 ? -1 : 1);
      else if (scene === 'results' && i === 0) start();
      else if (i === 1) closeScreen();
    }
  }
  previousButtons = now;
  const analog = clamp((abs(a) - z) / (1 - z));
  if (analog > 0.001) {
    const id = a > 0 ? 'right' : 'left';
    padState[id] = max(padState[id] || 0, analog ** ([1, 1.35, 1.9][cfg.steerCurve] ?? 1));
  }
}
function once(id: ControlAction): void {
  if (scene !== 'drive' || !game) return;
  if (id === 'camera') {
    cfg.camera = wrap(cfg.camera + 1, 4);
    storeSettings();
    game.signal(itemAt(['Chase', 'Low chase', 'Hood', 'Bumper'], cfg.camera));
  }
  if (id === 'reset' && game.count <= 0) game.recover();
  if (id === 'pause') pause();
  if (cfg.manual && (id === 'up' || id === 'down')) {
    const gear = game.player.gear,
      next = id === 'up' ? (gear === -1 ? 1 : gear + 1) : gear === 1 ? -1 : gear - 1;
    game.shift(next);
  }
}
function setupInput(): void {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (listen) {
      e.preventDefault();
      if (e.code === 'Escape') {
        listen = null;
        redrawPanel();
      } else if (!listen.pad && !['Tab', 'Enter', 'F11', 'F5'].includes(e.code)) bindTo(e.code);
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      if (scene === 'drive') pause();
      else closeScreen();
      return;
    }
    if (scene === 'replay' && e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      filmButton('playFilm');
      return;
    }
    if (scene === 'drive') {
      const id = findAction(e.code);
      if (id) {
        e.preventDefault();
        down.add(id);
        if (!e.repeat) once(id);
      }
    } else if (
      (e.target instanceof Element && e.target.matches('input,select,textarea')) ||
      e.repeat
    )
      return;
    else if (e.code === 'Enter' && !(e.target instanceof Element && e.target.matches('button'))) {
      if (scene === 'home' || scene === 'results') start();
      else if (scene === 'pause') resume();
    } else if (scene === 'home') {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
        cycleCar(e.code === 'ArrowLeft' ? -1 : 1);
      if (e.code === 'KeyG') openScreen('garage');
      if (e.code === 'KeyM') openScreen('event');
    }
  });
  window.addEventListener('keyup', (e) => {
    const id = findAction(e.code);
    if (id) down.delete(id);
  });
  window.addEventListener('blur', () => {
    clearKeys();
    if (scene === 'drive') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scene === 'drive') pause();
  });
  window.addEventListener('pointerdown', (e) => {
    const b = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-hold]') : null;
    if (b && scene === 'drive') {
      const action = b.dataset.hold;
      if (!action || !isControlAction(action)) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, action);
      b.classList.add('pressed');
      once(action);
      return;
    }
    if (e.target !== canvas) return;
    if (scene === 'drive' && e.pointerType === 'touch' && !touchScreen) {
      touchScreen = true;
      renderTouch();
    }
    if (['home', 'garage', 'pause', 'drive', 'replay'].includes(scene)) {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, a: orbit, b: orbitHeight };
      canvas.setPointerCapture(e.pointerId);
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (scene === 'drive') moveStick = clamp(dx / (innerWidth * 0.15), -1, 1);
    else {
      orbit = drag.a - (dx * 6) / innerWidth;
      orbitHeight = clamp(drag.b + (dy / innerHeight) * 5, -0.84, 2.55);
    }
  });
  const endPointer = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    if (e.target instanceof Element) e.target.classList.remove('pressed');
    if (drag?.id === e.pointerId) {
      drag = null;
      moveStick = 0;
    }
  };
  window.addEventListener('pointercancel', endPointer);
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('lostpointercapture', endPointer);
}
class Motor {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private outputGain: GainNode | null = null;
  private capture: MediaStreamAudioDestinationNode | null = null;
  private captureGain: GainNode | null = null;
  private recording = false;
  private bank: OscillatorVoice[] = [];
  private tires: NoiseVoice | null = null;
  private air: NoiseVoice | null = null;

  unlock(force = false): void {
    if (!cfg.sound && !force) return;
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const c = (this.ctx = new AudioContext());
      const master = c.createGain();
      this.master = master;
      master.gain.value = 0.55;
      const outputGain = c.createGain();
      this.outputGain = outputGain;
      master.connect(outputGain);
      const limiter = c.createDynamicsCompressor();
      outputGain.connect(limiter);
      limiter.connect(c.destination);
      this.bank = [];
      const oscillatorTypes: OscillatorType[] = ['sawtooth', 'triangle', 'sine', 'square'];
      for (const type of oscillatorTypes) {
        const osc = c.createOscillator(),
          level = c.createGain(),
          filter = c.createBiquadFilter();
        level.gain.value = 0;
        osc.type = type;
        filter.type = 'lowpass';
        filter.Q.value = 1;
        osc.connect(filter);
        filter.connect(level);
        level.connect(master);
        osc.start();
        this.bank.push({ osc, level, filter });
      }
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (const id of ['tires', 'air'] as const) {
        const osc = c.createBufferSource(),
          level = c.createGain(),
          filter = c.createBiquadFilter();
        osc.buffer = b;
        osc.loop = true;
        filter.type = id === 'air' ? 'lowpass' : 'bandpass';
        filter.Q.value = id === 'air' ? 0.4 : 3.2;
        level.gain.value = 0;
        osc.connect(filter);
        filter.connect(level);
        level.connect(master);
        osc.start();
        const voice = { level, filter };
        if (id === 'tires') this.tires = voice;
        else this.air = voice;
      }
    } catch {
      this.ctx = null;
    }
  }
  cue(id: string): void {
    if (gamepad && cfg.vibrate && (id === 'hit' || id === 'boost' || id === 'go')) {
      try {
        const pad = Array.from(navigator.getGamepads()).find((p) => p?.connected);
        pad?.vibrationActuator
          ?.playEffect('dual-rumble', {
            duration: id === 'hit' ? 160 : 100,
            weakMagnitude: 0.46,
            strongMagnitude: id === 'hit' ? 0.86 : 0.2,
          })
          ?.catch(() => {});
      } catch {}
    }
    const c = this.ctx,
      master = this.master;
    if (!c || !master || (!cfg.sound && !this.recording)) return;
    const noteTable: Readonly<Record<SoundCue, readonly [number, number, number, number]>> = {
      click: [570, 360, 0.06, 0.048],
      tick: [490, 465, 0.112, 0.08],
      go: [940, 1220, 0.33, 0.11],
      hit: [124, 27, 0.26, 0.3],
      shift: [113, 60, 0.096, 0.11],
      bonus: [795, 1470, 0.147, 0.063],
      finish: [495, 1650, 0.59, 0.1],
      boost: [230, 54, 0.44, 0.11],
    };
    if (!isSoundCue(id)) return;
    const notes = noteTable[id];
    if (!notes) return;
    const [a, b, t, v] = notes,
      o = c.createOscillator(),
      g = c.createGain(),
      z = c.currentTime;
    o.type = id === 'hit' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(a, z);
    o.frequency.exponentialRampToValueAtTime(b, z + t);
    g.gain.setValueAtTime(v, z);
    g.gain.exponentialRampToValueAtTime(0.0001, z + t);
    o.connect(g);
    g.connect(master);
    o.start(z);
    o.stop(z + t + 0.01);
  }
  sync(p: Driver | null | undefined, I: Partial<InputState>): void {
    const c = this.ctx,
      master = this.master,
      outputGain = this.outputGain,
      tires = this.tires,
      air = this.air;
    if (!c || !master || !outputGain || !tires || !air) return;
    const now = c.currentTime,
      on =
        (scene === 'drive' || (scene === 'replay' && film.running)) &&
        (cfg.sound || this.recording);
    outputGain.gain.setTargetAtTime(cfg.sound ? cfg.volume * 0.01 : 0, now, 0.045);
    this.captureGain?.gain.setTargetAtTime(
      this.recording ? max(0.25, cfg.volume * 0.01) : 0,
      now,
      0.045,
    );
    const rpm = p?.rpm || 0,
      drive = I.gas || 0,
      pitch = (33 + 118 * rpm) * ([1, 1.23, 0.86][cfg.car] ?? 1);
    const harmonics = [1, 2.013, 0.494, 3.952] as const;
    const levels = [0.068, 0.056, 0.109, 0.023] as const;
    for (const [i, { osc, level, filter }] of this.bank.entries()) {
      osc.frequency.setTargetAtTime(pitch * (harmonics[i] ?? 1), now, 0.03);
      filter.frequency.setTargetAtTime(137 + rpm * 661 + drive * 460, now, 0.07);
      level.gain.setTargetAtTime(
        on ? (levels[i] ?? 0) * (0.51 + drive * 0.65) * ((p?.shifting ?? 0) > 0 ? 0.37 : 1) : 0,
        now,
        0.049,
      );
    }
    tires.filter.frequency.setTargetAtTime(1320 + rpm * 650, now, 0.05);
    tires.level.gain.setTargetAtTime(
      on ? (p?.drift ?? 0) * 0.41 + (game?.impact ?? 0) * 0.84 : 0,
      now,
      0.04,
    );
    air.filter.frequency.setTargetAtTime(500 + (p?.v || 0) * 13, now, 0.055);
    air.level.gain.setTargetAtTime(
      on ? 0.105 * ((p?.v ?? 0) / 75) ** 2 + (p?.boosting ? 0.29 : 0) + (cfg.rain ? 0.09 : 0) : 0,
      now,
      0.068,
    );
  }
  beginRecording(): MediaStream | null {
    if (!this.ctx || !this.master) this.unlock(true);
    const c = this.ctx,
      master = this.master;
    if (!c || !master) return null;
    if (!this.capture || !this.captureGain) {
      const capture = c.createMediaStreamDestination(),
        gain = c.createGain();
      gain.gain.value = 0;
      master.connect(gain);
      gain.connect(capture);
      this.capture = capture;
      this.captureGain = gain;
    }
    this.recording = true;
    c.resume().catch(() => {});
    return this.capture.stream;
  }
  endRecording(): void {
    this.recording = false;
    if (this.captureGain && this.ctx)
      this.captureGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
  }
}
const sound = new Motor();
