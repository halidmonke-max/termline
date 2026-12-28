/* Cards: spaced review with four grades (each shows its next gap), a hint
   ladder inside the card, Learn rounds (choose, then type) and Match. */
(function (TL) {
  const L = TL.logic, esc = TL.esc;
  let deckId = null, mode = 'review', flipped = false, justFlipped = false, justGraded = false, hint = 0, aiNudge = '';
  let learn = null, match = null, keyHandler = null, building = '', why = null; // why: {id, text}, the explanation open under the card

  let sit = { id: null, done: 0 }; // cards graded in this sitting: how far the little train has come

  const deck = () => TL.S.decks.find(d => d.id === deckId) || null;
  const deckCards = (id) => TL.S.cards.filter(c => c.deckId === id);
  const dueCards = (id) => deckCards(id).filter(c => (c.sched.due || 0) <= Date.now()).sort((a, b) => (a.sched.due || 0) - (b.sched.due || 0));
  const examFor = (d) => { const s = d && TL.subject(d.subjectId); return s && s.exam ? s.exam : null; };
  const norm = (s) => String(s).toLowerCase().trim();
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hintText = L.hintText;

  function sideHTML() {
    const decks = TL.S.decks.map(d => {
      const s = TL.subject(d.subjectId), due = dueCards(d.id).length, n = deckCards(d.id).length;
      return '<button class="deckRow" data-deck="' + esc(d.id) + '" aria-current="' + (d.id === deckId) + '"><i class="dot" style="background:' + esc(s ? s.color : 'var(--line2)') + '"></i>' +
        '<span class="grow">' + esc(d.name) + '</span><small>' + (due ? due + ' due' : n + ' cards') + '</small></button>';
    }).join('');
    const subOpts = '<option value="">No subject</option>' + TL.S.subjects.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('');
    const srcOpts = TL.S.sources.map(s => '<option value="' + esc(s.id) + '">' + esc(s.title) + '</option>').join('');
    return '<div class="panel"><div class="panelH"><h3>Decks</h3></div>' +
      '<div class="fromPdf"><label class="pdfDrop" tabindex="0">' + TL.icon('attach') + '<span><b>' + (building ? 'Making your cards' : 'Make a deck from a PDF') + '</b><small>' + (building ? esc(building) : 'Or Word, slides, text. Termline writes the cards.') + '</small></span>' +
      '<input type="file" id="pdfDeck" class="sr" accept="' + TL.files.ACCEPT + '"' + (building ? ' disabled' : '') + '></label>' + (building ? TL.trainLoad(building) : '') +
      (srcOpts ? '<div class="row" style="gap:6px;margin-top:8px"><select id="srcDeckPick" class="grow" aria-label="Make a deck from one of your notes"><option value="">Or from your notes</option>' + srcOpts + '</select><button class="sm" id="srcDeck">Make</button></div>' : '') + '</div>' +
      (decks || '<p class="sm t2" style="margin-bottom:12px">No decks yet.</p>') +
      '<form id="newDeck" style="display:grid;gap:8px;margin-top:12px;border-top:1px solid var(--line);padding-top:12px">' +
      '<input name="n" placeholder="New deck name" maxlength="60" required aria-label="New deck name"><select name="s" aria-label="Subject for this deck">' + subOpts + '</select><button>' + TL.icon('plus') + 'Create deck</button></form></div>';
  }

  function addFormHTML() {
    return '<details class="panel" style="margin-top:20px"' + (deckCards(deckId).length ? '' : ' open') + '><summary style="cursor:pointer;font-weight:600">Add cards</summary>' +
      '<form id="addCard" style="display:grid;gap:10px;margin-top:14px">' +
      '<label class="f">Front<textarea name="f" rows="2" style="min-height:64px" required placeholder="Question, term, or a sentence with {{c1::hidden words}}"></textarea></label>' +
      '<label class="f">Back<textarea name="b" rows="2" style="min-height:64px" placeholder="Answer. Leave empty for cloze cards."></textarea></label>' +
      '<div class="row"><button class="pri">Add card</button><span class="xs mut">Cloze: wrap words in {{c1::...}}. Use c2, c3 for more cards from one sentence.</span></div></form></details>';
  }

  function reviewHTML(d) {
    const q = dueCards(d.id);
    if (!q.length) {
      const next = deckCards(d.id).map(c => c.sched.due || 0).filter(x => x > Date.now()).sort((a, b) => a - b)[0];
      return '<div class="panel empty"><b>Nothing due in ' + esc(d.name) + '.</b>' +
        (next ? 'Next card comes back in ' + L.formatInterval(next - Date.now()) + '. Spacing the gaps is what makes it stick.' : 'Add a few cards below to start.') +
        (deckCards(d.id).length >= 4 ? '<button data-mode="learn">Run a Learn round instead</button>' : '') + '</div>';
    }
    const c = q[0], s = TL.subject(d.subjectId), exam = examFor(d);
    const iv = L.previewIntervals(c.sched, Date.now(), exam).map(L.formatInterval);
    const src = c.src && TL.S.sources.find(x => x.id === c.src);
    if (sit.id !== d.id) sit = { id: d.id, done: 0 };
    const far = (n) => (n / (sit.done + q.length)).toFixed(3); // the line ends at the last due card
    return '<div class="cardRide" style="--p:' + far(sit.done) + ';--w:' + far(justGraded ? sit.done - 1 : sit.done) + '" aria-hidden="true"><i></i><span>' + TL.train.trainSVG('#1d6fd6', 1) + '</span></div>' +
      '<div class="row" style="justify-content:space-between"><span class="sm t2 num">' + q.length + (q.length === 1 ? ' card' : ' cards') + ' to go' + (sit.done ? ', ' + sit.done + ' done' : '') + '</span>' +
      '<span class="xs mut">Keys: <span class="kbd">Space</span> flip, <span class="kbd">H</span> hint, <span class="kbd">1</span>-<span class="kbd">4</span> grade</span></div>' +
      '<div class="stage"><div class="flip' + (flipped && !justFlipped ? ' back' : '') + '" id="flip" role="button" tabindex="0" aria-label="' + (flipped ? 'Answer shown' : 'Show answer') + '">' +
      '<div class="face"><span class="tag">' + (s ? '<i class="dot" style="background:' + esc(s.color) + '"></i>' + esc(s.name) : esc(d.name)) + (src ? ', from ' + esc(src.title) : '') + '</span>' +
      '<div>' + esc(c.front) + '</div>' + (hint && !flipped ? '<div class="hint num">' + esc(hint < 3 ? hintText(c.back, hint) : '') + '</div>' : '') + '</div>' +
      '<div class="face b"><span class="tag">Answer</span><div>' + esc(c.back) + '</div></div></div></div>' +
      (aiNudge && !flipped ? '<div class="note" style="margin-bottom:12px">' + TL.icon('hint') + '<span>' + esc(aiNudge) + '</span></div>' : '') +
      (flipped
        ? '<div class="grades">' + ['Again', 'Hard', 'Good', 'Easy'].map((g, i) => '<button data-grade="' + (i + 1) + '"' + (i === 2 ? ' class="pri"' : '') + '>' + g + '<small>' + iv[i] + '</small></button>').join('') + '</div>' +
          (why && why.id === c.id ? '<p class="whyBox" id="cardWhy" role="status">' + esc(why.text || 'Thinking about it') + '</p>' : '<div class="row cardAfter"><button class="ghost sm" id="whyCard">' + TL.icon('hint') + 'Explain this card</button></div>')
        : '<div class="row"><button class="pri grow" id="show">Show answer</button><button id="hintBtn"' + (hint >= 2 ? ' disabled' : '') + '>' + TL.icon('hint') + (hint ? 'More of the hint' : 'Hint') + '</button>' +
          '</div>') +
      (exam ? '<p class="xs mut" style="margin-top:10px">Gaps are kept short enough to review once more before the exam on ' + esc(TL.fmtDate(exam)) + '.</p>' : '');
  }

  function learnHTML(d) {
    const cards = deckCards(d.id);
    if (cards.length < 4) return '<div class="panel empty"><b>Learn needs at least 4 cards.</b>Add a few more below.</div>';
    if (!learn || learn.deckId !== d.id) {
      const pick = shuffle(cards.slice()).slice(0, 7);
      learn = { deckId: d.id, items: pick.map(c => ({ id: c.id, stage: 0 })), queue: pick.map(c => c.id), answered: null, typed: '' };
    }
    const doneN = learn.items.filter(i => i.stage >= 2).length, total = learn.items.length;
    const bar = '<div class="progress" style="margin:8px 0 18px"><i style="transform:scaleX(' + (doneN / total) + ')"></i></div>';
    if (!learn.queue.length) {
      return bar + '<div class="panel empty"><b>Round complete. ' + total + ' of ' + total + ' learned.</b>Each card was chosen right, then typed right.<button class="pri" id="again">Start another round</button></div>';
    }
    const c = TL.S.cards.find(x => x.id === learn.queue[0]), it = learn.items.find(i => i.id === c.id);
    let body;
    if (it.stage === 0) {
      if (!learn.opts || learn.opts.id !== c.id) {
        const others = shuffle(cards.filter(x => x.id !== c.id && norm(x.back) !== norm(c.back))).slice(0, 3).map(x => x.back);
        learn.opts = { id: c.id, list: shuffle([c.back].concat(others)) };
      }
      body = '<p class="sm t2" style="margin-bottom:8px">Choose the answer</p><div class="opts">' + learn.opts.list.map((o, i) => {
        const st = learn.answered == null ? '' : o === c.back ? ' ok' : i === learn.answered ? ' no' : '';
        return '<button data-opt="' + i + '" class="' + st + '"' + (learn.answered != null ? ' disabled' : '') + '><span class="kbd">' + (i + 1) + '</span>' + esc(o) + '</button>';
      }).join('') + '</div>';
    } else {
      const res = learn.answered;
      body = '<p class="sm t2" style="margin-bottom:8px">Now type it</p><form id="typeForm" class="row"><input class="grow" name="a" autocomplete="off" aria-label="Your answer" ' + (res != null ? 'disabled value="' + esc(learn.typed) + '"' : 'autofocus') + '><button class="pri"' + (res != null ? ' disabled' : '') + '>Check</button></form>' +
        (res === true ? '<p class="sm" style="color:var(--good);margin-top:10px">Right.</p>' : res === false ? '<div class="note" style="margin-top:10px"><span>Answer: <b style="color:var(--ink)">' + esc(c.back) + '</b></span><button class="sm" id="override" style="margin-left:auto">I was right</button></div>' : '');
    }
    return bar + '<div class="panel"><div class="sm mut num" style="margin-bottom:6px">' + doneN + ' of ' + total + ' learned</div><h3 style="margin-bottom:16px;font:500 22px/1.35 var(--ui)">' + esc(c.front) + '</h3>' + body +
      (learn.answered != null ? '<button class="pri" id="next" style="margin-top:14px">Continue</button>' : '') + '</div>';
  }

  function matchHTML(d) {
    const cards = deckCards(d.id);
    if (cards.length < 3) return '<div class="panel empty"><b>Match needs at least 3 cards.</b></div>';
    if (!match || match.deckId !== d.id) {
      const pick = shuffle(cards.slice()).slice(0, 6);
      const tiles = shuffle(pick.flatMap(c => [{ id: c.id, t: c.front }, { id: c.id, t: c.back }]));
      match = { deckId: d.id, tiles, gone: new Set(), sel: null, start: 0, miss: null, end: 0 };
    }
    const best = (TL.S.matchBest || {})[d.id];
    const time = match.end ? (match.end - match.start) / 1000 : 0;
    return '<div class="row" style="justify-content:space-between;margin-bottom:12px"><span class="sm t2">Tap a card, then its pair. The clock starts on your first tap.</span>' +
      '<span class="num" style="font:600 26px var(--disp)" id="mClock">' + (match.end ? time.toFixed(1) + 's' : '0.0s') + '</span></div>' +
      (match.end ? '<div class="panel empty" style="margin-bottom:12px"><b>Cleared in ' + time.toFixed(1) + ' seconds' + (best && best >= time - 0.01 ? ', your best' : '') + '.</b>' + (best ? 'Best ' + best.toFixed(1) + 's.' : '') + '<button class="pri" id="mAgain">' + TL.icon('shuffle') + 'Shuffle and go again</button></div>' : '') +
      '<div class="match">' + match.tiles.map((t, i) => '<button data-t="' + i + '" class="' + (match.gone.has(i) ? 'gone' : '') + (match.sel === i ? ' sel' : '') + (match.miss && match.miss.includes(i) ? ' miss' : '') + '">' + esc(t.t.length > 70 ? t.t.slice(0, 68) + '...' : t.t) + '</button>').join('') + '</div>';
  }

  function render(el) {
    if (!deckId || !deck()) deckId = (TL.S.decks.find(d => dueCards(d.id).length) || TL.S.decks[0] || {}).id || null;
    const d = deck();
    let main;
    if (!d) main = TL.lead('Make your first deck', TL.S.sources.length ? 'Pick one of your notes on the left, or add a PDF. Each card comes back just before you would forget it.' : 'Add a PDF and Termline writes the cards. Each one comes back just before you would forget it.', '<button class="btn sig" id="firstPdf">Choose a PDF</button>');
    else main = '<div class="panelH" style="margin-bottom:12px"><h2>' + esc(d.name) + '</h2><div class="row" style="gap:10px"><button class="ghost sm" id="delDeck" style="color:var(--bad)">' + TL.icon('x') + 'Delete deck</button><div class="seg" role="group" aria-label="Study mode">' +
      [['review', 'Review'], ['learn', 'Learn'], ['match', 'Match']].map(([k, l]) => '<button data-mode="' + k + '" aria-pressed="' + (mode === k) + '">' + l + '</button>').join('') + '</div></div></div>' +
      (mode === 'review' ? reviewHTML(d) : mode === 'learn' ? learnHTML(d) : matchHTML(d)) + addFormHTML();
    el.innerHTML = '<div class="head"><div><h1 id="h-cards">Cards</h1><p>Recall it, grade it, and each card comes back just before you would forget it.</p></div></div>' +
      '<div class="cardsGrid">' + sideHTML() + '<div>' + main + '</div></div>';
    bind(el);
  }

  function grade(el, g) {
    const c = dueCards(deckId)[0]; if (!c) return;
    c.sched = L.schedule(c.sched, g, Date.now(), examFor(deck()));
    flipped = false; hint = 0; aiNudge = ''; why = null;
    if (sit.id !== deckId) sit = { id: deckId, done: 0 };
    sit.done++; justGraded = true; TL.countReview(); TL.save(); render(el); justGraded = false;
    if (!dueCards(deckId).length) { sit.done = 0; if (TL.fx) TL.fx.burst(el.querySelector('.panel.empty') || el, 22); }
  }

  function bind(el) {
    const del = el.querySelector('#delDeck');
    if (del) del.addEventListener('click', () => {
      const d = deck(); if (!d) return;
      const n = deckCards(d.id).length;
      if (!confirm('Delete the deck "' + d.name + '" and its ' + n + ' card' + (n === 1 ? '' : 's') + '? This cannot be undone.')) return;
      TL.S.cards = TL.S.cards.filter(c => c.deckId !== d.id); TL.S.decks = TL.S.decks.filter(x => x.id !== d.id);
      deckId = null; learn = null; match = null; TL.save(); TL.toast('Deleted ' + d.name); render(el);
    });
    el.querySelectorAll('[data-deck]').forEach(b => b.addEventListener('click', () => { deckId = b.dataset.deck; flipped = false; hint = 0; aiNudge = ''; learn = null; match = null; render(el); }));
    el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; render(el); }));
    // A deck straight from a file or a source: the cards are written offline by Notecraft
    const deckFrom = async (src) => {
      const finish = TL.job('Making cards from ' + src.title);
      try {
      let made = TL.notecraft.cardsFrom([src], 40);
      if (TL.ai.strong()) { // the study brain writes the cards; Termline's own cards fill any gap
        try {
          building = 'The study brain is writing your cards. This can take a minute'; render(el);
          const raw = await TL.ai.ask(TL.ai.TEACHER + 'You write flashcards. Each card tests one important idea and makes sense on its own (never "the text" or "the diagram"); prefer why and how questions to bare definitions. ' +
            'Write 15 cards in exactly this layout, with a blank line between cards:\nQ: a short question\nA: a short answer from the text\nNever invent facts.', TL.notecraft.condense(src, 9000), { maxTokens: 1400 });
          const pairs = []; let q = null;
          raw.split(/\r?\n/).forEach(l => { const t = l.replace(/\*\*/g, '').trim(); let m;
            if ((m = t.match(/^(?:\d+[.)]\s*)?Q\s*[:.)]\s*(.+)/i))) q = m[1]; else if ((m = t.match(/^A\s*[:.)]\s*(.+)/i)) && q) { pairs.push({ prompt: q, answer: m[1] }); q = null; } });
          const good = TL.study.groundedOnly(pairs, src.text, { loose: true }).map(p => ({ front: p.prompt, back: p.answer }));
          if (good.length >= 5) { const seen = new Set(good.map(c => c.front.toLowerCase())); made = good.concat(made.filter(c => !seen.has(c.front.toLowerCase()))).slice(0, 40); }
        } catch (x) { /* fall back to Termline's own cards */ }
      }
      if (made.length < 3) { building = ''; TL.toast('Could not find enough to make cards from ' + src.title + '. Try a file with definitions or explanations'); render(el); return; }
      const d = { id: TL.uid(), name: src.title.slice(0, 60), subjectId: src.subjectId || null };
      TL.S.decks.push(d);
      made.forEach((c, i) => TL.S.cards.push({ id: TL.uid() + i, deckId: d.id, front: c.front.slice(0, 500), back: c.back.slice(0, 1000), sched: L.newCard() }));
      deckId = d.id; building = ''; TL.save();
      TL.toast(made.length + ' cards made from ' + src.title);
      if (TL.fx) TL.fx.burst({ x: innerWidth / 2, y: innerHeight / 3 }, 20);
      render(el);
      const p = el.querySelector('.deckRow[aria-current=true], [data-deck="' + d.id + '"]'); if (p) p.classList.add('justMade');
      } finally { finish(); }
    };
    const pf = el.querySelector('#pdfDeck'), fp = el.querySelector('#firstPdf');
    if (fp && pf) fp.addEventListener('click', () => pf.click());
    if (pf) pf.addEventListener('change', async () => {
      const file = pf.files[0]; if (!file) return;
      building = 'Reading ' + file.name; render(el);
      try {
        const got = await TL.files.read(file);
        const src = { id: TL.uid(), title: got.title, text: got.text, added: Date.now(), kind: got.kind, file: got.file, subjectId: null };
        TL.S.sources.push(src); // kept in Notes too, so you can ask it questions and make notes from it
        building = 'Writing cards'; render(el);
        setTimeout(() => deckFrom(src), 30);
      } catch (e) { building = ''; TL.toast(e.message); render(el); }
    });
    const sd = el.querySelector('#srcDeck');
    if (sd) sd.addEventListener('click', () => {
      const src = TL.S.sources.find(s => s.id === el.querySelector('#srcDeckPick').value);
      if (!src) { TL.toast('Pick one of your notes first'); return; }
      building = 'Writing cards'; render(el); setTimeout(() => deckFrom(src), 30);
    });
    const nd = el.querySelector('#newDeck');
    nd.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = { id: TL.uid(), name: nd.n.value.trim(), subjectId: nd.s.value || null };
      if (!d.name) return;
      TL.S.decks.push(d); deckId = d.id; TL.save(); render(el);
    });
    const ac = el.querySelector('#addCard');
    if (ac) ac.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = ac.f.value.trim(), b = ac.b.value.trim();
      const cl = L.parseCloze(f);
      if (cl.length) cl.forEach(x => TL.S.cards.push({ id: TL.uid() + x.n, deckId, front: x.front, back: x.back, sched: L.newCard() }));
      else if (b) TL.S.cards.push({ id: TL.uid(), deckId, front: f, back: b, sched: L.newCard() });
      else { TL.toast('Add a back, or use {{c1::...}} for a cloze card'); return; }
      TL.save(); TL.toast(cl.length ? cl.length + ' cloze card' + (cl.length > 1 ? 's' : '') + ' added' : 'Card added');
      render(el); const n = el.querySelector('#addCard textarea'); if (n) { n.closest('details').open = true; n.focus(); }
    });
    // Review
    const flip = el.querySelector('#flip');
    // Pointer flips animate; keyboard flips (pressed many times a session) switch instantly.
    const doFlip = (fromKey) => { if (!flipped) { flipped = true; justFlipped = fromKey !== true; render(el); } };
    if (flip) {
      flip.addEventListener('click', doFlip);
      flip.addEventListener('keydown', (e) => { if (e.key === 'Enter') doFlip(true); });
      if (justFlipped) { justFlipped = false; void flip.offsetWidth; flip.classList.add('back'); }
    }
    const show = el.querySelector('#show'); if (show) show.addEventListener('click', doFlip);
    const wb = el.querySelector('#whyCard');
    if (wb) wb.addEventListener('click', async () => {
      const c = dueCards(deckId)[0]; if (!c) return;
      const mine = why = { id: c.id, text: '' }; render(el);
      const put = (t) => { mine.text = t; const n = why === mine && el.querySelector('#cardWhy'); if (n) n.textContent = t; };
      try { put(await TL.tutor.why({ prompt: c.front, answer: c.back, given: 'I want to understand this card better', onText: put })); }
      catch (err) { put(err.message + '. Try again in a moment.'); }
    });
    const hb = el.querySelector('#hintBtn'); if (hb) hb.addEventListener('click', () => { hint = Math.min(2, hint + 1); render(el); });
    const nudge = el.querySelector('#nudge');
    if (nudge) nudge.addEventListener('click', async () => {
      const c = dueCards(deckId)[0]; if (!c) return;
      nudge.disabled = true; nudge.textContent = 'Thinking';
      const forId = c.id;
      try {
        const q = await TL.ai.ask('You are a patient tutor. Ask ONE short guiding question (max 25 words) that helps the student recall the answer. Never state or spell out the answer.', 'Card front: ' + c.front + '\nAnswer (do not reveal): ' + c.back, { maxTokens: 2000 });
        const now = dueCards(deckId)[0];
        if (now && now.id === forId && !flipped) aiNudge = q; // drop it if the card moved on meanwhile
      } catch (err) { TL.toast(err.message); }
      if (TL.current() !== 'cards') return;
      render(el);
    });
    el.querySelectorAll('[data-grade]').forEach(b => b.addEventListener('click', () => grade(el, +b.dataset.grade)));
    // Learn
    el.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
      const c = TL.S.cards.find(x => x.id === learn.queue[0]), i = +b.dataset.opt;
      learn.answered = i; learn.correct = learn.opts.list[i] === c.back; render(el);
    }));
    const tf = el.querySelector('#typeForm');
    if (tf) tf.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = TL.S.cards.find(x => x.id === learn.queue[0]);
      learn.typed = tf.a.value;
      learn.correct = L.checkTyped(tf.a.value, c.back);
      learn.answered = learn.correct; render(el);
    });
    const ov = el.querySelector('#override'); if (ov) ov.addEventListener('click', () => { learn.correct = true; learn.answered = true; render(el); });
    const nx = el.querySelector('#next');
    if (nx) { nx.addEventListener('click', () => {
      const id = learn.queue.shift(), it = learn.items.find(i => i.id === id);
      if (learn.correct) it.stage++;
      if (it.stage < 2) learn.queue.splice(Math.min(learn.queue.length, 2), 0, id);
      learn.answered = null; learn.correct = null; learn.opts = null; learn.typed = '';
      if (!learn.queue.length) TL.countReview();
      render(el);
    }); nx.focus(); }
    const ag = el.querySelector('#again'); if (ag) ag.addEventListener('click', () => { learn = null; render(el); });
    // Match
    el.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.t;
      if (!match.start) { match.start = performance.now(); runMatchClock(el); }
      match.miss = null;
      if (match.sel === null) match.sel = i;
      else if (match.sel === i) match.sel = null;
      else if (match.tiles[match.sel].id === match.tiles[i].id) {
        match.gone.add(i); match.gone.add(match.sel); match.sel = null;
        if (match.gone.size === match.tiles.length) {
          match.end = performance.now();
          const t = (match.end - match.start) / 1000;
          TL.S.matchBest = TL.S.matchBest || {};
          if (!TL.S.matchBest[deckId] || t < TL.S.matchBest[deckId]) TL.S.matchBest[deckId] = t;
          TL.save();
        }
      } else { match.miss = [match.sel, i]; match.sel = null; match.start -= 1000; }
      render(el);
    }));
    const ma = el.querySelector('#mAgain'); if (ma) ma.addEventListener('click', () => { match = null; render(el); });

    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = (e) => {
      if (TL.current() !== 'cards' || (e.target.closest && e.target.closest('input, textarea, select')) || e.metaKey || e.ctrlKey) return;
      if (mode === 'review' && dueCards(deckId || '').length) {
        if (e.key === ' ' && !flipped) { e.preventDefault(); doFlip(true); }
        else if (flipped && /^[1-4]$/.test(e.key)) grade(el, +e.key);
        else if (e.key.toLowerCase() === 'h' && !flipped && hint < 2) { hint++; render(el); }
      } else if (mode === 'learn' && learn && learn.answered == null && /^[1-4]$/.test(e.key)) {
        const b = el.querySelector('[data-opt="' + (+e.key - 1) + '"]'); if (b) b.click();
      }
    };
    document.addEventListener('keydown', keyHandler);
  }

  function runMatchClock(el) {
    const step = () => {
      if (!match || match.end || TL.current() !== 'cards') return;
      const n = el.querySelector('#mClock'); if (n) n.textContent = ((performance.now() - match.start) / 1000).toFixed(1) + 's';
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  TL.cards = { open(id) { deckId = id; mode = 'review'; } };
  TL.rooms.cards = { render, leave() { sit = { id: null, done: 0 }; if (keyHandler) document.removeEventListener('keydown', keyHandler); keyHandler = null; } };
})(window.TL = window.TL || {});
