/* The tutor that is part of the app: free, no limits, nothing sent anywhere. It is used for questions the exact solver
   (js/solve-maths.js, js/solve-science.js) does not know.
   1. recall: looks the question up in Termline's own questions and answers (js/bank).
   2. The study brain (js/brain.js) works it out. A small model gets the idea right more often than the sums, so it is
      never trusted with them: it is asked again for one line of arithmetic, which the app works out itself, and every
      sum in its working is checked (proof). If the two answers differ it tries a third time, and the student is told. */
(function (TL) {
  /* ---------- Arithmetic ---------- */
  /* Plain arithmetic only: numbers, + - × ÷ ^ √ % π and brackets. Anything else gives null. */
  function calc(src) {
    const s0 = String(src).replace(/(\d),(?=\d{3}(?!\d))/g, '$1'); if (/\d\s+[\d.]/.test(s0)) return null;
    const s = s0.replace(/[×∙·⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π|\bpi\b/gi, '(3.141592653589793)').replace(/√|\bsqrt\b/gi, 'r').replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)').replace(/\s+/g, '');
    if (!/\d/.test(s) || /[^\d.+\-*/^()r]/.test(s)) return null;
    let i = 0; const bad = () => { throw new Error('not arithmetic'); };
    const atom = () => { if (s[i] === 'r') { i++; return Math.sqrt(atom()); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') bad(); return v; } const m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; return +m[0]; };
    const pow = () => { if (s[i] === '-') { i++; return -pow(); } if (s[i] === '+') { i++; return pow(); } const v = atom(); if (s[i] === '^') { i++; return Math.pow(v, pow()); } return v; };
    const prod = () => { let v = pow(); for (;;) { if (s[i] === '*') { i++; v *= pow(); } else if (s[i] === '/') { i++; v /= pow(); } else if (s[i] === '(' || s[i] === 'r') v *= pow(); else return v; } };
    const sum = () => { let v = prod(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = prod(); v = o === '+' ? v + w : v - w; } return v; };
    try { const v = sum(); return i === s.length && Number.isFinite(v) ? v : null; } catch (e) { return null; }
  }
  const UNIT = /([\d)²³%])\s*(?!sqrt|and\b|or\b|of\b|to\b|from\b)((?:[a-zA-Z°Ω]{2,}|[mgsNJWVAKhΩ°C](?![a-zA-Z]))(?:[²³]|\^-?\d)?(?:\s*\/\s*[a-zA-Z°Ω]+(?:[²³]|\^-?\d)?)*)/g;
  const noUnits = (s) => String(s).replace(/[$£€]/g, '').replace(UNIT, '$1');
  const same = (l, r, shown) => { // is r a fair way to write l? Whole numbers must match, decimals may be rounded
    if (Math.abs(l - r) <= Math.max(1e-9, Math.abs(l) * 1e-9)) return true;
    const dp = (/\.(\d+)/.exec(shown) || ['', ''])[1].length; if (Number.isInteger(+l.toFixed(9)) && Math.abs(l) < 1e4) return false;
    return Math.abs(l - r) <= .5 * Math.pow(10, -dp) * 1.02 || [2, 3, 4].some(p => +l.toPrecision(p) === r) || (dp > 0 && Math.abs(l - r) <= Math.abs(l) * .002);
  };
  /* Checks every "sum = number" in some working. Returns how many it could check and the ones that are wrong. */
  function proof(text) {
    const out = { n: 0, bad: [] };
    String(text).split(/\n|;|, (?=\D)/).forEach(line => {
      const p = noUnits(line).split(/=|≈/);
      for (let i = 0; i + 1 < p.length; i++) {
        const L = /[\d.,()+\-−–×*÷/^²³√π%\s]+$/.exec(p[i]), R = /^[\d.,()+\-−–×*÷/^²³√π%\s]+/.exec(p[i + 1]); if (!L || !R) continue;
        const l = L[0].trim(), r = R[0].trim().replace(/[.,+\-−–×*÷/(\s]+$/, ''), before = p[i].slice(0, L.index).slice(-1), after = p[i + 1].slice(R[0].length).charAt(0);
        if (!/\d.*[+\-−–×*÷/^²³√%(].*\d|\d[²³]|√/.test(l) || /[a-zA-Z]/.test(before) && /^[^(\d√-]/.test(l) || /[a-zA-Z]/.test(after) && !/\s$/.test(R[0])) continue;
        const a = calc(l), b = calc(r); if (a === null || b === null) continue;
        out.n++; if (!same(a, b, r)) out.bad.push({ sum: l, said: r, is: TL.solver ? TL.solver.sig(a) : String(+a.toPrecision(4)) });
      }
    });
    return out;
  }

  /* ---------- Termline's own answers ---------- */
  let index = null;
  const words = (t) => [...new Set(TL.logic.tokens(String(t)))];
  function build() {
    const list = TL.quiz.bank().flatMap(t => t.qs.map(q => ({ t, q, p: words(q.prompt), all: words([q.prompt, q.answer, q.explain, t.topic].join(' ')) }))), df = {};
    list.forEach(x => x.all.forEach(w => { df[w] = (df[w] || 0) + 1; }));
    return { list, idf: (w) => Math.log(1 + list.length / (1 + (df[w] || 0))) };
  }
  /* { sure: the same question is in the bank, near: the closest one, facts: true sentences about the topic } */
  function recall(text) {
    if (!TL.quiz || !TL.bank) return { facts: [] };
    index = index || build(); const { list, idf } = index, T = words(text), sum = (a) => a.reduce((n, w) => n + idf(w), 0), tw = sum(T); if (!tw) return { facts: [] };
    const rank = list.map(x => ({ x, both: 2 * sum(T.filter(w => x.p.includes(w))) / (tw + sum(x.p)), cover: sum(T.filter(w => x.all.includes(w))) / tw })).sort((a, b) => (b.both + b.cover) - (a.both + a.cover)), top = rank[0];
    const alone = (q) => !/^which of (these|the following)|\b(shown|below|this (graph|diagram))\b/i.test(q.prompt), best = rank.find(r => alone(r.x.q));
    return { sure: best && best.both >= .78 && best.cover >= .8 ? best.x : null, near: best && T.length > 1 && best.cover >= .66 ? best.x : null,
      facts: top && top.cover >= .34 ? rank.slice(0, 5).filter(r => r.cover >= .34).map(r => r.x.q.prompt + ' ' + r.x.q.answer + '. ' + (r.x.q.explain || '')) : [] };
  }
  function fromBank(x, text, how) {
    const more = x.t.qs.filter(q => q !== x.q && !/^which of (these|the following)/i.test(q.prompt)), next = more[Math.floor(Math.random() * more.length)];
    return { by: 'bank', checked: how, read: text, topic: x.t.subject + ': ' + x.t.topic, idea: '', steps: [{ t: how === 'near' ? 'The question it answers' : 'Why', m: how === 'near' ? x.q.prompt : x.q.explain || x.q.answer, why: how === 'near' ? x.q.explain : '' }], answer: x.q.answer, check: '', trap: '', next: next ? next.prompt : '', nextAnswer: next ? next.answer : '' };
  }

  /* ---------- The study brain ---------- */
  const plain = (s) => String(s).replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)').replace(/\\times|\\cdot/g, '×').replace(/\\div/g, '÷').replace(/\\sqrt\{([^{}]+)\}/g, '√($1)').replace(/\\(?:text|mathrm|boxed)\{([^{}]*)\}/g, '$1').replace(/\\[()[\]]|\\,|\*\*|__|`/g, '').replace(/\\(approx)/g, '≈').replace(/\\([a-zA-Z]+)/g, '$1').replace(/^#+\s*/gm, '').replace(/\^\{([^{}]+)\}/g, '^$1').replace(/\^2(?!\d)/g, '²').replace(/\^3(?!\d)/g, '³');
  /* Reads "Idea: … 1. … Answer: …", finished or half written. */
  function parse(out) {
    const r = { idea: '', steps: [], answer: '' }; let at = null;
    plain(out).split('\n').forEach(raw => {
      const l = raw.trim(); if (!l) return; let m;
      if ((m = /^idea\s*:\s*(.*)/i.exec(l))) { r.idea = m[1]; at = 'idea'; }
      else if ((m = /^(?:final\s+)?answer\s*:\s*(.*)/i.exec(l))) { r.answer = m[1]; at = 'answer'; }
      else if ((m = /^(?:step\s*)?\d+\s*[.):]\s*(.+)/i.exec(l))) { const k = /^([^:=]{3,90}?):\s+(.+)$/.exec(m[1]); r.steps.push(k ? { t: k[1], m: k[2], why: '' } : { t: m[1], m: '', why: '' }); at = 'step'; }
      else if (at === 'step') { const s = r.steps[r.steps.length - 1]; s.m += (s.m ? '\n' : '') + l; }
      else if (at === 'answer' && !r.answer) r.answer = l; else if (at === 'idea' && !r.idea) r.idea = l;
    });
    r.steps = r.steps.slice(0, 9); r.answer = r.answer.replace(/^\s*[-•]\s*/, '').trim(); return r;
  }
  /* A small model often explains well but forgets the layout. Its plain sentences are still the answer, so keep them. */
  function loose(out, r) {
    const free = plain(out).split('\n').map(l => l.trim()).filter(l => l && !/^(?:step\s*)?\d+\s*[.):]/i.test(l) && !/^(?:idea|(?:final\s+)?answer)\s*:\s*$/i.test(l)).map(l => l.replace(/^(?:idea|(?:final\s+)?answer)\s*:\s*/i, '').replace(/^[-•*]\s*/, '')).filter(l => /[a-z]{3}/i.test(l) && l !== r.idea);
    return r.answer ? r : Object.assign(r, { answer: free.join(' ').slice(0, 900) || (r.steps.length ? 'See the points above' : r.idea) });
  }
  const isSum = (t) => /\d/.test(t) && /\b(how (much|many|long|far|fast|old|tall|high|big|heavy|often)|calculate|find|work out|what (is|was|will|are)|determine|total|cost|percent|probability|average|estimate|evaluate|solve)\b/i.test(t);
  const WORK = 'You are a careful maths and science tutor for 15 year olds. Solve the question yourself. Reply in exactly this layout and write nothing else:\nIdea: one plain sentence saying which rule or formula to use\n1. what you do: the working with its numbers and units\n2. what you do next: the working\nAnswer: only the final answer with its unit\nUse 2 to 6 steps. Write each sum in full, as in 12 × 3 = 36. No LaTeX and no bold.\n\nFor the question "A shop sells pens at $2 each and a book for $5. Sam buys 3 pens and the book. How much does he pay?" the reply is:\nIdea: Find the cost of the pens, then add the book.\n1. Cost of the pens: 3 × 2 = 6 dollars\n2. Add the book: 6 + 5 = 11 dollars\nAnswer: $11';
  const LINE = 'Turn the question into ONE line of arithmetic that gives its answer. Use only numbers, + - * / ^ ( ) and sqrt( ). No words, no letters, no units, no equals sign, no explanation.\nQuestion: A shop sells pens at $2 each and a book for $5. Sam buys 3 pens and the book. How much does he pay?\n3*2+5\nQuestion: A $80 coat is reduced by 15%. What is the sale price?\n80*(1-15/100)';
  const TELL = 'You are a kind, expert teacher for 15 year olds (O level). Answer the question correctly. Reply in exactly this layout and write nothing else:\nIdea: the main idea in one plain sentence\n1. short point: one sentence that explains it\n2. short point: one sentence that explains it\nAnswer: the full answer in one or two sentences, with the key words an examiner looks for\nUse 2 to 4 points. If you are not sure of something, leave it out. No bold.';
  const lineOf = (out) => { for (const l of plain(out).split('\n')) { const v = calc(noUnits(l.replace(/=.*$/, '').replace(/^[^\d(√s-]+/i, ''))); if (v !== null) return v; } return null; };
  const has = (v, said) => v !== null && TL.solver.matches({ values: [v], answer: '' }, noUnits(said));
  const only = (said) => { const n = noUnits(said).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/-?\d+(?:\.\d+)?/g); return n && n.length === 1 ? +n[0] : null; };

  async function solve(text, o) {
    o = o || {}; const say = o.onStep || (() => {}), stopped = o.stopped || (() => false), quit = () => { if (stopped()) throw Object.assign(new Error('Stopped'), { why: 'stopped' }); };
    const known = recall(text), brain = !!(TL.brain && TL.brain.ready());
    if (known.sure) return fromBank(known.sure, text, 'sure');
    if (!brain) return !isSum(text) && known.near ? fromBank(known.near, text, 'near') : null;
    const give = (r, checked) => ({ by: 'brain', checked, read: text, topic: '', idea: r.idea, steps: r.steps, answer: r.answer, check: '', trap: '', next: '', nextAnswer: '' });
    const live = (x) => { if (o.onLive) { const r = parse(x); o.onLive(isSum(text) ? r : loose(x, r)); } };
    if (!isSum(text)) {
      const said = await TL.brain.ask(TELL + (known.facts.length ? '\n\nFacts that are true (use the ones that fit the question):\n- ' + known.facts.slice(0, 4).join('\n- ') : ''), text, { temperature: .2, maxTokens: 420, onText: live }), r = loose(said, parse(said)); quit();
      return r.answer ? give(r, known.facts.length ? 'helped' : '') : null;
    }
    const tryIt = async (temperature, extra) => { const r = parse(await TL.brain.ask(WORK, text + (extra || ''), { temperature, maxTokens: 520, onText: live })); quit(); r.proof = proof(r.steps.map(s => s.m || s.t).join('\n')); return r; };
    let a = await tryIt(.1); say('line');
    const v = lineOf(await TL.brain.ask(LINE, 'Question: ' + text, { temperature: 0, maxTokens: 60 })); quit();
    if (!a.proof.bad.length && has(v, a.answer)) return give(a, 'ways');
    say(a.proof.bad.length ? 'slip' : 'again');
    const slip = a.proof.bad[0], b = await tryIt(slip ? .1 : .6, slip ? '\n\n(Take care: ' + slip.sum + ' = ' + slip.is + ', not ' + slip.said + '.)' : '');
    if (!b.proof.bad.length && has(v, b.answer)) return give(b, 'ways');
    const same2 = only(a.answer) !== null && has(only(a.answer), b.answer);
    if (!b.proof.bad.length && same2) return give(b, 'settled');
    return give(b.proof.bad.length && !a.proof.bad.length ? a : b.answer ? b : a, 'unsure');
  }
  TL.own = { solve, recall, proof, calc, parse, loose, isSum, lineOf };
})(window.TL = window.TL || {});
