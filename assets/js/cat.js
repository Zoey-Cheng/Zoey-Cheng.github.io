/*
 * Right-margin animated Dragon Li tabby cat companion (Peach / 桃子).
 * 12-frame (6x2) color-matched, markings-calibrated sprite sheet:
 *   Row 0: walk1..walk4, puffed (arched-back closed-mouth glare), puffed_hiss (arched-back fangs snarl)
 *   Row 1: sit1 (aloof sit), sit2 (slow-blink + tail lift), hiss (sitting airplane-ear hiss),
 *          sleep1 (un-mirrored head-left), sleep2 (tail-tip curl), dragged (long-cat dangling)
 *
 * Behavior:
 * - Naps peacefully by default in the open right margin (head-left, zero distraction while reading).
 * - Click to poke this spicy 11-year-old Dragon Li:
 *     1st poke from sleep -> grumpy sitting airplane-ear hiss -> aloof sit;
 *     next poke while awake -> full Spinosaurus puffed-up mode (alternating glare & fangs snarl)
 *     -> grumpily stalks off to a new spot -> curls back to sleep after ~14s of inactivity.
 * - Grab and drag Peach anywhere on the viewport (long-cat dangling pose + inertia sway + grumpy hiss on drop).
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
    ? new URL('../img/cat-sticker.webp?v=12f2', scriptEl.src).href
    : 'assets/img/cat-sticker.webp?v=12f2';

  // 6 columns x 2 rows (background-size: 600% 200%)
  var POSES = {
    walk1:       '0% 0%',
    walk2:       '20% 0%',
    walk3:       '40% 0%',
    walk4:       '60% 0%',
    puffed:      '80% 0%',
    puffed_hiss: '100% 0%',
    sit1:        '0% 100%',
    sit2:        '20% 100%',
    hiss:        '40% 100%',
    sleep1:      '60% 100%',
    sleep2:      '80% 100%',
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
  pet.setAttribute('aria-label', isZh ? '桃子（点击互动，按住可拖动）' : 'Peach (click to poke, drag to move)');
  pet.title = isZh ? '桃子 · 谨慎戳它 / 拖动换位' : 'Peach · poke at your own risk / drag to move';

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
  var catSize = 156;
  var posX = 0;
  var posY = 0;
  var homeX = 0;
  var homeY = 0;
  var userMoved = false;
  var targetX = 0;
  var targetY = 0;

  var targetFacing = 1; // 1 = native un-mirrored sprite, -1 = mirrored for walking left
  var renderFacing = 1;

  // Modes: 'sleep' (default!), 'sit', 'hiss', 'puffed', 'walk', 'drag', 'land'
  var mode = 'sleep';
  var currentPose = '';
  var modeStart = 0;
  var modeDuration = 0;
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

  var HISS_LINES = isZh
    ? ['哈——!', '别碰!', '走开!']
    : ['HISS!', "don't touch!", 'hands off!'];
  var PUFFED_LINES = isZh
    ? ['炸毛!!', '嘶——!!', '别惹我!!']
    : ['HISS!!', 'BACK OFF!!', 'PUFFED!!'];
  var DRAG_LINES = isZh
    ? ['放开我!', '干嘛拎我!']
    : ['unhand me!', 'put me down!'];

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
      catSize = gutterW >= 190 ? 156 : 142;
      pet.style.setProperty('--cat-size', catSize + 'px');
      var x = rightEdge + 8 + Math.max(0, (gutterW - catSize) * 0.42);
      var y = vh - catSize - Math.round(Math.max(26, Math.min(vh * 0.055, 52)));
      return clampPos(x, y);
    }
    catSize = 128;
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
    }, duration || 1050);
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

  function enterSit(now, initialPose, holdMs) {
    mode = 'sit';
    modeStart = now;
    sitSubPose = initialPose || 'sit1';
    sitSubUntil = initialPose && initialPose !== 'sit1' ? now + (holdMs || 520) : 0;
    nextIdleBeatAt = now + 2600 + Math.random() * 2400;
    setPose(sitSubPose);
  }

  function enterHiss(now, durationMs) {
    mode = 'hiss';
    modeStart = now;
    modeDuration = durationMs || 1350;
    setPose('hiss');
  }

  function enterPuffed(now, durationMs) {
    mode = 'puffed';
    modeStart = now;
    modeDuration = durationMs || 2400;
    setPose('puffed_hiss');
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
      minY = Math.max(Math.round(vh * 0.62), homeY - 70);
      maxY = vh - catSize - 12;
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
    walkSpeed = 14;
    strideDist = 0;
    setPose(WALK_FRAMES[walkIdx]);
  }

  function handleClick(now) {
    awakeUntil = now + 14000;
    clickCount++;
    if (mode === 'sleep') {
      showBubble(HISS_LINES[(clickCount - 1) % HISS_LINES.length], 1150);
      if (reducedMotion) {
        enterHiss(now, 1200);
        return;
      }
      enterHiss(now, 1350);
    } else if (mode === 'sit' || mode === 'hiss') {
      showBubble(PUFFED_LINES[(clickCount - 1) % PUFFED_LINES.length], 1300);
      enterPuffed(now, 2400);
    } else if (mode === 'puffed') {
      if (clickCount % 2 === 0) {
        showBubble(isZh ? '哼!' : 'hmph!', 900);
        startStroll(now);
      } else {
        showBubble(PUFFED_LINES[(clickCount - 1) % PUFFED_LINES.length], 1200);
        enterPuffed(now, 2100);
      }
    } else if (mode === 'walk') {
      showBubble(HISS_LINES[(clickCount - 1) % HISS_LINES.length], 1100);
      enterHiss(now, 1250);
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
      showBubble(DRAG_LINES[clickCount % DRAG_LINES.length], 1050);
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
    pet.blur();
    var now = performance.now();
    if (dragging) {
      dragging = false;
      pet.classList.remove('is-dragging');
      userMoved = true;
      homeX = posX;
      homeY = posY;
      awakeUntil = now + 12000;
      mode = 'land';
      modeStart = now;
      setPose('hiss');
      showBubble(isZh ? '哼!' : 'hmph!', 850);
    } else {
      handleClick(now);
    }
  }

  pet.addEventListener('pointerup', finishPointer);
  pet.addEventListener('pointercancel', finishPointer);

  pet.addEventListener('mouseenter', function () {
    var now = performance.now();
    hoverPulse = 1;
    if (mode === 'sleep' && now - lastSleepHoverAt > 6000) {
      lastSleepHoverAt = now;
      showBubble(isZh ? '别吵...' : 'zzz...', 850);
    } else if (mode === 'sit') {
      sitSubPose = 'sit2';
      sitSubUntil = now + 480;
      nextIdleBeatAt = now + 3000 + Math.random() * 2200;
    }
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      enabled = !enabled;
      localStorage.setItem('cornerCat', enabled ? 'on' : 'off');
      syncToggleUI();
      if (enabled) showBubble(isZh ? '别烦我...' : 'hmph.', 850);
    });
  }

  window.addEventListener('resize', function () {
    syncBounds(false);
  });

  syncBounds(true);
  enterSleep(performance.now());
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
  sprite.style.transform = 'scaleX(1)';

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

      var bobX = 0;
      var bobY = 0;
      var tilt = 0;
      var scaleX = 1;
      var scaleY = 1;

      if (mode === 'drag') {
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
        if (lp >= 1) enterHiss(now, 780);
      } else if (mode === 'hiss') {
        var elapsedH = now - modeStart;
        var hp = Math.min(1, elapsedH / modeDuration);
        if (elapsedH < 420) {
          var decayH = 1 - elapsedH / 420;
          bobX = Math.sin(elapsedH / 22) * 2.6 * decayH;
          scaleY = 1 + decayH * 0.035;
          scaleX = 1 - decayH * 0.02;
        }
        setPose('hiss');
        if (hp >= 1) enterSit(now, 'sit1', 0);
      } else if (mode === 'puffed') {
        var elapsedP = now - modeStart;
        var pp = Math.min(1, elapsedP / modeDuration);
        // Startled defensive recoil hop at onset, then alternating puffed_hiss <-> puffed glare
        if (elapsedP < 240) {
          var hopArc = Math.sin((elapsedP / 240) * Math.PI);
          bobY = -hopArc * 15;
          scaleY = 1 + hopArc * 0.06;
          scaleX = 1 - hopArc * 0.04;
          setPose('puffed_hiss');
        } else {
          // Alternate fangs snarl (puffed_hiss) and closed-mouth intense glare (puffed)
          var phase = (elapsedP - 240) % 1050;
          var isFangs = phase < 520;
          setPose(isFangs ? 'puffed_hiss' : 'puffed');
          if (isFangs) {
            bobX = Math.sin(elapsedP / 26) * 1.6;
            scaleY = 1.02;
          } else {
            var pBreath = Math.sin(elapsedP / 220);
            scaleY = 1 + pBreath * 0.018;
            scaleX = 1 - pBreath * 0.01;
          }
        }
        if (pp >= 1) {
          startStroll(now);
        }
      } else if (mode === 'walk') {
        var dx = targetX - posX;
        var dy = targetY - posY;
        var dist = Math.hypot(dx, dy);

        var maxSpd = 42;
        var desiredSpd = dist < 34 ? Math.max(15, maxSpd * (dist / 34)) : maxSpd;
        walkSpeed += (desiredSpd - walkSpeed) * Math.min(1, dt * 6);
        var step = walkSpeed * dt;

        if (dist <= step || dist < 0.8) {
          posX = targetX;
          posY = targetY;
          enterSit(now, 'sit1', 0);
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
        var sleepCycle = ((now - modeStart) % 4600) / 4600;
        var breath = Math.sin(sleepCycle * Math.PI * 2);
        scaleY = 1 + breath * 0.026;
        scaleX = 1 - breath * 0.014;
        setPose(sleepCycle > 0.56 && sleepCycle < 0.92 ? 'sleep2' : 'sleep1');
      } else {
        // Aloof sitting: gentle breathing + occasional slow blink / tail flick
        var sitBreath = Math.sin(now / 1150);
        scaleY = 1 + sitBreath * 0.014;
        scaleX = 1 - sitBreath * 0.008;

        if (now < sitSubUntil) {
          setPose(sitSubPose);
        } else {
          setPose('sit1');
          if (now >= nextIdleBeatAt) {
            nextIdleBeatAt = now + 3200 + Math.random() * 2600;
            sitSubPose = 'sit2';
            sitSubUntil = now + 420 + Math.random() * 200;
          }
        }

        if (now >= awakeUntil) {
          enterSleep(now);
        }
      }

      if (hoverPulse > 0 && mode !== 'sleep' && mode !== 'drag' && mode !== 'puffed') {
        var hBounce = Math.sin(hoverPulse * Math.PI * 2) * hoverPulse;
        bobY -= Math.max(0, hBounce) * 4;
        scaleY += hBounce * 0.03;
        scaleX -= hBounce * 0.02;
      }

      // Keep sleep, sit, hiss, puffed, drag un-mirrored so Peach's true asymmetric markings never flip;
      // only flip walk frames along walking direction.
      var facingOut = mode === 'walk' ? safeFacing : 1;
      pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
      sprite.style.transform =
        'translate3d(' + bobX.toFixed(1) + 'px, ' + bobY.toFixed(1) + 'px, 0) ' +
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
