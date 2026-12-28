/* Exam: a test generator and Kapi the coach.
   Questions come from js/quizcraft.js (Claude, the question bank or your own notes); js/quizplay.js asks them.
   The coach scans everything you have logged for weak spots and answers with things to do. */
(function (TL) {
  const esc = TL.esc, L = TL.logic, St = TL.study;
  let tab = 'test', subj = '', count = 10, kinds = new Set(['mc', 'cloze', 'tf', 'card', 'open']), level = 'medium', focus = '', topic = '', mode = 'practice', step = ''; // topic: "Physics: Light" needs no notes at all
  let test = null, busy = false, onlySrc = null; // onlySrc: a test from one scanned page // test: {title, qs, answers, graded, mode}
  const chat = []; let thinking = false;

  /* ---------- Material for a test ---------- */
  function material() {
    const decks = TL.S.decks.filter(d => !subj || d.subjectId === subj);
    const deckIds = new Set(decks.map(d => d.id));
    if (onlySrc) { const one = TL.S.sources.find(s => s.id === onlySrc); if (one) return { sources: [one], cards: [], decks: TL.S.decks }; onlySrc = null; }
    let sources = TL.S.sources.filter(s => !subj || s.subjectId === subj);
    if (subj && !sources.length && !decks.length) sources = TL.S.sources; // nothing tagged: fall back to everything
    return { sources, cards: TL.S.cards.filter(c => deckIds.has(c.deckId)), decks: TL.S.decks };
  }

  async function makeTest() {
    if (busy) return;
    if (TL.claude && !TL.claude.answered()) await TL.claude.consent(); // asked once, ever
    const one = onlySrc && TL.S.sources.find(s => s.id === onlySrc), pick = one ? '' : topic;
    const m = material(), name = pick ? pick.replace(/^\w+: /, '') : one ? one.title : subj ? (TL.subject(subj) || {}).name : 'Everything', kind = mode;
    busy = true; step = TL.claude && TL.claude.ready() ? 'Claude is writing your questions' : 'Choosing your questions'; TL.refresh();
    const finish = TL.job('Writing your quiz'); let got = { qs: [] };
    try { got = await TL.quiz.make(m, { n: count, level, focus: focus.trim(), topic: pick, kinds: pick ? ['mc', 'open'] : [...kinds], onStep: (t) => { step = t; if (TL.current() === 'exam') TL.refresh(); } }); if (got.note) TL.toast(got.note); }
    catch (e) { if (e.why !== 'stopped') TL.toast(e.message); }
    busy = false; finish(TL.current() === 'exam' ? '' : got.qs.length ? 'Your quiz is ready in Exam' : '');
    if (got.qs.length) test = TL.quizPlay.start({ title: name + (kind === 'mock' ? ' mock exam' : ' quiz'), qs: got.qs, answers: {}, graded: null, subjectId: subj || null, mode: kind });
    else TL.toast('Not enough in there for a quiz yet. Pick a topic instead, or add a page with full sentences');
    TL.refresh();
  }

  async function handIn() {
    if (test.mode === 'mock' && test.qs.some(q => q.kind === 'open') && TL.claude && TL.claude.ready()) {
      const t = test; busy = true; step = 'Marking your written answers'; TL.refresh();
      try { const m = await TL.quiz.markOpen(t) || {}; Object.keys(m).forEach(k => { t.marks[k] = m[k].got; }); } catch (e) { /* the key points decide */ }
      busy = false;
    }
    const g = St.gradeTest(test.qs, test.answers, test.marks);
    test.graded = g;
    if (!test.again) { // a retry is for learning: it is not logged twice and pays nothing
      const k = L.dayKey(Date.now()), paid = TL.S.testStamps[k] || 0, earn = St.testStamps(g.score, paid);
      TL.S.tests.push({ id: TL.uid(), created: Date.now(), title: test.title, score: g.score, total: g.total,
        items: test.qs.map((q, i) => ({ topic: q.topic, subjectId: q.subjectId || test.subjectId, ok: g.results[i].ok })) });
      if (earn) { TL.S.testStamps[k] = paid + earn; TL.addStamps(earn, 'for your quiz'); } else TL.save();
      test.earned = earn;
    }
    TL.refresh(); scrollTo(0, 0);
    if (TL.fx && g.score / Math.max(1, g.total) >= 0.7) setTimeout(() => TL.fx.burst(document.querySelector('.qScore'), 24), 200); // a good score gets confetti
  }

  function testHTML() {
    if (busy) return '<div class="panel quizWait">' + TL.trainLoad(step) + (TL.claude && TL.claude.ready() ? '<p class="xs mut">This takes about 20 seconds. You can go to another page and come back.</p>' : '') + '</div>';
    if (test) return test.graded ? TL.quizPlay.done(test) : TL.quizPlay.html(test);
    const m = material(), past = TL.S.tests.slice(-6).reverse(), some = m.sources.length || m.cards.length, opt = (v, l, on) => '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>';
    if (!TL.S.sources.length && !TL.S.cards.length && !topic) topic = 'Physics: Electric circuits'; // nothing added yet: start with a topic
    const seg = (name, list, cur, attr) => '<div><span class="f fl">' + name + '</span><div class="seg" role="group" aria-label="' + name + '">' + list.map(([k, l]) => '<button data-' + attr + '="' + k + '" aria-pressed="' + (cur === k) + '">' + l + '</button>').join('') + '</div></div>';
    const C = TL.claude, note = C ? C.note() : '';
    return '<div class="cols examCols"><section class="panel" aria-labelledby="h-mk"><h2 class="ph" id="h-mk">What shall we practise?</h2><div class="stack mkForm">' +
      '<div class="qModes" role="group" aria-label="Kind of quiz">' + [['practice', 'Practice', 'See if you were right after every question, and why'], ['mock', 'Mock exam', 'Against the clock, marked at the end']].map(([k, l, t]) => '<button data-mode="' + k + '" aria-pressed="' + (mode === k) + '"><b>' + l + '</b><small>' + t + '</small></button>').join('') + '</div>' +
      '<label class="f">Questions about<select id="tSubj">' + (TL.S.sources.length || TL.S.cards.length ? '<optgroup label="From your own notes and cards">' + opt('', 'Everything I have added', !topic && !subj) + TL.S.subjects.map(s => opt(s.id, s.name, !topic && subj === s.id)).join('') + '</optgroup>' : '') +
        TL.quiz.topics().map(([s, ts]) => '<optgroup label="' + s + '">' + ts.map(t => opt('topic:' + s + ': ' + t, t, topic === s + ': ' + t)).join('') + '</optgroup>').join('') + '</select></label>' +
      '<div class="mkTwo">' + seg('Difficulty', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], level, 'level') + seg('How many', [[5, '5'], [10, '10'], [20, '20']], count, 'n') + '</div>' +
      (topic ? '' : '<details class="mkMore"><summary>More choices</summary><label class="f">Focus on, if you like<input id="tFocus" maxlength="120" value="' + esc(focus) + '" placeholder="for example, circuits"></label><div><span class="f fl">Kinds of question</span><div class="row">' + [['mc', 'Multiple choice'], ['cloze', 'Fill the blank'], ['tf', 'True or false'], ['card', 'Card recall'], ['open', 'Written answer']].map(([k, l]) => '<button class="chip" data-kind="' + k + '" aria-pressed="' + kinds.has(k) + '">' + l + '</button>').join('') + '</div></div></details>') +
      '<div><button class="sig mkGo" id="mkTest">Start</button><p class="sm t2 mkFrom">' + (topic ? 'No notes needed.' : 'Made from ' + m.sources.length + ' item' + (m.sources.length === 1 ? '' : 's') + ' in Notes and ' + m.cards.length + ' card' + (m.cards.length === 1 ? '' : 's') + '.') + (note ? ' ' + esc(note) : '') + (C && !C.off && C.answered() && !C.allowed() ? ' <button class="linkBtn" id="useClaude">Use Claude</button>' : '') + '</p></div></div>' +
      '<div class="mkOther"><p class="sm t2">Or make one from something new</p><div class="row"><button id="scanTest">' + TL.icon('camera') + 'Scan a page</button><label class="btn" id="pdfTestL">' + TL.icon('attach') + 'Use a PDF<input type="file" id="pdfTest" class="sr" accept="' + TL.files.ACCEPT + '"></label></div></div></section>' +
      '<section class="panel" aria-labelledby="h-past"><h2 class="ph" id="h-past">Past quizzes</h2>' + (past.length ? '<ul class="list">' + past.map(t => '<li><span style="flex:1">' + esc(t.title) + '<br><small class="xs mut">' + esc(TL.fmtDate(t.created, { weekday: 'short', day: 'numeric', month: 'short' })) + '</small></span>' +
        '<span class="pill num ' + (t.score / Math.max(1, t.total) >= 0.8 ? 'good' : t.score / Math.max(1, t.total) < 0.6 ? 'bad' : '') + '">' + t.score + '/' + t.total + '</span></li>').join('') + '</ul>'
        : '<div class="empty kapiEmpty">' + TL.kapiPic('sleep') + '<b>No quizzes yet.</b>Your scores land here, and Kapi uses them to find weak topics.</div>') + '</section></div>';
  }
  /* ---------- Coach ---------- */
  const kapi = () => TL.capy.avatar({ skin: TL.S.capy.skin, hat: TL.S.capy.hat, neck: TL.S.capy.neck, face: TL.S.capy.face }, 'chatAva');
  function actionsFor(list) { return (list || []).map(a => ({ type: a.type, label: a.label, subjectId: a.subjectId, deckId: a.deckId })); }
  function scanReply() {
    const w = St.weakness(TL.S, Date.now());
    if (!w.subjects.length) return { text: 'You have no lines yet. Add your subjects in Plan and I will start keeping watch.', actions: [{ type: 'go', to: '#line', label: 'Open Plan' }] };
    const top = w.subjects.filter(s => s.risk > 0.2).slice(0, 3);
    let text = top.length ? 'Here is what I found.\n\n' + top.map((s, i) => (i + 1) + '. ' + s.name + (s.days != null && s.days >= 0 ? ' (exam in ' + s.days + ' days)' : '') + ': ' + s.reasons.slice(0, 2).join(' ')).join('\n\n')
      : 'Nothing worrying. Every line is on pace and your recall looks healthy.';
    if (w.weakTopics.length) text += '\n\nTopics you keep missing in tests: ' + w.weakTopics.slice(0, 4).map(t => t.topic + ' (' + t.misses + ' of ' + t.tries + ' missed)').join(', ') + '.';
    if (w.heldShare > 0.2) text += '\n\n' + Math.round(w.heldShare * 100) + '% of this week\'s runs had the signal held. Try a shorter run with the phone in another room.';
    const actions = []; top.forEach(s => actionsFor(s.actions).forEach(a => { if (actions.length < 4 && !actions.some(x => x.label === a.label)) actions.push(a); }));
    return { text, actions, report: w };
  }
  function subjectReply(s) {
    const w = St.weakness(TL.S, Date.now()), x = w.subjects.find(y => y.id === s.id);
    const facts = [TL.fmtMin(x.total) + ' studied in total, ' + TL.fmtMin(x.recent) + ' this week.'];
    if (x.days != null) facts.push(x.days >= 0 ? 'Exam in ' + x.days + ' days.' : 'The exam date has passed.');
    if (x.retention != null) facts.push(Math.round(x.retention * 100) + '% of card reviews remembered' + (x.due ? ', ' + x.due + ' due now.' : '.'));
    if (x.acc != null) facts.push('Tests: ' + Math.round(x.acc * 100) + '% right.');
    return { text: s.name + ': ' + facts.join(' ') + (x.reasons.length ? '\n\nWhat worries me: ' + x.reasons.join(' ') : '\n\nNothing worries me here.'), actions: actionsFor(x.actions) };
  }
  function todayReply() {
    const w = St.weakness(TL.S, Date.now()), s = w.subjects[0];
    const steps = [];
    if (s) steps.push('Start with ' + s.name + ': a 25 minute run.');
    if (w.dueAll) steps.push('Clear your ' + w.dueAll + ' due cards. It takes about ' + Math.max(2, Math.round(w.dueAll * 0.15)) + ' minutes.');
    const t = w.weakTopics[0]; if (t) steps.push('Revisit ' + t.topic + ', which you missed ' + t.misses + ' time' + (t.misses > 1 ? 's' : '') + '.');
    if (w.subjects[1]) steps.push('If you have energy left, a test on ' + w.subjects[1].name + '.');
    return { text: steps.length ? 'My plan for today:\n\n' + steps.map((x, i) => (i + 1) + '. ' + x).join('\n') : 'Add your subjects in Plan and I will make you a plan.', actions: s ? actionsFor(s.actions) : [] };
  }
  function sourceReply(q) {
    if (!TL.S.sources.length) return { text: 'I can only answer from your notes, and you have none yet. Add a page or a PDF in Notes.', actions: [{ type: 'go', to: '#sources', label: 'Open Notes' }] };
    const hits = L.search(L.buildIndex(TL.S.sources), q, 2);
    if (!hits.length) return { text: 'Your notes do not seem to cover that. Try other words, or ask me to scan your weak spots.', actions: [] };
    const best = TL.tutor.quick(hits, q).replace(/\s*\[\d+\]/g, '');
    return { text: (best || hits[0].chunk) + '\n\nFrom ' + hits[0].title + ' in your notes.', actions: [{ type: 'go', to: '#sources', label: 'Ask more in Notes' }] };
  }
  function route(q) {
    const t = q.toLowerCase();
    const s = TL.S.subjects.find(x => t.includes(x.name.toLowerCase()));
    if (/quiz|test me/.test(t)) return { text: 'Making you a test' + (s ? ' on ' + s.name : '') + '.', actions: [{ type: 'test', subjectId: s ? s.id : '', label: 'Start the test' }] };
    if (/weak|scan|struggl|worst|bad at|behind|risk/.test(t)) return scanReply();
    if (/today|plan|what should|next|where do i start/.test(t)) return todayReply();
    if (s) return subjectReply(s);
    return sourceReply(q);
  }
  async function ask(q) {
    if (thinking) { TL.toast('Kapi is still answering'); return; }
    chat.push({ me: true, text: q });
    const base = route(q);
    if (TL.ai.ready()) {
      thinking = true; TL.refresh();
      const live = (t) => { const n = document.getElementById('kapiLive'); if (!n || !t) return; n.classList.remove('mut'); n.innerHTML = esc(t).replace(/\n/g, '<br>'); const log = document.getElementById('chatLog'); if (log) log.scrollTop = log.scrollHeight; };
      try {
        const w = St.weakness(TL.S, Date.now());
        const brief = { subjects: w.subjects.map(s => ({ name: s.name, examInDays: s.days, minutesThisWeek: Math.round(s.recent), totalMinutes: Math.round(s.total), cardRetention: s.retention, cardsDue: s.due, testAccuracy: s.acc, concerns: s.reasons })),
          weakTopics: w.weakTopics.map(t => ({ topic: t.topic, missed: t.misses, tried: t.tries })), heldRunShare: w.heldShare };
        const hits = TL.S.sources.length ? L.search(L.buildIndex(TL.S.sources), q, 4) : [];
        const text = await TL.ai.ask('You are Kapi, a calm capybara study coach inside the Termline app. Use the student data and passages given. Be specific and kind, name the weakest areas plainly, give at most 4 concrete next steps. If you use a passage, name its source title. Plain text, under 170 words. No markdown headings.',
          'Student data: ' + JSON.stringify(brief) + (hits.length ? '\n\nPassages:\n' + hits.map(h => '(' + h.title + ') ' + h.chunk).join('\n\n') : '') + '\n\nRecent chat:\n' + chat.slice(-6).map(m => (m.me ? 'Student: ' : 'Kapi: ') + m.text).join('\n'), { maxTokens: 420, onText: live });
        chat.push({ text, actions: base.actions, by: 'claude' });
      } catch (e) { chat.push(Object.assign({}, base, { note: e.message })); }
      thinking = false;
    } else chat.push(base);
    TL.refresh();
  }

  function coachHTML() {
    if (!chat.length) chat.push({ text: 'Hi, I am Kapi. I keep an eye on your runs, cards and tests. Ask me what to study, or let me scan for weak spots.', actions: [] });
    const msgs = chat.map((m, i) => '<li class="msg' + (m.me ? ' me' : '') + '">' + (m.me ? '' : kapi()) + '<div class="bubble">' + esc(m.text).replace(/\n/g, '<br>') +
      (m.note ? '<p class="xs mut" style="margin-top:6px">' + esc(m.note) + '. This answer is from Kapi\'s own scan.</p>' : '') +
      (m.actions && m.actions.length ? '<div class="row" style="margin-top:10px">' + m.actions.map((a, j) => '<button class="sm' + (j ? '' : ' sig') + '" data-act="' + i + ':' + j + '">' + esc(a.label) + '</button>').join('') + '</div>' : '') + '</div></li>').join('');
    const chips = ['Scan my weak spots', 'What should I do today?'].concat(TL.S.subjects.slice(0, 3).map(s => 'How is ' + s.name + ' going?'), ['Quiz me']);
    return '<div class="panel coach"><ol class="chat" id="chatLog">' + msgs + (thinking ? '<li class="msg">' + kapi() + '<div class="bubble mut" id="kapiLive">Kapi is thinking</div></li>' : '') + '</ol>' +
      '<div class="row chips">' + chips.map(c => '<button class="chip" data-chip="' + esc(c) + '"' + (thinking ? ' disabled' : '') + '>' + esc(c) + '</button>').join('') + '</div>' +
      '<form id="chatF" class="row"><input class="grow" name="q" placeholder="Ask Kapi what to study, or about your notes" autocomplete="off" aria-label="Message Kapi"><button class="pri"' + (thinking ? ' disabled' : '') + '>Send</button></form>' +
      '<p class="xs mut" style="margin-top:8px">' + '' + (TL.claude && TL.claude.ready() ? 'Claude helps Kapi answer, so your question and the notes it needs are sent to it. It is an AI and can be wrong.' : 'Kapi reads your own cards, tests and notes on this device. Nothing is sent anywhere.') + '' + '</p></div>';
  }

  function render(el) {
    el.classList.toggle('taking', tab === 'test' && !busy && !!test && !test.graded);
    el.innerHTML = '<div class="head"><div><h1 id="h-exam">Exam</h1><p>Quiz yourself on any topic or your own notes, then let Kapi find what is slipping.</p></div>' +
      '<div class="seg" role="tablist" aria-label="Exam tools"><button role="tab" data-tab="test" aria-selected="' + (tab === 'test') + '" aria-pressed="' + (tab === 'test') + '">Quiz</button><button role="tab" data-tab="coach" aria-selected="' + (tab === 'coach') + '" aria-pressed="' + (tab === 'coach') + '">Coach</button></div></div>' +
      (tab === 'test' ? testHTML() : coachHTML());
    bind(el);
    const log = el.querySelector('#chatLog'); if (log) log.scrollTop = log.scrollHeight;
  }

  function doAction(a) {
    if (a.type === 'run') { TL.startRun(a.subjectId, 'timer', 25); location.hash = '#focus'; }
    else if (a.type === 'review') { TL.cards.open(a.deckId); location.hash = '#cards'; }
    else if (a.type === 'test') { tab = 'test'; subj = a.subjectId || ''; topic = ''; test = null; makeTest(); }
    else if (a.type === 'go') location.hash = a.to;
    else if (a.type === 'ask') ask(a.label);
  }

  function bind(el) {
    const on = (s, e, f) => { const n = el.querySelector(s); if (n) n.addEventListener(e, f); };
    el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(el); }));
    if (tab === 'test' && test && !test.graded && !busy) { TL.quizPlay.bind(el, test, { redraw: () => render(el), live: () => TL.current() === 'exam' && tab === 'test', finish: handIn, quit: () => { test = null; render(el); } }); return; }
    on('#tSubj', 'change', (e) => { const v = e.target.value; topic = v.startsWith('topic:') ? v.slice(6) : ''; if (!topic) subj = v; render(el); });
    el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; render(el); }));
    on('#useClaude', 'click', () => TL.claude.consent());
    el.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { count = +b.dataset.n; render(el); }));
    el.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.kind; if (kinds.has(k) && kinds.size > 1) kinds.delete(k); else kinds.add(k); render(el); }));
    el.querySelectorAll('[data-level]').forEach(b => b.addEventListener('click', () => { level = b.dataset.level; render(el); }));
    on('#tFocus', 'input', (e) => { focus = e.target.value.slice(0, 120); });
    on('#mkTest', 'click', () => makeTest());
    // a PDF (or Word, slides, text) straight to a test: it is kept in Notes too
    on('#pdfTest', 'change', async (ev) => {
      const file = ev.target.files[0]; if (!file) return;
      TL.toast('Reading ' + file.name);
      try {
        const got = await TL.files.read(file);
        const src = { id: TL.uid(), title: got.title, text: got.text, added: Date.now(), kind: got.kind, file: got.file, subjectId: subj || null };
        TL.S.sources.push(src); TL.save();
        onlySrc = src.id; tab = 'test'; await makeTest(); onlySrc = null;
      } catch (x) { TL.toast(x.message); }
    });
    on('#scanTest', 'click', () => TL.scan.open({ useLabel: 'Make a test from this', subjectId: subj || null,
      onSaved: (src) => { onlySrc = src.id; makeTest().then(() => { onlySrc = null; }); } }));
    on('#quit', 'click', () => { test = null; render(el); });
    on('#qRetry', 'click', () => { test = TL.quizPlay.again(test, test.qs.filter((q, i) => !test.graded.results[i].ok)); render(el); scrollTo(0, 0); });
    on('#qMore', 'click', () => { test = null; makeTest(); });
    on('#qSheet', 'click', () => TL.quizPlay.sheet(test));
    on('#missCards', 'click', () => {
      let d = TL.S.decks.find(x => x.fromTests);
      if (!d) { d = { id: TL.uid(), name: 'Test misses', subjectId: test.subjectId, fromTests: true }; TL.S.decks.push(d); }
      const have = new Set(TL.S.cards.filter(c => c.deckId === d.id).map(c => c.front));
      let n = 0;
      test.qs.forEach((q, i) => {
        if (test.graded.results[i].ok || q.cardId) return; // card questions already live in a deck
        const front = q.kind === 'tf' ? 'True or false: ' + q.prompt : q.prompt;
        if (have.has(front)) return;
        TL.S.cards.push({ id: TL.uid(), deckId: d.id, front, back: q.answer + (q.explain && q.kind === 'tf' ? '. ' + q.explain : ''), src: null, sched: L.newCard() }); n++;
      });
      TL.save(); TL.toast(n ? n + ' cards added to ' + d.name : 'Those misses are already cards, or came from your decks');
    });
    on('#toCoach', 'click', () => { tab = 'coach'; ask('Scan my weak spots'); });
    el.querySelectorAll('[data-chip]').forEach(b => b.addEventListener('click', () => ask(b.dataset.chip)));
    on('#chatF', 'submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (q && !thinking) ask(q); });
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { const [i, j] = b.dataset.act.split(':').map(Number); const a = chat[i] && chat[i].actions[j]; if (a) doAction(a); }));
  }

  TL.rooms.exam = { render };
})(window.TL = window.TL || {});
