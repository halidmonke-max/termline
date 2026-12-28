/* The solver, part 1: maths. Real algebra on exact fractions, never a guess: each answer is put back into the
   question to prove it, and every step says what was done and why.
   TL.solver.run(text) -> { kind, topic, read, answer, values, steps: [{ t, m, why }], check, graph } or { miss }.
   Part 2 (js/solve-science.js) adds physics and chemistry. No DOM here: tests/solve.test.js covers it. */
(function (TL) {
  class Miss extends Error {}
  const miss = (m, words) => { const e = new Miss(m); e.words = !!words; throw e; };

  /* ---------- Exact fractions ---------- */
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
  const fr = (n, d) => {
    d = d == null ? 1 : d; if (!d) miss('That divides by zero, which has no answer.');
    if (Math.abs(n) > 9e14 || Math.abs(d) > 9e14) miss('Those numbers are too big for me to keep exact.');
    if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g || 0, d: d / g };
  };
  const add = (a, b) => fr(a.n * b.d + b.n * a.d, a.d * b.d), neg = (a) => fr(-a.n, a.d), sub = (a, b) => add(a, neg(b));
  const mul = (a, b) => fr(a.n * b.n, a.d * b.d), div = (a, b) => fr(a.n * b.d, a.d * b.n), val = (a) => a.n / a.d;
  const zero = (a) => a.n === 0, same = (a, b) => a.n === b.n && a.d === b.d, ONE = fr(1);
  const toFr = (s) => { const [i, f] = String(s).split('.'); return f ? fr(+(i + f), 10 ** f.length) : fr(+i); };

  /* ---------- Writing numbers the way a textbook does ---------- */
  let dec = false; // the question uses decimals, so the answer does too
  const minus = (s) => String(s).replace(/-/g, '−');
  function sig(x, n) { // three significant figures unless told otherwise, never in e-notation
    if (!isFinite(x)) return String(x); if (x === 0) return '0';
    const p = Math.floor(Math.log10(Math.abs(x))), k = Math.max(0, (n || 3) - 1 - p);
    if (p >= 7 || p < -4) { const m = x / 10 ** p; return minus(String(+m.toFixed(2))) + ' × 10' + sup(p); }
    return minus(String(+(k > 0 ? x.toFixed(Math.min(12, k)) : String(Math.round(x / 10 ** (p - (n || 3) + 1)) * 10 ** Math.max(0, p - (n || 3) + 1))))); // 3 s.f. for long numbers too
  }
  const neat = (x) => { const r = +x.toFixed(4); return Math.abs(r - x) < 1e-9 ? minus(String(r)) : sig(x); }; // exact when it is short, else 3 s.f.
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '/': 'ᐟ' };
  const sup = (n) => String(n).split('').map(c => SUP[c] || c).join('');
  const finite = (d) => { while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d === 1; };
  const show = (f) => (f.d === 1 ? minus(f.n) : dec && finite(f.d) ? minus(String(+val(f).toFixed(8))) : minus(f.n + '/' + f.d));
  const bracket = (s) => (/^−|\//.test(s) ? '(' + s + ')' : s);

  /* ---------- Reading ---------- */
  function clean(t) {
    return String(t).replace(/[−–—]/g, '-').replace(/[×⋅·∙]/g, '*').replace(/[⁰¹²³⁴-⁹]+/g, (m) => '^' + [...m].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''))
      .replace(/√\s*\(/g, 'sqrt(').replace(/√\s*(\d+(?:\.\d+)?|[a-z])/gi, 'sqrt($1)').replace(/½/g, '(1/2)').replace(/¼/g, '(1/4)').replace(/¾/g, '(3/4)').replace(/π/g, 'pi').replace(/≤/g, '<=').replace(/≥/g, '>=')
      .replace(/\*\*/g, '^').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
  }
  const FN = ['sqrt', 'sin', 'cos', 'tan', 'log', 'ln'];
  function tokens(s) {
    const out = []; let i = 0;
    while (i < s.length) {
      const c = s[i]; let m;
      if (c === ' ') { i++; continue; }
      if ((m = s.slice(i).match(/^(\d+(?:\.\d+)?|\.\d+)/))) { out.push({ k: 'n', v: m[1][0] === '.' ? '0' + m[1] : m[1] }); i += m[1].length; continue; }
      if ((m = s.slice(i).match(new RegExp('^(' + FN.join('|') + '|pi)(?![a-z])', 'i')))) { out.push({ k: m[1].toLowerCase() === 'pi' ? 'pi' : 'f', v: m[1].toLowerCase() }); i += m[1].length; continue; }
      if (/[a-z]/i.test(c)) { if (/^[a-z]{3,}/i.test(s.slice(i))) miss('I cannot read "' + s.slice(i).match(/^[a-z]+/i)[0] + '" as maths.', true); out.push({ k: 'v', v: c }); i++; continue; }
      if (c === '÷') { out.push({ k: '/', dv: 1 }); i++; continue; }
      if ('+-*/^()'.includes(c)) { out.push({ k: c }); i++; continue; }
      miss('I cannot read "' + c + '" as maths.');
    }
    return out;
  }
  /* A small parser. Nodes: {n: fraction}, {v: letter}, {o: + - * / ^, a, b}, {o: 'neg', a}, {f: name, a}, {pi: 1}. p marks brackets. */
  function parse(text) {
    const t = tokens(text); let i = 0; if (!t.length) miss('There is nothing to work out yet.');
    const at = (k) => t[i] && t[i].k === k;
    const sum = () => { let a = term(); while (at('+') || at('-')) { const o = t[i++].k; a = { o, a, b: term() }; } return a; };
    const term = () => { let a = unary(); for (;;) { if (at('*') || at('/')) { const q = t[i++]; a = Object.assign({ o: q.k, a, b: unary() }, q.dv && { dv: 1 }); } else if (t[i] && ['n', 'v', '(', 'f', 'pi'].includes(t[i].k)) a = { o: '*', a, b: power(), im: true }; else return a; } };
    const unary = () => { if (at('-')) { i++; return { o: 'neg', a: unary() }; } if (at('+')) { i++; return unary(); } return power(); };
    const power = () => { const a = atom(); if (at('^')) { i++; const neg_ = at('-') && ++i; const b = atom(true); return { o: '^', a, b: neg_ ? { o: 'neg', a: b } : b }; } return a; };
    const atom = (up) => { // 3/4 written with whole numbers is one fraction, so 3/4 ÷ 2/5 means what it looks like
      if (!up && at('n') && t[i + 1] && t[i + 1].k === '/' && !t[i + 1].dv && t[i + 2] && t[i + 2].k === 'n' && !(t[i + 3] && t[i + 3].k === '^') && !/\./.test(t[i].v + t[i + 2].v) && +t[i + 2].v > 1) { const a = +t[i].v, b = +t[i + 2].v; i += 3; return { n: fr(a, b), raw: a + '/' + b }; }
      const x = t[i++]; if (!x) miss('It looks unfinished. Check the end of the question.');
      if (x.k === 'n') return { n: toFr(x.v) }; if (x.k === 'v') return { v: x.v }; if (x.k === 'pi') return { pi: 1 };
      if (x.k === 'f') { const a = at('(') ? atom() : power(); return { f: x.v, a }; }
      if (x.k === '(') { const e = sum(); if (!at(')')) miss('A bracket is not closed.'); i++; return Object.assign({}, e, { p: 1 }); }
      return miss('Check the signs: something is missing next to "' + (x.k === '*' ? '×' : x.k) + '".');
    };
    const e = sum(); if (i < t.length) miss('A bracket is in the wrong place.');
    return e;
  }
  const vars = (e, out) => { out = out || new Set(); if (e.v) out.add(e.v); if (e.a) vars(e.a, out); if (e.b) vars(e.b, out); return out; };
  const RANK = { '+': 1, '-': 1, '*': 2, '/': 2, neg: 2, '^': 4 };
  function str(e) {
    const wrap = (x, need) => (need ? '(' + str(x) + ')' : str(x));
    if (e.n) return e.raw || show(e.n); if (e.v) return e.v; if (e.pi) return 'π';
    if (e.f) return (e.f === 'sqrt' ? '√' : e.f + ' ') + (e.a.n && e.a.n.d === 1 || e.a.v ? str(e.a) : '(' + str(e.a) + ')');
    const r = RANK[e.o], low = (x) => x.o && RANK[x.o] < r, frac = (x) => x.n && (x.n.d > 1 && !dec || x.n.n < 0);
    if (e.o === 'neg') return '−' + wrap(e.a, low(e.a));
    if (e.o === '^') { const b = e.b.n && e.b.n.d === 1 ? sup(e.b.n.n) : e.b.o === 'neg' && e.b.a.n ? sup('-' + e.b.a.n.n) : '^(' + str(e.b) + ')'; return wrap(e.a, e.a.o || frac(e.a)) + b; }
    if (e.o === '*') { const tight = (e.b.v || e.b.p || e.b.f || e.b.o === '^' && !e.b.a.n) && !(e.a.o && RANK[e.a.o] < 2) || e.a.p && e.b.p; return wrap(e.a, low(e.a) || frac(e.a) && e.a.n.d > 1) + (tight ? '' : ' × ') + wrap(e.b, low(e.b) || frac(e.b)); }
    if (e.o === '/') return wrap(e.a, low(e.a)) + (dec || e.dv || (e.a.n && e.b.n) ? ' ÷ ' : '/') + wrap(e.b, low(e.b) || e.b.o === '*' || e.b.o === '/' || frac(e.b));
    return str(e.a) + (e.o === '+' ? ' + ' : ' − ') + wrap(e.b, e.o === '-' && e.b.o && RANK[e.b.o] === 1 || e.b.n && e.b.n.n < 0 || e.b.o === 'neg');
  }
  const pretty = (s) => { try { return str(parse(s)); } catch (e) { return minus(s).replace(/\*/g, ' × '); } };
  function num(e) { // as a decimal
    if (e.n) return val(e.n); if (e.pi) return Math.PI; if (e.v) miss('There is still a letter in it.');
    if (e.f) { const a = num(e.a), R = Math.PI / 180, r = { sqrt: Math.sqrt(a), sin: Math.sin(a * R), cos: Math.cos(a * R), tan: Math.abs(Math.abs(a % 180) - 90) < 1e-9 ? NaN : Math.tan(a * R), log: Math.log10(a), ln: Math.log(a) }[e.f]; if (!isFinite(r) || Number.isNaN(r)) miss('That has no real answer.'); return Math.abs(r) < 1e-12 ? 0 : +r.toPrecision(14); }
    if (e.o === 'neg') return -num(e.a);
    const a = num(e.a), b = num(e.b); if (e.o === '/' && b === 0) miss('That divides by zero, which has no answer.');
    return e.o === '+' ? a + b : e.o === '-' ? a - b : e.o === '*' ? a * b : e.o === '/' ? a / b : a ** b;
  }

  /* ---------- Polynomials: a list of { c: fraction, e: {x: 2, y: 1} } ---------- */
  const keyOf = (e) => Object.keys(e).filter(k => e[k]).sort().map(k => k + '^' + e[k]).join(' ');
  function tidy(list) {
    const m = new Map(); list.forEach(t => { const k = keyOf(t.e), o = m.get(k); if (o) o.c = add(o.c, t.c); else m.set(k, { c: t.c, e: Object.fromEntries(Object.entries(t.e).filter(x => x[1])) }); });
    const deg = (t) => Object.values(t.e).reduce((a, b) => a + b, 0);
    return [...m.values()].filter(t => !zero(t.c)).sort((a, b) => deg(b) - deg(a) || (keyOf(a.e) < keyOf(b.e) ? -1 : 1));
  }
  const pAdd = (a, b) => tidy(a.concat(b)), pScale = (a, c) => tidy(a.map(t => ({ c: mul(t.c, c), e: t.e }))), pSub = (a, b) => pAdd(a, pScale(b, fr(-1)));
  const eAdd = (a, b, s) => { const o = Object.assign({}, a); Object.keys(b).forEach(k => { o[k] = (o[k] || 0) + b[k] * (s || 1); }); return o; };
  const pMul = (a, b) => { const o = []; a.forEach(x => b.forEach(y => o.push({ c: mul(x.c, y.c), e: eAdd(x.e, y.e) }))); return tidy(o); };
  function poly(e) {
    if (e.n) return tidy([{ c: e.n, e: {} }]); if (e.v) return [{ c: ONE, e: { [e.v]: 1 } }];
    if (e.f || e.pi) miss('That kind of equation is beyond me for now.');
    if (e.o === 'neg') return pScale(poly(e.a), fr(-1));
    const a = poly(e.a);
    if (e.o === '^') { const b = poly(e.b), k = b.length ? b[0].c.n : 0; if (b.length > 1 || b[0] && (b[0].c.d > 1 || keyOf(b[0].e)) || Math.abs(k) > 12) miss('That power is beyond me for now.'); if (k < 0) { if (a.length !== 1) miss('That power is beyond me for now.'); return [{ c: powF(a[0].c, k), e: Object.fromEntries(Object.entries(a[0].e).map(x => [x[0], x[1] * k])) }]; } let r = [{ c: ONE, e: {} }]; for (let i = 0; i < k; i++) r = pMul(r, a); return r; }
    const b = poly(e.b);
    if (e.o === '+') return pAdd(a, b); if (e.o === '-') return pSub(a, b); if (e.o === '*') return pMul(a, b);
    if (!b.length) miss('That divides by zero, which has no answer.'); if (b.length > 1) miss('I cannot divide by brackets with a letter in them yet.');
    return tidy(a.map(t => ({ c: div(t.c, b[0].c), e: eAdd(t.e, b[0].e, -1) })));
  }
  const powF = (f, k) => { const g = k < 0 ? div(ONE, f) : f; return fr(g.n ** Math.abs(k), g.d ** Math.abs(k)); };
  const mono = (e) => Object.keys(e).sort().map(k => k + (e[k] === 1 ? '' : sup(e[k]))).join('');
  function pStr(p) {
    if (!p.length) return '0';
    return p.map((t, i) => {
      const m = mono(t.e), a = fr(Math.abs(t.c.n), t.c.d), c = show(a), body = m ? (same(a, ONE) ? m : (/\//.test(c) ? '(' + c + ')' : c) + m) : c;
      return (i ? (t.c.n < 0 ? ' − ' : ' + ') : t.c.n < 0 ? '−' : '') + body;
    }).join('');
  }
  const co = (p, x, k) => { const t = p.find(q => (q.e[x] || 0) === k && Object.keys(q.e).every(z => z === x)); return t ? t.c : fr(0); };
  const degree = (p, x) => p.reduce((m, t) => Math.max(m, t.e[x] || 0), 0);
  const put = (p, o) => p.reduce((s, t) => add(s, Object.keys(t.e).reduce((c, k) => mul(c, powF(o[k], t.e[k])), t.c)), fr(0));
  const denLcm = (...ps) => ps.reduce((m, p) => p.reduce((q, t) => lcm(q, t.c.d), m), 1);

  /* ---------- One letter, one equals sign ---------- */
  function linearSteps(L, R, x, steps, raw) {
    let l = L, r = R; const line = () => pStr(l) + ' = ' + pStr(r);
    if (raw && raw.br) steps.push({ t: 'Multiply out the brackets', m: line(), why: 'Everything inside a bracket is multiplied by what is in front of it.' });
    else if (raw && raw.messy) steps.push({ t: 'Tidy each side', m: line(), why: 'Add up the like terms so each side is as short as possible.' });
    const k = dec ? 1 : denLcm(l, r);
    if (k > 1) { l = pScale(l, fr(k)); r = pScale(r, fr(k)); steps.push({ t: 'Multiply every term by ' + k, m: line(), why: k + ' is the smallest number every bottom divides into, so the fractions disappear.' }); }
    if (zero(co(l, x, 1)) && !zero(co(r, x, 1))) { [l, r] = [r, l]; steps.push({ t: 'Swap the two sides', m: line(), why: 'If two things are equal, it does not matter which is written first. Now ' + x + ' is on the left.' }); }
    const cx = co(r, x, 1), b = co(l, x, 0);
    if (!zero(cx)) { const q = [{ c: cx, e: { [x]: 1 } }]; l = pSub(l, q); r = pSub(r, q); steps.push({ t: (cx.n > 0 ? 'Take ' + pStr(q) + ' from' : 'Add ' + pStr(pScale(q, fr(-1))) + ' to') + ' both sides', m: line(), why: 'This gathers every ' + x + ' on the left. Doing the same to both sides keeps them equal.' }); }
    if (!zero(b)) { const q = [{ c: b, e: {} }]; l = pSub(l, q); r = pSub(r, q); steps.push({ t: (b.n > 0 ? 'Take ' + show(b) + ' from' : 'Add ' + show(neg(b)) + ' to') + ' both sides', m: line(), why: 'Now only the ' + x + ' term is left on this side.' }); }
    const a = co(l, x, 1), c = co(r, x, 0);
    if (zero(a)) return { none: !zero(c) };
    const v = div(c, a);
    if (!same(a, ONE)) steps.push({ t: a.d > 1 || dec && a.d === 1 && false ? 'Divide both sides by ' + show(a) : 'Divide both sides by ' + show(a), m: x + ' = ' + show(v), why: x + ' is multiplied by ' + show(a) + ', and dividing undoes multiplying.' });
    return { v };
  }
  const rawOf = (s, p) => ({ br: /\)/.test(s) && /[a-z]/i.test(s) && /\d\s*\*?\(|\)\s*\*?\(|[a-z]\(|\)\^|-\s*\(/i.test(s), messy: pStr(p) !== pretty(s) });
  const joinRaw = (a, b) => ({ br: a.br || b.br, messy: a.messy || b.messy });
  const both = (v) => (v.d > 1 && !dec ? show(v) + ' (' + sig(val(v)) + ')' : show(v));

  function equation(ls, rs) {
    const le = parse(ls), re = parse(rs), xs = [...vars(le, vars(re))];
    if (xs.length !== 1) return xs.length ? miss('There is more than one letter. Give me one more equation for each extra letter.') : miss('There is no letter to find.');
    const x = xs[0], L = poly(le), R = poly(re), read = pretty(ls) + ' = ' + pretty(rs), steps = [];
    const low = Math.min(0, ...L.concat(R).map(t => t.e[x] || 0));
    if (low < 0) { // x on the bottom: multiply through
      const m = [{ c: ONE, e: { [x]: -low } }], l2 = pMul(L, m), r2 = pMul(R, m); if (Math.max(degree(l2, x), degree(r2, x)) > 2) miss('That equation is beyond me for now.');
      const s = polyEquation(l2, r2, x, [{ t: 'Multiply every term by ' + pStr(m), m: pStr(l2) + ' = ' + pStr(r2), why: x + ' is on the bottom of a fraction. Multiplying by it clears the fraction (' + x + ' cannot be 0).' }], null);
      s.exact = s.exact && s.exact.filter(v => !zero(v)); return finish(s, read, x, L, R);
    }
    return finish(polyEquation(L, R, x, steps, joinRaw(rawOf(ls, L), rawOf(rs, R))), read, x, L, R);
  }
  function finish(s, read, x, L, R) {
    s.read = 'Solve ' + read;
    if (s.exact && s.exact.length) { const v = s.exact[0], o = { [x]: v }; s.check = { t: 'Put ' + x + ' = ' + show(v) + ' back in', m: 'Left side = ' + show(put(L, o)) + ', right side = ' + show(put(R, o)) }; s.proved = s.exact.every(q => same(put(L, { [x]: q }), put(R, { [x]: q }))); }
    else if (s.values.length) { const f = (P, q) => P.reduce((a, t) => a + val(t.c) * q ** (t.e[x] || 0), 0), q = s.values[0]; s.check = { t: 'Put ' + x + ' = ' + sig(q, 5) + ' back in', m: 'Left side ≈ ' + sig(+f(L, q).toFixed(6)) + ', right side ≈ ' + sig(+f(R, q).toFixed(6)) }; s.proved = Math.abs(f(L, q) - f(R, q)) < 1e-6 * (1 + Math.abs(f(R, q))); }
    return s;
  }
  function polyEquation(L, R, x, steps, raw) {
    const P = pSub(L, R), d = degree(P, x);
    if (d === 0) { if (P.length) return { kind: 'linear', topic: 'algebra', title: 'Equation', answer: 'No solution', values: [], steps: steps.concat({ t: 'Compare the two sides', m: pStr(L) + ' = ' + pStr(R), why: 'The ' + x + ' terms cancel and leave something false, so no value of ' + x + ' works.' }) }; return { kind: 'linear', topic: 'algebra', title: 'Identity', answer: 'True for every ' + x, values: [], steps: steps.concat({ t: 'Compare the two sides', m: pStr(L) + ' = ' + pStr(R), why: 'Both sides are the same expression.' }) }; }
    if (d === 1) { const r = linearSteps(L, R, x, steps, raw); return { kind: 'linear', topic: 'algebra', title: 'Linear equation', answer: x + ' = ' + both(r.v), values: [val(r.v)], exact: [r.v], steps }; }
    if (d === 2) return quadratic(L, R, x, steps, raw);
    // x^n = k, or a cubic with a whole-number root
    const top = P.find(t => (t.e[x] || 0) === d);
    if (P.length <= 2 && (P.length === 1 || !(P[1].e[x] || 0))) { const k = P[1] ? div(neg(P[1].c), top.c) : fr(0), v = val(k), root = Math.sign(v) * Math.abs(v) ** (1 / d); if (v < 0 && d % 2 === 0) return { kind: 'power', topic: 'algebra', title: 'Power equation', answer: 'No real solution', values: [], steps: steps.concat({ t: 'Look at the sign', m: x + sup(d) + ' = ' + show(k), why: 'An even power is never negative.' }) };
      const w = Math.round(root), ex = Math.abs(w ** d - v) < 1e-9, two = d % 2 === 0 && v !== 0; steps.push({ t: 'Get ' + x + sup(d) + ' on its own', m: x + sup(d) + ' = ' + show(k), why: 'Undo the adding first, then the multiplying.' }, { t: 'Take the ' + (d === 3 ? 'cube' : d + 'th') + ' root', m: x + ' = ' + (two ? '±' : '') + (ex ? minus(w) : sig(root)), why: 'A root undoes a power.' + (two ? ' An even power has a positive and a negative root.' : '') });
      return { kind: 'power', topic: 'algebra', title: 'Power equation', answer: x + ' = ' + (two ? '±' : '') + (ex ? minus(w) : sig(root) + ' (3 s.f.)'), values: two ? [root, -root] : [root], exact: ex ? (two ? [fr(w), fr(-w)] : [fr(w)]) : null, steps }; }
    if (d === 3) return cubic(P, x, steps);
    return miss('That power is beyond me for now.');
  }
  const isSq = (n) => n >= 0 && Number.isInteger(Math.sqrt(n));
  const pull = (n) => { let k = 1; for (let i = Math.floor(Math.sqrt(n)); i > 1; i--) if (n % (i * i) === 0) { k = i; break; } return [k, n / (k * k)]; }; // √n = k√m
  const lin = (a, b, x) => '(' + pStr(tidy([{ c: fr(a), e: { [x]: 1 } }, { c: fr(b), e: {} }])) + ')';
  function factorQuad(a, b, c) { // whole numbers: a x² + b x + c = (p x + q)(r x + s), or null
    const D = b * b - 4 * a * c; if (!isSq(D)) return null;
    const r1 = fr(-b + Math.sqrt(D), 2 * a), r2 = fr(-b - Math.sqrt(D), 2 * a), k = a / (r1.d * r2.d); // the common factor is already out, so k is ±1
    return { k, f: [[r1.d, -r1.n], [r2.d, -r2.n]], roots: same(r1, r2) ? [r1] : [r1, r2] };
  }
  function whole(P, x) { const k = denLcm(P), W = pScale(P, fr(k)), g = W.reduce((m, t) => gcd(m, t.c.n), 0) || 1; return { k, g, W, p: [co(W, x, 2).n / g, co(W, x, 1).n / g, co(W, x, 0).n / g] }; }
  function split(a, b, c) { for (let m = -Math.abs(a * c) - Math.abs(b); m <= Math.abs(a * c) + Math.abs(b); m++) if (m * (b - m) === a * c) return [Math.max(m, b - m), Math.min(m, b - m)]; return null; }
  function quadratic(L, R, x, steps, raw) {
    let P = pSub(L, R); const w = whole(P, x); let [a, b, c] = w.p; const flip = a < 0; if (flip) { a = -a; b = -b; c = -c; }
    const Q = tidy([{ c: fr(a), e: { [x]: 2 } }, { c: fr(b), e: { [x]: 1 } }, { c: fr(c), e: {} }]), keep = dec; dec = false;
    if (raw && raw.br) steps.push({ t: 'Multiply out the brackets', m: pStr(L) + ' = ' + pStr(R), why: 'A quadratic is easiest to solve once it is laid out in order.' });
    if (R.length || w.k > 1 || w.g > 1 || flip) steps.push({ t: 'Move everything to one side', m: pStr(Q) + ' = 0', why: 'With 0 on the right' + (w.k > 1 || w.g > 1 ? ' (and the whole line scaled to the smallest whole numbers)' : '') + ', it can be factorised or put in the formula.' });
    const F = factorQuad(a, b, c), out = { kind: 'quadratic', topic: 'algebra', title: 'Quadratic equation', steps, graph: { a, b, c, x } };
    if (!b && c <= 0 && !F) { /* falls through to the formula */ }
    if (F && c === 0) steps.push({ t: 'Take out the common factor', m: x + lin(a, b, x) + ' = 0', why: 'Both terms have ' + x + ' in them.' });
    else if (F && !b) steps.push({ t: 'Spot the difference of two squares', m: lin(F.f[0][0], F.f[0][1], x) + lin(F.f[1][0], F.f[1][1], x) + ' = 0', why: 'p² − q² always factorises to (p + q)(p − q).' });
    else if (F) { const s = split(a, b, c); steps.push({ t: 'Find two numbers that multiply to ' + minus(a * c) + ' and add to ' + minus(b), m: s ? minus(s[0]) + ' and ' + minus(s[1]) : '', why: a === 1 ? 'They become the numbers in the two brackets.' : minus(a * c) + ' is ' + a + ' × ' + bracket(minus(c)) + ', the first number times the last.' }, { t: 'Factorise', m: lin(F.f[0][0], F.f[0][1], x) + lin(F.f[1][0], F.f[1][1], x) + ' = 0', why: 'Multiply it out again and you get ' + pStr(Q) + '.' }); }
    if (F) {
      steps.push({ t: 'Set each bracket to 0', m: F.roots.map(r => x + ' = ' + show(r)).join('  or  '), why: 'If two things multiply to 0, at least one of them is 0.' });
      dec = keep; return Object.assign(out, { answer: F.roots.map(r => x + ' = ' + both(r)).join(' or ') + (F.roots.length === 1 ? ' (repeated)' : ''), values: F.roots.map(val), exact: F.roots });
    }
    const D = b * b - 4 * a * c;
    steps.push({ t: 'Use the quadratic formula', m: x + ' = (−b ± √(b² − 4ac)) / 2a, with a = ' + a + ', b = ' + minus(b) + ', c = ' + minus(c), why: 'It does not factorise with whole numbers, and the formula always works.' });
    steps.push({ t: 'Work out b² − 4ac first', m: bracket(minus(b)) + '² − 4 × ' + a + ' × ' + bracket(minus(c)) + ' = ' + minus(D), why: 'This number, the discriminant, tells you how many answers there are. ' + (D < 0 ? 'It is negative, so there are none.' : 'It is positive, so there are two.') });
    dec = keep;
    if (D < 0) return Object.assign(out, { answer: 'No real solutions', values: [] });
    const [k, m] = pull(D), g = gcd(gcd(b, k), 2 * a), B = -b / g, K = k / g, A = 2 * a / g, surd = (K === 1 ? '' : K) + '√' + m, r = [(-b + Math.sqrt(D)) / (2 * a), (-b - Math.sqrt(D)) / (2 * a)];
    const ex = (B ? '(' + minus(B) + ' ± ' + surd + ')' : '±' + surd) + (A === 1 ? '' : '/' + A);
    steps.push({ t: 'Put it in and simplify', m: x + ' = ' + (A === 1 && B ? ex.slice(1, -1) : ex), why: k > 1 ? '√' + D + ' = ' + k + '√' + m + ', because ' + D + ' = ' + k * k + ' × ' + m + '.' : 'Keep the root exact until the last line.' }, { t: 'Give both answers to 3 significant figures', m: r.map(v => x + ' = ' + sig(v)).join('  or  '), why: 'Use + for one and − for the other.' });
    return Object.assign(out, { answer: r.map(v => x + ' = ' + sig(v)).join(' or '), values: r, surd: x + ' = ' + (A === 1 && B ? ex.slice(1, -1) : ex) });
  }
  function cubic(P, x, steps) {
    const k = denLcm(P), W = pScale(P, fr(k)), n = [3, 2, 1, 0].map(i => co(W, x, i).n), f = (v) => ((n[0] * v + n[1]) * v + n[2]) * v + n[3];
    let r = null; for (let v = 0; v <= 60 && r == null; v++) { if (f(v) === 0) r = v; else if (f(-v) === 0) r = -v; } if (r == null) miss('That cubic has no whole-number root, so it is beyond me for now.');
    const q = [n[0], n[1] + n[0] * r, 0]; q[2] = n[2] + q[1] * r;
    const Q = tidy([{ c: fr(q[0]), e: { [x]: 2 } }, { c: fr(q[1]), e: { [x]: 1 } }, { c: fr(q[2]), e: {} }]);
    steps.push({ t: 'Put everything on one side', m: pStr(W) + ' = 0', why: 'Call this f(' + x + ').' }, { t: 'Find one root by trying small numbers', m: 'f(' + minus(r) + ') = 0', why: 'By the factor theorem, that makes ' + lin(1, -r, x) + ' a factor.' }, { t: 'Divide it out', m: lin(1, -r, x) + '(' + pStr(Q) + ') = 0', why: 'What is left is a quadratic.' });
    const s = quadratic(Q, [], x, [], null), ex = s.exact && [fr(r)].concat(s.exact.filter(v => !same(v, fr(r)))), vals = [r].concat(s.values.filter(v => Math.abs(v - r) > 1e-9));
    return { kind: 'cubic', topic: 'algebra', title: 'Cubic equation', answer: vals.map((v, i) => x + ' = ' + (ex && ex[i] ? both(ex[i]) : sig(v))).join(' or '), values: vals, exact: ex, steps: steps.concat(s.steps) };
  }

  function inequality(text) {
    const m = text.match(/^(.+?)(<=|>=|<|>)(.+)$/), sign = { '<': '<', '>': '>', '<=': '≤', '>=': '≥' }, back = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
    if (/[<>]/.test(m[3])) miss('Split that into two inequalities and solve one at a time.');
    const x = [...vars(parse(m[1]), vars(parse(m[3])))]; if (x.length !== 1) miss('I need exactly one letter.');
    const L = poly(parse(m[1])), R = poly(parse(m[3])); if (degree(pSub(L, R), x[0]) !== 1) miss('I can only do straight-line inequalities for now.');
    const steps = [], r = linearSteps(L, R, x[0], steps, joinRaw(rawOf(m[1], L), rawOf(m[3], R))), k = dec ? 1 : denLcm(L, R), turn = val(co(pSub(L, R), x[0], 1)) * k < 0, op = turn ? back[m[2]] : m[2];
    steps.forEach((s, i) => { const last = i === steps.length - 1; s.m = s.m.replace(' = ', ' ' + sign[last && turn ? op : m[2]] + ' '); if (last && turn) { s.t += ' and turn the sign round'; s.why = 'Dividing by a negative number swaps which side is bigger.'; } });
    const v = r.v, t = add(v, fr(op[0] === '<' ? -1 : 1)), o = { [x[0]]: t };
    return { kind: 'inequality', topic: 'algebra', title: 'Inequality', read: 'Solve ' + pretty(m[1]) + ' ' + sign[m[2]] + ' ' + pretty(m[3]), answer: x[0] + ' ' + sign[op] + ' ' + both(v), values: [val(v)], steps, proved: true,
      check: { t: 'Try a number that should work, ' + x[0] + ' = ' + show(t), m: show(put(L, o)) + ' ' + sign[m[2]] + ' ' + show(put(R, o)) + ' is true' } };
  }

  function pair(e1, e2) {
    const sides = [e1, e2].map(e => e.split('=')); if (sides.some(s => s.length !== 2)) miss('I need two full equations.');
    const xs = [...new Set(sides.flatMap(s => [...vars(parse(s[0])), ...vars(parse(s[1]))]))].sort(); if (xs.length !== 2) miss('I need two equations with the same two letters.');
    const [x, y] = xs, eq = sides.map(s => { const P = pSub(poly(parse(s[0])), poly(parse(s[1]))); if (P.some(t => Object.values(t.e).reduce((a, b) => a + b, 0) > 1)) miss('I can only do two straight-line equations together for now.'); const k = denLcm(P), W = pScale(P, fr(k)); return [co(W, x, 1).n, co(W, y, 1).n, -co(W, x, 0).n]; });
    const line = (q) => pStr(tidy([{ c: fr(q[0]), e: { [x]: 1 } }, { c: fr(q[1]), e: { [y]: 1 } }])) + ' = ' + minus(q[2]), keep = dec; dec = false;
    const steps = [{ t: 'Line them up and number them', m: '(1)  ' + line(eq[0]) + '\n(2)  ' + line(eq[1]), why: 'With the letters in the same order, it is easy to see what to cancel.' }];
    const det = eq[0][0] * eq[1][1] - eq[1][0] * eq[0][1];
    if (!det) { dec = keep; return { kind: 'pair', topic: 'algebra', title: 'Simultaneous equations', read: 'Solve ' + e1.trim() + ' and ' + e2.trim(), answer: 'No single solution: the lines are parallel or the same', values: [], steps }; }
    const cost = (j) => (eq[0][j] && eq[1][j] ? lcm(eq[0][j], eq[1][j]) : 0), j = cost(1) <= cost(0) ? 1 : 0, L = cost(j), out = [x, y][j], left = [x, y][1 - j];
    let v1; const i0 = eq[0][j] === 0 ? 0 : eq[1][j] === 0 ? 1 : -1;
    if (i0 >= 0) { v1 = fr(eq[i0][2], eq[i0][1 - j]); steps.push({ t: 'Equation (' + (i0 + 1) + ') has only ' + left, m: left + ' = ' + show(v1), why: 'Solve that one first.' }); }
    else {
      const m1 = L / Math.abs(eq[0][j]), m2 = L / Math.abs(eq[1][j]), A = eq[0].map(v => v * m1), B = eq[1].map(v => v * m2), plus = A[j] * B[j] < 0, C = A.map((v, i) => (plus ? v + B[i] : v - B[i]));
      if (m1 > 1 || m2 > 1) steps.push({ t: 'Make the ' + out + ' terms match', m: (m1 > 1 ? '(1) × ' + m1 + ':  ' : '(1)  ') + line(A) + '\n' + (m2 > 1 ? '(2) × ' + m2 + ':  ' : '(2)  ') + line(B), why: 'Once both have ' + L + out + ', that letter can be cancelled.' });
      steps.push({ t: (plus ? 'Add' : 'Subtract') + ' the equations to cancel ' + out, m: line(C), why: plus ? 'The signs are opposite, so adding makes ' + out + ' disappear.' : 'The signs are the same, so subtracting makes ' + out + ' disappear.' });
      v1 = fr(C[2], C[1 - j]); steps.push({ t: 'Solve for ' + left, m: left + ' = ' + show(v1), why: 'Divide both sides by ' + minus(C[1 - j]) + '.' });
    }
    const u = eq[0][j] ? eq[0] : eq[1], v2 = div(sub(fr(u[2]), mul(fr(u[1 - j]), v1)), fr(u[j]));
    steps.push({ t: 'Put ' + left + ' = ' + show(v1) + ' into (' + (u === eq[0] ? 1 : 2) + ')', m: out + ' = ' + show(v2), why: 'One letter is known now, so the other follows.' });
    const X = j ? v1 : v2, Y = j ? v2 : v1, o = eq[1], chk = add(mul(fr(o[0]), X), mul(fr(o[1]), Y)); dec = keep;
    return { kind: 'pair', topic: 'algebra', title: 'Simultaneous equations', read: 'Solve ' + pretty(sides[0][0]) + ' = ' + pretty(sides[0][1]) + ' and ' + pretty(sides[1][0]) + ' = ' + pretty(sides[1][1]), answer: x + ' = ' + both(X) + ', ' + y + ' = ' + both(Y), values: [val(X), val(Y)], steps,
      proved: eq.every(q => same(add(mul(fr(q[0]), X), mul(fr(q[1]), Y)), fr(q[2]))), check: { t: 'Put both into equation (2)', m: 'Left side = ' + show(chk) + ', right side = ' + minus(o[2]) } };
  }

  /* ---------- Sums, in the right order ---------- */
  function sums(text) {
    const root = parse(text), steps = [], exact = (e) => !e.f && !e.pi && (!e.a || exact(e.a)) && (!e.b || exact(e.b)) && !(e.o === '^' && !(e.b.n && e.b.n.d === 1));
    let e = root; const start = str(e), ok = exact(e), hasTrig = /sin|cos|tan/.test(text), end = num(root);
    const lit = (q) => q.n || q.pi || q.o === 'neg' && q.a.n;
    const whole1 = (q) => (!q ? q : q.raw && q.n.d === 1 ? { n: q.n } : q.a ? Object.assign({}, q, { a: whole1(q.a), b: whole1(q.b) }) : q), s0 = str(e), e1 = whole1(e);
    if (!e.n && str(e1) !== s0) { e = e1; steps.push({ t: 'Divide', m: str(e), why: 'A fraction is a division: the top divided by the bottom.' }); }
    for (let guard = 0; guard < 14 && !lit(e); guard++) {
      const ready = []; const walk = (q, depth) => { if (!q || !q.o && !q.f) return; const d = depth + (q.p ? 1 : 0); if ((q.a ? lit(q.a) : 1) && (q.b ? lit(q.b) : 1) && !(q.o === 'neg' && q.a.n)) ready.push({ q, d, r: q.f ? 5 : RANK[q.o] }); walk(q.a, d); walk(q.b, d); }; walk(e, 0);
      if (!ready.length) break;
      const d = Math.max(...ready.map(z => z.d)), r = Math.max(...ready.filter(z => z.d === d).map(z => z.r)), now = new Set(ready.filter(z => z.d === d && z.r === r).map(z => z.q));
      const F = (q) => (q.n ? q.n : neg(q.a.n)), go = (q) => { if (!q || q.n || q.v || q.pi) return q; if (now.has(q)) { if (!ok) return { n: numFr(num(q)), ap: 1 }; const A = F(q.a), B = q.b && F(q.b); return { n: q.o === '+' ? add(A, B) : q.o === '-' ? sub(A, B) : q.o === '*' ? mul(A, B) : q.o === '/' ? div(A, B) : powF(A, B.n) }; } return Object.assign({}, q, { a: go(q.a), b: go(q.b) }); };
      const ops = new Set([...now].map(q => q.o)), only = ops.size === 1 && [...ops][0], fracs = [...now].flatMap(q => [q.a, q.b]).filter(q => q && q.n && q.n.d > 1);
      if (ok && !dec && r === 1 && fracs.length && [...now].length === 1) { const [q] = now, A = F(q.a), B = F(q.b), k = lcm(A.d, B.d); if (A.d !== B.d) steps.push({ t: 'Give both the same bottom number, ' + k, m: minus(A.n * k / A.d + '/' + k) + (q.o === '+' ? ' + ' : ' − ') + bracket(minus(B.n * k / B.d + '/' + k)).replace(/^\((\d+\/\d+)\)$/, '$1'), why: k + ' is the smallest number that ' + A.d + ' and ' + B.d + ' both divide into. Only pieces of the same size can be added or taken away.' }); }
      if (ok && !dec && only === '/' && fracs.length) { const [q] = now; steps.push({ t: 'Turn the second fraction upside down and multiply', m: show(F(q.a)) + ' × ' + show(div(ONE, F(q.b))), why: 'Dividing by a number is the same as multiplying by its reciprocal.' }); }
      e = go(e);
      steps.push({ t: d ? 'Work out the brackets' : r === 5 ? (hasTrig ? 'Work out the sine, cosine or tangent' : 'Work out the root') : r === 4 ? 'Work out the powers' : r === 2 ? (only === '*' ? 'Multiply' : only === '/' ? 'Divide' : 'Multiply and divide, left to right') : only === '+' ? 'Add' : only === '-' ? 'Subtract' : 'Add and subtract, left to right', m: ok ? str(e) : str(roundTree(e)), why: ok && !dec && !d && r < 3 && fracs.length ? (r === 1 ? 'Add or take away the tops. The bottom stays the same. Then simplify.' : 'Multiply the tops, multiply the bottoms, then simplify.') : d ? 'Brackets always come first.' : r === 5 ? 'Roots and functions act like brackets. Angles are in degrees.' : r === 4 ? 'Powers come before multiplying.' : r === 2 ? 'Multiplying and dividing come before adding and subtracting.' : 'These come last.' });
    }
    if (!steps.length && e.raw) steps.push({ t: e.n.d === 1 ? 'Divide' : 'Simplify the fraction', m: e.raw + ' = ' + show(e.n), why: e.n.d === 1 ? 'A fraction is a division.' : 'Divide the top and the bottom by the biggest number that goes into both.' });
    const f = ok ? (e.n || neg(e.a.n)) : null;
    return { kind: 'sum', topic: 'number', title: 'Calculation', read: 'Work out ' + start, answer: f ? both(f) : neat(end), values: [end], steps, proved: !f || Math.abs(val(f) - end) < 1e-9 * (1 + Math.abs(end)), check: f && f.d > 1 && !dec ? { t: 'As a decimal', m: sig(end, 5) } : null };
  }
  const numFr = (x) => ({ n: x, d: 1 });
  const roundTree = (q) => (!q ? q : q.n ? { n: numFr(+sig(q.n.n / q.n.d, 5).replace('−', '-') || 0) } : Object.assign({}, q, { a: roundTree(q.a), b: roundTree(q.b) }));

  /* ---------- Expand, factorise, differentiate, integrate ---------- */
  const one = (p) => { const s = new Set(p.flatMap(t => Object.keys(t.e))); return s.size === 1 ? [...s][0] : null; };
  function factorise(text) {
    const P = poly(parse(text)), keep = dec; if (P.length < 2) miss('There is nothing to factorise there.'); dec = false;
    const k = denLcm(P); if (k > 1) miss('Clear the fractions first, then I can factorise it.');
    let g = P.reduce((m, t) => gcd(m, t.c.n), 0); if (P[0].c.n < 0) g = -g;
    const letters = [...new Set(P.flatMap(t => Object.keys(t.e)))], common = {}; letters.forEach(l => { const m = Math.min(...P.map(t => t.e[l] || 0)); if (m > 0) common[l] = m; });
    const out = { c: fr(g), e: common }, In = tidy(P.map(t => ({ c: div(t.c, out.c), e: eAdd(t.e, common, -1) }))), steps = [], pre = Math.abs(g) === 1 && !keyOf(common) ? (g < 0 ? '−' : '') : pStr([out]);
    if (pre) steps.push({ t: 'Take out the common factor ' + pre, m: pre + '(' + pStr(In) + ')', why: 'Every term divides by ' + pre + '.' });
    let ans = pre ? pre + '(' + pStr(In) + ')' : null; const x = one(In);
    if (x && degree(In, x) === 2) { const [a, b, c] = [2, 1, 0].map(i => co(In, x, i).n), F = factorQuad(a, b, c); if (F) { const br = lin(F.f[0][0], F.f[0][1], x) + lin(F.f[1][0], F.f[1][1], x), eqb = F.roots.length === 1; if (!b) steps.push({ t: 'Difference of two squares', m: pre + br, why: 'p² − q² = (p + q)(p − q).' }); else { const s = split(a, b, c); steps.push({ t: 'Find two numbers that multiply to ' + minus(a * c) + ' and add to ' + minus(b), m: minus(s[0]) + ' and ' + minus(s[1]), why: a === 1 ? 'They go straight into the brackets.' : 'Split the middle term with them, then factorise in pairs.' }, { t: 'Write the brackets', m: pre + br, why: 'Multiply them out to check.' }); } ans = pre + (eqb ? lin(F.f[0][0], F.f[0][1], x) + '²' : br); } }
    else if (In.length === 2 && In[0].c.n > 0 && In[1].c.n < 0) { const rt = (t) => { const c = Math.sqrt(Math.abs(t.c.n)); return Number.isInteger(c) && Object.values(t.e).every(v => v % 2 === 0) ? pStr([{ c: fr(c), e: Object.fromEntries(Object.entries(t.e).map(q => [q[0], q[1] / 2])) }]) : null; }, p = rt(In[0]), q = rt(In[1]); if (p && q) { ans = pre + '(' + p + ' + ' + q + ')(' + p + ' − ' + q + ')'; steps.push({ t: 'Difference of two squares', m: ans, why: 'p² − q² = (p + q)(p − q).' }); } }
    dec = keep; if (!ans) return { kind: 'factorise', topic: 'algebra', title: 'Factorise', read: 'Factorise ' + pretty(text), answer: 'It does not factorise with whole numbers', values: [], steps: [{ t: 'Look for a common factor and for two brackets', m: pStr(P), why: 'No whole numbers work here.' }] };
    return { kind: 'factorise', topic: 'algebra', title: 'Factorise', read: 'Factorise ' + pretty(text), answer: ans, values: [], steps, proved: true, check: { t: 'Multiply it out again', m: pStr(P) } };
  }
  function expand(text) {
    const e = parse(text), P = poly(e), hasB = /\(/.test(text);
    return { kind: 'expand', topic: 'algebra', title: hasB ? 'Expand and simplify' : 'Simplify', read: (hasB ? 'Expand ' : 'Simplify ') + str(e), answer: pStr(P), values: [], proved: true,
      steps: [{ t: hasB ? 'Multiply each term in one bracket by each term outside it or in the other' : 'Find the like terms', m: hasB ? longhand(e) || str(e) : str(e), why: hasB ? 'Nothing inside a bracket may be missed out.' : 'Like terms have exactly the same letters and powers.' }, { t: 'Collect like terms', m: pStr(P), why: 'Add the numbers in front. The letters stay the same.' }] };
  }
  function longhand(e) { // the terms before they are collected
    const list = (q) => { if (q.o === '+') return list(q.a).concat(list(q.b)); if (q.o === '-') return list(q.a).concat(list(q.b).map(t => ({ c: neg(t.c), e: t.e }))); if (q.o === 'neg') return list(q.a).map(t => ({ c: neg(t.c), e: t.e })); if (q.o === '*') { const A = list(q.a), B = list(q.b); return A.flatMap(s => B.map(t => ({ c: mul(s.c, t.c), e: eAdd(s.e, t.e) }))); } if (q.o === '^' && q.b.n && q.b.n.n === 2) return list({ o: '*', a: q.a, b: q.a }); return poly(q); };
    const l = list(e); return l.length > 12 ? null : l.map((t, i) => { const s = pStr([t]); return i ? (s[0] === '−' ? ' − ' + s.slice(1) : ' + ' + s) : s; }).join('');
  }
  function calculus(text, how) {
    const body = text.replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=/i, '').replace(/\bd[a-z]\s*$/i, ''), P = poly(parse(body)), x = one(P) || 'x', D = how === 'd';
    const each = P.map(t => { const n = t.e[x] || 0; if (D) return n ? { c: mul(t.c, fr(n)), e: { [x]: n - 1 } } : null; if (n === -1) miss('Integrating 1/' + x + ' gives a natural log, which is beyond me for now.'); return { c: div(t.c, fr(n + 1)), e: { [x]: n + 1 } }; });
    const A = tidy(each.filter(Boolean)), rows = P.map((t, i) => pStr([t]) + '  →  ' + (each[i] ? pStr(tidy([each[i]])) : '0')).join('\n');
    return { kind: D ? 'differentiate' : 'integrate', topic: 'calculus', title: D ? 'Differentiate' : 'Integrate', read: (D ? 'Differentiate ' : 'Integrate ') + pStr(P), answer: (D ? 'd/d' + x + ' = ' : '') + pStr(A) + (D ? '' : ' + c'), values: [], proved: true, steps: [
      { t: 'Write every term as a power of ' + x, m: pStr(P), why: 'The rule works on powers.' }, { t: D ? 'Multiply by the power, then take 1 off the power' : 'Add 1 to the power, then divide by the new power', m: rows, why: D ? 'This is the power rule. A number on its own does not change, so its gradient is 0.' : 'This undoes differentiating.' }, { t: D ? 'Put the terms together' : 'Put the terms together and add c', m: pStr(A) + (D ? '' : ' + c'), why: D ? 'This gives the gradient of the curve at any ' + x + '.' : 'Any constant vanishes when you differentiate, so c stands for the one we cannot see.' }] };
  }

  /* ---------- Lists, percentages, points and other short questions in words ---------- */
  const nums = (s) => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const money = (s) => (/\$/.test(s) ? '$' : '');
  const cash = (m, v) => (m ? m + (Number.isInteger(v) ? v : v.toFixed(2)) : neat(v));
  function stats(t, word) {
    const list = nums(t.replace(/^.*?(?:of|:)\s*/i, '')); if (list.length < 2) miss('Give me the list of numbers, for example: mean of 4, 7, 9.');
    const s = list.slice().sort((a, b) => a - b), n = s.length, tot = s.reduce((a, b) => a + b, 0), J = (a, sep) => a.map(neat).join(sep || ', ');
    const mean = tot / n, base = { topic: 'statistics', proved: true, read: 'Find the ' + word + ' of ' + J(list) };
    if (/mean|average/.test(word)) return Object.assign(base, { kind: 'mean', title: 'Mean', answer: neat(mean), values: [mean], steps: [{ t: 'Add them all up', m: J(list, ' + ') + ' = ' + neat(tot), why: 'The mean shares the total out equally.' }, { t: 'Divide by how many there are', m: neat(tot) + ' ÷ ' + n + ' = ' + neat(mean), why: 'There are ' + n + ' numbers.' }] });
    if (word === 'median') { const h = Math.floor(n / 2), md = n % 2 ? s[h] : (s[h - 1] + s[h]) / 2; return Object.assign(base, { kind: 'median', title: 'Median', answer: neat(md), values: [md], steps: [{ t: 'Put them in order', m: J(s), why: 'The median is the middle one, and that only makes sense in order.' }, { t: n % 2 ? 'Take the middle one' : 'Take the mean of the middle two', m: n % 2 ? 'Number ' + (h + 1) + ' of ' + n + ' = ' + neat(md) : '(' + neat(s[h - 1]) + ' + ' + neat(s[h]) + ') ÷ 2 = ' + neat(md), why: n % 2 ? 'There are equally many on each side.' : 'With an even count, the middle falls between two numbers.' }] }); }
    if (word === 'mode') { const c = new Map(); s.forEach(v => c.set(v, (c.get(v) || 0) + 1)); const mx = Math.max(...c.values()), mo = [...c].filter(q => q[1] === mx).map(q => q[0]); return Object.assign(base, { kind: 'mode', title: 'Mode', answer: mx === 1 ? 'No mode' : J(mo, ' and '), values: mx === 1 ? [] : mo, steps: [{ t: 'Count how often each one appears', m: [...c].map(q => neat(q[0]) + ' appears ' + q[1] + (q[1] === 1 ? ' time' : ' times')).join('\n'), why: 'The mode is the most common value.' }] }); }
    if (word === 'range') return Object.assign(base, { kind: 'range', title: 'Range', answer: neat(s[n - 1] - s[0]), values: [s[n - 1] - s[0]], steps: [{ t: 'Biggest take away smallest', m: neat(s[n - 1]) + ' − ' + bracket(neat(s[0])) + ' = ' + neat(s[n - 1] - s[0]), why: 'The range says how spread out the numbers are.' }] });
    const sq = s.reduce((a, b) => a + b * b, 0), sd = Math.sqrt(sq / n - mean * mean);
    return Object.assign(base, { kind: 'sd', title: 'Standard deviation', answer: sig(sd), values: [sd], steps: [{ t: 'Find the mean', m: neat(tot) + ' ÷ ' + n + ' = ' + neat(mean), why: 'The spread is measured from the mean.' }, { t: 'Find the mean of the squares', m: neat(sq) + ' ÷ ' + n + ' = ' + neat(sq / n), why: 'Square each number, add them, divide by ' + n + '.' }, { t: 'Take the square of the mean away, then square root', m: '√(' + neat(sq / n) + ' − ' + neat(mean) + '²) = ' + sig(sd), why: 'This is √(Σx²/n − mean²).' }] });
  }
  const primes = (n) => { const o = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { o.push(p); n /= p; } if (n > 1) o.push(n); return o; };
  const pf = (n) => { const c = {}; primes(n).forEach(p => { c[p] = (c[p] || 0) + 1; }); return Object.keys(c).map(p => p + (c[p] > 1 ? sup(c[p]) : '')).join(' × '); };
  function words(t) {
    let m; const N = '(-?\\d+(?:\\.\\d+)?)', $ = '\\$?\\s*', cur = money(t), R = (...s) => new RegExp(s.join(''), 'i');
    if ((m = t.match(/\b(mean|average|median|mode|range|standard deviation)\b/i)) && nums(t).length > 1 && !/speed|\bm\/s|\bkm/i.test(t)) return stats(t, m[1].toLowerCase());
    if (/\b(hcf|gcd|highest common factor|lcm|lowest common multiple)\b/i.test(t)) { const l = nums(t).map(Math.abs), H = /hcf|gcd|highest/i.test(t); if (l.length < 2 || l.some(v => !Number.isInteger(v) || v < 2 || v > 1e9)) miss('Give me two or more whole numbers.'); const v = l.reduce(H ? gcd : lcm); return { kind: H ? 'hcf' : 'lcm', topic: 'number', title: H ? 'Highest common factor' : 'Lowest common multiple', read: (H ? 'HCF' : 'LCM') + ' of ' + l.join(' and '), answer: String(v), values: [v], proved: true, steps: [{ t: 'Write each number as primes', m: l.map(q => q + ' = ' + pf(q)).join('\n'), why: 'Every whole number breaks into primes in exactly one way.' }, { t: H ? 'Take only the primes they share' : 'Take the highest power of every prime', m: v === 1 ? '1' : pf(v) + ' = ' + v, why: H ? 'Use the lower power of each shared prime.' : 'That way every number divides into it.' }] }; }
    if ((m = t.match(/\bprime factor\w*\b.*?(\d+)|(\d+) as (?:a )?product of (?:its )?prime/i))) { const n = +(m[1] || m[2]); if (n < 2 || n > 1e10) miss('Give me a whole number above 1.'); const l = primes(n); let q = n; return { kind: 'primes', topic: 'number', title: 'Prime factors', read: 'Write ' + n + ' as a product of primes', answer: pf(n), values: [], proved: true, steps: [{ t: 'Keep dividing by the smallest prime that fits', m: l.map(p => { const s = q + ' ÷ ' + p + ' = ' + q / p; q /= p; return s; }).join('\n'), why: 'Stop when you reach 1.' }, { t: 'Multiply the primes you used', m: pf(n), why: 'Powers show the repeats.' }] }; }
    if ((m = t.match(R(N, '\\s*(?:%|per ?cent)\\s*(?:of)\\s*', $, N)))) { const p = +m[1], b = +m[2], v = p * b / 100; return { kind: 'percent', topic: 'number', title: 'Percentage of an amount', read: p + '% of ' + cur + b, answer: cash(cur, v), values: [v], proved: true, steps: [{ t: 'Turn the percentage into a decimal', m: p + ' ÷ 100 = ' + neat(p / 100), why: 'Per cent means out of 100.' }, { t: 'Multiply', m: neat(p / 100) + ' × ' + b + ' = ' + neat(v), why: '"Of" means multiply.' }] }; }
    if ((m = t.match(R('(increase|decrease|reduce)\\w*\\s*', $, N, '\\s*(?:by)\\s*', N, '\\s*(?:%|per ?cent)')))) { const up = /^inc/i.test(m[1]), b = +m[2], p = +m[3], k = 1 + (up ? p : -p) / 100, v = b * k; return { kind: 'percentChange', topic: 'number', title: 'Percentage ' + (up ? 'increase' : 'decrease'), read: (up ? 'Increase ' : 'Decrease ') + cur + b + ' by ' + p + '%', answer: cash(cur, v), values: [v], proved: true, steps: [{ t: 'Find the multiplier', m: '100% ' + (up ? '+ ' : '− ') + p + '% = ' + neat(k * 100) + '% = ' + neat(k), why: 'One multiplication does the whole change.' }, { t: 'Multiply', m: b + ' × ' + neat(k) + ' = ' + neat(v), why: 'This is the new amount.' }] }; }
    if (/per ?cent(age)? (change|increase|decrease|profit|loss)|% (change|increase|decrease)/i.test(t) && nums(t).length === 2) { const [a, b] = nums(t), v = (b - a) / a * 100; return { kind: 'percentChange', topic: 'number', title: 'Percentage change', read: 'Percentage change from ' + a + ' to ' + b, answer: neat(Math.abs(v)) + '% ' + (v >= 0 ? 'increase' : 'decrease'), values: [Math.abs(v)], proved: true, steps: [{ t: 'Find the change', m: b + ' − ' + a + ' = ' + neat(b - a), why: 'New take away old.' }, { t: 'Divide by the original', m: neat(b - a) + ' ÷ ' + a + ' × 100% = ' + neat(v) + '%', why: 'Always compare with where you started.' }] }; }
    if (/interest/i.test(t)) { const P = t.match(/\$\s*(\d+(?:\.\d+)?)/) || t.match(/(\d{3,}(?:\.\d+)?)/), r = t.match(/(\d+(?:\.\d+)?)\s*(?:%|per ?cent)/i), y = t.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i); if (P && r && y) { const p = +P[1], q = +r[1], n = +y[1], c = !/simple/i.test(t); if (!c) { const I = p * q * n / 100; return { kind: 'interest', topic: 'number', title: 'Simple interest', read: 'Simple interest on $' + p + ' at ' + q + '% a year for ' + n + ' years', answer: '$' + I.toFixed(2) + ' interest, $' + (p + I).toFixed(2) + ' in total', values: [I, p + I], proved: true, steps: [{ t: 'Use I = P × R × T ÷ 100', m: p + ' × ' + q + ' × ' + n + ' ÷ 100 = ' + I.toFixed(2), why: 'Simple interest pays the same amount each year.' }, { t: 'Add it to the start', m: p + ' + ' + I.toFixed(2) + ' = ' + (p + I).toFixed(2), why: 'Total = what you put in + interest.' }] }; } const k = 1 + q / 100, A = p * k ** n; return { kind: 'interest', topic: 'number', title: 'Compound interest', read: 'Compound interest on $' + p + ' at ' + q + '% a year for ' + n + ' years', answer: '$' + A.toFixed(2) + ' in total, $' + (A - p).toFixed(2) + ' interest', values: [A, A - p], proved: true, steps: [{ t: 'Find the yearly multiplier', m: '1 + ' + q + ' ÷ 100 = ' + neat(k), why: 'Each year the money grows by ' + q + '% of what is there now.' }, { t: 'Multiply once for each year', m: p + ' × ' + neat(k) + sup(n) + ' = ' + A.toFixed(2), why: 'A = P(1 + r/100)ⁿ.' }, { t: 'Take away the start to get the interest', m: A.toFixed(2) + ' − ' + p + ' = ' + (A - p).toFixed(2), why: 'Interest is only the extra.' }] }; } }
    const pts = [...t.matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g)].map(q => [toFr(q[1].replace('-', '')), toFr(q[2].replace('-', '')), q]).map(([a, b, q]) => [q[1][0] === '-' ? neg(a) : a, q[2][0] === '-' ? neg(b) : b]);
    if (pts.length === 2) return points(t, pts);
    if (/n\s*(?:th|ᵗʰ)\s*term|next (?:two |three )?(?:term|number)/i.test(t)) { const l = nums(t.replace(/\bn\s*th/i, '')); if (l.length < 3) miss('Give me at least three terms.'); const d = l[1] - l[0], ratio = l[1] / l[0]; if (l.every((v, i) => !i || Math.abs(v - l[i - 1] - d) < 1e-9)) { const c = l[0] - d, f = pStr(tidy([{ c: toF(d), e: { n: 1 } }, { c: toF(c), e: {} }])), nx = l[l.length - 1] + d; return { kind: 'sequence', topic: 'algebra', title: 'Sequence', read: 'Find the nth term of ' + l.join(', '), answer: 'nth term = ' + f + ', next is ' + neat(nx), values: [nx], proved: true, steps: [{ t: 'Find the difference', m: 'It goes ' + (d < 0 ? 'down' : 'up') + ' by ' + neat(Math.abs(d)) + ' each time', why: 'A steady difference means the rule starts with ' + neat(d) + 'n.' }, { t: 'Compare ' + neat(d) + 'n with the first term', m: 'When n = 1, ' + neat(d) + 'n = ' + neat(d) + ', but the term is ' + neat(l[0]), why: 'So ' + (c < 0 ? 'take away ' + neat(-c) : 'add ' + neat(c)) + '.' }, { t: 'Write the rule', m: 'nth term = ' + f, why: 'Test it: n = 2 gives ' + neat(2 * d + c) + '.' }] }; }
      if (l.every((v, i) => !i || Math.abs(v / l[i - 1] - ratio) < 1e-9)) { const nx = l[l.length - 1] * ratio; return { kind: 'sequence', topic: 'algebra', title: 'Sequence', read: 'Find the nth term of ' + l.join(', '), answer: 'nth term = ' + neat(l[0]) + ' × ' + neat(ratio) + '^(n − 1), next is ' + neat(nx), values: [nx], proved: true, steps: [{ t: 'Divide each term by the one before', m: 'Each term is × ' + neat(ratio), why: 'A steady ratio makes it a geometric sequence.' }, { t: 'Write the rule', m: neat(l[0]) + ' × ' + neat(ratio) + '^(n − 1)', why: 'The first term is multiplied n − 1 times.' }] }; }
      const d1 = l.slice(1).map((v, i) => v - l[i]), d2 = d1.slice(1).map((v, i) => v - d1[i]); if (d2.length > 1 && d2.every(v => v === d2[0])) { const a = d2[0] / 2, b = d1[0] - 3 * a, c = l[0] - a - b, n = l.length + 1, f = pStr(tidy([{ c: toF(a), e: { n: 2 } }, { c: toF(b), e: { n: 1 } }, { c: toF(c), e: {} }])), nx = a * n * n + b * n + c; return { kind: 'sequence', topic: 'algebra', title: 'Sequence', read: 'Find the nth term of ' + l.join(', '), answer: 'nth term = ' + f + ', next is ' + neat(nx), values: [nx], proved: true, steps: [{ t: 'Find the differences, then their differences', m: 'First: ' + d1.join(', ') + '\nSecond: ' + d2.join(', '), why: 'A steady second difference means an n² rule.' }, { t: 'Halve the second difference for the n² number', m: neat(d2[0]) + ' ÷ 2 = ' + neat(a), why: 'So the rule starts ' + (a === 1 ? '' : neat(a)) + 'n².' }, { t: 'Compare what is left', m: 'nth term = ' + f, why: 'Take the n² part from each term, and a simple sequence is left.' }] }; } miss('I cannot see a simple rule in that sequence.'); }
    if ((m = t.match(/round\w*\s*(?:off\s*)?(-?\d+(?:\.\d+)?)\s*(?:off\s*)?(?:to|correct to)\s*(\d+|one|two|three|four|the nearest)\s*(d\.?p|decimal|s\.?f|significant|\w+)/i))) { const w = { one: 1, two: 2, three: 3, four: 4 }, v = +m[1], sfig = /^s/i.test(m[3]), near = /nearest/i.test(m[2]); if (near) { const u = { whole: 1, integer: 1, unit: 1, ten: 10, tens: 10, hundred: 100, hundreds: 100, thousand: 1000, tenth: .1, hundredth: .01 }[m[3].toLowerCase()] || +m[3] || miss('Nearest what? Try "to 2 decimal places".'), a = Math.round(v / u) * u, o = minus(String(+a.toFixed(4))); return { kind: 'round', topic: 'number', title: 'Rounding', read: 'Round ' + m[1] + ' to the nearest ' + m[3], answer: o, values: [a], proved: true, steps: [{ t: 'Find the two choices', m: minus(+(Math.floor(v / u) * u).toFixed(4)) + ' or ' + minus(+((Math.floor(v / u) + 1) * u).toFixed(4)), why: 'The number sits between these.' }, { t: 'Pick the closer one', m: o, why: 'Exactly halfway rounds up.' }] }; }
      const n = w[m[2].toLowerCase()] || +m[2]; if (sfig && !(n > 0) || n > 10) miss('That is an odd number of digits to round to.'); const lead = v ? Math.floor(Math.log10(Math.abs(v))) : 0, dp = sfig ? n - 1 - lead : n, k = 10 ** dp, a = Math.sign(v) * Math.round(+(Math.abs(v) * k).toPrecision(14)) / k, o = minus(dp > 0 ? a.toFixed(dp) : String(a)), dig = ((Math.abs(v) * k * 10 + 1e-9) | 0) % 10; return { kind: 'round', topic: 'number', title: 'Rounding', read: 'Round ' + m[1] + ' to ' + n + (sfig ? ' significant figure' : ' decimal place') + (n === 1 ? '' : 's'), answer: o, values: [a], proved: true, steps: [{ t: 'Look at the digit just after the last one you keep', m: 'It is ' + dig, why: sfig ? 'Count significant figures from the first digit that is not 0.' : 'Count the digits after the decimal point.' }, { t: dig > 4 ? 'It is 5 or more, so round up' : 'It is less than 5, so leave the last digit alone', m: o, why: dp > 0 ? 'Keep any 0 at the end: it shows how exact the answer is.' : 'Fill the gaps with zeros so the size stays right.' }] }; }
    if (/standard form|scientific notation/i.test(t)) { const v = nums(t)[0]; if (!v) miss('Which number? Try: write 45000 in standard form.'); const p = Math.floor(Math.log10(Math.abs(v)) + 1e-12), a = +(v / 10 ** p).toPrecision(12); return { kind: 'standard', topic: 'number', title: 'Standard form', read: 'Write ' + v + ' in standard form', answer: neat(a) + ' × 10' + sup(p), values: [a, p], proved: true, steps: [{ t: 'Move the point until there is one digit in front of it', m: String(a), why: 'The first number must be at least 1 and less than 10.' }, { t: 'Count the places it moved', m: Math.abs(p) + (Math.abs(p) === 1 ? ' place' : ' places') + ', so × 10' + sup(p), why: p < 0 ? 'The number is smaller than 1, so the power is negative.' : 'The number is 10 or more, so the power is positive.' }] }; }
    if ((m = t.match(/(?:share|divide|split)\D*?(\d+(?:\.\d+)?).*?ratio\s*(?:of\s*)?(\d+(?:\s*:\s*\d+)+)/i))) { const tot = +m[1], p = m[2].split(':').map(Number), sum = p.reduce((a, b) => a + b, 0), one_ = tot / sum, v = p.map(q => q * one_); return { kind: 'ratio', topic: 'number', title: 'Sharing in a ratio', read: 'Share ' + cur + tot + ' in the ratio ' + p.join(' : '), answer: v.map(q => cash(cur, q)).join(' : '), values: v, proved: true, steps: [{ t: 'Add the parts', m: p.join(' + ') + ' = ' + sum, why: 'The whole amount is ' + sum + ' equal parts.' }, { t: 'Find one part', m: tot + ' ÷ ' + sum + ' = ' + cash(cur, one_), why: 'Every part is the same size.' }, { t: 'Multiply each number in the ratio', m: p.map((q, i) => q + ' × ' + neat(one_) + ' = ' + cash(cur, v[i])).join('\n'), why: 'Check: they add up to ' + cash(cur, tot) + '.' }] }; }
    if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?\s*(?:as|to|into|in)\s*(?:an?\s*)?(percentage|per ?cent|decimal|fraction)/i)) && !/\bout of\b/i.test(t)) { const f = m[2] ? div(toFr(m[1]), toFr(m[2])) : /%|per ?cent/.test(t.slice(0, m.index + m[0].length - m[3].length)) ? div(toFr(m[1]), fr(100)) : toFr(m[1]), v = val(f), src = m[2] ? m[1] + '/' + m[2] : m[1], to = m[3].toLowerCase(); if (/^per/.test(to)) return { kind: 'convert', topic: 'number', title: 'Change to a percentage', read: 'Write ' + src + ' as a percentage', answer: neat(v * 100) + '%', values: [v * 100], proved: true, steps: (m[2] ? [{ t: 'Divide the top by the bottom', m: m[1] + ' ÷ ' + m[2] + ' = ' + neat(v), why: 'A fraction is a division.' }] : []).concat({ t: 'Multiply by 100', m: neat(v) + ' × 100 = ' + neat(v * 100) + '%', why: 'Per cent means out of 100.' }) }; if (to === 'decimal') return { kind: 'convert', topic: 'number', title: 'Change to a decimal', read: 'Write ' + src + ' as a decimal', answer: neat(v), values: [v], proved: true, steps: [{ t: 'Divide the top by the bottom', m: m[1] + ' ÷ ' + (m[2] || 100) + ' = ' + neat(v), why: 'A fraction is a division.' }] }; const keep = dec; dec = false; const o = show(f); dec = keep; return { kind: 'convert', topic: 'number', title: 'Change to a fraction', read: 'Write ' + src + ' as a fraction', answer: o, values: [v], proved: true, steps: [{ t: 'Put it over 10, 100 or 1000', m: m[1].replace('.', '').replace(/^0+(?=\d)/, '') + '/' + 10 ** (m[1].split('.')[1] || '').length, why: 'The number of decimal places tells you which.' }, { t: 'Simplify', m: o, why: 'Divide the top and the bottom by the same number until you cannot.' }] }; }
    if ((m = t.match(/complet\w* the square\s*(?:of|for|:)?\s*(.+)$|^(?:write|express)\s+(.+?)\s+in the form\s+\(?\s*[a-z]\s*[+(]/i))) { const src = (m[1] || m[2]).replace(/=\s*0\s*$/, ''), P = poly(parse(src)), x = one(P); if (!x || degree(P, x) !== 2) miss('Give me a quadratic, for example: complete the square x^2 + 6x + 1.'); const [a, b, c] = [2, 1, 0].map(i => co(P, x, i)), h = div(b, mul(fr(2), a)), k = sub(c, mul(a, mul(h, h))), pre = same(a, ONE) ? '' : show(a), sq = pre + '(' + pStr(tidy([{ c: ONE, e: { [x]: 1 } }, { c: h, e: {} }])) + ')²', tail = zero(k) ? '' : (k.n < 0 ? ' − ' + show(neg(k)) : ' + ' + show(k)); return { kind: 'square', topic: 'algebra', title: 'Completing the square', read: 'Complete the square for ' + pStr(P), answer: sq + tail, values: [], proved: true, steps: (pre ? [{ t: 'Take ' + pre + ' out of the ' + x + ' terms', m: pre + '(' + pStr(tidy([{ c: ONE, e: { [x]: 2 } }, { c: div(b, a), e: { [x]: 1 } }])) + ')' + (zero(c) ? '' : c.n < 0 ? ' − ' + show(neg(c)) : ' + ' + show(c)), why: 'The number in front of ' + x + '² must be 1 inside the bracket.' }] : []).concat({ t: 'Halve the number in front of ' + x, m: show(div(b, a)) + ' ÷ 2 = ' + show(h), why: 'Half goes in the bracket, because squaring it doubles it again.' }, { t: 'Take away the extra square', m: sq + tail, why: 'The bracket makes ' + show(mul(h, h)) + ' too much' + (pre ? ' (times ' + pre + ')' : '') + ', so it is taken off again.' }), check: { t: 'So the turning point is', m: '(' + show(neg(h)) + ', ' + show(k) + ')' }, graph: { a: val(a), b: val(b), c: val(c), x } }; }
    if ((m = t.match(/^(?:solve|find [a-zθ]+ if|find)?\s*(sin|cos|tan)\s*\(?\s*([a-zθ])\s*\)?\s*=\s*(-?\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?/i))) { const f = m[1].toLowerCase(), v = +m[3] / (m[4] ? +m[4] : 1), D = 180 / Math.PI; if (f !== 'tan' && Math.abs(v) > 1) miss('Sine and cosine are never more than 1.'); const a = { sin: Math.asin, cos: Math.acos, tan: Math.atan }[f](v) * D, src = m[3] + (m[4] ? '/' + m[4] : ''), an = String(+a.toFixed(1)); return { kind: 'trig', topic: 'geometry', title: 'Finding an angle', read: 'Solve ' + f + ' ' + m[2] + ' = ' + src, answer: m[2] + ' = ' + minus(an) + '°', values: [+an], proved: true, steps: [{ t: 'Use the inverse button', m: m[2] + ' = ' + f + '⁻¹(' + src + ')', why: f + '⁻¹ undoes ' + f + '. On most calculators it is SHIFT then ' + f + '.' }, { t: 'Give the angle to 1 decimal place', m: m[2] + ' = ' + minus(an) + '°', why: 'Check that your calculator is in degrees. This is the angle in a right-angled triangle.' }] }; }
    if (/hypotenuse|right[- ]angled? triangle|pythagoras/i.test(t) && !/angle\s+of|°/.test(t)) { const l = nums(t).map(Math.abs); if (l.length === 2) { const hy = t.match(/hypotenuse\D{0,14}(\d+(?:\.\d+)?)/i), find = /(find|what|calculate|length of)[^.?]*hypotenuse/i.test(t) && !(hy && +hy[1]), c = hy && !find ? +hy[1] : null, o = c != null ? l.find(v => v !== c) : null, un = (t.match(/\d\s*(cm|mm|km|m)\b/) || [])[1] || ''; if (c == null) { const s = l[0] ** 2 + l[1] ** 2, v = Math.sqrt(s); return { kind: 'pythagoras', topic: 'geometry', title: "Pythagoras' theorem", read: 'Right-angled triangle, short sides ' + l[0] + ' and ' + l[1], answer: 'Hypotenuse = ' + neat(v) + (un && ' ' + un), values: [v], proved: true, steps: [{ t: 'Square both short sides and add', m: l[0] + '² + ' + l[1] + '² = ' + neat(s), why: 'a² + b² = c², where c is the longest side.' }, { t: 'Square root', m: '√' + neat(s) + ' = ' + neat(v), why: 'This undoes the square.' }] }; } if (o == null || o >= c) miss('The hypotenuse must be the longest side.'); const s = c * c - o * o, v = Math.sqrt(s); return { kind: 'pythagoras', topic: 'geometry', title: "Pythagoras' theorem", read: 'Right-angled triangle, hypotenuse ' + c + ', one side ' + o, answer: 'Other side = ' + neat(v) + (un && ' ' + un), values: [v], proved: true, steps: [{ t: 'Square the hypotenuse, take away the other square', m: c + '² − ' + o + '² = ' + neat(s), why: 'a² + b² = c², so a² = c² − b².' }, { t: 'Square root', m: '√' + neat(s) + ' = ' + neat(v), why: 'This undoes the square.' }] }; } }
    return null;
  }
  const toF = (x) => { const s = String(Math.abs(x)); const f = toFr(s.includes('e') ? '0' : s); return x < 0 ? neg(f) : f; };
  function points(t, [[a, b], [c, d]]) {
    const p = (x, y) => '(' + show(x) + ', ' + show(y) + ')', dx = sub(c, a), dy = sub(d, b), base = { topic: 'geometry', proved: true };
    if (/mid/i.test(t)) { const x = div(add(a, c), fr(2)), y = div(add(b, d), fr(2)); return Object.assign(base, { kind: 'midpoint', title: 'Midpoint', read: 'Midpoint of ' + p(a, b) + ' and ' + p(c, d), answer: p(x, y), values: [val(x), val(y)], steps: [{ t: 'Take the mean of the x values', m: '(' + show(a) + ' + ' + bracket(show(c)) + ') ÷ 2 = ' + show(x), why: 'Halfway across.' }, { t: 'Take the mean of the y values', m: '(' + show(b) + ' + ' + bracket(show(d)) + ') ÷ 2 = ' + show(y), why: 'Halfway up.' }] }); }
    if (/distance|length|how far/i.test(t)) { const s = add(mul(dx, dx), mul(dy, dy)), v = Math.sqrt(val(s)); return Object.assign(base, { kind: 'distance', title: 'Distance between two points', read: 'Distance from ' + p(a, b) + ' to ' + p(c, d), answer: neat(v), values: [v], steps: [{ t: 'Find how far across and up', m: 'across ' + show(dx) + ', up ' + show(dy), why: 'These are the short sides of a right-angled triangle.' }, { t: "Use Pythagoras' theorem", m: '√(' + bracket(show(dx)) + '² + ' + bracket(show(dy)) + '²) = √' + show(s) + ' = ' + neat(v), why: 'The distance is the longest side.' }] }); }
    if (zero(dx)) return Object.assign(base, { kind: 'line', title: 'Line through two points', read: 'Line through ' + p(a, b) + ' and ' + p(c, d), answer: 'x = ' + show(a), values: [val(a)], steps: [{ t: 'Compare the x values', m: 'Both are ' + show(a), why: 'The line goes straight up, so its gradient is undefined.' }] });
    const g = div(dy, dx), k = sub(b, mul(g, a)), eq = 'y = ' + pStr(tidy([{ c: g, e: { x: 1 } }, { c: k, e: {} }])), steps = [{ t: 'Find the gradient', m: '(' + show(d) + ' − ' + bracket(show(b)) + ') ÷ (' + show(c) + ' − ' + bracket(show(a)) + ') = ' + show(g), why: 'Gradient is the change in y over the change in x.' }];
    if (/gradient|slope/i.test(t) && !/equation/i.test(t)) return Object.assign(base, { kind: 'gradient', title: 'Gradient', read: 'Gradient of the line through ' + p(a, b) + ' and ' + p(c, d), answer: show(g), values: [val(g)], steps, graph: { a: 0, b: val(g), c: val(k), x: 'x' } });
    return Object.assign(base, { kind: 'line', title: 'Line through two points', read: 'Line through ' + p(a, b) + ' and ' + p(c, d), answer: eq, values: [val(g), val(k)], graph: { a: 0, b: val(g), c: val(k), x: 'x' }, steps: steps.concat({ t: 'Put one point into y = mx + c', m: show(b) + ' = ' + bracket(show(g)) + ' × ' + bracket(show(a)) + ' + c, so c = ' + show(k), why: 'The point is on the line, so it fits the equation.' }, { t: 'Write the equation', m: eq, why: 'The other point fits it too.' }) });
  }
  function graphOf(rhs) { // y = something in x
    const P = poly(parse(rhs)), x = one(P) || 'x', d = degree(P, x); if (d > 2 || P.some(t => (t.e[x] || 0) < 0)) miss('I can only draw straight lines and quadratics for now.');
    const [a, b, c] = [2, 1, 0].map(i => co(P, x, i)), g = { a: val(a), b: val(b), c: val(c), x };
    if (d < 2) return { kind: 'graph', topic: 'algebra', title: 'Straight-line graph', read: 'Draw y = ' + pStr(P), answer: 'Gradient ' + show(b) + ', crosses the y-axis at ' + show(c), values: [g.b, g.c], graph: g, proved: true, steps: [{ t: 'Match it to y = mx + c', m: 'm = ' + show(b) + ', c = ' + show(c), why: 'm is the steepness and c is where it meets the y-axis.' }].concat(zero(b) ? [] : [{ t: 'Find where it crosses the x-axis', m: 'y = 0 gives ' + x + ' = ' + show(div(neg(c), b)), why: 'On the x-axis, y is 0.' }]) };
    const h = div(neg(b), mul(fr(2), a)), k = put(P, { [x]: h }), D = val(b) ** 2 - 4 * val(a) * val(c), up = val(a) > 0, r = D >= 0 ? [(-val(b) - Math.sqrt(D)) / (2 * val(a)), (-val(b) + Math.sqrt(D)) / (2 * val(a))].sort((p, q) => p - q) : [];
    return { kind: 'graph', topic: 'algebra', title: 'Quadratic graph', read: 'Draw y = ' + pStr(P), answer: (up ? 'Lowest' : 'Highest') + ' point (' + show(h) + ', ' + show(k) + ')', values: [val(h), val(k)], graph: g, proved: true, steps: [{ t: 'Look at the number in front of ' + x + '²', m: show(a), why: up ? 'It is positive, so the curve opens upwards like a smile.' : 'It is negative, so the curve opens downwards.' }, { t: 'Find the turning point', m: x + ' = −b ÷ 2a = ' + show(h) + ', y = ' + show(k), why: 'The curve is symmetrical about this line.' }, { t: 'Find where it meets the axes', m: 'y-axis: ' + show(c) + '\n' + x + '-axis: ' + (r.length ? (D === 0 ? neat(r[0]) : r.map(neat).join(' and ')) : 'never'), why: 'Put ' + x + ' = 0, then y = 0.' }] };
  }

  /* ---------- The front door ---------- */
  const LEAD = /^(?:please\s+)?(?:q(?:uestion)?\s*\d*\s*[:.)]\s*)?(?:\(?[a-z0-9]{1,2}[).]\s+)?(?:can you\s+)?(?:solve(?: the)?(?: equations?| inequality)?(?: for [a-z]\b)?|find (?:the value of )?[a-z](?: if| when| in)?\b|work out|evaluate|calculate|what is|what's|compute|find)?\s*:?\s*/i;
  function maths(raw) {
    const t = clean(raw).replace(/[?]+$/, '').replace(/\.$/, ''); dec = /\d\.\d/.test(t);
    const said = words(t); if (said) return said;
    let m;
    if ((m = t.match(/^(?:please\s+)?(factori[sz]e|expand(?: and simplify)?|simplify|differentiate|find the derivative of|derivative of|integrate|integral of|sketch|draw|plot|graph)\s*(?:the graph of|fully|completely|with respect to x)?\s*:?\s*(.+)$/i))) {
      const w = m[1].toLowerCase(), b = m[2].replace(/\s*with respect to [a-z]$/i, '');
      if (/^fact/.test(w)) return factorise(b); if (/^exp|^simp/.test(w)) return vars(parse(b)).size ? expand(b) : sums(b);
      if (/deriv|diff/.test(w)) return calculus(b, 'd'); if (/integ/.test(w)) return calculus(b, 'i');
      return graphOf(b.replace(/^y\s*=/i, ''));
    }
    const body = t.replace(LEAD, '').trim();
    if ((body.match(/=/g) || []).length === 2 && !/[<>]/.test(body)) { const p = body.split(/\s*(?:,|;|\band\b|\n|&)\s*/i).filter(Boolean); if (p.length === 2) return pair(p[0], p[1]); const g = body.match(/^(.+?=\s*-?[\d.]+)\s+(.+=.+)$/); if (g) return pair(g[1], g[2]); }
    if (/[<>]/.test(body)) return inequality(body);
    if ((body.match(/=/g) || []).length === 1) { const [l, r] = body.split('='); if (!r.trim()) return sums(l); if (/^\s*(y|f\s*\(\s*x\s*\))\s*$/i.test(l) && /x/i.test(r)) return graphOf(r); return equation(l, r); }
    if (/=/.test(body)) miss('I see more than one equals sign. Put each equation on its own line.');
    const spaced = body.replace(/(\d)\s+x\s+(\d)/gi, '$1*$2'); // "3 x 4" means times
    const e = parse(spaced); return vars(e).size ? expand(spaced) : sums(spaced);
  }

  /* Another one like it: new numbers in the same question, kept only when it works out as neatly. */
  function again(text, r) {
    r = r || Math.random; let first; try { first = run(text); } catch (e) { return null; } if (first.miss) return null;
    const pick = (a, b) => a + Math.floor(r() * (b - a + 1)), nz = (a, b) => pick(a, b) || 1;
    if (first.kind === 'balance') { const L = ['Mg + O2 → MgO', 'Na + H2O → NaOH + H2', 'CH4 + O2 → CO2 + H2O', 'Al + Cl2 → AlCl3', 'N2 + H2 → NH3', 'Fe2O3 + CO → Fe + CO2', 'C2H4 + O2 → CO2 + H2O', 'Zn + HCl → ZnCl2 + H2'].map(q => 'Balance ' + q).filter(q => { const s = run(q); return !s.miss && s.answer !== first.answer; }); return L[pick(0, L.length - 1)]; }
    if (first.kind === 'quadratic' && first.exact) { const p = nz(-8, 8), q = nz(-8, 8), a = Math.abs(first.graph.a) > 1 ? pick(2, 3) : 1, B = -(a * q + p), C = p * q; return 'Solve ' + (a === 1 ? '' : a) + 'x^2 ' + (B < 0 ? '- ' + -B : '+ ' + B) + 'x ' + (C < 0 ? '- ' + -C : '+ ' + C) + ' = 0'; }
    if (first.kind === 'sequence') { const a = pick(-6, 12), d = nz(2, 9) * (r() < .25 ? -1 : 1), q = /n\^2|n²/.test(first.answer); return 'nth term of ' + [1, 2, 3, 4].map(n => (q ? n * n * (d > 4 ? 2 : 1) + a : a + d * n)).join(', '); }
    if (first.kind === 'factorise' && /^\(\w+ [−+] \d+\)\(\w+ [−+] \d+\)$/.test(first.answer) && /^[^+]*-[^+-]*$/.test(clean(text))) return 'factorise ' + ['', '', '4', '9'][pick(0, 3)] + 'x^2 - ' + [1, 4, 16, 25, 49, 64, 81, 121][pick(0, 7)];
    if (first.kind === 'pythagoras') { const T = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]][pick(0, 4)], k = pick(1, 2); const hy = /^Hyp/.test(first.answer); return hy ? 'right-angled triangle with sides ' + T[0] * k + ' cm and ' + T[1] * k + ' cm, find the hypotenuse' : 'right-angled triangle with hypotenuse ' + T[2] * k + ' cm and one side ' + T[0] * k + ' cm, find the other side'; }
    const whole_ = (v) => Math.abs(v - Math.round(v)) < 1e-9, tidyish = (v) => Math.abs(v * 60 - Math.round(v * 60)) < 1e-6, test = first.values.every(whole_) ? whole_ : first.values.every(tidyish) ? tidyish : () => true;
    const cancel = (s) => (s.match(/\d+\s*\/\s*\d+/g) || []).some(q => { const [a, b] = q.split('/').map(Number); return gcd(a, b) > 1; });
    const nice = (s, q) => s.values.every(v => test(v) && Math.abs(v) < 1e7 && (v !== 0 || first.values.includes(0))) && !/\b1 (years|terms)|does not factorise|^No |^True/.test(q + '|' + s.answer) && !/^No |not factorise/.test(s.answer) && !(s.kind === 'hcf' && s.values[0] === 1) && (cancel(String(text)) || !cancel(q));
    for (let i = 0; i < 400; i++) {
      let next = String(text).replace(/(\^\s*-?\s*)?(\d+(?:\.\d+)?)(?![\d.]*\s*(?:th|nd|rd|st)\b)/g, (all, pw, d, at) => {
        if (pw || /g ?= ?$/.test(String(text).slice(0, at)) || /[A-Za-z)]$/.test(String(text).slice(0, at)) && !/\bx$/i.test(String(text).slice(0, at))) return all; // powers and chemical subscripts stay
        const v = +d, dp = (d.split('.')[1] || '').length; if (v === 0) return all;
        const k = v < 12 && !dp ? Math.max(1, v + pick(-3, 4)) : v * [.5, .6, .8, 1.2, 1.5, 2, 2.5][pick(0, 6)]; return String(+k.toFixed(dp && dp + 0 || (v >= 12 && k % 1 ? 0 : 0)));
      });
      if (next === String(text)) continue; next = next.replace(/(^|[^\d.])1(?=[a-z](?![a-z]))/g, '$1'); let s; try { s = run(next); } catch (e) { continue; }
      if (!s.miss && s.kind === first.kind && s.values.length === first.values.length && s.answer !== first.answer && nice(s, next) && s.steps.length >= Math.min(2, first.steps.length)) return next;
    }
    return null;
  }
  /* Is the student's answer right? Compares the numbers, in any order, with room for rounding to 3 s.f. */
  function matches(sol, said) {
    const t = clean(String(said).replace(/(\d) (?=\d{3}(?!\d))/g, '$1')).replace(/(\d)\s*\/\s*(\d+)/g, (a, b, c) => a); const got = [...t.matchAll(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g)].map(m => { const [a, b] = m[0].split('/').map(Number); return b ? a / b : a; });
    if (sol.values.length) return got.length >= sol.values.length && sol.values.every(v => got.some(g => Math.abs(g - v) <= Math.max(1e-9, Math.abs(v) * .006)));
    const flat = (s) => clean(s).toLowerCase().replace(/^.*=/, '').replace(/[\s*]/g, ''); if (flat(said) === flat(sol.answer)) return true;
    try { return pStr(poly(parse(clean(said).replace(/^.*=/, '').replace(/\+\s*c$/i, '')))) === pStr(poly(parse(clean(sol.answer).replace(/^.*=/, '').replace(/\+\s*c$/i, '')))); } catch (e) { return false; }
  }

  const EXTRA = []; // part 2 adds physics and chemistry here
  function run(text) {
    const t = String(text || '').trim(); if (!t) return { miss: 'Type a question, or snap a photo of one.' };
    if (t.length > 600) return { miss: 'That is a long one. Give me one question at a time.' };
    for (const f of EXTRA) { let r = null; try { r = f(t); } catch (e) { if (!(e instanceof Miss)) throw e; return { miss: e.message, words: !!e.words }; } if (r) return Object.assign({ text: t }, r); }
    try { return Object.assign({ text: t }, maths(t)); } catch (e) { if (e instanceof Miss || e instanceof RangeError) return { miss: e.message, words: !!e.words }; throw e; }
  }
  TL.solver = { run, again, matches, EXTRA, Miss, miss, sig, neat, sup, minus, fr, add, mul, div, sub, neg, val, zero, gcd, lcm, clean };
})(window.TL = window.TL || {});
