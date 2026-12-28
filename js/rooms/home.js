/* Home: the one screen that matters. Kapi's carriage, one button to start studying, and the line
   the train travels as you do. No setup needed: pick how long, optionally what, and board.
   Three states: waiting at the platform, riding (the focus run), and arrived (the reward). */
(function (TL) {
  const L = TL.logic, esc = TL.esc, St = TL.study;
  let dur = '25', subj = null, unsub = null, departing = 0, arrived_chimed = false, rolled = '';
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Departure-board letters: each one flicks through the alphabet and settles, left to right. */
  function roll(node) {
    if (!node) return;
    const text = node.dataset.text || '';
    if (rolled === text || calm()) { node.textContent = text; return; }
    rolled = text;
    node.innerHTML = [...text].map(c => '<span>' + (c === ' ' ? '&nbsp;' : '') + '</span>').join('');
    const cells = [...node.children], AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let f = 0;
    const t = setInterval(() => {
      f++;
      let busy = false;
      cells.forEach((cell, i) => {
        const c = text[i]; if (c === ' ') return;
        if (f < 4 + i * 1.6) { cell.textContent = AZ[(f * 7 + i * 3) % 26]; busy = true; } else cell.textContent = c;
      });
      if (!busy || !node.isConnected) clearInterval(t);
    }, 45);
  }
  /* Platform chime, made on the spot (no sound files). Quiet, and only after a tap. */
  let ac = null;
  function chime(notes) {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume();
    notes.forEach((hz, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.32;
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1);
    });
  }
  /* The carriage doors slide shut across the screen, then open on the ride. */
  function doors() {
    if (calm()) return;
    const d = document.createElement('div');
    d.className = 'doors'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i class="leaf l"><b></b></i><i class="leaf r"><b></b></i><span class="puffs"><u></u><u></u><u></u><u></u><u></u></span>';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1500);
  }

  const weatherNow = () => St.weatherAt(Date.now(), TL.S.capy.weather, TL.S.capy.place === 'snow');
  function greet() {
    const h = new Date().getHours();
    return h < 5 ? 'Night owl' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }
  const pose = (r) => (r ? (r.held ? 'held' : 'study') : 'idle');

  /* The line: last station, the train, the next two stations. */
  function lineHTML(extraKm) {
    const j = St.journeyAt(TL.totalKm() + (extraKm || 0)), i = j.here.i;
    const shown = [St.station(i), St.station(i + 1), St.station(i + 2)];
    return '<div class="line" aria-label="Journey: ' + esc(j.here.name) + (j.next ? ', ' + j.toNext + ' minutes to ' + esc(j.next.name) : '') + '">' +
      '<div class="lineTrack"><i class="lineFill" style="width:' + ((j.next ? j.frac : 1) * (shown.length > 1 ? 100 / (shown.length - 1) : 100)).toFixed(1) + '%"></i>' +
      '<span class="lineTrain" style="left:' + ((j.next ? j.frac : 1) * (shown.length > 1 ? 100 / (shown.length - 1) : 100)).toFixed(1) + '%">' + TL.icon('shop') + '</span>' +
      shown.map((s, k) => '<span class="stop' + (k === 0 ? ' here first' : '') + (k === shown.length - 1 && k ? ' last' : '') + '" style="left:' + (shown.length > 1 ? k * 100 / (shown.length - 1) : 0) + '%"><i></i><b>' + esc(s.name) + '</b>' +
        (k === 0 ? '<small>You are here</small>' : '<small>' + (s.km - Math.floor(j.km)) + ' min away' + (s.gift ? ', +' + s.gift + ' stamps' : '') + '</small>') + '</span>').join('') +
      '</div></div>';
  }

  function idleHTML() {
    const subs = TL.S.subjects, due = TL.S.cards.filter(c => c.sched.state !== 'new' && c.sched.due <= Date.now()).length;
    const today = TL.todayMinutes(), st = TL.streakNow().count;
    const chip = (val, label, cur, attr) => '<button class="chipBig" ' + attr + '="' + esc(val) + '" aria-pressed="' + (cur === val) + '">' + label + '</button>';
    const j = St.journeyAt(TL.totalKm());
    return '<div class="depBoard" aria-label="Next stop ' + esc(j.next ? j.next.name : j.here.name) + '"><span class="depLbl">Next stop</span><b class="depName" id="depName" data-text="' + esc((j.next ? j.next.name : j.here.name).toUpperCase()) + '"></b>' +
      '<span class="depLbl">Platform</span><b class="depPlat">1</b><span class="depLbl">Status</span><b class="depOn">' + (j.next ? j.toNext + ' MIN' : 'END OF LINE') + '</b></div>' +
      '<div class="boardCard">' +
      '<div class="pickRow"><span class="pickLabel">How long</span><div class="chips">' + [['15', '15 min'], ['25', '25 min'], ['50', '50 min'], ['free', 'No limit']].map(([v, l]) => chip(v, l, dur, 'data-dur')).join('') + '</div></div>' +
      '<div class="pickRow"><span class="pickLabel">On what</span><div class="chips">' + chip('', 'Anything', subj || '', 'data-subj') +
        subs.map(s => '<button class="chipBig" data-subj="' + esc(s.id) + '" aria-pressed="' + (subj === s.id) + '"><i class="dot" style="background:' + esc(s.color) + '"></i>' + esc(s.name) + '</button>').join('') +
        '<a class="chipBig ghostChip" href="#line">' + TL.icon('plus') + (subs.length ? 'Edit' : 'Add subjects') + '</a></div></div>' +
      '<button class="boardBtn" id="board"><span class="boardTicket" aria-hidden="true">' + TL.icon('play') + '</span><span><b>Board the train</b><small>' +
        (dur === 'free' ? 'Ride as long as you like' : dur + ' minutes, ' + L.stampsFor(+dur) + (L.stampsFor(+dur) === 1 ? ' stamp' : ' stamps')) + '</small></span></button>' +
      '<label class="strictRow"><input type="checkbox" id="strict"' + (TL.S.settings.strict ? ' checked' : '') + '><span>Strict: if you leave Termline for more than 15 seconds, Kapi naps and the ride earns nothing</span></label>' +
      '</div>' +
      '<div class="todayRow">' +
      '<div class="todayCard"><span>Today</span><b class="num">' + TL.fmtMin(today) + '</b><small>' + (st > 1 ? st + ' days in a row' : today ? 'Nice start' : 'Kapi saved your seat') + '</small></div>' +
      '<a class="todayCard link" href="#cards"><span>Cards due</span><b class="num">' + due + '</b><small>' + (due ? 'About ' + Math.max(1, Math.round(due * 0.15)) + ' min to clear' : 'All caught up') + '</small></a>' +
      '<a class="todayCard link" href="#exam"><span>Test yourself</span><b>' + TL.icon('camera') + '</b><small>Snap a page, get a quiz</small></a>' +
      '</div>' + nudgeHTML();
  }
  /* Until the study brain is on this computer, Home offers it once, with its size up front. */
  function nudgeHTML() {
    return ''; // the study brain is set up by js/brainsetup.js now, so Home no longer asks
    const B = TL.brain; let off = false;
    try { off = localStorage.getItem('termline.brainNudge') === 'off'; } catch (e) { /* storage blocked */ }
    if (!B || off || !B.supported() || B.chosen() || B.state.phase === 'loading') return '';
    const m = B.MODELS.find(x => x.best) || B.MODELS[1];
    return '<div class="brainNudge"><span class="grow"><b>Give Kapi a study brain</b><small>Smarter notes, real answers and better tests, all offline. One download, ' + m.size + '.</small></span>' +
      '<button class="sig sm" id="getBrain">Get it</button><button class="ghost sm" id="noBrain" aria-label="Not now">Not now</button></div>';
  }

  /* Today's reward ladder: a lit step for each hour tier reached, and what the next one brings. */
  function ladder() {
    const SS = TL.studyScene; if (!SS) return '';
    const t = SS.tierOf(SS.minutesNow()), next = SS.TIERS[t];
    const names = ['Lamp', 'Fireflies', 'Gold trim', 'Night express'];
    return '<div class="ladder" aria-label="Rewards today: ' + t + ' of ' + SS.TIERS.length + '">' + SS.TIERS.map((x, i) => '<span class="rung' + (i < t ? ' on' : '') + '"><i aria-hidden="true"></i>' + (x[0] / 60) + ' h<small>' + names[i] + '</small></span>').join('') +
      '</div><p class="xs mut ladderNext">' + (next ? 'Study to ' + (next[0] / 60) + (next[0] === 60 ? ' hour' : ' hours') + ' today for the ' + names[t].toLowerCase() + '.' : 'Every reward today is yours.') + '</p>';
  }
  function ridingHTML(r) {
    const sub = TL.subject(r.subjectId), n = L.stampsFor(TL.runElapsed() / 6e4);
    return '<div class="rideCard' + (r.held ? ' held' : '') + '">' +
      '<div class="rideTop"><span class="rideWhat">' + (sub ? '<i class="dot" style="background:' + esc(sub.color) + '"></i>' + esc(sub.name) : 'Free study') + '</span>' +
      '<span class="rideStamps">' + (r.held ? 'No stamps this ride' : n + ' stamp' + (n === 1 ? '' : 's') + ' so far') + '</span></div>' + ladder() +
      '<div class="timer num" id="homeTimer">' + TL.fmtClock(L.runClockMs(r, Date.now())) + '</div>' +
      '<p class="rideNote">' + (r.held ? 'The train stopped at a signal because you left the tab. Your time still counts.' : r.mode === 'timer' ? 'Phone down. Kapi is studying with you.' : 'Ride as long as you like. Stop when you are ready.') + '</p>' +
      '<button class="ghostBtn" id="stopRide">' + (r.mode === 'timer' ? 'Get off early' : 'Arrive now') + '</button></div>';
  }

  function arrivedHTML() {
    const last = TL.S.sessions[TL.S.sessions.length - 1], st = TL.justReached;
    return '<div class="arriveCard">' +
      '<div class="arriveStamp" aria-hidden="true"><span>Arrived</span></div>' +
      '<div class="punchTicket" aria-hidden="true"><span class="ptFrom">' + esc((last && TL.fmtMin(last.min)) || '') + '</span><span class="ptLine"></span><span class="ptTo">' + esc(st ? st.name : 'On the line') + '</span><i class="hole"></i></div>' +
      '<h2>' + (st ? 'Welcome to ' + esc(st.name) + '!' : 'Nice ride.') + '</h2>' +
      '<p>' + (last ? 'You studied ' + TL.fmtMin(last.min) + (TL.subject(last.subjectId) ? ' of ' + esc(TL.subject(last.subjectId).name) : '') + '. ' : '') +
      (st ? esc(st.note) + '. Kapi found <b>' + st.gift + ' stamps</b> on the platform.' : 'The train is ' + St.journeyAt(TL.totalKm()).toNext + ' minutes from the next station.') + '</p>' +
      '<div class="row arriveBtns"><button class="boardBtn small" id="again">' + TL.icon('play') + 'Ride again</button>' +
      '<a class="btn" href="#exam">Quiz me on it</a><button class="ghostBtn" id="rest">Take a break</button></div>' + (TL.supporter ? TL.supporter.nudgeOnce() : '') + '</div>';
  }

  function render(el) {
    const r = TL.S.running;
    if (!el.querySelector('#homeBox')) {
      el.innerHTML = '<div id="homeBox" class="home">' +
        '<header class="homeTop"><div><p class="greet" id="greet"></p><h1 id="h-home"></h1></div><div class="row homeTools"><button class="ghost sm soundBtn" id="hMusic"></button><button class="ghost sm soundBtn" id="hSound"></button><a class="stampPill" href="#store" id="hStamps"></a><button class="sig quickBoard" id="quickBoard"></button><b class="topClock num" id="topClock" aria-hidden="true"></b></div></header>' +
        '<div class="homeStage" id="hstage"><div id="hscene" class="sceneWrap"></div><div class="homeLine" id="homeLine"></div></div>' +
        '<div id="homeFriends" class="homeFriends"></div><div id="homeBody" class="homeBody"></div><div id="homePlanFull" class="homePlanFull"></div></div>';
    }
    const arrived = !r && TL.justArrived && Date.now() - TL.justArrived < 120000;
    document.body.classList.toggle('riding', !!r);
    el.querySelector('#greet').textContent = r ? (r.held ? 'Waiting at a signal' : 'Now riding') : arrived ? 'Next stop' : greet();
    el.querySelector('#h-home').textContent = r ? (r.held ? 'Come back, Kapi dozed off' : 'Studying with Kapi') : arrived ? 'You made it' : TL.S.sessions.length ? 'Ready when you are' : 'Kapi saved you a seat';
    // calm train sounds: a soft rumble at the platform, wheels on the rails while riding, rain when it rains (made on the spot, no files)
    const snd = el.querySelector('#hSound'); snd.innerHTML = TL.icon('sound') + '<span>Train sounds' + (TL.S.capy.sound ? ' on' : '') + '</span>'; snd.setAttribute('aria-label', 'Train sounds'); snd.title = 'Train sounds'; snd.setAttribute('aria-pressed', String(!!TL.S.capy.sound));
    TL.capy.sound(!!TL.S.capy.sound, { moving: !!(r && !r.held), rain: weatherNow() === 'rain' });
    const mus = el.querySelector('#hMusic');
    if (mus && TL.music) {
      mus.innerHTML = TL.icon('music') + '<span>Music' + (TL.music.isOn() ? ' on' : '') + '</span>'; mus.setAttribute('aria-label', 'Music'); mus.title = 'Music'; mus.setAttribute('aria-pressed', TL.music.isOn());
      if (!mus._b) { mus._b = 1; mus.addEventListener('click', () => { TL.music.set(!TL.music.isOn()); render(el); }); }
    }
    if (!snd._b) { snd._b = 1; snd.addEventListener('click', () => { TL.S.capy.sound = !TL.S.capy.sound; TL.save(); render(el); }); }
    const qb = el.querySelector('#quickBoard'); // on a tall scene the Board card is below the fold, so the header can start a ride too
    qb.hidden = !!(r || arrived); qb.innerHTML = TL.icon('play') + (dur === 'free' ? 'Board, no limit' : 'Board, ' + dur + ' min'); qb.onclick = () => board(el);
    const tc = el.querySelector('#topClock'); tc.hidden = !r; if (r) tc.textContent = TL.fmtClock(L.runClockMs(r, Date.now())); // the time left stays in view while the scene fills the screen
    el.querySelector('#hStamps').innerHTML = TL.icon('shop') + '<b class="num">' + TL.S.stamps + '</b> stamps';
    TL.capy.mount(el.querySelector('#hscene'), TL.S.capy, pose(r), !!(r && !r.held), TL.runProgress(), weatherNow(), TL.capy.car(TL.S, TL.S.capy.place).layout);
    el.querySelector('#homeLine').innerHTML = lineHTML(r ? TL.runElapsed() / 6e4 : 0);
    el.querySelector('#homeBody').innerHTML = r ? ridingHTML(r) : arrived ? arrivedHTML() : idleHTML();
    if (TL.friendsHome) TL.friendsHome(el.querySelector('#homeFriends')); // your place this week, and who is riding with you
    // the whole Plan (timetable, term map, day blocks, tasks) sits under the Board button
    const hp = el.querySelector('#homePlanFull'); // the whole Plan, full width under everything, while waiting at the platform
    if (hp) { hp.hidden = !!(r || arrived); if (!hp.hidden && TL.rooms.line) TL.rooms.line.render(hp); }
    if (r) TL.train.flap(el.querySelector('#homeTimer'), TL.fmtClock(L.runClockMs(r, Date.now())));
    roll(el.querySelector('#depName'));
    if (arrived && !arrived_chimed) { arrived_chimed = true; chime([784, 659, 523]); if (TL.fx) setTimeout(() => TL.fx.burst(el.querySelector('.arriveStamp'), 26), 350); }
    if (!arrived) arrived_chimed = false;
    bind(el);

    let lastHeld = r && r.held, lastN = r ? L.stampsFor(TL.runElapsed() / 6e4) : 0, lastMin = -1;
    if (unsub) unsub();
    unsub = TL.addTicker((ms, p) => {
      const sc = el.querySelector('#hscene .carriage'); if (sc) TL.windowScene.setPhase(sc, p);
      TL.train.flap(el.querySelector('#homeTimer'), TL.fmtClock(ms)); el.querySelector('#topClock').textContent = TL.fmtClock(ms);
      const run = TL.S.running; if (!run) return;
      const n = L.stampsFor(TL.runElapsed() / 6e4), m = Math.floor(TL.runElapsed() / 6e4);
      if (run.held !== lastHeld || n !== lastN) { lastHeld = run.held; lastN = n; render(el); return; }
      if (m !== lastMin) { lastMin = m; el.querySelector('#homeLine').innerHTML = lineHTML(TL.runElapsed() / 6e4); }
    });
  }

  function board(el) {
    const stage = el.querySelector('#hstage');
    TL.startRun(subj || 'any', dur === 'free' ? 'watch' : 'timer', dur === 'free' ? 0 : +dur);
    TL.justArrived = 0;
    stage.classList.remove('departing'); void stage.offsetWidth; stage.classList.add('departing');
    doors(); chime([523, 659]);
    clearTimeout(departing); departing = setTimeout(() => stage.classList.remove('departing'), 1200);
    TL.toast('All aboard');
    render(el);
  }

  function bind(el) {
    const on = (s, f) => { const n = el.querySelector(s); if (n) n.addEventListener('click', f); };
    el.querySelectorAll('[data-dur]').forEach(b => b.addEventListener('click', () => { dur = b.dataset.dur; render(el); }));
    el.querySelectorAll('[data-subj]').forEach(b => b.addEventListener('click', () => { subj = b.dataset.subj || null; render(el); }));
    const st = el.querySelector('#strict'); if (st) st.addEventListener('change', () => { TL.S.settings.strict = st.checked; TL.save(); });
    on('#board', () => board(el));
    on('#again', () => board(el));
    on('#rest', () => { TL.justArrived = 0; render(el); });
    on('#getBrain', () => { const m = TL.brain.MODELS.find(x => x.best) || TL.brain.MODELS[1]; TL.brain.load(m.id).catch(() => {}); location.hash = '#log'; setTimeout(() => { const b = document.querySelector('#brainBox'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300); });
    on('#noBrain', () => { try { localStorage.setItem('termline.brainNudge', 'off'); } catch (e) { /* storage blocked */ } render(el); });
    on('#stopRide', () => { const r = TL.S.running; TL.finishRun(r && r.mode === 'timer' ? false : true); render(el); });
  }

  TL.rooms.home = { render, leave() { TL.capy.sound(false); if (unsub) { unsub(); unsub = null; } document.body.classList.remove('riding'); } };
})(window.TL = window.TL || {});
