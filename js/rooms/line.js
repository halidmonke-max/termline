/* Line: the home room. Term map, today's 10-minute planner, tasks with quick add. */
(function (TL) {
  const L = TL.logic, esc = TL.esc;
  let brush = null, editing = false;

  function dueLabel(ms) {
    const d = TL.daysUntil(ms);
    const t = new Date(ms), hasTime = !(t.getHours() === 23 && t.getMinutes() === 59);
    const day = d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : d > 1 && d < 7 ? t.toLocaleDateString(undefined, { weekday: 'short' }) : TL.fmtDate(ms);
    return day + (hasTime ? ' ' + TL.fmtTime(ms) : '');
  }

  function cardsDue() {
    const now = Date.now();
    return TL.S.cards.filter(c => c.sched.state !== 'new' && (c.sched.due || 0) <= now).length; // the same count as Home and Study
  }

  function summary() {
    const ex = TL.S.subjects.filter(s => s.exam && TL.daysUntil(s.exam) >= 0).sort((a, b) => a.exam - b.exam);
    if (!ex.length) return 'No exams on the map yet. Give a line an exam date to see it as a station.';
    const n = ex[0], d = TL.daysUntil(n.exam);
    const left = Math.max(0, n.target * 60 - TL.subjectMinutes(n.id));
    return ex.length + ' exam' + (ex.length > 1 ? 's' : '') + ' ahead. ' + n.name + ' is closest, in ' + d + ' day' + (d === 1 ? '' : 's') +
      (left > 0 ? ', with ' + TL.fmtMin(left) + ' left to its target.' : ', and its target is met.');
  }

  function editorHTML() {
    const opts = (cur) => TL.LINE_COLORS.map(([c, n]) => '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + n + '</option>').join('');
    const rows = TL.S.subjects.map(s =>
      '<div class="subjRow" data-id="' + esc(s.id) + '">' +
      '<select aria-label="Line colour for ' + esc(s.name) + '" data-k="color" style="padding:0 6px;color:' + esc(s.color) + '">' + opts(s.color) + '</select>' +
      '<input data-k="name" value="' + esc(s.name) + '" aria-label="Subject name" maxlength="60">' +
      '<input class="wide" data-k="exam" type="date" aria-label="Exam date" value="' + (s.exam ? new Date(s.exam - new Date(s.exam).getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '') + '">' +
      '<input class="wide" data-k="target" type="number" min="1" max="999" aria-label="Target hours" value="' + s.target + '">' +
      '<button class="icon ghost" data-del aria-label="Remove ' + esc(s.name) + '">' + TL.icon('trash') + '</button></div>').join('');
    return '<div class="panel" id="subjEditor"><div class="panelH"><h3>Lines</h3><button class="sm" id="doneEdit">Done</button></div>' +
      '<div class="subjRow mut xs" style="padding-top:0"><span>Colour</span><span>Subject</span><span class="wide">Exam date</span><span class="wide">Target hours</span><span></span></div>' +
      rows + '<form class="row" id="addSubj" style="margin-top:12px"><input class="grow" name="n" placeholder="New subject, for example Chemistry" maxlength="60" required><button class="pri">' + TL.icon('plus') + 'Add line</button></form></div>';
  }

  function plannerHTML() {
    const k = L.dayKey(Date.now()), plan = TL.S.plan[k] || {};
    const today0 = new Date().setHours(0, 0, 0, 0);
    const done = new Set();
    TL.S.sessions.forEach(s => {
      if (L.dayKey(s.start) !== k) return;
      const a = Math.floor((s.start - today0) / 6e5), b = Math.ceil((s.start + s.min * 6e4 - today0) / 6e5);
      for (let i = a; i < b; i++) done.add(i);
    });
    const nowB = Math.floor((Date.now() - today0) / 6e5);
    let cells = '';
    for (let h = 6; h < 24; h++) {
      cells += '<div class="hr">' + String(h).padStart(2, '0') + '</div>';
      for (let j = 0; j < 6; j++) {
        const i = h * 6 + j, sid = plan[i];
        cells += '<div class="blk' + (done.has(i) ? ' done' : '') + (i === nowB ? ' nowB' : '') + '" data-i="' + i + '"' +
          (sid ? ' style="background:' + esc(TL.color(sid)) + '"' : '') + ' title="' + String(h).padStart(2, '0') + ':' + j + '0"></div>';
      }
    }
    const brushes = TL.S.subjects.map(s => '<button class="chip" data-brush="' + esc(s.id) + '" aria-pressed="' + (brush === s.id) + '"><i class="dot" style="background:' + esc(s.color) + '"></i>' + esc(s.name) + '</button>').join('');
    const planned = Object.keys(plan).length * 10;
    return '<div class="panel"><div class="panelH"><h3>Today in 10-minute blocks</h3><span class="sm t2 num">' + TL.fmtMin(planned) + ' planned</span></div>' +
      '<div class="row" style="margin-bottom:12px">' + brushes + '<button class="chip" data-brush="" aria-pressed="' + (brush === '') + '">Eraser</button></div>' +
      '<div class="plannerScroll" id="plannerScroll"><div class="planner" id="planner" role="grid" aria-label="Planner from 06:00 to 24:00">' + cells + '</div></div>' +
      '<p class="xs mut" style="margin-top:10px">Pick a line, then tap or drag across blocks. A white bar means you logged focus in that block.</p></div>';
  }

  function tasksHTML() {
    const tasks = TL.S.tasks.slice().sort((a, b) => (a.done - b.done) || ((a.due || 9e15) - (b.due || 9e15)));
    const items = tasks.map(t =>
      '<li class="task' + (t.done ? ' done' : '') + '" data-id="' + esc(t.id) + '">' +
      '<input type="checkbox" ' + (t.done ? 'checked' : '') + ' aria-label="Done: ' + esc(t.title) + '">' +
      (t.subjectId ? '<i class="dot" style="background:' + esc(TL.color(t.subjectId)) + '"></i>' : '<i class="dot" style="background:var(--line2)"></i>') +
      '<span class="ttl">' + esc(t.title) + '</span>' +
      (t.due ? '<time class="' + (!t.done && t.due < Date.now() ? 'late' : '') + '">' + esc(dueLabel(t.due)) + '</time>' : '') +
      '<button class="icon ghost" data-del aria-label="Delete task">' + TL.icon('x') + '</button></li>').join('');
    return '<div class="panel"><div class="panelH"><h3>Tasks</h3><span class="sm t2">+1 stamp each</span></div>' +
      '<form id="quick" class="row"><input class="grow" name="q" autocomplete="off" placeholder="essay draft fri 4pm #history" aria-label="Quick add a task"><button class="pri">Add</button></form>' +
      '<p class="xs mut" id="quickPreview" style="min-height:20px;margin:6px 0 4px">Type a day, a time and a #subject. Termline reads them for you.</p>' +
      (items ? '<ul class="list">' + items + '</ul>' : '<div class="empty">No tasks yet. Add the next thing you need to hand in.</div>') + '</div>';
  }

  /* Today's timetable: what to do, in what order, with a start time and one tap to begin each block. */
  function timetableHTML() {
    const S = TL.S, p = TL.study.dayPlan({ subjects: S.subjects, cards: S.cards, decks: S.decks, sessions: S.sessions, now: Date.now() });
    if (!p.blocks.length) return '';
    let t = new Date(); t.setMinutes(Math.ceil(t.getMinutes() / 5) * 5, 0, 0);
    const clock = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const left = p.blocks.filter(b => !b.done).reduce((a, b) => a + b.min, 0);
    const rows = p.blocks.map((b, i) => {
      const at = b.done ? '' : clock(t); if (!b.done) t = new Date(t.getTime() + (b.min + 5) * 6e4);
      const sub = b.subjectId && TL.subject(b.subjectId);
      const act = b.done ? '<span class="ttDone">' + TL.icon('check') + 'Done</span>'
        : b.kind === 'cards' ? '<a class="btn sm" href="#cards">Review</a>'
        : b.kind === 'test' ? '<a class="btn sm" href="#exam">Test me</a>'
        : '<button class="sm sig" data-go="' + esc(b.subjectId) + '" data-min="' + b.min + '">Board</button>';
      return '<li class="tt ' + b.kind + (b.done ? ' done' : '') + '" style="--i:' + i + '"><span class="ttTime num">' + at + '</span>' +
        '<i class="ttDot" style="background:' + esc(sub ? sub.color : 'var(--signal)') + '"></i>' +
        '<span class="ttWhat"><b>' + esc(b.title) + '</b><small>' + b.min + ' min. ' + esc(b.why) + '</small></span>' + act + '</li>';
    }).join('');
    return '<div class="panel ttPanel"><div class="panelH"><h3>Today\'s timetable</h3><span class="sm t2">' + (left ? TL.fmtMin(left) + ' left' : 'All done today') + '</span></div>' +
      '<ol class="ttList">' + rows + '</ol><p class="xs mut">Built from your exam dates and due cards. Short breaks are left between blocks.</p></div>';
  }

  function render(el) {
    const now = new Date();
    const title = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    if (!TL.S.subjects.length) { renderBoarding(el); return; }
    const ex = TL.S.subjects.filter(s => s.exam && TL.daysUntil(s.exam) >= 0).sort((a, b) => a.exam - b.exam)[0];
    const r = TL.S.running, rs = r && TL.subject(r.subjectId);
    el.innerHTML =
      '<div class="window" id="win"><div class="winBody"><h1 id="h-line">' + esc(title) + '</h1><p>' + esc(summary()) + '</p>' +
      '<div class="row">' + (r ? '<a class="btn sig" href="#focus">' + TL.icon('focus') + 'Back to your run</a>' : '<button class="sig" id="quickRun">' + TL.icon('play') + 'Start 25 minutes' + (ex ? ' on ' + esc(ex.name) : '') + '</button>') +
      '<button id="editLines">' + TL.icon('edit') + 'Edit lines</button></div></div>' +
      '<div class="winStatus"><i></i><span id="winText">' + (r ? (r.held ? 'Waiting at a signal: ' : 'Moving: ') + esc(rs ? rs.name : 'run') : 'At the platform. Start a run and the train moves') + '</span></div></div>' +
      '<div class="stack">' + timetableHTML() +
      (editing ? editorHTML() : '') +
      '<div class="panel mapPanel"><div class="mapWrap"><svg id="termMap" role="img"></svg></div>' +
      '<div class="strip">' +
      '<div><b class="num">' + TL.fmtMin(TL.todayMinutes()) + '</b><span>Focused today</span></div>' +
      '<div><b class="num">' + TL.fmtMin(TL.weekMinutes()) + '</b><span>Last 7 days</span></div>' +
      '<div><b class="num">' + (ex ? TL.daysUntil(ex.exam) + 'd' : 'None') + '</b><span>' + (ex ? 'Until ' + esc(ex.name) : 'Next exam') + '</span></div>' +
      '<div><b class="num">' + cardsDue() + '</b><span>Cards due</span></div></div></div>' +
      '<div class="cols">' + plannerHTML() + tasksHTML() + '</div></div>';
    TL.map.render(el.querySelector('#termMap'));
    mountWindow(el);
    const ps = el.querySelector('#plannerScroll');
    if (ps) { const nb = ps.querySelector('.nowB'); ps.scrollTop = nb ? Math.max(0, nb.offsetTop - 120) : 0; }
    bind(el);
  }

  let unsub = null;
  function mountWindow(el) {
    const w = el.querySelector('#win'); if (!w) return;
    const r = TL.S.running;
    TL.windowScene.mount(w, !!(r && !r.held), TL.runProgress()); // a held run waits at the signal
    if (unsub) unsub();
    unsub = TL.addTicker((ms, p) => {
      const run = TL.S.running; if (!run) return;
      if (!!run.held === w.classList.contains('moving')) { render(el); return; } // held state changed
      TL.windowScene.setPhase(w, p);
      const t = w.querySelector('#winText'), s = TL.subject(run.subjectId);
      if (t) t.textContent = (run.held ? 'Waiting at a signal: ' : 'Moving: ') + (s ? s.name : 'run') + ', ' + TL.fmtClock(ms);
    });
  }

  /* First open: one sentence becomes the whole term, then the first run starts. */
  function boardingRoute(list) {
    if (!list.length) return '<div class="none">Your route appears here as you type.</div>';
    return '<ul class="list route">' + list.map((s, i) => '<li><i class="bar" style="background:' + esc(TL.LINE_COLORS[i % 8][0]) + '"></i><b>' + esc(s.name) + '</b><span>' +
      (s.exam ? 'Exam ' + esc(TL.fmtDate(s.exam, { day: 'numeric', month: 'short' })) + ', in ' + TL.daysUntil(s.exam) + 'd' : s.past ? 'That date has passed' : 'No exam date') + '</span></li>').join('') + '</ul>' +
      (list.dropped ? '<p class="xs mut" style="margin-top:6px">Termline takes the first 8 lines. Add more later in Edit lines.</p>' : '');
  }
  const eg = (days) => new Date(Date.now() + days * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); // example dates that are always still to come
  function renderBoarding(el) {
    el.innerHTML = '<div class="boarding">' +
      '<div class="window" id="win"><div class="winBody"><h1 id="h-line">Your term, as a night train</h1>' +
      '<p>Each subject is a line and each exam a station. The train only moves while you study.</p></div></div>' +
      '<div class="ticket"><div class="stub" aria-hidden="true"></div><div class="ticketBody">' +
      '<div class="kind"><span>Ticket</span><span>' + esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) + '</span></div>' +
      '<h2>Where is this term taking you?</h2>' +
      '<label class="f" for="boardIn">Your subjects and exam dates, separated by commas</label>' +
      '<textarea id="boardIn" rows="3" placeholder="Biology ' + eg(24) + ', Calculus ' + eg(38) + ', Spanish" autocomplete="off" spellcheck="true"></textarea>' +
      '<div id="boardRoute">' + boardingRoute([]) + '</div>' +
      '<button class="sig" id="board" disabled>' + TL.icon('play') + 'Board and start 25 minutes</button>' +
      '<div class="row" style="justify-content:space-between"><button class="ghost sm" id="seed">Look around with a sample term</button><span class="fine">It stays on this device.</span></div>' +
      '</div></div></div>';
    TL.windowScene.mount(el.querySelector('#win'), false, 0);
    const input = el.querySelector('#boardIn'), route = el.querySelector('#boardRoute'), go = el.querySelector('#board');
    let parsed = [];
    input.addEventListener('input', () => {
      parsed = L.parseBoarding(input.value, new Date());
      route.innerHTML = boardingRoute(parsed);
      go.disabled = !parsed.length;
      const first = L.firstStop(parsed, Date.now());
      go.lastChild.textContent = first ? 'Board and start 25 minutes on ' + first.name : 'Board and start 25 minutes';
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !go.disabled) go.click(); });
    go.addEventListener('click', () => {
      if (!parsed.length) return;
      TL.S.subjects = parsed.map((s, i) => ({ id: TL.uid() + i, name: s.name, color: TL.LINE_COLORS[i % 8][0], exam: s.exam, target: 20 }));
      const first = L.firstStop(TL.S.subjects, Date.now());
      TL.save(); TL.mapAnimate = true;
      TL.startRun(first.id, 'timer', 25);
      TL.toast('All aboard. First stop: ' + first.name + ', 25 minutes');
      location.hash = '#focus';
    });
    el.querySelector('#seed').addEventListener('click', () => TL.seed());
    // Ready to type on its own page with a mouse. On Home this form sits far down, and taking the cursor dragged the page to it.
    if (TL.current() === 'line' && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  }

  function bind(el) {
    const on = (sel, ev, fn) => { const n = el.querySelector(sel); if (n) n.addEventListener(ev, fn); };
    on('#seed', 'click', () => TL.seed());
    on('#quickRun', 'click', () => {
      TL.startRun(L.firstStop(TL.S.subjects, Date.now()).id, 'timer', 25); render(el);
    });
    on('#editLines', 'click', () => { editing = !editing; render(el); });
    bindTimetable(el);
    on('#doneEdit', 'click', () => { editing = false; render(el); });
    on('#addSubj', 'submit', (e) => {
      e.preventDefault();
      const name = e.target.n.value.trim(); if (!name) return;
      const used = new Set(TL.S.subjects.map(s => s.color));
      const color = (TL.LINE_COLORS.find(([c]) => !used.has(c)) || TL.LINE_COLORS[TL.S.subjects.length % 8])[0];
      TL.S.subjects.push({ id: TL.uid(), name, color, exam: null, target: 20 });
      if (TL.S.subjects.length === 1) editing = true;
      TL.save(); TL.mapAnimate = true; render(el);
      const inp = el.querySelector('#addSubj input'); if (inp) inp.focus();
    });
    const ed = el.querySelector('#subjEditor');
    if (ed) {
      ed.addEventListener('change', (e) => {
        const row = e.target.closest('.subjRow'); if (!row || !row.dataset.id) return;
        const s = TL.subject(row.dataset.id), k = e.target.dataset.k; if (!s || !k) return;
        if (k === 'name') s.name = e.target.value.trim() || s.name;
        if (k === 'color') s.color = e.target.value;
        if (k === 'exam') {
          const [y, m, d] = e.target.value.split('-').map(Number);
          // the box reports a date after every key: while the year is still being typed ("2", "20", "202") wait for all four digits
          if (e.target.value && (!(y >= 2000) || y > 2100)) return;
          if (!e.target.value) s.exam = null;
          else { const t = new Date(2000, m - 1, d, 9); t.setFullYear(y); s.exam = t.getTime(); }
        }
        if (k === 'target') s.target = Math.max(1, Math.min(999, +e.target.value || 1));
        TL.save(); render(el);
      });
      ed.addEventListener('click', (e) => {
        const b = e.target.closest('[data-del]'); if (!b) return;
        const id = b.closest('.subjRow').dataset.id, s = TL.subject(id);
        if (!confirm('Remove the ' + s.name + ' line? Its logged time stays in your history.')) return;
        TL.S.subjects = TL.S.subjects.filter(x => x.id !== id);
        TL.save(); render(el);
      });
    }
    // Planner painting
    el.querySelectorAll('[data-brush]').forEach(b => b.addEventListener('click', () => { brush = b.dataset.brush; render(el); }));
    const grid = el.querySelector('#planner');
    if (grid) {
      let painting = false, value;
      const paint = (blk) => {
        if (!blk || !blk.dataset.i) return;
        const k = L.dayKey(Date.now()); const plan = TL.S.plan[k] = TL.S.plan[k] || {};
        if (value) { plan[blk.dataset.i] = value; blk.style.background = TL.color(value); }
        else { delete plan[blk.dataset.i]; blk.style.background = ''; }
      };
      grid.addEventListener('pointerdown', (e) => {
        const blk = e.target.closest('.blk'); if (!blk) return;
        if (brush === null) { TL.toast('Pick a line above first'); return; }
        const plan = TL.S.plan[L.dayKey(Date.now())] || {};
        value = brush && plan[blk.dataset.i] === brush ? '' : brush;
        painting = true; grid.setPointerCapture(e.pointerId); paint(blk);
      });
      grid.addEventListener('pointermove', (e) => { if (painting) paint(document.elementFromPoint(e.clientX, e.clientY)); });
      const end = () => { if (painting) { painting = false; TL.save(); } };
      grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
    }
    // Tasks
    const quick = el.querySelector('#quick');
    if (quick) {
      const prev = el.querySelector('#quickPreview');
      quick.q.addEventListener('input', () => {
        const v = quick.q.value.trim();
        if (!v) { prev.textContent = 'Type a day, a time and a #subject. Termline reads them for you.'; return; }
        const r = L.parseQuickAdd(v, new Date(), TL.S.subjects);
        const s = TL.subject(r.subjectId);
        prev.textContent = (r.title || 'Untitled') + (r.due ? ', due ' + dueLabel(r.due) : '') + (s ? ', on ' + s.name : '');
      });
      quick.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = quick.q.value.trim(); if (!v) return;
        const r = L.parseQuickAdd(v, new Date(), TL.S.subjects);
        TL.S.tasks.push({ id: TL.uid(), title: r.title || v, due: r.due, subjectId: r.subjectId, done: false });
        TL.save(); render(el); el.querySelector('#quick input').focus();
      });
    }
    el.querySelectorAll('.task').forEach(li => {
      const t = TL.S.tasks.find(x => x.id === li.dataset.id);
      li.querySelector('input').addEventListener('change', (e) => {
        t.done = e.target.checked;
        if (t.done && !t.paid) { t.paid = true; TL.payTask(); }
        TL.save(); render(el);
      });
      li.querySelector('[data-del]').addEventListener('click', () => { TL.S.tasks = TL.S.tasks.filter(x => x !== t); TL.save(); render(el); });
    });
  }

  function bindTimetable(el) {
    el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
      if (TL.S.running) { TL.toast('You are already riding. Finish that run first'); return; }
      TL.startRun(b.dataset.go, 'timer', +b.dataset.min); TL.toast('All aboard');
      if (location.hash === '#home') TL.refresh(); else location.hash = '#home';
    }));
  }
  TL.timetable = { html: timetableHTML, bind: bindTimetable }; // Home shows today's plan too

  TL.rooms.line = { render, leave() { if (unsub) { unsub(); unsub = null; } } };
})(window.TL = window.TL || {});
