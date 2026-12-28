/*
 * Bottom-right roaming pixel tabby cat using the MIT-licensed oneko sprite sheet
 * (silver tabby skin from https://github.com/0xdhrv/oneko).
 */
(function () {
  if (document.getElementById('cat-widget')) return;

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var scriptEl = document.currentScript;
  var spriteUrl = scriptEl && scriptEl.src
    ? new URL('../img/cat-tabby.png', scriptEl.src).href
    : 'assets/img/cat-tabby.png';

  // Standard oneko 8x4 sprite grid (32x32 native cells, rendered crisp at 48x48 = 1.5x)
  var CELL = 48;
  var SPRITES = {
    idle: [[7, 0]],
    alert: [[7, 3]],
    scratchSelf: [[5, 0], [6, 0]],
    tired: [[3, 2]],
    sleep: [[2, 0], [2, 1]],
    E: [[3, 0], [3, 1]],
    W: [[4, 2], [4, 3]]
  };

  var stage = document.createElement('div');
  stage.id = 'cat-widget';
  stage.className = 'cat-stage';
  stage.setAttribute('aria-hidden', 'true');

  var pet = document.createElement('button');
  pet.type = 'button';
  pet.className = 'cat-pet';
  pet.setAttribute('aria-label', 'My tabby cat');
  pet.title = 'Meow';
  pet.style.backgroundImage = 'url("' + spriteUrl + '")';

  stage.appendChild(pet);
  document.body.appendChild(stage);

  var TRACK_WIDTH = 192;
  var posX = 128;
  var targetX = posX;
  var dir = -1;
  var state = 'idle'; // 'walk' | 'idle' | 'scratchSelf' | 'tired' | 'sleep' | 'alert'
  var frame = 0;
  var stateUntil = 0;
  var lastTick = 0;
  var animTimer = 0;

  function setSprite(name, idx) {
    var list = SPRITES[name] || SPRITES.idle;
    var pair = list[idx % list.length];
    pet.style.backgroundPosition = (-pair[0] * CELL) + 'px ' + (-pair[1] * CELL) + 'px';
  }

  function renderPos() {
    pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, 0, 0)';
  }

  function startWalk() {
    var candidate = Math.random() * TRACK_WIDTH;
    if (Math.abs(candidate - posX) < 48) {
      candidate = posX > TRACK_WIDTH / 2 ? 12 + Math.random() * 48 : TRACK_WIDTH - 12 - Math.random() * 48;
    }
    targetX = Math.max(0, Math.min(TRACK_WIDTH, candidate));
    dir = targetX >= posX ? 1 : -1;
    state = 'walk';
    frame = 0;
    animTimer = 0;
    setSprite(dir > 0 ? 'E' : 'W', 0);
  }

  function pickNextState(now) {
    var r = Math.random();
    if (state === 'walk') {
      if (r < 0.45) {
        state = 'idle';
        stateUntil = now + 2200 + Math.random() * 2200;
        setSprite('idle', 0);
      } else if (r < 0.72) {
        state = 'scratchSelf';
        stateUntil = now + 1800 + Math.random() * 1200;
        frame = 0;
        setSprite('scratchSelf', 0);
      } else {
        state = 'tired';
        stateUntil = now + 900;
        setSprite('tired', 0);
      }
    } else if (state === 'tired') {
      state = 'sleep';
      stateUntil = now + 4800 + Math.random() * 4000;
      frame = 0;
      setSprite('sleep', 0);
    } else if (state === 'sleep' || state === 'scratchSelf') {
      state = 'idle';
      stateUntil = now + 1400 + Math.random() * 1400;
      setSprite('idle', 0);
    } else if (state === 'alert') {
      startWalk();
    } else {
      // From idle
      if (r < 0.72) {
        startWalk();
      } else if (r < 0.88) {
        state = 'scratchSelf';
        stateUntil = now + 1800;
        frame = 0;
        setSprite('scratchSelf', 0);
      } else {
        state = 'tired';
        stateUntil = now + 900;
        setSprite('tired', 0);
      }
    }
  }

  pet.addEventListener('click', function () {
    if (reducedMotion) return;
    state = 'alert';
    stateUntil = performance.now() + 450;
    setSprite('alert', 0);
  });

  setSprite('idle', 0);
  renderPos();

  if (reducedMotion) return;

  stateUntil = performance.now() + 1400;

  function tick(now) {
    if (!document.hidden) {
      if (!lastTick) lastTick = now;
      var dt = Math.min((now - lastTick) / 1000, 0.1);
      lastTick = now;
      animTimer += dt * 1000;

      if (state === 'walk') {
        var speed = 40;
        var step = speed * dt;
        var diff = targetX - posX;
        if (Math.abs(diff) <= step) {
          posX = targetX;
          renderPos();
          pickNextState(now);
        } else {
          posX += Math.sign(diff) * step;
          renderPos();
          if (animTimer >= 165) {
            animTimer = 0;
            frame += 1;
            setSprite(dir > 0 ? 'E' : 'W', frame);
          }
        }
      } else {
        var frameInterval = state === 'sleep' ? 520 : 220;
        if ((state === 'sleep' || state === 'scratchSelf') && animTimer >= frameInterval) {
          animTimer = 0;
          frame += 1;
          setSprite(state, frame);
        }
        if (now >= stateUntil) {
          pickNextState(now);
        }
      }
    } else {
      lastTick = 0;
    }
    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
