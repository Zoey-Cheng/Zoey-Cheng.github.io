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

  if ('IntersectionObserver' in window && sections.length > 0) {
    var setActive = function (id) {
      tocLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
      });
    };

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        });
      },
      { rootMargin: '-14% 0px -72% 0px', threshold: 0 }
    );

    sections.forEach(function (sec) {
      observer.observe(sec);
    });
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
