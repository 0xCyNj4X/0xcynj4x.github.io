(function () {
  var headings = [];

  function renameTocTitle() {
    var popupLabel = document.querySelector('#toc-popup .header .label');
    if (popupLabel) {
      popupLabel.textContent = 'Terminal';
    }
  }

  function setBlogBlur(open) {
    document.body.classList.toggle('toc-popup-open', Boolean(open));
  }

  function closeMobileTocPopup() {
    var popup = document.getElementById('toc-popup');
    if (popup) {
      popup.removeAttribute('closing');
      try {
        if (typeof popup.close === 'function' && popup.open) popup.close();
        else popup.removeAttribute('open');
      } catch (e) {
        popup.removeAttribute('open');
      }
    }
    document.documentElement.classList.remove('overflow-hidden');
    document.body.classList.remove('overflow-hidden');
    setBlogBlur(false);
  }

  function openMobileTocPopup() {
    buildToc();
    var popup = document.getElementById('toc-popup');
    if (!popup) return;
    popup.removeAttribute('closing');
    setBlogBlur(true);
    document.documentElement.classList.add('overflow-hidden');
    document.body.classList.add('overflow-hidden');
    try {
      if (typeof popup.showModal === 'function') {
        if (!popup.open) popup.showModal();
      } else {
        popup.setAttribute('open', '');
      }
    } catch (e) {
      popup.setAttribute('open', '');
    }
    var closeBtn = document.getElementById('toc-popup-close');
    if (closeBtn) closeBtn.blur();
    updateActiveHeading();
    var activeItem = popup.querySelector('.custom-toc-link.custom-toc-active');
    if (activeItem) {
      try { activeItem.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
  }

  function updateActiveHeading() {
    if (!headings.length) return;
    var currentId = headings[0].id;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top <= 160) currentId = headings[i].id;
      else break;
    }

    document.querySelectorAll('.custom-toc-link').forEach(function (link) {
      var active = link.getAttribute('href') === '#' + currentId;
      link.classList.toggle('custom-toc-active', active);
      var li = link.closest('li');
      if (li) li.classList.toggle('is-active-li', active);
    });

    document.querySelectorAll('.toc-minimap-bar').forEach(function (bar) {
      bar.classList.toggle('custom-toc-active', bar.getAttribute('data-target') === currentId);
    });
  }

  function getPageTocCommand() {
    var cmd = '';
    var breadcrumb = document.getElementById('breadcrumb');
    if (breadcrumb) {
      var baseCmd = breadcrumb.getAttribute('data-base-cmd');
      if (baseCmd && baseCmd.trim()) cmd = baseCmd.trim();
      else {
        var cmdNode = breadcrumb.querySelector('.term-prompt-cmd');
        if (cmdNode && cmdNode.textContent.trim()) cmd = cmdNode.textContent.trim();
      }
    }
    if (!cmd) {
      var h1 = document.querySelector('article:not(.card-wrapper) header h1');
      var title = h1 ? h1.textContent.trim() : '';
      cmd = title ? ('cat ~/write-ups/"' + title + '"') : 'cat ~/write-ups';
    }
    cmd = cmd.replace(/\/+$/, '');
    if (!/\/\.toc$/.test(cmd)) cmd += '/.toc';
    return cmd;
  }

  function createTerminalCommandBar(count) {
    var cmd = document.createElement('div');
    cmd.className = 'toc-terminal-cmd';

    var left = document.createElement('span');
    left.className = 'toc-terminal-cmd-left';

    var user = document.createElement('span');
    user.className = 'toc-cmd-user';
    user.textContent = '0xCyNj4X@CyberSec';

    var sep = document.createElement('span');
    sep.className = 'toc-cmd-sep';
    sep.textContent = ':~$ ';

    var text = document.createElement('span');
    text.className = 'toc-cmd-text';
    text.textContent = getPageTocCommand();

    left.appendChild(user);
    left.appendChild(sep);
    left.appendChild(text);

    var cnt = document.createElement('span');
    cnt.className = 'toc-cmd-count';
    cnt.textContent = '[' + count + (count === 1 ? ' entry]' : ' entries]');

    cmd.appendChild(left);
    cmd.appendChild(cnt);
    return cmd;
  }

  function buildToc() {
    try {
      var selector = [
        'article:not(.card-wrapper):not(.study-article) .content h1:not([data-toc-skip])',
        'article:not(.card-wrapper):not(.study-article) .content h2:not([data-toc-skip])',
        'article:not(.card-wrapper):not(.study-article) .content h3:not([data-toc-skip])',
        'article:not(.card-wrapper):not(.study-article) .content h4:not([data-toc-skip])',
        'article:not(.card-wrapper):not(.study-article) .content h5:not([data-toc-skip])',
        'article:not(.card-wrapper):not(.study-article) .content h6:not([data-toc-skip])'
      ].join(', ');

      headings = Array.prototype.slice.call(document.querySelectorAll(selector));
      renameTocTitle();

      var staleInline = document.getElementById('post-inline-toc');
      if (staleInline) staleInline.remove();

      if (!headings.length) return;

      var minLevel = 6;
      headings.forEach(function (h) {
        var lvl = parseInt(h.tagName.substring(1), 10);
        if (lvl < minLevel) minLevel = lvl;
      });

      function createList(isMobilePopup) {
        var ol = document.createElement('ol');
        ol.className = 'custom-toc-list';
        var counters = [];

        headings.forEach(function (h, i) {
          if (!h.id) h.id = 'heading-' + i;
          var depth = Math.max(0, parseInt(h.tagName.substring(1), 10) - minLevel);
          var nextH = headings[i + 1];
          var nextDepth = nextH ? Math.max(0, parseInt(nextH.tagName.substring(1), 10) - minLevel) : 0;

          while (counters.length <= depth) counters.push(0);
          counters[depth] += 1;
          counters = counters.slice(0, depth + 1);
          var outlineNum = counters.join('.') + '.';

          var li = document.createElement('li');
          li.className = 'custom-toc-item' + (depth > 0 ? ' is-sub' : '') + (depth > 0 && nextDepth < depth ? ' is-last-sub' : '');
          if (depth > 0) li.style.setProperty('--toc-depth', String(depth));

          var a = document.createElement('a');
          a.href = '#' + h.id;
          a.className = 'custom-toc-link';

          var prefix = document.createElement('span');
          prefix.className = 'custom-toc-cli-prefix';
          prefix.textContent = outlineNum;
          a.appendChild(prefix);

          var labelSpan = document.createElement('span');
          labelSpan.className = 'custom-toc-text';
          labelSpan.textContent = h.textContent.trim();
          a.appendChild(labelSpan);

          a.addEventListener('click', function (e) {
            var targetEl = document.getElementById(h.id);
            if (!targetEl) return;
            e.preventDefault();
            e.stopPropagation();
            if (isMobilePopup) closeMobileTocPopup();
            else setBlogBlur(false);
            if (window.history && typeof window.history.replaceState === 'function') {
              window.history.replaceState(null, '', '#' + h.id);
            }
            setTimeout(function () {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, isMobilePopup ? 25 : 0);
          });

          li.appendChild(a);
          ol.appendChild(li);
        });

        return ol;
      }

      function createMinimap() {
        var map = document.createElement('div');
        map.className = 'toc-minimap';
        map.setAttribute('aria-label', 'Table of Contents');
        map.setAttribute('role', 'button');
        map.setAttribute('tabindex', '0');

        headings.forEach(function (h, i) {
          if (!h.id) h.id = 'heading-' + i;
          var depth = Math.max(0, parseInt(h.tagName.substring(1), 10) - minLevel);
          var bar = document.createElement('a');
          bar.href = '#' + h.id;
          bar.className = 'toc-minimap-bar';
          bar.setAttribute('data-target', h.id);
          bar.setAttribute('title', h.textContent.trim());
          bar.style.width = (depth === 0 ? 24 : (depth === 1 ? 15 : 9)) + 'px';
          map.appendChild(bar);
        });

        map.addEventListener('click', function (e) {
          if (window.innerWidth < 850) {
            e.preventDefault();
            e.stopPropagation();
            openMobileTocPopup();
          }
        });

        map.addEventListener('keydown', function (e) {
          if (window.innerWidth < 850 && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            openMobileTocPopup();
          }
        });

        return map;
      }

      /* Floating minimap (mobile tap -> #toc-popup; desktop hover -> .toc-flyout) */
      if (!document.getElementById('custom-floating-toc')) {
        var container = document.createElement('div');
        container.id = 'custom-floating-toc';

        var flyoutWrap = document.createElement('div');
        flyoutWrap.className = 'toc-flyout-wrap';

        var flyout = document.createElement('div');
        flyout.className = 'toc-flyout';
        flyout.setAttribute('role', 'region');
        flyout.setAttribute('aria-label', 'Terminal Table of Contents');

        var header = document.createElement('div');
        header.className = 'toc-flyout-header';

        var dots = document.createElement('span');
        dots.className = 'toc-flyout-dots';
        dots.innerHTML =
          '<span class="toc-flyout-dot-red"></span>' +
          '<span class="toc-flyout-dot-yellow"></span>' +
          '<span class="toc-flyout-dot-green"></span>';

        var title = document.createElement('span');
        title.className = 'toc-flyout-title';
        title.textContent = 'Terminal';

        var spacer = document.createElement('span');
        spacer.className = 'toc-flyout-spacer';
        spacer.setAttribute('aria-hidden', 'true');

        header.appendChild(dots);
        header.appendChild(title);
        header.appendChild(spacer);

        var body = document.createElement('div');
        body.className = 'toc-flyout-body';
        body.appendChild(createTerminalCommandBar(headings.length));
        body.appendChild(createList(false));

        flyout.appendChild(header);
        flyout.appendChild(body);
        flyoutWrap.appendChild(flyout);

        container.appendChild(flyoutWrap);
        container.appendChild(createMinimap());
        document.body.appendChild(container);

        container.addEventListener('mouseenter', function () {
          if (window.innerWidth >= 850) setBlogBlur(true);
        });
        container.addEventListener('mouseleave', function () {
          if (window.innerWidth >= 850) setBlogBlur(false);
        });
        container.addEventListener('focusin', function () {
          if (window.innerWidth >= 850) setBlogBlur(true);
        });
        container.addEventListener('focusout', function (e) {
          if (window.innerWidth >= 850 && !container.contains(e.relatedTarget)) setBlogBlur(false);
        });
      }

      /* Mobile terminal TOC popup (#toc-popup) */
      var popup = document.getElementById('toc-popup');
      var mobileToc = document.querySelector('#toc-popup-content');
      if (popup && mobileToc) {
        if (!mobileToc.querySelector('.custom-toc-list')) {
          mobileToc.innerHTML = '';
          mobileToc.appendChild(createTerminalCommandBar(headings.length));
          mobileToc.appendChild(createList(true));
        }

        if (!popup.getAttribute('data-custom-popup-bound')) {
          popup.setAttribute('data-custom-popup-bound', '1');
          popup.onclick = null;
          popup.oncancel = null;

          var closeBtn = document.getElementById('toc-popup-close');
          if (closeBtn) {
            closeBtn.onclick = null;
            closeBtn.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              closeMobileTocPopup();
            });
          }

          popup.addEventListener('click', function (e) {
            var rect = popup.getBoundingClientRect();
            if (
              e.clientX < rect.left || e.clientX > rect.right ||
              e.clientY < rect.top || e.clientY > rect.bottom
            ) {
              closeMobileTocPopup();
            }
          });

          popup.addEventListener('cancel', function (e) {
            e.preventDefault();
            closeMobileTocPopup();
          });
        }
      }

      updateActiveHeading();
      document.querySelectorAll('.toc-cmd-text').forEach(function (el) {
        el.textContent = getPageTocCommand();
      });
    } catch (e) {
      console.error('TOC build error:', e);
    }
  }

  if (document.readyState !== 'loading') buildToc();
  else document.addEventListener('DOMContentLoaded', buildToc);
  window.addEventListener('load', function () { buildToc(); setTimeout(buildToc, 400); });
  window.addEventListener('scroll', updateActiveHeading, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeMobileTocPopup();
    }
  });
})();
