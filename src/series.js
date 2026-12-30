// Cup points are assigned once a stage ends. Restarting an unfinished stage keeps prior points.
const awards = [15, 12, 10, 8, 6, 4, 2, 1];
let cup = null;
function cupStart() {
  cup = {
    base: {course: cfg.course, seed: cfg.seed, time: cfg.time},
    stage: 0,
    standings: [...names.slice(0, 7), 'YOU'].map((name, id) => ({name, id, pts: 0, last: 8})),
    posted: false
  };
}
function cupPost() {
  if (!cup || cup.posted) return;
  let order = game.traffic.map(o => ({id: o.id, s: o.s}));
  order.push({id: 7, s: game.player.s});
  order.sort((a, b) => b.s - a.s);
  order.forEach((o, i) => {
    const entry = cup.standings.find(x => x.id === o.id);
    entry.last = i + 1;
    entry.pts += awards[i]
  });
  cup.standings.sort((a, b) => b.pts - a.pts || a.last - b.last);
  cup.posted = true;
  if (cup.stage === 2) {
    const key = 'cup.' + cfg.difficulty, best = read(key, 0), pts = cup.standings.find(a => a.id === 7).pts;
    if (pts > best) save(key, pts)
  }
}
function cupNext() {
  if (!cup || !cup.posted || cup.stage === 2) return;
  cup.stage++;
  cup.posted = false;
  cfg.course = (cup.base.course + cup.stage) % 3;
  cfg.time = (cup.base.time + cup.stage) % 3;
  cfg.seed = cup.base.seed + '-' + (cup.stage + 1);
  resetWorld();
  start()
}
function cupLeave() {
  if (!cup) return;
  Object.assign(cfg, cup.base);
  cup = null;
  storeSettings();
  resetWorld()
}
function cupTable() {
  let pos = cup.standings.findIndex(a => a.id === 7) + 1;
  let title = cup.stage === 2 ? (pos === 1 ? 'Cup champion' : 'Cup finish • ' + pos + ' / 8') :
                                'Cup standings • Stage ' + (cup.stage + 1) + ' / 3';
  return heading(title) + '<div class="cup">' +
      cup.standings
          .map(
              (r, i) => '<div class="' + (r.id === 7 ? 'you' : '') + '"><span>' + (i + 1) + '　' + r.name +
                  '</span><b>' + r.pts + '</b></div>')
          .join('') +
      '</div>'
}
// Compact time samples support spectator cameras with no resimulation on seek.
class Replay {
  constructor() {
    this.samples = [];
    this.hz = 15;
    this.duration = 0;
    this.running = true;
    this.at = 0;
    this.angle = 0;
    this.rate = 1
  }
  push(g) {
    if (cfg.mode === 3) return;
    if (this.samples.length >= 9000) {
      this.samples = this.samples.filter((x, i) => i % 2 === 0);
      this.hz /= 2
    }
    if (this.samples.length <= g.elapsed * this.hz || g.done) {
      this.samples.push([g.player, ...g.traffic].map(
          o => [o.s, o.x, o.yaw, o.v, o.steer, o.drift, o.roll, o.pitch, o.spin, o.boosting, o.braking]));
      this.duration = g.elapsed
    }
  }
  sample(t) {
    let i = min(this.samples.length - 1, floor(t * this.hz)), a = this.samples[i],
        b = this.samples[i + 1] || a;
    return a.map((row, j) => {
      const next = b[j],
            v = row.map((val, k) => k < 8 ? mix(val || 0, next[k] || 0, t * this.hz - i) : val);
      return {
        s: v[0], x: v[1], yaw: v[2], v: v[3], steer: v[4], drift: v[5], roll: v[6], pitch: v[7],
            spin: v[0] / .385, boosting: v[9], braking: v[10], id: j - 1
      }
    })
  }
  show(dt) {
    if (this.running) this.at = min(this.duration, this.at + dt * this.rate);
    if (this.at >= this.duration && this.running) {
      this.running = false;
      redrawPanel()
    }
    const [p, ...others] = this.sample(this.at), {p: cp, f, r, u, fr} = pose(p);
    let eye, target, fov, angle = this.angle;
    if (angle === 0) {
      let a = sin(this.at * .54) * 1.65 + orbit, dist = 8.2 + sin(this.at * 1.8);
      eye = add(
          add(cp, mul(fr.f, -dist * cos(a))), add(mul(fr.side, dist * sin(a)), mul(u, 2.24 + orbitHeight)));
      target = add(cp, mul(u, .74));
      fov = 48;
    } else if (angle === 1) {
      let a = road.frame(p.s + 8);
      eye = a.at(clamp(p.x + 4.15, -7.55, 7.7), 1.24);
      target = add(cp, mul(u, .68));
      fov = 42
    } else if (angle === 2) {
      eye = fr.at(p.x, 30);
      eye[2] -= 8;
      target = road.frame(p.s + 7).at(p.x * .7);
      fov = 67
    } else {
      eye = add(fr.at(p.x, 2.13), mul(fr.f, -6.3));
      target = road.frame(p.s + 13).at(p.x, -.46);
      fov = 61
    }
    if (angle === 0) {
      let dx = dot(sub(eye, fr.at()), fr.side);
      if (abs(dx) > 8.8) {
        eye = add(fr.at(p.x, 2.8), mul(fr.f, -7.6))
      }
    }
    scenery(p.s, angle === 1, false);
    showCar(p);
    for (let o of others)
      if (abs(o.s - p.s) < 205) showCar(o, o.id);
    render.paint({eye, target, fov, show: false}, this.at, cp, f);
    sizeHud();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (cfg.rain) rainfall(this.at);
    const bar = ui.querySelector('#seek');
    if (bar) bar.value = this.at;
    const nav = ui.querySelector('#replayClock');
    if (nav) nav.textContent = clock(this.at)
  }
  html() {
    return '<div class="film">' + tool('exitFilm', 'close', 'Leave replay') +
        '<div class="strip"><button data-do="playFilm">' + (this.running ? 'Pause' : 'Play') +
        '</button><output id="replayClock">' + clock(this.at) +
        '</output><input type="range" aria-label="Replay time" id="seek" value="' + this.at +
        '" min="0" step=".01" max="' + this.duration + '"><button data-do="rateFilm">' + this.rate +
        '×</button><button data-do="viewFilm">' + ['Orbit', 'Front', 'Aerial', 'Chase'][this.angle] +
        '</button></div></div>'
  }
}
let film = new Replay();
function showReplay() {
  if (film.samples.length < 2) return;
  scene = 'replay';
  clearKeys();
  orbit = orbitHeight = 0;
  film.at = 0;
  film.running = true;
  redrawPanel()
}
function filmButton(cmd) {
  if (cmd === 'exitFilm') {
    scene = 'results';
    orbit = orbitHeight = 0
  }
  if (cmd === 'playFilm') {
    if (film.at >= film.duration) film.at = 0;
    film.running = !film.running
  }
  if (cmd === 'rateFilm') film.rate = film.rate === 1 ? 2 : film.rate === 2 ? .5 : 1;
  if (cmd === 'viewFilm') film.angle = (film.angle + 1) % 4;
  redrawPanel()
}
