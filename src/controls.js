const bindings = {
  gas: ['Accelerate', 'KeyW', 7, 'ArrowUp'],
  brake: ['Brake', 'KeyS', 6, 'ArrowDown'],
  left: ['Steer left', 'KeyA', 14, 'ArrowLeft'],
  right: ['Steer right', 'KeyD', 15, 'ArrowRight'],
  boost: ['Boost', 'ShiftLeft', 0, 'ShiftRight'],
  drift: ['Handbrake', 'Space', 1],
  camera: ['Change camera', 'KeyC', 3],
  back: ['Look back', 'KeyB', 2],
  reset: ['Recover', 'KeyR', 8],
  up: ['Shift up', 'KeyE', 5],
  down: ['Shift down', 'KeyQ', 4],
  pause: ['Pause', 'KeyP', 9, 'Escape']
};
const padNames = [
  'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'LS', 'RS', 'D-up', 'D-down', 'D-left',
  'D-right', 'Home'
];
const keyName = s => s.replace('Key', '')
                         .replace('Digit', '')
                         .replace('Arrow', '')
                         .replace('ShiftLeft', 'L Shift')
                         .replace('ShiftRight', 'R Shift')
                         .replace('Control', 'Ctrl ');
function binding(id, pad = false) { return (pad ? cfg.pad : cfg.keys)[id] ?? bindings[id][pad ? 2 : 1] }
function findAction(key, pad = false) {
  return Object.keys(bindings).find(id => binding(id, pad) === key) ||
      (!pad && Object.keys(bindings).find(id => bindings[id][3] === key))
}
let down = new Set(), touches = new Map(), padState = {}, previousButtons = [], gamepad = false,
    listen = null;
