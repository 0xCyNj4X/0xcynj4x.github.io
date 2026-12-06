(function () {
  function getNonCodeText(node) {
    var clone = node.cloneNode(true);
    clone.querySelectorAll('code, pre, kbd, script, style').forEach(function (el) { el.remove(); });
    return clone.textContent || '';
  }

  function countMarkers(text) {
    var m = text.match(/%%/g);
    return m ? m.length : 0;
  }

  function getTextNodes(el) {
    var list = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) {
      if (!n.parentElement || !n.parentElement.closest('code, pre, kbd, script, style')) {
        if (n.nodeValue && n.nodeValue.trim() !== '') list.push(n);
      }
    }
    return list;
  }

  function stripEdgeMarkers(el, fromEnd) {
    var nodes = getTextNodes(el);
    if (!nodes.length) return;
    var target = fromEnd ? nodes[nodes.length - 1] : nodes[0];
    target.nodeValue = fromEnd
      ? target.nodeValue.replace(/\s?%%\s*$/, '')
      : target.nodeValue.replace(/^\s*%%\s?/, '');
  }

  function isVisuallyEmpty(el) {
    return el.textContent.trim() === '' && !el.querySelector('img, svg, iframe, video, hr');
  }

  function renderSpoilersAndUnderlines() {
    try {
      var content = document.querySelector('article:not(.card-wrapper) .content');
      if (!content || content.getAttribute('data-spoilers-ready')) return;
      content.setAttribute('data-spoilers-ready', '1');

      /* Pass 1: Multi-paragraph / block spoilers delimited by %% ... %% */
      var children = Array.prototype.slice.call(content.children);
      for (var i = 0; i < children.length; i++) {
        var startEl = children[i];
        if (startEl.tagName !== 'P') continue;
        var startTxt = getNonCodeText(startEl).trim();
        if (startTxt.indexOf('%%') === 0 && countMarkers(startTxt) % 2 === 1) {
          var endIdx = -1;
          for (var j = i + 1; j < children.length; j++) {
            var endTxt = getNonCodeText(children[j]).trim();
            if (endTxt.slice(-2) === '%%' && countMarkers(endTxt) % 2 === 1) {
              endIdx = j;
              break;
            }
          }

          if (endIdx !== -1) {
            var block = document.createElement('div');
            block.className = 'term-spoiler term-spoiler-block';
            block.setAttribute('tabindex', '0');
            block.setAttribute('role', 'button');
            block.setAttribute('aria-label', 'Reveal spoiler');

            var badge = document.createElement('span');
            badge.className = 'term-spoiler-badge';
            badge.textContent = '[ SPOILER · CLICK TO REVEAL ]';

            var hideBtn = document.createElement('button');
            hideBtn.type = 'button';
            hideBtn.className = 'term-spoiler-hide';
            hideBtn.textContent = '[hide]';

            var inner = document.createElement('div');
            inner.className = 'term-spoiler-inner';

            block.appendChild(badge);
            block.appendChild(hideBtn);
            block.appendChild(inner);
            content.insertBefore(block, startEl);

            for (var k = i; k <= endIdx; k++) {
              var item = children[k];
              if (k === i) stripEdgeMarkers(item, false);
              if (k === endIdx) stripEdgeMarkers(item, true);
              if (isVisuallyEmpty(item)) item.remove();
              else inner.appendChild(item);
            }

            i = endIdx;
          }
        }
      }

      /* Pass 2: Inline & single-paragraph spoilers */
      content.querySelectorAll('p, li, td, th, blockquote').forEach(function (el) {
        if (!el.isConnected || getNonCodeText(el).indexOf('%%') === -1) return;

        var saved = [];
        var tmp = el.cloneNode(true);
        tmp.querySelectorAll('code, pre, kbd, script, style, img, svg, .term-spoiler').forEach(function (node) {
          var idx = saved.length;
          saved.push(node.outerHTML);
          node.parentNode.replaceChild(document.createTextNode('__SPTOKEN_' + idx + '__'), node);
        });

        var html = tmp.innerHTML;
        if (html.indexOf('%%') === -1) return;

        var replaced = html.replace(/%%([\s\S]+?)%%/g, function (_, innerHtml) {
          return '<span class="term-spoiler term-spoiler-inline" tabindex="0" role="button" aria-label="Reveal spoiler"><span class="term-spoiler-text">' + innerHtml + '</span><button type="button" class="term-spoiler-inline-hide" aria-label="Hide spoiler">[hide]</button></span>';
        });

        if (replaced !== html) {
          el.innerHTML = replaced.replace(/__SPTOKEN_(\d+)__/g, function (_, n) { return saved[parseInt(n, 10)]; });
        }
      });

      /* Pass 3: Convert Pages CMS ++underline++ syntax to <u> (skipping code blocks & C++) */
      content.querySelectorAll('p, li, td, th, blockquote, h1, h2, h3, h4, h5, h6').forEach(function (el) {
        if (!el.isConnected || getNonCodeText(el).indexOf('++') === -1) return;

        var saved = [];
        var tmp = el.cloneNode(true);
        tmp.querySelectorAll('code, pre, kbd, script, style, img, svg').forEach(function (node) {
          var idx = saved.length;
          saved.push(node.outerHTML);
          node.parentNode.replaceChild(document.createTextNode('__ULTOKEN_' + idx + '__'), node);
        });

        var html = tmp.innerHTML;
        if (html.indexOf('++') === -1) return;

        var replaced = html.replace(/(^|[^\w+])\+\+([^\s+]|[^\s+][\s\S]*?[^\s+])\+\+(?![\w+])/g, function (_, prefix, innerHtml) {
          return prefix + '<u class="term-underline">' + innerHtml + '</u>';
        });

        if (replaced !== html) {
          el.innerHTML = replaced.replace(/__ULTOKEN_(\d+)__/g, function (_, n) { return saved[parseInt(n, 10)]; });
        }
      });

      /* Pass 4: Convert inline [tip]...[/tip], [warning]...[/warning], [note]...[/note] and standalone [!TIP/WARNING/NOTE] callouts */
      var CALLOUT_META = {
        tip: { label: 'Tip', icon: 'fas fa-lightbulb' },
        warning: { label: 'Warning', icon: 'fas fa-triangle-exclamation' },
        note: { label: 'Note', icon: 'fas fa-circle-info' }
      };

      function buildCalloutIconHtml(meta) {
        return '<span class="term-callout-icon" role="img" aria-label="' + meta.label + '"><i class="' + meta.icon + '" aria-hidden="true"></i></span>';
      }

      content.querySelectorAll('p, li, td, th, blockquote').forEach(function (el) {
        if (!el.isConnected) return;
        var plain = getNonCodeText(el);
        var hasInlineCallout = /\[(tip|warning|note)\][\s\S]+?\[\/\1\]/i.test(plain);
        var blockMatch = el.tagName === 'P' ? plain.trim().match(/^\[!(TIP|WARNING|NOTE)\]\s*([\s\S]+)$/i) : null;
        if (!hasInlineCallout && !blockMatch) return;

        if (blockMatch && !hasInlineCallout) {
          var kindB = blockMatch[1].toLowerCase();
          var metaB = CALLOUT_META[kindB];
          var bodyHtml = el.innerHTML.replace(/^\s*\[!(?:TIP|WARNING|NOTE)\]\s*/i, '');
          var box = document.createElement('div');
          box.className = 'term-callout-block term-callout-' + kindB;
          box.innerHTML =
            buildCalloutIconHtml(metaB) +
            '<div class="term-callout-text">' + bodyHtml + '</div>';
          el.replaceWith(box);
          return;
        }

        var savedC = [];
        var tmpC = el.cloneNode(true);
        tmpC.querySelectorAll('code, pre, kbd, script, style, img, svg, .term-spoiler').forEach(function (node) {
          var idx = savedC.length;
          savedC.push(node.outerHTML);
          node.parentNode.replaceChild(document.createTextNode('__CLTOKEN_' + idx + '__'), node);
        });

        /* Unwrap accidental TipTap auto-links wrapping callout tags like <a href="...">[/warning]</a> */
        var htmlC = tmpC.innerHTML.replace(/<a\b[^>]*>(\[\/?(?:tip|warning|note)\])<\/a>/gi, '$1');
        var replacedC = htmlC.replace(/\[(tip|warning|note)\]([\s\S]+?)\[\/\1\]/gi, function (_, kindRaw, innerHtml) {
          var kind = kindRaw.toLowerCase();
          var meta = CALLOUT_META[kind];
          if (!meta) return innerHtml;
          return '<span class="term-callout-inline term-callout-' + kind + '">' +
            buildCalloutIconHtml(meta) +
            '<span class="term-callout-text">' + innerHtml + '</span>' +
          '</span>';
        });

        if (replacedC !== tmpC.innerHTML) {
          el.innerHTML = replacedC.replace(/__CLTOKEN_(\d+)__/g, function (_, n) { return savedC[parseInt(n, 10)]; });
        }
      });

      content.addEventListener('click', function (e) {
        var hideBtn = e.target.closest('.term-spoiler-hide, .term-spoiler-inline-hide');
        if (hideBtn) {
          e.preventDefault();
          e.stopPropagation();
          var parentSpoiler = hideBtn.closest('.term-spoiler');
          if (parentSpoiler) parentSpoiler.classList.remove('is-revealed');
          return;
        }

        var spoiler = e.target.closest('.term-spoiler');
        if (spoiler && !spoiler.classList.contains('is-revealed')) {
          e.preventDefault();
          spoiler.classList.add('is-revealed');
        }
      });

      content.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var hideBtn = e.target.closest('.term-spoiler-hide, .term-spoiler-inline-hide');
        if (hideBtn) {
          e.preventDefault();
          e.stopPropagation();
          var parentSpoiler = hideBtn.closest('.term-spoiler');
          if (parentSpoiler) parentSpoiler.classList.remove('is-revealed');
          return;
        }
        var spoiler = e.target.closest('.term-spoiler');
        if (spoiler && !spoiler.classList.contains('is-revealed')) {
          e.preventDefault();
          spoiler.classList.add('is-revealed');
        }
      });

      initInteractiveChecklists(content);
    } catch (e) {
      console.error('Spoiler/underline render error:', e);
    }
  }

  function initInteractiveChecklists(content) {
    try {
      if (!content || content.getAttribute('data-checklists-ready')) return;
      content.setAttribute('data-checklists-ready', '1');

      var CHECK_RE = /^\s*(?:[-*+]\s+)?(?:\\)?\[(\s?|[xX])(?:\\)?\]\s+([\s\S]+)$/;

      /* A. Convert paragraph checklist lines ([ ] item / [x] item) into interactive .term-checklist */
      Array.prototype.slice.call(content.querySelectorAll('p')).forEach(function (p) {
        if (!p.isConnected || p.closest('#post-inline-toc, #post-study-root, pre, code')) return;
        var rawText = getNonCodeText(p);
        if (rawText.indexOf('[') === -1) return;

        var parts = p.innerHTML.split(/<br\s*\/?>|\r?\n/);
        var hasCheck = parts.some(function (part) {
          var tmp = document.createElement('div');
          tmp.innerHTML = part;
          return CHECK_RE.test(tmp.textContent || '');
        });
        if (!hasCheck) return;

        var frag = document.createDocumentFragment();
        var activeUl = null;

        parts.forEach(function (part) {
          var tmp = document.createElement('div');
          tmp.innerHTML = part;
          var txt = (tmp.textContent || '').trim();
          if (!txt) return;

          var stripped = part.replace(/^\s*(?:[-*+]\s+)?(?:\\)?\[(\s?|[xX])(?:\\)?\]\s+/, function () {
            return '';
          });
          var m = txt.match(CHECK_RE);
          if (m) {
            if (!activeUl) {
              activeUl = document.createElement('ul');
              activeUl.className = 'task-list term-checklist';
              frag.appendChild(activeUl);
            }
            var li = document.createElement('li');
            li.className = 'task-list-item term-checklist-item';
            var box = document.createElement('input');
            box.type = 'checkbox';
            box.className = 'task-list-item-checkbox term-checklist-box';
            box.checked = m[1].toLowerCase() === 'x';
            var label = document.createElement('span');
            label.className = 'term-checklist-label';
            label.innerHTML = stripped.trim() || m[2];
            li.appendChild(box);
            li.appendChild(label);
            activeUl.appendChild(li);
          } else {
            activeUl = null;
            var subP = document.createElement('p');
            subP.innerHTML = part;
            frag.appendChild(subP);
          }
        });

        if (frag.childNodes.length) {
          p.parentNode.replaceChild(frag, p);
        }
      });

      /* B. Convert regular <li> items starting with [ ] / [x] (e.g. Pages CMS bullet + [ ] text) */
      Array.prototype.slice.call(content.querySelectorAll('li')).forEach(function (li) {
        if (!li.isConnected || li.closest('#post-inline-toc, #post-study-root') || li.querySelector('input[type="checkbox"]')) return;
        var m = (li.textContent || '').match(CHECK_RE);
        if (!m) return;

        var parentUl = li.parentElement;
        if (parentUl && (parentUl.tagName === 'UL' || parentUl.tagName === 'OL')) {
          parentUl.classList.add('task-list', 'term-checklist');
        }
        var strippedHtml = li.innerHTML.replace(/^\s*(?:<p[^>]*>\s*)?(?:[-*+]\s+)?(?:\\)?\[(\s?|[xX])(?:\\)?\]\s+/, function (_, __) {
          return '';
        }).replace(/<\/p>\s*$/i, '');

        li.className = 'task-list-item term-checklist-item';
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'task-list-item-checkbox term-checklist-box';
        box.checked = m[1].toLowerCase() === 'x';
        var label = document.createElement('span');
        label.className = 'term-checklist-label';
        label.innerHTML = strippedHtml.trim() || m[2];
        li.innerHTML = '';
        li.appendChild(box);
        li.appendChild(label);
      });

      /* Merge adjacent separate <ul class="term-checklist"> blocks into a single tight list */
      Array.prototype.slice.call(content.querySelectorAll('ul.term-checklist')).forEach(function (ul) {
        if (!ul.isConnected) return;
        var next = ul.nextSibling;
        while (next) {
          if (next.nodeType === 3 && !(next.nodeValue || '').replace(/\u00a0/g, '').trim()) {
            var emptyTxt = next;
            next = next.nextSibling;
            emptyTxt.remove();
            continue;
          }
          if (next.nodeType === 1 && next.tagName === 'P' && !(next.textContent || '').replace(/\u00a0/g, '').trim() && !next.querySelector('img, svg, iframe')) {
            var emptyP = next;
            next = next.nextSibling;
            emptyP.remove();
            continue;
          }
          if (next.nodeType === 1 && next.tagName === 'UL' && next.classList.contains('term-checklist')) {
            while (next.firstChild) ul.appendChild(next.firstChild);
            var mergedUl = next;
            next = next.nextSibling;
            mergedUl.remove();
            continue;
          }
          break;
        }
      });

      /* C. Upgrade all Kramdown .task-list-item (stateless: resets to markdown defaults on refresh) */
      var allBoxes = Array.prototype.slice.call(content.querySelectorAll('li.task-list-item > input[type="checkbox"], li.term-checklist-item > input.term-checklist-box'));
      allBoxes.forEach(function (box) {
        var li = box.closest('li');
        var ul = li ? li.closest('ul, ol') : null;
        if (ul) ul.classList.add('task-list', 'term-checklist');
        if (li) li.classList.add('term-checklist-item');

        box.removeAttribute('disabled');
        box.disabled = false;
        box.classList.add('term-checklist-box');

        if (li && !li.querySelector('.term-checklist-label')) {
          var label = document.createElement('span');
          label.className = 'term-checklist-label';
          var node = box.nextSibling;
          while (node) {
            var next = node.nextSibling;
            label.appendChild(node);
            node = next;
          }
          li.appendChild(label);
        }

        if (li) li.classList.toggle('is-checked', box.checked);

        function syncCheck(checked) {
          box.checked = Boolean(checked);
          if (li) li.classList.toggle('is-checked', box.checked);
        }

        box.addEventListener('change', function () { syncCheck(box.checked); });
        if (li) {
          li.addEventListener('click', function (e) {
            if (e.target === box || e.target.closest('a, button, .term-spoiler')) return;
            syncCheck(!box.checked);
          });
        }
      });
    } catch (e) {
      console.error('Checklist render error:', e);
    }
  }

  function movePostTaxonomyToHeader() {
    try {
      var article = document.querySelector('article:not(.card-wrapper):not(.term-search-card):not(.study-article)');
      if (!article) return;
      var header = article.querySelector(':scope > header');
      var tail = article.querySelector('.post-tail-wrapper');
      if (!header || !tail || tail.getAttribute('data-taxonomy-moved')) return;
      tail.setAttribute('data-taxonomy-moved', '1');

      var h1 = header.querySelector('h1');
      var desc = header.querySelector('.post-desc');
      var headerMeta = header.querySelector('.post-meta');

      /* Move category pills ONLY above the post title */
      var catLinks = Array.prototype.slice.call(tail.querySelectorAll('.post-meta a'));
      if (catLinks.length && h1 && !header.querySelector('.header-categories')) {
        var catBox = document.createElement('div');
        catBox.className = 'header-categories';
        catLinks.forEach(function (a) {
          var pill = document.createElement('a');
          pill.href = a.getAttribute('href');
          pill.className = 'header-cat-pill';
          pill.innerHTML = '<i class="far fa-folder fa-fw" aria-hidden="true"></i>';
          pill.appendChild(document.createTextNode(a.textContent.trim()));
          catBox.appendChild(pill);
        });
        header.insertBefore(catBox, h1);
      }

      /* Move tag pills below description, above the dotted divider line (.post-meta) */
      var tagLinks = Array.prototype.slice.call(tail.querySelectorAll('.post-tags .post-tag'));
      if (tagLinks.length && !header.querySelector('.header-tags')) {
        var tagBox = document.createElement('div');
        tagBox.className = 'header-tags';
        tagLinks.forEach(function (t) {
          var pill = document.createElement('a');
          pill.href = t.getAttribute('href');
          pill.className = 'header-tag-pill';
          pill.textContent = '#' + t.textContent.trim();
          tagBox.appendChild(pill);
        });
        if (headerMeta) header.insertBefore(tagBox, headerMeta);
        else if (desc) desc.insertAdjacentElement('afterend', tagBox);
        else if (h1) h1.insertAdjacentElement('afterend', tagBox);
        else header.appendChild(tagBox);
      }
    } catch (e) {
      console.error('Header taxonomy move error:', e);
    }
  }

  if (document.readyState !== 'loading') {
    renderSpoilersAndUnderlines();
    movePostTaxonomyToHeader();
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      renderSpoilersAndUnderlines();
      movePostTaxonomyToHeader();
    });
  }
  window.addEventListener('load', function () {
    renderSpoilersAndUnderlines();
    movePostTaxonomyToHeader();
  });
})();

