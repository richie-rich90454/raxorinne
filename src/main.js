const originalHTML = '<!doctype html>\n' + document.documentElement.outerHTML;
let stamp = 0, menuTime = 0, avg = 1 / 60, frameCount = 0;
function fail(err) {
  const block = document.getElementById('error');
  block.hidden = false;
  block.textContent = 'Switchtide could not start. ' + (err.message || err);
  console.error(err)
}
function frame(now) {
  try {
    const real = stamp ? max(0, (now - stamp) * .001) : 0, dt = min(real, .14);
    stamp = now;
    menuTime += dt;
    pollPad();
    let I = getInput();
    if (scene === 'drive') {
      simBank += dt;
      const step = 1 / 120;
      while (simBank >= step && !game.done) {
        game.tick(step, I);
        if (!game.count) film.push(game);
        simBank -= step
      }
      if (game.done) finish()
    }
    sound.sync(game?.player, I);
    if (scene === 'replay')
      film.show(dt);
    else
      drawScene(menuTime, dt, I);
    if (real > 0 && real < 1) avg = avg * .91 + real * .09;
    if (++frameCount % 64 === 0 && cfg.quality === 1) {
      if (avg > .031)
        render.scale = max(.62, render.scale - .115);
      else if (avg < .019)
        render.scale = min(1, render.scale + .045)
    }
    requestAnimationFrame(frame)
  } catch (e) {
    fail(e)
  }
}
try {
  render = new Engine(document.getElementById('world'));
  buildCars();
  resetWorld();
  setupInput();
  setupUI();
  redrawPanel();
  sizeHud();
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (scene === 'drive') pause()
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload())
} catch (e) {
  fail(e)
}
