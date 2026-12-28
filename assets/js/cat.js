/*
 * Right-margin roaming tabby cat companion (Peach / 桃子).
 * Strolls calmly within the open right margin beside the main content on wide desktop viewports,
 * with smooth spring-physics stride, animated turns, lively idle stretches/glances,
 * cozy breathing naps, and playful hover/click reactions.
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
  pet.setAttribute('aria-label', isZh ? '桃子' : 'Peach');
  pet.title = isZh ? '桃子' : 'Peach';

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
  var catSize = 152;
  var maxX = 80;
  var maxY = 120;
  var posX = 36;
  var posY = 60;
  var startX = posX;
  var startY = posY;
  var targetX = posX;
  var targetY = posY;
  var walkDistTotal = 0;

  var targetFacing = -1; // 1 = right (native sprite), -1 = left
  var renderFacing = -1; // smoothly animated toward targetFacing for natural turns

  var mode = 'sit'; // 'walk' | 'sit' | 'stretch' | 'sleep' | 'hop'
  var currentPose = '';
  var walkPhase = 0;
  var strideDist = 0;
  var walkSpeed = 0; // smoothly ramps up/down for organic inertia
  var stateUntil = 0;
  var modeStart = 0;
  var nextGlanceAt = 0;
  var idleTilt = 0;
  var idleTiltTarget = 0;
  var hoverPulse = 0; // decaying spring bounce on hover
  var bubbleTimer = null;
  var clickCount = 0;

  var CLICK_LINES = isZh
    ? ['喵~', 'MEOW!', '呼噜呼噜~', '♡']
    : ['MEOW!', 'purr~', '♡', 'meow~'];

  function updateBounds(initial) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var mainEl = document.querySelector('.main-content') || document.querySelector('.container');
    var rightEdge = mainEl ? mainEl.getBoundingClientRect().right : Math.min(vw - 28, (vw + 1064) / 2);
    var gutterW = vw - rightEdge - 14;

    if (gutterW >= 156) {
      catSize = gutterW >= 190 ? 152 : 140;
      var stageW = Math.min(Math.max(gutterW - 4, catSize + 12), 270);
      var stageH = Math.round(Math.max(210, Math.min(vh * 0.31, 290)));
      var bottomPx = Math.round(Math.max(92, Math.min(vh * 0.14, 165)));
      var leftPx = Math.round(rightEdge + 8 + Math.max(0, (gutterW - stageW) * 0.18));

      stage.style.setProperty('--cat-size', catSize + 'px');
      stage.style.left = leftPx + 'px';
      stage.style.right = 'auto';
      stage.style.bottom = bottomPx + 'px';
      stage.style.width = stageW + 'px';
      stage.style.height = stageH + 'px';

      maxX = Math.max(0, stageW - catSize);
      maxY = Math.max(0, stageH - catSize);
    } else {
      catSize = 126;
      var fallbackW = Math.min(260, Math.max(catSize + 40, vw - 36));
      stage.style.setProperty('--cat-size', catSize + 'px');
      stage.style.left = 'auto';
      stage.style.right = '14px';
      stage.style.bottom = '8px';
      stage.style.width = fallbackW + 'px';
      stage.style.height = catSize + 'px';

      maxX = Math.max(0, fallbackW - catSize);
      maxY = 0;
    }

    if (initial) {
      posX = Math.round(maxX * 0.5);
      posY = Math.round(maxY * 0.58);
      targetX = posX;
      targetY = posY;
    } else {
      posX = Math.max(0, Math.min(maxX, posX));
      posY = Math.max(0, Math.min(maxY, posY));
      targetX = Math.max(0, Math.min(maxX, targetX));
      targetY = Math.max(0, Math.min(maxY, targetY));
    }
  }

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

  function enterSit(now, minMs, maxMs) {
    mode = 'sit';
    modeStart = now;
    setPose('sit');
    stateUntil = now + minMs + Math.random() * (maxMs - minMs);
    nextGlanceAt = now + 900 + Math.random() * 1400;
    idleTiltTarget = 0;
  }

  function startStroll(now) {
    var bestX = Math.random() * maxX;
    var bestY = Math.random() * maxY;
    var minDist = Math.min(72, Math.hypot(maxX, maxY) * 0.5);
    for (var i = 0; i < 8; i++) {
      var cx = Math.random() * maxX;
      var cy = Math.random() * maxY;
      if (Math.hypot(cx - posX, cy - posY) >= minDist) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }
    startX = posX;
    startY = posY;
    targetX = Math.max(0, Math.min(maxX, bestX));
    targetY = Math.max(0, Math.min(maxY, bestY));
    walkDistTotal = Math.hypot(targetX - startX, targetY - startY);
    if (Math.abs(targetX - posX) > 4) {
      targetFacing = targetX >= posX ? 1 : -1;
    }
    mode = 'walk';
    modeStart = now || performance.now();
    walkSpeed = 12;
    strideDist = 0;
    idleTiltTarget = 0;
    setPose(walkPhase === 0 ? 'walk1' : 'walk2');
  }

  function startStretch(now) {
    mode = 'stretch';
    modeStart = now;
    stateUntil = now + 850;
    setPose('sit');
  }

  function pickNextState(now) {
    var r = Math.random();
    if (mode === 'walk') {
      if (r < 0.65) {
        enterSit(now, 2400, 4800);
      } else {
        mode = 'sleep';
        modeStart = now;
        setPose('sleep');
        stateUntil = now + 5500 + Math.random() * 4500;
      }
    } else if (mode === 'sleep') {
      startStretch(now);
    } else if (mode === 'stretch') {
      if (r < 0.8) {
        startStroll(now);
      } else {
        enterSit(now, 1600, 2800);
      }
    } else {
      if (r < 0.68) {
        startStroll(now);
      } else if (r < 0.84) {
        startStretch(now);
      } else {
        mode = 'sleep';
        modeStart = now;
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
      if (enabled) showBubble(isZh ? '喵~' : 'MEOW!', 850);
    });
  }

  pet.addEventListener('mouseenter', function () {
    if (reducedMotion) return;
    hoverPulse = 1;
    if (mode === 'sleep') {
      showBubble(isZh ? '呼噜~' : 'purr~', 750);
    } else if (mode === 'sit') {
      idleTiltTarget = (Math.random() < 0.5 ? -1 : 1) * 4.5;
    }
  });

  pet.addEventListener('click', function () {
    var line = CLICK_LINES[clickCount % CLICK_LINES.length];
    clickCount++;
    showBubble(line, 950);
    if (reducedMotion) return;
    var now = performance.now();
    mode = 'hop';
    modeStart = now;
    stateUntil = now + 460;
    setPose('walk1');
  });

  window.addEventListener('resize', function () {
    updateBounds(false);
  });

  updateBounds(true);
  setPose('sit');
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
  sprite.style.transform = 'scaleX(' + renderFacing + ')';

  if (reducedMotion) return;

  enterSit(performance.now(), 1400, 2200);
  var lastTime = 0;

  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Smooth animated turn-around (avoids harsh 1-frame mirror snap)
      var turnRate = Math.min(1, dt * 14);
      renderFacing += (targetFacing - renderFacing) * turnRate;
      if (Math.abs(targetFacing - renderFacing) < 0.02) renderFacing = targetFacing;
      // Keep minimum non-zero width briefly while passing through 0 so sprite doesn't vanish
      var safeFacing = Math.abs(renderFacing) < 0.14 ? (renderFacing >= 0 ? 0.14 : -0.14) : renderFacing;

      // Smooth idle head tilt & decaying hover spring pulse
      idleTilt += (idleTiltTarget - idleTilt) * Math.min(1, dt * 7);
      if (hoverPulse > 0.005) {
        hoverPulse *= Math.pow(0.03, dt);
      } else {
        hoverPulse = 0;
      }

      var bobY = 0;
      var tilt = idleTilt;
      var scaleX = 1;
      var scaleY = 1;

      if (mode === 'hop') {
        var hp = Math.min(1, (now - modeStart) / 460);
        if (hp < 0.16) {
          // Anticipation squash before jump
          var sq = hp / 0.16;
          scaleX = 1 + sq * 0.10;
          scaleY = 1 - sq * 0.10;
        } else if (hp < 0.78) {
          // Springy mid-air arc with gentle joyful sway
          var air = (hp - 0.16) / 0.62;
          var arc = Math.sin(air * Math.PI);
          bobY = -arc * 22;
          scaleX = 1 - arc * 0.05;
          scaleY = 1 + arc * 0.07;
          tilt = Math.sin(air * Math.PI * 2) * 6.5;
          setPose(air < 0.5 ? 'walk2' : 'walk1');
        } else if (hp < 1) {
          // Soft cushioned landing squash
          var land = (hp - 0.78) / 0.22;
          var damp = Math.sin(land * Math.PI);
          scaleX = 1 + damp * 0.08;
          scaleY = 1 - damp * 0.08;
          setPose('sit');
        } else {
          startStroll(now);
        }
      } else if (mode === 'walk') {
        var dx = targetX - posX;
        var dy = targetY - posY;
        var dist = Math.hypot(dx, dy);

        // Ease-in acceleration & smooth ease-out deceleration near destination
        var maxSpd = 52;
        var desiredSpd = dist < 38 ? Math.max(16, maxSpd * (dist / 38)) : maxSpd;
        walkSpeed += (desiredSpd - walkSpeed) * Math.min(1, dt * 7);
        var step = walkSpeed * dt;

        if (dist <= step || dist < 0.8) {
          posX = targetX;
          posY = targetY;
          pickNextState(now);
        } else {
          posX += (dx / dist) * step;
          posY += (dy / dist) * step;
          strideDist += step;

          var strideLen = 20;
          if (strideDist >= strideLen) {
            strideDist -= strideLen;
            walkPhase = 1 - walkPhase;
            setPose(walkPhase === 0 ? 'walk1' : 'walk2');
          }

          // Expressive paw-step cycle: lift mid-stride, subtle squash on footfall, rhythmic gait rock
          var phase = strideDist / strideLen; // 0..1
          var lift = Math.sin(phase * Math.PI);
          bobY = -lift * 5.2;
          scaleY = 1 + (lift - 0.35) * 0.045;
          scaleX = 1 - (lift - 0.35) * 0.032;
          var swaySign = walkPhase === 0 ? 1 : -1;
          tilt = swaySign * Math.sin(phase * Math.PI) * 3.2;
        }
      } else if (mode === 'stretch') {
        // Cute cat stretch: crouch down softly, then stretch tall with a wiggle
        var sp = Math.min(1, (now - modeStart) / 850);
        if (sp < 0.35) {
          var s1 = Math.sin((sp / 0.35) * Math.PI * 0.5);
          scaleX = 1 + s1 * 0.07;
          scaleY = 1 - s1 * 0.07;
        } else if (sp < 0.82) {
          var s2 = Math.sin(((sp - 0.35) / 0.47) * Math.PI);
          scaleX = 1 - s2 * 0.055;
          scaleY = 1 + s2 * 0.085;
          tilt = Math.sin(((sp - 0.35) / 0.47) * Math.PI * 2) * 3.0;
        } else if (sp >= 1) {
          pickNextState(now);
        }
      } else if (mode === 'sleep') {
        // Deep cozy volume-conserving breathing wave
        var breath = Math.sin((now - modeStart) / 680);
        scaleY = 1 + breath * 0.038;
        scaleX = 1 - breath * 0.022;
        if (now >= stateUntil) {
          pickNextState(now);
        }
      } else {
        // Lively sitting idle: subtle breathing + periodic curious glances & head-cock tilts
        var sitBreath = Math.sin(now / 850);
        scaleY = 1 + sitBreath * 0.018;
        scaleX = 1 - sitBreath * 0.010;

        if (now >= nextGlanceAt) {
          nextGlanceAt = now + 1300 + Math.random() * 1900;
          var g = Math.random();
          if (g < 0.42) {
            targetFacing = -targetFacing; // curious look left/right
            idleTiltTarget = 0;
          } else if (g < 0.78) {
            idleTiltTarget = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2.5);
          } else {
            idleTiltTarget = 0;
          }
        }

        if (now >= stateUntil) {
          pickNextState(now);
        }
      }

      // Layer playful hover spring perk-up on top
      if (hoverPulse > 0) {
        var hBounce = Math.sin(hoverPulse * Math.PI * 2.5) * hoverPulse;
        bobY -= Math.max(0, hBounce) * 7;
        scaleY += hBounce * 0.05;
        scaleX -= hBounce * 0.035;
      }

      pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
      sprite.style.transform =
        'translateY(' + bobY.toFixed(1) + 'px) ' +
        'scaleX(' + (safeFacing * scaleX).toFixed(3) + ') ' +
        'scaleY(' + scaleY.toFixed(3) + ') ' +
        'rotate(' + tilt.toFixed(2) + 'deg)';
    } else {
      lastTime = 0;
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
