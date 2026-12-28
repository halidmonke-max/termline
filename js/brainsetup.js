/* The study brain is part of Termline, not an extra: on a computer that can run it, a short setup asks which
   size to fetch (no skip button). The download then runs in the background with a small progress pill,
   so studying never waits for it. Computers without WebGPU are told why and carry on with Termline's own tools. */
(function (TL) {
  let box = null, pill = null, off = null;
  function needed() { const B = TL.brain; return B && B.supported() && !B.chosen() && B.state.phase !== 'loading'; }
  function showPill() {
    if (!pill) { pill = document.createElement('div'); pill.className = 'brainPill'; pill.setAttribute('role', 'status'); document.body.appendChild(pill); }
    const st = TL.brain.state, pct = Math.round((st.progress || 0) * 100);
    if (st.phase === 'loading') pill.innerHTML = '<b>Study brain</b><span>' + pct + '%</span><i style="--p:' + pct + '%"></i>';
    else if (st.phase === 'error') pill.innerHTML = '<b>Study brain</b><span>Paused</span><button class="sm" id="brainRetry">Try again</button>';
    else { pill.innerHTML = '<b>Study brain ready</b>'; setTimeout(() => { if (pill) { pill.remove(); pill = null; if (off) { off(); off = null; } } }, 2500); }
    const r = pill.querySelector('#brainRetry'); if (r) r.onclick = () => TL.brain.load(TL.brain.state.model || (TL.brain.MODELS.find(m => m.best) || TL.brain.MODELS[1]).id).catch(() => {});
  }
  function start(id) {
    if (box) { box.remove(); box = null; }
    if (!off) off = TL.brain.on(showPill);
    TL.brain.load(id).then(() => { /* free the memory until the first question */ }, () => {});
    showPill();
  }
  function open() {
    if (box || !needed()) return;
    const B = TL.brain;
    box = document.createElement('div'); box.className = 'gate brainGate'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Set up the study brain');
    box.innerHTML = (TL.gateScene ? TL.gateScene.html() : '') + '<div class="gateCard"><h1>One last step: the study brain</h1><p class="t2">Termline\'s study brain writes your notes, questions and answers. It runs on this computer, so nothing you write leaves it. It downloads once, in the background, while you study.</p>' +
      '<div class="brainPick" role="group" aria-label="Brain size">' + B.MODELS.filter(m => !m.old).reverse().sort((a, b) => (b.best ? 1 : 0) - (a.best ? 1 : 0)).map(m => '<button data-brain="' + m.id + '"' + (m.best ? ' class="best"' : '') + '><b>' + m.name + (m.best ? ' <span class="bestTag">Recommended</span>' : '') + '</b><small>' + m.size + '</small><small>' + m.note + '</small></button>').join('') + '</div>' +
      '<p class="xs mut" style="margin-top:12px">Needs Wi-Fi for the first download only. If this computer runs slowly afterwards, pick a smaller size in You, then Settings.</p></div>';
    document.body.appendChild(box); if (TL.gateScene) TL.gateScene.light(box);
    box.querySelectorAll('[data-brain]').forEach(b => b.addEventListener('click', () => start(b.dataset.brain)));
  }
  function check() {
    if (TL.brainDowngraded && TL.toast) { TL.toast('The study brain was too big for this computer, so it now uses ' + TL.brainDowngraded + '. Change it in You, then Settings'); TL.brainDowngraded = null; }
    if (document.querySelector('.gate:not(.brainGate)') || document.querySelector('.tut')) { setTimeout(check, 1500); return; } // after log in and the tour
    if (needed()) open();
    else if (TL.brain && (TL.brain.state.phase === 'loading' || TL.brain.state.phase === 'error')) { if (!off) off = TL.brain.on(showPill); showPill(); } // a cleared or stalled download says so, with Try again
  }
  TL.brainSetup = { open, check };
  if (document.readyState === 'complete') setTimeout(check, 1800); else addEventListener('load', () => setTimeout(check, 1800));
})(window.TL = window.TL || {});
