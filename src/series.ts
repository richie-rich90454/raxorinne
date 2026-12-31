// Cup points are assigned once a stage ends. Restarting an unfinished stage keeps prior points.
const awards: readonly [number, number, number, number, number, number, number, number] = [
  15, 12, 10, 8, 6, 4, 2, 1,
];
let cup: CupState | null = null;
function cupStart(): void {
  cup = {
    base: { course: cfg.course, seed: cfg.seed, time: cfg.time },
    stage: 0,
    standings: [...names.slice(0, 7), 'YOU'].map((name, id) => ({ name, id, pts: 0, last: 8 })),
    posted: false,
  };
}
function cupPost(): void {
  const currentCup = cup,
    currentGame = game;
  if (!currentCup || currentCup.posted || !currentGame) return;
  const order = currentGame.traffic.map((o) => ({ id: o.id, s: o.s }));
  order.push({ id: 7, s: currentGame.player.s });
  order.sort((a, b) => b.s - a.s);
  order.forEach((o, i) => {
    const entry = currentCup.standings.find((x) => x.id === o.id);
    if (!entry) throw new RangeError(`No cup standing for driver ${o.id}`);
    entry.last = i + 1;
    entry.pts += itemAt(awards, i);
  });
  currentCup.standings.sort((a, b) => b.pts - a.pts || a.last - b.last);
  currentCup.posted = true;
  if (currentCup.stage === 2) {
    const key: `cup.${number}` = `cup.${cfg.difficulty}`;
    const best = read(key, 0),
      standing = currentCup.standings.find((a) => a.id === 7);
    if (!standing) throw new RangeError('No player standing in cup results');
    const pts = standing.pts;
    if (pts > best) save(key, pts);
  }
}
function cupNext(): void {
  if (!cup || !cup.posted || cup.stage === 2) return;
  cup.stage++;
  cup.posted = false;
  cfg.course = (cup.base.course + cup.stage) % 3;
  cfg.time = (cup.base.time + cup.stage) % 3;
  cfg.seed = cup.base.seed + '-' + (cup.stage + 1);
  resetWorld();
  start();
}
function cupLeave(): void {
  const currentCup = cup;
  if (!currentCup) return;
  Object.assign(cfg, currentCup.base);
  cup = null;
  storeSettings();
  resetWorld();
}
function cupTable(): string {
  const currentCup = cup;
  if (!currentCup) return '';
  const pos = currentCup.standings.findIndex((a) => a.id === 7) + 1;
  const title =
    currentCup.stage === 2
      ? pos === 1
        ? 'Cup champion'
        : 'Cup finish • ' + pos + ' / 8'
      : 'Cup standings • Stage ' + (currentCup.stage + 1) + ' / 3';
  return (
    heading(title) +
    '<div class="cup">' +
    currentCup.standings
      .map(
        (r, i) =>
          '<div class="' +
          (r.id === 7 ? 'you' : '') +
          '"><span>' +
          (i + 1) +
          '　' +
          r.name +
          '</span><b>' +
          r.pts +
          '</b></div>',
      )
      .join('') +
    '</div>'
  );
}
// Compact time samples support spectator cameras with no resimulation on seek.
class Replay {
  samples: ReplaySample[];
  hz: number;
  duration: number;
  running: boolean;
  at: number;
  angle: number;
  rate: number;
  exporting: boolean;
  exportError: string;
  exportMime: string;
  audioTracks: number;
  downloadBlob: Blob | null;
  private recorder: MediaRecorder | null;
  private videoStream: MediaStream | null;
  private warmupRecorder: MediaRecorder | null;
  private warmupTimer: number | null;
  private videoReady: boolean;
  private chunks: Blob[];
  private previousGear: number | null;
  private previousBoost: boolean;
  private previousHit: number;

