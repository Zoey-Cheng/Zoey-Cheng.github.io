/*
 * Bottom-right edge roaming tabby cat companion.
 * Calmly strolls along the bottom-right edge, pauses to sit, naps with gentle zZz,
 * and hops with a tiny MEOW! when clicked. Includes a header toggle button.
 */
(function () {
  if (document.getElementById('cat-stage')) return;

  var isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var toggleBtn = document.getElementById('cat-toggle');

  if (isTouchOnly) {
    if (toggleBtn) toggleBtn.style.display = 'none';
    return;
  }

  var scriptEl = document.currentScript;
  var spriteUrl = scriptEl && scriptEl.src
    ? new URL('../img/cat-sticker.webp', scriptEl.src).href
    : 'assets/img/cat-sticker.webp';

  var SIZE = 84;
  var TRACK_W = 240; // Patrol distance along bottom-right edge
  var POSES = {
    walk1: '0% 0%',
    walk2: '100% 0%',
    sit: '0% 100%',
    sleep: '100% 100%'
  };

  var stage = document.createElement('div');
  stage.id = 'cat-stage';
  stage.className = 'cat-stage';
  stage.setAttribute('aria-hidden', 'true');

  var isZh = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('zh') === 0;
  var pet = document.createElement('button');
  pet.type = 'button';
  pet.className = 'cat-pet';
  pet.setAttribute('aria-label', isZh ? '桃子' : 'Taozi');
  pet.title = isZh ? '桃子' : 'Taozi';

  var sprite = document.createElement('div');
  sprite.className = 'cat-pet__sprite';
  sprite.style.backgroundImage = 'url("' + spriteUrl + '")';

  var bubble = document.createElement('div');
  bubble.className = 'cat-pet__bubble';

  var zzz = document.createElement('div');
  zzz.className = 'cat-pet__zzz';
  zzz.innerHTML = '<span>z</span><span>z</span>';

  pet.appendChild(bubble);
  pet.appendChild(zzz);
  pet.appendChild(sprite);
  stage.appendChild(pet);
  document.body.appendChild(stage);

  var enabled = localStorage.getItem('cornerCat') !== 'off';
  var posX = 160; // 0..TRACK_W inside bottom-right strip
  var targetX = posX;
  var facing = -1; // 1 = right (native sprite), -1 = left
  var mode = 'sit'; // 'walk' | 'sit' | 'sleep' | 'hop'
  var currentPose = '';
  var walkPhase = 0;
  var strideDist = 0;
  var stateUntil = 0;
  var hopUntil = 0;
  var bubbleTimer = null;

  function setPose(name) {
    if (currentPose === name) return;
    currentPose = name;
    sprite.style.backgroundPosition = POSES[name] || POSES.sit;
    pet.classList.toggle('is-sleeping', name === 'sleep');
  }

  function showBubble(text, duration) {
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
    stage.style.display = enabled ? 'block' : 'none';
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      toggleBtn.classList.toggle('is-cat-off', !enabled);
    }
  }

  function startStroll() {
    var candidate = Math.random() * TRACK_W;
    if (Math.abs(candidate - posX) < 60) {
      candidate = posX > TRACK_W / 2 ? 8 + Math.random() * 64 : TRACK_W - 8 - Math.random() * 64;
    }
    targetX = Math.max(0, Math.min(TRACK_W, candidate));
    facing = targetX >= posX ? 1 : -1;
    mode = 'walk';
    strideDist = 0;
    setPose(walkPhase === 0 ? 'walk1' : 'walk2');
  }

  function pickNextState(now) {
    var r = Math.random();
    if (mode === 'walk') {
      if (r < 0.65) {
        mode = 'sit';
        setPose('sit');
        stateUntil = now + 2800 + Math.random() * 3200;
      } else {
        mode = 'sleep';
        setPose('sleep');
        stateUntil = now + 5500 + Math.random() * 4500;
      }
    } else if (mode === 'sleep') {
      mode = 'sit';
      setPose('sit');
      stateUntil = now + 1800 + Math.random() * 1800;
    } else {
      if (r < 0.75) {
        startStroll();
      } else {
        mode = 'sleep';
        setPose('sleep');
        stateUntil = now + 5000 + Math.random() * 4500;
      }
    }
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      enabled = !enabled;
      localStorage.setItem('cornerCat', enabled ? 'on' : 'off');
      syncToggleUI();
      if (enabled) showBubble('MEOW!', 850);
    });
  }

  pet.addEventListener('click', function () {
    showBubble('MEOW!', 950);
    if (reducedMotion) return;
    var now = performance.now();
    hopUntil = now + 280;
    mode = 'hop';
    setPose('walk1');
  });

  setPose('sit');
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, 0, 0)';
  sprite.style.transform = 'scaleX(' + facing + ')';

  if (reducedMotion) return;

  stateUntil = performance.now() + 1800;
  var lastTime = 0;

  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      var bobY = 0;
      var tilt = 0;
      var scaleY = 1;

      if (mode === 'hop') {
        if (now < hopUntil) {
          var p = 1 - (hopUntil - now) / 280;
          bobY = -Math.sin(p * Math.PI) * 11;
          scaleY = 1 + Math.sin(p * Math.PI) * 0.06;
          tilt = Math.sin(p * Math.PI * 2) * 5;
        } else {
          startStroll();
        }
      } else if (mode === 'walk') {
        var speed = 38; // calm, unhurried stroll (px/s)
        var step = speed * dt;
        var diff = targetX - posX;
        if (Math.abs(diff) <= step) {
          posX = targetX;
          pickNextState(now);
        } else {
          posX += Math.sign(diff) * step;
          strideDist += step;
          if (strideDist >= 16) {
            strideDist = 0;
            walkPhase = 1 - walkPhase;
            setPose(walkPhase === 0 ? 'walk1' : 'walk2');
          }
          bobY = -Math.abs(Math.sin((strideDist / 16) * Math.PI)) * 2.4;
        }
      } else if (mode === 'sleep') {
        scaleY = 1 + Math.sin(now / 700) * 0.028;
        if (now >= stateUntil) {
          pickNextState(now);
        }
      } else if (now >= stateUntil) {
        pickNextState(now);
      }

      pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, 0, 0)';
      sprite.style.transform = 'translateY(' + bobY.toFixed(1) + 'px) scaleX(' + facing + ') scaleY(' + scaleY.toFixed(3) + ') rotate(' + tilt.toFixed(1) + 'deg)';
    } else {
      lastTime = 0;
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
