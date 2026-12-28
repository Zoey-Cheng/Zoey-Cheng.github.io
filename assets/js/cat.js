/*
 * Right-margin roaming tabby cat companion (Peach / 桃子).
 * 8-frame (4x2) animated sprite sheet:
 *   Row 0: 4-frame smooth continuous walk cycle (walk1..walk4)
 *   Row 1: sit1 (awake), sit2 (affectionate slow-blink), sleep1 (exhale), sleep2 (inhale + tail curl)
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
    ? new URL('../img/cat-sticker.webp?v=8f', scriptEl.src).href
    : 'assets/img/cat-sticker.webp?v=8f';

  // 4 columns x 2 rows (background-size: 400% 200%)
  var POSES = {
    walk1:  '0% 0%',
    walk2:  '33.3333% 0%',
    walk3:  '66.6667% 0%',
    walk4:  '100% 0%',
    sit1:   '0% 100%',
    sit2:   '33.3333% 100%',
    sleep1: '66.6667% 100%',
    sleep2: '100% 100%'
  };
  var WALK_FRAMES = ['walk1', 'walk2', 'walk3', 'walk4'];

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
  var targetX = posX;
  var targetY = posY;

  var targetFacing = -1; // 1 = right (native sprite), -1 = left
  var renderFacing = -1;

  var mode = 'sit'; // 'walk' | 'sit' | 'stretch' | 'sleep' | 'hop'
  var currentPose = '';
  var walkIdx = 0;
  var strideDist = 0;
  var walkSpeed = 0;
  var stateUntil = 0;
  var modeStart = 0;
  var nextGlanceAt = 0;
  var nextBlinkAt = 0;
  var blinkUntil = 0;
  var idleTilt = 0;
  var idleTiltTarget = 0;
  var hoverPulse = 0;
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
    sprite.style.backgroundPosition = POSES[name] || POSES.sit1;
    pet.classList.toggle('is-sleeping', name === 'sleep1' || name === 'sleep2');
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
    setPose('sit1');
    stateUntil = now + minMs + Math.random() * (maxMs - minMs);
    nextGlanceAt = now + 1100 + Math.random() * 1400;
    nextBlinkAt = now + 900 + Math.random() * 2000;
    blinkUntil = 0;
    idleTiltTarget = 0;
  }

  function startStroll(now) {
    var bestX = Math.random() * maxX;
    var bestY = Math.random() * maxY;
    var minDist = Math.min(76, Math.hypot(maxX, maxY) * 0.52);
    for (var i = 0; i < 8; i++) {
      var cx = Math.random() * maxX;
      var cy = Math.random() * maxY;
      if (Math.hypot(cx - posX, cy - posY) >= minDist) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }
    targetX = Math.max(0, Math.min(maxX, bestX));
    targetY = Math.max(0, Math.min(maxY, bestY));
    if (Math.abs(targetX - posX) > 4) {
      targetFacing = targetX >= posX ? 1 : -1;
    }
    mode = 'walk';
    modeStart = now || performance.now();
    walkSpeed = 14;
    strideDist = 0;
    idleTiltTarget = 0;
    setPose(WALK_FRAMES[walkIdx]);
  }

  function startStretch(now) {
    mode = 'stretch';
    modeStart = now;
    stateUntil = now + 900;
    setPose('sit2');
  }

  function pickNextState(now) {
    var r = Math.random();
    if (mode === 'walk') {
      if (r < 0.65) {
        enterSit(now, 2600, 5000);
      } else {
        mode = 'sleep';
        modeStart = now;
        setPose('sleep1');
        stateUntil = now + 6000 + Math.random() * 4500;
      }
    } else if (mode === 'sleep') {
      startStretch(now);
    } else if (mode === 'stretch') {
      if (r < 0.82) {
        startStroll(now);
      } else {
        enterSit(now, 1800, 3000);
      }
    } else {
      if (r < 0.68) {
        startStroll(now);
      } else if (r < 0.84) {
        startStretch(now);
      } else {
        mode = 'sleep';
        modeStart = now;
        setPose('sleep1');
        stateUntil = now + 5500 + Math.random() * 4500;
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
    var now = performance.now();
    hoverPulse = 1;
    if (mode === 'sleep') {
      showBubble(isZh ? '呼噜~' : 'purr~', 750);
    } else if (mode === 'sit') {
      // Affectionate slow-blink greeting on hover
      blinkUntil = now + 380;
      nextBlinkAt = now + 2600 + Math.random() * 2000;
      idleTiltTarget = (Math.random() < 0.5 ? -1 : 1) * 4;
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
    stateUntil = now + 480;
    setPose('walk2');
  });

  window.addEventListener('resize', function () {
    updateBounds(false);
  });

  updateBounds(true);
  setPose('sit1');
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
  sprite.style.transform = 'scaleX(' + renderFacing + ')';

  if (reducedMotion) return;

  enterSit(performance.now(), 1500, 2300);
  var lastTime = 0;

  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Smooth animated turn-around
      var turnRate = Math.min(1, dt * 14);
      renderFacing += (targetFacing - renderFacing) * turnRate;
      if (Math.abs(targetFacing - renderFacing) < 0.02) renderFacing = targetFacing;
      var safeFacing = Math.abs(renderFacing) < 0.14 ? (renderFacing >= 0 ? 0.14 : -0.14) : renderFacing;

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
        var hp = Math.min(1, (now - modeStart) / 480);
        if (hp < 0.16) {
          var sq = hp / 0.16;
          scaleX = 1 + sq * 0.09;
          scaleY = 1 - sq * 0.09;
          setPose('sit2');
        } else if (hp < 0.78) {
          var air = (hp - 0.16) / 0.62;
          var arc = Math.sin(air * Math.PI);
          bobY = -arc * 22;
          scaleX = 1 - arc * 0.04;
          scaleY = 1 + arc * 0.06;
          tilt = Math.sin(air * Math.PI * 2) * 5.5;
          setPose(air < 0.5 ? 'walk2' : 'walk3');
        } else if (hp < 1) {
          var land = (hp - 0.78) / 0.22;
          var damp = Math.sin(land * Math.PI);
          scaleX = 1 + damp * 0.07;
          scaleY = 1 - damp * 0.07;
          setPose('sit2');
        } else {
          startStroll(now);
        }
      } else if (mode === 'walk') {
        var dx = targetX - posX;
        var dy = targetY - posY;
        var dist = Math.hypot(dx, dy);

        // Smooth ease-in / ease-out cruising speed
        var maxSpd = 54;
        var desiredSpd = dist < 36 ? Math.max(18, maxSpd * (dist / 36)) : maxSpd;
        walkSpeed += (desiredSpd - walkSpeed) * Math.min(1, dt * 7.5);
        var step = walkSpeed * dt;

        if (dist <= step || dist < 0.8) {
          posX = targetX;
          posY = targetY;
          pickNextState(now);
        } else {
          posX += (dx / dist) * step;
          posY += (dy / dist) * step;
          strideDist += step;

          // Smooth 4-frame continuous walk cycle (~4.2 fps at cruise speed)
          var frameStep = 13;
          if (strideDist >= frameStep) {
            strideDist -= frameStep;
            walkIdx = (walkIdx + 1) % WALK_FRAMES.length;
            setPose(WALK_FRAMES[walkIdx]);
          }

          // Subtle natural gait bounce (gentle so 4-frame leg animation leads!)
          var cyclePhase = ((walkIdx % 2) + strideDist / frameStep) / 2; // 0..1 per step
          var lift = Math.sin(cyclePhase * Math.PI);
          bobY = -lift * 3.4;
          scaleY = 1 + (lift - 0.35) * 0.025;
          scaleX = 1 - (lift - 0.35) * 0.018;
          var swaySign = walkIdx < 2 ? 1 : -1;
          tilt = swaySign * Math.sin(cyclePhase * Math.PI) * 1.8;
        }
      } else if (mode === 'stretch') {
        // Content closed-eye stretch before getting up
        var sp = Math.min(1, (now - modeStart) / 900);
        setPose(sp < 0.82 ? 'sit2' : 'sit1');
        if (sp < 0.35) {
          var s1 = Math.sin((sp / 0.35) * Math.PI * 0.5);
          scaleX = 1 + s1 * 0.065;
          scaleY = 1 - s1 * 0.065;
        } else if (sp < 0.82) {
          var s2 = Math.sin(((sp - 0.35) / 0.47) * Math.PI);
          scaleX = 1 - s2 * 0.05;
          scaleY = 1 + s2 * 0.08;
          tilt = Math.sin(((sp - 0.35) / 0.47) * Math.PI * 2) * 2.6;
        } else if (sp >= 1) {
          pickNextState(now);
        }
      } else if (mode === 'sleep') {
        // Synced breathing wave + gentle tail-tip curl toggle (sleep1 <-> sleep2)
        var sleepCycle = ((now - modeStart) % 3000) / 3000; // 3s per full breath cycle
        var breath = Math.sin(sleepCycle * Math.PI * 2);
        scaleY = 1 + breath * 0.028;
        scaleX = 1 - breath * 0.015;
        setPose(sleepCycle > 0.45 && sleepCycle < 0.90 ? 'sleep2' : 'sleep1');
        if (now >= stateUntil) {
          pickNextState(now);
        }
      } else {
        // Lively sitting idle: subtle breathing + real slow-blinking + curious glances
        var sitBreath = Math.sin(now / 880);
        scaleY = 1 + sitBreath * 0.015;
        scaleX = 1 - sitBreath * 0.008;

        if (now < blinkUntil) {
          setPose('sit2');
        } else {
          setPose('sit1');
          if (now >= nextBlinkAt) {
            blinkUntil = now + 260 + Math.random() * 180;
            nextBlinkAt = now + 2400 + Math.random() * 2600;
          }
        }

        if (now >= nextGlanceAt) {
          nextGlanceAt = now + 1500 + Math.random() * 2000;
          var g = Math.random();
          if (g < 0.38) {
            targetFacing = -targetFacing;
            idleTiltTarget = 0;
          } else if (g < 0.74) {
            idleTiltTarget = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2.2);
          } else {
            idleTiltTarget = 0;
          }
        }

        if (now >= stateUntil) {
          pickNextState(now);
        }
      }

      if (hoverPulse > 0) {
        var hBounce = Math.sin(hoverPulse * Math.PI * 2.5) * hoverPulse;
        bobY -= Math.max(0, hBounce) * 6;
        scaleY += hBounce * 0.04;
        scaleX -= hBounce * 0.028;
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
