(function () {
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initFlashcardDeck(payload) {
    var root = document.getElementById('study-player-root');
    if (!root) return;

    var cards = Array.isArray(payload.cards) ? payload.cards : [];
    if (!cards.length) {
      root.innerHTML = '<div class="study-empty">This deck has no cards yet. Add cards in Pages CMS under <strong>Flashcards</strong>.</div>';
      return;
    }

    var state = {
      idx: 0,
      flipped: false
    };

    function render() {
      var card = cards[state.idx];
      var pct = Math.round(((state.idx + 1) / cards.length) * 100);

      root.innerHTML = '';

      /* Progress bar */
      var progWrap = document.createElement('div');
      progWrap.className = 'study-progress-wrap';
      progWrap.innerHTML =
        '<div class="study-progress-meta">' +
          '<span>Card <strong>' + (state.idx + 1) + '</strong> of <strong>' + cards.length + '</strong></span>' +
          '<span>' + pct + '%</span>' +
        '</div>' +
        '<div class="study-progress-track"><div class="study-progress-fill" style="width:' + pct + '%"></div></div>';
      root.appendChild(progWrap);

      /* 3D two-sided flip card */
      var stage = document.createElement('div');
      stage.className = 'study-flashcard-stage';

      var cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'study-flashcard' + (state.flipped ? ' is-flipped' : '');
      cardBtn.setAttribute('aria-label', state.flipped ? 'Answer side shown, activate to flip to question' : 'Question side shown, activate to flip to answer');
      cardBtn.innerHTML =
        '<div class="study-flashcard-inner">' +
          '<div class="study-flashcard-face study-face-front">' +
            '<div class="study-face-tag">Question</div>' +
            '<div class="study-face-content">' + escHtml(card.front || '') + '</div>' +
            '<div class="study-face-foot">Click card or press Flip</div>' +
          '</div>' +
          '<div class="study-flashcard-face study-face-back">' +
            '<div class="study-face-tag">Answer</div>' +
            '<div class="study-face-content">' + escHtml(card.back || '') + '</div>' +
            '<div class="study-face-foot">Click card or press Flip</div>' +
          '</div>' +
        '</div>';

      cardBtn.addEventListener('click', function () {
        state.flipped = !state.flipped;
        cardBtn.classList.toggle('is-flipped', state.flipped);
      });

      stage.appendChild(cardBtn);
      root.appendChild(stage);

      /* Controls: Previous, Flip, Next ONLY */
      var controls = document.createElement('div');
      controls.className = 'study-controls';

      var prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'study-btn';
      prevBtn.disabled = state.idx <= 0;
      prevBtn.innerHTML = '<i class="fas fa-arrow-left"></i> Previous';
      prevBtn.addEventListener('click', function () {
        if (state.idx > 0) {
          state.idx -= 1;
          state.flipped = false;
          render();
        }
      });

      var flipBtn = document.createElement('button');
      flipBtn.type = 'button';
      flipBtn.className = 'study-btn study-btn-primary';
      flipBtn.innerHTML = '<i class="fas fa-rotate"></i> Flip';
      flipBtn.addEventListener('click', function () {
        state.flipped = !state.flipped;
        cardBtn.classList.toggle('is-flipped', state.flipped);
      });

      var nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'study-btn';
      nextBtn.disabled = state.idx >= cards.length - 1;
      nextBtn.innerHTML = 'Next <i class="fas fa-arrow-right"></i>';
      nextBtn.addEventListener('click', function () {
        if (state.idx < cards.length - 1) {
          state.idx += 1;
          state.flipped = false;
          render();
        }
      });

      controls.appendChild(prevBtn);
      controls.appendChild(flipBtn);
      controls.appendChild(nextBtn);
      root.appendChild(controls);
    }

    render();
  }

  function normalizeQuestion(rawQ) {
    var q = rawQ || {};
    var opts = Array.isArray(q.options) ? q.options.map(function (o, idx) {
      if (typeof o === 'string') {
        var legacyAnswer = typeof q.answer === 'number' ? q.answer : parseInt(q.answer, 10);
        return {
          text: o,
          is_correct: idx === legacyAnswer,
          explanation: (idx === legacyAnswer && q.explanation) ? q.explanation : ''
        };
      }
      return {
        text: o && o.text != null ? String(o.text) : '',
        is_correct: Boolean(o && o.is_correct),
        explanation: o && o.explanation ? String(o.explanation) : ''
      };
    }) : [];

    var correctCount = opts.filter(function (o) { return o.is_correct; }).length;
    var isMultiple = Boolean(q.multiple) || correctCount > 1;

    return {
      question: q.question ? String(q.question) : '',
      multiple: isMultiple,
      options: opts
    };
  }

  function initQuizPlayer(payload) {
    var root = document.getElementById('study-quiz-root');
    if (!root) return;

    var questions = Array.isArray(payload.questions) ? payload.questions.map(normalizeQuestion) : [];
    if (!questions.length) {
      root.innerHTML = '<div class="study-empty">This quiz has no questions yet. Add questions in Pages CMS under <strong>Quizzes</strong>.</div>';
      return;
    }

    var state = {
      idx: 0,
      picks: {},    /* { qIdx: Set<optIdx> } */
      revealed: {}  /* { qIdx: boolean } */
    };

    function getPickSet(qIdx) {
      if (!state.picks[qIdx]) state.picks[qIdx] = {};
      return state.picks[qIdx];
    }

    function render() {
      var q = questions[state.idx];
      var pct = Math.round(((state.idx + 1) / questions.length) * 100);
      var pickMap = getPickSet(state.idx);
      var isRevealed = Boolean(state.revealed[state.idx]);

      root.innerHTML = '';

      /* Progress bar */
      var progWrap = document.createElement('div');
      progWrap.className = 'study-progress-wrap';
      progWrap.innerHTML =
        '<div class="study-progress-meta">' +
          '<span>Question <strong>' + (state.idx + 1) + '</strong> of <strong>' + questions.length + '</strong></span>' +
          '<span class="study-progress-mode">' + (q.multiple ? 'Select all that apply' : 'Single choice') + '</span>' +
        '</div>' +
        '<div class="study-progress-track"><div class="study-progress-fill" style="width:' + pct + '%"></div></div>';
      root.appendChild(progWrap);

      /* Question + Options */
      var box = document.createElement('div');
      box.className = 'study-quiz-box';

      var qEl = document.createElement('div');
      qEl.className = 'study-quiz-q';
      qEl.textContent = q.question;
      box.appendChild(qEl);

      var optsEl = document.createElement('div');
      optsEl.className = 'study-quiz-options';

      function isAllCorrectPicked() {
        var hasCorrectOpt = q.options.some(function (o) { return Boolean(o.is_correct); });
        if (!hasCorrectOpt) {
          return Object.keys(pickMap).some(function (k) { return Boolean(pickMap[k]); });
        }
        return q.options.every(function (o, idx) {
          return !o.is_correct || Boolean(pickMap[idx]);
        });
      }

      if (q.multiple && !isRevealed && isAllCorrectPicked()) {
        state.revealed[state.idx] = true;
        isRevealed = true;
      }

      q.options.forEach(function (opt, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var isPicked = Boolean(pickMap[i]);
        var isOptRevealed = isRevealed || (q.multiple && isPicked);
        var classes = ['study-quiz-option'];
        if (q.multiple) classes.push('is-multi');
        if (isPicked) classes.push('is-picked');
        if (isOptRevealed) {
          classes.push(opt.is_correct ? 'is-correct' : 'is-wrong');
        }
        btn.className = classes.join(' ');
        btn.disabled = isOptRevealed;

        var markerHtml = q.multiple
          ? (isPicked ? '<i class="fas fa-check"></i>' : '')
          : escHtml(LETTERS[i] || String(i + 1));

        var pickedBadge = (isOptRevealed && isPicked)
          ? '<span class="study-opt-picked-tag">Selected</span>'
          : '';

        var explanationHtml = (isOptRevealed && opt.explanation)
          ? '<div class="study-opt-explanation">' + escHtml(opt.explanation) + '</div>'
          : '';

        btn.innerHTML =
          '<span class="study-opt-marker">' + markerHtml + '</span>' +
          '<div class="study-opt-body">' +
            '<div class="study-opt-text"><span>' + escHtml(opt.text) + '</span>' + pickedBadge + '</div>' +
            explanationHtml +
          '</div>';

        btn.addEventListener('click', function () {
          if (state.revealed[state.idx]) return;
          if (q.multiple) {
            if (pickMap[i]) return;
            pickMap[i] = true;
            if (isAllCorrectPicked()) {
              state.revealed[state.idx] = true;
            }
            render();
          } else {
            state.picks[state.idx] = {};
            state.picks[state.idx][i] = true;
            state.revealed[state.idx] = true;
            render();
          }
        });

        optsEl.appendChild(btn);
      });

      box.appendChild(optsEl);
      root.appendChild(box);

      /* Controls: Previous and Next (Next activates only after the complete answer is shown) */
      var controls = document.createElement('div');
      controls.className = 'study-controls';

      var prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'study-btn';
      prevBtn.disabled = state.idx <= 0;
      prevBtn.innerHTML = '<i class="fas fa-arrow-left"></i> Previous';
      prevBtn.addEventListener('click', function () {
        if (state.idx > 0) {
          state.idx -= 1;
          render();
        }
      });
      controls.appendChild(prevBtn);

      var nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'study-btn';
      nextBtn.disabled = (state.idx >= questions.length - 1) || !isRevealed;
      nextBtn.innerHTML = 'Next <i class="fas fa-arrow-right"></i>';
      nextBtn.addEventListener('click', function () {
        if (state.idx < questions.length - 1) {
          state.idx += 1;
          render();
        }
      });
      controls.appendChild(nextBtn);

      root.appendChild(controls);
    }

    render();
  }

  function initStudy() {
    var payloadEl = document.getElementById('study-payload');
    if (!payloadEl) return;

    try {
      var payload = JSON.parse(payloadEl.textContent);
      if (payload.kind === 'flashcard') initFlashcardDeck(payload);
      else if (payload.kind === 'quiz') initQuizPlayer(payload);
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudy);
  } else {
    initStudy();
  }
})();
