const originalHTML = '<!doctype html>\n' + document.documentElement.outerHTML;
let stamp = 0,
  menuTime = 0,
  avg = 1 / 60,
  frameCount = 0;
function fail(err: unknown): void {
  const block = document.getElementById('error') as HTMLDivElement;
  const detail =
    err !== null && typeof err === 'object' && 'message' in err
      ? String(err.message || err)
      : String(err);
  block.hidden = false;
  block.textContent = 'Raxorinne could not start. ' + detail;
  console.error(err);
}
function frame(now: number): void {
  try {
    const real = stamp ? max(0, (now - stamp) * 0.001) : 0,
      dt = min(real, 0.14);
    stamp = now;
    menuTime += dt;
    pollPad();
    const I: InputState = getInput();
    const race = game;
    if (scene === 'drive' && race) {
      simBank += dt;
      const step = 1 / 120;
      while (simBank >= step && !race.done) {
        race.tick(step, I);
        if (!race.count) film.push(race);
        simBank -= step;
      }
      if (race.done) finish();
    }
    if (scene === 'replay') {
      film.show(dt);
      const replayCar = film.sample(film.at)[0];
      sound.sync(replayCar, { gas: replayCar ? clamp(abs(replayCar.v) / 28) : 0 });
    } else {
      sound.sync(game?.player, I);
      drawScene(menuTime, dt, I);
    }
    if (real > 0 && real < 1) avg = avg * 0.91 + real * 0.09;
    if (++frameCount % 64 === 0 && cfg.quality === 1) {
      if (avg > 0.031) render.scale = max(0.62, render.scale - 0.115);
      else if (avg < 0.019) render.scale = min(1, render.scale + 0.045);
    }
    requestAnimationFrame(frame);
  } catch (e: unknown) {
    fail(e);
  }
}
try {
  const worldCanvas = document.getElementById('world');
  if (!(worldCanvas instanceof HTMLCanvasElement)) throw new Error('The racing canvas is missing.');
  render = new Engine(worldCanvas);
  buildCars();
  resetWorld();
  setupInput();
  setupUI();
  redrawPanel();
  sizeHud();
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (scene === 'drive') pause();
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  if (new URLSearchParams(location.search).has('e2e')) {
    Object.defineProperty(window, '__raxorinneE2E', {
      value: () => {
        const player = game?.player;
        return {
          scene,
          mode: cfg.mode,
          course: cfg.course,
          rain: cfg.rain,
          car: cfg.car,
          elapsed: game?.elapsed ?? 0,
          count: game?.count ?? 0,
          done: game?.done ?? false,
          impact: game?.impact ?? 0,
          points: game?.points ?? 0,
          rank: game?.rank ?? 8,
          aiContacts: game?.aiContactCount ?? 0,
          lastAiContact: game?.lastAiContact ?? null,
          finishStandings: game?.finishStandings ?? [],
          trafficCount: game?.traffic.length ?? 0,
          camera: cfg.camera,
          combo: game?.combo ?? 0,
          player: player
            ? {
                s: player.s,
                x: player.x,
                v: player.v,
                lat: player.lat,
                yaw: player.yaw,
                yawRate: player.yawRate,
                steer: player.steer,
                drift: player.drift,
                spin: player.spin,
                roll: player.roll,
                pitch: player.pitch,
                heave: player.heave,
                heaveVelocity: player.heaveVelocity,
                accelerationLong: player.accelerationLong,
                accelerationLat: player.accelerationLat,
                engineRpm: player.engineRpm,
                gear: player.gear,
                braking: player.braking,
                boosting: player.boosting,
                charge: player.charge,
                pendingGear: player.pendingGear,
                collisionCooldown: player.collisionCooldown,
                hit: player.hit,
                wheels: player.wheels.map((wheel) => ({ ...wheel })),
                damage: { ...player.damage },
              }
            : null,
          traffic: game?.traffic.map((driver) => ({
            id: driver.id,
            s: driver.s,
            x: driver.x,
            goal: driver.goal,
            v: driver.v,
            lat: driver.lat,
            yaw: driver.yaw,
            gear: driver.gear,
            hit: driver.hit,
            touched: driver.touched ?? false,
          })),
          replay: {
            at: film.at,
            duration: film.duration,
            running: film.running,
            samples: film.samples.length,
            videoReady: film.isVideoReady(),
            exporting: film.exporting,
            downloadReady: Boolean(film.downloadBlob),
            exportError: film.exportError,
            exportMime: film.exportMime,
            audioTracks: film.audioTracks,
            downloadBytes: film.downloadBlob?.size ?? 0,
          },
          finishRace: () => finish(),
        };
      },
    });
  }
} catch (e: unknown) {
  fail(e);
}
