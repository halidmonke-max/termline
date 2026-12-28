/* Notes: your own material in one place. Ask it questions and keep asking, turn it into study notes, pull out key terms.
   Every answer carries numbered passages. The study brain writes the answers when it is on (word by word);
   when it is off, Termline picks the sentences that answer best. See js/tutor.js. */
(function (TL) {
  const L = TL.logic, esc = TL.esc;
  let off = new Set(), busy = false, adding = false, allNotes = false;
  let thread = []; // the conversation: {id, q, how, hits, answer, by, error, live, quiz}
  let turnId = 0;
  let fmt = 'briefing', withClaude = true, openId = null, editing = false, making = false;
  const openNote = () => TL.S.notes.find(n => n.id === openId) || null;

  const active = () => TL.S.sources.filter(s => !off.has(s.id));

  function highlight(text, q) {
    const terms = new Set(L.tokens(q));
    return esc(text).replace(/[A-Za-z0-9À-ɏ]+/g, w => {
      const t = L.tokens(w)[0];
      return t && terms.has(t) ? '<mark>' + w + '</mark>' : w;
    });
  }
  function withCites(text, n, id) {
    return esc(text).split(/\n{2,}/).map(p => '<p>' + p.replace(/\s*\[(\d+)\](?=([.,;:!?)]?))/g, (m, k, end) => +k >= 1 && +k <= n ? '&nbsp;<button class="cite" data-cite="' + id + '-' + k + '" aria-label="Show passage ' + k + '">' + k + '</button>' + (end ? '&#8288;' : '') : '').replace(/\n/g, '<br>') /* a number with no passage behind it is dropped, and the full stop stays on the line */ + '</p>').join('');
  }

  const KIND = { pdf: 'PDF', docx: 'Word', pptx: 'Slides', image: 'Image', text: 'Text', web: 'Web' };
  let reading = []; // file names being read right now
  function subjSelect(name, val) {
    return '<select name="' + name + '" aria-label="Subject for these notes"><option value="">No subject</option>' + TL.S.subjects.map(s => '<option value="' + esc(s.id) + '"' + (val === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select>';
  }
  function sourcesHTML() {
    const items = TL.S.sources.map(s => {
      const sub = s.subjectId && TL.subject(s.subjectId);
      return '<div class="srcItem"><input type="checkbox" data-src="' + esc(s.id) + '" ' + (off.has(s.id) ? '' : 'checked') + ' aria-label="Use ' + esc(s.title) + '">' +
        '<div class="grow"><b>' + esc(s.title) + '</b><span class="xs mut num">' + KIND[s.kind || 'text'] + ', ' + s.text.split(/\s+/).length + ' words' + (sub ? ', ' + esc(sub.name) : '') + '</span></div>' +
        '<button class="icon ghost" data-rm="' + esc(s.id) + '" aria-label="Remove ' + esc(s.title) + '">' + TL.icon('trash') + '</button></div>';
    }).join('');
    return '<section class="panel" id="dropZone" aria-labelledby="h-src"><h2 class="ph" id="h-src">Your material</h2>' +
      '<label class="drop" tabindex="0">' + TL.icon('attach') + '<span><b>Add files</b><small>PDF, Word, slides, text or images. You can drop them here.</small></span>' +
      '<input type="file" multiple accept="' + TL.files.ACCEPT + '" id="srcFiles" class="sr"></label>' +
      '<div class="srcBtns"><button id="scanSrc">' + TL.icon('camera') + 'Scan a page</button><button id="addSrcBtn" aria-expanded="' + (adding || !TL.S.sources.length) + '">' + TL.icon('edit') + 'Paste text</button></div>' +
      (reading.length ? '<p class="sm t2" style="margin:8px 0" aria-live="polite">Reading ' + esc(reading.join(', ')) + '</p>' : '') +
      (adding || !TL.S.sources.length ? '<form id="addSrc" class="addSrc"><input name="t" placeholder="Title, for example Week 3 lecture" maxlength="80" required aria-label="Title">' +
        '<textarea name="x" placeholder="Paste notes, a reading or a transcript" required aria-label="Text"></textarea>' + subjSelect('sub', '') +
        '<button class="pri">Save</button></form>' : '') +
      (items ? '<p class="xs mut srcHint">Ticked ones are used for answers and notes.</p>' + items : '') + '</section>';
  }
  function savedHTML() {
    const all = TL.S.notes.slice().sort((a, b) => b.created - a.created), shown = allNotes ? all : all.slice(0, 5);
    if (!all.length) return '';
    return '<section class="panel" aria-labelledby="h-saved"><h2 class="ph" id="h-saved">Saved notes</h2>' + shown.map(n =>
      '<button class="noteRow" data-note="' + esc(n.id) + '" aria-current="' + (n.id === openId) + '">' + TL.icon('sources') + '<span><b>' + esc(n.title) + '</b><small>' +
      esc(TL.fmtDate(n.created, { day: 'numeric', month: 'short' })) + (n.by === 'claude' ? ', by the study brain' : '') + '</small></span></button>').join('') +
      (all.length > 5 ? '<button class="ghost sm" id="moreNotes">' + (allNotes ? 'Show fewer' : 'Show all ' + all.length) + '</button>' : '') + '</section>';
  }
  async function attach(el, files) {
    for (const file of files) {
      reading.push(file.name); render(el);
      try {
        const got = await TL.files.read(file);
        TL.S.sources.push({ id: TL.uid(), title: got.title, text: got.text, added: Date.now(), kind: got.kind, file: got.file, subjectId: null });
        TL.save(); TL.toast('Added ' + got.title + (got.cut ? '. It was long, so only the first part was kept' : ''));
      } catch (err) { TL.toast(file.name + ': ' + err.message); }
      reading = reading.filter(n => n !== file.name);
      if (TL.current() === 'sources') render(el);
    }
  }

  function midHTML() {
    const n = openNote();
    if (n) {
      return '<div class="stack nbMain" style="gap:12px"><div class="row" style="justify-content:space-between">' +
        '<button class="ghost sm" id="closeNote">Back</button><div class="row">' +
        (editing ? '<button class="pri sm" id="saveNote">Save changes</button><button class="sm" id="cancelEdit">Cancel</button>'
          : '<button class="sm" id="editNote">' + TL.icon('edit') + 'Edit</button><button class="sm" id="copyNote">' + TL.icon('copy') + 'Copy</button>' +
            '<button class="sm" id="dlNote">Download .md</button>' +
            (n.md != null ? '' : '<button class="sm" id="cardsNote">' + TL.icon('cards') + 'Make cards</button>') + // cards come from the generated structure, not edited text

            '<button class="icon ghost" id="delNote" aria-label="Delete note">' + TL.icon('trash') + '</button>') +
        '</div></div>' + TL.notes.pageHTML(n, editing) + '</div>';
    }
    return '<div class="stack nbMain">' + askHTML() + makeHTML() + termsHTML() + '</div>';
  }

  const HOWS = { simpler: 'Say it more simply', example: 'Give me an example', deeper: 'Go deeper' };
  function answerHTML(t) {
    if (t.live && !t.answer) return '<p class="thinking" role="status"><i></i><i></i><i></i><span>' + (TL.brain && TL.brain.state.phase !== 'ready' ? 'Waking the study brain' : 'Reading your notes') + '</span></p>';
    return withCites(t.answer, t.hits.length, t.id);
  }
  function quizHTML(t) {
    if (!t.quiz) return '';
    if (!t.quiz.length) return '<p class="sm t2">There is not enough here for a quick check. A longer page gives better questions.</p>';
    const done = t.quiz.filter(x => x.pick != null).length, right = t.quiz.filter(x => x.pick === x.answer).length;
    return '<div class="miniQuiz">' + t.quiz.map((x, i) => '<div class="mq"><p>' + esc(x.prompt) + '</p><div class="opts">' + x.options.map((o, j) =>
      '<button data-mq="' + t.id + ':' + i + ':' + j + '"' + (x.pick != null ? ' disabled' : '') + ' class="' + (x.pick == null ? '' : o === x.answer ? 'ok' : o === x.pick ? 'no' : '') + '">' + esc(o) + '</button>').join('') + '</div>' +
      (x.pick != null ? '<p class="sm t2">' + esc(x.pick === x.answer ? 'Right. ' : 'Not quite. ') + esc(/^Your notes say this/.test(x.explain) ? 'Your notes say exactly this.' : x.pick !== x.answer && !x.explain.toLowerCase().includes(x.answer.toLowerCase()) ? 'It is ' + x.answer + '. ' + x.explain : x.explain) + '</p>' : '') + '</div>').join('') +
      (done === t.quiz.length ? '<p class="mqEnd">' + right + ' of ' + t.quiz.length + ' right' + (right === t.quiz.length ? '. You have got this one.' : '. Read the passages once more, then try again.') + '</p>' : '') + '</div>';
  }
  function turnHTML(t, i) {
    const isLast = i === thread.length - 1, brain = TL.ai.ready();
    const acts = t.live ? '<button class="sm" id="stopAns">Stop</button>' : t.answer ?
      (isLast && brain ? Object.keys(HOWS).map(k => '<button class="sm" data-how="' + k + '">' + HOWS[k] + '</button>').join('') : '') +
      (t.quiz ? '' : '<button class="sm" data-quiz="' + t.id + '">Quiz me on this</button>') +
      '<button class="sm" data-keep="' + t.id + '"' + (t.kept ? ' disabled' : '') + '>' + TL.icon('cards') + (t.kept ? 'Saved as a card' : 'Save as a card') + '</button>' : '';
    const passages = t.hits.map((h, k) => '<div class="passage" id="p' + t.id + '-' + (k + 1) + '"><div class="from"><span class="cite" aria-hidden="true">' + (k + 1) + '</span>' + esc(h.title) + '</div><div class="sm">' + highlight(h.chunk, t.q) + '</div></div>').join('');
    return '<li class="turn"><p class="turnQ">' + esc(t.how ? HOWS[t.how] : t.q) + '</p>' +
      (t.hits.length ? '<div class="answer" id="ans' + t.id + '" aria-live="' + (t.live ? 'off' : 'polite') + '">' + (t.live || t.answer ? answerHTML(t) : '<p>Your notes do not answer this directly. This is the closest part.</p>') + '</div>' +
          (t.error ? '<div class="note">' + TL.icon('info') + '<span>' + esc(t.error) + '</span></div>' : '') +
          (acts ? '<div class="row turnActs">' + acts + '</div>' : '') + quizHTML(t) +
          (t.live ? '' : '<details class="passages"' + (t.open || !t.answer ? ' open' : '') + ' data-turn="' + t.id + '"><summary>' + (t.answer ? 'Where this comes from' : 'Where your notes cover this') + ' (' + t.hits.length + ')</summary>' + passages + '</details>')
        : '<div class="answer"><p>Your notes do not mention this. Try other words, or add a page that covers it.</p></div>') + '</li>';
  }
  function askHTML() {
    const on = active(), ideas = thread.length ? [] : TL.tutor.suggest(on, 5);
    return '<section class="panel askPanel" aria-labelledby="h-ask"><div class="panelH"><h2 class="ph" id="h-ask">Ask your notes</h2>' + (thread.length && !busy ? '<button class="ghost sm" id="newAsk">Start over</button>' : '') + '</div>' +
      (thread.length ? '<ol class="thread">' + thread.map(turnHTML).join('') + '</ol>'
        : '<p class="t2 askLead">' + (on.length ? (TL.ai.ready() ? 'Ask anything. The study brain answers from your material, shows where each point comes from, and you can keep asking.' : 'Ask anything. Termline finds the sentences that answer it and shows where they come from.')
          : 'Add a page, a PDF or some text first, and your answers will come from it.') + '</p>' +
          (ideas.length ? '<div class="ideas" role="group" aria-label="Questions to try">' + ideas.map(x => '<button data-idea="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>' : '')) +
      '<form id="ask" class="askBar"><input name="q" placeholder="' + (thread.length ? 'Ask a follow-up' : 'What do you want to understand?') + '" autocomplete="off" maxlength="300" aria-labelledby="h-ask"' + (on.length ? '' : ' disabled') + '><button class="sig"' + (busy || !on.length ? ' disabled' : '') + '>Ask</button></form></section>';
  }

  function makeHTML() {
    const nActive = active().length, name = (TL.notes.FORMATS.find(f => f[0] === fmt) || [])[1] || 'notes';
    return '<section class="panel" aria-labelledby="h-make"><div class="panelH"><h2 class="ph" id="h-make">Turn it into notes</h2><span class="sm t2">From ' + nActive + ' ticked</span></div>' +
      '<div class="formats" role="group" aria-label="Note format">' + TL.notes.FORMATS.map(([k, l, d]) => '<button data-fmt="' + k + '" aria-pressed="' + (fmt === k) + '">' + l + '<small>' + d + '</small></button>').join('') + '</div>' +
      '<div class="row makeRow">' + (TL.ai.ready() ? '<label class="row sm t2 grow" style="gap:8px"><input type="checkbox" id="withClaude"' + (withClaude ? ' checked' : '') + '>Write it with the study brain</label>' : '') +
      '<button class="sig" id="makeNote"' + (making || !nActive ? ' disabled' : '') + '>' + (making ? 'Writing your notes' : 'Make ' + esc(name.toLowerCase())) + '</button></div>' + (making ? TL.trainLoad('Reading your material and writing your notes') : '') + '</section>';
  }
  function termsHTML() {
    const terms = L.keyTerms(active().map(s => s.text).join(' '), 12);
    if (!terms.length) return '';
    return '<section class="panel" aria-labelledby="h-terms"><div class="panelH"><h2 class="ph" id="h-terms">Key terms</h2><div class="row"><button class="sm ghost" id="speak">' + TL.icon('sound') + 'Read aloud</button><button class="sm" id="allCards">' + TL.icon('cards') + 'Make cards from all ' + terms.length + '</button></div></div>' +
      '<dl class="termGrid">' + terms.map((t, i) => '<div class="term"><dt>' + esc(t.term) + '</dt><dd>' + esc(t.definition) + '</dd><button class="sm ghost" data-card="' + i + '" aria-label="Make a card for ' + esc(t.term) + '">' + TL.icon('plus') + 'Card</button></div>').join('') + '</dl></section>';
  }

  function render(el) {
    const typed = el.querySelector('#ask input'), kept = typed && document.activeElement === typed ? typed.value : null; // a redraw never eats what is being typed
    el.innerHTML = '<div class="head"><div><h1 id="h-sources">Notes</h1><p>Your PDFs, slides and pages in one place. Ask them questions, or turn them into notes and cards.</p></div></div>' +
      '<div class="nbGrid' + (TL.S.sources.length ? ' has' : '') + '"><div class="stack nbSide">' + sourcesHTML() + savedHTML() + '</div>' + midHTML() + '</div>';
    bind(el);
    if (kept != null) { const n = el.querySelector('#ask input'); if (n) { n.value = kept; n.focus(); } }
  }

  /* One question, start to finish. how: 'simpler' | 'example' | 'deeper' re-works the answer before it. */
  async function askNow(el, q, how) {
    if (busy) return;
    if (!active().length) { TL.toast('Add or tick something first'); return; }
    const prev = [...thread].reverse().find(t => t.answer) || null;
    const hits = how && prev ? prev.hits : TL.tutor.find(active(), q, prev && prev.q, 6);
    const t = { id: ++turnId, q: how && prev ? prev.q : q, how: how || '', hits, answer: '', by: '', error: '', live: true };
    thread.push(t); if (thread.length > 12) thread.shift();
    const brain = TL.ai.ready() && hits.length;
    if (brain) { busy = true; render(el); toLast(el); }
    try {
      const got = await TL.tutor.answer({ q, hits, prev, how, onText: (txt) => { t.answer = txt; const n = document.getElementById('ans' + t.id); if (n) n.innerHTML = answerHTML(t); } });
      t.answer = got.text; t.by = got.by;
    } catch (err) {
      if (!t.answer) t.answer = TL.tutor.quick(hits, t.q);
      t.error = err.message + '. This answer is made of sentences from your notes.';
    }
    t.live = false; busy = false;
    if (TL.current() === 'sources') { render(el); if (!brain) toLast(el); const n = el.querySelector('#ask input'); if (n && matchMedia('(hover: hover)').matches) n.focus({ preventScroll: true }); }
  }
  function toLast(el) {
    const n = [...el.querySelectorAll('.turn')].pop();
    if (n) n.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }

  function deckForSources() {
    let d = TL.S.decks.find(x => x.fromSources);
    if (!d) { d = { id: TL.uid(), name: 'From my notes', subjectId: null, fromSources: true }; TL.S.decks.push(d); }
    return d;
  }
  function termToCard(t, deckId) {
    const src = active().find(s => s.text.includes(t.sentence.slice(0, 40)));
    return { id: TL.uid(), deckId, front: t.term, back: t.definition, src: src ? src.id : null, sched: L.newCard() };
  }

  function bind(el) {
    const on = (sel, ev, fn) => { const n = el.querySelector(sel); if (n) n.addEventListener(ev, fn); };
    on('#addSrcBtn', 'click', () => { adding = !adding; render(el); });
    on('#addSrc', 'submit', (e) => {
      e.preventDefault();
      const f = e.target;
      TL.S.sources.push({ id: TL.uid(), title: f.t.value.trim(), text: f.x.value.trim(), added: Date.now(), kind: 'text', file: null, subjectId: f.sub.value || null });
      adding = false; TL.save(); render(el);
    });
    on('#scanSrc', 'click', () => TL.scan.open({ onSaved: () => { if (TL.current() === 'sources') render(el); } }));
    on('#srcFiles', 'change', (e) => { const fs = [...e.target.files]; e.target.value = ''; attach(el, fs); });
    const dz = el.querySelector('#dropZone');
    if (dz) {
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
      dz.addEventListener('dragleave', (e) => { if (!dz.contains(e.relatedTarget)) dz.classList.remove('over'); });
      dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); attach(el, [...e.dataTransfer.files]); });
      const lab = dz.querySelector('.drop'); lab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lab.querySelector('input').click(); } });
    }
    el.querySelectorAll('[data-src]').forEach(c => c.addEventListener('change', () => { c.checked ? off.delete(c.dataset.src) : off.add(c.dataset.src); render(el); }));
    el.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      const s = TL.S.sources.find(x => x.id === b.dataset.rm);
      if (!confirm('Remove "' + s.title + '"? Cards made from it stay.')) return;
      TL.S.sources = TL.S.sources.filter(x => x !== s); TL.save(); render(el);
    }));
    on('#ask', 'submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (!q || busy) return; e.target.q.value = ''; e.target.q.blur(); askNow(el, q); });
    el.querySelectorAll('[data-idea]').forEach(b => b.addEventListener('click', () => askNow(el, b.dataset.idea)));
    el.querySelectorAll('[data-how]').forEach(b => b.addEventListener('click', () => askNow(el, '', b.dataset.how)));
    on('#stopAns', 'click', () => { TL.ai.stop(); });
    on('#newAsk', 'click', () => { thread = []; render(el); });
    on('#moreNotes', 'click', () => { allNotes = !allNotes; render(el); });
    const turn = (id) => thread.find(t => t.id === +id);
    el.querySelectorAll('details.passages').forEach(d => d.addEventListener('toggle', () => { const t = turn(d.dataset.turn); if (t) t.open = d.open; }));
    el.querySelectorAll('[data-quiz]').forEach(b => b.addEventListener('click', () => { const t = turn(b.dataset.quiz); if (!t) return; t.quiz = TL.tutor.check(t.hits, TL.S.sources, 3, Date.now() % 1e6); render(el); }));
    el.querySelectorAll('[data-mq]').forEach(b => b.addEventListener('click', () => {
      const [id, i, j] = b.dataset.mq.split(':').map(Number), t = turn(id), x = t && t.quiz[i]; if (!x || x.pick != null) return;
      x.pick = x.options[j]; const y = scrollY; render(el); scrollTo(0, y);
      if (t.quiz.every(z => z.pick != null)) TL.S.tests.push({ id: TL.uid(), created: Date.now(), title: 'Quick check: ' + t.hits[0].title, score: t.quiz.filter(z => z.pick === z.answer).length, total: t.quiz.length, items: t.quiz.map(z => ({ topic: t.hits[0].title, subjectId: (TL.S.sources.find(s => s.id === t.hits[0].sourceId) || {}).subjectId || null, ok: z.pick === z.answer })) }), TL.save(); // so the coach knows
    }));
    el.querySelectorAll('[data-keep]').forEach(b => b.addEventListener('click', () => {
      const t = turn(b.dataset.keep); if (!t || t.kept) return;
      const d = deckForSources(), back = t.answer.replace(/\s*\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
      TL.S.cards.push({ id: TL.uid(), deckId: d.id, front: t.q, back: back.length > 420 ? back.slice(0, 420).replace(/\s\S*$/, '') + '...' : back, src: t.hits[0].sourceId, sched: L.newCard() });
      t.kept = true; TL.save(); TL.toast('Saved in ' + d.name); render(el);
    }));
    el.querySelectorAll('[data-cite]').forEach(b => b.addEventListener('click', () => {
      const p = el.querySelector('#p' + b.dataset.cite); if (!p) return;
      const box = p.closest('details'); if (box) box.open = true;
      p.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash');
    }));
    const terms = L.keyTerms(active().map(s => s.text).join(' '), 12);
    el.querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => {
      const d = deckForSources(); TL.S.cards.push(termToCard(terms[+b.dataset.card], d.id)); TL.save();
      b.disabled = true; b.textContent = 'Added to ' + d.name;
    }));
    on('#allCards', 'click', () => {
      const d = deckForSources();
      const have = new Set(TL.S.cards.filter(c => c.deckId === d.id).map(c => c.front));
      const fresh = terms.filter(t => !have.has(t.term));
      fresh.forEach(t => TL.S.cards.push(termToCard(t, d.id)));
      TL.save(); TL.toast(fresh.length ? fresh.length + ' cards added to ' + d.name : 'Those cards are already in ' + d.name);
      if (fresh.length) { TL.cards.open(d.id); location.hash = '#cards'; }
    });
    on('#speak', 'click', () => {
      if (!('speechSynthesis' in window)) { TL.toast('This browser cannot read aloud'); return; }
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      const u = new SpeechSynthesisUtterance(terms.map(t => t.sentence).join(' '));
      u.rate = 0.95; speechSynthesis.speak(u);
    });
    // Notes studio
    el.querySelectorAll('[data-fmt]').forEach(b => b.addEventListener('click', () => { fmt = b.dataset.fmt; render(el); }));
    on('#withClaude', 'change', (e) => { withClaude = e.target.checked; });
    on('#makeNote', 'click', async () => {
      const srcs = active(); if (!srcs.length) return;
      making = true; render(el);
      try {
        const n = await TL.notes.generate(fmt, srcs, withClaude && TL.ai.ready());
        TL.S.notes.push(n); openId = n.id; editing = false; TL.save();
        TL.toast('Saved ' + n.title);
      } catch (err) { TL.toast(err.message); }
      making = false;
      if (TL.current() === 'sources') render(el);
    });
    el.querySelectorAll('[data-note]').forEach(b => b.addEventListener('click', () => { openId = b.dataset.note; editing = false; render(el); }));
    on('#closeNote', 'click', () => { openId = null; editing = false; render(el); });
    on('#editNote', 'click', () => { editing = true; render(el); const t = el.querySelector('#noteText'); if (t) t.focus(); });
    on('#cancelEdit', 'click', () => { editing = false; render(el); });
    on('#saveNote', 'click', () => {
      const n = openNote(); if (!n) return;
      n.title = el.querySelector('#noteTitle').value.trim().slice(0, 120) || n.title;
      const md = el.querySelector('#noteText').value;
      n.md = md.replace(/^# .*\n+/, ''); // the title lives in its own field
      editing = false; TL.save(); render(el);
    });
    on('#copyNote', 'click', async () => {
      try { await navigator.clipboard.writeText(TL.notes.toMarkdown(openNote())); TL.toast('Copied as Markdown'); }
      catch (e) { TL.toast('Copy is blocked here. Use Download instead'); }
    });
    on('#dlNote', 'click', () => {
      const n = openNote(), a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([TL.notes.toMarkdown(n)], { type: 'text/markdown' }));
      a.download = (n.title.replace(/[^\p{L}\p{N}\- ]+/gu, '').trim().replace(/\s+/g, '-').toLowerCase() || 'notes') + '.md'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    on('#cardsNote', 'click', () => {
      const n = openNote(), made = TL.notes.toCards(n);
      if (!made.length) { TL.toast('This note has no questions or terms to turn into cards'); return; }
      const d = deckForSources(), have = new Set(TL.S.cards.filter(c => c.deckId === d.id).map(c => c.front));
      const fresh = made.filter(c => !have.has(c.front));
      fresh.forEach(c => TL.S.cards.push(Object.assign({ id: TL.uid(), deckId: d.id, sched: L.newCard() }, c)));
      TL.save(); TL.toast(fresh.length ? fresh.length + ' cards added to ' + d.name : 'Those cards are already in ' + d.name);
    });
    on('#delNote', 'click', () => {
      const n = openNote(); if (!n || !confirm('Delete "' + n.title + '"? This cannot be undone.')) return;
      TL.S.notes = TL.S.notes.filter(x => x !== n); openId = null; TL.save(); render(el);
    });
  }

  TL.rooms.sources = { render, leave() { if ('speechSynthesis' in window) speechSynthesis.cancel(); } };
})(window.TL = window.TL || {});
