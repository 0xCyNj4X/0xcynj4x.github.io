(function () {
  var THEME_COOKIE = 'cynj4x_theme';

  /* Clean legacy caches/localStorage/sessionStorage so only the explicit theme cookie persists */
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (reg) { reg.unregister(); });
      });
    }
    if ('caches' in window) {
      caches.keys().then(function (keys) {
        keys.forEach(function (k) { caches.delete(k); });
      });
    }
    if (window.localStorage) {
      Object.keys(localStorage).forEach(function (k) {
        if (k === 'cynj4x-theme' || k === 'theme' || k.indexOf('cynj4x-') === 0) {
          localStorage.removeItem(k);
        }
      });
    }
    if (window.sessionStorage) {
      sessionStorage.removeItem('mode');
      sessionStorage.removeItem('cynj4x-archive-ctx');
    }
  } catch (e) {}

  function getThemeCookie() {
    try {
      var parts = (document.cookie || '').split(';');
      for (var i = 0; i < parts.length; i++) {
        var kv = parts[i].trim().split('=');
        if (kv[0] === THEME_COOKIE) {
          var val = decodeURIComponent(kv.slice(1).join('='));
          if (val === 'light' || val === 'dark') return val;
        }
      }
    } catch (e) {}
    return null;
  }

  function setThemeCookie(mode) {
    try {
      document.cookie = THEME_COOKIE + '=' + encodeURIComponent(mode) + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (e) {}
  }

  function getSystemTheme() {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
    return 'dark';
  }

  function getInitialTheme() {
    return getThemeCookie() || getSystemTheme();
  }

  function getCurrentTheme() {
    var attr = document.documentElement.getAttribute('data-mode') || document.documentElement.getAttribute('data-bs-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return getInitialTheme();
  }

  var SUN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>' +
    '</svg>';
  var MOON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>' +
    '</svg>';

  function applyTheme(mode) {
    document.documentElement.setAttribute('data-mode', mode);
    document.documentElement.setAttribute('data-bs-theme', mode);
    var btn = document.getElementById('custom-theme-toggle');
    if (btn) {
      var nextLabel = mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      btn.innerHTML = mode === 'dark' ? SUN_SVG : MOON_SVG;
      btn.setAttribute('title', nextLabel);
      btn.setAttribute('aria-label', nextLabel);
    }
  }

  applyTheme(getInitialTheme());

  try {
    if (window.matchMedia) {
      var sysQuery = window.matchMedia('(prefers-color-scheme: light)');
      var onSysChange = function () {
        if (!getThemeCookie()) applyTheme(getSystemTheme());
      };
      if (sysQuery.addEventListener) sysQuery.addEventListener('change', onSysChange);
      else if (sysQuery.addListener) sysQuery.addListener(onSysChange);
    }
  } catch (e) {}

  /* Fullscreen terminal boot splash: shows ONCE per new visit / new tab on ANY URL, skipped on reload/internal navigation */
  (function initTerminalSplash() {
    var TAB_MARKER = 'cynj4x_visited';
    var path = '/';
    try {
      path = window.location.pathname || '/';
    } catch (e) {}

    /* Skip on browser page reload (F5 / Ctrl+R / Cmd+R) */
    try {
      var navEntries = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation') : [];
      if (navEntries && navEntries.length && (navEntries[0].type === 'reload' || navEntries[0].type === 'back_forward')) {
        window.name = TAB_MARKER;
        return;
      }
      if (window.performance && performance.navigation && performance.navigation.type !== 0) {
        window.name = TAB_MARKER;
        return;
      }
    } catch (e) {}

    /* Skip when already visited inside this browser tab or opened from another page of the same site */
    try {
      if (window.name === TAB_MARKER) return;
      if (document.referrer && new URL(document.referrer).origin === window.location.origin) {
        window.name = TAB_MARKER;
        return;
      }
      window.name = TAB_MARKER;
    } catch (e) {}

    var safePath = path.replace(/["<>]/g, '');
    var targetLabel = (path === '/' || path === '/index.html') ? '~/write-ups/' : ('~' + safePath);

    var bootStart = Date.now();
    var dismissed = false;

    var splash = document.createElement('div');
    splash.id = 'term-splash';
    splash.setAttribute('role', 'status');
    splash.setAttribute('aria-label', "Loading 0xCyNj4X's Write-Ups Terminal");
    splash.innerHTML =
      '<div class="term-splash-screen">' +
        '<div class="term-splash-bar">' +
          '<span class="term-splash-dots">' +
            '<span class="dot-r"></span><span class="dot-y"></span><span class="dot-g"></span>' +
          '</span>' +
          '<span class="term-splash-title">0xCyNj4X@CyberSec</span>' +
          '<span class="term-splash-spacer">[skip]</span>' +
        '</div>' +
        '<div class="term-splash-body">' +
          '<div class="term-splash-banner">0xCyNj4X_Write-Ups :: SOC &amp; Threat Research Environment</div>' +
          '<div class="term-splash-sub">Junior SOC Analyst Knowledge Base // Write-Ups, Flashcards &amp; Triage Drills</div>' +
          '<div class="term-splash-cmd">' +
            '<span class="cmd-user">0xCyNj4X@CyberSec</span>' +
            '<span class="cmd-sep">:~$</span>&nbsp;' +
            '<span class="cmd-exec">./boot_writeups.sh --verify --target "' + targetLabel + '"</span>' +
            '<span class="term-splash-cursor" aria-hidden="true"></span>' +
          '</div>' +
          '<div class="term-splash-logs">' +
            '<div class="term-splash-line is-1"><span class="ok">[ OK ]</span> Booting CyberSec terminal UI kernel...</div>' +
            '<div class="term-splash-line is-2"><span class="ok">[ OK ]</span> Loading JetBrains Mono typography &amp; active theme profile...</div>' +
            '<div class="term-splash-line is-3"><span class="ok">[ OK ]</span> Verifying syntax highlighters &amp; codeblock terminal headers...</div>' +
            '<div class="term-splash-line is-4"><span class="ok">[ OK ]</span> Mounting ~/write-ups/ posts, categories &amp; tag taxonomy...</div>' +
            '<div class="term-splash-line is-5"><span class="ok">[ OK ]</span> Indexing interactive flashcards &amp; multi-select triage quizzes...</div>' +
            '<div class="term-splash-line is-6"><span class="ok">[ OK ]</span> Building unified full-content search index...</div>' +
            '<div class="term-splash-line is-7"><span class="ok">[ OK ]</span> Arming spoiler shields, callouts &amp; stateless checklists...</div>' +
            '<div class="term-splash-line is-8"><span class="ok">[ OK ]</span> Workspace initialized. Opening ' + targetLabel + '...</div>' +
          '</div>' +
          '<div class="term-splash-progress-wrap">' +
            '<div class="term-splash-progress-meta"><span>Initializing interactive session</span><span>100%</span></div>' +
            '<div class="term-splash-progress"><div class="term-splash-fill"></div></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.documentElement.appendChild(splash);

    function dismissSplash() {
      if (dismissed) return;
      dismissed = true;
      splash.classList.add('is-done');
      setTimeout(function () {
        if (splash && splash.parentNode) splash.parentNode.removeChild(splash);
      }, 300);
    }

    splash.addEventListener('click', dismissSplash);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') dismissSplash();
    }, { once: true });

    function scheduleDismiss() {
      var elapsed = Date.now() - bootStart;
      var minShowMs = 3950;
      var wait = Math.max(0, minShowMs - elapsed);
      setTimeout(dismissSplash, wait);
    }

    if (document.readyState === 'complete') scheduleDismiss();
    else window.addEventListener('load', scheduleDismiss);

    setTimeout(dismissSplash, 4800);
  })();

  /* Persistent completed-post tracker stored in cynj4x_read_posts cookie */
  (function initReadCookieTracker() {
    var READ_COOKIE = 'cynj4x_read_posts';

    function normalizePath(p) {
      try {
        var u = new URL(p || '/', window.location.origin);
        return decodeURIComponent(u.pathname || '/').replace(/\/+$/, '') || '/';
      } catch (e) {
        return String(p || '/').replace(/\/+$/, '') || '/';
      }
    }

    function hashPath(p) {
      var str = normalizePath(p);
      var h = 0x811c9dc5;
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
      }
      return h.toString(36);
    }

    function readCookieMap() {
      var map = {};
      try {
        var parts = (document.cookie || '').split(';');
        for (var i = 0; i < parts.length; i++) {
          var kv = parts[i].trim().split('=');
          if (kv[0] === READ_COOKIE) {
            var raw = decodeURIComponent(kv.slice(1).join('='));
            raw.split(',').forEach(function (tok) {
              var t = tok.trim();
              if (t) map[t] = true;
            });
          }
        }
      } catch (e) {}
      return map;
    }

    function writeCookieMap(map) {
      try {
        var list = Object.keys(map);
        /* Keep cookie well under 4KB browser limit */
        if (list.length > 350) list = list.slice(list.length - 350);
        document.cookie = READ_COOKIE + '=' + encodeURIComponent(list.join(',')) + '; path=/; max-age=31536000; SameSite=Lax';
      } catch (e) {}
    }

    window.CyNj4xReadTracker = {
      markRead: function (url) {
        if (!url) return;
        var map = readCookieMap();
        var key = hashPath(url);
        if (!map[key]) {
          map[key] = true;
          writeCookieMap(map);
        }
      },
      isRead: function (url) {
        if (!url) return false;
        var map = readCookieMap();
        return Boolean(map[hashPath(url)]);
      }
    };
  })();

  function mountThemeToggle() {
    try {
      var topbar = document.getElementById('topbar');
      if (!topbar || document.getElementById('custom-theme-toggle')) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'custom-theme-toggle';

      var searchEl = topbar.querySelector('search');
      if (searchEl && searchEl.parentNode === topbar) {
        searchEl.insertAdjacentElement('afterend', btn);
      } else {
        topbar.appendChild(btn);
      }

      btn.addEventListener('click', function () {
        var next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        setThemeCookie(next);
      });

      applyTheme(getCurrentTheme());
    } catch (e) {
      console.error('Theme toggle error:', e);
    }
  }

  if (document.readyState !== 'loading') mountThemeToggle();
  else document.addEventListener('DOMContentLoaded', mountThemeToggle);
  window.addEventListener('load', mountThemeToggle);

  /* Global scrollbar autohide: reveal ONLY during active scroll or when hovering a scrollbar edge */
  (function initScrollAutohide() {
    var timers = new WeakMap();
    var isRootScrolling = false;
    var isEdgeHover = false;

    function syncRootThumb() {
      document.documentElement.style.setProperty(
        '--t-root-scroll-thumb',
        (isRootScrolling || isEdgeHover) ? 'var(--t-scroll-thumb)' : 'transparent'
      );
    }

    function flashRootScroll(delayMs) {
      isRootScrolling = true;
      document.documentElement.classList.add('is-scrolling');
      syncRootThumb();
      var prev = timers.get(document.documentElement);
      if (prev) clearTimeout(prev);
      timers.set(document.documentElement, setTimeout(function () {
        isRootScrolling = false;
        document.documentElement.classList.remove('is-scrolling');
        syncRootThumb();
        timers.delete(document.documentElement);
      }, delayMs || 1050));
    }

    function flashScroll(el, delayMs) {
      if (!el || !el.classList) return;
      if (el === document.documentElement || el === document.body) {
        flashRootScroll(delayMs);
        return;
      }
      el.classList.add('is-scrolling');
      var prev = timers.get(el);
      if (prev) clearTimeout(prev);
      timers.set(el, setTimeout(function () {
        el.classList.remove('is-scrolling');
        timers.delete(el);
      }, delayMs || 950));
    }

    window.addEventListener('scroll', function () {
      flashRootScroll(1050);
    }, { passive: true });

    document.addEventListener('scroll', function (e) {
      var target = e.target;
      if (!target || target === document || target === window || target === document.documentElement || target === document.body) {
        flashRootScroll(1050);
      } else if (target.nodeType === 1) {
        flashScroll(target, 950);
      }
    }, true);

    document.addEventListener('mousemove', function (e) {
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      isEdgeHover = (vw - e.clientX <= 22) || (vh - e.clientY <= 18);
      document.documentElement.classList.toggle('is-scroll-edge', isEdgeHover);
      syncRootThumb();
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      isEdgeHover = false;
      document.documentElement.classList.remove('is-scroll-edge');
      syncRootThumb();
    });
  })();
})();
