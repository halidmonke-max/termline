/* Takes a quiz: one question at a time, each question a station on the line and the train moving along it.
   Practice tells you at once whether you were right and why. A mock exam keeps quiet and runs a clock.
   js/rooms/exam.js owns the test and hands it in; this file draws it and takes the answers. */
(function (TL) {
  const esc = TL.esc, St = TL.study, KIND = { mc: 'Multiple choice', cloze: 'Fill the blank', tf: 'True or false', card: 'From your cards', open: 'Written answer', sum: 'Work it out' };
  const mins = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const TRAIN = '<svg viewBox="0 0 44 30" aria-hidden="true"><path d="M5 5h22c8 0 13 7 14 14v5H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#e0662e" stroke="#3a1d12" stroke-width="2"/><rect x="7" y="9" width="8" height="7" rx="2" fill="#ffe3b0"/><rect x="18" y="9" width="8" height="7" rx="2" fill="#ffe3b0"/><path d="M30 9c4 1 6 4 7 8h-7z" fill="#ffe3b0"/><circle cx="12" cy="25" r="4" fill="#3a1d12"/><circle cx="31" cy="25" r="4" fill="#3a1d12"/></svg>';
  let clock = 0, was = 0; // was: where the train stood before this drawing, so it can roll on from there

  const given = (t, q) => String(t.answers[q.id] == null ? '' : t.answers[q.id]);
  const limit = (qs) => qs.reduce((a, q) => a + (q.kind === 'open' ? 60 + 45 * (q.marks || 2) : q.kind === 'sum' ? 120 : 60), 0);
  const start = (t) => Object.assign(t, { at: 0, said: {}, marks: {}, began: Date.now(), limit: t.mode === 'mock' ? limit(t.qs) : 0 });

  function track(t) {
    const n = t.qs.length, at = t.at;
    return '<div class="qTrack" style="--n:' + n + ';--p:' + (n > 1 ? was / (n - 1) : 0) + '"><i class="qRail"></i><ol>' + t.qs.map((q, i) => { const s = t.said[q.id]; return '<li class="' + (s ? (s.ok ? 'ok' : 'no') : t.mode === 'mock' && given(t, q) ? 'done' : '') + (i === at ? ' on' : '') + '">' + (t.mode === 'mock' ? '<button data-go="' + i + '" aria-label="Question ' + (i + 1) + (given(t, q) ? ', answered' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '></button>' : '<span></span>') + '</li>'; }).join('') + '</ol><span class="qTrain">' + TRAIN + '</span></div>';
  }
  function html(t) {
    const q = t.qs[t.at], s = t.said[q.id], a = given(t, q), last = t.at === t.qs.length - 1, mock = t.mode === 'mock';
    let body;
    if (q.options) body = '<div class="qOpts' + (q.options.every(o => o.length < 28) ? ' two' : '') + '" role="group" aria-label="Answers">' + q.options.map((o, i) => '<button data-pick="' + i + '" aria-pressed="' + (a === o) + '"' + (s ? ' disabled class="' + (o === q.answer ? 'ok' : o === a ? 'no' : '') + '"' : '') + '><kbd>' + 'ABCD'[i] + '</kbd><span>' + esc(o) + '</span></button>').join('') + '</div>';
    else body = '<form class="qType" id="qType">' + (q.kind === 'open' ? '<textarea id="qIn" rows="5" placeholder="Write it as you would in the exam. One clear point for each mark."' : '<input id="qIn" autocomplete="off" autocapitalize="off" placeholder="' + (q.kind === 'sum' ? 'Your answer, for example x = 4' : 'The missing word') + '" value="' + esc(a) + '"') + ' aria-label="Your answer"' + (s ? ' disabled' : '') + '>' + (q.kind === 'open' ? esc(a) + '</textarea>' : '') + '</form>';
    return '<div class="quiz' + (mock ? ' mock' : '') + '"><div class="qTop"><button class="sm ghost" id="quit">' + TL.icon('x') + 'Quit</button><b>' + esc(t.title) + '</b>' + (mock ? '<span class="qClock num" id="qClock" role="timer">' + mins(t.limit) + '</span>' : '<span class="num t2">' + (t.at + 1) + ' of ' + t.qs.length + '</span>') + '</div>' + track(t) +
      '<section class="qCard" aria-live="polite"><p class="qKind">' + KIND[q.kind] + (q.topic ? '<span>' + esc(q.topic) + '</span>' : '') + '</p><h2 class="qAsk">' + esc(q.prompt) + '</h2>' + body +
      (s ? '<div class="qSay ' + (s.ok ? 'ok' : 'no') + '">' + (TL.kapiPic ? TL.kapiPic(s.ok ? 'yes' : 'no') : '') + '<div><b>' + (s.wait ? 'Reading your answer' : s.ok ? ['Right', 'Yes, that is it', 'Spot on', 'Right again'][t.at % 4] + '.' : q.kind === 'open' ? s.got + ' of ' + q.marks + ' marks.' : 'Not quite.') + '</b>' +
        (s.wait ? '' : (!s.ok && q.kind !== 'open' ? '<p>The answer is <strong>' + esc(q.answer) + '</strong>.</p>' : '') + (q.kind === 'open' ? (s.good ? '<p>' + esc(s.good) + '</p>' : '') + (s.missing ? '<p>' + esc(s.missing) + '</p>' : '') + '<details><summary>Full-mark answer</summary><p>' + esc(s.better || q.answer) + '</p></details>' : q.explain ? '<p>' + esc(q.explain) + '</p>' : '') +
          (!s.ok && !q.why ? '<button class="sm" id="qWhy">Explain it another way</button>' : '') + (q.why ? '<p class="qWhy">' + esc(q.why) + '</p>' : '')) + '</div></div>' : '') +
      '<div class="qNav">' + (mock ? '<button id="qBack"' + (t.at ? '' : ' disabled') + '>Back</button><span class="grow"></span>' + (last ? '<button class="sig" id="qEnd">Hand in</button>' : '<button class="sig" id="qNext">Next</button>')
        : s ? '<button class="sig" id="' + (last ? 'qEnd' : 'qNext') + '"' + (s.wait ? ' disabled' : '') + '>' + (last ? 'See how you did' : 'Next stop') + '</button>' : q.options ? '<span class="t2 sm">Pick an answer' + (matchMedia('(pointer: fine)').matches ? ', or press ' + 'ABCD'.slice(0, q.options.length).split('').join(', ') : '') + '</span>' : '<button class="sig" id="qCheck">Check</button><button class="ghost" id="qSkip">I do not know</button>') + '</div></section></div>';
  }

  /* hooks: redraw(), finish(), quit() */
  function bind(el, t, hooks) {
    const $ = (s) => el.querySelector(s), on = (s, f) => { const n = $(s); if (n) n.addEventListener('click', f); }, q = t.qs[t.at], n = t.qs.length;
    const tr = $('.qTrack'); if (tr) requestAnimationFrame(() => requestAnimationFrame(() => { tr.style.setProperty('--p', n > 1 ? t.at / (n - 1) : 0); was = t.at; }));
    const go = (i) => { was = t.at; t.at = Math.max(0, Math.min(n - 1, i)); hooks.redraw(); const c = $('.qCard'); if (c) { c.classList.add('in'); if (c.getBoundingClientRect().top < 0) $('.quiz').scrollIntoView({ block: 'start' }); } const inp = $('#qIn'); if (inp && matchMedia('(pointer: fine)').matches) inp.focus({ preventScroll: true }); };
    async function check() {
      if (t.said[q.id]) return; const a = given(t, q);
      if (q.kind === 'open' && a.trim().length > 2 && TL.claude && TL.claude.ready()) {
        t.said[q.id] = { wait: true }; hooks.redraw();
        let m = null; try { m = await TL.quiz.markOpen({ qs: [q], answers: t.answers }); } catch (e) { /* the key points decide */ }
        const r = m && m[q.id] || { got: St.openMarks(q, a) }; t.marks[q.id] = r.got; t.said[q.id] = Object.assign(r, { ok: r.got * 2 >= q.marks });
      } else { const ok = St.isRight(q, a); t.said[q.id] = { ok, got: q.kind === 'open' ? St.openMarks(q, a) : null }; }
      if (hooks.live()) { hooks.redraw(); const nx = $('#qNext, #qEnd'); if (nx) nx.focus({ preventScroll: true }); if (t.said[q.id].ok && TL.fx) TL.fx.burst($('.qOpts .ok, #qIn'), 10); const say = $('.qSay'); if (say && say.getBoundingClientRect().bottom > innerHeight - 70) say.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }
    el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { t.answers[q.id] = q.options[+b.dataset.pick]; if (t.mode === 'mock') { el.querySelectorAll('[data-pick]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); const li = el.querySelectorAll('.qTrack li')[t.at]; if (li) li.classList.add('done'); } else check(); }));
    const inp = $('#qIn'); if (inp) inp.addEventListener('input', () => { t.answers[q.id] = inp.value; });
    const f = $('#qType'); if (f) f.addEventListener('submit', (e) => { e.preventDefault(); if (t.mode === 'mock') t.at < n - 1 && go(t.at + 1); else if (inp.value.trim()) check(); });
    on('#qCheck', () => { if (!inp.value.trim()) { TL.toast('Write an answer first, or press "I do not know"'); inp.focus(); return; } check(); });
    on('#qSkip', () => { t.answers[q.id] = ''; check(); });
    on('#qNext', () => go(t.at + 1)); on('#qBack', () => go(t.at - 1)); el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
    on('#qEnd', () => { const left = t.qs.filter(x => !given(t, x)).length; if (t.mode === 'mock' && left && !confirm(left + ' question' + (left > 1 ? 's have' : ' has') + ' no answer yet. Hand in anyway?')) return; end(); });
    on('#quit', () => { if (Object.keys(t.answers).length && !confirm('Quit this quiz? Your answers are not saved.')) return; clearInterval(clock); was = 0; hooks.quit(); });
    on('#qWhy', async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Thinking about it'; try { q.why = await TL.tutor.why({ prompt: q.prompt, answer: q.answer, given: given(t, q), onText: (x) => { if (b.isConnected) { b.className = 'qWhy plain'; b.textContent = x; } } }); } catch (err) { TL.toast(err.message); } if (hooks.live()) hooks.redraw(); });
    const end = () => { clearInterval(clock); was = 0; hooks.finish(); };
    clearInterval(clock);
    if (t.mode === 'mock') { const tick = () => { const c = document.getElementById('qClock'); const left = t.limit - (Date.now() - t.began) / 1000; if (c) { c.textContent = mins(Math.max(0, left)); c.classList.toggle('low', left < 60); } if (left <= 0) { clearInterval(clock); TL.toast('Time is up. Handing in your paper'); if (hooks.live()) end(); else t.late = true; } }; tick(); if (t.late) { t.late = false; end(); } else clock = setInterval(tick, 500); }
    play = { t, q, el, check, go, n };
  }
  let play = null;
  addEventListener('keydown', (e) => { // A to D answer; Enter is already the focused Next button
    if (!play || !play.el.isConnected || !play.el.querySelector('.quiz') || TL.current() !== 'exam' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.querySelector('dialog[open], .gate')) return;
    const i = 'abcd'.indexOf(e.key.toLowerCase()), k = i >= 0 ? i : '1234'.indexOf(e.key); if (k < 0) return; const b = play.el.querySelector('[data-pick="' + k + '"]:not(:disabled)'); if (b) { e.preventDefault(); b.click(); }
  });

  /* ---------- How it went ---------- */
  function done(t) {
    const g = t.graded, p = g.score / Math.max(1, g.total), miss = t.qs.map((q, i) => ({ q, r: g.results[i] })).filter(x => !x.r.ok), by = {};
    t.qs.forEach((q, i) => { const k = q.topic || 'Other'; (by[k] = by[k] || [0, 0])[1]++; if (g.results[i].ok) by[k][0]++; });
    const line = p === 1 ? 'Every one right. Your buddy is impressed.' : p >= .8 ? 'Strong. Tidy up the few below and you have it.' : p >= .6 ? 'Getting there. The misses below are your next stop.' : 'Now you know where to spend your next runs. Go through these, then try again.';
    return '<div class="quizEnd"><section class="qTicket"><div class="qScore"><b class="num">' + g.score + '</b><span>out of ' + g.total + '</span></div><div class="qTicketText"><h2>' + esc(line) + '</h2><p class="t2">' + esc(t.title) + (t.earned ? '. You earned ' + t.earned + ' stamp' + (t.earned > 1 ? 's' : '') : '') + '.</p><div class="row">' + (miss.length ? '<button class="sig" id="qRetry">Retry the ' + (miss.length > 1 ? miss.length + ' I missed' : 'one I missed') + '</button>' : '<button class="sig" id="qMore">Another quiz like this</button>') + '<button id="quit">New quiz</button></div></div>' + (TL.kapiPic ? TL.kapiPic(p >= .6 ? 'yes' : 'idle') : '') + '</section>' +
      (Object.keys(by).length > 1 && t.qs.length > 4 ? '<section class="panel"><h3>By topic</h3><ul class="qBy">' + Object.entries(by).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 8).map(([k, v]) => '<li><span>' + esc(k) + '</span><i><i style="transform:scaleX(' + v[0] / v[1] + ')"></i></i><b class="num">' + v[0] + '/' + v[1] + '</b></li>').join('') + '</ul></section>' : '') +
      (miss.length ? '<section class="panel"><div class="panelH"><h3>What to go over</h3><button class="sm" id="missCards">' + TL.icon('cards') + 'Make these into cards</button></div><ol class="qMiss">' + miss.map(({ q, r }) => '<li><p class="qp">' + esc(q.prompt) + '</p>' + (r.given ? '<p class="qGave"><span>You said</span>' + esc(r.given) + '</p>' : '<p class="qGave"><span>You left it out</span></p>') + '<p class="qWas"><span>Answer</span>' + esc(q.answer) + '</p>' + (q.explain && q.kind !== 'open' ? '<p class="t2">' + esc(q.explain) + '</p>' : '') + '</li>').join('') + '</ol></section>' : '') +
      '<div class="row qAfter"><button id="qSheet">' + TL.icon('sources') + 'Make a cheat sheet</button><button id="toCoach">Ask Kapi what to fix</button></div></div>';
  }
  /* The same questions again, answers in a new order. */
  const again = (t, qs) => start({ title: t.title.replace(/^Again: /, '').replace(/^/, 'Again: '), qs: qs.map((q, i) => Object.assign({}, q, { id: 'q' + i, why: null, options: q.options && q.kind !== 'tf' ? q.options.map(o => [Math.random(), o]).sort((a, b) => a[0] - b[0]).map(x => x[1]) : q.options })), answers: {}, graded: null, subjectId: t.subjectId, mode: 'practice', again: true });
  /* One page to read the night before: Claude writes it, or it is put together from this quiz's own answers. */
  async function sheet(t) {
    const topic = t.title.replace(/^Again: | quiz$| mock exam$/g, ''), dlg = document.createElement('dialog'); dlg.className = 'cheat'; dlg.setAttribute('aria-label', 'Cheat sheet');
    const show = (h, bar) => { dlg.innerHTML = '<div class="cheatIn">' + h + '</div><div class="cheatBar">' + (bar || '') + '<button data-x>Close</button></div>'; dlg.querySelector('[data-x]').onclick = () => dlg.close(); };
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); show(TL.trainLoad('Writing your cheat sheet')); dlg.showModal();
    let d = null;
    if (TL.claude && TL.claude.ready()) try { const S = TL.S.sources.filter(s => t.qs.some(q => q.srcTitle === s.title)); d = await TL.claude.ask('sheet', { topic, notes: S.length ? TL.quiz.material({ sources: S, cards: [] }, 12000) : t.qs.map(q => q.prompt + ' ' + q.answer).join('\n') }); } catch (e) { TL.toast(e.message); }
    if (!dlg.isConnected) return;
    if (!d) { const by = {}; t.qs.forEach(q => { (by[q.topic || topic] = by[q.topic || topic] || []).push(q.kind === 'sum' ? q.prompt + ' ' + q.answer : q.kind === 'tf' ? q.explain : q.prompt + ' ' + q.answer + '.' + (q.explain && q.kind !== 'cloze' ? ' ' + q.explain : '')); }); d = { title: topic, idea: 'What this quiz covered, with the right answers.', sections: Object.entries(by).map(([head, points]) => ({ head: head === topic ? 'What to remember' : head, points })), formulas: [], traps: [] }; }
    const list = (a) => '<ul>' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    show('<div><h2>' + esc(d.title) + '</h2><p class="t2">' + esc(d.idea) + '</p></div>' + (d.formulas.length ? '<div class="fx">' + d.formulas.map(f => '<div><small>' + esc(f.name) + '</small><b>' + esc(f.formula) + '</b><small>' + esc(f.note) + '</small></div>').join('') + '</div>' : '') + d.sections.map(x => '<section><h3>' + esc(x.head) + '</h3>' + list(x.points) + '</section>').join('') + (d.traps.length ? '<section><h3>Watch out for</h3>' + list(d.traps) + '</section>' : ''),
      '<button class="sig" data-s>Save to Notes</button><button data-p>Print</button>');
    dlg.querySelector('[data-p]').onclick = () => { document.body.classList.add('printing'); print(); document.body.classList.remove('printing'); };
    dlg.querySelector('[data-s]').onclick = (e) => { const text = [d.idea, ...d.formulas.map(f => f.name + ': ' + f.formula + '. ' + f.note), ...d.sections.flatMap(x => [x.head, ...x.points]), ...d.traps].join('\n'); TL.S.sources.push({ id: TL.uid(), title: ('Cheat sheet: ' + d.title).slice(0, 80), text, added: Date.now(), kind: 'text', subjectId: t.subjectId || null }); TL.save(); e.target.disabled = true; e.target.textContent = 'Saved to Notes'; };
  }
  TL.quizPlay = { start, html, bind, done, again, sheet };
})(window.TL = window.TL || {});
