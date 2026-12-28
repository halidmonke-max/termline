/* Writes the questions for a quiz or a mock exam. Three makers, best first:
   Claude (every multiple-choice question is sat by a second reader first, and dropped if the two disagree),
   Termline's own question bank (js/bank) and exact maths questions (js/solve-maths.js), matched to the student's notes,
   and questions built from the terms and meanings in the notes themselves.
   Whatever wrote it, a question must pass fair() before anyone sees it. */
(function (TL) {
  const L = TL.logic, St = TL.study, norm = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}+−.-]+/gu, ' ').trim();
  const shuffle = (a, r) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor((r || Math.random)() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* Makes sense on its own, one right answer, nothing that gives it away. */
  function fair(q) {
    const t = String(q.prompt || '').trim();
    if (t.length < 8 || !String(q.answer || '').trim()) return false;
    if (q.kind === 'card' || q.kind === 'sum') return true; // the student's own cards, and exact sums
    if (/\b(the|this|your) (text|passage|notes?|source|material|figure|diagram|extract|slide)\b|\b(shown|above|below) (in the|diagram|figure)/i.test(t)) return false;
    if (q.kind === 'open') return (q.keys || []).length > 0;
    if (q.kind === 'cloze') return (t.match(/_{3,}/g) || []).length === 1 && t.split(/\s+/).length >= 6;
    const o = q.options || [];
    if (!o.includes(q.answer) || new Set(o.map(norm)).size !== o.length) return false;
    if (q.kind === 'tf') return o.length === 2;
    if (o.length < 3 || o.some(x => /\b(all|none|both) of (the|these|them)\b/i.test(x))) return false;
    const others = o.filter(x => x !== q.answer), mean = others.reduce((a, x) => a + x.length, 0) / others.length;
    return !(q.answer.length > 60 && q.answer.length > mean * 2.4);
  }

  /* ---------- The question bank ---------- */
  let parsed = null;
  const bank = () => parsed || (parsed = (TL.bank || []).map(([subject, topic, words, body]) => ({ subject, topic, key: subject + ': ' + topic, re: words.split('|').map(w => new RegExp('\\b' + w.replace(/[.*+?^${}()[\]\\]/g, '\\$&'), 'i')),
    qs: body.trim().split('\n').map(l => { const p = l.split('|'); return { level: +p[0], prompt: p[1], answer: p[2], options: p.slice(2, 6), explain: p[6] }; }) })));
  const MATHS = { 'Linear equations': [['3x + 5 = 20', '2(x + 3) = 14', '5x - 2 = 3x + 8'], 'linear|equation|solve for x|unknown'], 'Quadratic equations': [['x^2 + 5x + 6 = 0', '2x^2 + 7x + 3 = 0'], 'quadratic|discriminant|completing the square'],
    'Simultaneous equations': [['x + y = 7, x - y = 1', '2x + y = 11, x - y = 1'], 'simultaneous|elimination|substitution'], 'Factorising and expanding': [['factorise x^2 + 7x + 12', 'expand (x+3)(x-2)', 'factorise x^2 - 9'], 'factoris|expand|bracket|algebra'],
    'Fractions and percentages': [['3/4 + 1/6', '2/3 - 1/4', '15% of 80'], 'fraction|percent|decimal|denominator'], 'Ratio and interest': [['share 60 in the ratio 2:3', 'simple interest on 500 at 4% for 3 years'], 'ratio|proportion|interest'],
    'Factors and multiples': [['hcf of 12 and 18', 'lcm of 4 and 6'], 'hcf|lcm|prime|factor|multiple'], 'Pythagoras and gradients': [['right-angled triangle with sides 3 cm and 4 cm, find the hypotenuse', 'gradient between (1,2) and (3,8)'], 'pythagoras|hypotenuse|gradient|coordinate'],
    'Averages and sequences': [['mean of 4, 8, 6, 10', 'nth term of 3, 7, 11, 15'], 'mean|median|mode|sequence|nth term'], 'Differentiation and integration': [['differentiate 3x^2 + 2x - 5', 'integrate 2x + 3'], 'differentiat|integrat|derivative|calculus'] };
  const topics = () => [...new Set(bank().map(t => t.subject))].map(s => [s, bank().filter(t => t.subject === s).map(t => t.topic)]).concat(TL.solver ? [['Maths', Object.keys(MATHS)]] : []);
  const has = (key) => bank().some(t => t.key === key) || (/^Maths: /.test(key) && !!MATHS[key.slice(7)]);

  function sum(topic) { // one exact maths question, with friendly numbers
    const list = MATHS[topic][0]; let text = '', s = null;
    for (let i = 0; i < 12; i++) {
      text = TL.solver.again(list[Math.floor(Math.random() * list.length)]) || ''; s = text && TL.solver.run(text);
      if (s && !s.miss && !/\b(\d+) and \1\b|\b\d+\/1\b|\b(\d+)\/\2\b/.test(text)) break; s = null;
    }
    if (!s) return null;
    const ask = /^(solve|share|factorise|expand|differentiate|integrate|right|hcf|lcm|mean|gradient|nth|simple)/i.test(text) ? text.charAt(0).toUpperCase() + text.slice(1) : /=|[<>≤≥]/.test(text) ? 'Solve ' + text : 'Work out ' + text;
    const nice = ask.replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/ - /g, ' − ').replace(/^(Hcf|Lcm) of/, (m, k) => 'Find the ' + (k === 'Hcf' ? 'highest common factor' : 'lowest common multiple') + ' of').replace(/^(Mean|Gradient|Nth term|Simple interest)/, (m) => 'Find the ' + m.toLowerCase()).replace(/^Right-angled triangle with sides (.+?), find.*/i, 'A right-angled triangle has short sides of $1. How long is the hypotenuse?');
    return { kind: 'sum', prompt: nice + (/[.?]$/.test(nice) ? '' : '.'), sum: text, answer: s.answer, explain: s.steps.map(x => x.t + (x.m ? ': ' + x.m.replace(/\n/g, ', ') : '')).join('. ') + '.', topic, subject: 'Maths' };
  }

  /* Bank questions for one chosen topic, or for whatever the notes are about. */
  function fromBank(text, o) {
    const lv = { easy: 1, medium: 2, hard: 3 }[o.level] || 2, near = (q) => Math.abs(q.level - lv) * 1.2 + Math.random();
    if (o.topic) {
      if (/^Maths: /.test(o.topic)) { const out = [], seen = new Set(); for (let i = 0; i < 40 && out.length < o.n; i++) { const q = sum(o.topic.slice(7)); if (q && !seen.has(q.prompt)) { seen.add(q.prompt); out.push(q); } } return out; }
      const t = bank().find(x => x.key === o.topic); if (!t) return [];
      return t.qs.slice().sort((a, b) => near(a) - near(b)).map(q => dress(q, t));
    }
    const t = String(text), focus = String(o.focus || ''), need = t.length < 2500 ? 2 : 3;
    const hits = bank().map(b => ({ b, n: b.re.filter(re => re.test(t)).length + 3 * b.re.filter(re => re.test(focus)).length })).filter(x => x.n >= need).sort((a, b) => b.n - a.n).slice(0, 4);
    const top = hits[0] ? hits[0].n : 0, words = new Set(L.tokens(t + ' ' + focus));
    const list = hits.filter(x => x.n >= top * .45).flatMap(({ b, n }) => b.qs.map(q => { const w = L.tokens(q.prompt + ' ' + q.answer), same = w.filter(x => words.has(x)).length / Math.max(1, w.length); return { q: dress(q, b), s: same * 3 + n / top - near(q) * .5, same }; })).filter(x => x.same >= .3);
    const maths = TL.solver ? Object.keys(MATHS).filter(k => { const ws = MATHS[k][1].split('|'); return ws.filter(w => new RegExp('\\b' + w, 'i').test(t + ' ' + focus)).length >= Math.min(2, need); }).slice(0, 3) : [];
    const sums = hits.length > 1 && top >= 6 ? [] : maths.flatMap(k => [sum(k), sum(k), sum(k)]).filter(Boolean);
    return list.sort((a, b) => b.s - a.s).map(x => x.q).concat(sums);
  }
  const dress = (q, t) => ({ kind: 'mc', prompt: q.prompt, options: shuffle(q.options), answer: q.answer, explain: q.explain, topic: t.topic, subject: t.subject, srcTitle: t.topic });

  /* ---------- No internet needed ---------- */
  function offline(m, o) {
    const text = m.sources.map(s => s.text).concat(m.cards.map(c => c.front + ' ' + c.back)).join('\n').slice(0, 200000), want = o.n, kinds = o.kinds || ['mc', 'cloze', 'tf', 'card', 'open'];
    if (o.topic) return fromBank('', o).filter(fair).slice(0, want);
    const own = St.makeTest(m, { n: want + 6, seed: Date.now() % 1e9, kinds }).filter(fair);
    const banked = kinds.includes('mc') ? fromBank(text, Object.assign({}, o, { n: want })).filter(fair) : [];
    const out = [], seen = new Set(), add = (q) => { const k = norm(q.prompt); if (q && !seen.has(k) && out.length < want) { seen.add(k); out.push(q); return true; } return false; };
    let a = 0, b = 0; while (out.length < want && (a < banked.length || b < own.length)) { if (a < banked.length) add(banked[a++]); if (b < own.length) add(own[b++]); } // turn about: understanding, then the notes' own words
    return out;
  }

  /* ---------- Claude ---------- */
  function fromClaude(d, m, o) {
    const one = m.sources.length === 1 ? m.sources[0].title : '';
    return (d.questions || []).map(q => q.type === 'open'
      ? { kind: 'open', prompt: q.question + ' [' + q.marks + ']', answer: q.right, keys: [...new Set(q.points.flatMap(p => St.keyPoints(p)))].slice(0, 9), points: q.points, marks: q.marks, explain: q.why, topic: q.topic, srcTitle: one, by: 'claude' }
      : { kind: 'mc', prompt: q.question, options: shuffle([q.right].concat(q.wrong)), answer: q.right, explain: q.why, topic: q.topic, srcTitle: one, by: 'claude' }).filter(fair);
  }
  function material(m, max) {
    const S = m.sources.slice(0, 6), notes = S.map(s => s.title + '\n' + TL.notecraft.condense(s, Math.floor(max / Math.max(1, S.length)))).join('\n\n');
    return notes || m.cards.slice(0, 80).map(c => c.front + ': ' + c.back).join('\n').slice(0, max);
  }

  /* o: {n, level, focus, topic, kinds, claude, onStep}. Resolves {qs, by, note}. */
  async function make(m, o) {
    let qs = [], by = 'termline', note = '';
    if (o.claude !== false && TL.claude && TL.claude.ready()) {
      const n = Math.min(10, o.n), mc = !o.kinds || o.kinds.includes('mc'), open = !o.kinds || o.kinds.includes('open') ? (mc ? Math.round(n * .3) : n) : 0;
      if (mc || open) try {
        const d = await TL.claude.ask('quiz', { notes: o.topic ? '' : material(m, 13000), topic: o.topic || o.focus || '', n, open, level: o.level || 'medium' }, { onStep: () => o.onStep && o.onStep('Checking every question') });
        qs = fromClaude(d, m, o); if (qs.length) by = 'claude';
      } catch (e) { if (e.why === 'stopped') throw e; note = e.message; }
    }
    if (qs.length < o.n) { const seen = new Set(qs.map(q => norm(q.prompt))); qs = qs.concat(offline(m, o).filter(q => !seen.has(norm(q.prompt)))).slice(0, o.n); }
    return { by, note, qs: qs.map((q, i) => Object.assign({ options: null, keys: null, marks: null, subjectId: null, cardId: null }, q, { id: 'q' + i })) };
  }

  /* Marks written answers with Claude when it is there; otherwise the key points decide (js/study.js). */
  async function markOpen(test) {
    const list = test.qs.filter(q => q.kind === 'open' && String(test.answers[q.id] || '').trim().length > 2);
    if (!list.length || !TL.claude || !TL.claude.ready()) return null;
    const d = await TL.claude.ask('mark', { items: list.map(q => ({ question: q.prompt, marks: q.marks, points: (q.points || [q.answer]).join('; '), answer: test.answers[q.id] })) });
    const out = {}; (d.items || []).forEach(x => { const q = list[x.n - 1]; if (q) out[q.id] = { got: Math.max(0, Math.min(q.marks, x.score | 0)), good: x.good, missing: x.missing, better: x.better }; });
    return out;
  }
  TL.quiz = { fair, topics, has, offline, make, markOpen, material, sum, bank };
})(window.TL = window.TL || {});
