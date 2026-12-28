(function () {
  if (document.getElementById('cat-widget')) return;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Custom flat-vector tabby cat modeled after the owner's cat:
  // dark brown-grey mackerel tabby, white forehead blaze, white chest/belly,
  // 4 white socks, olive-gold eyes, and a red bowtie.
  var CAT_SVG = [
    '<svg class="cat-svg" viewBox="0 0 76 58" width="68" height="52" aria-hidden="true">',
    '  <!-- WALKING POSE (facing right) -->',
    '  <g class="cat-pose cat-pose-walk">',
    '    <!-- Upturned striped tail (graceful open curve like photo 1) -->',
    '    <g class="cat-tail">',
    '      <path d="M19 32 C12 27 8 18 11 11.5 C12.2 9 14.5 8.8 15.2 10.6" fill="none" stroke="var(--cat-outline)" stroke-width="6.8" stroke-linecap="round"/>',
    '      <path d="M19 32 C12 27 8 18 11 11.5 C12.2 9 14.5 8.8 15.2 10.6" fill="none" stroke="var(--cat-fur)" stroke-width="5" stroke-linecap="round"/>',
    '      <path d="M19 32 C12 27 8 18 11 11.5 C12.2 9 14.5 8.8 15.2 10.6" fill="none" stroke="var(--cat-stripe)" stroke-width="5" stroke-dasharray="2.4 3.4" stroke-linecap="butt"/>',
    '      <circle cx="14.5" cy="10.2" r="2.4" fill="var(--cat-stripe)"/>',
    '    </g>',
    '    <!-- Far legs (white socks with crisp outline) -->',
    '    <g class="cat-leg-far-back">',
    '      <path d="M25 38 L22 49" stroke="var(--cat-fur-dark)" stroke-width="5.2" stroke-linecap="round"/>',
    '      <path d="M23.2 44.5 L22 50.5 L25.6 51.1" fill="none" stroke="var(--cat-outline)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>',
    '      <path d="M23.2 44.5 L22 50.5 L25.6 51.1" fill="none" stroke="var(--cat-white-dim)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '    </g>',
    '    <g class="cat-leg-far-front">',
    '      <path d="M46 38 L49 49" stroke="var(--cat-fur-dark)" stroke-width="5" stroke-linecap="round"/>',
    '      <path d="M47.7 43.8 L49.4 50.5 L53 50.8" fill="none" stroke="var(--cat-outline)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    '      <path d="M47.7 43.8 L49.4 50.5 L53 50.8" fill="none" stroke="var(--cat-white-dim)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>',
    '    </g>',
    '    <!-- Plump tabby body + white belly -->',
    '    <g class="cat-body-bob">',
    '      <ellipse cx="35" cy="34" rx="16.5" ry="10.2" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '      <!-- White belly & chest -->',
    '      <path d="M25 40.5 C31 44.4 42 44.2 49.5 39.2 C48.2 42.6 42.5 44.4 35.5 44.3 C30 44.2 26.2 42.6 25 40.5 Z" fill="var(--cat-white)"/>',
    '      <ellipse cx="47.5" cy="36.2" rx="4.2" ry="5.4" fill="var(--cat-white)"/>',
    '      <!-- Mackerel tabby back stripes -->',
    '      <path d="M25.5 26.5 C26.5 30 26.5 33 25 36.5" fill="none" stroke="var(--cat-stripe)" stroke-width="2.1" stroke-linecap="round"/>',
    '      <path d="M30.5 24.7 C31.6 29 31.6 33 30.2 37.5" fill="none" stroke="var(--cat-stripe)" stroke-width="2.2" stroke-linecap="round"/>',
    '      <path d="M35.8 24.2 C36.8 28.8 36.8 33 35.5 37.8" fill="none" stroke="var(--cat-stripe)" stroke-width="2.2" stroke-linecap="round"/>',
    '      <path d="M41.2 24.9 C42 29 41.8 32.8 40.8 36.8" fill="none" stroke="var(--cat-stripe)" stroke-width="2" stroke-linecap="round"/>',
    '      <!-- Near legs (4 white socks with crisp outline) -->',
    '      <g class="cat-leg-near-back">',
    '        <path d="M22 36.5 L20.5 46" stroke="var(--cat-fur)" stroke-width="5.4" stroke-linecap="round"/>',
    '        <path d="M21 43.5 L20.2 51 L24 51.4" fill="none" stroke="var(--cat-outline)" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '        <path d="M21 43.5 L20.2 51 L24 51.4" fill="none" stroke="var(--cat-white)" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>',
    '      </g>',
    '      <g class="cat-leg-near-front">',
    '        <path d="M44 37 L44.5 44.5" stroke="var(--cat-fur)" stroke-width="5.2" stroke-linecap="round"/>',
    '        <path d="M44.3 42.5 L45 51 L48.8 51.3" fill="none" stroke="var(--cat-outline)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>',
    '        <path d="M44.3 42.5 L45 51 L48.8 51.3" fill="none" stroke="var(--cat-white)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '      </g>',
    '      <!-- Red bowtie -->',
    '      <g class="cat-bowtie" transform="translate(50.5, 34.8)">',
    '        <polygon points="-1,0 -6.2,-3.2 -5.5,3.2" fill="var(--cat-bow)"/>',
    '        <polygon points="1,0 6.2,-3.2 5.5,3.2" fill="var(--cat-bow)"/>',
    '        <circle cx="0" cy="0" r="1.9" fill="var(--cat-bow-knot)"/>',
    '      </g>',
    '      <!-- Head -->',
    '      <g class="cat-head">',
    '        <!-- Ears -->',
    '        <polygon points="48,19.5 46.8,10.5 54.8,15.8" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '        <polygon points="49.2,17.8 48.6,12.8 53,16" fill="var(--cat-ear-in)"/>',
    '        <polygon points="59,15.5 64.5,10.2 64.8,19.5" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '        <polygon points="60.4,16 63.4,12.8 63.5,18" fill="var(--cat-ear-in)"/>',
    '        <!-- Round tabby head -->',
    '        <ellipse cx="56.8" cy="24.2" rx="10.2" ry="8.8" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '        <!-- Forehead tabby M stripes -->',
    '        <path d="M52.5 16.5 L53.5 20.2 M56.8 15.8 L56.8 19.2 M61 16.5 L60 20.2" stroke="var(--cat-stripe)" stroke-width="1.35" stroke-linecap="round"/>',
    '        <!-- Signature white forehead blaze + white muzzle -->',
    '        <path d="M58.4 18.6 L56.8 24 L60 24 Z" fill="var(--cat-white)"/>',
    '        <ellipse cx="59.2" cy="27.8" rx="6.2" ry="4.1" fill="var(--cat-white)"/>',
    '        <!-- Cheek tabby markings -->',
    '        <path d="M48.5 24.2 L51.8 25 M48.8 26.8 L51.6 26.8" stroke="var(--cat-stripe)" stroke-width="1.1" stroke-linecap="round"/>',
    '        <!-- Eyes (olive-gold with blink) -->',
    '        <g class="cat-eyes">',
    '          <ellipse cx="54.2" cy="23.4" rx="2" ry="2.2" fill="var(--cat-eye)"/>',
    '          <ellipse cx="62.2" cy="23.4" rx="2" ry="2.2" fill="var(--cat-eye)"/>',
    '          <ellipse cx="54.5" cy="23.4" rx="0.9" ry="1.6" fill="#1a1a1a"/>',
    '          <ellipse cx="62.5" cy="23.4" rx="0.9" ry="1.6" fill="#1a1a1a"/>',
    '          <circle cx="53.8" cy="22.6" r="0.6" fill="#ffffff"/>',
    '          <circle cx="61.8" cy="22.6" r="0.6" fill="#ffffff"/>',
    '        </g>',
    '        <!-- Nose & mouth -->',
    '        <polygon points="58.4,26.2 60.4,26.2 59.4,27.5" fill="var(--cat-pink)"/>',
    '        <path d="M59.4 27.5 Q58 29.2 56.6 28.4 M59.4 27.5 Q60.8 29.2 62.2 28.4" fill="none" stroke="var(--cat-stripe)" stroke-width="0.95" stroke-linecap="round"/>',
    '        <!-- Whiskers -->',
    '        <path d="M52 27.4 L46.5 26.5 M52 29 L46.8 29.5 M65.5 27.4 L71 26.5 M65.5 29 L70.8 29.5" stroke="var(--cat-whisker)" stroke-width="0.75" stroke-linecap="round"/>',
    '      </g>',
    '    </g>',
    '  </g>',

    '  <!-- SITTING / IDLE POSE -->',
    '  <g class="cat-pose cat-pose-sit">',
    '    <!-- Curled striped tail -->',
    '    <g class="cat-sit-tail">',
    '      <path d="M27 49 C16 50 13 43 17 38 C19.5 35 23 36.5 22 40" fill="none" stroke="var(--cat-fur)" stroke-width="5" stroke-linecap="round"/>',
    '      <path d="M27 49 C16 50 13 43 17 38 C19.5 35 23 36.5 22 40" fill="none" stroke="var(--cat-stripe)" stroke-width="5" stroke-dasharray="2.4 3.2"/>',
    '    </g>',
    '    <!-- Seated tabby body -->',
    '    <path d="M25 49 C24 35 29 27 38 27 C47 27 52 35 51 49 Q38 52 25 49 Z" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '    <!-- Tabby side stripes -->',
    '    <path d="M27.5 34 C30 35 31 36.5 30.5 38.5 M26.5 40 C29.5 40.8 30.8 42.2 30.2 44 M48.5 34 C46 35 45 36.5 45.5 38.5 M49.5 40 C46.5 40.8 45.2 42.2 45.8 44" fill="none" stroke="var(--cat-stripe)" stroke-width="1.9" stroke-linecap="round"/>',
    '    <!-- White chest & neat front white socks -->',
    '    <path d="M32 30 C35 29 41 29 44 30 L45.5 49 Q38 51.5 30.5 49 Z" fill="var(--cat-white)"/>',
    '    <path d="M38 41 L38 50.5" stroke="var(--cat-outline)" stroke-width="0.9" stroke-linecap="round" opacity="0.45"/>',
    '    <ellipse cx="34.2" cy="50.4" rx="3.4" ry="2.1" fill="var(--cat-white)" stroke="var(--cat-outline)" stroke-width="0.9"/>',
    '    <ellipse cx="41.8" cy="50.4" rx="3.4" ry="2.1" fill="var(--cat-white)" stroke="var(--cat-outline)" stroke-width="0.9"/>',
    '    <!-- Red bowtie -->',
    '    <g transform="translate(38, 30.5)">',
    '      <polygon points="-1,0 -6.4,-3.1 -5.8,3.1" fill="var(--cat-bow)"/>',
    '      <polygon points="1,0 6.4,-3.1 5.8,3.1" fill="var(--cat-bow)"/>',
    '      <circle cx="0" cy="0" r="1.9" fill="var(--cat-bow-knot)"/>',
    '    </g>',
    '    <!-- Seated Head -->',
    '    <g class="cat-sit-head">',
    '      <polygon points="28.5,17 27.8,7.8 35.8,13.2" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '      <polygon points="29.8,15.5 29.4,10.2 34,13.5" fill="var(--cat-ear-in)"/>',
    '      <polygon points="40.2,13.2 48.2,7.8 47.5,17" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '      <polygon points="42,13.5 46.6,10.2 46.2,15.5" fill="var(--cat-ear-in)"/>',
    '      <ellipse cx="38" cy="21" rx="10.6" ry="9" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '      <path d="M33.8 13.4 L34.6 17 M38 12.6 L38 16 M42.2 13.4 L41.4 17" stroke="var(--cat-stripe)" stroke-width="1.35" stroke-linecap="round"/>',
    '      <!-- White forehead blaze & muzzle -->',
    '      <path d="M38 15.2 L36.4 20.6 L39.6 20.6 Z" fill="var(--cat-white)"/>',
    '      <ellipse cx="38" cy="24.8" rx="6.2" ry="4.2" fill="var(--cat-white)"/>',
    '      <g class="cat-eyes">',
    '        <ellipse cx="33.8" cy="20.4" rx="2.1" ry="2.2" fill="var(--cat-eye)"/>',
    '        <ellipse cx="42.2" cy="20.4" rx="2.1" ry="2.2" fill="var(--cat-eye)"/>',
    '        <ellipse cx="33.8" cy="20.4" rx="0.95" ry="1.6" fill="#1a1a1a"/>',
    '        <ellipse cx="42.2" cy="20.4" rx="0.95" ry="1.6" fill="#1a1a1a"/>',
    '        <circle cx="33.1" cy="19.6" r="0.6" fill="#ffffff"/>',
    '        <circle cx="41.5" cy="19.6" r="0.6" fill="#ffffff"/>',
    '      </g>',
    '      <polygon points="37,23.2 39,23.2 38,24.5" fill="var(--cat-pink)"/>',
    '      <path d="M38 24.5 Q36.6 26.1 35.2 25.3 M38 24.5 Q39.4 26.1 40.8 25.3" fill="none" stroke="var(--cat-stripe)" stroke-width="0.95" stroke-linecap="round"/>',
    '      <path d="M31 24.4 L25 23.6 M31 26 L25.4 26.6 M45 24.4 L51 23.6 M45 26 L50.6 26.6" stroke="var(--cat-whisker)" stroke-width="0.75" stroke-linecap="round"/>',
    '    </g>',
    '  </g>',

    '  <!-- SLEEPING STRETCHED POSE (inspired by photo 3) -->',
    '  <g class="cat-pose cat-pose-sleep">',
    '    <!-- Stretched back white paws -->',
    '    <path d="M16 47 L7.5 47.5" stroke="var(--cat-outline)" stroke-width="6.2" stroke-linecap="round"/>',
    '    <path d="M16 47 L7.5 47.5" stroke="var(--cat-white)" stroke-width="4.4" stroke-linecap="round"/>',
    '    <path d="M18 50.5 L10 51" stroke="var(--cat-outline)" stroke-width="5.8" stroke-linecap="round"/>',
    '    <path d="M18 50.5 L10 51" stroke="var(--cat-white-dim)" stroke-width="4" stroke-linecap="round"/>',
    '    <!-- Sleeping tabby loaf body -->',
    '    <g class="cat-sleep-breathe">',
    '      <ellipse cx="32" cy="43.5" rx="18" ry="8.8" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '      <path d="M22 49.8 C28 52.6 38 52.4 45 49.2" fill="none" stroke="var(--cat-white)" stroke-width="3.2" stroke-linecap="round"/>',
    '      <!-- Stripes -->',
    '      <path d="M22 36.8 C23.2 40 23.2 43.2 22 46.2 M27.5 35.2 C28.6 39 28.6 43 27.5 46.8 M33 34.9 C34 38.8 34 43 33 46.8 M38.5 35.5 C39.4 39.2 39.2 42.8 38.4 46" fill="none" stroke="var(--cat-stripe)" stroke-width="2.1" stroke-linecap="round"/>',
    '    </g>',
    '    <!-- Stretched front white socks -->',
    '    <path d="M51 48.2 L65.5 49" stroke="var(--cat-outline)" stroke-width="6.4" stroke-linecap="round"/>',
    '    <path d="M51 48.2 L65.5 49" stroke="var(--cat-white)" stroke-width="4.6" stroke-linecap="round"/>',
    '    <path d="M50 51.4 L63 52" stroke="var(--cat-outline)" stroke-width="5.8" stroke-linecap="round"/>',
    '    <path d="M50 51.4 L63 52" stroke="var(--cat-white-dim)" stroke-width="4" stroke-linecap="round"/>',
    '    <!-- Resting head -->',
    '    <polygon points="48.5,38.5 49,31 55,35.5" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '    <polygon points="56.5,35.5 62,31.2 61.8,39" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1" stroke-linejoin="round"/>',
    '    <ellipse cx="55.6" cy="42.5" rx="9" ry="7.4" fill="var(--cat-fur)" stroke="var(--cat-outline)" stroke-width="1.1"/>',
    '    <path d="M57.2 37.8 L55.8 42.2 L58.6 42.2 Z" fill="var(--cat-white)"/>',
    '    <ellipse cx="57.8" cy="45.6" rx="5.2" ry="3.2" fill="var(--cat-white)"/>',
    '    <!-- Closed sleeping eyes -->',
    '    <path d="M51.5 42.2 Q53.5 44 55.4 42.2 M59 42.2 Q61 44 62.8 42.2" fill="none" stroke="var(--cat-stripe)" stroke-width="1.35" stroke-linecap="round"/>',
    '    <polygon points="57.2,44.4 59,44.4 58.1,45.5" fill="var(--cat-pink)"/>',
    '    <!-- Red bowtie resting at neck (photo 3) -->',
    '    <g transform="translate(46.2, 43.2) rotate(-18)">',
    '      <polygon points="-1,0 -6.2,-3.2 -5.5,3.2" fill="var(--cat-bow)"/>',
    '      <polygon points="1,0 6.2,-3.2 5.5,3.2" fill="var(--cat-bow)"/>',
    '      <circle cx="0" cy="0" r="1.9" fill="var(--cat-bow-knot)"/>',
    '    </g>',
    '    <!-- Gentle floating Zs -->',
    '    <text class="cat-zzz cat-zzz-1" x="62" y="30" font-size="8" font-family="var(--font-mono)" font-weight="700">z</text>',
    '    <text class="cat-zzz cat-zzz-2" x="67" y="23" font-size="10" font-family="var(--font-mono)" font-weight="700">z</text>',
    '  </g>',
    '</svg>'
  ].join('');

  var stage = document.createElement('div');
  stage.id = 'cat-widget';
  stage.className = 'cat-stage';
  stage.setAttribute('aria-hidden', 'true');

  var pet = document.createElement('button');
  pet.type = 'button';
  pet.className = 'cat-pet is-sit';
  pet.setAttribute('aria-label', 'Say hi to my cat');
  pet.title = 'Click to pet';
  pet.innerHTML = CAT_SVG + '<span class="cat-emote" aria-hidden="true"></span>';

  stage.appendChild(pet);
  document.body.appendChild(stage);

  var emoteEl = pet.querySelector('.cat-emote');
  var emoteTimer = null;

  function showEmote(symbol) {
    if (!emoteEl) return;
    emoteEl.textContent = symbol;
    emoteEl.classList.remove('is-pop');
    void emoteEl.offsetWidth;
    emoteEl.classList.add('is-pop');
    clearTimeout(emoteTimer);
    emoteTimer = setTimeout(function () {
      emoteEl.classList.remove('is-pop');
    }, 950);
  }

  // Roam cleanly inside a cozy 200px bottom-right strip
  var TRACK_WIDTH = 200;
  var posX = 120; // 0 = left edge of corner strip, TRACK_WIDTH = right edge
  var dir = -1;   // -1 = facing/walking left, 1 = facing/walking right
  var state = 'sit'; // 'walk' | 'sit' | 'sleep'
  var targetX = posX;
  var stateUntil = 0;
  var lastTime = 0;

  function setState(next) {
    state = next;
    pet.classList.remove('is-walk', 'is-sit', 'is-sleep');
    pet.classList.add('is-' + next);
  }

  function renderTransform() {
    var flip = (state === 'walk' && dir < 0) ? -1 : 1;
    pet.style.transform = 'translate3d(' + posX.toFixed(1) + 'px, 0, 0) scaleX(' + flip + ')';
    // Keep emote unflipped
    if (emoteEl) {
      emoteEl.style.transform = 'scaleX(' + flip + ')';
    }
  }

  function pickNextState(now) {
    var r = Math.random();
    if (state === 'walk') {
      if (r < 0.65) {
        setState('sit');
        stateUntil = now + 2600 + Math.random() * 3000;
      } else {
        setState('sleep');
        stateUntil = now + 4500 + Math.random() * 4000;
      }
    } else if (state === 'sleep') {
      setState('sit');
      stateUntil = now + 1800 + Math.random() * 1800;
    } else {
      // From sit -> usually start strolling
      if (r < 0.78) {
        // Choose a target at least 48px away
        var candidate = Math.random() * TRACK_WIDTH;
        if (Math.abs(candidate - posX) < 48) {
          candidate = posX > TRACK_WIDTH / 2 ? 12 + Math.random() * 50 : TRACK_WIDTH - 12 - Math.random() * 50;
        }
        targetX = Math.max(0, Math.min(TRACK_WIDTH, candidate));
        dir = targetX >= posX ? 1 : -1;
        setState('walk');
        stateUntil = now + 9000;
      } else {
        setState('sleep');
        stateUntil = now + 4500 + Math.random() * 3500;
      }
    }
    renderTransform();
  }

  pet.addEventListener('click', function () {
    showEmote(state === 'sleep' ? '!' : '♥');
    if (reducedMotion) return;
    if (state === 'sleep') {
      setState('sit');
      stateUntil = performance.now() + 1400;
      renderTransform();
    } else {
      // Trot over to the other side happily
      targetX = posX > TRACK_WIDTH / 2 ? 10 + Math.random() * 40 : TRACK_WIDTH - 10 - Math.random() * 40;
      dir = targetX >= posX ? 1 : -1;
      setState('walk');
      stateUntil = performance.now() + 8000;
      renderTransform();
    }
  });

  renderTransform();

  if (reducedMotion) {
    setState('sit');
    return;
  }

  // Start strolling shortly after page load so the visitor notices it gently
  stateUntil = performance.now() + 1600;

  function tick(now) {
    if (!document.hidden) {
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (state === 'walk') {
        var speed = 34; // calm, natural stroll (px/s)
        var step = speed * dt;
        var diff = targetX - posX;
        if (Math.abs(diff) <= step) {
          posX = targetX;
          pickNextState(now);
        } else {
          posX += Math.sign(diff) * step;
          renderTransform();
        }
      } else if (now >= stateUntil) {
        pickNextState(now);
      }
    } else {
      lastTime = 0;
    }
    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
