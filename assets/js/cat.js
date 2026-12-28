/*
 * Cursor-chasing pixel tabby cat (classic oneko 8-direction follower),
 * using the MIT-licensed silver tabby sprite sheet from https://github.com/0xdhrv/oneko.
 * Follows the cursor without blocking clicks; sits, scratches, yawns, and naps when idle.
 */
(function () {
  if (document.getElementById('oneko-cat')) return;

  var isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var toggleBtn = document.getElementById('cat-toggle');

  if (isTouchOnly || reducedMotion) {
    if (toggleBtn) toggleBtn.style.display = 'none';
    return;
  }

  var scriptEl = document.currentScript;
  var spriteUrl = scriptEl && scriptEl.src
    ? new URL('../img/cat-tabby.png', scriptEl.src).href
    : 'assets/img/cat-tabby.png';

  // Exact 8x4 sprite grid matching 0xdhrv/oneko defaultSpriteSets (32x32 native cells, scaled 1.25x -> 40x40px)
  var CELL = 40;
  var SPRITES = {
    idle: [[3, 3]],
    alert: [[7, 3]],
    scratchSelf: [[5, 0], [6, 0], [7, 0]],
    tired: [[3, 2]],
    sleep: [[2, 0], [2, 1]],
    N: [[1, 2], [1, 3]],
    NE: [[0, 2], [0, 3]],
    E: [[3, 0], [3, 1]],
    SE: [[5, 1], [5, 2]],
    S: [[6, 3], [7, 2]],
    SW: [[5, 3], [6, 1]],
    W: [[4, 2], [4, 3]],
    NW: [[1, 0], [1, 1]]
  };

  var neko = document.createElement('div');
  neko.id = 'oneko-cat';
  neko.className = 'oneko-cat';
  neko.setAttribute('aria-hidden', 'true');
  neko.style.backgroundImage = 'url("' + spriteUrl + '")';
  document.body.appendChild(neko);

  var enabled = localStorage.getItem('cursorCat') !== 'off';
  var posX = Math.max(40, window.innerWidth - 52);
  var posY = Math.max(80, window.innerHeight - 44);
  var mouseX = posX;
  var mouseY = posY;
  var hasMouseMoved = false;

  var frameCount = 0;
  var idleTime = 0;
  var idleAnim = null;
  var idleAnimFrame = 0;
  var lastFrameTime = 0;
  var SPEED = 11;

  function setSprite(name, frame) {
    var list = SPRITES[name] || SPRITES.idle;
    var pair = list[frame % list.length];
    neko.style.backgroundPosition = (-pair[0] * CELL) + 'px ' + (-pair[1] * CELL) + 'px';
  }

  function renderPos() {
    neko.style.transform = 'translate3d(' + Math.round(posX - CELL / 2) + 'px, ' + Math.round(posY - CELL / 2) + 'px, 0)';
  }

  function syncToggleUI() {
    neko.style.display = enabled ? 'block' : 'none';
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      toggleBtn.classList.toggle('is-cat-off', !enabled);
    }
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      enabled = !enabled;
      localStorage.setItem('cursorCat', enabled ? 'on' : 'off');
      syncToggleUI();
    });
  }

  document.addEventListener('mousemove', function (e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
    hasMouseMoved = true;
  }, { passive: true });

  document.addEventListener('mousedown', function () {
    if (!enabled) return;
    if (idleAnim === 'sleep' || idleAnim === 'scratchSelf') {
      idleAnim = null;
      idleAnimFrame = 0;
      idleTime = 0;
      setSprite('alert', 0);
    }
  }, { passive: true });

  window.addEventListener('resize', function () {
    posX = Math.min(posX, window.innerWidth - 24);
    posY = Math.min(posY, window.innerHeight - 24);
    renderPos();
  }, { passive: true });

  function handleIdle() {
    idleTime += 1;

    if (idleTime > 12 && Math.floor(Math.random() * 120) === 0 && idleAnim === null) {
      idleAnim = Math.random() < 0.55 ? 'sleep' : 'scratchSelf';
      idleAnimFrame = 0;
    }

    if (idleAnim === 'sleep') {
      if (idleAnimFrame < 6) {
        setSprite('tired', 0);
      } else {
        setSprite('sleep', Math.floor(idleAnimFrame / 4));
      }
      idleAnimFrame += 1;
      if (idleAnimFrame > 160) {
        idleAnim = null;
        idleAnimFrame = 0;
      }
      return;
    }

    if (idleAnim === 'scratchSelf') {
      setSprite('scratchSelf', idleAnimFrame);
      idleAnimFrame += 1;
      if (idleAnimFrame > 9) {
        idleAnim = null;
        idleAnimFrame = 0;
      }
      return;
    }

    setSprite('idle', 0);
  }

  function step() {
    frameCount += 1;

    // Rest slightly offset beside cursor so it never sits directly under the click tip
    var targetX = hasMouseMoved ? mouseX + 22 : posX;
    var targetY = hasMouseMoved ? mouseY + 22 : posY;
    var diffX = posX - targetX;
    var diffY = posY - targetY;
    var dist = Math.sqrt(diffX * diffX + diffY * diffY);

    if (dist < SPEED || dist < 34) {
      handleIdle();
      return;
    }

    idleAnim = null;
    idleAnimFrame = 0;

    if (idleTime > 1) {
      setSprite('alert', 0);
      idleTime = Math.min(idleTime, 6);
      idleTime -= 1;
      return;
    }

    var dir = '';
    dir += diffY / dist > 0.5 ? 'N' : '';
    dir += diffY / dist < -0.5 ? 'S' : '';
    dir += diffX / dist > 0.5 ? 'W' : '';
    dir += diffX / dist < -0.5 ? 'E' : '';
    setSprite(dir || 'E', frameCount);

    posX -= (diffX / dist) * SPEED;
    posY -= (diffY / dist) * SPEED;
    posX = Math.min(Math.max(20, posX), window.innerWidth - 20);
    posY = Math.min(Math.max(20, posY), window.innerHeight - 20);
    renderPos();
  }

  setSprite('idle', 0);
  renderPos();
  syncToggleUI();

  function loop(now) {
    if (enabled && !document.hidden) {
      if (!lastFrameTime || now - lastFrameTime >= 100) {
        lastFrameTime = now;
        step();
      }
    }
    window.requestAnimationFrame(loop);
  }

  window.requestAnimationFrame(loop);
})();
