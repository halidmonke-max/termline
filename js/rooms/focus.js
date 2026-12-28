/* Focus: Kapi's carriage beside a departure board of subject stopwatches,
   timed runs and strict mode. Kapi studies while you study, gazes out when
   you are idle, and dozes off if you leave the tab during a strict run. */
(function (TL) {
  const L = TL.logic, esc = TL.esc;
  let mode = 'watch'; // watch | 25 | 50
  let unsub = null;

  const weatherNow = () => TL.study.weatherAt(Date.now(), TL.S.capy.weather, TL.S.capy.place === 'snow');
  const capyState = (r) => (r ? (r.held ? 'held' : 'study') : 'idle');

  function line(r, wx) {
    if (r && r.held) return 'Kapi dozed off when you left the tab. Time still logs, but this run earns no stamps.';
    if (r) {
      const n = L.stampsFor(TL.runElapsed() / 6e4);
      return 'Kapi is studying with you' + (wx === 'rain' ? ' while it rains' : wx === 'snow' ? ' while it snows' : '') + '. ' + (n ? n + ' stamp' + (n > 1 ? 's' : '') + ' so far this run.' : 'First stamp at 10 minutes.');
    }
    const idle = ['Kapi is watching the hills go by. Start a run and the train moves.', 'Kapi saved you a seat by the window.', 'Kapi has a fresh notebook open. Pick a line.'];
    return wx === 'rain' ? 'Rain on the glass. A good evening to study, Kapi thinks.' : idle[new Date().getHours() % idle.length];
  }

  function render(el) {
    const r = TL.S.running, subs = TL.S.subjects;
    TL.capy.migrate(TL.S);
    const totals = {};
    TL.S.sessions.forEach(s => { if (L.dayKey(s.start) === L.dayKey(Date.now())) totals[s.subjectId] = (totals[s.subjectId] || 0) + s.min; });
    const runSub = r && TL.subject(r.subjectId);
    const wx = weatherNow();

    // The carriage is built once and kept, so re-renders never restart the scenery or Kapi.
    if (!el.querySelector('#fscene')) {
      el.innerHTML = '<div class="head"><div><h1 id="h-focus">Focus</h1><p>Pick a line and run. The train only moves while you study.</p></div>' +
        '<div class="row"><button class="sm ghost" id="sndBtn"></button><a class="btn sm" href="#shop" id="shopLink"></a></div></div>' +
        '<div class="focusTop"><div class="sceneCol"><div id="fscene" class="sceneWrap"></div><p class="kapiLine" id="kapiLine"></p></div><div id="focusBody"></div></div>';
      el.querySelector('#sndBtn').addEventListener('click', () => {
        TL.S.capy.sound = !TL.S.capy.sound; TL.save();
        syncSound(); paintChrome(el);
      });
    }
    paintChrome(el);
    TL.capy.mount(el.querySelector('#fscene'), TL.S.capy, capyState(r), !!(r && !r.held), TL.runProgress(), wx, TL.capy.car(TL.S, TL.S.capy.place).layout);
    el.querySelector('#kapiLine').textContent = line(r, wx);
    syncSound();

    const rows = subs.map(s => {
      const on = r && r.subjectId === s.id;
      return '<li class="' + (on ? 'on' : '') + '" data-id="' + esc(s.id) + '"><i class="bar" style="background:' + esc(s.color) + '"></i>' +
        '<span class="nm">' + esc(s.name) + '</span><span class="tt num">' + TL.fmtMin((totals[s.id] || 0) + (on ? TL.runElapsed() / 6e4 : 0)) + '</span>' +
        '<button class="play" aria-label="' + (on ? 'Stop ' : 'Start ') + esc(s.name) + '">' + TL.icon(on ? 'stop' : 'play') + '</button></li>';
    }).join('');
    const status = !r ? (TL.S.settings.strict ? 'Strict mode is on. Leaving this tab sends Kapi to sleep and the run earns no stamps.' : 'Strict mode is off. Runs always earn stamps.')
      : r.held ? 'Signal held: you left the tab. Time still logs, but this run earns no stamps.'
      : r.strict ? 'Stay on this tab. One stamp per 15 minutes.' : 'One stamp per 15 minutes.';
    const runMode = r ? (r.mode === 'timer' ? String(r.length) : 'watch') : mode;
    const arrived = !r && TL.justArrived && Date.now() - TL.justArrived < 6000;

    el.querySelector('#focusBody').innerHTML =
      (subs.length ? '' : '<div class="panel empty" style="margin-bottom:20px"><b>No lines yet.</b>Add a subject on the Line room, then come back to start a run.<a class="btn" href="#line">Go to Line</a></div>') +
      '<div class="board">' +
      '<div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="Run type">' +
      [['watch', 'Stopwatch'], ['25', '25 min'], ['50', '50 min']].map(([k, l]) => '<button data-mode="' + k + '" aria-pressed="' + (runMode === k) + '"' + (r ? ' disabled' : '') + '>' + l + '</button>').join('') +
      '</div><label class="row sm mut" style="gap:8px"><input type="checkbox" id="strict" ' + (TL.S.settings.strict ? 'checked' : '') + (r ? ' disabled' : '') + '>Strict</label></div>' +
      '<div class="clockFace">' + (arrived ? '<div class="arrive" aria-hidden="true">Arrived</div>' : '') + '<div class="lineName">' + (runSub ? '<i class="dot" style="background:' + esc(runSub.color) + '"></i>' + esc(runSub.name) : 'No run') + '</div>' +
      '<div class="timer num' + (r && r.held ? ' held' : '') + '" id="bigTimer" aria-live="off">' + (r ? TL.fmtClock(L.runClockMs(r, Date.now())) : (mode === 'watch' ? '00:00' : mode + ':00')) + '</div>' +
      '<p class="sm mut" style="max-width:44ch">' + esc(status) + '</p>' +
      (r ? '<button class="sig" id="stopRun" style="margin-top:8px">' + TL.icon('stop') + 'End run and log it</button>' : '') + '</div>' +
      (subs.length ? '<ul class="boardList" aria-label="Lines">' + rows + '</ul>' : '') +
      '</div>';

    const bt = el.querySelector('#bigTimer'); TL.train.flap(bt, bt.textContent); // departure-board tiles
    el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; render(el); }));
    const st = el.querySelector('#strict');
    if (st) st.addEventListener('change', () => { TL.S.settings.strict = st.checked; TL.save(); render(el); });
    el.querySelectorAll('.boardList li').forEach(li => li.querySelector('.play').addEventListener('click', () => {
      const cur = TL.S.running;
      if (cur && cur.subjectId === li.dataset.id) TL.finishRun();
      else TL.startRun(li.dataset.id, mode === 'watch' ? 'watch' : 'timer', mode === 'watch' ? 0 : +mode);
      render(el);
    }));
    const stop = el.querySelector('#stopRun');
    if (stop) stop.addEventListener('click', () => { TL.finishRun(); render(el); });

    let lastHeld = r && r.held, lastStamps = r ? L.stampsFor(TL.runElapsed() / 6e4) : 0, lastWx = wx;
    const scene = el.querySelector('#fscene .carriage');
    if (unsub) unsub();
    unsub = TL.addTicker((ms, p) => {
      if (scene) TL.windowScene.setPhase(scene, p);
      TL.train.flap(el.querySelector('#bigTimer'), TL.fmtClock(ms));
      const run = TL.S.running;
      const ns = run ? L.stampsFor(TL.runElapsed() / 6e4) : 0, w = weatherNow();
      if (run && (run.held !== lastHeld || ns !== lastStamps || w !== lastWx)) { lastHeld = run.held; lastStamps = ns; lastWx = w; render(el); }
      const li = run && el.querySelector('.boardList li.on .tt');
      if (li) li.textContent = TL.fmtMin((totals[run.subjectId] || 0) + TL.runElapsed() / 6e4);
    });
  }

  function paintChrome(el) {
    const snd = el.querySelector('#sndBtn');
    snd.innerHTML = TL.icon('sound') + (TL.S.capy.sound ? 'Sound on' : 'Sound off');
    snd.setAttribute('aria-pressed', String(TL.S.capy.sound));
    el.querySelector('#shopLink').innerHTML = TL.icon('shop') + 'Shop, ' + TL.S.stamps + ' stamps';
  }
  function syncSound() {
    const r = TL.S.running, wx = weatherNow();
    TL.capy.sound(TL.S.capy.sound && TL.current() === 'focus', { moving: !!(r && !r.held), rain: wx === 'rain' });
  }

  TL.rooms.focus = { render, leave() { if (unsub) { unsub(); unsub = null; } TL.capy.sound(false); } };
})(window.TL = window.TL || {});
