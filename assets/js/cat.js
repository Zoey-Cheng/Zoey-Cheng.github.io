/*
 * Right-margin animated tabby cat companion (Peach / 桃子).
 * 12-frame (4x3) aligned hand-drawn sprite sheet:
 *   Row 0: 4-frame smooth continuous walk cycle (walk1..walk4)
 *   Row 1: sit1 (awake), sit2 (affectionate slow-blink), sleep1 (exhale), sleep2 (inhale + tail curl)
 *   Row 2: stretch (bow stretch), groom (licking paw), sit_curious (head-tilt + tail flick), dragged (dangling!)
 *
 * Behavior:
 * - Naps peacefully by default in the open right margin (zero distraction while reading).
 * - Click to wake/interact: wakes with a big stretch, lounges with slow-blinks / curious head-tilts /
 *   paw-grooming, hops playfully, or takes a leisurely 4-frame stroll, then returns to sleep after ~15s.
 * - Grab and drag Peach anywhere on the viewport (switches to adorable dangling pose & lands at new spot).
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
    ? new URL('../img/cat-sticker.webp?v=12f', scriptEl.src).href
    : 'assets/img/cat-sticker.webp?v=12f';

  // 4 columns x 3 rows (background-size: 400% 300%)
  var POSES = {
    walk1:       '0% 0%',
    walk2:       '33.3333% 0%',
    walk3:       '66.6667% 0%',
    walk4:       '100% 0%',
    sit1:        '0% 50%',
    sit2:        '33.3333% 50%',
    sleep1:      '66.6667% 50%',
    sleep2:      '100% 50%',
    stretch:     '0% 100%',
    groom:       '33.3333% 100%',
    sit_curious: '66.6667% 100%',
    dragged:     '100% 100%'
  };
  var WALK_FRAMES = ['walk1', 'walk2', 'walk3', 'walk4'];

  var stage = document.createElement('div');
  stage.id = 'cat-stage';
  stage.className = 'cat-stage';
  stage.setAttribute('aria-hidden', 'true');

  var isZh = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('zh') === 0;
  var pet = document.createElement('button');
  pet.type = 'button';
  pet.className = 'cat-pet is-sleeping';
  pet.setAttribute('aria-label', isZh ? '桃子（点击互动，按住可拖动）' : 'Peach (click to play, drag to move)');
  pet.title = isZh ? '桃子 · 点击互动 / 拖动换位' : 'Peach · click to play / drag to move';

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
  var posX = 0;
  var posY = 0;
  var homeX = 0;
  var homeY = 0;
  var userMoved = false;
  var targetX = 0;
  var targetY = 0;

  var targetFacing = -1; // 1 = right (native sprite), -1 = left
  var renderFacing = -1;

  // Modes: 'sleep' (default!), 'stretch', 'sit', 'groom', 'walk', 'hop', 'drag', 'land'
  var mode = 'sleep';
  var afterStretch = 'sit';
  var currentPose = '';
  var modeStart = 0;
  var modeEnd = 0;
  var awakeUntil = 0;
  var walkIdx = 0;
  var strideDist = 0;
  var walkSpeed = 0;
  var nextIdleBeatAt = 0;
  var sitSubPose = 'sit1';
  var sitSubUntil = 0;
  var hoverPulse = 0;
  var bubbleTimer = null;
  var clickCount = 0;
  var lastSleepHoverAt = 0;

  // Dragging state
  var pointerDown = false;
  var dragging = false;
  var dragPointerId = null;
  var downClientX = 0;
  var downClientY = 0;
  var grabOffsetX = 0;
  var grabOffsetY = 0;
  var dragVx = 0;
  var dragTilt = 0;
  var lastDragX = 0;
  var lastDragTime = 0;

  var WAKE_LINES = isZh
    ? ['伸个懒腰~', '喵~', '呼噜~', '♡']
    : ['big stretch~', 'MEOW!', 'purr~', '♡'];
  var CLICK_LINES = isZh
    ? ['喵~', '呼噜呼噜~', '洗把脸~', '♡']
    : ['MEOW!', 'purr~', 'groom~', '♡'];

  function clampPos(x, y) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    return {
      x: Math.max(-8, Math.min(vw - catSize + 8, x)),
      y: Math.max(56, Math.min(vh - catSize + 4, y))
    };
  }

  function computeDefaultHome() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var mainEl = document.querySelector('.main-content') || document.querySelector('.container');
    var rightEdge = mainEl ? mainEl.getBoundingClientRect().right : Math.min(vw - 28, (vw + 1064) / 2);
    var gutterW = vw - rightEdge - 14;

    if (gutterW >= 156) {
      catSize = gutterW >= 190 ? 152 : 140;
      pet.style.setProperty('--cat-size', catSize + 'px');
      var x = rightEdge + 8 + Math.max(0, (gutterW - catSize) * 0.42);
      var y = vh - Math.round(Math.max(106, Math.min(vh * 0.16, 175))) - catSize;
      return clampPos(x, y);
    }
    catSize = 126;
    pet.style.setProperty('--cat-size', catSize + 'px');
    return clampPos(vw - catSize - 14, vh - catSize - 8);
  }

  function syncBounds(initial) {
    if (initial || !userMoved) {
      var def = computeDefaultHome();
      homeX = def.x;
      homeY = def.y;
      if (initial) {
        posX = homeX;
        posY = homeY;
        targetX = posX;
        targetY = posY;
      } else {
        var c = clampPos(posX, posY);
        posX = c.x;
        posY = c.y;
      }
    } else {
      var cl = clampPos(posX, posY);
      posX = cl.x;
      posY = cl.y;
      var ch = clampPos(homeX, homeY);
      homeX = ch.x;
      homeY = ch.y;
    }
  }

  function setPose(name) {
    if (currentPose === name) return;
    currentPose = name;
    sprite.style.backgroundPosition = POSES[name] || POSES.sleep1;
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
    }, duration || 1000);
  }

  function syncToggleUI() {
    stage.style.display = enabled ? 'block' : 'none';
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      toggleBtn.classList.toggle('is-cat-off', !enabled);
    }
  }

  function enterSleep(now) {
    mode = 'sleep';
    modeStart = now;
    setPose('sleep1');
  }

  function enterStretch(now, nextAction) {
    mode = 'stretch';
    modeStart = now;
    modeEnd = now + 1450;
    afterStretch = nextAction || 'sit';
    setPose('stretch');
  }

  function enterGroom(now) {
    mode = 'groom';
    modeStart = now;
    modeEnd = now + 2100;
    setPose('groom');
  }

  function enterSit(now, initialPose, holdMs) {
    mode = 'sit';
    modeStart = now;
    sitSubPose = initialPose || 'sit1';
    sitSubUntil = initialPose && initialPose !== 'sit1' ? now + (holdMs || 1200) : 0;
    nextIdleBeatAt = now + 1700 + Math.random() * 2000;
    setPose(sitSubPose);
  }

  function startStroll(now) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var mainEl = document.querySelector('.main-content') || document.querySelector('.container');
    var rightEdge = mainEl ? mainEl.getBoundingClientRect().right : vw - 220;

    var minX, maxX, minY, maxY;
    if (!userMoved && vw - rightEdge - 14 >= 156) {
      minX = rightEdge + 6;
      maxX = Math.min(vw - catSize - 6, rightEdge + 110);
      minY = Math.max(84, homeY - 70);
      maxY = Math.min(vh - catSize - 24, homeY + 60);
    } else {
      minX = Math.max(0, homeX - 95);
      maxX = Math.min(vw - catSize, homeX + 95);
      minY = Math.max(64, homeY - 65);
      maxY = Math.min(vh - catSize - 8, homeY + 65);
    }
    if (maxX < minX) maxX = minX;
    if (maxY < minY) maxY = minY;

    var bestX = minX + Math.random() * (maxX - minX);
    var bestY = minY + Math.random() * (maxY - minY);
    for (var i = 0; i < 8; i++) {
      var cx = minX + Math.random() * (maxX - minX);
      var cy = minY + Math.random() * (maxY - minY);
      if (Math.hypot(cx - posX, cy - posY) >= 48) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }
    var cl = clampPos(bestX, bestY);
    targetX = cl.x;
    targetY = cl.y;
    if (Math.abs(targetX - posX) > 6) {
      targetFacing = targetX >= posX ? 1 : -1;
    }
    mode = 'walk';
    modeStart = now;
    walkSpeed = 12;
    strideDist = 0;
    setPose(WALK_FRAMES[walkIdx]);
  }

  function handleClick(now) {
    awakeUntil = now + 15000;
    clickCount++;
    if (mode === 'sleep') {
      showBubble(WAKE_LINES[(clickCount - 1) % WAKE_LINES.length], 1100);
      if (reducedMotion) {
        enterSit(now, 'sit_curious', 3000);
        return;
      }
      // Wake up with a big bow stretch, then alternate between curious sitting & leisurely stroll
      enterStretch(now, clickCount % 2 === 1 ? 'walk' : 'sit');
    } else if (mode === 'sit') {
      var pick = clickCount % 3;
      if (pick === 0) {
        showBubble(CLICK_LINES[0], 1000);
        startStroll(now);
      } else if (pick === 1) {
        showBubble(CLICK_LINES[2], 1050);
        enterGroom(now);
      } else {
        showBubble(CLICK_LINES[3], 950);
        mode = 'hop';
        modeStart = now;
        setPose('walk2');
      }
    } else if (mode === 'walk') {
      showBubble(CLICK_LINES[1], 950);
      enterSit(now, 'sit_curious', 1500);
    } else if (mode === 'groom' || mode === 'stretch') {
      showBubble(CLICK_LINES[0], 950);
      startStroll(now);
    }
  }

  // Pointer drag + click handling
  pet.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    pointerDown = true;
    dragging = false;
    dragPointerId = e.pointerId;
    downClientX = e.clientX;
    downClientY = e.clientY;
    grabOffsetX = e.clientX - posX;
    grabOffsetY = e.clientY - posY;
    lastDragX = e.clientX;
    lastDragTime = performance.now();
    dragVx = 0;
    try { pet.setPointerCapture(e.pointerId); } catch (_) {}
  });

  pet.addEventListener('pointermove', function (e) {
    if (!pointerDown || e.pointerId !== dragPointerId) return;
    var now = performance.now();
    if (!dragging && Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 6) {
      dragging = true;
      mode = 'drag';
      modeStart = now;
      pet.classList.add('is-dragging');
      setPose('dragged');
      showBubble(isZh ? '喵?!' : 'meow?!', 950);
    }
    if (dragging) {
      var dt = Math.max(0.008, (now - lastDragTime) / 1000);
      var vx = (e.clientX - lastDragX) / dt;
      dragVx = dragVx * 0.65 + vx * 0.35;
      lastDragX = e.clientX;
      lastDragTime = now;

      var cl = clampPos(e.clientX - grabOffsetX, e.clientY - grabOffsetY);
      posX = cl.x;
      posY = cl.y;
    }
  });

  function finishPointer(e) {
    if (!pointerDown || e.pointerId !== dragPointerId) return;
    pointerDown = false;
    try { pet.releasePointerCapture(e.pointerId); } catch (_) {}
    var now = performance.now();
    if (dragging) {
      dragging = false;
      pet.classList.remove('is-dragging');
      userMoved = true;
      homeX = posX;
      homeY = posY;
      awakeUntil = now + 11000;
      mode = 'land';
      modeStart = now;
      setPose('sit_curious');
    } else {
      handleClick(now);
    }
  }

  pet.addEventListener('pointerup', finishPointer);
  pet.addEventListener('pointercancel', finishPointer);

  pet.addEventListener('mouseenter', function () {
    var now = performance.now();
    hoverPulse = 1;
    if (mode === 'sleep' && now - lastSleepHoverAt > 4500) {
      lastSleepHoverAt = now;
      showBubble(isZh ? '呼噜~' : 'purr~', 850);
    } else if (mode === 'sit') {
      // Affectionate slow-blink greeting on hover
      sitSubPose = 'sit2';
      sitSubUntil = now + 450;
      nextIdleBeatAt = now + 2600 + Math.random() * 2200;
    }
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      enabled = !enabled;
      localStorage.setItem('cornerCat', enabled ? 'on' : 'off');
      syncToggleUI();
      if (enabled) showBubble(isZh ? '呼噜~' : 'purr~', 850);
    });
  }

  window.addEventListener('resize', function () {
    syncBounds(false);
  });

  syncBounds(true);
  enterSleep(performance.now());
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
  sprite.style.transform = 'scaleX(' + renderFacing + ')';

  if (reducedMotion) return;

  var lastTime = 0;

  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      renderFacing += (targetFacing - renderFacing) * Math.min(1, dt * 12);
      if (Math.abs(targetFacing - renderFacing) < 0.02) renderFacing = targetFacing;
      var safeFacing = Math.abs(renderFacing) < 0.14 ? (renderFacing >= 0 ? 0.14 : -0.14) : renderFacing;

      if (hoverPulse > 0.005) {
        hoverPulse *= Math.pow(0.05, dt);
      } else {
        hoverPulse = 0;
      }

      var bobY = 0;
      var tilt = 0;
      var scaleX = 1;
      var scaleY = 1;

      if (mode === 'drag') {
        // Adorable dangling lifted-cat pose with smooth pendulum inertia!
        dragVx *= Math.pow(0.06, dt);
        var tiltTarget = Math.max(-18, Math.min(18, -dragVx / 48));
        dragTilt += (tiltTarget - dragTilt) * Math.min(1, dt * 14);
        bobY = -4 + Math.sin(now / 190) * 2.2;
        tilt = dragTilt;
        setPose('dragged');
      } else if (mode === 'land') {
        var lp = Math.min(1, (now - modeStart) / 360);
        var damp = Math.sin(lp * Math.PI);
        scaleX = 1 + damp * 0.08;
        scaleY = 1 - damp * 0.08;
        if (lp >= 1) enterSit(now, 'sit_curious', 1800);
      } else if (mode === 'stretch') {
        // Real bow-stretch pose with subtle satisfying elongation curve
        var sp = Math.min(1, (now - modeStart) / 1450);
        var env = Math.sin(sp * Math.PI);
        scaleX = 1 + env * 0.055;
        scaleY = 1 - env * 0.03;
        setPose('stretch');
        if (sp >= 1) {
          if (afterStretch === 'walk') startStroll(now);
          else enterSit(now, 'sit_curious', 1600);
        }
      } else if (mode === 'groom') {
        // Cozy paw-licking with gentle rhythmic licking bob
        var gp = Math.min(1, (now - modeStart) / 2100);
        var lick = Math.sin((now - modeStart) / 150);
        scaleY = 1 + lick * 0.018;
        tilt = lick * 1.6;
        setPose('groom');
        if (gp >= 1) enterSit(now, 'sit2', 420);
      } else if (mode === 'hop') {
        var hp = Math.min(1, (now - modeStart) / 480);
        if (hp < 0.18) {
          var sq = hp / 0.18;
          scaleX = 1 + sq * 0.08;
          scaleY = 1 - sq * 0.08;
          setPose('sit2');
        } else if (hp < 0.78) {
          var air = (hp - 0.18) / 0.60;
          var arc = Math.sin(air * Math.PI);
          bobY = -arc * 22;
          scaleX = 1 - arc * 0.04;
          scaleY = 1 + arc * 0.06;
          tilt = Math.sin(air * Math.PI * 2) * 5;
          setPose(air < 0.5 ? 'walk2' : 'walk3');
        } else if (hp < 1) {
          var ld = (hp - 0.78) / 0.22;
          var dm = Math.sin(ld * Math.PI);
          scaleX = 1 + dm * 0.07;
          scaleY = 1 - dm * 0.07;
          setPose('sit_curious');
        } else {
          enterSit(now, 'sit_curious', 1400);
        }
      } else if (mode === 'walk') {
        var dx = targetX - posX;
        var dy = targetY - posY;
        var dist = Math.hypot(dx, dy);

        var maxSpd = 38;
        var desiredSpd = dist < 34 ? Math.max(14, maxSpd * (dist / 34)) : maxSpd;
        walkSpeed += (desiredSpd - walkSpeed) * Math.min(1, dt * 6);
        var step = walkSpeed * dt;

        if (dist <= step || dist < 0.8) {
          posX = targetX;
          posY = targetY;
          enterSit(now, 'sit_curious', 1500);
        } else {
          posX += (dx / dist) * step;
          posY += (dy / dist) * step;
          strideDist += step;

          var frameStep = 13;
          if (strideDist >= frameStep) {
            strideDist -= frameStep;
            walkIdx = (walkIdx + 1) % WALK_FRAMES.length;
            setPose(WALK_FRAMES[walkIdx]);
          }

          var cyclePhase = ((walkIdx % 2) + strideDist / frameStep) / 2;
          var lift = Math.sin(cyclePhase * Math.PI);
          bobY = -lift * 3.0;
          scaleY = 1 + (lift - 0.35) * 0.022;
          scaleX = 1 - (lift - 0.35) * 0.016;
          var swaySign = walkIdx < 2 ? 1 : -1;
          tilt = swaySign * Math.sin(cyclePhase * Math.PI) * 1.5;
        }
      } else if (mode === 'sleep') {
        // Default peaceful sleep: slow 4.6s breathing wave + occasional lazy tail-tip curl
        var sleepCycle = ((now - modeStart) % 4600) / 4600;
        var breath = Math.sin(sleepCycle * Math.PI * 2);
        scaleY = 1 + breath * 0.026;
        scaleX = 1 - breath * 0.014;
        setPose(sleepCycle > 0.56 && sleepCycle < 0.92 ? 'sleep2' : 'sleep1');
      } else {
        // Rich sitting idle: cycles gently among sit1, slow-blink (sit2), curious head-tilt (sit_curious), and groom!
        var sitBreath = Math.sin(now / 1150);
        scaleY = 1 + sitBreath * 0.014;
        scaleX = 1 - sitBreath * 0.008;

        if (now < sitSubUntil) {
          setPose(sitSubPose);
        } else {
          setPose('sit1');
          if (now >= nextIdleBeatAt) {
            nextIdleBeatAt = now + 2600 + Math.random() * 2400;
            var r = Math.random();
            if (r < 0.42) {
              sitSubPose = 'sit2';
              sitSubUntil = now + 340 + Math.random() * 180;
            } else if (r < 0.78) {
              sitSubPose = 'sit_curious';
              sitSubUntil = now + 1300 + Math.random() * 900;
            } else {
              enterGroom(now);
            }
          }
        }

        if (now >= awakeUntil) {
          enterSleep(now);
        }
      }

      if (hoverPulse > 0 && mode !== 'sleep' && mode !== 'drag') {
        var hBounce = Math.sin(hoverPulse * Math.PI * 2) * hoverPulse;
        bobY -= Math.max(0, hBounce) * 5;
        scaleY += hBounce * 0.035;
        scaleX -= hBounce * 0.024;
      }

      // Keep dragged pose upright (un-mirrored) so the frontal dangling face stays natural
      var facingOut = mode === 'drag' ? 1 : safeFacing;
      pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
      sprite.style.transform =
        'translateY(' + bobY.toFixed(1) + 'px) ' +
        'scaleX(' + (facingOut * scaleX).toFixed(3) + ') ' +
        'scaleY(' + scaleY.toFixed(3) + ') ' +
        'rotate(' + tilt.toFixed(2) + 'deg)';
    } else {
      lastTime = 0;
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
