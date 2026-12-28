/* Solve: one box for any question, typed or as a photo. Termline's own exact solver (js/solve-maths.js, js/solve-science.js)
   goes first because it cannot slip on arithmetic. Anything it does not know goes to the tutor that is part of the app
   (js/ownai.js): free, no limits, on this device. Claude is an extra the student can switch on for the hard ones.
   The student sees the idea first and opens the steps one at a time, then tries a similar question. */
(function (TL) {
  const esc = TL.esc, KEY = 'termline.solved', SYMS = ['²', '³', '√', '÷', '×', 'π', '°', 'Ω', '→', '⁻¹'];
  let cur = null, draft = { text: '', image: '' }, past = [], run_ = 0;
  try { past = (JSON.parse(localStorage.getItem(KEY)) || []).filter(p => p && typeof p.q === 'string').slice(0, 12); } catch (e) { /* none yet */ }
  const here = () => TL.current() === 'solve', draw = () => { if (here()) TL.refresh(); };
  const keep = (q, a) => { past = [{ q: q.slice(0, 400), a: String(a).slice(0, 160) }].concat(past.filter(p => p.q !== q)).slice(0, 12); try { localStorage.setItem(KEY, JSON.stringify(past)); } catch (e) { /* this visit only */ } };

  const pretty = (q) => q && String(q).replace(/\^(-?\d+)/g, (a, d) => TL.solver.sup(d)).replace(/(^|\s)-(?=\s?[\d a-z(])/g, '$1−').replace(/ \* /g, ' × ');
  /* Both solvers end up in one shape. */
  const fromExact = (s, text) => ({ by: 'exact', read: s.read || text, topic: s.title || s.topic, idea: s.steps[0] ? s.steps[0].t + '.' : '', steps: s.steps, answer: s.answer, check: s.check ? (s.check.t ? s.check.t + ': ' : '') + s.check.m : '', trap: '', graph: s.graph, next: pretty(TL.solver.again(text)), nextAnswer: '' });
  const fromClaude = (d) => ({ by: 'claude', read: d.read || '', topic: [d.subject, d.topic].filter(Boolean).join(': '), idea: d.idea || '', steps: (d.steps || []).filter(s => s && (s.do || s.work)).map(s => ({ t: s.do || '', m: s.work || '', why: s.why || '' })), answer: d.answer || '', check: d.check || '', trap: d.trap || '', next: d.next || '', nextAnswer: d.nextAnswer || '', checked: d.checked });

  async function go(text, image, wrong) {
    text = String(text || '').trim(); if (!text && !image) { TL.toast('Type a question or add a photo first'); return; }
    const me = ++run_, mine = () => run_ === me; let miss = null;
    cur = { text, image, sol: null, busy: true, note: '', shown: 0, open: false, chat: [], tried: null }; draft = { text: '', image: '' };
    if (location.hash !== '#solve') location.hash = '#solve';
    if (!image && !wrong) { const s = TL.solver.run(text); if (!s.miss) { cur.sol = fromExact(s, text); cur.busy = false; keep(text, s.answer); draw(); toTop(); return; } miss = s; }
    const online = !!(TL.claude && TL.claude.ready()); // only when the student has switched Claude on
    draw(); toTop();
    const finish = TL.job(image && !online ? 'Reading your photo' : 'Solving your question');
    try {
      if (online) {
        let last = 0;
        const d = await TL.claude.ask('solve', Object.assign({ text }, image && { image }, wrong && { wrong }), {
          onText: (x) => { if (!mine() || Date.now() - last < 160) return; last = Date.now(); const p = TL.claude.partial(x); if (p && p.ok !== false) { cur.live = fromClaude(p); live(); } },
          onStep: (s) => { if (!mine()) return; cur.note = s === 'again' ? 'The two tries did not match. Working it out a third time' : 'Working it out a second time, to be sure'; live(); } }).catch((e) => { if (e.why === 'stopped' || image || !TL.brain.ready()) throw e; return null; });
        if (!mine()) return finish('');
        if (d && !d.ok) cur.fail = d.read || 'That does not look like a school question.';
        else if (d) {
          cur.sol = fromClaude(d); const x = TL.solver.run(cur.sol.read); // the exact solver has the last word on anything it knows
          if (!x.miss && x.values && x.values.length) { const agree = TL.solver.matches(x, cur.sol.answer); if (agree) cur.sol.checked = 'exact'; else cur.sol = Object.assign(fromExact(x, cur.sol.read), { read: cur.sol.read }); }
          keep(image ? cur.sol.read : text, cur.sol.answer);
        }
      } else if (image) { // read on this device, then handed back to check: a misread number would spoil the answer
        const r = await TL.scan.ocr(blobOf(image), () => {}); if (!mine()) return finish('');
        if (r.text.replace(/\W/g, '').length < 4 || r.confidence < 35) cur.fail = 'The photo was too hard to read on this device. Try a closer, brighter one, type the question, or let Claude look at it.';
        else { cur = null; draft = { text: (text ? text + '\n' : '') + r.text.slice(0, 1500), image: '', read: true }; finish(here() ? '' : 'Your photo is read'); draw(); return; }
      }
      if (!cur.sol && !cur.fail) {
        const r = await TL.own.solve(text, { stopped: () => !mine() || cur.quit, onLive: (p) => { if (mine()) { cur.live = p; live(); } }, onStep: (k) => { if (mine()) { cur.note = NOTES[k]; live(); } } }); if (!mine()) return finish('');
        if (r) { cur.sol = r; keep(text, r.answer); }
        else cur.fail = (miss && !miss.words ? miss.miss + ' ' : 'Termline\'s solver does not know this one. ') + (TL.brain && TL.brain.supported() ? 'The study brain can try it. Turn it on in You, then Settings.' : 'This device cannot run the study brain' + (TL.claude && !TL.claude.off ? ', but Claude can help.' : '. Try asking it in fewer words, with all the numbers and units.'));
      }
    } catch (e) { if (mine()) { if (e.why === 'stopped') { cur = null; draft = { text, image }; } else cur.fail = e.message; } }
    if (mine() && cur) cur.busy = false; finish(here() || !cur || !cur.sol ? '' : 'Your question is solved'); draw();
  }
  const NOTES = { line: 'Checking the sums another way', slip: 'Found a slip. Working it out again', again: 'The two answers did not match. Working it out again' };
  const blobOf = (url) => { const [h, b] = url.split(','), bin = atob(b); return new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: /:(.*?);/.exec(h)[1] }); };
  const toTop = () => { if (here()) scrollTo(0, 0); };

  /* ---------- Drawing ---------- */
  const SURE = { exact: ['Worked out exactly', 'Termline\'s own solver did this one, with no guessing.', 1], both: ['Checked by the exact solver', 'Claude and Termline\'s own solver got the same answer.', 1],
    twice: ['Checked twice', 'Claude worked it out twice and got the same answer.', 1], ways: ['Two tries agreed', 'The study brain got the same answer twice. It is a small AI and can misread a question, so check that the steps make sense.'], sure: ['From Termline\'s own notes', 'This answer is written in the app, not made up on the spot.', 1],
    near: ['The closest answer in Termline\'s notes', 'It may not be exactly what you asked, so read the question it answers first.'],
    settled: ['Settled by another try', 'The first tries did not match, so another one decided. Check this one with your teacher.'], unsure: ['Not sure about this one', 'The tries gave different answers. Use the steps for ideas, and check with your teacher.'],
    helped: ['Written by the study brain', 'It used Termline\'s own notes on this topic, but it is a small AI and can still be wrong.'], brain: ['Not checked', 'The study brain wrote this. It is a small AI and can be wrong.'], '': ['Not double-checked', 'There was no time for a second try, so check this one yourself.'] };
  const sure = (s) => { const [a, b, good] = SURE[s.by === 'exact' ? 'exact' : s.by === 'claude' && s.checked === 'exact' ? 'both' : SURE[s.checked] && s.checked ? s.checked : s.by === 'brain' ? 'brain' : '']; return '<p class="sSure ' + (good ? 'good' : 'warn') + '">' + TL.icon(good ? 'check' : 'info') + '<span><b>' + a + '.</b> ' + b + '</span></p>'; };
  function plot(g) { // the curve of y = ax² + bx + c, with its roots marked
    const { a, b, c } = g, f = (x) => a * x * x + b * x + c, h = a ? -b / (2 * a) : 0, D = b * b - 4 * a * c, roots = a ? (D >= 0 ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)] : []) : b ? [-c / b] : [];
    const far = Math.max(2, ...roots.map(r => Math.abs(r - h)), a ? 0 : Math.abs(h)) * 1.5, x0 = Math.min(h - far, a ? h - far : -far), x1 = Math.max(h + far, a ? h + far : far), ys = [f(x0), f(x1), f(h), 0]; let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo || 2) * .1; lo -= pad; hi += pad;
    const X = (x) => 20 + (x - x0) / (x1 - x0) * 320, Y = (y) => 200 - (y - lo) / (hi - lo) * 180, pts = Array.from({ length: 61 }, (_, i) => { const x = x0 + (x1 - x0) * i / 60; return X(x).toFixed(1) + ' ' + Y(f(x)).toFixed(1); }), n = (v) => TL.solver.sig(v);
    return '<figure class="sPlot"><svg viewBox="0 0 360 220" role="img" aria-label="Graph, crossing the y-axis at ' + n(c) + (roots.length ? ' and the x-axis at ' + [...new Set(roots.map(n))].join(' and ') : '') + '"><path class="ax" d="M12 ' + Y(0) + 'H348' + (x0 < 0 && x1 > 0 ? 'M' + X(0) + ' 12V208' : '') + '"/><path class="cv" pathLength="1" d="M' + pts.join('L') + '"/>' + [...new Set(roots.map(r => +r.toFixed(6)))].map(r => '<circle cx="' + X(r) + '" cy="' + Y(0) + '" r="5"/><text x="' + X(r) + '" y="' + (Y(0) + (Y(0) > 190 ? -10 : 20)) + '" text-anchor="middle">' + n(r) + '</text>').join('') + (x0 < 0 && x1 > 0 ? '<circle cx="' + X(0) + '" cy="' + Y(c) + '" r="4"/>' : '') + '</svg></figure>';
  }
  const stepHTML = (s, i, isNew) => '<li class="' + (isNew ? 'new' : '') + '"><span class="sN num">' + (i + 1) + '</span><div><h3>' + esc(s.t) + '</h3>' + (s.m ? '<p class="sWork">' + esc(s.m) + '</p>' : '') + (s.why ? '<details><summary>Why?</summary><p>' + esc(s.why) + '</p></details>' : '') + '</div></li>';

  function liveHTML() {
    const p = cur.live;
    return '<div class="sBusy">' + TL.trainLoad(cur.note || (p ? 'Working it out' : cur.image ? 'Reading your photo' : 'Reading your question')) + '</div>' + (p && p.idea && p.steps.length ? '<div class="sIdea"><b>Start here</b><p>' + esc(p.idea) + '</p></div>' : '') + (p && p.steps.length ? '<p class="t2 sm">' + p.steps.length + ' step' + (p.steps.length > 1 ? 's' : '') + ' written so far</p>' : '');
  }
  const live = () => { const n = here() && document.getElementById('sLive'); if (n) n.innerHTML = liveHTML(); };

  function answerHTML() {
    const c = cur, s = c.sol, q = '<div class="sQ">' + (c.image ? '<img src="' + c.image + '" alt="Your photo">' : '') + '<div><p class="sRead">' + esc(s ? s.read : c.text || 'Your photo') + '</p>' + (s ? '<button class="linkBtn" id="sEdit">' + (c.image ? 'Not what it says? Fix it' : 'Change the question') + '</button>' : '') + '</div></div>';
    if (c.busy) return '<section class="sCard">' + q + '<div id="sLive" aria-live="polite">' + liveHTML() + '</div><div class="row"><button id="sStop">Stop</button></div></section>';
    if (c.fail) return '<section class="sCard">' + q + '<div class="sFail">' + TL.kapiPic('no') + '<div><b>No answer for this one yet</b><p>' + esc(c.fail) + '</p><div class="row"><button class="sig" id="sEdit2">Change the question</button>' + (TL.claude && !TL.claude.off && !TL.claude.allowed() ? '<button id="sClaude">Ask Claude</button>' : '<button id="sAgain">Try again</button>') + '</div></div></div></section>';
    const n = s.steps.length, all = c.shown >= n, t = c.tried;
    return '<section class="sCard"><div class="sHead">' + (s.topic ? '<p class="qKind">' + esc(s.topic) + '</p>' : '') + '<button class="sm" id="sNew">' + TL.icon('plus') + 'New question</button></div>' + q +
      (s.idea && !c.shown && !c.open ? '<div class="sIdea">' + TL.kapiPic('idle') + '<div><b>Start here</b><p>' + esc(s.idea) + '</p></div></div>' : '') +
      '<ol class="sSteps" aria-live="polite">' + s.steps.slice(0, c.shown).map((x, i) => stepHTML(x, i, i >= (c.from || 0))).join('') + '</ol>' +
      (c.open ? '<div class="sAnswer"><span>Answer</span><b>' + esc(s.answer) + '</b></div>' + sure(s) + (s.graph ? plot(s.graph) : '') + (s.check ? '<p class="sCheck"><b>Check it yourself.</b> ' + esc(s.check) + '</p>' : '') + (s.trap ? '<p class="sCheck"><b>Common slip.</b> ' + esc(s.trap) + '</p>' : '') : '') +
      '<div class="sNav">' + (!all ? '<button class="sig" id="sStep">' + (c.shown ? 'Next step' : 'Show the first step') + '</button><button id="sAll">Show everything</button>' : !c.open ? '<button class="sig" id="sAll">Show the answer</button>' : '<button id="sCard">' + TL.icon('cards') + 'Save as a card</button>' + (s.by === 'claude' && TL.claude.ready() && !c.redo ? '<button id="sWrong">This looks wrong</button>' : (s.by === 'brain' || s.checked === 'near') && TL.claude && !TL.claude.resting() ? '<button id="sClaude">Ask Claude too</button>' : '') + '<button id="sCopy">' + TL.icon('copy') + 'Copy</button>') + (!all ? '<span class="t2 sm num">' + c.shown + ' of ' + n + '</span>' : '') + '</div></section>' +
      (c.open && s.next ? '<section class="sCard sTry"><h2>Now you try one</h2><p class="sRead">' + esc(s.next) + '</p>' + (t && t.done ? '<div class="qSay ' + (t.ok ? 'ok' : 'no') + '">' + TL.kapiPic(t.ok ? 'yes' : 'no') + '<div><b>' + (t.ok ? 'Right. You have got this.' : 'Not quite.') + '</b>' + (t.ok ? '' : '<p>The answer is <strong>' + esc(t.answer) + '</strong>.</p>') + '<div class="row"><button class="sm" id="sSee">See it worked out</button>' + (s.by === 'exact' ? '<button class="sm sig" id="sMore">Another one</button>' : '') + '</div></div></div>'
        : t && t.self ? '<div class="qSay ok"><div><b>Compare yours</b><p>' + esc(t.answer) + '</p><div class="row"><button class="sm" data-self="1">I got it</button><button class="sm" data-self="">I missed it</button></div></div></div>'
        : '<form class="sTryForm" id="sTryForm"><input id="sSaid" autocomplete="off" placeholder="Your answer" aria-label="Your answer"><button class="sig">Check</button></form>') + '</section>' : '') +
      (c.open && TL.ai.ready() ? '<section class="sCard sChat"><h2>Still not clear?</h2>' + (c.chat.length ? '<div class="sTalk" aria-live="polite">' + c.chat.map(m => '<p class="' + (m.me ? 'me' : '') + '">' + esc(m.text) + '</p>').join('') + '</div>' : '') + '<form id="sAsk"><input id="sMsg" autocomplete="off" maxlength="500" placeholder="Ask about any step" aria-label="Ask about this answer"' + (c.asking ? ' disabled' : '') + '><button' + (c.asking ? ' disabled' : '') + '>Ask</button></form></section>' : '');
  }

  /* The box itself. It also sits at the top of the Study page. */
  function boxHTML(big) {
    return '<form class="sBox' + (big ? ' big' : '') + '" id="sForm">' + (big ? '' : '<div class="sBoxTop"><div><h2>Stuck on a question?</h2><p>Maths, science or anything from school. Type it, or snap a photo.</p></div>' + TL.kapiPic('idle') + '</div>') +
      (draft.read ? '<p class="sReadNote" role="status">' + TL.icon('camera') + 'Here is what your photo says. Fix anything that looks wrong, then press Solve it.</p>' : '') + '<div class="sField">' + (draft.image ? '<div class="sThumb"><img src="' + draft.image + '" alt="The photo you added"><button type="button" id="sNoPic" aria-label="Remove the photo">' + TL.icon('x') + '</button></div>' : '') + '<textarea id="sText" rows="' + (draft.read ? 6 : big ? 4 : 2) + '" maxlength="3000" aria-label="Your question" placeholder="' + (draft.image ? 'Add anything Kapi should know, such as which part you are stuck on' : 'For example: solve x² − 5x + 6 = 0') + '">' + esc(draft.text) + '</textarea></div>' +
      (big ? '<div class="sSyms" role="group" aria-label="Maths symbols">' + SYMS.map(x => '<button type="button" data-sym="' + x + '">' + x + '</button>').join('') + '</div>' : '') +
      '<div class="sGo"><label class="btn">' + TL.icon('camera') + 'Photo<input type="file" accept="image/*" class="sr" id="sPic"></label><button class="sig">' + 'Solve it</button></div></form>';
  }
  function bindBox(el) {
    const f = el.querySelector('#sForm'), ta = el.querySelector('#sText'); if (!f) return;
    const again = () => TL.refresh(), pic = async (file) => { if (!file || !/^image\//.test(file.type)) return; draft.text = ta.value; try { draft.image = await TL.claude.photo(file); again(); } catch (e) { TL.toast(e.message); } };
    ta.addEventListener('input', () => { draft.text = ta.value; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); f.requestSubmit(); } });
    ta.addEventListener('paste', (e) => { const x = [...(e.clipboardData ? e.clipboardData.files : [])].find(y => /^image\//.test(y.type)); if (x) { e.preventDefault(); pic(x); } });
    f.addEventListener('dragover', (e) => { e.preventDefault(); f.classList.add('drop'); }); f.addEventListener('dragleave', () => f.classList.remove('drop')); f.addEventListener('drop', (e) => { e.preventDefault(); f.classList.remove('drop'); pic(e.dataTransfer.files[0]); });
    f.querySelectorAll('[data-sym]').forEach(b => b.addEventListener('click', () => { ta.setRangeText(b.dataset.sym, ta.selectionStart, ta.selectionEnd, 'end'); draft.text = ta.value; ta.focus(); }));
    f.querySelector('#sPic').addEventListener('change', (e) => pic(e.target.files[0]));
    const no = f.querySelector('#sNoPic'); if (no) no.addEventListener('click', () => { draft.image = ''; again(); });
    f.addEventListener('submit', (e) => { e.preventDefault(); go(ta.value, draft.image); });
  }

  const TRY = [['Maths', 'Solve x² − 5x + 6 = 0'], ['Physics', 'A 2 kg trolley is pushed with a force of 10 N. Find its acceleration.'], ['Chemistry', 'Balance C3H8 + O2 → CO2 + H2O'], ['Biology', 'Why do red blood cells have no nucleus?']];
  function render(el) {
    el.innerHTML = '<div class="head"><div><h1 id="h-solve">Solve</h1><p>Type a question or snap a photo. You get the idea first, then each step when you want it.</p></div></div><div class="solve">' + (cur ? answerHTML() :
      '<section class="sCard">' + boxHTML(true) + '<p class="xs mut sNote">' + esc((TL.claude && TL.claude.note()) || 'Worked out on this device: free, with no limit, and nothing is sent anywhere.') + '</p></section>' +
      (past.length ? '<section class="sPast"><h2 class="ph">Solved before</h2><ul>' + past.map((p, i) => '<li><button data-past="' + i + '"><span>' + esc(p.q) + '</span><b>' + esc(p.a) + '</b></button></li>').join('') + '</ul><button class="linkBtn t2" id="sForget">Clear this list</button></section>'
        : '<section class="sPast"><h2 class="ph">Try one of these</h2><ul>' + TRY.map(([k, q]) => '<li><button data-q="' + esc(q) + '"><span>' + esc(q) + '</span><b>' + k + '</b></button></li>').join('') + '</ul></section>')) + '</div>';
    bindBox(el); if (!cur) { el.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => go(b.dataset.q))); el.querySelectorAll('[data-past]').forEach(b => b.addEventListener('click', () => go(past[+b.dataset.past].q))); }
    const on = (s, f) => { const n = el.querySelector(s); if (n) n.addEventListener('click', f); }, s = cur && cur.sol, again = () => render(el);
    on('#sForget', () => { past = []; try { localStorage.removeItem(KEY); } catch (e) { /* gone anyway */ } again(); });
    const back = () => { draft = { text: s ? s.read : cur.text, image: '' }; run_++; cur = null; again(); const t = el.querySelector('#sText'); if (t) t.focus(); };
    on('#sEdit', back); on('#sEdit2', back); on('#sNew', () => { run_++; cur = null; again(); scrollTo(0, 0); }); on('#sStop', () => { cur.quit = true; TL.ai.stop(); }); on('#sAgain', () => go(cur.text, cur.image)); on('#sClaude', async () => { if (await TL.claude.consent()) go(cur.text, cur.image); });
    on('#sStep', () => { cur.from = cur.shown; cur.shown++; if (cur.shown >= s.steps.length) cur.open = true; again(); const l = el.querySelector('.sSteps li:last-child'); if (l) l.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    on('#sAll', () => { cur.from = cur.shown; cur.shown = s.steps.length; cur.open = true; again(); });
    on('#sWrong', () => { const c = cur; go(c.sol.read || c.text, c.image, c.sol.answer).then(() => { if (cur) cur.redo = true; }); });
    on('#sCopy', async () => { try { await navigator.clipboard.writeText(s.read + '\n\n' + s.steps.map((x, i) => (i + 1) + '. ' + x.t + '\n' + x.m).join('\n') + '\n\nAnswer: ' + s.answer); TL.toast('Copied'); } catch (e) { TL.toast('Could not copy'); } });
    on('#sCard', (e) => { let d = TL.S.decks.find(x => x.fromSolve); if (!d) { d = { id: TL.uid(), name: 'Questions I solved', subjectId: null, fromSolve: true }; TL.S.decks.push(d); } if (!TL.S.cards.some(c => c.deckId === d.id && c.front === s.read)) TL.S.cards.push({ id: TL.uid(), deckId: d.id, front: s.read, back: s.answer + (s.idea ? '. ' + s.idea : ''), src: null, sched: TL.logic.newCard() }); TL.save(); e.currentTarget.disabled = true; TL.toast('Saved in Cards, in "Questions I solved"'); });
    const tf = el.querySelector('#sTryForm'); if (tf) tf.addEventListener('submit', (e) => { e.preventDefault(); const said = el.querySelector('#sSaid').value.trim(); if (!said) return; const x = TL.solver.run(s.next);
      if (!x.miss && x.answer) cur.tried = { done: true, ok: TL.solver.matches(x, said), answer: x.answer };
      else { const nums = (String(s.nextAnswer).replace(/(\d),(?=\d{3})/g, '$1').match(/-?\d+(?:\.\d+)?/g) || []).map(Number); cur.tried = nums.length === 1 ? { done: true, ok: TL.solver.matches({ values: nums, answer: s.nextAnswer }, said), answer: s.nextAnswer } : { self: true, answer: s.nextAnswer }; }
      again(); if (cur.tried.ok) cheer(el); });
    const cheer = (r) => { if (TL.fx) TL.fx.burst(r.querySelector('.sTry .kp'), 18); };
    el.querySelectorAll('[data-self]').forEach(b => b.addEventListener('click', () => { cur.tried = { done: true, ok: !!b.dataset.self, answer: s.nextAnswer }; again(); if (cur.tried.ok) cheer(el); }));
    on('#sSee', () => go(s.next)); on('#sMore', () => { const n = TL.solver.again(s.next); cur.tried = null; if (n) s.next = pretty(n); again(); });
    const af = el.querySelector('#sAsk'); if (af) af.addEventListener('submit', async (e) => { e.preventDefault(); const text = el.querySelector('#sMsg').value.trim(); if (!text) return; const c = cur, said = c.chat.slice(); c.chat.push({ me: true, text }, { text: 'Thinking' }); c.asking = true; again(); const bot = c.chat[c.chat.length - 1];
      const about = s.read + '\n' + s.steps.map(x => x.t + ': ' + x.m).join('\n') + '\nAnswer: ' + s.answer, show = (x) => { bot.text = x; const n = here() && cur === c && document.querySelector('.sTalk p:last-child'); if (n) n.textContent = x; };
      try { bot.text = TL.claude.ready() ? await TL.claude.ask('chat', { about, said, text }, { onText: show }) : await TL.ai.ask(TL.ai.TEACHER + 'Answer the student\'s question about this worked answer in under 100 words.\n' + about, text, { onText: show }); } catch (err) { bot.text = err.message; }
      c.asking = false; if (cur === c) { draw(); const i = here() && document.getElementById('sMsg'); if (i) i.focus({ preventScroll: true }); } });
  }
  TL.solve = { go, boxHTML, bindBox };
  TL.addRoom('solve', 'Solve', 'study', 'study', ['solve', 'Solve', 'Signal lamp', '#b4552d']);
  TL.rooms.solve = { render };
})(window.TL = window.TL || {});
