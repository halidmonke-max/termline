/* Pure study logic, no DOM: the test generator, the weak-spot scan behind the
   coach, friend ticket codes for the ranks board, and the weather.
   Everything here runs offline and is covered by tests/logic.test.js. */
(function (TL) {
  const L = TL.logic;

  /* Small seeded random, so a test can be rebuilt and tests stay deterministic. */
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const shuffle = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOthers = (pool, not, n, r) => shuffle(pool.filter(x => x !== not), r).filter((x, i, a) => a.indexOf(x) === i).slice(0, n);
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length; if (!m || !n) return m || n;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }

  /* ---------- Test generator ----------
     sources: [{id,title,text,subjectId?}], cards: [{id,deckId,front,back}], decks: [{id,name,subjectId}]
     Returns questions {id, kind: mc|cloze|tf|card, prompt, options?, answer, explain, srcTitle, topic, subjectId}. */
  const KINDS = ['mc', 'cloze', 'tf', 'card', 'open'];
  /* A real sentence, not a run of diagram labels or slide headings pulled out of a PDF ("Cone photoreceptor
     Scotopic/night vision 1000 x more light sensitive..."): ends like a sentence, has the small words sentences need,
     and is not mostly capitalised labels. */
  const SMALL = /^(is|are|was|were|the|a|an|of|to|and|in|it|that|by|with|has|have|can|will|be|for|on|as|from|which|when|this|into|its|or|so)$/i;
  function isProse(text) {
    const t = String(text).trim(), w = t.split(/\s+/);
    if (w.length < 6 || w.length > 32 || !/[.!?]["')\]]?$/.test(t)) return false;
    // real English is about a third little words; notes with them stripped out ("A system whole consisting parts work...") are not
    if (w.filter(x => SMALL.test(x)).length / w.length < 0.15) return false;
    // words broken by the PDF ("Th e", "no t", "ma y"), a colon-led list, or a question glued on the end
    if ((t.match(/\b(?![aiAI]\b)[a-zA-Z]\b/g) || []).length >= 2 || /^[^.]{0,40}:\s/.test(t) || /\?\s*$/.test(t) && w.length > 18) return false;
    return w.slice(1).filter(x => /^[A-Z]/.test(x)).length / w.length <= 0.25;
  }
  function makeTest(input, opts) {
    opts = opts || {};
    const n = Math.max(1, Math.min(40, opts.n || 10)), r = rng(opts.seed || 1);
    const kinds = (opts.kinds && opts.kinds.length ? opts.kinds : KINDS).filter(k => KINDS.includes(k));
    const sources = (input.sources || []).filter(s => s && s.text);
    const deckOf = Object.fromEntries((input.decks || []).map(d => [d.id, d]));
    const pools = { mc: [], cloze: [], tf: [], card: [], open: [] };

    // Terms and their definitions, each tied to its source
    const terms = [];
    // "Water is split, oxygen is released..." is a fact, not a definition: drop clause-led ones
    const seenTerm = new Set(); // one term defined in two sources would leave no distractors
    sources.forEach(s => L.keyTerms(s.text, 30).filter(t => !/^\w+,/.test(t.definition) && (!t.sentence || isProse(t.sentence)) &&t.definition.split(' ').length >= 3).forEach(t => {
      const k = t.term.toLowerCase(); if (seenTerm.has(k)) return; seenTerm.add(k); terms.push(Object.assign({ src: s }, t));
    }));
    // Written answers, the way O level papers ask them: a command word, the marks in brackets, and a mark scheme of
    // key points. One mark for each key point the answer makes.
    terms.forEach((t, i) => {
      const keys = keyPoints(t.definition); if (keys.length < 2) return;
      const marks = Math.min(4, Math.max(2, Math.round(keys.length / 1.5)));
      const ask = ['Explain what is meant by "' + t.term + '".', 'Define the term "' + t.term + '".', 'Describe what is meant by "' + t.term + '".'][i % 3];
      pools.open.push({ kind: 'open', prompt: ask + ' [' + marks + ']', answer: t.definition, keys, marks, explain: t.sentence, src: t.src, topic: t.term });
    });
    sources.forEach(s => String(s.text).split(/(?<=[.!?])\s+/).filter(isProse).forEach(sent => {
      const m = sent.match(/^(.{12,140}?)\s+because\s+(.{12,200}?)[.!?]?$/i); if (!m) return;
      const keys = keyPoints(m[2]); if (keys.length < 2) return;
      const marks = Math.min(3, Math.max(2, keys.length - 1));
      pools.open.push({ kind: 'open', prompt: 'Explain why ' + m[1].replace(/^[A-Z]/, c => c.toLowerCase()).replace(/[,;:]$/, '') + '. [' + marks + ']', answer: 'Because ' + m[2], keys, marks, explain: sent, src: s, topic: m[1].split(' ').slice(0, 4).join(' ') });
    }));
    const termNames = terms.map(t => t.term);
    const defs = terms.map(t => t.definition);
    terms.forEach((t, i) => {
      if (terms.length < 3) return;
      if (r() < 0.5) {
        const opts2 = shuffle([t.term].concat(pickOthers(termNames, t.term, 3, r)), r);
        if (opts2.length >= 3) pools.mc.push({ kind: 'mc', prompt: 'What is the name for this? ' + t.definition + '.', options: opts2, answer: t.term, explain: t.sentence, src: t.src, topic: t.term });
      } else {
        const opts2 = shuffle([t.definition].concat(pickOthers(defs, t.definition, 3, r)), r);
        if (opts2.length >= 3) pools.mc.push({ kind: 'mc', prompt: 'What is meant by "' + t.term + '"?', options: opts2, answer: t.definition, explain: t.sentence, src: t.src, topic: t.term });
      }
    });

    // Fill the blank and true or false, both built from a term and its meaning, so each one can be worked out.
    // (Blanking a word out of any sentence, or calling any copied sentence "true", asks nothing.)
    const bare = (d) => String(d).replace(/[.;,\s]+$/, ''), cap = (x) => x.charAt(0).toUpperCase() + x.slice(1), low = (x) => /^[A-Z]([a-z]| )/.test(x) && !/^(I|English|French|German|Roman|Greek)\b/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x;
    terms.forEach((t, i) => {
      const sent = String(t.sentence || ''), re = new RegExp('\\b' + escRe(t.term) + '\\b', 'gi');
      if (isProse(sent) && (sent.match(re) || []).length === 1 && !/^(it|this|that|they|these|those)\b/i.test(sent))
        pools.cloze.push({ kind: 'cloze', prompt: sent.replace(re, '_____').replace(/^An? _/, 'A(n) _'), answer: sent.match(re)[0], explain: sent, src: t.src, topic: t.term });
      if (t.definition.split(' ').length > 24) return;
      const plural = (x) => /[^s]s$/i.test(x), other = terms.find((x, k) => k !== i && x.src === t.src && plural(x.term) === plural(t.term) && x.definition.split(' ').length <= 24 && !new RegExp('\\b' + escRe(t.term) + '\\b', 'i').test(x.definition));
      const lie = other && r() < 0.5;
      pools.tf.push({ kind: 'tf', prompt: '"' + cap(t.term) + '" means ' + low(bare(lie ? other.definition : t.definition)) + '.', options: ['True', 'False'], answer: lie ? 'False' : 'True',
        explain: lie ? 'That is the meaning of "' + other.term + '". ' + cap(t.term) + ': ' + low(bare(t.definition)) + '.' : 'Yes, that is what it means.', src: t.src, topic: t.term });
    });

    // Card recall: front, pick the back from the same deck where possible
    const cards = (input.cards || []).filter(c => c.front && c.back && !/\{\{/.test(c.front));
    cards.forEach(c => {
      const same = cards.filter(x => x.deckId === c.deckId).map(x => x.back), all = cards.map(x => x.back);
      const others = pickOthers(same.length >= 4 ? same : all, c.back, 3, r);
      if (others.length < 2) return;
      const d = deckOf[c.deckId];
      pools.card.push({ kind: 'card', prompt: c.front, options: shuffle([c.back].concat(others), r), answer: c.back, explain: 'From your deck' + (d ? ' ' + d.name : '') + '.', deck: d, topic: d ? d.name : 'Cards', cardId: c.id });
    });

    // Deal round-robin across the chosen kinds, no repeated prompt
    Object.keys(pools).forEach(k => { pools[k] = shuffle(pools[k], r); });
    const out = [], seen = new Set(), spare = [];
    const put = (q) => out.push({ id: 'q' + out.length, kind: q.kind, prompt: q.prompt, options: q.options || null, answer: q.answer, explain: q.explain,
      srcTitle: q.src ? q.src.title : (q.deck ? q.deck.name : ''), topic: String(q.topic).slice(0, 80),
      subjectId: q.src ? (q.src.subjectId || null) : (q.deck ? q.deck.subjectId || null : null), cardId: q.cardId || null, keys: q.keys || null, marks: q.marks || null });
    let guard = 0;
    while (out.length < n && guard++ < 500) {
      let added = false;
      for (const k of kinds) {
        if (out.length >= n) break;
        const q = pools[k].shift(); if (!q) continue;
        const key = q.prompt.toLowerCase(), about = q.kind !== 'card' && q.src ? 'about ' + String(q.topic).toLowerCase() : key;
        added = true;
        if (seen.has(key)) continue;
        if (seen.has(about)) { spare.push(q); continue; } // ask about each term once before asking again
        seen.add(key); seen.add(about);
        put(q);
      }
      if (!added && kinds.every(k => !pools[k].length)) break;
    }
    for (const q of spare) { if (out.length >= n) break; const key = q.prompt.toLowerCase(); if (!seen.has(key)) { seen.add(key); put(q); } }
    return out;
  }

  /* The key points of a model answer: its content words (no little words), at most six, in order. */
  const STOP = new Set('that this with from their there which where when what into than then them they have been were will would could should about also only such each other some more most many much very your these those because while being over under after before between'.split(' '));
  function keyPoints(text) {
    const out = [];
    String(text).toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).forEach(w => { if (w.length >= 4 && !STOP.has(w) && !out.includes(w)) out.push(w); });
    return out.slice(0, 6);
  }
  /* Marks for a written answer: one per key point it makes (a word counts if its first 5 letters match, so
     "evaporates" earns "evaporation"), scaled to the marks on offer. Right when it earns at least half. */
  function openMarks(q, given) {
    const words = String(given || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean), keys = q.keys || [];
    if (!keys.length || !words.length) return 0;
    const hit = keys.filter(k => words.some(w => w === k || (k.length >= 5 && w.length >= 5 && w.slice(0, 5) === k.slice(0, 5)))).length;
    return Math.min(q.marks || 2, Math.floor(hit * (q.marks || 2) / Math.max(2, keys.length - 1) + 0.25));
  }
  function isRight(q, given) {
    if (given == null || given === '') return false;
    if (q.kind === 'open') return openMarks(q, given) * 2 >= (q.marks || 2);
    if (q.kind === 'sum') { const sol = TL.solver && TL.solver.run(q.sum); return sol && !sol.miss ? !!TL.solver.matches(sol, given) : L.checkTyped(given, q.answer); }
    if (q.kind !== 'cloze') return given === q.answer;
    if (L.checkTyped(given, q.answer)) return true;
    const a = String(given).toLowerCase().trim(), w = String(q.answer).toLowerCase();
    return w.length >= 6 && lev(a, w) <= 1; // one slip on a long word still counts
  }
  /* marks: {question id: marks} for written answers that were already marked by Claude. */
  function gradeTest(qs, answers, marks) {
    const own = (q) => q.kind === 'open' && marks && marks[q.id] != null ? marks[q.id] : null;
    const results = qs.map(q => { const m = own(q); return { id: q.id, ok: m != null ? m * 2 >= (q.marks || 2) : isRight(q, answers[q.id]), given: answers[q.id] == null ? '' : String(answers[q.id]), got: q.kind === 'open' ? (m != null ? m : openMarks(q, answers[q.id])) : null }; });
    return { score: results.filter(x => x.ok).length, total: qs.length, results };
  }
  /* What a finished test pays: 1 stamp per 5 right, a daily cap keeps it from being farmed. */
  const testStamps = (score, paidToday) => Math.max(0, Math.min(Math.floor(score / 5), 6 - (paidToday || 0)));

  /* Checks a test Claude wrote. Drops anything malformed rather than trusting it. */
  /* Reads questions written in the simple layout: "Q:", "A) ... D)", "ANSWER: B", "WHY: ...". */
  function parseTestLayout(raw) {
    const out = []; let q = null;
    String(raw || '').split(/\r?\n/).forEach(line => {
      const l = line.replace(/\*\*/g, '').trim(); if (!l) return;
      let m;
      if ((m = l.match(/^(?:\d+[.)]\s*)?Q(?:uestion)?\s*\d*\s*[:.)]\s*(.+)/i))) { q = { prompt: m[1], opts: [] }; out.push(q); return; }
      if (!q) return;
      if ((m = l.match(/^([A-E])\s*[).:-]\s*(.+)/))) { q.opts.push([m[1].toUpperCase(), m[2].trim()]); return; }
      if ((m = l.match(/^right\s*[:.]\s*(.+)/i))) { q.right = m[1].trim(); return; }
      const more = (t) => (q.wrong || []).concat(t.split(/\s*[|;]\s*/).map(x => x.trim()).filter(x => x && !/^(another|option|wrong answer)( \d)?\.?$/i.test(x)));
      if ((m = l.match(/^wrong\s*[:.]\s*(.+)/i))) { q.wrong = more(m[1]); return; }
      if (/^\|/.test(l) && q.wrong) { q.wrong = more(l); return; } // a list that spilled onto the next line
      if ((m = l.match(/^answer\s*[:.]?\s*\(?([A-E])\b/i))) { q.letter = m[1].toUpperCase(); return; }
      if ((m = l.match(/^(why|because|explanation)\s*[:.]\s*(.+)/i))) q.explain = m[2];
    });
    const rights = out.map(x => x.right).filter(Boolean);
    return out.map(x => {
      if (x.right && x.wrong && x.wrong.length) { // right answer first, wrong ones after: mix them into options
        // small models often give one wrong answer: the other questions' answers make good extra choices
        const extra = rights.filter(r => r !== x.right && !x.wrong.includes(r));
        const options = [...new Set([x.right].concat(x.wrong.slice(0, 3), extra))].slice(0, 4);
        for (let i = options.length - 1; i > 0; i--) { const j = (x.prompt.length * 7 + i * 13) % (i + 1); [options[i], options[j]] = [options[j], options[i]]; }
        return options.length >= 2 ? { prompt: x.prompt, options, answer: x.right, explain: x.explain || '' } : null;
      }
      if (!x.letter || x.opts.length < 2) return null;
      const options = x.opts.map(o => o[1]), hit = x.opts.find(o => o[0] === x.letter);
      return hit ? { prompt: x.prompt, options: [...new Set(options)], answer: hit[1], explain: x.explain || '' } : null;
    }).filter(Boolean);
  }

  /* Keeps only questions whose right answer is actually in the sources: small models sometimes make facts up. */
  function groundedOnly(qs, text, opts) {
    const have = new Set(L.tokens(String(text || '')));
    const nums = new Set((String(text || '').match(/\d+(\.\d+)?/g) || []));
    const NUMW = /\b(two|three|four|five|six|seven|eight|nine|ten|twelve|hundred|thousand|million)\b/i;
    return (qs || []).filter(q => {
      const a = String(q.answer || '') + ' ' + String(q.prompt || '');
      if ((a.match(/\d+(\.\d+)?/g) || []).some(n => !nums.has(n))) return false; // a number the sources never give
      if (NUMW.test(a) && !NUMW.test(String(text || ''))) return false;
      if (opts && opts.loose) return true; // the brain may explain from its own knowledge: only made-up numbers are dropped
      const ws = L.tokens(String(q.answer || '')).filter(w => w.length >= 4);
      if (!ws.length) return /^(true|false)$/i.test(String(q.answer || '').trim());
      return ws.filter(w => have.has(w)).length / ws.length >= 0.6;
    });
  }

  function cleanClaudeTest(d, srcTitles) {
    const arr = Array.isArray(d) ? d : d && Array.isArray(d.questions) ? d.questions : [];
    const out = [];
    arr.forEach(q => {
      if (!q || typeof q !== 'object') return;
      const prompt = String(q.prompt || q.question || '').trim().slice(0, 400);
      const options = Array.isArray(q.options) ? q.options.map(o => String(o).trim().slice(0, 200)).filter(Boolean).slice(0, 5) : null;
      const answer = String(q.answer || '').trim().slice(0, 200);
      if (!prompt || !answer) return;
      if (options && (options.length < 2 || !options.includes(answer))) return;
      const kind = options ? (options.length === 2 && options.includes('True') ? 'tf' : 'mc') : 'cloze';
      const si = Math.max(0, Math.min((srcTitles || []).length - 1, (parseInt(String(q.source || '').replace(/\D/g, ''), 10) || 1) - 1));
      out.push({ id: 'q' + out.length, kind, prompt, options, answer, explain: String(q.explain || '').slice(0, 400), srcTitle: (srcTitles || [])[si] || '', topic: String(q.topic || answer).slice(0, 80), subjectId: null, cardId: null });
    });
    return out.slice(0, 40);
  }

  /* ---------- Weak-spot scan ----------
     Reads the whole state and ranks subjects by risk, with the reasons and the next actions. */
  function weakness(S, now) {
    const DAY = L.DAY, week = now - 7 * DAY;
    // Keyed by text that comes from documents, so no prototype: "__proto__" or "constructor" stay plain keys
    const decksBy = Object.create(null); (S.decks || []).forEach(d => { if (d.subjectId) (decksBy[d.subjectId] = decksBy[d.subjectId] || []).push(d); });
    const topics = Object.create(null);
    (S.tests || []).forEach(t => (t.items || []).forEach(it => {
      const k = it.topic || 'General'; const o = topics[k] = topics[k] || { topic: k, tries: 0, misses: 0, subjectId: it.subjectId || null, last: 0 };
      o.tries++; if (!it.ok) { o.misses++; o.last = Math.max(o.last, t.created || 0); }
    }));
    const weakTopics = Object.values(topics).filter(t => t.misses > 0).map(t => Object.assign(t, { rate: t.misses / t.tries }))
      .sort((a, b) => b.rate - a.rate || b.misses - a.misses).slice(0, 8);

    const subjects = (S.subjects || []).map(s => {
      const sess = (S.sessions || []).filter(x => x.subjectId === s.id);
      const total = sess.reduce((a, x) => a + x.min, 0), recent = sess.filter(x => x.start >= week).reduce((a, x) => a + x.min, 0);
      const lastAt = sess.reduce((a, x) => Math.max(a, x.start), 0);
      const idle = lastAt ? Math.floor((now - lastAt) / DAY) : null;
      const days = s.exam ? Math.ceil((new Date(s.exam).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY) : null;
      const left = Math.max(0, s.target * 60 - total);
      const needPerDay = days && days > 0 ? left / days : 0, havePerDay = recent / 7;
      const deckIds = new Set((decksBy[s.id] || []).map(d => d.id));
      const cards = (S.cards || []).filter(c => deckIds.has(c.deckId));
      const seen = cards.filter(c => c.sched.reps > 0);
      const lapses = seen.reduce((a, c) => a + c.sched.lapses, 0), reps = seen.reduce((a, c) => a + c.sched.reps, 0);
      const retention = reps ? Math.max(0, 1 - lapses / reps) : null;
      const due = cards.filter(c => c.sched.state !== 'new' && c.sched.due <= now).length;
      const unseen = cards.length - seen.length;
      const tItems = []; (S.tests || []).forEach(t => (t.items || []).forEach(it => { if (it.subjectId === s.id) tItems.push(it); }));
      const acc = tItems.length ? tItems.filter(x => x.ok).length / tItems.length : null;

      const reasons = [], actions = [];
      let risk = 0;
      const urgency = days == null ? 0.35 : days < 0 ? 0 : Math.max(0.15, Math.min(1, 1 - days / 45));
      if (days != null && days >= 0 && needPerDay > 0 && havePerDay < needPerDay * 0.9) {
        risk += 3 * urgency * Math.min(1, 1 - havePerDay / needPerDay);
        reasons.push('Needs about ' + Math.round(needPerDay) + ' min a day to reach its target before the exam, and has averaged ' + Math.round(havePerDay) + ' min this week.');
        actions.push({ type: 'run', subjectId: s.id, label: 'Start 25 min on ' + s.name });
      }
      if (idle != null && idle >= 4) { risk += Math.min(2, idle / 7) * (0.5 + urgency); reasons.push('Not studied for ' + idle + ' days.'); if (!actions.some(a => a.type === 'run')) actions.push({ type: 'run', subjectId: s.id, label: 'Start 25 min on ' + s.name }); }
      if (idle == null) { risk += 1 + urgency; reasons.push('No study logged yet.'); actions.push({ type: 'run', subjectId: s.id, label: 'Start 25 min on ' + s.name }); }
      if (retention != null && retention < 0.8) { risk += (0.8 - retention) * 5; reasons.push('Cards are slipping: ' + Math.round(retention * 100) + '% of reviews remembered.'); }
      if (due >= 5) { risk += Math.min(1.5, due / 20); reasons.push(due + ' cards are due.'); }
      if (due > 0 || (retention != null && retention < 0.8)) { const d = (decksBy[s.id] || [])[0]; if (d) actions.push({ type: 'review', deckId: d.id, label: 'Review ' + d.name }); }
      if (acc != null && acc < 0.7) { risk += (0.7 - acc) * 4; reasons.push('Test score ' + Math.round(acc * 100) + '% over ' + tItems.length + ' questions.'); }
      if (cards.length + tItems.length === 0) reasons.push('Nothing to check recall yet: no cards or tests.');
      if (acc == null || acc < 0.7) actions.push({ type: 'test', subjectId: s.id, label: 'Take a test on ' + s.name });
      return { id: s.id, name: s.name, color: s.color, risk: Math.round(risk * 100) / 100, days, total, recent, idle, retention, due, unseen, acc, reasons, actions: actions.slice(0, 3) };
    }).sort((a, b) => b.risk - a.risk);

    const all = S.sessions || [], wk = all.filter(x => x.start >= week);
    const heldShare = wk.length ? wk.filter(x => x.held).length / wk.length : 0;
    const dueAll = (S.cards || []).filter(c => c.sched.state !== 'new' && c.sched.due <= now).length;
    return { subjects, weakTopics, heldShare, dueAll, weekMin: wk.reduce((a, x) => a + x.min, 0) };
  }

  /* ---------- Ticket codes (friends board) ----------
     A code is self-reported. The checksum catches a mistyped code, not a forged one. */
  const b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  const sum4 = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 65536).toString(16).padStart(4, '0'); };
  const cut = (s, n) => [...String(s)].slice(0, n).join('').replace(/[\uD800-\uDFFF]/gu, ''); // whole characters, no lone surrogate halves
  function encodeTicket(t) {
    const body = JSON.stringify({ v: 1, id: cut(t.id, 24), n: cut(t.name, 24), s: String(t.skin || 'classic').slice(0, 20),
      w: Math.round(t.week), d: Math.round(t.today), k: Math.round(t.streak), at: Math.round(t.at), r: t.ride ? Math.round(t.ride) : undefined });
    const b = b64e(body);
    return 'TL-' + b + '-' + sum4(b);
  }
  function decodeTicket(code, now) {
    const m = String(code || '').trim().match(/^TL-([A-Za-z0-9_-]+)-([0-9a-f]{4})$/);
    if (!m) throw new Error('That is not a Termline ticket code');
    if (sum4(m[1]) !== m[2]) throw new Error('That code has a typo. Copy it again');
    let o; try { o = JSON.parse(b64d(m[1])); } catch (e) { throw new Error('That code could not be read'); }
    const num = (x, max) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.min(max, x)) : 0);
    if (!o || o.v !== 1 || typeof o.n !== 'string') throw new Error('That code is from another version of Termline');
    const at = num(o.at, (now || Date.now()) + 60e3);
    return { id: cut(o.id || '', 24), name: cut(o.n, 24) || 'Rider', skin: String(o.s || 'classic').slice(0, 20),
      week: num(o.w, 7 * 1440), today: num(o.d, 1440), streak: num(o.k, 3650), at, ride: o.r ? Math.min(num(o.r, at), at) : 0 }; // ride: when they boarded, if studying as they sent it
  }


  /* ---------- Quiz duels ----------
     A duel code carries the challenger's 5 questions (multiple choice and true or false only, so any
     Termline can mark them) and their score and time. The friend answers the same questions offline. */
  function duelQuestions(qs) {
    return qs.filter(q => (q.kind === 'mc' || q.kind === 'tf') && Array.isArray(q.options) && q.options.includes(q.answer)).slice(0, 5)
      .map(q => ({ p: cut(q.prompt, 220), o: q.options.slice(0, 4).map(o => cut(o, 90)), a: q.options.indexOf(q.answer) }));
  }
  function encodeDuel(d) {
    const body = JSON.stringify({ v: 1, id: cut(d.id || '', 24), n: cut(d.name || 'Rider', 24), s: String(d.skin || 'classic').slice(0, 20),
      q: d.q, sc: Math.round(d.score), ms: Math.round(d.ms), at: Math.round(d.at) });
    const b = b64e(body);
    return 'TD-' + b + '-' + sum4(b);
  }
  function decodeDuel(code, now) {
    const m = String(code || '').trim().match(/^TD-([A-Za-z0-9_-]+)-([0-9a-f]{4})$/);
    if (!m) throw new Error('That is not a Termline duel code. Duel codes start with TD-');
    if (sum4(m[1]) !== m[2]) throw new Error('That code has a typo. Copy it again');
    let o; try { o = JSON.parse(b64d(m[1])); } catch (e) { throw new Error('That code could not be read'); }
    if (!o || o.v !== 1 || !Array.isArray(o.q)) throw new Error('That code is from another version of Termline');
    const num = (x, max) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.min(max, x)) : 0);
    const q = o.q.slice(0, 5).filter(x => x && typeof x.p === 'string' && Array.isArray(x.o) && x.o.length >= 2 && x.o.every(y => typeof y === 'string'))
      .map(x => ({ p: cut(x.p, 220), o: x.o.slice(0, 4).map(y => cut(y, 90)), a: Math.floor(num(x.a, 3)) })).filter(x => x.a < x.o.length);
    if (!q.length) throw new Error('That duel has no questions in it');
    return { id: cut(o.id || '', 24), name: cut(o.n || '', 24) || 'Rider', skin: String(o.s || 'classic').slice(0, 20), q,
      score: Math.min(q.length, num(o.sc, 5)), ms: num(o.ms, 36e5), at: num(o.at, (now || Date.now()) + 60e3) };
  }
  /* Who won: more right answers wins; a tie goes to the faster run. */
  function duelWinner(a, b) {
    if (a.score !== b.score) return a.score > b.score ? 'a' : 'b';
    if (Math.abs(a.ms - b.ms) < 500) return 'tie';
    return a.ms < b.ms ? 'a' : 'b';
  }


  /* ---------- Today's timetable ----------
     A short, realistic plan for today: clear due cards first (spaced review is the cheapest win),
     then study blocks that favour the nearest exam and mix subjects, then a practice test when an
     exam is close (testing yourself beats rereading). Minutes already studied today tick blocks off.
     input: { subjects:[{id,name,exam}], cards:[{deckId,sched}], decks:[{id,subjectId}], sessions:[{subjectId,start,min}], now } */
  function dayPlan(input) {
    const now = input.now || Date.now(), DAY = 864e5;
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const days = (t) => Math.round((new Date(t).setHours(0, 0, 0, 0) - start.getTime()) / DAY); // whole days: an exam at 9 tomorrow morning is 1 day away, not 2
    const subs = (input.subjects || []).map(s => ({ s, d: s.exam && s.exam >= start.getTime() ? days(s.exam) : null }));
    const deckSub = Object.fromEntries((input.decks || []).map(d => [d.id, d.subjectId]));
    const due = (input.cards || []).filter(c => c.sched && c.sched.state !== 'new' && c.sched.due <= now);
    const doneBy = {}; let doneAll = 0;
    (input.sessions || []).forEach(x => { if (x.start >= start.getTime() && !x.held) { doneBy[x.subjectId] = (doneBy[x.subjectId] || 0) + x.min; doneAll += x.min; } });
    const soonest = Math.min(99, ...subs.map(x => (x.d == null ? 99 : x.d)));
    const budget = soonest <= 2 ? 180 : soonest <= 7 ? 120 : soonest <= 21 ? 90 : 60;
    const blocks = [];
    if (due.length) {
      const min = Math.min(30, Math.max(10, Math.round(due.length * 0.4 / 5) * 5));
      blocks.push({ kind: 'cards', min, title: 'Clear ' + due.length + ' due card' + (due.length === 1 ? '' : 's'), why: 'Reviews are due today, and they slip if left', subjectId: null });
    }
    // weight: closer exams count far more; a subject with no exam still gets a little time
    const ranked = subs.map(x => ({ x, w: x.d == null ? 0.02 : 0.05 + 1 / Math.max(1, x.d) + (x.d <= 7 ? 0.3 : 0) + due.filter(c => deckSub[c.deckId] === x.s.id).length * 0.01 }))
      .sort((a, b) => b.w - a.w);
    let left = budget - blocks.reduce((a, b) => a + b.min, 0), i = 0;
    while (left >= 20 && ranked.length && i < 8) {
      const { x } = ranked[i % Math.min(ranked.length, x0(ranked))], len = left >= 50 && x.d != null && x.d <= 7 && i < 2 ? 50 : 25;
      // a subject with no exam gets one light block a day, never a stack of them
      if (x.d == null && blocks.some(b => b.subjectId === x.s.id)) { if (ranked.every(r => r.x.d == null)) break; i++; continue; }
      blocks.push({ kind: 'study', min: len, subjectId: x.s.id, title: x.s.name,
        why: x.d == null ? 'Keep it ticking over' : x.d === 0 ? 'Exam today: a calm final pass' : x.d === 1 ? 'Exam tomorrow' : 'Exam in ' + x.d + ' days' });
      left -= len; i++;
      if (x.d != null && x.d <= 3 && !blocks.some(b => b.kind === 'test' && b.subjectId === x.s.id) && left >= 15) {
        blocks.push({ kind: 'test', min: 15, subjectId: x.s.id, title: 'Practice test: ' + x.s.name, why: 'Testing yourself sticks better than rereading' }); left -= 15;
      }
    }
    // tick off what today's study already covered, in order
    const pool = Object.assign({}, doneBy); let free = doneAll;
    blocks.forEach(b => {
      if (b.kind === 'study' && (pool[b.subjectId] || 0) >= b.min * 0.8) { pool[b.subjectId] -= b.min; free -= b.min; b.done = true; }
    });
    void free;
    return { budget, blocks, doneMin: doneAll };
  }
  // how many subjects to rotate between: the top two when an exam is close, otherwise up to three
  function x0(ranked) { return ranked[0] && ranked[0].w > 0.5 ? Math.min(2, ranked.length) : Math.min(3, ranked.length); }


  /* ---------- Study groups (like YPT groups) ----------
     A group code (TG-) carries the group's id, name and weekly goal. Members join with it, then each member's
     ticket code (TL-) puts their minutes on the group board. Nothing goes through a server. */
  function encodeGroup(g) {
    const b = b64e(JSON.stringify({ v: 1, id: cut(g.id, 24), n: cut(g.name, 40), g: Math.max(1, Math.min(80, Math.round(g.goal || 10))) }));
    return 'TG-' + b + '-' + sum4(b);
  }
  function decodeGroup(code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^TG-([A-Za-z0-9_-]+)-([0-9a-f]{4})$/);
    if (!m) throw new Error('That is not a group code. Group codes start with TG-');
    if (sum4(m[1]) !== m[2]) throw new Error('That group code has a typo. Copy it again');
    let o; try { o = JSON.parse(b64d(m[1])); } catch (e) { throw new Error('That group code could not be read'); }
    if (!o || o.v !== 1 || typeof o.id !== 'string' || !o.id) throw new Error('That group code is from another version of Termline');
    return { id: cut(o.id, 24), name: cut(o.n || '', 40) || 'Study group', goal: Math.max(1, Math.min(80, Math.round(+o.g || 10))) };
  }

  /* Labelled target paces. They are shown as paces, never as people. */
  const PACES = [
    { id: 'pace1', name: 'Steady pace', perDay: 60 },
    { id: 'pace3', name: 'Exam season pace', perDay: 180 },
    { id: 'pace5', name: 'Marathon pace', perDay: 300 },
  ];
  function rankBoard(rows, metric) {
    return rows.slice().sort((a, b) => (b[metric] || 0) - (a[metric] || 0) || String(a.name).localeCompare(String(b.name)));
  }

  /* ---------- Weather ----------
     auto: about one 3-hour block in three is wet. A snowy place turns rain to snow. */
  function weatherAt(ms, mode, snowy) {
    let w = mode === 'rain' || mode === 'clear' ? mode : null;
    if (!w) { const block = Math.floor(ms / (3 * L.HOUR)); w = ((Math.imul(block ^ 0x9e3779b9, 2654435761) >>> 0) % 100) < 34 ? 'rain' : 'clear'; }
    return w === 'rain' && snowy ? 'snow' : w;
  }

  /* ---------- The journey ----------
     Every focused minute moves the train one kilometre along the Night Line. Reaching a station
     gives a small gift. Nothing is ever taken away: a missed day just means the train waited. */
  const STATIONS = [
    ['Kapi Junction', 0, 'Where every journey starts'], ['Willow Halt', 25, 'Your first 25 minutes'], ['Lantern Bridge', 60, 'One full hour aboard'],
    ['Mossy Cutting', 120, 'Two hours of quiet'], ['Lakeside', 200, 'Still water, steady work'], ['Snowfield', 300, 'Five hours in'],
    ['Blossom Hill', 450, 'Petals on the line'], ['Harbour Lights', 650, 'Ships and sea air'], ['Old Observatory', 900, 'Fifteen hours of stars'],
    ['Cloud Viaduct', 1200, 'Twenty hours above the clouds'], ['Starlight Terminus', 1600, 'The end of the line, for now'],
  ].map(([name, km, note], i) => ({ i, name, km, note, gift: i === 0 ? 0 : 4 + i * 2 }));
  /* Where the train is after km kilometres: the last station passed, the next one, and how far along. */
  /* The line loops: after Starlight Terminus the train starts another lap, Willow Halt onward. */
  const LAP = 1600;
  function station(k) {
    const N = STATIONS.length;
    if (k < N) return Object.assign({ i: k, lap: 0 }, STATIONS[k]);
    const lap = Math.floor((k - 1) / (N - 1)), idx = (k - 1) % (N - 1) + 1;
    return Object.assign({}, STATIONS[idx], { i: k, lap, km: STATIONS[idx].km + lap * LAP });
  }
  function journeyAt(km) {
    km = Math.max(0, km || 0);
    let at = 0; while (at < 1e5 && station(at + 1).km <= km) at++;
    const here = station(at), next = station(at + 1);
    return { here, next, km, toNext: Math.ceil(next.km - km), frac: (km - here.km) / (next.km - here.km) };
  }
  /* Stations reached between two distances, so each is celebrated (and paid) once. */
  function passed(fromKm, toKm) {
    const out = [];
    for (let k = 1; k < 1e5; k++) { const s = station(k); if (s.km > toKm) break; if (s.km > fromKm) out.push(s); }
    return out;
  }

  TL.study = { isProse, keyPoints, openMarks, encodeGroup, decodeGroup, groundedOnly, parseTestLayout, dayPlan, duelQuestions, encodeDuel, decodeDuel, duelWinner, STATIONS, station, journeyAt, passed, rng, lev, makeTest, gradeTest, isRight, testStamps, cleanClaudeTest, weakness, encodeTicket, decodeTicket, PACES, rankBoard, weatherAt };
})(window.TL = window.TL || {});
