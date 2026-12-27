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
  // Async LXGW WenKai (regular + real bold) on Chinese page (jsDelivr -> unpkg fallback)
  if ((root.getAttribute('lang') || '').toLowerCase().indexOf('zh') === 0 && !document.getElementById('zh-wenkai-reg')) {
    var PRIMARY_BASE = 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/';
    var FALLBACK_BASE = 'https://unpkg.com/lxgw-wenkai-webfont@1.7.0/';
    var fontSettled = false;

    var injectFont = function (href, id) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.id = id;
      document.head.appendChild(link);
      return link;
    };

    var useFallback = function () {
      if (fontSettled) return;
      fontSettled = true;
      injectFont(FALLBACK_BASE + 'lxgwwenkai-regular.css', 'zh-wenkai-reg-fb');
      injectFont(FALLBACK_BASE + 'lxgwwenkai-bold.css', 'zh-wenkai-bold-fb');
    };

    var regLink = injectFont(PRIMARY_BASE + 'lxgwwenkai-regular.css', 'zh-wenkai-reg');
    injectFont(PRIMARY_BASE + 'lxgwwenkai-bold.css', 'zh-wenkai-bold');
    regLink.onload = function () { fontSettled = true; };
    regLink.onerror = useFallback;
    setTimeout(useFallback, 2000);
  }
})();
