/* Termline core: state, storage, routing, shared helpers, the running clock. */
(function (TL) {
  const L = TL.logic;
  // each account on this device keeps its own save; the first account keeps the original key so nothing moves
  const WHO = (() => { try { return localStorage.getItem('termline.who') || ''; } catch (e) { return ''; } })();
  const KEY = WHO && WHO !== 'main' ? 'termline.v1.' + WHO.replace(/[^a-z0-9]/gi, '') : 'termline.v1';
  const DEFAULTS = {
    v: 1, subjects: [], sessions: [], tasks: [], decks: [], cards: [], sources: [], notes: [],
    stamps: 0, owned: [], freezes: 0, frozenDays: [], plan: {}, reviews: {}, taskStamps: {}, running: null, matchBest: {},
    capy: {}, profile: {}, friends: [], groups: [], tests: [], testStamps: {},
    settings: { strict: false, theme: 'dark', look2: false, look3: false },
  };
  const SCHEMA = 1;
  const KEY_STORE = 'termline.claudeKey'; // kept apart from state so it never rides along in a backup
  TL.LINE_COLORS = [
    ['#d8372b', 'Red'], ['#1d6fd6', 'Blue'], ['#178a52', 'Green'], ['#e3a400', 'Amber'],
    ['#c22f78', 'Magenta'], ['#0d8a8c', 'Teal'], ['#8b5a2b', 'Brown'], ['#5f6b7a', 'Slate'],
  ];
  const PALETTE = TL.LINE_COLORS.map(c => c[0]);
  const clean = (v) => {
    const s = L.sanitizeData(L.normalizeState(v, DEFAULTS), PALETTE);
    if (!['auto', 'light', 'dark'].includes(s.settings.theme)) s.settings.theme = 'light';
    if (!s.settings.look2) { s.settings.look2 = true; }
    if (!s.settings.look3) { s.settings.theme = 'dark'; s.settings.look3 = true; } // dark is the default look, set once; the student can change it in You
    s.settings.strict = s.settings.strict !== false;
    return s;
  };

  /* ---------- State ---------- */
  function load() {
    let raw = null, v = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    try { v = JSON.parse(raw); } catch (e) { /* corrupt save: start clean */ }
    // Older saves kept the key inside settings: move it out once.
    if (v && v.settings && typeof v.settings.key === 'string' && v.settings.key) setKey(v.settings.key);
    const s = clean(v);
    delete s.settings.key;
    return s;
  }
  function writeNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(TL.S)); } catch (e) { toast('Could not save. Storage is full or blocked'); }
  }
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE); } catch (e) { toast('Could not save the key. Storage is blocked'); } }
  TL.getKey = getKey;
  TL.setKey = setKey;
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(writeNow, 120);
    renderRail();
  }
  TL.S = load();
  // strict rides were on for everyone at first and surprised people: off once, anyone can turn it back on
  try { if (!localStorage.getItem('termline.strictOff')) { TL.S.settings.strict = false; localStorage.setItem('termline.strictOff', '1'); } } catch (e) { /* storage blocked */ }
  TL.save = save;
  TL.resetAll = () => { TL.S = clean(null); setKey(''); TL.applyTheme(); save(); route(); };
  /* Checks a backup before anything is replaced. Returns an error message, or '' when it was restored. */
  TL.importState = (text) => {
    let v;
    try { v = JSON.parse(text); } catch (e) { return 'That file is not valid JSON'; }
    if (!v || typeof v !== 'object' || !Array.isArray(v.subjects)) return 'That file is not a Termline backup';
    if (+v.v > SCHEMA) return 'That backup is from a newer Termline. Update the app first';
    TL.S = clean(v);
    delete TL.S.settings.key;
    TL.applyTheme(); save(); route();
    return '';
  };

  /* ---------- Helpers ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  TL.esc = esc;
  TL.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  TL.subject = (id) => TL.S.subjects.find(s => s.id === id) || null;
  TL.totalKm = () => Math.round(TL.S.sessions.reduce((a, x) => a + x.min, 0));
  TL.color = (id) => (TL.subject(id) || {}).color || '#8d949e';
  TL.fmtMin = (min) => {
    min = Math.round(min);
    const h = Math.floor(min / 60), m = min % 60;
    return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + 'm';
  };
  TL.fmtClock = (ms) => {
    const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
  };
  TL.daysUntil = (ms) => Math.ceil((new Date(ms).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / L.DAY);
  TL.fmtDate = (ms, opts) => new Date(ms).toLocaleDateString(undefined, opts || { day: 'numeric', month: 'short' });
  TL.fmtTime = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  TL.dayTotals = (subjectId) => {
    const t = {};
    for (const s of TL.S.sessions) {
      if (subjectId && s.subjectId !== subjectId) continue;
      const k = L.dayKey(s.start); t[k] = (t[k] || 0) + s.min;
    }
    return t;
  };
  TL.subjectMinutes = (id) => TL.S.sessions.reduce((a, s) => a + (s.subjectId === id ? s.min : 0), 0);
  TL.todayMinutes = () => TL.dayTotals()[L.dayKey(Date.now())] || 0;
  TL.weekMinutes = () => {
    const from = Date.now() - 7 * L.DAY;
    return TL.S.sessions.reduce((a, s) => a + (s.start >= from ? s.min : 0), 0);
  };
  TL.addStamps = (n, why) => {
    if (n <= 0) return;
    TL.S.stamps += n; save();
    toast('+' + n + ' stamp' + (n > 1 ? 's' : '') + ' ' + why);
  };
  TL.countReview = () => {
    const k = L.dayKey(Date.now());
    TL.S.reviews[k] = (TL.S.reviews[k] || 0) + 1;
    if (TL.S.reviews[k] % 25 === 0) TL.addStamps(1, 'for 25 reviews today');
    save();
  };
  /* Finished tasks pay 1 stamp each, at most 3 a day, so add-tick-delete cannot farm them. */
  TL.payTask = () => {
    const k = L.dayKey(Date.now());
    if ((TL.S.taskStamps[k] || 0) >= 3) { toast('Task done. Task stamps are capped at 3 a day'); return; }
    TL.S.taskStamps[k] = (TL.S.taskStamps[k] || 0) + 1;
    TL.addStamps(1, 'for finishing a task');
  };

  /* ---------- Icons (one stroked family, 24 grid) ---------- */
  const P = {
    line: '<path d="M3 17h6l6-10h6"/><circle cx="18" cy="7" r="2.5"/>',
    focus: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M9.5 2.5h5"/>',
    cards: '<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/>',
    sources: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 7.5h6"/>',
    words: '<path d="M4 7V5h11v2M9.5 5v14M7 19h5M15 12h6M18 12v7"/>',
    log: '<path d="M3 21h18M6 17v-5M11 17V6M16 17v-8M21 17v-3"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    music: '<path d="M9 18V6l10-2v11.5"/><circle cx="6.6" cy="18" r="2.6"/><circle cx="16.6" cy="15.6" r="2.6"/>',
    sound: '<path d="M4 9.5h4L13 5v14l-5-4.5H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
    hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    friends: '<circle cx="8.5" cy="8" r="3.2"/><circle cx="16.8" cy="9.2" r="2.500"/><path d="M2.800 19c.3-3.700 2.600-5.600 5.700-5.600s5.400 1.900 5.700 5.600M16 14c3-.3 5 1.500 5.400 4.600"/>',
    exam: '<path d="M8 4h8M8 4a2 2 0 0 0-2 2v14h12V6a2 2 0 0 0-2-2"/><path d="M9 11l1.8 1.8L14.5 9M9 16.5h6"/>',
    ranks: '<path d="M4 20h16M6 20v-6h4v6M10 20V9h4v11M14 20v-8h4v8"/><path d="M12 3l.9 1.8 2 .3-1.5 1.4.4 2L12 7.6l-1.8.9.4-2-1.5-1.4 2-.3z"/>',
    store: '<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
    shop: '<rect x="5" y="3.5" width="14" height="14" rx="3.5"/><path d="M5 10h14M9 21l1.5-3.5M15 21l-1.5-3.5"/><circle cx="9" cy="14" r=".8" fill="currentColor"/><circle cx="15" cy="14" r=".8" fill="currentColor"/>',
    home: '<path d="M4 11l8-6.5 8 6.5V20h-5.5v-5.5h-5V20H4z"/>',
    study: '<path d="M4 7.5L12 4l8 3.5-8 3.5z"/><path d="M7 9.3V14c0 1.6 2.2 3 5 3s5-1.4 5-3V9.3M20 7.5V13"/>',
    you: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    attach: '<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7L10 17a1.7 1.7 0 0 1-2.4-2.4L15 7.3"/>',
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  };
  TL.icon = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';

  /* ---------- Toast ---------- */
  let toastTimer = 0;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }
  TL.toast = toast;

  /* ---------- Rooms and routing ---------- */
  TL.rooms = {};
  const ORDER = [['home', 'Home'], ['focus', 'Focus'], ['line', 'Plan'], ['cards', 'Cards'], ['sources', 'Notes'], ['exam', 'Exam'], ['words', 'Words'], ['ranks', 'Ranks'], ['shop', 'Train'], ['store', 'Shop'], ['log', 'Log'], ['study', 'Study'], ['you', 'You']];
  /* The bar shows six tabs; each owns some rooms. Friends opens on Study together (js/rooms/together.js). */
  const TABS = [['home', 'Home', ['home', 'focus']], ['study', 'Study', ['study', 'line', 'cards', 'sources', 'exam', 'words']], ['ranks', 'Friends', ['ranks']], ['shop', 'Train', ['shop']], ['store', 'Shop', ['store']], ['you', 'You', ['you', 'log']]];
  TL.TABS = TABS;
  let current = null;
  /* Adds a page from its own file: key, name, the tab that owns it, the page it follows, and its stop on the line (js/train.js). */
  TL.newStops = [];
  TL.addRoom = (key, title, tab, after, stop) => {
    ORDER.push([key, title]); const t = TABS.find(x => x[0] === tab)[2]; t.splice(t.indexOf(after) + 1, 0, key); if (stop) TL.newStops.push([after, stop]);
    const s = document.createElement('section'); s.className = 'room'; s.id = 'room-' + key; s.setAttribute('aria-labelledby', 'h-' + key); document.getElementById('room-' + after).after(s);
  };
  function route() {
    let name = (location.hash || '#home').slice(1).split('/')[0];
    if (name === 'focus') name = 'home'; // the timer lives on Home now
    if (name === 'you') name = 'log';
    const room = TL.rooms[name] ? name : 'home';
    if (current && current !== room && TL.rooms[current].leave) TL.rooms[current].leave();
    if (current !== room) scrollTo(0, 0); // a new page opens at its top, its scene in view
    current = room;
    document.querySelectorAll('.room').forEach(s => s.classList.toggle('on', s.id === 'room-' + room));
    const tab = (TABS.find(t => t[2].includes(room)) || TABS[0])[0];
    document.querySelectorAll('#nav a').forEach(a => { if (a.dataset.room === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const roomEl = document.getElementById('room-' + room);
    TL.rooms[room].render(roomEl);
    if (TL.train) TL.train.dress(roomEl, room);
    if (TL.wakeScenes) requestAnimationFrame(() => TL.wakeScenes(roomEl)); // scenes move again after a visit elsewhere
    document.title = (room === 'line' ? '' : ORDER.find(o => o[0] === room)[1] + ' - ') + 'Termline';
  }
  TL.route = route;
  TL.refresh = () => route();
  TL.current = () => current;

  function renderNav() {
    document.getElementById('nav').innerHTML = TABS.map(([k, label]) =>
      '<a href="#' + (k === 'you' ? 'log' : k === 'ranks' ? 'together' : k) + '" data-room="' + k + '">' + TL.icon(k === 'ranks' ? 'friends' : k) + '<span>' + label + '</span></a>').join('');
  }
  function renderRail() {
    const foot = document.getElementById('railFoot');
    if (!foot) return;
    const st = TL.streakNow();
    foot.innerHTML =
      '<div class="railStat"><span>Today</span><b>' + esc(TL.fmtMin(TL.todayMinutes())) + '</b></div>' +
      '<div class="railStat"><span>Streak</span><b>' + esc(st.count) + 'd</b></div>' +
      '<div class="railStat"><span>Stamps</span><b>' + esc(TL.S.stamps) + '</b></div>';
  }
  TL.renderRail = renderRail;
  /* Streak with freezes actually spent: a freeze that bridges a gap is used up
     once and that day stays bridged. */
  TL.streakNow = () => {
    const st = L.streak(TL.dayTotals(), TL.S.freezes, Date.now(), TL.S.frozenDays);
    if (st.newlyFrozen.length) {
      TL.S.frozenDays = TL.S.frozenDays.concat(st.newlyFrozen);
      TL.S.freezes = Math.max(0, TL.S.freezes - st.newlyFrozen.length);
      clearTimeout(saveTimer); saveTimer = setTimeout(writeNow, 120);
    }
    return { count: st.count, frozen: TL.S.frozenDays.length };
  };

  /* ---------- The running clock (lives here so every room sees it) ---------- */
  TL.runElapsed = () => {
    const r = TL.S.running; if (!r) return 0;
    return Math.max(0, Date.now() - r.start - (r.pausedMs || 0));
  };
  TL.runProgress = () => L.runProgress(TL.S.running, Date.now());
  TL.startRun = (subjectId, mode, lengthMin) => {
    if (TL.S.running) TL.finishRun();
    TL.S.running = { subjectId, mode: mode || 'watch', length: lengthMin || 0, start: Date.now(), strict: !!TL.S.settings.strict, held: false };
    save(); tick();
  };
  /* Ends the run and shows one toast that says what it earned. */
  TL.finishRun = (completed) => {
    const r = TL.S.running; if (!r) return null;
    const res = L.runResult(r, Date.now());
    TL.S.running = null;
    const lead = completed ? 'Run complete. ' : '';
    // A finished timed run that was not held earns the arrival stamp in Focus.
    TL.justArrived = completed && !r.held && res.min >= 1 ? Date.now() : 0;
    if (res.min >= 1) {
      const kmBefore = TL.totalKm();
      TL.S.sessions.push({ id: TL.uid(), subjectId: r.subjectId, start: r.start, min: res.min, held: r.held });
      const reached = TL.study.passed(kmBefore, TL.totalKm());
      reached.forEach(st => { TL.S.stamps += st.gift; });
      TL.justReached = reached.length ? reached[reached.length - 1] : null;
      TL.S.stamps += res.stamps;
      const name = (TL.subject(r.subjectId) || {}).name || 'this line';
      toast(lead + (r.held ? 'Logged ' + TL.fmtMin(res.min) + '. Signal was held, so no stamps'
        : TL.fmtMin(res.min) + (TL.subject(r.subjectId) ? ' on ' + name : ' studied') + (res.stamps ? ', +' + res.stamps + ' stamp' + (res.stamps > 1 ? 's' : '') : '')));
    } else toast('Runs under a minute are not logged');
    writeNow(); renderRail();
    return r;
  };
  /* Strict rides: leaving the app for more than 15 seconds sends Kapi to nap and the ride earns nothing.
     A quick look at another tab (a dictionary, a message) does not count. */
  let leaveTimer = 0;
  function onHidden() {
    const r = TL.S.running;
    clearTimeout(leaveTimer);
    if (document.hidden && r && r.strict && !r.held) {
      writeNow(); // a closing tab never runs the debounced save
      leaveTimer = setTimeout(() => { const x = TL.S.running; if (document.hidden && x && x.strict && !x.held) { x.held = true; writeNow(); } }, 15000);
    }
  }
  /* Rooms subscribe to the clock and unsubscribe when they leave. */
  const tickers = new Set();
  TL.addTicker = (fn) => { tickers.add(fn); return () => tickers.delete(fn); };
  function tick() {
    const r = TL.S.running, pill = document.getElementById('runPill');
    if (r) {
      const sub = TL.subject(r.subjectId), now = Date.now();
      if (r.mode === 'timer' && L.runClockMs(r, now) <= 0) {
        TL.finishRun(true);
        if (current === 'focus' || current === 'line' || current === 'home') route(); // both show the moving train
        return;
      }
      const ms = L.runClockMs(r, now);
      pill.classList.toggle('on', current !== 'focus');
      pill.querySelector('i').style.background = TL.color(r.subjectId);
      pill.querySelector('span').textContent = sub ? sub.name : 'Run';
      pill.querySelector('b').textContent = TL.fmtClock(ms);
      tickers.forEach(fn => fn(ms, L.runProgress(r, now)));
    } else pill.classList.remove('on');
  }
  TL.tick = tick;

  /* ---------- Sample term (so a new student can see it working) ---------- */
  TL.seed = () => {
    const now = Date.now(), D = L.DAY;
    const subs = [
      { id: 'calc', name: 'Calculus', color: '#1d6fd6', exam: now + 11 * D, target: 30 },
      { id: 'bio', name: 'Biology', color: '#178a52', exam: now + 18 * D, target: 34 },
      { id: 'hist', name: 'Modern history', color: '#d8372b', exam: now + 26 * D, target: 24 },
      { id: 'span', name: 'Spanish', color: '#e3a400', exam: null, target: 20 },
    ];
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const sessions = [];
    for (let d = 70; d >= 1; d--) {
      if (rnd() < 0.22) continue;
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const s = subs[Math.floor(rnd() * subs.length)];
        const start = new Date(now - d * D); start.setHours(9 + Math.floor(rnd() * 11), Math.floor(rnd() * 6) * 10, 0, 0);
        sessions.push({ id: TL.uid() + i, subjectId: s.id, start: start.getTime(), min: 15 + Math.round(rnd() * 55), held: rnd() < 0.06 });
      }
    }
    const t = new Date(now); t.setHours(8, 40, 0, 0);
    sessions.push({ id: 'today1', subjectId: 'calc', start: t.getTime(), min: 42, held: false });
    const deckBio = { id: 'dbio', name: 'Cell biology', subjectId: 'bio' };
    const deckSp = { id: 'dsp', name: 'Spanish verbs', subjectId: 'span' };
    const mk = (deckId, front, back, extra) => Object.assign({ id: TL.uid() + Math.round(rnd() * 1e4), deckId, front, back, sched: L.newCard() }, extra || {});
    const cards = [
      mk('dbio', 'What does the mitochondrion make?', 'ATP, through cellular respiration'),
      mk('dbio', 'Osmosis', 'Movement of water across a partially permeable membrane, from dilute to concentrated solution'),
      mk('dbio', 'Where does photosynthesis happen?', 'In the chloroplasts, mainly in leaf mesophyll cells'),
      mk('dbio', 'Diffusion', 'Net movement of particles from high to low concentration'),
      mk('dbio', 'Active transport needs', 'Energy from respiration and carrier proteins'),
      mk('dbio', 'Function of ribosomes', 'Protein synthesis'),
      mk('dsp', 'tener (yo)', 'tengo'), mk('dsp', 'ir (nosotros)', 'vamos'), mk('dsp', 'hacer (ella)', 'hace'),
      mk('dsp', 'decir (yo)', 'digo'), mk('dsp', 'poder (tú)', 'puedes'), mk('dsp', 'saber (yo)', 'sé'),
    ];
    const source = { id: 'src1', title: 'Photosynthesis notes', added: now - 3 * D, text:
      'Photosynthesis is the process plants use to turn light energy into chemical energy stored in glucose. It happens in the chloroplasts. ' +
      'Chlorophyll is the green pigment that absorbs light, mostly red and blue wavelengths. ' +
      'The light-dependent reactions take place in the thylakoid membranes. Water is split, oxygen is released and ATP and NADPH are made. ' +
      'The Calvin cycle is the set of light-independent reactions in the stroma. It uses ATP and NADPH to fix carbon dioxide into glucose. ' +
      'The rate of photosynthesis is limited by light intensity, carbon dioxide concentration and temperature. A limiting factor is the one in shortest supply. ' +
      'Stomata are pores on the underside of leaves that let carbon dioxide in and oxygen out. Guard cells open and close them.' };
    const source2 = { id: 'src2', title: 'Respiration summary', added: now - 2 * D, text:
      'Aerobic respiration is the release of energy from glucose using oxygen. It happens in the mitochondria and produces carbon dioxide, water and a lot of ATP. ' +
      'Anaerobic respiration is respiration without oxygen. In muscles it makes lactic acid, which causes an oxygen debt after exercise. ' +
      'In yeast, anaerobic respiration is called fermentation and makes ethanol and carbon dioxide.' };
    const tasks = [
      { id: 't1', title: 'Past paper 2019, section B', due: new Date(now + 2 * D).setHours(16, 0, 0, 0), subjectId: 'calc', done: false },
      { id: 't2', title: 'Essay plan: causes of the First World War', due: new Date(now + 4 * D).setHours(23, 59, 0, 0), subjectId: 'hist', done: false },
      { id: 't3', title: 'Redo osmosis practical write-up', due: new Date(now - D).setHours(17, 0, 0, 0), subjectId: 'bio', done: false },
      { id: 't4', title: 'Vocab list 7', due: null, subjectId: 'span', done: true },
    ];
    const plan = {}; const k = L.dayKey(now);
    plan[k] = {}; // block index = hour * 6 + tens of minutes
    for (let i = 52; i < 58; i++) plan[k][i] = 'calc';   // 08:40 to 09:40
    for (let i = 84; i < 93; i++) plan[k][i] = 'bio';    // 14:00 to 15:30
    for (let i = 114; i < 118; i++) plan[k][i] = 'span'; // 19:00 to 19:40
    source.subjectId = 'bio'; source2.subjectId = 'bio';
    // A little review history, so the coach has something to read on day one
    cards.forEach((c, i) => { if (i % 2) Object.assign(c.sched, { state: 'review', reps: 3, lapses: c.deckId === 'dsp' ? 2 : 0, due: now - (i % 3) * D, last: now - 3 * D, s: 3 }); });
    const tests = [{ id: 'tst1', created: now - 2 * D, title: 'Biology test', score: 6, total: 10,
      items: ['Chlorophyll', 'Stomata', 'Calvin cycle', 'Osmosis', 'Diffusion', 'Calvin cycle', 'Fermentation', 'Stomata', 'Chlorophyll', 'Aerobic respiration'].map((t, i) => ({ topic: t, subjectId: 'bio', ok: ![1, 2, 5, 7].includes(i) })) }];
    Object.assign(TL.S, { subjects: subs, sessions, decks: [deckBio, deckSp], cards, sources: [source, source2], tasks, plan, stamps: 140, tests,
      owned: TL.capy.FREE.concat(['desk:coffee', 'decor:clock', 'hat:beanie', 'neck:scarf']), capy: Object.assign(TL.S.capy, { skin: 'classic', hat: 'beanie', neck: 'scarf', face: null, place: 'night', desk: ['notebook', 'coffee'], decor: ['clock'], migrated: true }) });
    save(); route();
  };

  /* ---------- Boot ---------- */
  TL.applyTheme = () => {
    const t = TL.S.settings.theme;
    document.documentElement.setAttribute('data-theme', t);
  };
  TL.start = () => {
    TL.applyTheme();
    TL.capy.migrate(TL.S);
    renderNav(); renderRail();
    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', writeNow);
    setInterval(tick, 1000); tick();
    route();
  };
})(window.TL = window.TL || {});
