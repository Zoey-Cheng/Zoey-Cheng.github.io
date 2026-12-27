(function () {
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  var navToggle = document.getElementById('nav-toggle');
  var mobileNav = document.getElementById('mobile-nav');

  // Theme toggle with localStorage persistence
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var isDark = root.getAttribute('data-theme') === 'dark';
      if (isDark) {
        root.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
      } else {
        root.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
      }
    });
  }

  // Mobile navigation drawer toggle
  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    mobileNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        mobileNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Scroll-spy for both desktop sidebar TOC and mobile drawer links
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-link'));
  var seenIds = {};
  var sections = tocLinks
    .map(function (link) {
      var id = link.getAttribute('href').slice(1);
      if (seenIds[id]) return null;
      seenIds[id] = true;
      return document.getElementById(id);
    })
    .filter(Boolean);

  if (sections.length > 0) {
    var setActive = function (id) {
      tocLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
      });
    };

    var updateActive = function () {
      if (window.scrollY < 40) {
        setActive(sections[0].id);
        return;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        setActive(sections[sections.length - 1].id);
        return;
      }
      var current = sections[0].id;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= 130) {
          current = sections[i].id;
        }
      }
      setActive(current);
    };

    var ticking = false;
    var onScroll = function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(function () {
          updateActive();
          ticking = false;
        });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateActive();
  }
  // Async Noto Sans SC fallback on Windows/Linux Chinese page (macOS uses native SF Pro + PingFang SC)
  if ((root.getAttribute('lang') || '').toLowerCase().indexOf('zh') === 0 && !/Mac|iPhone|iPad/i.test(navigator.platform || '') && !document.getElementById('zh-sans-font')) {
    var GOOGLE_FONT = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600&display=swap';
    var MIRROR_FONT = 'https://fonts.loli.net/css2?family=Noto+Sans+SC:wght@400;500;600&display=swap';
    var fontSettled = false;

    var injectFont = function (href, id) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.id = id;
      document.head.appendChild(link);
      return link;
    };

    var useMirror = function () {
      if (fontSettled) return;
      fontSettled = true;
      injectFont(MIRROR_FONT, 'zh-sans-font-mirror');
    };

    var primaryFont = injectFont(GOOGLE_FONT, 'zh-sans-font');
    primaryFont.onload = function () { fontSettled = true; };
    primaryFont.onerror = useMirror;
    setTimeout(useMirror, 1500);
  }
})();
