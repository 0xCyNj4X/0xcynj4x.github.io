(function () {
  var progressBar = null;
  var circumference = 2 * Math.PI * 20;

  function updateBackToTopProgress() {
    if (!progressBar) return;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
    progressBar.style.strokeDashoffset = (circumference * (1 - ratio)).toFixed(2);
  }

  function initBackToTopProgress() {
    try {
      if (document.querySelector('.study-article')) return;
      var btn = document.getElementById('back-to-top');
      if (!btn) return;

      if (!btn.querySelector('.btt-progress-ring')) {
        var svgNS = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'btt-progress-ring');
        svg.setAttribute('viewBox', '0 0 44 44');
        svg.setAttribute('aria-hidden', 'true');

        var track = document.createElementNS(svgNS, 'circle');
        track.setAttribute('class', 'btt-progress-track');
        track.setAttribute('cx', '22');
        track.setAttribute('cy', '22');
        track.setAttribute('r', '20');

        var bar = document.createElementNS(svgNS, 'circle');
        bar.setAttribute('class', 'btt-progress-bar');
        bar.setAttribute('cx', '22');
        bar.setAttribute('cy', '22');
        bar.setAttribute('r', '20');
        bar.style.strokeDasharray = circumference.toFixed(2);
        bar.style.strokeDashoffset = circumference.toFixed(2);

        svg.appendChild(track);
        svg.appendChild(bar);
        btn.appendChild(svg);
        progressBar = bar;
      } else {
        progressBar = btn.querySelector('.btt-progress-bar');
      }

      updateBackToTopProgress();
    } catch (e) {
      console.error('Back-to-top progress error:', e);
    }
  }

  if (document.readyState !== 'loading') initBackToTopProgress();
  else document.addEventListener('DOMContentLoaded', initBackToTopProgress);
  window.addEventListener('load', initBackToTopProgress);
  window.addEventListener('scroll', updateBackToTopProgress, { passive: true });
  window.addEventListener('resize', updateBackToTopProgress, { passive: true });
})();
