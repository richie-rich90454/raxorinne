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
    sound.sync(game?.player, I);
    if (scene === 'replay') film.show(dt);
    else drawScene(menuTime, dt, I);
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
      value: () => ({
        scene,
        player: game
          ? {
              s: game.player.s,
              v: game.player.v,
              gear: game.player.gear,
              yaw: game.player.yaw,
              roll: game.player.roll,
            }
          : null,
      }),
    });
  }
} catch (e: unknown) {
  fail(e);
}