let touchScreen = navigator.maxTouchPoints > 0, orbit = 0, orbitHeight = 0, drag = null, moveStick = 0;
function clearKeys() {
  down.clear();
  touches.clear();
  padState = {};
  moveStick = 0;
  drag = null;
  document.querySelectorAll('[data-hold]').forEach(x => x.classList.remove('pressed'))
}
function getInput() {
  const value = id => max(padState[id] || 0, +down.has(id), +Array.from(touches.values()).includes(id));
  let b = value('brake'), gas = max(value('gas'), +(cfg.auto && !b));
  return {
    gas, brake: b, steer: clamp(value('right') - value('left') + moveStick, -1, 1),
        drift: value('drift') > .25, boost: value('boost') > .25, back: value('back') > .25
  }
}
function bindTo(code) {
  let {id, pad} = listen, record = pad ? cfg.pad : cfg.keys, prev = binding(id, pad),
           conflict = Object.keys(bindings).find(k => binding(k, pad) === code);
  if (conflict) record[conflict] = prev;
  record[id] = code;
  storeSettings();
  listen = null;
  redrawPanel()
}
function pollPad() {
  let g;
  try {
    g = Array.from(navigator.getGamepads?.() || []).find(q => q?.connected)
  } catch {
  }
  if (!g) {
    padState = {};
    previousButtons = [];
    gamepad = false;
    return
  }
  gamepad = true;
  let a = g.axes[0] || 0, z = cfg.deadzone / 100;
  padState = {};
  let now = g.buttons.map(b => b.value);
  for (let [i, v] of now.entries()) {
    const press = v > .52 && !(previousButtons[i] > .52);
    if (listen) {
      if (listen.pad && press) bindTo(i);
      continue
    }
    let id = findAction(i, true);
    if (scene === 'drive' && id) {
      padState[id] = v;
      if (press) once(id)
    } else if (press) {
      if (scene === 'pause' && (i === 9 || i === 1))
        resume();
      else if (scene === 'home' && (i === 0 || i === 9))
        start();
      else if (scene === 'home' && (i === 4 || i === 5))
        cycleCar(i === 4 ? -1 : 1);
      else if (scene === 'results' && i === 0)
        start();
      else if (i === 1)
        closeScreen()
    }
  }
  previousButtons = now;
  let analog = clamp((abs(a) - z) / (1 - z));
  if (analog > .001) {
    const id = a > 0 ? 'right' : 'left';
    padState[id] = max(padState[id] || 0, analog ** [1, 1.35, 1.9][cfg.steerCurve])
  }
}
function once(id) {
  if (scene !== 'drive') return;
  if (id === 'camera') {
    cfg.camera = wrap(cfg.camera + 1, 4);
    storeSettings();
    game.signal(['Chase', 'Low chase', 'Hood', 'Bumper'][cfg.camera])
  }
  if (id === 'reset' && game.count <= 0) {
    let p = game.player;
    p.x = p.lat = p.steer = p.yaw = p.drift = 0;
    p.v *= .58;
    game.crash(.25);
    game.signal('Recovered')
  }
  if (id === 'pause') pause();
  if (cfg.manual && (id === 'up' || id === 'down')) game.shift(game.player.gear + (id === 'up' ? 1 : -1))
}
function setupInput() {
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (listen) {
      e.preventDefault();
      if (e.code === 'Escape') {
        listen = null;
        redrawPanel()
      } else if (!listen.pad && !['Tab', 'Enter', 'F11', 'F5'].includes(e.code))
        bindTo(e.code);
      return
    }
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      if (scene === 'drive')
        pause();
      else
        closeScreen();
      return
    }
    if (scene === 'replay' && e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      filmButton('playFilm');
      return
    }
    if (scene === 'drive') {
      let id = findAction(e.code);
      if (id) {
        e.preventDefault();
        down.add(id);
        if (!e.repeat) once(id)
      }
    } else if (e.target.matches('input,select,textarea') || e.repeat)
      return;
    else if (e.code === 'Enter' && !e.target.matches('button')) {
      if (scene === 'home' || scene === 'results')
        start();
      else if (scene === 'pause')
        resume()
    } else if (scene === 'home') {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') cycleCar(e.code === 'ArrowLeft' ? -1 : 1);
      if (e.code === 'KeyG') openScreen('garage');
      if (e.code === 'KeyM') openScreen('event')
    }
  });
  window.addEventListener('keyup', e => {
    let id = findAction(e.code);
    if (id) down.delete(id)
  });
  window.addEventListener('blur', () => {
    clearKeys();
    if (scene === 'drive') pause()
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scene === 'drive') pause()
  });
  window.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-hold]');
    if (b && scene === 'drive') {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, b.dataset.hold);
      b.classList.add('pressed');
      once(b.dataset.hold);
      return
    }
    if (e.target !== canvas) return;
    if (scene === 'drive' && e.pointerType === 'touch' && !touchScreen) {
      touchScreen = true;
      renderTouch()
    }
    if (['home', 'garage', 'pause', 'drive', 'replay'].includes(scene)) {
      drag = {x: e.clientX, y: e.clientY, id: e.pointerId, a: orbit, b: orbitHeight};
      canvas.setPointerCapture(e.pointerId)
    }
  });
  window.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (scene === 'drive')
      moveStick = clamp(dx / (innerWidth * .15), -1, 1);
    else {
      orbit = drag.a - dx * 6 / innerWidth;
      orbitHeight = clamp(drag.b + dy / innerHeight * 5, -.84, 2.55)
    }
  });
  for (let t of ['pointercancel', 'pointerup', 'lostpointercapture'])
    window.addEventListener(t, e => {
      touches.delete(e.pointerId);
      e.target.classList?.remove('pressed');
      if (drag?.id === e.pointerId) {
        drag = null;
        moveStick = 0
      }
    })
}
class Motor {
  constructor() { this.ctx = null }
  unlock() {
    if (!cfg.sound) return;
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return
      }
      const c = this.ctx = new AudioContext();
      this.master = c.createGain();
      this.master.gain.value = .55;
      let limiter = c.createDynamicsCompressor();
      this.master.connect(limiter);
      limiter.connect(c.destination);
      this.bank = [];
      for (const type of ['sawtooth', 'triangle', 'sine', 'square']) {
        let osc = c.createOscillator(), level = c.createGain(), filter = c.createBiquadFilter();
        level.gain.value = 0;
        osc.type = type;
        filter.type = 'lowpass';
        filter.Q.value = 1;
        osc.connect(filter);
        filter.connect(level);
        level.connect(this.master);
        osc.start();
        this.bank.push({osc, level, filter})
      }
      let b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (let id of ['tires', 'air']) {
        let osc = c.createBufferSource(), level = c.createGain(), filter = c.createBiquadFilter();
        osc.buffer = b;
        osc.loop = true;
        filter.type = id === 'air' ? 'lowpass' : 'bandpass';
        filter.Q.value = id === 'air' ? .4 : 3.2;
        level.gain.value = 0;
        osc.connect(filter);
        filter.connect(level);
        level.connect(this.master);
        osc.start();
        this[id] = { level, filter }
      }
    } catch {
      this.ctx = null
    }
  }
  cue(id) {
    if (gamepad && cfg.vibrate && (id === 'hit' || id === 'boost' || id === 'go')) {
      try {
        let pad = Array.from(navigator.getGamepads()).find(p => p?.connected);
        pad?.vibrationActuator
            ?.playEffect('dual-rumble', {
              duration: id === 'hit' ? 160 : 100,
              weakMagnitude: .46,
              strongMagnitude: id === 'hit' ? .86 : .2
            })
            ?.catch(() => {})
      } catch {
      }
    }
    let c = this.ctx;
    if (!c || !cfg.sound) return;
    let notes = {
      click: [570, 360, .06, .048],
      tick: [490, 465, .112, .08],
      go: [940, 1220, .33, .11],
      hit: [124, 27, .26, .3],
      shift: [113, 60, .096, .11],
      bonus: [795, 1470, .147, .063],
      finish: [495, 1650, .59, .1],
      boost: [230, 54, .44, .11]
    }[id];
    if (!notes) return;
    let [a, b, t, v] = notes, o = c.createOscillator(), g = c.createGain(), z = c.currentTime;
    o.type = id === 'hit' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(a, z);
    o.frequency.exponentialRampToValueAtTime(b, z + t);
    g.gain.setValueAtTime(v, z);
    g.gain.exponentialRampToValueAtTime(.0001, z + t);
    o.connect(g);
    g.connect(this.master);
    o.start(z);
    o.stop(z + t + .01)
  }
  sync(p, I) {
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime, on = scene === 'drive' && cfg.sound;
    this.master.gain.setTargetAtTime(cfg.sound ? cfg.volume * .01 : 0, now, .045);
    let rpm = p?.rpm || 0, drive = I.gas || 0, pitch = (33 + 118 * rpm) * [1, 1.23, .86][cfg.car];
    for (let [i, {osc, level, filter}] of this.bank.entries()) {
      osc.frequency.setTargetAtTime(pitch * [1, 2.013, .494, 3.952][i], now, .03);
      filter.frequency.setTargetAtTime(137 + rpm * 661 + drive * 460, now, .07);
      level.gain.setTargetAtTime(
          on ? [.068, .056, .109, .023][i] * (.51 + drive * .65) * (p.shifting > 0 ? .37 : 1) : 0, now,
          .049)
    }
    this.tires.filter.frequency.setTargetAtTime(1320 + rpm * 650, now, .05);
    this.tires.level.gain.setTargetAtTime(on ? p.drift * .41 + game.impact * .84 : 0, now, .04);
    this.air.filter.frequency.setTargetAtTime(500 + (p?.v || 0) * 13, now, .055);
    this.air.level.gain.setTargetAtTime(
        on ? .105 * (p.v / 75) ** 2 + (p.boosting ? .29 : 0) + (cfg.rain ? .09 : 0) : 0, now, .068)
  }
}
const sound = new Motor()
