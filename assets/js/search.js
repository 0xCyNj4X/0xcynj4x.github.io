(function () {
  var searchJsonCache = null;
  var searchJsonPromise = null;

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizePath(p) {
    try { return decodeURIComponent(p || '/').replace(/\/+$/, '') || '/'; }
    catch (e) { return (p || '/').replace(/\/+$/, '') || '/'; }
  }

  function readJsonScript(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    try { return JSON.parse(el.textContent); } catch (e) { return fallback; }
  }

  function fetchFullSearchContent(onLoaded) {
    if (searchJsonCache) return;
    if (!searchJsonPromise) {
      searchJsonPromise = fetch('/assets/js/data/search.json')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (items) {
          var byUrl = {};
          if (Array.isArray(items)) {
            items.forEach(function (it) {
              if (it && it.url) byUrl[normalizePath(it.url)] = it.content || it.snippet || '';
            });
          }
          searchJsonCache = byUrl;
          if (typeof onLoaded === 'function') onLoaded();
        })
        .catch(function () { searchJsonCache = {}; });
    } else if (typeof onLoaded === 'function') {
      searchJsonPromise.then(onLoaded);
    }
  }

  function highlightTextNodes(root, regex) {
    if (!root || !regex) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && n.nodeValue.trim() !== '' && !n.parentElement.closest('mark, script, style')) {
        nodes.push(n);
      }
    }

    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      regex.lastIndex = 0;
      if (!regex.test(text)) return;
      regex.lastIndex = 0;

      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var match;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
        var mark = document.createElement('mark');
        mark.className = 'term-search-hit';
        mark.textContent = match[0];
        frag.appendChild(mark);
        lastIdx = match.index + match[0].length;
        if (match[0].length === 0) break;
      }
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function makeHighlightRegex(tokens) {
    var valid = (tokens || []).filter(function (t) { return t.length >= 1; });
    if (!valid.length) return null;
    valid.sort(function (a, b) { return b.length - a.length; });
    return new RegExp('(' + valid.map(escapeRegex).join('|') + ')', 'gi');
  }

  function matchesAllTokens(haystack, tokens) {
    if (!haystack) return false;
    var lower = haystack.toLowerCase();
    return tokens.every(function (t) { return lower.indexOf(t) !== -1; });
  }

  function scorePostMatch(post, bodyContent, tokens) {
    var titleLower = (post.title || '').toLowerCase();
    var catsLower = (Array.isArray(post.categories) ? post.categories.join(' ') : '').toLowerCase();
    var tagsLower = (Array.isArray(post.tags) ? post.tags.join(' ') : '').toLowerCase();
    var descLower = (post.desc || '').toLowerCase();
    var bodyLower = (bodyContent || '').toLowerCase();

    var combined = titleLower + ' ' + catsLower + ' ' + tagsLower + ' ' + descLower + ' ' + bodyLower;
    if (!tokens.every(function (t) { return combined.indexOf(t) !== -1; })) return -1;

    var score = 0;
    tokens.forEach(function (t) {
      if (titleLower.indexOf(t) !== -1) score += 10;
      if (catsLower.indexOf(t) !== -1) score += 7;
      if (tagsLower.indexOf(t) !== -1) score += 6;
      if (descLower.indexOf(t) !== -1) score += 4;
      if (bodyLower.indexOf(t) !== -1) score += 1;
    });
    return score;
  }

  function buildSnippet(post, bodyContent, tokens) {
    var base = (post.desc || '').trim();
    var body = (bodyContent || '').replace(/\s+/g, ' ').trim();
    var lowerBody = body.toLowerCase();
    var hitIdx = -1;

    if (tokens.length && (!base || !matchesAllTokens(base, tokens))) {
      for (var i = 0; i < tokens.length; i++) {
        var idx = lowerBody.indexOf(tokens[i]);
        if (idx !== -1 && (hitIdx === -1 || idx < hitIdx)) hitIdx = idx;
      }
      if (hitIdx !== -1) {
        var start = Math.max(0, hitIdx - 48);
        var slice = body.slice(start, start + 180).trim();
        return (start > 0 ? '...' : '') + slice + (start + 180 < body.length ? '...' : '');
      }
    }

    return base || body.slice(0, 180);
  }

  function updatePromptFindCommand(query, shownCount) {
    var breadcrumb = document.getElementById('breadcrumb');
    if (!breadcrumb) return;
    var cmdEl = breadcrumb.querySelector('.term-prompt-cmd');
    if (!cmdEl) return;

    var matchesEl = breadcrumb.querySelector('.term-prompt-matches');

    if (!query) {
      var base = breadcrumb.getAttribute('data-base-cmd');
      if (base) cmdEl.textContent = base;
      if (matchesEl) matchesEl.remove();
      return;
    }

    if (!breadcrumb.getAttribute('data-base-cmd')) {
      breadcrumb.setAttribute('data-base-cmd', cmdEl.textContent || 'ls ~/write-ups/');
    }

    var safeQ = query.replace(/"/g, '');
    cmdEl.textContent = 'find ~/write-ups/ -iname "*' + safeQ + '*"';

    if (!matchesEl) {
      matchesEl = document.createElement('span');
      matchesEl.className = 'term-prompt-matches';
      var cursor = breadcrumb.querySelector('.term-cursor');
      if (cursor) breadcrumb.insertBefore(matchesEl, cursor);
      else breadcrumb.appendChild(matchesEl);
    }
    var n = Number(shownCount) || 0;
    matchesEl.textContent = '[' + n + (n === 1 ? ' match]' : ' matches]');
  }

  function renderNoteCard(post, bodyContent, tokens, regex) {
    var art = document.createElement('article');
    var isDoneReading = !!(window.CyNj4xReadTracker && window.CyNj4xReadTracker.isRead(post.url));
    art.className = 'term-search-note-card' + (isDoneReading ? ' is-read-completed' : '');
    art.setAttribute('data-post-url', post.url || '');

    var link = document.createElement('a');
    link.href = post.url;
    link.className = 'term-search-note-link';

    if (post.image) {
      var thumbWrap = document.createElement('div');
      thumbWrap.className = 'term-search-note-thumb';
      var img = document.createElement('img');
      img.src = post.image;
      img.alt = post.imageAlt || post.title || '';
      img.loading = 'lazy';
      thumbWrap.appendChild(img);
      link.appendChild(thumbWrap);
    }

    var body = document.createElement('div');
    body.className = 'term-search-note-body';

    var h2 = document.createElement('h2');
    h2.className = 'term-search-note-title';
    if (post.pin) {
      var pinIcon = document.createElement('i');
      pinIcon.className = 'fas fa-thumbtack card-title-pin';
      pinIcon.setAttribute('aria-hidden', 'true');
      h2.appendChild(pinIcon);
    }
    if (post.kind === 'quiz' || post.kind === 'flashcard') {
      var kBadge = document.createElement('span');
      var filterHref = post.kind === 'quiz' ? '/?type=quiz' : '/?type=flashcard';
      kBadge.className = 'card-kind-badge ' + (post.kind === 'quiz' ? 'is-quiz' : 'is-flashcard');
      kBadge.textContent = post.kind === 'quiz' ? 'QUIZ' : 'FLASHCARDS';
      kBadge.setAttribute('role', 'button');
      kBadge.setAttribute('tabindex', '0');
      kBadge.setAttribute('aria-label', 'Filter ' + (post.kind === 'quiz' ? 'Quizzes' : 'Flashcards'));
      kBadge.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = filterHref;
      });
      kBadge.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = filterHref;
        }
      });
      h2.appendChild(kBadge);
    }
    var titleText = document.createElement('span');
    titleText.textContent = post.title || '';
    if (regex) highlightTextNodes(titleText, regex);
    h2.appendChild(titleText);
    body.appendChild(h2);

    var p = document.createElement('p');
    p.className = 'term-search-note-snippet';
    p.textContent = buildSnippet(post, bodyContent, tokens);
    if (regex) highlightTextNodes(p, regex);
    body.appendChild(p);

    var meta = document.createElement('div');
    meta.className = 'term-search-note-meta';

    var dateSpan = document.createElement('span');
    var dateIcon = document.createElement('i');
    dateIcon.className = 'far fa-calendar fa-fw';
    var dateVal = document.createElement('span');
    dateVal.textContent = (post.updated && post.updated.trim()) ? post.updated : (post.date || '');
    dateSpan.appendChild(dateIcon);
    dateSpan.appendChild(dateVal);
    meta.appendChild(dateSpan);

    if (post.readTime) {
      var rtSpan = document.createElement('span');
      var rtIcon = document.createElement('i');
      rtIcon.className = 'far fa-clock fa-fw';
      var rtVal = document.createElement('span');
      rtVal.textContent = post.readTime;
      rtSpan.appendChild(rtIcon);
      rtSpan.appendChild(rtVal);
      meta.appendChild(rtSpan);
    }

    if (Array.isArray(post.categories) && post.categories.length) {
      var catPill = document.createElement('span');
      catPill.className = 'card-cat-pill';
      var catIcon = document.createElement('i');
      catIcon.className = 'far fa-folder fa-fw';
      var catText = document.createElement('span');
      catText.textContent = post.categories.join(', ');
      if (regex) highlightTextNodes(catText, regex);
      catPill.appendChild(catIcon);
      catPill.appendChild(catText);
      meta.appendChild(catPill);
    }

    body.appendChild(meta);

    if (Array.isArray(post.tags) && post.tags.length) {
      var tagsRow = document.createElement('div');
      tagsRow.className = 'term-search-note-tags';

      post.tags.forEach(function (tg) {
        var pill = document.createElement('span');
        pill.className = 'card-tag-pill';
        var pillText = document.createElement('span');
        pillText.textContent = '#' + tg;
        if (regex) highlightTextNodes(pillText, regex);
        pill.appendChild(pillText);
        tagsRow.appendChild(pill);
      });
      body.appendChild(tagsRow);
    }

    link.appendChild(body);
    art.appendChild(link);
    return art;
  }

  function enhanceSearch() {
    try {
      var searchBox = document.querySelector('#topbar search');
      var input = document.getElementById('search-input');
      var results = document.getElementById('search-results');
      var cancelBtn = document.getElementById('search-cancel');
      var triggerBtn = document.getElementById('search-trigger');

      if (!input || !results) return;
      if (input.getAttribute('data-term-search-bound')) return;
      input.setAttribute('data-term-search-bound', '1');

      if (searchBox && !searchBox.querySelector('.term-search-kbd')) {
        var kbd = document.createElement('kbd');
        kbd.className = 'term-search-kbd';
        kbd.textContent = '/';
        searchBox.appendChild(kbd);
      }

      function clearSearch(closeMobile) {
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (closeMobile && cancelBtn && window.getComputedStyle(cancelBtn).display !== 'none') {
          cancelBtn.click();
        }
        input.blur();
        renderSearch();
      }

      if (searchBox && !document.getElementById('term-topbar-clear')) {
        var topClearBtn = document.createElement('button');
        topClearBtn.type = 'button';
        topClearBtn.id = 'term-topbar-clear';
        topClearBtn.textContent = '[esc] clear';
        topClearBtn.setAttribute('aria-label', 'Clear search');
        topClearBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          clearSearch(false);
        });
        searchBox.appendChild(topClearBtn);
      }

      var mobileMeta = document.getElementById('term-search-mobile-meta');
      if (!mobileMeta) {
        mobileMeta = document.createElement('div');
        mobileMeta.id = 'term-search-mobile-meta';
        results.parentNode.insertBefore(mobileMeta, results);
      }

      /* Remove any stale pagination artifacts cleanly */
      var oldPag = document.getElementById('term-search-pagination');
      if (oldPag) oldPag.remove();
      document.body.classList.remove('has-search-pagination');

      function renderSearch() {
        var q = (input.value || '').trim();
        if (searchBox) searchBox.classList.toggle('has-query', q.length > 0);

        if (!q) {
          updatePromptFindCommand('', 0);
          mobileMeta.classList.remove('is-visible');
          mobileMeta.innerHTML = '';
          results.innerHTML = '';
          return;
        }

        fetchFullSearchContent(function () {
          if ((input.value || '').trim() === q) renderSearch();
        });

        var tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
        var regex = makeHighlightRegex(tokens);
        var postsData = readJsonScript('sidebar-posts-data', []);
        var bodyMap = searchJsonCache || {};

        var scored = [];
        postsData.forEach(function (post) {
          var bodyText = bodyMap[normalizePath(post.url)] || post.searchExtra || '';
          var score = scorePostMatch(post, bodyText, tokens);
          if (score >= 0) {
            scored.push({ post: post, bodyText: bodyText, score: score });
          }
        });

        scored.sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return (Number(b.post.dateTs) || 0) - (Number(a.post.dateTs) || 0);
        });

        updatePromptFindCommand(q, scored.length);

        mobileMeta.innerHTML = '';
        mobileMeta.classList.add('is-visible');
        var mLeft = document.createElement('span');
        mLeft.textContent = 'Search results';
        var mRight = document.createElement('strong');
        mRight.textContent = scored.length + (scored.length === 1 ? ' match' : ' matches');
        mobileMeta.appendChild(mLeft);
        mobileMeta.appendChild(mRight);

        if (!scored.length) {
          var existingEmpty = results.querySelector('.term-search-empty-term');
          if (existingEmpty) {
            var qNode = existingEmpty.querySelector('.empty-query-val');
            if (qNode) qNode.textContent = q;
            var qLogNode = existingEmpty.querySelector('.empty-log-query');
            if (qLogNode) qLogNode.textContent = 'pattern="' + q.replace(/"/g, '') + '" -> 0 hits in titles, tags, categories, body';
            return;
          }

          results.innerHTML = '';
          var termEmpty = document.createElement('div');
          termEmpty.className = 'term-search-empty-term';
          termEmpty.setAttribute('role', 'status');

          var win = document.createElement('div');
          win.className = 'term-empty-window';

          var head = document.createElement('div');
          head.className = 'term-empty-titlebar';
          head.innerHTML =
            '<div class="empty-bar-left">' +
              '<span class="empty-dots" aria-hidden="true">' +
                '<span class="d-r"></span><span class="d-y"></span><span class="d-g"></span>' +
              '</span>' +
              '<span class="empty-tty">tty2 — grep_index — exit 1</span>' +
            '</div>' +
            '<span class="empty-status-pill">' +
              '<span class="empty-pulse-dot" aria-hidden="true"></span>' +
              '<span>0 MATCHES</span>' +
            '</span>';

          var screenEl = document.createElement('div');
          screenEl.className = 'term-empty-screen';

          var heroEl = document.createElement('div');
          heroEl.className = 'term-empty-hero';
          var glitchEl = document.createElement('div');
          glitchEl.className = 'term-empty-glitch';
          glitchEl.setAttribute('data-text', '404');
          glitchEl.setAttribute('aria-hidden', 'true');
          glitchEl.textContent = '404';

          var heroMeta = document.createElement('div');
          heroMeta.className = 'term-empty-hero-meta';
          var msgLine = document.createElement('div');
          msgLine.className = 'term-search-empty-msg';
          msgLine.appendChild(document.createTextNode('No index hit for "'));
          var qSpan = document.createElement('span');
          qSpan.className = 'empty-query-val';
          qSpan.textContent = q;
          msgLine.appendChild(qSpan);
          msgLine.appendChild(document.createTextNode('"'));
          var hintSub = document.createElement('p');
          hintSub.className = 'term-search-empty-hint';
          hintSub.textContent = 'Full-text grep returned 0 matching write-ups, flashcards, or quizzes.';
          heroMeta.appendChild(msgLine);
          heroMeta.appendChild(hintSub);

          heroEl.appendChild(glitchEl);
          heroEl.appendChild(heroMeta);

          var logBox = document.createElement('div');
          logBox.className = 'term-empty-log-box';
          logBox.innerHTML =
            '<div class="e-log-line is-1"><span class="e-ts">[0.003s]</span><span class="e-lvl-sys">[GREP]</span><span class="e-msg">scanning ~/write-ups/, ~/flashcards/, ~/quizzes/</span></div>' +
            '<div class="e-log-line is-2"><span class="e-ts">[0.017s]</span><span class="e-lvl-warn">[EXEC]</span><span class="e-msg empty-log-query"></span></div>' +
            '<div class="e-log-line is-3"><span class="e-ts">[0.031s]</span><span class="e-lvl-err">[ERR ]</span><span class="e-msg is-err">exit status 1 — index exhausted without matches</span></div>' +
            '<div class="e-log-line is-4"><span class="e-ts">[0.045s]</span><span class="e-lvl-ok">[HINT]</span><span class="e-msg is-ok">Reset search or jump to an indexed section below.</span></div>';
          var logQueryEl = logBox.querySelector('.empty-log-query');
          if (logQueryEl) logQueryEl.textContent = 'pattern="' + q.replace(/"/g, '') + '" -> 0 hits in titles, tags, categories, body';

          var cliFooter = document.createElement('div');
          cliFooter.className = 'term-empty-cli-footer';

          var promptLine = document.createElement('div');
          promptLine.className = 'term-empty-prompt-line';
          promptLine.innerHTML =
            '<span class="e-user">0xCyNj4X@CyberSec:~$</span>' +
            '<span class="e-cmd-hint">edit search above, press [esc] clear, or pick a route</span>' +
            '<span class="empty-cursor" aria-hidden="true"></span>';

          var suggRow = document.createElement('div');
          suggRow.className = 'term-search-empty-suggestions';

          var resetBtn = document.createElement('button');
          resetBtn.type = 'button';
          resetBtn.className = 'term-search-sugg-chip is-primary';
          resetBtn.innerHTML = '<i class="fas fa-rotate-left" aria-hidden="true"></i> Reset search';
          resetBtn.addEventListener('click', function () {
            clearSearch(true);
          });
          suggRow.appendChild(resetBtn);

          var hasQuizzes = postsData.some(function (p) { return p.kind === 'quiz'; });
          var hasFlashcards = postsData.some(function (p) { return p.kind === 'flashcard'; });
          if (hasFlashcards) {
            var fcLink = document.createElement('a');
            fcLink.href = '/?type=flashcard';
            fcLink.className = 'term-search-sugg-chip';
            fcLink.innerHTML = '<i class="fas fa-layer-group" aria-hidden="true"></i><span>Flashcards</span>';
            suggRow.appendChild(fcLink);
          }
          if (hasQuizzes) {
            var qzLink = document.createElement('a');
            qzLink.href = '/?type=quiz';
            qzLink.className = 'term-search-sugg-chip';
            qzLink.innerHTML = '<i class="fas fa-circle-question" aria-hidden="true"></i><span>Quizzes</span>';
            suggRow.appendChild(qzLink);
          }

          var seenCats = {};
          var siteJson = readJsonScript('sidebar-categories-data', { categories: [] });
          var siteCats = (Array.isArray(siteJson.categories) ? siteJson.categories.slice() : []).sort(function (a, b) {
            return (Number(b.count) || 0) - (Number(a.count) || 0);
          });
          siteCats.slice(0, 3).forEach(function (cat) {
            if (!cat || !cat.name || !cat.url) return;
            var key = String(cat.name).toLowerCase();
            if (seenCats[key]) return;
            seenCats[key] = true;
            var catA = document.createElement('a');
            catA.href = cat.url;
            catA.className = 'term-search-sugg-chip';
            catA.innerHTML = '<i class="far fa-folder fa-fw" aria-hidden="true"></i>';
            catA.appendChild(document.createTextNode(cat.name));
            suggRow.appendChild(catA);
          });

          cliFooter.appendChild(promptLine);
          cliFooter.appendChild(suggRow);

          screenEl.appendChild(heroEl);
          screenEl.appendChild(logBox);
          screenEl.appendChild(cliFooter);

          win.appendChild(head);
          win.appendChild(screenEl);
          termEmpty.appendChild(win);
          results.appendChild(termEmpty);
          return;
        }

        results.innerHTML = '';

        var listWrap = document.createElement('div');
        listWrap.className = 'term-search-notes-list';
        scored.forEach(function (entry) {
          listWrap.appendChild(renderNoteCard(entry.post, entry.bodyText, tokens, regex));
        });
        results.appendChild(listWrap);
      }

      input.addEventListener('focus', function () { fetchFullSearchContent(); });
      input.addEventListener('input', renderSearch);

      if (triggerBtn) {
        triggerBtn.addEventListener('click', function () {
          setTimeout(renderSearch, 0);
        });
      }
      if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
          setTimeout(function () { updatePromptFindCommand('', 0); renderSearch(); }, 0);
        });
      }

      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          var tag = document.activeElement ? document.activeElement.tagName : '';
          if (tag !== 'INPUT' && tag !== 'TEXTAREA' && (!document.activeElement || !document.activeElement.isContentEditable)) {
            e.preventDefault();
            if (triggerBtn && window.getComputedStyle(triggerBtn).display !== 'none') triggerBtn.click();
            input.focus();
          }
        } else if (e.key === 'Escape' && (document.activeElement === input || (input.value || '').trim().length > 0)) {
          clearSearch(true);
        }
      });
    } catch (e) {
      console.error('Search enhance error:', e);
    }
  }

  if (document.readyState !== 'loading') enhanceSearch();
  else document.addEventListener('DOMContentLoaded', enhanceSearch);
  window.addEventListener('load', enhanceSearch);
  window.addEventListener('pageshow', function () {
    if (!window.CyNj4xReadTracker) return;
    document.querySelectorAll('.term-search-note-card[data-post-url]').forEach(function (el) {
      el.classList.toggle('is-read-completed', window.CyNj4xReadTracker.isRead(el.getAttribute('data-post-url')));
    });
  });
})();