(function () {
  function renderAltCaptions() {
    try {
      document.querySelectorAll('article:not(.card-wrapper) .content img[alt]').forEach(function (img) {
        var text = (img.getAttribute('alt') || '').trim();
        if (!text || img.closest('header')) return;

        var target = img.closest('a.popup, a.img-link') || img;
        var next = target.nextElementSibling;
        if (next && (next.tagName === 'EM' || next.classList.contains('auto-img-caption'))) return;

        var caption = document.createElement('span');
        caption.className = 'auto-img-caption';
        caption.textContent = text;
        target.insertAdjacentElement('afterend', caption);
      });
    } catch (e) {
      console.error('Caption error:', e);
    }
  }

  document.addEventListener('DOMContentLoaded', renderAltCaptions);
  window.addEventListener('load', renderAltCaptions);
})();

(function () {
  var triggered = false;
  var observer = null;

  function launchConfetti() {
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '2147483647';
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var viewW = canvas.clientWidth || window.innerWidth || document.documentElement.clientWidth;
    var viewH = canvas.clientHeight || window.innerHeight || document.documentElement.clientHeight;
    function resize() {
      viewW = canvas.clientWidth || window.innerWidth || document.documentElement.clientWidth;
      viewH = canvas.clientHeight || window.innerHeight || document.documentElement.clientHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    var modeAttr = document.documentElement.getAttribute('data-mode') || document.documentElement.getAttribute('data-bs-theme');
    var isLightTheme = modeAttr === 'light' || (!modeAttr && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);

    /* Theme-aware high-contrast confetti palettes with crisp outlines for unmistakable visibility */
    var colors = isLightTheme
      ? ['#15803d', '#166534', '#047857', '#0369a1', '#b45309', '#be123c', '#4338ca', '#0f172a']
      : ['#16a34a', '#15803d', '#4ade80', '#0d9488', '#0284c7', '#d97706', '#e11d48', '#7c3aed', '#111827'];
    var strokeColor = isLightTheme ? 'rgba(15, 23, 42, 0.35)' : 'rgba(226, 232, 240, 0.42)';
    var particles = [];

    function spawnBurst(originX, originY, baseAngle, spread, count, powerScale) {
      var heightBoost = Math.sqrt(Math.max(480, viewH) / 800);
      for (var i = 0; i < count; i++) {
        var angle = baseAngle + (Math.random() - 0.5) * spread;
        var speed = (11 + Math.random() * 14) * heightBoost * (powerScale || 1);
        var isRibbon = Math.random() < 0.35;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: isRibbon ? (5 + Math.random() * 4) : (8 + Math.random() * 6),
          h: isRibbon ? (14 + Math.random() * 9) : (6 + Math.random() * 5),
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: (Math.random() - 0.5) * 0.28,
          flip: Math.random() * Math.PI * 2,
          flipSpeed: 0.12 + Math.random() * 0.18,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: 0.0042 + Math.random() * 0.0038
        });
      }
    }

    /* Salvo 1: Strong bottom-left, bottom-right, and center-high celebratory burst */
    spawnBurst(viewW * 0.12, viewH - 8, -Math.PI * 0.34, 0.72, 48, 1.05);
    spawnBurst(viewW * 0.88, viewH - 8, -Math.PI * 0.66, 0.72, 48, 1.05);
    spawnBurst(viewW * 0.5, viewH - 8, -Math.PI * 0.5, 1.15, 42, 1.12);

    /* Salvo 2: Overlapping follow-up fountain 220ms later for fuller screen coverage */
    setTimeout(function () {
      if (!canvas.isConnected) return;
      spawnBurst(viewW * 0.25, viewH - 8, -Math.PI * 0.4, 0.85, 36, 0.96);
      spawnBurst(viewW * 0.75, viewH - 8, -Math.PI * 0.6, 0.85, 36, 0.96);
      spawnBurst(viewW * 0.5, viewH - 8, -Math.PI * 0.5, 1.35, 24, 0.92);
    }, 220);

    function frame() {
      ctx.clearRect(0, 0, viewW, viewH);
      var alive = false;

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.vx = p.vx * 0.986 + Math.sin(p.flip) * 0.12;
        p.vy = p.vy * 0.985 + 0.25;
        p.x += p.vx;
        p.y += p.vy;
        p.tilt += p.tiltSpeed;
        p.flip += p.flipSpeed;
        p.alpha -= p.decay;

        if (p.alpha > 0.02 && p.y < viewH + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.tilt);
          ctx.scale(1, Math.max(0.22, Math.abs(Math.cos(p.flip))));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
          ctx.lineWidth = 1;
          ctx.strokeStyle = strokeColor;
          ctx.strokeRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive) {
        requestAnimationFrame(frame);
      } else {
        window.removeEventListener('resize', resize);
        canvas.remove();
      }
    }

    requestAnimationFrame(frame);
  }

  function initEndOfPostConfetti() {
    if (triggered) return;
    var postMeta = document.querySelector('article:not(.card-wrapper):not(.study-article) header .post-meta');
    var content = document.querySelector('article:not(.card-wrapper):not(.study-article) .content');
    if (!postMeta || !content) return;

    var sentinel = content.querySelector('.end-of-post-sentinel');
    if (!sentinel) {
      sentinel = document.createElement('span');
      sentinel.className = 'end-of-post-sentinel';
      sentinel.setAttribute('aria-hidden', 'true');
      sentinel.style.display = 'block';
      sentinel.style.height = '1px';
      content.appendChild(sentinel);
    }

    function triggerOnce() {
      if (triggered) return;
      triggered = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      window.removeEventListener('scroll', checkScrollEnd);
      window.removeEventListener('touchend', checkScrollEnd);
      window.removeEventListener('resize', checkScrollEnd);
      if (window.CyNj4xReadTracker) {
        window.CyNj4xReadTracker.markRead(window.location.pathname);
      }
      launchConfetti();
    }

    function checkScrollEnd() {
      if (triggered) return;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      if (document.readyState !== 'complete' && scrollY < 20) return;

      var rect = sentinel.getBoundingClientRect();
      var atBottom = (scrollY + vh >= document.documentElement.scrollHeight - 24);
      if (rect.top <= vh - 10 || atBottom) {
        triggerOnce();
      }
    }

    function startObserver() {
      if (triggered || !('IntersectionObserver' in window) || observer) return;
      observer = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            triggerOnce();
            break;
          }
        }
      }, { rootMargin: '0px', threshold: 0 });
      observer.observe(sentinel);
      checkScrollEnd();
    }

    if (document.readyState === 'complete') startObserver();
    else window.addEventListener('load', startObserver);

    window.addEventListener('scroll', checkScrollEnd, { passive: true });
    window.addEventListener('touchend', checkScrollEnd, { passive: true });
    window.addEventListener('resize', checkScrollEnd, { passive: true });
  }

  if (document.readyState !== 'loading') initEndOfPostConfetti();
  else document.addEventListener('DOMContentLoaded', initEndOfPostConfetti);
})();
