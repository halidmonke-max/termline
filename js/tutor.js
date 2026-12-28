/* The tutor: one place for everything Termline can teach from your own material.
   It finds the right passages, writes the answer with the study brain when that is on (word by word, so nothing
   feels stuck), and gives a short answer of its own when it is off. Notes, Cards and Exam all use it. */
(function (TL) {
  const L = TL.logic;
  const sentences = (t) => (String(t).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(s => s.trim()).filter(Boolean);
  const OVERVIEW = /\b(main|key|important|big) (ideas?|points?|facts?)\b|\bsummar|\boverview\b|\bwhat (is|are) (this|these|my notes) about\b/i;
  const FOLLOW = /^(and|so|but|why|how come|what about|how about|then|also)\b|\b(it|its|this|that|they|them|these|those)\b/i;

  /* ---------- Finding the passages ---------- */
  function overview(sources, k) { // "what are the main ideas": the strongest sentences, not a word search
    const each = Math.max(2, Math.ceil(k / Math.max(1, sources.length))), out = [];
    sources.forEach(s => {
      const A = TL.notecraft.analyze([s]);
      A.sents.slice().sort((a, b) => b.score - a.score).slice(0, each).sort((a, b) => a.i - b.i).forEach(x => out.push({ sourceId: s.id, title: s.title, chunk: x.text, score: x.score }));
    });
    return out.slice(0, k);
  }
  /* A follow-up such as "why does it do that?" carries the last question along, or the search has nothing to go on. */
  function queryFor(q, last) { return last && (L.tokens(q).length <= 2 || FOLLOW.test(q)) ? q + ' ' + last : q; }
  function find(sources, q, last, k) {
    if (!sources.length) return [];
    if (OVERVIEW.test(q)) { const o = overview(sources, k || 6); if (o.length) return o; }
    return L.search(L.buildIndex(sources), queryFor(q, last), k || 6);
  }

  /* ---------- A short answer without the brain: the one or two sentences that say it best ---------- */
  function quick(hits, q, told, least) { // told: what was already said, so a follow-up brings something new. least: the share of the words a line must hold
    if (!hits.length) return '';
    if (OVERVIEW.test(q)) return hits.slice(0, 5).map((h, i) => h.chunk.replace(/\s+/g, ' ') + ' [' + (i + 1) + ']').join('\n\n');
    const want = new Set(L.tokens(q)); if (!want.size) return '';
    const list = [];
    hits.slice(0, 4).forEach((h, hi) => sentences(h.chunk).forEach((s, si) => {
      if (s.length < 20 || s.length > 340 || (told && told.includes(s))) return;
      const has = new Set(L.tokens(s)); let n = 0; want.forEach(w => { if (has.has(w)) n++; });
      if (!n || n / want.size < (least || 0)) return;
      const head = L.tokens(s.split(/\s+/).slice(0, 5).join(' '));
      const defines = head.some(w => want.has(w)) && /^(?:\S+\s+){1,4}?(is|are|means|refers to)\b/i.test(s); // "Osmosis is ..." answers "what is osmosis"
      list.push({ s, hi, si, score: n / want.size * 3 + (defines ? 1.6 : 0) - hi * 0.3, first: TL.notecraft.defines(s, q) ? 1.5 : 0 }); // first: the meaning leads, but still leaves room for a second line
    }));
    list.sort((a, b) => b.score + b.first - a.score - a.first);
    const top = list[0]; if (!top) return '';
    const pick = [top], next = list.find(x => x !== top && x.s !== top.s && x.score >= top.score * 0.6); if (next) pick.push(next);
    return pick.map(x => x.s + ' [' + (x.hi + 1) + ']').join(' ');
  }

  /* ---------- Questions worth asking, made from the material ---------- */
  const lower = (t, text) => (/^[A-Z]{2,}|[a-z][A-Z]/.test(t) || new RegExp('[a-z,] ' + t.replace(/[^\w\s-]/g, '.')).test(text) ? t : t.charAt(0).toLowerCase() + t.slice(1));
  function suggest(sources, n) {
    const out = [];
    if (!sources.length) return out;
    out.push(sources.length === 1 ? 'What are the main ideas in ' + sources[0].title + '?' : 'What are the main ideas in my notes?');
    const per = sources.map(s => L.keyTerms(s.text, 4).map(t => ({ t: lower(t.term, s.text), many: new RegExp('^(The |A |An )?' + t.term.replace(/[^\w\s-]/g, '.') + ' are\\b').test(t.sentence), toks: L.tokens(t.definition) })));
    per.forEach(terms => { // two terms whose meanings overlap are the ones students mix up
      for (let i = 0; i < terms.length; i++) for (let j = i + 1; j < terms.length; j++) {
        if (out.length < 2 && terms[i].toks.filter(x => terms[j].toks.includes(x)).length) out.push('How are ' + terms[i].t + ' and ' + terms[j].t + ' different?');
      }
    });
    for (let i = 0; i < 4 && out.length < n; i++) per.forEach(terms => { const x = terms[i]; if (x && out.length < n && x.t.length < 40) out.push('What ' + (x.many ? 'are ' : 'is ') + x.t + '?'); });
    return [...new Set(out)].slice(0, n);
  }

  /* ---------- Writing the answer ---------- */
  const ANSWER = 'Answer the student\'s question directly in the first sentence, then explain it. Use the numbered passages first and cite them like [1] or [2][3] right after each claim taken from them. ' +
    'Where they do not cover it, explain from your own knowledge and start that part with "From general knowledge:". Plain text, short paragraphs, no headings, under 170 words.';
  const HOW = {
    simpler: 'Explain your last answer again in much simpler words, as if to a 12 year old, with one everyday comparison. Under 90 words.',
    example: 'Give one worked, concrete example of the idea in your last answer, step by step. Under 120 words.',
    deeper: 'Go one level deeper than your last answer: explain why it works that way, and name one mistake students often make. Under 150 words.',
  };
  const clip = (t, n) => (String(t).length > n ? String(t).slice(0, n) + '...' : String(t));
  function prompt(hits, q, prev, how) {
    return hits.map((h, i) => '[' + (i + 1) + '] (' + h.title + ') ' + h.chunk).join('\n\n') +
      (prev && prev.q ? '\n\nEarlier question: ' + prev.q + '\nYour earlier answer: ' + clip(prev.answer, 700) : '') +
      '\n\n' + (how ? HOW[how] : 'Question: ' + q);
  }
  async function answer(o) { // {q, hits, prev, how, onText} -> {text, by}
    if (TL.ai && TL.ai.ready() && o.hits.length) {
      const text = await TL.ai.ask(TL.ai.TEACHER + (o.how ? 'Cite passages like [1] when you use them. Plain text, no headings.' : ANSWER), prompt(o.hits, o.q, o.prev, o.how), { maxTokens: 480, onText: o.onText });
      return { text, by: 'brain' };
    }
    return { text: quick(o.hits, queryFor(o.q, o.prev && o.prev.q), o.prev && o.prev.answer), by: 'termline' };
  }

  /* ---------- A quick check: up to n tap-to-answer questions about the passages just read ---------- */
  function check(hits, sources, n, seed) {
    const ids = new Set(hits.map(h => h.sourceId)), from = sources.filter(s => ids.has(s.id));
    const flat = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), near = flat(hits.map(h => h.chunk).join(' '));
    const line = (q) => flat(String(q.explain || '').replace(/^Your notes say( this)?[:.]?\s*/, '')) || flat(q.prompt);
    const seen = new Set();
    return TL.study.makeTest({ sources: from, cards: [], decks: [] }, { n: 40, seed: seed || 1, kinds: ['mc', 'tf'] })
      .filter(q => q.options && !(q.kind === 'tf' && /\?\s*$/.test(q.prompt)))
      .map(q => ({ q, near: near.includes(line(q)) ? 0 : 1 })).sort((a, b) => a.near - b.near) // what was just read comes first
      .filter(({ q }) => { const k = line(q); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n)
      .map(({ q }) => ({ prompt: q.prompt, options: q.options, answer: q.answer, explain: q.explain || '' }));
  }

  /* ---------- Why was that wrong? ---------- */
  function why(o) { // {prompt, answer, given, onText}: the brain explains; without it, the passage that covers it
    const hits = find(TL.S.sources, o.prompt + ' ' + o.answer, '', 2);
    if (TL.ai && TL.ai.ready()) {
      return TL.ai.ask(TL.ai.TEACHER + 'A student got a question wrong or wants to understand it. Say why the right answer is right, then what the student\'s answer mixed up, then one short way to remember it. Speak to the student as "you". Plain text, no headings, under 110 words.',
        (hits.length ? 'Notes:\n' + hits.map(h => h.chunk).join('\n') + '\n\n' : '') + 'Question: ' + o.prompt + '\nRight answer: ' + o.answer + '\nStudent\'s answer: ' + (o.given || 'left empty'), { maxTokens: 320, onText: o.onText });
    }
    const line = hits.length ? quick(hits, o.prompt + ' ' + o.answer, '', 0.45).replace(/\s*\[\d+\]/g, '') : '';
    return Promise.resolve(line ? 'Your notes say (' + hits[0].title + '): ' + line : 'Nothing in your notes covers this yet. Add a page on it in Notes, and Termline can explain it from there.');
  }

  TL.tutor = { find, quick, suggest, answer, check, why, queryFor, overview };
})(window.TL = window.TL || {});