  constructor() {
    this.samples = [];
    this.hz = 15;
    this.duration = 0;
    this.running = true;
    this.at = 0;
    this.angle = 0;
    this.rate = 1;
    this.exporting = false;
    this.exportError = '';
    this.exportMime = '';
    this.audioTracks = 0;
    this.downloadBlob = null;
    this.recorder = null;
    this.videoStream = null;
    this.warmupRecorder = null;
    this.warmupTimer = null;
    this.videoReady = false;
    this.chunks = [];
    this.previousGear = null;
    this.previousBoost = false;
    this.previousHit = 0;
  }
  prepareVideo(): void {
    if (this.videoStream) return;
    if (typeof canvas.captureStream !== 'function') {
      this.videoReady = true;
      this.exportError = 'This browser cannot capture replay video.';
      return;
    }
    try {
      this.videoStream = canvas.captureStream(30);
      if (typeof MediaRecorder === 'undefined') {
        this.videoReady = true;
        return;
      }
      const stream = this.videoStream,
        warmup = new MediaRecorder(stream);
      this.videoReady = false;
      this.warmupRecorder = warmup;
      warmup.ondataavailable = () => {};
      warmup.onstop = () => {
        this.warmupRecorder = null;
        this.warmupTimer = null;
        if (this.videoStream === stream) {
          this.videoReady = true;
          if (scene === 'replay') redrawPanel();
        }
      };
      warmup.onerror = () => {
        this.warmupRecorder = null;
        this.warmupTimer = null;
        if (this.videoStream === stream) {
          this.videoReady = true;
          if (scene === 'replay') redrawPanel();
        }
      };
      warmup.start(250);
      this.warmupTimer = window.setTimeout(() => {
        if (warmup.state === 'recording') warmup.stop();
      }, 1000);
    } catch {
      this.videoReady = true;
      this.exportError = 'This browser cannot capture replay video.';
    }
  }
  releaseVideo(): void {
    if (this.exporting) return;
    if (this.warmupTimer !== null) window.clearTimeout(this.warmupTimer);
    this.warmupTimer = null;
    const warmup = this.warmupRecorder;
    this.warmupRecorder = null;
    const videoStream = this.videoStream;
    this.videoStream = null;
    this.videoReady = false;
    if (warmup?.state === 'recording') warmup.stop();
    videoStream?.getTracks().forEach((track) => track.stop());
  }
  isVideoReady(): boolean {
    return this.videoReady;
  }
  push(g: Race): void {
    if (cfg.mode === 3) return;
    if (this.samples.length >= 9000) {
      this.samples = this.samples.filter((x, i) => i % 2 === 0);
      this.hz /= 2;
    }
    if (this.samples.length <= g.elapsed * this.hz || g.done) {
      const sample = [g.player, ...g.traffic].map<ReplayRow>((o): ReplayRow => [
        o.s,
        o.x,
        o.yaw,
        o.v,
        o.steer,
        o.drift,
        o.roll,
        o.pitch,
        o.spin,
        o.boosting,
        o.braking,
        o.car,
        o.gear,
        o.damage.body,
        o.damage.front,
        o.damage.rear,
        o.damage.left,
        o.damage.right,
        o.rpm,
        o.hit ?? 0,
      ]);
      this.samples.push(sample);
      this.duration = g.elapsed;
    }
  }
  sample(t: number): ReplayCar[] {
    if (this.samples.length === 0) return [];
    const i = min(this.samples.length - 1, floor(t * this.hz)),
      a = this.samples[i],
      b = this.samples[i + 1] || a;
    if (!a || !b) return [];
    return a.map((row, j): ReplayCar => {
      const next = itemAt(b, j),
        interpolation = t * this.hz - i;
      const at = (index: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7): number =>
        mix(row[index], next[index], interpolation);
      const s = at(0),
        x = at(1),
        car = row[11],
        spec = itemAt(cars, car),
        driver = newDriver(s, x, car);
      driver.damage.body = mix(row[13], next[13], interpolation);
      driver.damage.front = mix(row[14], next[14], interpolation);
      driver.damage.rear = mix(row[15], next[15], interpolation);
      driver.damage.left = mix(row[16], next[16], interpolation);
      driver.damage.right = mix(row[17], next[17], interpolation);
      for (const wheel of driver.wheels) wheel.rotation = s / spec.wheelRadius;
      return Object.assign(driver, {
        s,
        x,
        yaw: at(2),
        v: at(3),
        steer: at(4),
        drift: at(5),
        roll: at(6),
        pitch: at(7),
        lat: 0,
        gear: row[12],
        rpm: mix(row[18] ?? 0, next[18] ?? 0, interpolation),
        shifting: 0,
        charge: 0.54,
        spin: s / spec.wheelRadius,
        boosting: row[9],
        braking: row[10],
        hit: mix(row[19] ?? 0, next[19] ?? 0, interpolation),
        burst: 0,
        wall: 0,
        id: j - 1,
      });
    });
  }
  show(dt: number): void {
    let reachedEnd = false;
    if (this.running) this.at = min(this.duration, this.at + dt * this.rate);
    if (this.at >= this.duration && this.running) {
      this.running = false;
      reachedEnd = true;
      redrawPanel();
    }
    const samples = this.sample(this.at),
      p = samples[0];
    if (!p) return;
    this.playRecordedCues(p);
    const others = samples.slice(1),
      { p: cp, f, u, fr } = pose(p);
    const angle = this.angle;
    let eye, target, fov;
    if (angle === 0) {
      const a = sin(this.at * 0.54) * 1.65 + orbit,
        dist = 8.2 + sin(this.at * 1.8);
      eye = add(
        add(cp, mul(fr.f, -dist * cos(a))),
        add(mul(fr.side, dist * sin(a)), mul(u, 2.24 + orbitHeight)),
      );
      target = add(cp, mul(u, 0.74));
      fov = 48;
    } else if (angle === 1) {
      const a = road.frame(p.s + 8);
      eye = a.at(clamp(p.x + 4.15, -7.55, 7.7), 1.24);
      target = add(cp, mul(u, 0.68));
      fov = 42;
    } else if (angle === 2) {
      eye = fr.at(p.x, 30);
      eye[2] -= 8;
      target = road.frame(p.s + 7).at(p.x * 0.7);
      fov = 67;
    } else {
      eye = add(fr.at(p.x, 2.13), mul(fr.f, -6.3));
      target = road.frame(p.s + 13).at(p.x, -0.46);
      fov = 61;
    }
    if (angle === 0) {
      const dx = dot(sub(eye, fr.at()), fr.side);
      if (abs(dx) > 8.8) {
        eye = add(fr.at(p.x, 2.8), mul(fr.f, -7.6));
      }
    }
    scenery(p.s, angle === 1, false);
    showCar(p);
    for (const o of others) if (abs(o.s - p.s) < 205) showCar(o, o.id);
    render.paint({ eye, target, fov, show: false }, this.at, cp, f);
    if (reachedEnd && this.exporting) this.stopExport();
    sizeHud();
    ctx?.clearRect(0, 0, innerWidth, innerHeight);
    if (cfg.rain) rainfall(this.at);
    const bar = ui.querySelector<HTMLInputElement>('#seek');
    if (bar) bar.value = String(this.at);
    const nav = ui.querySelector('#replayClock');
    if (nav) nav.textContent = clock(this.at);
  }
  private playRecordedCues(p: ReplayCar): void {
    if (this.previousGear !== null && p.gear !== this.previousGear) sound.cue('shift');
    if (p.boosting && !this.previousBoost) sound.cue('boost');
    const hit = p.hit ?? 0;
    if (hit > 0.2 && this.previousHit <= 0.2) sound.cue('hit');
    this.previousGear = p.gear;
    this.previousBoost = p.boosting;
    this.previousHit = hit;
  }
  resetAudio(): void {
    this.previousGear = null;
    this.previousBoost = false;
    this.previousHit = 0;
  }
  startExport(): void {
    if (this.exporting) return;
    if (this.downloadBlob) {
      this.download();
      return;
    }
    if (!this.videoReady) {
      this.exportError = 'Replay video is still preparing. Try again in a moment.';
      redrawPanel();
      return;
    }
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      this.exportError = 'This browser cannot record a replay video.';
      redrawPanel();
      return;
    }
    const audio = sound.beginRecording();
    if (!audio?.getAudioTracks().length) {
      sound.endRecording();
      this.exportError =
        'Replay audio is unavailable. Start the race with sound enabled and try again.';
      redrawPanel();
      return;
    }
    try {
      this.prepareVideo();
      const video = this.videoStream;
      if (!video?.getVideoTracks().length)
        throw new Error('The canvas did not create a video track.');
      const stream = new MediaStream([...video.getVideoTracks(), ...audio.getAudioTracks()]),
        mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
          (type) => MediaRecorder.isTypeSupported(type),
        ),
        recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.chunks = [];
      this.recorder = recorder;
      this.exporting = true;
      this.exportError = '';
      this.exportMime = recorder.mimeType;
      this.audioTracks = audio.getAudioTracks().length;
      this.at = 0;
      this.rate = 1;
      this.running = true;
      this.resetAudio();
      recorder.ondataavailable = (event) => {
        if (event.data.size) this.chunks.push(event.data);
      };
      recorder.onstop = () => {
        this.exporting = false;
        this.recorder = null;
        this.videoStream?.getTracks().forEach((track) => track.stop());
        this.videoStream = null;
        this.videoReady = false;
        sound.endRecording();
        const blob = new Blob(this.chunks, { type: recorder.mimeType || 'video/webm' });
        this.downloadBlob = blob.size ? blob : null;
        if (!this.downloadBlob) this.exportError = 'The replay recording was empty.';
        this.chunks = [];
        redrawPanel();
      };
      recorder.onerror = () => {
        this.exportError = 'The replay recording stopped unexpectedly.';
        this.stopExport();
      };
      recorder.start(250);
      redrawPanel();
    } catch {
      this.exporting = false;
      this.recorder = null;
      this.videoStream?.getTracks().forEach((track) => track.stop());
      this.videoStream = null;
      this.videoReady = false;
      sound.endRecording();
      this.exportError = 'The replay could not start recording in this browser.';
      redrawPanel();
    }
  }
  stopExport(): void {
    if (this.recorder?.state === 'recording') this.recorder.stop();
  }
  download(): void {
    if (!this.downloadBlob) return;
    const link = document.createElement('a'),
      url = URL.createObjectURL(this.downloadBlob);
    link.href = url;
    link.download = 'raxorinne-replay.webm';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  html(): string {
    return (
      '<div class="film">' +
      tool('exitFilm', 'close', 'Leave replay') +
      '<div class="strip"><button data-do="playFilm">' +
      (this.running ? 'Pause' : 'Play') +
      '</button><output id="replayClock">' +
      clock(this.at) +
      '</output><input type="range" aria-label="Replay time" id="seek" value="' +
      this.at +
      '" min="0" step=".01" max="' +
      this.duration +
      '"><button data-do="rateFilm">' +
      this.rate +
      '×</button><button data-do="viewFilm">' +
      ['Orbit', 'Front', 'Aerial', 'Chase'][this.angle] +
      '</button><button data-do="downloadFilm"' +
      (this.exporting || (!this.videoReady && !this.downloadBlob) ? ' disabled' : '') +
      '>' +
      (this.exporting
        ? 'Recording…'
        : this.downloadBlob
          ? 'Download replay'
          : this.videoReady
            ? 'Export video + audio'
            : 'Preparing video…') +
      '</button>' +
      (this.exportError ? '<small class="hint">' + this.exportError + '</small>' : '') +
      '</div></div>'
    );
  }
}
// eslint-disable-next-line prefer-const -- the start handler in ui.ts replaces this replay.
let film = new Replay();
function showReplay(): void {
  if (film.samples.length < 2) return;
  scene = 'replay';
  clearKeys();
  orbit = orbitHeight = 0;
  film.at = 0;
  film.running = true;
  film.resetAudio();
  film.prepareVideo();
  redrawPanel();
}
function filmButton(cmd: string): void {
  if (cmd === 'exitFilm') {
    if (film.exporting) film.stopExport();
    else film.releaseVideo();
    scene = 'results';
    orbit = orbitHeight = 0;
  }
  if (cmd === 'playFilm') {
    if (film.at >= film.duration) film.at = 0;
    film.running = !film.running;
  }
  if (cmd === 'rateFilm') film.rate = film.rate === 1 ? 2 : film.rate === 2 ? 0.5 : 1;
  if (cmd === 'viewFilm') film.angle = (film.angle + 1) % 4;
  if (cmd === 'downloadFilm') film.startExport();
  redrawPanel();
}
