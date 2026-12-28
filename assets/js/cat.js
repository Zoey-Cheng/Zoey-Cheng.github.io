/*
 * Live 60fps 2D skeletal-rigged Peach (桃子) companion.
 * - Naps peacefully by default in the open right margin (zero distraction while reading).
 * - Click to wake/interact: languid cat bow-stretch, affectionate slow-blink & cursor glance,
 *   playful hop, or a leisurely 60fps skeletal stroll, then settles back to sleep.
 * - Grab and drag Peach anywhere on the viewport (dangling legs & tail follow drag inertia).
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
  var atlasUrl = scriptEl && scriptEl.src
    ? new URL('../img/cat-rig.webp?v=rig1', scriptEl.src).href
    : 'assets/img/cat-rig.webp?v=rig1';

  var ATLAS = {
    head_open:  { x: 8,   y: 8,   w: 151, h: 185 },
    head_blink: { x: 167, y: 8,   w: 152, h: 185 },
    torso:      { x: 327, y: 8,   w: 237, h: 145 },
    front_near: { x: 572, y: 8,   w: 90,  h: 255 },
    front_far:  { x: 670, y: 8,   w: 90,  h: 255 },
    hind:       { x: 768, y: 8,   w: 110, h: 252 },
    sleep1:     { x: 8,   y: 271, w: 321, h: 195 },
    sleep2:     { x: 337, y: 271, w: 296, h: 195 }
  };

  var CANVAS_CSS = 180;
  var CANVAS_PX = 360; // 2x Retina internal resolution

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

  var canvas = document.createElement('canvas');
  canvas.className = 'cat-pet__canvas';
  canvas.width = CANVAS_PX;
  canvas.height = CANVAS_PX;
  var mainCtx = canvas.getContext('2d');

  // Offscreen buffers for live pure-white die-cut sticker outline
  var bufCanvas = document.createElement('canvas');
  bufCanvas.width = CANVAS_PX;
  bufCanvas.height = CANVAS_PX;
  var bufCtx = bufCanvas.getContext('2d');

  var silCanvas = document.createElement('canvas');
  silCanvas.width = CANVAS_PX;
  silCanvas.height = CANVAS_PX;
  var silCtx = silCanvas.getContext('2d');

  var bubble = document.createElement('div');
  bubble.className = 'cat-pet__bubble';

  var zzz = document.createElement('div');
  zzz.className = 'cat-pet__zzz';
  zzz.innerHTML = '<span>z</span><span>z</span>';

  pet.appendChild(bubble);
  pet.appendChild(zzz);
  pet.appendChild(canvas);
  stage.appendChild(pet);
  document.body.appendChild(stage);

  var enabled = localStorage.getItem('cornerCat') !== 'off';
  var atlasImg = new Image();
  var atlasReady = false;
  atlasImg.onload = function () {
    atlasReady = true;
    renderFrame(performance.now());
  };
  atlasImg.src = atlasUrl;

  // World position (top-left of the 180x180 cat box inside the viewport)
  var posX = 0;
  var posY = 0;
  var homeX = 0;
  var homeY = 0;
  var userMoved = false;
  var targetX = 0;
  var targetY = 0;

  var targetFacing = -1; // 1 = right, -1 = left
  var renderFacing = -1;

  // Modes: 'sleep' (default!), 'stretch', 'sit', 'walk', 'hop', 'drag', 'land'
  var mode = 'sleep';
  var modeStart = 0;
  var awakeUntil = 0;
  var stateUntil = 0;

  // Smoothly interpolated skeletal rig pose state
  var rig = {
    tx: 0, ty: 0,
    bodyRot: 0,
    frRot: 0, flRot: 0,
    hrRot: 0, hlRot: 0,
    headRot: 0, hx: 0, hy: 0,
    scaleX: 1, scaleY: 1,
    t1x: -102, t1y: -36,
    t2x: -116, t2y: -90,
    t3x: -82,  t3y: -112
  };
  var walkPhase = 0;
  var walkSpeed = 0;

  // Blinking, hover, pointer tracking, and dragging
  var nextBlinkAt = 0;
  var blinkUntil = 0;
  var hoverTailBoost = 0;
  var cursorX = -9999;
  var cursorY = -9999;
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
  var dragSwing = 0;
  var lastDragX = 0;
  var lastDragTime = 0;

  var WAKE_LINES = isZh
    ? ['喵~', '呼噜~', '伸个懒腰', '♡']
    : ['MEOW!', 'purr~', 'big stretch~', '♡'];
  var PLAY_LINES = isZh
    ? ['喵~', '呼噜呼噜~', '♡', 'MEOW!']
    : ['MEOW!', 'purr~', '♡', 'meow~'];

  function clampPos(x, y) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    return {
      x: Math.max(-14, Math.min(vw - CANVAS_CSS + 14, x)),
      y: Math.max(52, Math.min(vh - CANVAS_CSS + 10, y))
    };
  }

  function computeDefaultHome() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var mainEl = document.querySelector('.main-content') || document.querySelector('.container');
    var rightEdge = mainEl ? mainEl.getBoundingClientRect().right : Math.min(vw - 28, (vw + 1064) / 2);
    var gutterW = vw - rightEdge - 10;

    if (gutterW >= 156) {
      // Wide desktop: right inside the open right margin beside Education/Experience
      var x = rightEdge + Math.min(gutterW - CANVAS_CSS + 12, Math.max(4, (gutterW - CANVAS_CSS) * 0.45));
      var y = vh - Math.round(Math.max(104, Math.min(vh * 0.16, 175))) - CANVAS_CSS;
      return clampPos(x, y);
    }
    return clampPos(vw - CANVAS_CSS - 10, vh - CANVAS_CSS - 6);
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
      var clamped = clampPos(posX, posY);
      posX = clamped.x;
      posY = clamped.y;
      var ch = clampPos(homeX, homeY);
      homeX = ch.x;
      homeY = ch.y;
    }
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
    pet.classList.add('is-sleeping');
  }

  function enterStretch(now, thenStroll) {
    mode = 'stretch';
    modeStart = now;
    stateUntil = now + 1500;
    pet.classList.remove('is-sleeping');
    pet._afterStretch = thenStroll ? 'walk' : 'sit';
  }

  function enterSit(now, durMs) {
    mode = 'sit';
    modeStart = now;
    stateUntil = now + (durMs || 7000);
    nextBlinkAt = now + 1600 + Math.random() * 2400;
    blinkUntil = 0;
    pet.classList.remove('is-sleeping');
  }

  function startStroll(now) {
    // Pick a cozy nearby target around Peach's home spot (keeps her in her margin / dropped area)
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var mainEl = document.querySelector('.main-content') || document.querySelector('.container');
    var rightEdge = mainEl ? mainEl.getBoundingClientRect().right : vw - 220;

    var minX, maxX, minY, maxY;
    if (!userMoved && vw - rightEdge - 10 >= 156) {
      minX = rightEdge + 2;
      maxX = Math.min(vw - CANVAS_CSS + 8, rightEdge + 110);
      minY = Math.max(80, homeY - 75);
      maxY = Math.min(vh - CANVAS_CSS - 24, homeY + 60);
    } else {
      minX = Math.max(-10, homeX - 95);
      maxX = Math.min(vw - CANVAS_CSS + 10, homeX + 95);
      minY = Math.max(60, homeY - 65);
      maxY = Math.min(vh - CANVAS_CSS - 10, homeY + 65);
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
    walkSpeed = 10;
    pet.classList.remove('is-sleeping');
  }

  function handleClick(now) {
    awakeUntil = now + 13000;
    clickCount++;
    if (mode === 'sleep') {
      var line = WAKE_LINES[clickCount % WAKE_LINES.length];
      showBubble(line, 1100);
      if (reducedMotion) {
        enterSit(now, 9000);
        return;
      }
      // Wake up with a languid stretch, then either stroll or lounge upright
      enterStretch(now, clickCount % 2 === 1);
    } else if (mode === 'sit') {
      showBubble(PLAY_LINES[clickCount % PLAY_LINES.length], 1000);
      if (reducedMotion) return;
      if (clickCount % 2 === 0) {
        mode = 'hop';
        modeStart = now;
        stateUntil = now + 520;
      } else {
        startStroll(now);
      }
    } else if (mode === 'walk') {
      showBubble(PLAY_LINES[clickCount % PLAY_LINES.length], 950);
      enterSit(now, 6500);
    } else if (mode === 'stretch') {
      showBubble(PLAY_LINES[clickCount % PLAY_LINES.length], 950);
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
      pet.classList.remove('is-sleeping');
      pet.classList.add('is-dragging');
      showBubble(isZh ? '喵?!' : 'meow?!', 900);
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
      awakeUntil = now + 9000;
      mode = 'land';
      modeStart = now;
      stateUntil = now + 380;
    } else {
      handleClick(now);
    }
  }

  pet.addEventListener('pointerup', finishPointer);
  pet.addEventListener('pointercancel', finishPointer);

  pet.addEventListener('mouseenter', function () {
    var now = performance.now();
    hoverTailBoost = 1;
    if (mode === 'sleep' && now - lastSleepHoverAt > 4500) {
      lastSleepHoverAt = now;
      showBubble(isZh ? '呼噜~' : 'purr~', 850);
    } else if (mode === 'sit') {
      blinkUntil = now + 420;
      nextBlinkAt = now + 3600 + Math.random() * 2500;
    }
  });

  window.addEventListener('pointermove', function (e) {
    cursorX = e.clientX;
    cursorY = e.clientY;
  }, { passive: true });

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

  // ---------- Rendering helpers ----------
  function lerp(a, b, t) { return a + (b - a) * t; }

  function drawPart(ctx, name, px, py, scale, rot, pivX, pivY, darken) {
    var r = ATLAS[name];
    var dw = r.w * scale;
    var dh = r.h * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    if (darken) ctx.filter = 'brightness(' + darken + ')';
    ctx.drawImage(atlasImg, r.x, r.y, r.w, r.h, -dw * pivX, -dh * pivY, dw, dh);
    ctx.restore();
  }

  function evalCubic(p0, p1, p2, p3, t) {
    var u = 1 - t;
    return {
      x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
      y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y
    };
  }

  function drawRingedTail(ctx, p0, p1, p2, p3, thick) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
    ctx.strokeStyle = '#1b1c1f';
    ctx.lineWidth = thick + 3.6;
    ctx.stroke();

    ctx.strokeStyle = '#5c5852';
    ctx.lineWidth = thick;
    ctx.stroke();

    ctx.strokeStyle = '#202124';
    var rings = [0.16, 0.30, 0.44, 0.58, 0.72];
    for (var i = 0; i < rings.length; i++) {
      var t = rings[i];
      var a = evalCubic(p0, p1, p2, p3, Math.max(0, t - 0.032));
      var b = evalCubic(p0, p1, p2, p3, Math.min(1, t + 0.032));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = thick - 0.8;
      ctx.lineCap = 'butt';
      ctx.stroke();
    }

    var tipS = evalCubic(p0, p1, p2, p3, 0.82);
    var tipM = evalCubic(p0, p1, p2, p3, 0.91);
    ctx.beginPath();
    ctx.moveTo(tipS.x, tipS.y);
    ctx.quadraticCurveTo(tipM.x, tipM.y, p3.x, p3.y);
    ctx.strokeStyle = '#1d1e21';
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function renderFrame(now) {
    if (!atlasReady) return;
    var S = CANVAS_PX;
    bufCtx.clearRect(0, 0, S, S);
    bufCtx.imageSmoothingEnabled = true;
    bufCtx.imageSmoothingQuality = 'high';

    var safeFacing = Math.abs(renderFacing) < 0.14 ? (renderFacing >= 0 ? 0.14 : -0.14) : renderFacing;

    bufCtx.save();
    if (mode === 'sleep') {
      // Cozy peaceful sleeping pose with slow breathing + lazy tail-tip curl
      var sleepCycle = ((now - modeStart) % 4600) / 4600; // unhurried 4.6s breath cycle
      var breath = Math.sin(sleepCycle * Math.PI * 2);
      var useCurled = sleepCycle > 0.58 && sleepCycle < 0.92;
      var sr = ATLAS[useCurled ? 'sleep2' : 'sleep1'];
      var sc = 0.88;
      var dw = sr.w * sc;
      var dh = sr.h * sc;
      // Right-anchor head/front-paws so tail-tip curl causes zero head shift
      var baseW = ATLAS.sleep1.w * sc;
      var rightAnchor = (S + baseW) * 0.5;
      var dx = rightAnchor - dw;
      var dy = S - 26 - dh;

      bufCtx.translate(S * 0.5, S - 26);
      bufCtx.scale(1 - breath * 0.012, 1 + breath * 0.026);
      bufCtx.translate(-S * 0.5, -(S - 26));
      bufCtx.drawImage(atlasImg, sr.x, sr.y, sr.w, sr.h, dx, dy, dw, dh);
    } else {
      var cx = S * 0.52 + rig.tx;
      var cy = S * 0.54 + rig.ty;
      var tScale = 0.66;
      var legScale = 0.42;
      var headScale = 0.54;

      // Mirror horizontally around canvas center for smooth turn-around
      bufCtx.translate(S * 0.5, S * 0.5);
      bufCtx.scale(safeFacing * rig.scaleX, rig.scaleY);
      bufCtx.translate(-S * 0.5, -S * 0.5);

      bufCtx.translate(cx, cy);
      bufCtx.rotate(rig.bodyRot);

      var hipX = -50, hipY = 14;
      var shX  =  39, shY  = 11;
      var headX = 62 + rig.hx, headY = -28 + rig.hy;
      var tailX = -68, tailY = -12;

      // 1. Live multi-segment ringed Bezier tail
      drawRingedTail(
        bufCtx,
        { x: tailX, y: tailY },
        { x: rig.t1x, y: rig.t1y },
        { x: rig.t2x, y: rig.t2y },
        { x: rig.t3x, y: rig.t3y },
        14.5
      );

      // 2. Far hind leg
      drawPart(bufCtx, 'hind', hipX + 10, hipY + 2, legScale * 0.96, rig.hlRot, 0.50, 0.16, 0.82);

      // 3. Far front leg (shorter white sock)
      drawPart(bufCtx, 'front_far', shX + 14, shY + 2, legScale * 0.97, rig.flRot, 0.50, 0.15, 0.90);

      // 4. Torso
      drawPart(bufCtx, 'torso', 0, 0, tScale, 0, 0.5, 0.5, 0);

      // 5. Near hind leg
      drawPart(bufCtx, 'hind', hipX - 4, hipY + 4, legScale, rig.hrRot, 0.50, 0.16, 0);

      // 6. Near front leg (taller white sock)
      drawPart(bufCtx, 'front_near', shX - 4, shY + 4, legScale, rig.frRot, 0.50, 0.15, 0);

      // 7. Head (open or affectionate slow-blink)
      var isBlinking = (mode === 'stretch') || (mode === 'land') || (now < blinkUntil);
      drawPart(
        bufCtx,
        isBlinking ? 'head_blink' : 'head_open',
        headX, headY, headScale,
        -rig.bodyRot * 0.82 + rig.headRot,
        0.48, 0.62, 0
      );
    }
    bufCtx.restore();

    // Composite live uniform pure-white die-cut sticker outline on dark/light backgrounds
    silCtx.clearRect(0, 0, S, S);
    silCtx.globalCompositeOperation = 'source-over';
    silCtx.drawImage(bufCanvas, 0, 0);
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = '#ffffff';
    silCtx.fillRect(0, 0, S, S);

    mainCtx.clearRect(0, 0, S, S);
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      var R = 6.5;
      for (var k = 0; k < 16; k++) {
        var ang = (k / 16) * Math.PI * 2;
        mainCtx.drawImage(silCanvas, Math.cos(ang) * R, Math.sin(ang) * R);
      }
    }
    mainCtx.drawImage(bufCanvas, 0, 0);
  }

  // ---------- Main 60fps simulation loop ----------
  syncBounds(true);
  syncToggleUI();
  pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';

  var lastTime = 0;

  function tick(now) {
    if (enabled && !document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (hoverTailBoost > 0.005) {
        hoverTailBoost *= Math.pow(0.18, dt);
      } else {
        hoverTailBoost = 0;
      }

      // Smooth turn-around interpolation
      renderFacing += (targetFacing - renderFacing) * Math.min(1, dt * 11);
      if (Math.abs(targetFacing - renderFacing) < 0.02) renderFacing = targetFacing;

      // Target rig pose values for current state
      var goal = {
        tx: 0, ty: 0,
        bodyRot: 0,
        frRot: 0, flRot: 0,
        hrRot: 0, hlRot: 0,
        headRot: 0, hx: 0, hy: 0,
        scaleX: 1, scaleY: 1,
        t1x: -102, t1y: -36,
        t2x: -116, t2y: -90,
        t3x: -82,  t3y: -112
      };

      var blend = Math.min(1, dt * 9);

      if (mode === 'drag') {
        // Dangling scruff-hold pose with real drag velocity pendulum swing!
        dragVx *= Math.pow(0.06, dt);
        var swingTarget = Math.max(-0.55, Math.min(0.55, -dragVx / 900));
        dragSwing += (swingTarget - dragSwing) * Math.min(1, dt * 14);
        var fSign = renderFacing >= 0 ? 1 : -1;
        var localSwing = dragSwing * fSign;
        var dangleWave = Math.sin(now / 180) * 0.05;

        goal.ty = -14;
        goal.bodyRot = 0.06 + localSwing * 0.35;
        goal.frRot = 0.16 + localSwing * 0.75 + dangleWave;
        goal.flRot = 0.10 + localSwing * 0.65 - dangleWave;
        goal.hrRot = -0.18 + localSwing * 0.85 - dangleWave;
        goal.hlRot = -0.10 + localSwing * 0.70 + dangleWave;
        goal.headRot = -0.08 - localSwing * 0.25;
        goal.t1x = -86 + localSwing * 28;
        goal.t1y = 32;
        goal.t2x = -76 + localSwing * 55;
        goal.t2y = 84;
        goal.t3x = -46 + localSwing * 78;
        goal.t3y = 104;
        blend = Math.min(1, dt * 16);
      } else if (mode === 'land') {
        var lp = Math.min(1, (now - modeStart) / 380);
        var sq = Math.sin(lp * Math.PI);
        goal.ty = 26;
        goal.bodyRot = -0.52;
        goal.frRot = 0.50;
        goal.flRot = 0.46;
        goal.hrRot = -0.46;
        goal.hlRot = -0.40;
        goal.hx = 5;
        goal.hy = 11;
        goal.scaleX = 1 + sq * 0.08;
        goal.scaleY = 1 - sq * 0.08;
        goal.t1x = -114; goal.t1y = 8;
        goal.t2x = -120; goal.t2y = 46;
        goal.t3x = -72;  goal.t3y = 58;
        if (lp >= 1) enterSit(now, 6500);
      } else if (mode === 'stretch') {
        // Languid, slow real cat bow-stretch!
        var sp = Math.min(1, (now - modeStart) / 1500);
        var env = Math.sin(sp * Math.PI); // smooth 0 -> 1 -> 0
        goal.ty = 16 * env;
        goal.bodyRot = 0.28 * env;
        goal.frRot = -0.78 * env;
        goal.flRot = -0.68 * env;
        goal.hrRot = -0.26 * env;
        goal.hlRot = -0.22 * env;
        goal.hx = 4 * env;
        goal.hy = 10 * env;
        goal.headRot = -0.08 * env;
        var sw = Math.sin(now / 320) * 6 * env;
        goal.t1x = -104; goal.t1y = -48 - 14 * env;
        goal.t2x = -96 + sw; goal.t2y = -108 - 10 * env;
        goal.t3x = -62 + sw * 1.4; goal.t3y = -116;
        if (sp >= 1) {
          if (pet._afterStretch === 'walk') startStroll(now);
          else enterSit(now, 8000);
        }
      } else if (mode === 'hop') {
        var hp = Math.min(1, (now - modeStart) / 520);
        if (hp < 0.2) {
          var q = hp / 0.2;
          goal.ty = 26;
          goal.bodyRot = -0.45;
          goal.frRot = 0.44; goal.flRot = 0.40;
          goal.hrRot = -0.44; goal.hlRot = -0.38;
          goal.scaleX = 1 + q * 0.09;
          goal.scaleY = 1 - q * 0.09;
        } else if (hp < 0.8) {
          var air = (hp - 0.2) / 0.6;
          var arc = Math.sin(air * Math.PI);
          goal.ty = -arc * 36;
          goal.bodyRot = -0.18 * (1 - air * 2);
          goal.frRot = -0.48 * arc;
          goal.flRot = -0.34 * arc;
          goal.hrRot = 0.42 * arc;
          goal.hlRot = 0.30 * arc;
          goal.scaleX = 1 - arc * 0.04;
          goal.scaleY = 1 + arc * 0.06;
          goal.t1x = -110; goal.t1y = -24;
          goal.t2x = -132; goal.t2y = -58;
          goal.t3x = -112; goal.t3y = -88;
        } else {
          var l = (hp - 0.8) / 0.2;
          var d = Math.sin(l * Math.PI);
          goal.ty = 22;
          goal.bodyRot = -0.52;
          goal.frRot = 0.50; goal.flRot = 0.46;
          goal.hrRot = -0.46; goal.hlRot = -0.40;
          goal.scaleX = 1 + d * 0.07;
          goal.scaleY = 1 - d * 0.07;
        }
        blend = Math.min(1, dt * 18);
        if (hp >= 1) enterSit(now, 7500);
      } else if (mode === 'walk') {
        var dx = targetX - posX;
        var dy = targetY - posY;
        var dist = Math.hypot(dx, dy);

        // Leisurely, unhurried senior-cat walk (~34 px/s)
        var maxSpd = 36;
        var desiredSpd = dist < 34 ? Math.max(12, maxSpd * (dist / 34)) : maxSpd;
        walkSpeed += (desiredSpd - walkSpeed) * Math.min(1, dt * 5.5);
        var step = walkSpeed * dt;

        if (dist <= step || dist < 1.0) {
          posX = targetX;
          posY = targetY;
          enterSit(now, 7000);
        } else {
          posX += (dx / dist) * step;
          posY += (dy / dist) * step;
          walkPhase += step * 0.135; // smooth continuous phase!

          // True 4-leg diagonal feline walk cycle
          var amp = Math.min(1, walkSpeed / 28);
          goal.frRot = Math.sin(walkPhase) * 0.36 * amp;
          goal.flRot = Math.sin(walkPhase + Math.PI) * 0.34 * amp;
          goal.hrRot = Math.sin(walkPhase + Math.PI * 0.78) * 0.30 * amp;
          goal.hlRot = Math.sin(walkPhase + Math.PI * 1.78) * 0.28 * amp;
          goal.ty = -Math.abs(Math.sin(walkPhase)) * 5.5 * amp;
          goal.bodyRot = Math.sin(walkPhase * 2) * 0.025 * amp;
          goal.headRot = -Math.sin(walkPhase) * 0.03 * amp;

          var tailSway = Math.sin(walkPhase * 0.5) * 18;
          goal.t1x = -102 + tailSway * 0.35;
          goal.t1y = -34;
          goal.t2x = -114 + tailSway * 0.85;
          goal.t2y = -88;
          goal.t3x = -78 + tailSway * 1.25;
          goal.t3y = -112;
          blend = Math.min(1, dt * 14);
        }
      } else if (mode === 'sit') {
        // Calm upright sitting pose: gentle breathing, cursor glance, slow blinking, lazy tail flick
        var sitBreath = Math.sin(now / 1200);
        goal.ty = 24;
        goal.bodyRot = -0.54;
        goal.frRot = 0.52;
        goal.flRot = 0.48;
        goal.hrRot = -0.46;
        goal.hlRot = -0.40;
        goal.hx = 5;
        goal.hy = 11;
        goal.scaleY = 1 + sitBreath * 0.014;
        goal.scaleX = 1 - sitBreath * 0.008;

        // Subtle head tilt toward cursor (clamped softly so it feels natural)
        if (cursorX > -500) {
          var catCx = posX + CANVAS_CSS * 0.5;
          var catCy = posY + CANVAS_CSS * 0.4;
          var mdx = cursorX - catCx;
          var mdy = cursorY - catCy;
          if (Math.hypot(mdx, mdy) < 420) {
            if (Math.abs(mdx) > 48) {
              targetFacing = mdx >= 0 ? 1 : -1;
            }
            var rawTilt = Math.atan2(mdy, Math.abs(mdx) + 120) * 0.32;
            goal.headRot = Math.max(-0.18, Math.min(0.18, rawTilt));
          }
        }

        // Periodic affectionate slow-blink
        if (now >= nextBlinkAt && now >= blinkUntil) {
          blinkUntil = now + 340 + Math.random() * 180;
          nextBlinkAt = now + 3600 + Math.random() * 3400;
        }

        // Lazy curled tail tip sway (speeds up softly on hover)
        var tailFreq = hoverTailBoost > 0.05 ? 240 : 1350;
        var tailAmp = 7 + hoverTailBoost * 16;
        var flick = Math.sin(now / tailFreq) * tailAmp;
        goal.t1x = -114;
        goal.t1y = 6;
        goal.t2x = -120 + flick * 0.35;
        goal.t2y = 44 - flick * 0.45;
        goal.t3x = -72 + flick * 0.85;
        goal.t3y = 54 - flick * 0.9;

        // Return peacefully to default sleep after idle timeout
        if (now >= awakeUntil) {
          enterSleep(now);
        }
      }

      // Smoothly blend all rig parameters (eliminates any snap between modes!)
      if (mode !== 'sleep') {
        rig.tx = lerp(rig.tx, goal.tx, blend);
        rig.ty = lerp(rig.ty, goal.ty, blend);
        rig.bodyRot = lerp(rig.bodyRot, goal.bodyRot, blend);
        rig.frRot = lerp(rig.frRot, goal.frRot, blend);
        rig.flRot = lerp(rig.flRot, goal.flRot, blend);
        rig.hrRot = lerp(rig.hrRot, goal.hrRot, blend);
        rig.hlRot = lerp(rig.hlRot, goal.hlRot, blend);
        rig.headRot = lerp(rig.headRot, goal.headRot, blend);
        rig.hx = lerp(rig.hx, goal.hx, blend);
        rig.hy = lerp(rig.hy, goal.hy, blend);
        rig.scaleX = lerp(rig.scaleX, goal.scaleX, blend);
        rig.scaleY = lerp(rig.scaleY, goal.scaleY, blend);
        rig.t1x = lerp(rig.t1x, goal.t1x, blend);
        rig.t1y = lerp(rig.t1y, goal.t1y, blend);
        rig.t2x = lerp(rig.t2x, goal.t2x, blend);
        rig.t2y = lerp(rig.t2y, goal.t2y, blend);
        rig.t3x = lerp(rig.t3x, goal.t3x, blend);
        rig.t3y = lerp(rig.t3y, goal.t3y, blend);
      }

      pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, ' + posY.toFixed(1) + 'px, 0)';
      renderFrame(now);
    } else {
      lastTime = 0;
    }

    if (!reducedMotion) {
      window.requestAnimationFrame(tick);
    }
  }

  enterSleep(performance.now());
  if (!reducedMotion) {
    window.requestAnimationFrame(tick);
  }
})();
