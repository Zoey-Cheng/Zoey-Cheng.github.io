/*
 * Cat Cursor–inspired web companion modeled on the owner's tabby cat.
 * Smooth cursor following (move), paw-tap hop + MEOW! bubble (click),
 * scroll perk-up, shake wiggle, and sit/nap idle states with a header toggle.
 */
(function () {
  if (document.getElementById('cat-cursor')) return;

  var isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var toggleBtn = document.getElementById('cat-toggle');

  if (isTouchOnly || reducedMotion) {
    if (toggleBtn) toggleBtn.style.display = 'none';
    return;
  }

  var scriptEl = document.currentScript;
  var spriteUrl = scriptEl && scriptEl.src
    ? new URL('../img/cat-sticker.webp', scriptEl.src).href
    : 'assets/img/cat-sticker.webp';

  var SIZE = 56;
  var POSES = {
    walk1: '0% 0%',
    walk2: '100% 0%',
    sit: '0% 100%',
    sleep: '100% 100%'
  };

  var wrap = document.createElement('div');
  wrap.id = 'cat-cursor';
  wrap.className = 'cat-cursor';
  wrap.setAttribute('aria-hidden', 'true');

  var sprite = document.createElement('div');
  sprite.className = 'cat-cursor__sprite';
  sprite.style.backgroundImage = 'url("' + spriteUrl + '")';

  var bubble = document.createElement('div');
  bubble.className = 'cat-cursor__bubble';

  var zzz = document.createElement('div');
  zzz.className = 'cat-cursor__zzz';
  zzz.innerHTML = '<span>z</span><span>z</span>';

  wrap.appendChild(bubble);
  wrap.appendChild(zzz);
  wrap.appendChild(sprite);
  document.body.appendChild(wrap);

  var enabled = localStorage.getItem('cursorCat') !== 'off';
  var posX = Math.max(40, document.documentElement.clientWidth - 78);
  var posY = Math.max(90, window.innerHeight - 66);
  var mouseX = posX;
  var mouseY = posY;
  var hasMouse = false;
  var facing = -1; // 1 = right (native sprite), -1 = left

  var mode = 'sit'; // 'walk' | 'sit' | 'sleep' | 'hop'
  var currentPose = 'sit';
  var walkPhase = 0;
  var strideDist = 0;
  var lastMoveTime = performance.now();
  var hopUntil = 0;
  var shakeUntil = 0;
  var scrollKick = 0;
  var lastBubbleTime = 0;
  var bubbleTimer = null;
  var lastClickDir = 0;
  var shakeFlips = 0;
  var lastShakeFlipTime = 0;
  var prevMouseX = 0;

  function setPose(name) {
    if (currentPose === name) return;
    currentPose = name;
    sprite.style.backgroundPosition = POSES[name] || POSES.sit;
    wrap.classList.toggle('is-sleeping', name === 'sleep');
  }

  function showBubble(text, duration) {
    var now = performance.now();
    if (now - lastBubbleTime < 750 && text === 'MEOW!') return;
    lastBubbleTime = now;
    bubble.textContent = text;
    bubble.classList.remove('is-show');
    void bubble.offsetWidth;
    bubble.classList.add('is-show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      bubble.classList.remove('is-show');
    }, duration || 950);
  }

  function syncToggleUI() {
    wrap.style.display = enabled ? 'block' : 'none';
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
      if (enabled) showBubble('MEOW!', 900);
    });
  }

  document.addEventListener('mousemove', function (e) {
    var dx = e.clientX - prevMouseX;
    prevMouseX = e.clientX;
    mouseX = e.clientX;
    mouseY = e.clientY;
    hasMouse = true;
    lastMoveTime = performance.now();

    // Detect playful rapid horizontal shake
    if (Math.abs(dx) > 14) {
      var d = dx > 0 ? 1 : -1;
      if (lastClickDir !== 0 && d !== lastClickDir) {
        if (lastMoveTime - lastShakeFlipTime < 220) {
          shakeFlips += 1;
        } else {
          shakeFlips = 1;
        }
        lastShakeFlipTime = lastMoveTime;
        if (shakeFlips >= 4) {
          shakeFlips = 0;
          shakeUntil = lastMoveTime + 550;
          showBubble('?!', 750);
        }
      }
      lastClickDir = d;
    }
  }, { passive: true });

  document.addEventListener('mousedown', function (e) {
    if (!enabled) return;
    // Ignore clicking the cat toggle button itself
    if (toggleBtn && toggleBtn.contains(e.target)) return;
    var now = performance.now();
    lastMoveTime = now;
    hopUntil = now + 260;
    setPose('walk1');
    if (mode === 'sleep' || Math.random() < 0.45) {
      showBubble('MEOW!', 900);
    }
  }, { passive: true });

  window.addEventListener('scroll', function () {
    if (!enabled) return;
    scrollKick = 1;
    lastMoveTime = performance.now();
  }, { passive: true });

  window.addEventListener('resize', function () {
    var maxW = document.documentElement.clientWidth - 36;
    var maxH = window.innerHeight - 36;
    posX = Math.min(posX, maxW);
    posY = Math.min(posY, maxH);
  }, { passive: true });

  setPose('sit');
  syncToggleUI();

  var lastTime = 0;
  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      var vw = document.documentElement.clientWidth;
      var vh = window.innerHeight;

      // Rest offset beside cursor so it never covers the click point
      var offsetX = facing > 0 ? -30 : 30;
      var targetX = hasMouse ? mouseX + offsetX : posX;
      var targetY = hasMouse ? mouseY + 24 : posY;
      targetX = Math.max(34, Math.min(vw - 38, targetX));
      targetY = Math.max(66, Math.min(vh - 34, targetY));

      var dx = targetX - posX;
      var dy = targetY - posY;
      var dist = Math.hypot(dx, dy);

      var bobY = 0;
      var tilt = 0;
      var scaleY = 1;

      if (now < hopUntil) {
        mode = 'hop';
        var p = 1 - (hopUntil - now) / 260;
        bobY = -Math.sin(p * Math.PI) * 10;
        scaleY = 1 + Math.sin(p * Math.PI) * 0.07;
        setPose('walk1');
      } else if (dist > 10) {
        mode = 'walk';
        // Smooth follow with natural speed cap
        var follow = 1 - Math.exp(-7.5 * dt);
        var stepX = dx * follow;
        var stepY = dy * follow;
        var stepLen = Math.hypot(stepX, stepY);
        var maxStep = 340 * dt;
        if (stepLen > maxStep) {
          stepX = (stepX / stepLen) * maxStep;
          stepY = (stepY / stepLen) * maxStep;
          stepLen = maxStep;
        }
        posX += stepX;
        posY += stepY;

        if (Math.abs(dx) > 4) {
          facing = dx > 0 ? 1 : -1;
        }

        strideDist += stepLen;
        if (strideDist >= 18) {
          strideDist = 0;
          walkPhase = 1 - walkPhase;
        }
        setPose(walkPhase === 0 ? 'walk1' : 'walk2');
        bobY = -Math.abs(Math.sin(strideDist / 18 * Math.PI)) * 3.2;
        tilt = Math.max(-7, Math.min(7, (stepX / (dt * 60 || 1)) * 1.1));
      } else {
        var idleMs = now - lastMoveTime;
        if (idleMs > 5500) {
          mode = 'sleep';
          setPose('sleep');
          scaleY = 1 + Math.sin(now / 650) * 0.025;
        } else {
          mode = 'sit';
          setPose('sit');
        }
      }

      if (scrollKick > 0.02) {
        bobY -= scrollKick * 4;
        scrollKick *= Math.exp(-12 * dt);
      } else {
        scrollKick = 0;
      }

      if (now < shakeUntil) {
        tilt += Math.sin(now / 28) * 11;
      }

      wrap.style.transform = 'translate3d(' + Math.round(posX - SIZE / 2) + 'px, ' + Math.round(posY - SIZE / 2) + 'px, 0)';
      sprite.style.transform = 'translateY(' + bobY.toFixed(1) + 'px) scaleX(' + facing + ') scaleY(' + scaleY.toFixed(3) + ') rotate(' + (tilt * facing).toFixed(1) + 'deg)';
    } else {
      lastTime = 0;
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
