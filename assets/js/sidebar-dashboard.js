(function () {
  var MAX_VISIBLE_CAT_ROWS = 8;

  function normalizePath(p) {
    try { return decodeURIComponent(p || '/').replace(/\/+$/, '') || '/'; }
    catch (e) { return (p || '/').replace(/\/+$/, '') || '/'; }
  }

  function getSiteData() {
    var dataEl = document.getElementById('sidebar-categories-data');
    var data = { total: 0, homeUrl: '/', aboutUrl: '/about/', categories: [], tags: [] };
    if (dataEl) {
      try { data = JSON.parse(dataEl.textContent); } catch (err) { console.error('Site JSON parse error:', err); }
    }
    return data;
  }

  function getPostsData() {
    var postsEl = document.getElementById('sidebar-posts-data');
    if (!postsEl) return [];
    try { return JSON.parse(postsEl.textContent); }
    catch (err) { console.error('Posts JSON parse error:', err); return []; }
  }

  function buildArchiveUrlMap(items) {
    var map = {};
    if (Array.isArray(items)) {
      items.forEach(function (item) {
        if (item && item.name && item.url) {
          map[String(item.name).toLowerCase()] = item.url;
        }
      });
    }
    return map;
  }

  function slugifyFallback(kind, name) {
    var slug = String(name || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return '/' + kind + '/' + encodeURIComponent(slug || String(name).toLowerCase()) + '/';
  }

  function resolveArchiveFromPath(path, siteData) {
    var norm = normalizePath(path);
    var segments = norm.split('/').filter(Boolean);
    if (segments.length < 2) return null;

    var kind = segments[0];
    if (kind !== 'categories' && kind !== 'tags') return null;

    var list = kind === 'categories' ? siteData.categories : siteData.tags;
    if (Array.isArray(list)) {
      for (var i = 0; i < list.length; i++) {
        if (normalizePath(list[i].url) === norm) {
          return { kind: kind, name: list[i].name, url: norm };
        }
      }
    }

    return {
      kind: kind,
      name: decodeURIComponent(segments[segments.length - 1]).replace(/[-_]+/g, ' '),
      url: norm
    };
  }

  function postBelongsToArchive(postPath, kind, name) {
    var posts = getPostsData();
    if (!posts.length) return true;
    var lower = String(name || '').toLowerCase();
    var field = kind === 'tags' ? 'tags' : 'categories';
    for (var i = 0; i < posts.length; i++) {
      if (normalizePath(posts[i].url) === postPath) {
        return Array.isArray(posts[i][field]) && posts[i][field].some(function (val) {
          return String(val).toLowerCase() === lower;
        });
      }
    }
    return true;
  }

  function getPostArchiveContext(siteData, currentPath) {
    var ref = document.referrer || '';
    if (ref) {
      try {
        var refUrl = new URL(ref);
        if (refUrl.origin === window.location.origin) {
          var refPath = normalizePath(refUrl.pathname);
          var fromArchive = resolveArchiveFromPath(refPath, siteData);
          if (fromArchive && postBelongsToArchive(currentPath, fromArchive.kind, fromArchive.name)) {
            return fromArchive;
          }
        }
      } catch (e) {}
    }

    return null;
  }

  function makeClickablePill(className, label, href) {
    var pill = document.createElement('span');
    pill.className = className;
    pill.textContent = label;
    pill.setAttribute('role', 'link');
    pill.setAttribute('tabindex', '0');
    pill.setAttribute('data-href', href);

    function openTarget(e, newTab) {
      e.preventDefault();
      e.stopPropagation();
      if (newTab) window.open(href, '_blank', 'noopener');
      else window.location.href = href;
    }

    pill.addEventListener('click', function (e) { openTarget(e, e.ctrlKey || e.metaKey); });
    pill.addEventListener('auxclick', function (e) {
      if (e.button === 1) openTarget(e, true);
    });
    pill.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') openTarget(e, false);
    });

    return pill;
  }

  function formatCardTooltipDate(tsSeconds) {
    var num = Number(tsSeconds);
    if (!num || isNaN(num)) return '';
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      }).format(new Date(num * 1000));
    } catch (e) {
      return new Date(num * 1000).toLocaleString();
    }
  }

  var cardTooltipEl = null;
  var cardTooltipTarget = null;
  var cardTooltipHideTimer = null;
  var cardTooltipBound = false;

  function hideCardTooltip() {
    if (cardTooltipHideTimer) {
      clearTimeout(cardTooltipHideTimer);
      cardTooltipHideTimer = null;
    }
    cardTooltipTarget = null;
    if (cardTooltipEl) cardTooltipEl.classList.remove('is-visible');
  }

  function showCardTooltip(target, autoHideMs) {
    if (!target || !target.isConnected) return;
    var text = target.getAttribute('data-card-tip');
    if (!text) return;

    if (!cardTooltipEl) {
      cardTooltipEl = document.createElement('div');
      cardTooltipEl.id = 'card-meta-tooltip';
      cardTooltipEl.setAttribute('role', 'tooltip');
      document.body.appendChild(cardTooltipEl);
    }

    if (cardTooltipHideTimer) {
      clearTimeout(cardTooltipHideTimer);
      cardTooltipHideTimer = null;
    }

    cardTooltipTarget = target;
    cardTooltipEl.textContent = text;
    cardTooltipEl.classList.add('is-visible');

    var rect = target.getBoundingClientRect();
    var tipW = cardTooltipEl.offsetWidth;
    var tipH = cardTooltipEl.offsetHeight;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;

    var left = rect.left + (rect.width - tipW) / 2;
    left = Math.max(8, Math.min(vw - tipW - 8, left));

    var top = rect.bottom + 8;
    if (top + tipH > vh - 8 && rect.top - tipH - 8 >= 8) {
      top = rect.top - tipH - 8;
    }

    cardTooltipEl.style.left = Math.round(left) + 'px';
    cardTooltipEl.style.top = Math.round(top) + 'px';

    if (autoHideMs) {
      cardTooltipHideTimer = setTimeout(hideCardTooltip, autoHideMs);
    }
  }

  function bindGlobalCardTooltips() {
    if (cardTooltipBound) return;
    cardTooltipBound = true;

    document.addEventListener('mouseover', function (e) {
      var tipTarget = e.target && e.target.closest ? e.target.closest('[data-card-tip]') : null;
      if (tipTarget) showCardTooltip(tipTarget, 0);
    });

    document.addEventListener('mouseout', function (e) {
      if (!cardTooltipTarget) return;
      var leaving = e.target && e.target.closest ? e.target.closest('[data-card-tip]') : null;
      var entering = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-card-tip]') : null;
      if (leaving === cardTooltipTarget && entering !== cardTooltipTarget) hideCardTooltip();
    });

    document.addEventListener('focusin', function (e) {
      var tipTarget = e.target && e.target.closest ? e.target.closest('[data-card-tip]') : null;
      if (tipTarget) showCardTooltip(tipTarget, 0);
    });

    document.addEventListener('focusout', function (e) {
      if (cardTooltipTarget && e.target === cardTooltipTarget) hideCardTooltip();
    });

    document.addEventListener('click', function (e) {
      var tipTarget = e.target && e.target.closest ? e.target.closest('[data-card-tip]') : null;
      if (!tipTarget) {
        hideCardTooltip();
        return;
      }
      var isTouchEnv = (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) || e.pointerType === 'touch';
      if (isTouchEnv) {
        e.preventDefault();
        e.stopPropagation();
        if (cardTooltipTarget === tipTarget && cardTooltipEl && cardTooltipEl.classList.contains('is-visible')) {
          hideCardTooltip();
        } else {
          showCardTooltip(tipTarget, 2600);
        }
      }
    });

    window.addEventListener('scroll', hideCardTooltip, { passive: true });
    window.addEventListener('resize', hideCardTooltip, { passive: true });
  }

  function buildCardMetaElement(post, catUrlMap, tagUrlMap) {
    bindGlobalCardTooltips();

    var meta = document.createElement('div');
    meta.className = 'post-meta flex-grow-1 d-flex';

    var primaryRow = document.createElement('div');
    primaryRow.className = 'card-meta-primary';

    /* Latest date (updated if newer, otherwise created) with plain calendar icon */
    var hasUpdated = !!(post.updated && String(post.updated).trim());
    var datePiece = document.createElement('span');
    datePiece.className = 'card-meta-piece card-meta-date';

    var tipTs = hasUpdated && post.updatedTs ? post.updatedTs : post.dateTs;
    var formattedTipDate = formatCardTooltipDate(tipTs);
    if (formattedTipDate) {
      var dateTip = (hasUpdated ? 'Updated: ' : 'Published: ') + formattedTipDate;
      datePiece.setAttribute('data-card-tip', dateTip);
      datePiece.setAttribute('aria-label', dateTip);
      datePiece.setAttribute('tabindex', '0');
    }

    var dateIcon = document.createElement('i');
    dateIcon.className = 'far fa-calendar fa-fw';
    datePiece.appendChild(dateIcon);

    var timeEl = document.createElement('time');
    timeEl.className = 'card-meta-date-val';
    timeEl.textContent = hasUpdated ? post.updated : (post.date || '');
    datePiece.appendChild(timeEl);
    primaryRow.appendChild(datePiece);

    if (post.readTime && String(post.readTime).trim()) {
      var readPiece = document.createElement('span');
      readPiece.className = 'card-meta-piece card-meta-readtime';

      if (typeof post.words === 'number' && !isNaN(post.words)) {
        var wordsTip = post.words.toLocaleString() + (post.words === 1 ? ' word' : ' words');
        readPiece.setAttribute('data-card-tip', wordsTip);
        readPiece.setAttribute('aria-label', wordsTip);
        readPiece.setAttribute('tabindex', '0');
      }

      var readIcon = document.createElement('i');
      readIcon.className = 'far fa-clock fa-fw';
      readPiece.appendChild(readIcon);

      var readVal = document.createElement('span');
      readVal.className = 'card-meta-readtime-val';
      readVal.textContent = String(post.readTime);
      readPiece.appendChild(readVal);
      primaryRow.appendChild(readPiece);
    }

    if (Array.isArray(post.categories) && post.categories.length) {
      var catPiece = document.createElement('span');
      catPiece.className = 'card-meta-piece card-meta-categories';
      var folderIcon = document.createElement('i');
      folderIcon.className = 'far fa-folder-open fa-fw';
      catPiece.appendChild(folderIcon);

      post.categories.forEach(function (c) {
        var name = String(c);
        var url = catUrlMap[name.toLowerCase()] || slugifyFallback('categories', name);
        catPiece.appendChild(makeClickablePill('card-cat-pill', name, url));
      });

      primaryRow.appendChild(catPiece);
    }

    meta.appendChild(primaryRow);

    if (Array.isArray(post.tags) && post.tags.length) {
      var tagsRow = document.createElement('div');
      tagsRow.className = 'card-meta-tags';

      post.tags.forEach(function (t) {
        var name = String(t);
        var url = tagUrlMap[name.toLowerCase()] || slugifyFallback('tags', name);
        tagsRow.appendChild(makeClickablePill('card-tag-pill', '#' + name, url));
      });

      meta.appendChild(tagsRow);
    }

    return meta;
  }

  function prependPinIcon(titleEl) {
    if (!titleEl || titleEl.querySelector('.card-title-pin')) return;
    var pinIcon = document.createElement('i');
    pinIcon.className = 'fas fa-thumbtack card-title-pin';
    pinIcon.setAttribute('aria-hidden', 'true');
    titleEl.insertBefore(pinIcon, titleEl.firstChild);
  }

  function prependKindBadge(titleEl, kind) {
    if (!titleEl || titleEl.querySelector('.card-kind-badge')) return;
    if (kind !== 'quiz' && kind !== 'flashcard') return;
    var filterHref = kind === 'quiz' ? '/?type=quiz' : '/?type=flashcard';
    var badge = document.createElement('span');
    badge.className = 'card-kind-badge ' + (kind === 'quiz' ? 'is-quiz' : 'is-flashcard');
    badge.textContent = kind === 'quiz' ? 'QUIZ' : 'FLASHCARDS';
    badge.setAttribute('role', 'button');
    badge.setAttribute('tabindex', '0');
    badge.setAttribute('aria-label', 'Filter ' + (kind === 'quiz' ? 'Quizzes' : 'Flashcards'));
    badge.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.location.href = filterHref;
    });
    badge.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = filterHref;
      }
    });
    var pin = titleEl.querySelector('.card-title-pin');
    if (pin && pin.nextSibling) {
      titleEl.insertBefore(badge, pin.nextSibling);
    } else if (pin) {
      titleEl.appendChild(badge);
    } else {
      titleEl.insertBefore(badge, titleEl.firstChild);
    }
  }

  function bindCardSpotlight(card) {
    if (!card || card.getAttribute('data-fx-bound')) return;
    card.setAttribute('data-fx-bound', '1');
    var touchTimer = null;

    function updateCoords(clientX, clientY) {
      if (typeof clientX !== 'number' || typeof clientY !== 'number') return;
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', (clientX - rect.left) + 'px');
      card.style.setProperty('--my', (clientY - rect.top) + 'px');
    }

    function flashTouchActive() {
      if (touchTimer) clearTimeout(touchTimer);
      card.classList.add('is-touch-active');
      touchTimer = setTimeout(function () {
        card.classList.remove('is-touch-active');
        touchTimer = null;
      }, 800);
    }

    card.addEventListener('mousemove', function (e) {
      updateCoords(e.clientX, e.clientY);
    }, { passive: true });

    card.addEventListener('pointerdown', function (e) {
      updateCoords(e.clientX, e.clientY);
      if (e.pointerType && e.pointerType !== 'mouse') flashTouchActive();
    }, { passive: true });

    card.addEventListener('touchstart', function (e) {
      var pt = e.touches && e.touches[0];
      if (pt) updateCoords(pt.clientX, pt.clientY);
      flashTouchActive();
    }, { passive: true });
  }

  var cardSweepObserver = null;

  function triggerCardSweep(card, delayMs) {
    if (!card) return;
    setTimeout(function () {
      if (!card.isConnected) return;
      card.classList.remove('is-touch-sweep');
      void card.offsetWidth;
      card.classList.add('is-touch-sweep');
    }, delayMs || 0);
  }

  function observeMobileCardSweeps(list) {
    if (!list || !('IntersectionObserver' in window)) return;
    var hasNoHover = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
    var hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    var isNarrow = window.innerWidth < 850;
    if (!hasNoHover && !hasTouch && !isNarrow) return;

    var initialVisibleIdx = 0;

    if (!cardSweepObserver) {
      cardSweepObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var card = entry.target;
          if (entry.isIntersecting) {
            var delay = card.getAttribute('data-sweep-initial') ? 0 : 120;
            card.setAttribute('data-sweep-initial', '1');
            triggerCardSweep(card, delay);
          } else {
            card.classList.remove('is-touch-sweep');
          }
        });
      }, { threshold: 0.2 });
    }

    list.querySelectorAll('article.card-wrapper:not([data-sweep-observed])').forEach(function (card) {
      card.setAttribute('data-sweep-observed', '1');
      var rect = card.getBoundingClientRect();
      if (rect.top < (window.innerHeight || document.documentElement.clientHeight) && rect.bottom > 0) {
        card.setAttribute('data-sweep-initial', '1');
        triggerCardSweep(card, 180 + initialVisibleIdx * 220);
        initialVisibleIdx++;
      }
      cardSweepObserver.observe(card);
    });
  }

  function syncReadCompletedCards() {
    if (!window.CyNj4xReadTracker) return;
    document.querySelectorAll('#post-list article.card-wrapper').forEach(function (card) {
      var link = card.querySelector('a.post-preview');
      if (!link) return;
      var href = link.getAttribute('href');
      card.classList.toggle('is-read-completed', window.CyNj4xReadTracker.isRead(href));
    });
  }

  function enhanceHomepageCards(siteData) {
    var list = document.getElementById('post-list');
    if (!list) return;

    var allPosts = getPostsData();
    var byUrl = {};
    allPosts.forEach(function (p) { byUrl[normalizePath(p.url)] = p; });

    var catUrlMap = buildArchiveUrlMap(siteData.categories);
    var tagUrlMap = buildArchiveUrlMap(siteData.tags);

    list.querySelectorAll('article.card-wrapper').forEach(function (card) {
      bindCardSpotlight(card);
      var link = card.querySelector('a.post-preview');
      if (link && window.CyNj4xReadTracker) {
        card.classList.toggle('is-read-completed', window.CyNj4xReadTracker.isRead(link.getAttribute('href')));
      }
      if (card.getAttribute('data-meta-enhanced')) return;
      if (!link) return;

      var post = byUrl[normalizePath(link.getAttribute('href'))];
      if (!post) return;

      card.setAttribute('data-meta-enhanced', '1');
      var cardBody = card.querySelector('.card-body');
      if (!cardBody) return;

      var titleEl = cardBody.querySelector('.card-title');
      if (post.pin) prependPinIcon(titleEl);
      if (post.kind === 'quiz' || post.kind === 'flashcard') prependKindBadge(titleEl, post.kind);

      var oldMeta = cardBody.querySelector('.post-meta');
      var newMeta = buildCardMetaElement(post, catUrlMap, tagUrlMap);
      if (oldMeta) oldMeta.replaceWith(newMeta);
      else cardBody.appendChild(newMeta);
    });

    observeMobileCardSweeps(list);
  }

  function syncCategoryBoxHeight() {
    var nav = document.querySelector('#sidebar nav');
    var box = document.getElementById('sidebar-categories-box');
    var list = document.querySelector('#sidebar-categories-box .sidebar-cat-list');
    if (!nav || !box || !list) return;

    var items = list.querySelectorAll('.sidebar-cat-item');
    if (!items.length) {
      list.style.maxHeight = '';
      return;
    }

    list.style.maxHeight = '';

    var navStyle = window.getComputedStyle(nav);
    var navPadV = (parseFloat(navStyle.paddingTop) || 0) + (parseFloat(navStyle.paddingBottom) || 0);
    var header = box.querySelector('.sidebar-cat-header');
    var headerH = header ? header.offsetHeight : 0;
    var availBoxH = Math.max(120, nav.clientHeight - navPadV - 4);
    var availListH = Math.max(76, availBoxH - headerH - 6);

    var listStyle = window.getComputedStyle(list);
    var padBottom = parseFloat(listStyle.paddingBottom) || 0;
    var totalNeeded = Math.ceil(list.scrollHeight);

    if (totalNeeded <= availListH) {
      list.style.maxHeight = '';
      return;
    }

    var lastFit = items[0];
    for (var i = 0; i < items.length; i++) {
      var rowBottom = Math.ceil(items[i].offsetTop + items[i].offsetHeight + padBottom);
      if (rowBottom <= availListH) {
        lastFit = items[i];
      } else {
        break;
      }
    }

    var exactHeight = Math.ceil(lastFit.offsetTop + lastFit.offsetHeight + padBottom);
    if (exactHeight > 0) list.style.maxHeight = exactHeight + 'px';
  }

  function syncFixedPaginationLayout() {
    var nav = document.querySelector('nav[aria-label="Page Navigation"]');
    if (!nav) {
      document.body.classList.remove('has-fixed-pagination');
      return;
    }

    document.body.classList.add('has-fixed-pagination');
    var sidebar = document.getElementById('sidebar');
    if (sidebar && window.innerWidth >= 850) {
      var rect = sidebar.getBoundingClientRect();
      nav.style.left = Math.max(0, Math.round(rect.right)) + 'px';
    } else {
      nav.style.left = '0px';
    }
  }

  function renderTerminalPrompt(siteData, currentPath, postCtx) {
    try {
      var breadcrumb = document.querySelector('#breadcrumb');
      var mobileTitleEl = document.getElementById('topbar-title');
      var segments = currentPath.split('/').filter(Boolean);
      var aboutPath = siteData && siteData.aboutUrl ? normalizePath(siteData.aboutUrl) : '/about';
      var studyArt = document.querySelector('article.study-article');
      var studyType = studyArt ? studyArt.getAttribute('data-study-type') : '';
      var isPost = !!document.querySelector('article:not(.card-wrapper) header .post-meta');
      var cmd = 'ls ~/write-ups/';
      var mobileTitle = "0xCyNj4X's_Write-Up's";

      if (isPost) {
        var titleEl = document.querySelector('article:not(.card-wrapper) header h1');
        var postTitle = titleEl ? titleEl.textContent.trim() : '';
        if (!postTitle && segments.length) {
          postTitle = decodeURIComponent(segments[segments.length - 1]).replace(/[-_]+/g, ' ');
        }
        if (postCtx && postCtx.name && postCtx.kind) {
          cmd = 'cat ~/write-ups/' + postCtx.kind + '/"' + postCtx.name + '"/"' + postTitle + '"';
        } else if (studyType === 'flashcard') {
          cmd = 'cat ~/write-ups/flashcards/"' + postTitle + '"';
          mobileTitle = 'Flashcard';
        } else if (studyType === 'quiz') {
          cmd = 'cat ~/write-ups/quizzes/"' + postTitle + '"';
          mobileTitle = 'Quiz';
        } else {
          cmd = 'cat ~/write-ups/"' + postTitle + '"';
          mobileTitle = "0xCyNj4X's_Write-Up's";
        }
      } else if (currentPath === aboutPath) {
        cmd = 'whoami';
        mobileTitle = 'whoami';
      } else if ((segments[0] === 'categories' || segments[0] === 'tags') && segments.length >= 2) {
        var resolved = resolveArchiveFromPath(currentPath, siteData);
        var label = resolved ? resolved.name : decodeURIComponent(segments[segments.length - 1]).replace(/[-_]+/g, ' ');
        cmd = 'ls ~/write-ups/' + segments[0] + '/"' + label + '"/';
        mobileTitle = segments[0] === 'tags' ? ('Tags: #' + label) : ('Category: ' + label);
      } else if (segments.length === 1 && (segments[0] === 'categories' || segments[0] === 'tags')) {
        cmd = 'ls ~/write-ups/' + segments[0] + '/';
        mobileTitle = segments[0] === 'tags' ? 'Tags' : 'Categories';
      } else if (segments.length && !/^page\d+$/.test(segments[0])) {
        var section = decodeURIComponent(segments[segments.length - 1]).replace(/[-_]+/g, ' ');
        cmd = section.indexOf(' ') !== -1 ? 'cd ~/"' + section + '"' : 'cd ~/' + section;
      } else {
        try {
          var qParams = new URLSearchParams(window.location.search);
          var cleanParam = function (v) {
            return String(v || '').replace(/[\x00-\x1f\x7f\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, 100);
          };
          var qCat = cleanParam(qParams.get('category'));
          var qTag = cleanParam(qParams.get('tag'));
          var qType = cleanParam(qParams.get('type')).toLowerCase();
          if (qCat) {
            cmd = 'ls ~/write-ups/categories/"' + qCat + '"/';
            mobileTitle = 'Category: ' + qCat;
          } else if (qTag) {
            cmd = 'ls ~/write-ups/tags/"' + qTag + '"/';
            mobileTitle = 'Tags: #' + qTag;
          } else if (qType === 'quiz' || qType === 'quizzes') {
            cmd = 'ls ~/write-ups/quizzes/';
            mobileTitle = 'Quizzes';
          } else if (qType === 'flashcard' || qType === 'flashcards') {
            cmd = 'ls ~/write-ups/flashcards/';
            mobileTitle = 'Flashcards';
          } else {
            mobileTitle = "0xCyNj4X's_Write-Up's";
          }
        } catch (err) {
          mobileTitle = "0xCyNj4X's_Write-Up's";
        }
      }

      if (mobileTitleEl && mobileTitle) {
        mobileTitleEl.textContent = mobileTitle;
        if (mobileTitleEl.tagName === 'A') mobileTitleEl.setAttribute('href', (siteData && siteData.homeUrl) || '/');
      }

      if (!breadcrumb) return;

      breadcrumb.innerHTML =
        '<a href="/" class="term-prompt-user">0xCyNj4X@CyberSec</a>' +
        '<span class="term-prompt-sep">:</span>' +
        '<span class="term-prompt-path">~</span>' +
        '<span class="term-prompt-dollar">$</span>' +
        '<span class="term-prompt-cmd"></span>' +
        '<span class="term-cursor" aria-hidden="true"></span>';

      breadcrumb.setAttribute('data-base-cmd', cmd);
      breadcrumb.querySelector('.term-prompt-cmd').textContent = cmd;
      var tocCmd = cmd.replace(/\/+$/, '');
      if (!/\/\.toc$/.test(tocCmd)) tocCmd += '/.toc';
      document.querySelectorAll('.toc-cmd-text').forEach(function (el) { el.textContent = tocCmd; });
    } catch (e) {
      console.error('Terminal prompt error:', e);
    }
  }

  function renderUnifiedFeedIntoMain(main, ordered, siteData, ctxKind, ctxName, currentPath, isHomeFeed) {
    var catUrlMap = buildArchiveUrlMap(siteData.categories);
    var tagUrlMap = buildArchiveUrlMap(siteData.tags);

    var PER_PAGE = 5;
    var totalPages = Math.max(1, Math.ceil(ordered.length / PER_PAGE));

    function getRequestedPage() {
      try {
        var m = currentPath.match(/^\/page(\d+)$/);
        if (m) {
          var pn = parseInt(m[1], 10);
          if (!isNaN(pn) && pn >= 1) return Math.min(pn, totalPages);
        }
        var params = new URLSearchParams(window.location.search);
        var n = parseInt(params.get('page') || '1', 10);
        if (isNaN(n) || n < 1) return 1;
        return n > totalPages ? totalPages : n;
      } catch (e) { return 1; }
    }

    function createPostCard(post) {
      var art = document.createElement('article');
      var isReadDone = !!(window.CyNj4xReadTracker && window.CyNj4xReadTracker.isRead(post.url));
      art.className = 'card-wrapper card' + (isReadDone ? ' is-read-completed' : '');
      art.setAttribute('data-meta-enhanced', '1');
      bindCardSpotlight(art);

      var link = document.createElement('a');
      link.href = post.url;
      link.className = 'post-preview row g-0 flex-md-row-reverse';

      var hasImage = !!(post.image && post.image.trim());
      if (hasImage) {
        var imgCol = document.createElement('div');
        imgCol.className = 'col-md-5';
        var imgWrap = document.createElement('div');
        imgWrap.className = 'preview-img';
        var img = document.createElement('img');
        img.src = post.image;
        img.alt = post.imageAlt || post.title;
        img.loading = 'lazy';
        imgWrap.appendChild(img);
        imgCol.appendChild(imgWrap);
        link.appendChild(imgCol);
      }

      var bodyCol = document.createElement('div');
      bodyCol.className = hasImage ? 'col-md-7' : 'col-md-12';

      var cardBody = document.createElement('div');
      cardBody.className = 'card-body d-flex flex-column';

      var title = document.createElement('h1');
      title.className = 'card-title my-2 mt-md-0';
      title.textContent = post.title;
      if (post.pin) prependPinIcon(title);
      if (post.kind === 'quiz' || post.kind === 'flashcard') prependKindBadge(title, post.kind);

      var descWrap = document.createElement('div');
      descWrap.className = 'card-text content mt-0 mb-3';
      var descP = document.createElement('p');
      descP.textContent = post.desc || '';
      descWrap.appendChild(descP);

      cardBody.appendChild(title);
      cardBody.appendChild(descWrap);
      cardBody.appendChild(buildCardMetaElement(post, catUrlMap, tagUrlMap));
      bodyCol.appendChild(cardBody);
      link.appendChild(bodyCol);
      art.appendChild(link);
      return art;
    }

    function pageHref(targetPage) {
      var params = new URLSearchParams(window.location.search);
      params.delete('page');
      var basePath = isHomeFeed ? '/' : window.location.pathname;
      if (targetPage > 1) params.set('page', String(targetPage));
      var qs = params.toString();
      return qs ? (basePath + '?' + qs) : basePath;
    }

    function renderPage(pageNum, pushHistory) {
      main.innerHTML = '';

      var listEl = document.createElement('div');
      listEl.id = 'post-list';
      listEl.className = 'flex-grow-1 px-xl-1';

      var start = (pageNum - 1) * PER_PAGE;
      ordered.slice(start, start + PER_PAGE).forEach(function (post) {
        listEl.appendChild(createPostCard(post));
      });

      main.appendChild(listEl);
      observeMobileCardSweeps(listEl);

      if (totalPages > 1) {
        var navEl = document.createElement('nav');
        navEl.setAttribute('aria-label', 'Page Navigation');

        var ul = document.createElement('ul');
        ul.className = 'pagination align-items-center mt-4 mb-0';

        function addArrowItem(iconHtml, targetPage, disabled, ariaLabel) {
          var li = document.createElement('li');
          li.className = 'page-item' + (disabled ? ' disabled' : '');

          var el = document.createElement(disabled ? 'span' : 'a');
          el.className = 'page-link';
          el.setAttribute('aria-label', ariaLabel);
          if (disabled) el.setAttribute('aria-disabled', 'true');
          el.innerHTML = iconHtml;

          if (!disabled) {
            el.href = pageHref(targetPage);
            el.addEventListener('click', function (e) {
              e.preventDefault();
              renderPage(targetPage, true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          }

          li.appendChild(el);
          ul.appendChild(li);
        }

        function addIndexItem(current, total) {
          var li = document.createElement('li');
          li.className = 'page-index';
          li.setAttribute('aria-current', 'page');

          var curSpan = document.createElement('span');
          curSpan.className = 'page-index-current';
          curSpan.textContent = String(current);

          var sepSpan = document.createElement('span');
          sepSpan.className = 'page-index-sep';
          sepSpan.textContent = '/';

          var totSpan = document.createElement('span');
          totSpan.className = 'page-index-total';
          totSpan.textContent = String(total);

          li.appendChild(curSpan);
          li.appendChild(sepSpan);
          li.appendChild(totSpan);
          ul.appendChild(li);
        }

        addArrowItem('<i class="fas fa-angle-left"></i>', pageNum - 1, pageNum <= 1, 'previous-page');
        addIndexItem(pageNum, totalPages);
        addArrowItem('<i class="fas fa-angle-right"></i>', pageNum + 1, pageNum >= totalPages, 'next-page');

        navEl.appendChild(ul);
        main.appendChild(navEl);
      }

      if (pushHistory && window.history && window.history.pushState) {
        window.history.pushState({ page: pageNum }, '', pageHref(pageNum));
      }

      syncFixedPaginationLayout();
    }

    renderPage(getRequestedPage(), false);
    if (!main.getAttribute('data-unified-pop')) {
      main.setAttribute('data-unified-pop', '1');
      window.addEventListener('popstate', function () { renderPage(getRequestedPage(), false); });
    }
  }

  function renderUnifiedHomepageFeed(siteData, currentPath) {
    var list = document.getElementById('post-list');
    var main = document.querySelector('#main-wrapper main');
    if (!list || !main || main.getAttribute('data-unified-home-rendered')) return;
    main.setAttribute('data-unified-home-rendered', '1');

    var allPosts = getPostsData().slice();
    if (!allPosts.length) return;

    var filterKind = null;
    var filterVal = null;
    try {
      var qParams = new URLSearchParams(window.location.search);
      var cleanQ = function (v) {
        return String(v || '').replace(/[\x00-\x1f\x7f\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, 100);
      };
      if (qParams.get('category')) {
        filterKind = 'categories';
        filterVal = cleanQ(qParams.get('category'));
      } else if (qParams.get('tag')) {
        filterKind = 'tags';
        filterVal = cleanQ(qParams.get('tag'));
      } else if (qParams.get('type')) {
        var rawType = cleanQ(qParams.get('type')).toLowerCase();
        filterKind = 'kind';
        filterVal = (rawType === 'quizzes' || rawType === 'quiz') ? 'quiz'
          : ((rawType === 'flashcards' || rawType === 'flashcard') ? 'flashcard' : rawType);
      }
    } catch (e) {}

    var filtered = allPosts.filter(function (item) {
      if (!filterKind || !filterVal) return true;
      if (filterKind === 'kind') {
        return String(item.kind || '').toLowerCase() === String(filterVal).toLowerCase();
      }
      var target = String(filterVal).toLowerCase();
      return Array.isArray(item[filterKind]) && item[filterKind].some(function (v) {
        return String(v).toLowerCase() === target;
      });
    });

    filtered.sort(function (a, b) {
      if (Boolean(a.pin) !== Boolean(b.pin)) return a.pin ? -1 : 1;
      return (Number(b.dateTs) || 0) - (Number(a.dateTs) || 0);
    });

    renderUnifiedFeedIntoMain(main, filtered, siteData, filterKind, filterVal, currentPath, true);
  }

  function renderArchiveAsHomepage(siteData, currentPath) {
    var pageCat = document.getElementById('page-category');
    var pageTag = document.getElementById('page-tag');
    var pageRoot = pageCat || pageTag;
    if (!pageRoot || document.getElementById('post-list')) return;

    var kind = pageTag ? 'tags' : 'categories';
    var field = pageTag ? 'tags' : 'categories';
    var allPosts = getPostsData();
    var resolved = resolveArchiveFromPath(currentPath, siteData);
    var archiveName = resolved ? resolved.name : '';

    if (!archiveName) {
      var h1 = pageRoot.querySelector('h1');
      if (h1) {
        var clone = h1.cloneNode(true);
        clone.querySelectorAll('i, span').forEach(function (el) { el.remove(); });
        archiveName = clone.textContent.trim();
      }
    }

    if (!archiveName) {
      pageRoot.style.opacity = '1';
      return;
    }

    var targetLower = archiveName.toLowerCase();
    var matched = allPosts.filter(function (post) {
      return Array.isArray(post[field]) && post[field].some(function (val) {
        return String(val).toLowerCase() === targetLower;
      });
    });

    matched.sort(function (a, b) {
      if (Boolean(a.pin) !== Boolean(b.pin)) return a.pin ? -1 : 1;
      return (Number(b.dateTs) || 0) - (Number(a.dateTs) || 0);
    });

    var main = document.querySelector('#main-wrapper main');
    if (!main) return;
    renderUnifiedFeedIntoMain(main, matched, siteData, kind, archiveName, currentPath, false);
  }

  function buildSidebarAndPageUI() {
    try {
      var titleEl = document.querySelector('#sidebar a.site-title');
      if (titleEl) {
        titleEl.textContent = 'Joys K Mathew';
        titleEl.setAttribute('data-text', 'Joys K Mathew');
        titleEl.classList.add('term-title-fx');
      }

      var data = getSiteData();
      var currentPath = normalizePath(window.location.pathname);
      var homePath = normalizePath(data.homeUrl);
      var aboutPath = normalizePath(data.aboutUrl);
      var isHomeOrPaginated = currentPath === homePath || /^\/page\d+$/.test(currentPath);
      var isCategoryView = !!document.getElementById('page-category') || /^\/categories\/.+/.test(currentPath);
      var isTagView = !!document.getElementById('page-tag') || /^\/tags\/.+/.test(currentPath);
      var isPost = !!document.querySelector('article:not(.card-wrapper) header .post-meta');

      if (isHomeOrPaginated || isCategoryView || isTagView) document.body.classList.add('is-dashboard');
      else document.body.classList.remove('is-dashboard');

      var postCtx = isPost ? getPostArchiveContext(data, currentPath) : null;
      renderTerminalPrompt(data, currentPath, postCtx);

      var nav = document.querySelector('#sidebar nav');
      if (nav && !document.getElementById('sidebar-categories-box')) {
        var box = document.createElement('div');
        box.id = 'sidebar-categories-box';
        box.setAttribute('aria-label', 'Categories');

        var header = document.createElement('div');
        header.className = 'sidebar-cat-header';
        var headerTitle = document.createElement('span');
        headerTitle.textContent = 'Categories';
        var headerCount = document.createElement('span');
        headerCount.className = 'sidebar-cat-header-count';
        headerCount.textContent = '[' + (data.categories ? data.categories.length : 0) + ']';
        header.appendChild(headerTitle);
        header.appendChild(headerCount);

        var list = document.createElement('div');
        list.className = 'sidebar-cat-list';

        function makeCatRow(name, count, url, active) {
          var a = document.createElement('a');
          a.href = url;
          a.className = 'sidebar-cat-item' + (active ? ' is-active' : '');

          var left = document.createElement('span');
          left.className = 'sidebar-cat-name';
          var prefix = document.createElement('span');
          prefix.className = 'sidebar-cat-prefix';
          prefix.textContent = '>';
          left.appendChild(prefix);
          left.appendChild(document.createTextNode(name));

          var badge = document.createElement('span');
          badge.className = 'sidebar-cat-count';
          badge.textContent = '[' + count + ']';

          a.appendChild(left);
          a.appendChild(badge);
          return a;
        }

        list.appendChild(makeCatRow('All', data.total || 0, data.homeUrl || '/', isHomeOrPaginated && !/[?&](category|tag|type)=/.test(window.location.search)));

        var catSeen = {};
        var cats = Array.isArray(data.categories) ? data.categories.slice() : [];
        cats.forEach(function (c) { catSeen[String(c.name).toLowerCase()] = true; });

        var extraCounts = {};
        var extraNames = {};
        getPostsData().forEach(function (item) {
          if (Array.isArray(item.categories)) {
            item.categories.forEach(function (cn) {
              var lc = String(cn).toLowerCase();
              if (!catSeen[lc]) {
                extraCounts[lc] = (extraCounts[lc] || 0) + 1;
                if (!extraNames[lc]) extraNames[lc] = cn;
              }
            });
          }
        });
        Object.keys(extraNames).forEach(function (lc) {
          cats.push({ name: extraNames[lc], count: extraCounts[lc], url: '/?category=' + encodeURIComponent(extraNames[lc]) });
        });

        headerCount.textContent = '[' + cats.length + ']';

        cats.sort(function (a, b) {
          return String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' });
        });

        var activeQueryCat = '';
        try { activeQueryCat = (new URLSearchParams(window.location.search).get('category') || '').toLowerCase(); } catch (err) {}

        if (cats.length) {
          cats.forEach(function (cat) {
            var catPath = normalizePath(cat.url);
            var isCatCtx = postCtx && postCtx.kind === 'categories' &&
              (postCtx.url === catPath || String(postCtx.name).toLowerCase() === String(cat.name).toLowerCase());
            var isQueryCat = activeQueryCat && String(cat.name).toLowerCase() === activeQueryCat;
            var isActive = currentPath === catPath || isCatCtx || isQueryCat;
            list.appendChild(makeCatRow(cat.name, cat.count, cat.url, isActive));
          });
        } else {
          var empty = document.createElement('div');
          empty.className = 'sidebar-cat-empty';
          empty.textContent = 'No categories yet';
          list.appendChild(empty);
        }

        box.appendChild(header);
        box.appendChild(list);
        nav.appendChild(box);

        if ('ResizeObserver' in window && !nav.getAttribute('data-cat-resize-obs')) {
          nav.setAttribute('data-cat-resize-obs', '1');
          try {
            var ro = new ResizeObserver(function () { syncCategoryBoxHeight(); });
            ro.observe(nav);
            var profile = document.querySelector('#sidebar .profile-wrapper');
            if (profile) ro.observe(profile);
          } catch (err) {}
        }
      }

      syncCategoryBoxHeight();

      var activeCatItem = document.querySelector('#sidebar-categories-box .sidebar-cat-item.is-active');
      if (activeCatItem) {
        try { activeCatItem.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      }

      var bottom = document.querySelector('#sidebar .sidebar-bottom');
      if (bottom && !document.getElementById('sidebar-whoami')) {
        var whoami = document.createElement('a');
        whoami.id = 'sidebar-whoami';
        whoami.href = data.aboutUrl || '/about/';
        whoami.setAttribute('title', 'About Joys K Mathew');
        if (currentPath === aboutPath) whoami.classList.add('is-active');
        whoami.innerHTML =
          '<span class="whoami-prompt">~$</span>' +
          '<span class="whoami-cmd">whoami</span>' +
          '<span class="whoami-cursor" aria-hidden="true"></span>';
        bottom.appendChild(whoami);
      }

      if (isHomeOrPaginated) renderUnifiedHomepageFeed(data, currentPath);
      renderArchiveAsHomepage(data, currentPath);
      enhanceHomepageCards(data);
      syncFixedPaginationLayout();
    } catch (e) {
      console.error('Sidebar/Category UI error:', e);
    }
  }

  if (document.readyState !== 'loading') buildSidebarAndPageUI();
  else document.addEventListener('DOMContentLoaded', buildSidebarAndPageUI);

  window.addEventListener('load', function () {
    buildSidebarAndPageUI();
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncCategoryBoxHeight);
  }

  window.addEventListener('pageshow', function () {
    syncReadCompletedCards();
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  });

  window.addEventListener('resize', function () {
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  }, { passive: true });
})();
