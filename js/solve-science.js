/* The science half of the exact solver (js/solve-maths.js): O level physics formulas, chemical formulas and equations,
   and half-life. It reads the quantities in a question by their units, finds formulas that lead to what is asked, and
   works them through. It would rather say nothing than guess: every number in the question must be used, and the
   answer must be the only one its formulas can give. Anything else goes on to Claude. */
(function (TL) {
  const S = TL.solver, { sig, neat } = S, show = (x) => { const a = Math.abs(x); if (a && (a >= 1e6 || a < 1e-3)) { const e = Math.floor(Math.log10(a)), m = x / 10 ** e; return sig(m) + ' × 10' + S.sup(String(e)); } return neat(x); };
  const SI = { m: [1, 'm'], g: 0, s: [1, 's'] };

  /* ---------- Physics ---------- */
  // unit as written -> [what it measures, how many SI units, SI unit]
  const UNITS = [
    ['J/(kg °C)', 'c', 1, 'J/kg ?°? ?C|J/\\(kg °?C\\)|J kg-1 °?C-1|J/\\(kg K\\)|J/kgK|J/kg K'], ['J/kg', 'L', 1, 'J/kg'], ['kg/m³', 'rho', 1, 'kg/m3|kg m-3'], ['g/cm³', 'rho', 1000, 'g/cm3|g cm-3'],
    ['km/h', 'v', 1 / 3.6, 'km/h|kmh|km per hour|kph'], ['m/s²', 'a', 1, 'm/s2|m s-2|m/s/s|m/s\\^2'], ['m/s', 'v', 1, 'm/s|m s-1|metres per second'], ['cm/s', 'v', .01, 'cm/s'], ['N/kg', 'g', 1, 'N/kg'], ['N m', 'M', 1, 'N ?m'], ['kWh', 'E', 3.6e6, 'kWh'],
    ['kPa', 'p', 1e3, 'kPa'], ['Pa', 'p', 1, 'Pa|N/m2'], ['kN', 'F', 1e3, 'kN'], ['N', 'F', 1, 'N|newtons?'], ['MJ', 'E', 1e6, 'MJ'], ['kJ', 'E', 1e3, 'kJ'], ['J', 'E', 1, 'J|joules?'], ['MW', 'P', 1e6, 'MW'], ['kW', 'P', 1e3, 'kW'], ['W', 'P', 1, 'W|watts?'],
    ['kV', 'V', 1e3, 'kV'], ['V', 'V', 1, 'V|volts?'], ['mA', 'I', 1e-3, 'mA'], ['A', 'I', 1, 'A|amps?|amperes?'], ['kΩ', 'R', 1e3, 'k ?(?:Ω|Ω|ohms?)'], ['Ω', 'R', 1, 'Ω|Ω|ohms?'], ['mC', 'Q', 1e-3, 'mC'], ['MHz', 'f', 1e6, 'MHz'], ['kHz', 'f', 1e3, 'kHz'], ['Hz', 'f', 1, 'Hz|hertz'],
    ['°C', 'T', 1, '° ?C|degrees C(?:elsius)?'], ['C', 'Q', 1, 'C|coulombs?'], ['cm³', 'vol', 1e-6, 'cm3'], ['m³', 'vol', 1, 'm3'], ['cm²', 'A', 1e-4, 'cm2'], ['m²', 'A', 1, 'm2'], ['kg', 'm', 1, 'kg|kilograms?'], ['g', 'm', 1e-3, 'g|grams?'], ['ms', 't', 1e-3, 'ms|milliseconds?'],
    ['min', 't', 60, 'min(?:ute)?s?'], ['h', 't', 3600, 'h|hours?|hrs?'], ['s', 't', 1, 's|secs?|seconds?'], ['km', 'd', 1e3, 'km|kilometres?'], ['cm', 'd', .01, 'cm|centimetres?'], ['mm', 'd', 1e-3, 'mm|millimetres?'], ['nm', 'd', 1e-9, 'nm'], ['m', 'd', 1, 'm|metres?|meters?']];
  const FOUND = new RegExp('(?<![\\w.])(-?\\d[\\d ]*(?:\\.\\d+)?(?: ?[x×] ?10\\^?-?\\d+)?) ?(?:' + UNITS.map((u, i) => '(?<u' + i + '>' + u[3] + ')').join('|') + ')(?![\\w²³°])', 'g');
  // letter -> [name, SI unit, symbol]
  const Q = { s: ['distance', 'm', 's'], v: ['speed', 'm/s', 'v'], u: ['starting speed', 'm/s', 'u'], w: ['final speed', 'm/s', 'v'], t: ['time', 's', 't'], a: ['acceleration', 'm/s²', 'a'], F: ['force', 'N', 'F'], m: ['mass', 'kg', 'm'], W: ['weight', 'N', 'W'], g: ['gravitational field strength', 'N/kg', 'g'],
    M: ['moment', 'N m', 'M'], x: ['distance from the pivot', 'm', 'd'], p: ['pressure', 'Pa', 'p'], A: ['area', 'm²', 'A'], rho: ['density', 'kg/m³', 'ρ'], vol: ['volume', 'm³', 'V'], h: ['height', 'm', 'h'], E: ['energy', 'J', 'E'], K: ['kinetic energy', 'J', 'Eₖ'], G: ['gravitational potential energy', 'J', 'Eₚ'], P: ['power', 'W', 'P'],
    V: ['potential difference', 'V', 'V'], I: ['current', 'A', 'I'], R: ['resistance', 'Ω', 'R'], Q: ['charge', 'C', 'Q'], f: ['frequency', 'Hz', 'f'], l: ['wavelength', 'm', 'λ'], T: ['period', 's', 'T'], c: ['specific heat capacity', 'J/(kg °C)', 'c'], D: ['temperature change', '°C', 'Δθ'], L: ['specific latent heat', 'J/kg', 'l'] };
  // each formula: a name, its letters, and one rearrangement for each letter [how it is written, how it is worked]
  const tri = (topic, a, b, c) => ({ topic, v: [a, b, c], r: { [a]: [`{${b}} × {${c}}`, (k) => k[b] * k[c]], [b]: [`{${a}} ÷ {${c}}`, (k) => k[a] / k[c]], [c]: [`{${a}} ÷ {${b}}`, (k) => k[a] / k[b]] } });
  const four = (topic, a, b, c, d) => ({ topic, v: [a, b, c, d], r: Object.assign({ [a]: [`{${b}} × {${c}} × {${d}}`, (k) => k[b] * k[c] * k[d]] }, ...[[b, c, d], [c, b, d], [d, b, c]].map(([x, y, z]) => ({ [x]: [`{${a}} ÷ ({${y}} × {${z}})`, (k) => k[a] / (k[y] * k[z])] }))) });
  const LAWS = [tri('Speed', 's', 'v', 't'), tri('Forces', 'F', 'm', 'a'), tri('Weight', 'W', 'm', 'g'), tri('Moments', 'M', 'F', 'x'), tri('Pressure', 'F', 'p', 'A'), tri('Density', 'm', 'rho', 'vol'), four('Pressure in liquids', 'p', 'h', 'rho', 'g'),
    tri('Work', 'E', 'F', 's'), tri('Power', 'E', 'P', 't'), four('Potential energy', 'G', 'm', 'g', 'h'), tri("Ohm's law", 'V', 'I', 'R'), tri('Charge', 'Q', 'I', 't'), tri('Electrical power', 'P', 'V', 'I'), tri('Waves', 'v', 'f', 'l'), four('Heat', 'E', 'm', 'c', 'D'), tri('Latent heat', 'E', 'm', 'L'),
    { topic: 'Period', v: ['T', 'f'], r: { T: ['1 ÷ {f}', (k) => 1 / k.f], f: ['1 ÷ {T}', (k) => 1 / k.T] } },
    { topic: 'Kinetic energy', v: ['K', 'm', 'v'], r: { K: ['½ × {m} × {v}²', (k) => .5 * k.m * k.v ** 2], m: ['2 × {K} ÷ {v}²', (k) => 2 * k.K / k.v ** 2], v: ['√(2 × {K} ÷ {m})', (k) => Math.sqrt(2 * k.K / k.m)] } },
    { topic: 'Acceleration', v: ['a', 'w', 'u', 't'], r: { a: ['({w} − {u}) ÷ {t}', (k) => (k.w - k.u) / k.t], w: ['{u} + {a} × {t}', (k) => k.u + k.a * k.t], u: ['{w} − {a} × {t}', (k) => k.w - k.a * k.t], t: ['({w} − {u}) ÷ {a}', (k) => (k.w - k.u) / k.a] } },
    { topic: 'Electrical power', v: ['P', 'I', 'R'], r: { P: ['{I}² × {R}', (k) => k.I ** 2 * k.R], R: ['{P} ÷ {I}²', (k) => k.P / k.I ** 2], I: ['√({P} ÷ {R})', (k) => Math.sqrt(k.P / k.R)] } },
    { topic: 'Electrical power', v: ['P', 'V', 'R'], r: { P: ['{V}² ÷ {R}', (k) => k.V ** 2 / k.R], R: ['{V}² ÷ {P}', (k) => k.V ** 2 / k.P], V: ['√({P} × {R})', (k) => Math.sqrt(k.P * k.R)] } }];
  const ASK = [['l', 'wavelength'], ['f', 'frequency'], ['T', 'period'], ['a', 'acceleration|deceleration'], ['K', 'kinetic energy'], ['G', '(?:gravitational )?potential energy|g\\.?p\\.?e'], ['c', 'specific heat capacity'], ['L', '(?:specific )?latent heat'], ['D', '(?:temperature (?:rise|change|increase)|rise in temperature)'], ['R', 'resistance'], ['V', 'potential difference|voltage|p\\.?d\\.?'], ['I', 'current'], ['Q', 'charge'],
    ['P', 'power'], ['p', 'pressure'], ['rho', 'density'], ['vol', 'volume'], ['A', 'area'], ['M', 'moment'], ['W', 'weight'], ['F', '(?:resultant |average |net )?force'], ['m', 'mass'], ['E', 'energy|heat|work(?: done)?|electrical energy'], ['w', 'final (?:speed|velocity)'], ['u', '(?:initial|starting) (?:speed|velocity)'], ['v', 'speed|velocity|how fast'], ['h', 'height|depth|how high|how deep'], ['s', 'distance|how far'], ['t', 'time(?: taken)?|how long']];

  function physics(text) {
    let t = ' ' + text.replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/⁻¹/g, '-1').replace(/⁻²/g, '-2').replace(/⁻³/g, '-3').replace(/−/g, '-').replace(/(\d),(\d{3})(?!\d)/g, '$1$2') + ' ';
    if (/→|->|\bmol\b|\bmoles?\b|echo|efficien|parallel|turns|half-?life|refract|friction|air resistance of|on average|each (?:side|lamp|resistor)|both|two (?:forces|resistors|lamps)|\bseries\b|elastic|graph|per kwh|cost/i.test(t)) return null; // more than one step of reading: not for this part
    t = t.replace(/\b(?:from|at) rest\b/gi, 'from 0 m/s').replace(/\bto (?:rest|a stop|a halt)\b/gi, 'to 0 m/s');
    const known = {}, given = [], left = t.replace(FOUND, (all, num, ...rest) => {
      const g = rest[rest.length - 1], i = Object.keys(g).findIndex(k => g[k] != null), [unit, kind, scale] = UNITS[i], pow = /[x×] ?10\^?(-?\d+)/.exec(num), n = parseFloat(num.replace(/[x×].*/, '').replace(/ /g, '')) * (pow ? 10 ** +pow[1] : 1); given.push({ kind, n: n * scale, unit, raw: neat(parseFloat(num.replace(/[x×].*/, '').replace(/ /g, ''))) + (pow ? ' × 10' + S.sup(pow[1]) : ''), scale, at: rest[rest.length - 3] }); return ' # ';
    });
    if (!given.length || /\d/.test(left.replace(/\bg ?= ?10\b/, ''))) return null; // a number it cannot place
    // what is asked: the quantity after "find", "what is", "calculate" and so on
    const asks = left.split(/(?<=[.?!])\s+/).map(x => (/(?:what(?:'s| is| was| are)?|calculate|find|work out|determine|how (?=far|fast|long|high|deep|much)).*$/i.exec(x) || [])[0]).filter(Boolean); if (asks.length !== 1) return null; const q = asks[0]; // one question at a time
    const ask = /how far/i.test(q) ? 's' : /how fast/i.test(q) ? 'v' : /how long/i.test(q) ? 't' : /how (high)/i.test(q) ? 'h' : /how deep/i.test(q) ? 'h' : (() => { const c = q.replace(/^(what|calculate|find|work out|determine|how much)(?:'s| is| was| are)?( the| its)?/i, ''); let best = null; for (const [k, w] of ASK) { const m = new RegExp('\\b(?:' + w + ')\\b', 'i').exec(c); if (m && (!best || m.index < best.i)) best = { k, i: m.index }; } return best && best.k; })();
    if (!ask) return null;
    const speeds = given.filter(x => x.kind === 'v');
    if (speeds.length > 2 || given.filter(x => x.kind === 'T').length > 2) return null;
    const put = (k, x) => { if (known[k] != null) return false; known[k] = x; return true; };
    for (const x of given) {
      const near = t.slice(Math.max(0, x.at - 28), x.at + 34).toLowerCase(); let k = x.kind;
      if (k === 'd') k = /wavelength/.test(near) || (/wave/i.test(t) && ask !== 's') ? 'l' : /pivot|from the nut|spanner|hinge|moment/i.test(t) ? 'x' : /high|height|deep|depth|below|above|lift|raise|fall|drop|up a|climb/i.test(t) && !/along|horizontal|floor|push|pull|drag/i.test(t) ? 'h' : 's';
      else if (k === 'v') { if (speeds.length === 2 || (/accelerat|decelerat|slows|speeds up|brak/i.test(t) && (ask === 'a' || known.a || given.some(y => y.kind === 'a')))) k = speeds.length === 2 && x === speeds[1] ? 'w' : 'u'; }
      else if (k === 'T') { const ts = given.filter(y => y.kind === 'T'); if (ts.length === 2) { if (x === ts[0]) { put('D', Math.abs(ts[1].n - ts[0].n)); } continue; } if (!/\bby #?|rise|rises|change|increase|fall|drop|warm(?:s|ed)? by/i.test(near)) return null; k = 'D'; }
      else if (k === 'F') k = /weigh/i.test(near) && ask !== 'a' && !/resultant|push|pull/i.test(near) ? 'W' : 'F';
      else if (k === 'E') k = /kinetic/i.test(near) ? 'K' : /potential energy/i.test(near) ? 'G' : 'E';
      else if (k === 't' && /period/i.test(near)) k = 'T';
      if (!put(k, x.n)) return null; x.k = k;
    }
    if (known.p == null && known.h != null && known.rho != null && ask !== 'p') return null;
    const gUsed = known.g == null && (/weigh|lift|raise|fall|drop|climb|potential|below|depth|deep|g ?=/i.test(t) || ask === 'W' || ask === 'G' || (known.m != null && known.A != null)); if (gUsed) known.g = 10;
    let target = ask; if (ask === 'E' && (known.h != null || /lift|raise|climb/i.test(t)) && known.m != null && known.c == null) target = 'G'; if (ask === 'v' && known.u != null && known.a != null) target = 'w'; if (ask === 'F' && known.g != null && known.m != null && known.a == null && !known.p) target = 'W';
    if (target === 'E' && known.W != null && (known.h != null || known.s != null)) { known.F = known.W; known.s = known.s != null ? known.s : known.h; }
    if (known.W != null && known.F == null && (target === 'p' || target === 'M' || target === 'A')) known.F = known.W; // the push is its weight
    if (known[target] != null) return null;
    const laws = LAWS.concat(known.m != null && known.A != null && known.F == null ? tri('Weight', 'F', 'm', 'g') : [], target === 'P' && known.h != null && known.t != null ? { topic: 'Energy', v: ['E', 'G'], r: { E: ['{G}', (k) => k.G] } } : []);
    // shortest chain of formulas from what is known to what is asked, using every number given
    const must = given.filter(x => x.k).map(x => x.k).filter(k => k !== 'g'), found = [];
    (function look(k, chain, depth) {
      if (k[target] != null) { const used = new Set(); (function need(x) { const c = chain.find(y => y.out === x); if (!c) return used.add(x); c.law.v.forEach(y => y !== x && need(y)); })(target); if (must.every(x => used.has(x) || (known.F === known.W && (x === 'W' || x === 'h')))) found.push(chain); return; }
      if (!depth) return;
      laws.forEach(law => { const miss = law.v.filter(x => k[x] == null); if (miss.length !== 1 || !law.r[miss[0]]) return; const out = miss[0], v = law.r[out][1](k); if (!isFinite(v) || (v < 0 && out !== 'a')) return; if (depth === 1 && out !== target) return; look(Object.assign({}, k, { [out]: v }), chain.concat({ law, out, v }), depth - 1); });
    })(known, [], 3);
    if (!found.length) return null; found.sort((a, b) => a.length - b.length); const best = found[0], val = best[best.length - 1].v;
    if (found.some(c => Math.abs(c[c.length - 1].v - val) > Math.abs(val) * 1e-6)) return null; // two readings, two answers: not sure enough
    const steps = [], conv = given.filter(x => x.scale !== 1 && x.k), k = Object.assign({}, known), sym = (x) => Q[x][2];
    if (conv.length) steps.push({ t: 'Change to SI units', m: conv.map(x => x.raw + ' ' + x.unit + ' = ' + show(x.n) + ' ' + Q[x.k][1]).join('\n'), why: 'The formulas only work when every quantity is in its standard unit.' });
    best.forEach((c, i) => { const [w] = c.law.r[c.out], fill = w.replace(/\{(\w+)\}/g, (_, x) => show(k[x])); steps.push({ t: (i && i === best.length - 1 ? 'Now find the ' : 'Find the ') + Q[c.out][0], m: sym(c.out) + ' = ' + w.replace(/\{(\w+)\}/g, (_, x) => sym(x)) + '\n' + sym(c.out) + ' = ' + fill + '\n' + sym(c.out) + ' = ' + show(c.v) + ' ' + Q[c.out][1], why: c.law.v.filter(x => x !== c.out).map(x => sym(x) + ' is the ' + Q[x][0]).join(', ') + '.' + (c.law.v.includes('g') && gUsed ? ' g is taken as 10 N/kg.' : '') }); k[c.out] = c.v; });
    // a journey in km and hours is answered in km and hours, as the question would be marked
    if ('vst'.includes(target) && given.length === 2 && best.length === 1 && given.some(x => x.unit === 'km' || x.unit === 'km/h') && given.every(x => x.unit === 'km/h' || x.unit === 'km' || (x.k === 't' && x.n >= 60)) && !/in (?:m\/s|m s-1|metres|meters|seconds)/i.test(t)) {
      const g = (y) => given.find(x => x.k === y), of = (y, k0) => g(y) && g(y).n / k0, d = of('s', 1000), v = of('v', 1 / 3.6), h = of('t', 3600), out = target === 'v' ? d / h : target === 's' ? v * h : d / v, un = { v: 'km/h', s: 'km', t: 'h' }[target], T = g('t');
      if (isFinite(out) && out > 0) {
        const f = target === 'v' ? ['v = s ÷ t', neat(d) + ' ÷ ' + neat(h)] : target === 's' ? ['s = v × t', neat(v) + ' × ' + neat(h)] : ['t = s ÷ v', neat(d) + ' ÷ ' + neat(v)], mins = target === 't' && Math.abs(out % 1) > 1e-9 ? out * 60 : 0, y = sym(target);
        return { kind: 'physics', topic: 'Speed', title: Q[target][0].charAt(0).toUpperCase() + Q[target][0].slice(1), read: 'Find the ' + Q[target][0] + ', given ' + given.map(x => Q[x.k][0] + ' ' + x.raw + ' ' + x.unit).join(', '), answer: neat(out) + ' ' + un + (mins ? ' (' + neat(mins) + ' minutes)' : ''), values: [out],
          steps: (T && Math.abs(T.scale - 3600) > 1 ? [{ t: 'Change the time to hours', m: T.raw + ' ' + T.unit + ' = ' + neat(h) + ' h', why: 'The distance is in km, so hours give a speed in km/h.' }] : []).concat({ t: 'Find the ' + Q[target][0], m: f[0] + '\n' + y + ' = ' + f[1] + '\n' + y + ' = ' + neat(out) + ' ' + un, why: 'Speed is the distance covered in each hour.' + (target === 'v' ? ' In m/s this is ' + show(out / 3.6) + '.' : '') }), check: null, exact: true };
      }
    }
    if (target === 'rho' && given.every(x => x.unit === 'g' || x.unit === 'cm³') && given.length === 2) { const [m, v] = [given.find(x => x.k === 'm'), given.find(x => x.k === 'vol')], d = v && m && (m.n * 1e3) / (v.n * 1e6); if (d) return { kind: 'physics', topic: 'Density', title: 'Density', read: 'Find the density, given mass ' + m.raw + ' g, volume ' + v.raw + ' cm³', answer: neat(d) + ' g/cm³', values: [d], steps: [{ t: 'Find the density', m: 'ρ = m ÷ V\nρ = ' + m.raw + ' ÷ ' + v.raw + '\nρ = ' + neat(d) + ' g/cm³', why: 'Density is the mass of each cubic centimetre. In kg/m³ this is ' + show(d * 1000) + '.' }], check: null, exact: true }; }
    return { kind: 'physics', topic: best[best.length - 1].law.topic, title: Q[ask][0].charAt(0).toUpperCase() + Q[ask][0].slice(1), read: 'Find the ' + Q[ask][0] + ', given ' + given.filter(x => x.k || x.kind === 'T').map(x => (x.k ? Q[x.k][0] : 'temperature') + ' ' + x.raw + ' ' + x.unit).join(', '), answer: show(val) + ' ' + Q[target][1], values: [val], steps, check: null, proved: false, exact: true, unit: Q[target][1] };
  }

  /* Two common ones that are not a single formula: resistors joined together, and efficiency. */
  function circuits(text) {
    const t = text.replace(/ohms?/gi, 'Ω'); if (/battery|cell|current|voltage|\bV\b|power/i.test(t.replace(/combined|total/gi, ''))) return null;
    const rs = [...t.matchAll(/(\d+(?:\.\d+)?) ?[ΩΩ]/g)].map(m => +m[1]), par = /parallel/i.test(t), ser = /series/i.test(t); if (rs.length < 2 || par === ser || !/resistance/i.test(t) || (t.match(/\d+(?:\.\d+)?/g) || []).length !== rs.length || rs.some(r => !r)) return null;
    const v = par ? 1 / rs.reduce((a, r) => a + 1 / r, 0) : rs.reduce((a, b) => a + b, 0);
    return { kind: 'physics', topic: 'Resistors', title: 'Combined resistance', read: rs.map(neat).join(' Ω and ') + ' Ω in ' + (par ? 'parallel' : 'series'), answer: neat(v) + ' Ω', values: [v], exact: true, check: par ? { t: 'Quick check', m: neat(v) + ' Ω is smaller than the smallest resistor, as it should be in parallel.' } : null,
      steps: par ? [{ t: 'Write the parallel formula', m: '1/R = ' + rs.map(r => '1/' + neat(r)).join(' + '), why: 'Each branch gives the current another path.' }, { t: 'Turn it over', m: '1/R = ' + sig(1 / v) + '\nR = ' + neat(v) + ' Ω', why: 'R is 1 divided by that total.' }] : [{ t: 'Add them up', m: 'R = ' + rs.map(neat).join(' + ') + ' = ' + neat(v) + ' Ω', why: 'In series the current goes through every resistor in turn.' }] };
  }
  function efficiency(text) {
    if (!/efficien/i.test(text) || !/(what|find|calculate)[^.?]*efficien/i.test(text)) return null; const m = [...text.matchAll(/(\d+(?:\.\d+)?) ?(kJ|MJ|J|kW|W)\b/g)]; if (m.length !== 2 || m[0][2] !== m[1][2] || (text.match(/\d+(?:\.\d+)?/g) || []).length !== 2 || /wasted|lost|as heat/i.test(text)) return null;
    const [hi, lo] = [Math.max(+m[0][1], +m[1][1]), Math.min(+m[0][1], +m[1][1])], v = lo / hi * 100, u = ' ' + m[0][2]; return { kind: 'physics', topic: 'Efficiency', title: 'Efficiency', read: neat(lo) + u + ' useful, out of ' + neat(hi) + u, answer: neat(v) + '%', values: [v], exact: true, check: null, steps: [{ t: 'Useful ÷ total × 100', m: neat(lo) + ' ÷ ' + neat(hi) + ' × 100 = ' + neat(v) + '%', why: 'Efficiency is the share of the input that does the job you want.' }] };
  }

  /* ---------- Chemistry ---------- */
  const AR = { H: 1, He: 4, Li: 7, Be: 9, B: 11, C: 12, N: 14, O: 16, F: 19, Ne: 20, Na: 23, Mg: 24, Al: 27, Si: 28, P: 31, S: 32, Cl: 35.5, Ar: 40, K: 39, Ca: 40, Cr: 52, Mn: 55, Fe: 56, Co: 59, Ni: 59, Cu: 64, Zn: 65, Br: 80, Ag: 108, Sn: 119, I: 127, Ba: 137, Pb: 207 };
  const NAMES = { water: 'H2O', 'carbon dioxide': 'CO2', 'calcium carbonate': 'CaCO3', 'sodium chloride': 'NaCl', 'sodium hydroxide': 'NaOH', 'hydrochloric acid': 'HCl', 'sulfuric acid': 'H2SO4', 'nitric acid': 'HNO3', ammonia: 'NH3', methane: 'CH4', 'magnesium oxide': 'MgO', 'copper(ii) sulfate': 'CuSO4', 'copper(ii) oxide': 'CuO', glucose: 'C6H12O6', ethanol: 'C2H5OH', oxygen: 'O2', hydrogen: 'H2', nitrogen: 'N2', chlorine: 'Cl2', magnesium: 'Mg', sodium: 'Na', carbon: 'C', iron: 'Fe', copper: 'Cu', zinc: 'Zn', calcium: 'Ca', aluminium: 'Al' };
  const digits = (s) => s.replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)), sub = (s) => s.replace(/(?<=[A-Za-z)])\d+/g, d => [...d].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join(''));
  function atoms(f) { // counts atoms, brackets included; null when it is not a formula
    const out = {}, m = digits(f).replace(/\((?:s|l|g|aq)\)$/, ''); let i = 0;
    const group = (end) => { const o = {}; while (i < m.length && m[i] !== end) { let part, n; if (m[i] === '(') { i++; part = group(')'); if (!part || m[i++] !== ')') return null; } else { const e = /^[A-Z][a-z]?/.exec(m.slice(i)); if (!e) return null; const el = AR[e[0]] ? e[0] : AR[e[0][0]] ? e[0][0] : null; if (!el) return null; i += el.length; part = { [el]: 1 }; } n = /^\d+/.exec(m.slice(i)); if (n) i += n[0].length; Object.keys(part).forEach(k => { o[k] = (o[k] || 0) + part[k] * (n ? +n[0] : 1); }); } return o; };
    const g = group(); if (!g || i < m.length || !Object.keys(g).length) return null; return Object.assign(out, g);
  }
  const mr = (a) => Object.keys(a).reduce((s, k) => s + AR[k] * a[k], 0);
  const working = (a) => Object.keys(a).map(k => (a[k] > 1 ? a[k] + ' × ' : '') + AR[k]).join(' + ');

  function balance(text) {
    const m = /([\w₀-₉()+ ]+?)\s*(?:→|->|=>|⟶|=)\s*([\w₀-₉()+ ]+)/.exec(text.replace(/^.*?\b[Bb]alanced?\b[^A-Z]*/, '').replace(/[.?]\s*$/, '')); if (!m) return null;
    const side = (s) => s.split('+').map(x => x.trim().replace(/^\d+\s*(?=[A-Z(])/, '')), L = side(m[1]), R = side(m[2]), all = L.concat(R), A = all.map(atoms);
    if (A.some(a => !a) || all.length > 7 || all.length < 2) return null; const els = [...new Set(A.flatMap(Object.keys))];
    if (els.some(e => !A.slice(0, L.length).some(a => a[e]) || !A.slice(L.length).some(a => a[e]))) S.miss('Each element must be on both sides. Check the formulas: ' + els.filter(e => !A.slice(0, L.length).some(a => a[e]) || !A.slice(L.length).some(a => a[e])).join(', ') + ' is only on one side.');
    // solve for whole numbers: one row for each element, by exact elimination
    const F = (n, d) => S.fr(n, d || 1), M = els.map(e => A.map((a, i) => F((a[e] || 0) * (i < L.length ? 1 : -1)))), piv = []; let row = 0;
    for (let c = 0; c < all.length && row < M.length; c++) { const p = M.findIndex((r, i) => i >= row && !S.zero(r[c])); if (p < 0) continue; [M[row], M[p]] = [M[p], M[row]]; const d = M[row][c]; M[row] = M[row].map(x => S.div(x, d)); M.forEach((r, i) => { if (i !== row && !S.zero(r[c])) { const k = r[c]; M[i] = r.map((x, j) => S.sub(x, S.mul(k, M[row][j]))); } }); piv.push(c); row++; }
    const free = all.map((_, i) => i).filter(i => !piv.includes(i)); if (free.length !== 1) return null;
    const x = all.map((_, i) => (i === free[0] ? F(1) : S.neg(M[piv.indexOf(i)][free[0]]))); if (x.some(v => S.val(v) <= 0)) S.miss('No whole numbers balance that. Check the formulas.');
    const lc = x.reduce((a, v) => S.lcm(a, v.d), 1), n = x.map(v => v.n * (lc / v.d)), g = n.reduce((a, b) => S.gcd(a, b)), k = n.map(v => v / g);
    const line = (ks) => [0, 1].map(s => all.map((f, i) => [f, ks[i], i < L.length ? 0 : 1]).filter(z => z[2] === s).map(z => (z[1] > 1 ? z[1] : '') + sub(digits(z[0]))).join(' + ')).join(' → '), count = (ks, s) => els.map(e => e + ' ' + A.reduce((a, b, i) => a + (((i < L.length) === !s) ? (b[e] || 0) * ks[i] : 0), 0)).join(', ');
    const ones = all.map(() => 1), done = k.every(v => v === 1);
    return { kind: 'balance', topic: 'Chemical equations', title: 'Balanced equation', read: 'Balance ' + line(ones), answer: line(k), values: [], exact: true, proved: true,
      steps: done ? [{ t: 'Count the atoms on each side', m: 'Left: ' + count(ones, 0) + '\nRight: ' + count(ones, 1), why: 'They already match, so it is balanced as it is.' }] : [{ t: 'Count the atoms on each side', m: 'Left: ' + count(ones, 0) + '\nRight: ' + count(ones, 1), why: 'Atoms are never made or destroyed, so the two sides must match.' }, { t: 'Put numbers in front, never inside a formula', m: line(k), why: 'Changing a small number would turn it into a different substance.' }], check: { t: 'Count again', m: 'Left: ' + count(k, 0) + '. Right: ' + count(k, 1) } };
  }

  function moles(text) {
    const t = digits(text).replace(/\((?:\s*[A-Z][a-z]? ?= ?\d+(?:\.\d+)?\s*[,;]?)+\)/g, '').replace(/dm³/g, 'dm3').replace(/cm³/g, 'cm3'); // (H = 1, O = 16) is the usual table if (/→|->/.test(t)) return null;
    let f = null, name = ''; for (const w of t.match(/\(?[A-Z][A-Za-z0-9()]*/g) || []) { const c = w.replace(/[.,?]+$/, ''); if ((/\d/.test(c) || /^(NaCl|NaOH|HCl|KCl|KOH|MgO|CaO|CuO|ZnO|NaBr|KBr|KI|CO|Mg|Na|Ca|Fe|Cu|Zn|Al|FeS|ZnS|AgCl)$/.test(c)) && atoms(c)) { f = c; break; } }
    if (!f) for (const n of Object.keys(NAMES).sort((a, b) => b.length - a.length)) if (new RegExp('\\b' + n.replace(/[()]/g, '\\$&') + (n.endsWith(')') ? '' : '\\b'), 'i').test(t)) { f = NAMES[n]; name = n; break; }
    if (!f) return null; const a = atoms(f), M = mr(a), F = sub(f), first = { t: 'Find the mass of one mole of ' + F, m: 'Mr = ' + working(a) + ' = ' + neat(M), why: 'Add up the relative atomic mass of every atom in the formula.' };
    const num = (u) => { const m = new RegExp('(\\d+(?:\\.\\d+)?) ?(?:' + u + ')(?![\\w])').exec(t); return m ? +m[1] : null; }, nums = (t.replace(new RegExp(f.replace(/[()]/g, '\\$&'), 'g'), '').match(/(?<![A-Za-z(\d.])\d+(?:\.\d+)?/g) || []).length;
    const out = (title, steps, v, unit) => ({ kind: 'moles', topic: 'Moles', title, read: title + ': ' + (name || F), answer: neat(v) + (unit ? ' ' + unit : ''), values: [v], steps, check: null, exact: true });
    if (/\b(relative (?:molecular|formula) mass|molar mass|Mr|mass of one mole|formula mass)\b/i.test(t) && !nums) return out('Relative molecular mass of ' + F, [first], M, /molar|one mole/i.test(t) ? 'g/mol' : '');
    if (/percentage|%/.test(t)) return null;
    const g = num('g|grams?'), kg = num('kg'), mol = num('mol|moles?'), dm = num('dm3'), cm = num('cm3'); if (nums !== 1 || kg != null) return null;
    if (/how many mol|number of mol|moles (?:are|is)|amount/i.test(t) && g != null) return out('Moles in ' + neat(g) + ' g of ' + F, [first, { t: 'Divide the mass by it', m: 'moles = ' + neat(g) + ' ÷ ' + neat(M) + '\nmoles = ' + neat(g / M) + ' mol', why: 'Moles = mass ÷ molar mass.' }], g / M, 'mol');
    if (/how many mol|number of mol|amount/i.test(t) && (dm != null || cm != null) && /gas|r\.?t\.?p|room/i.test(t)) { const v = dm != null ? dm : cm / 1000; return out('Moles of ' + F + ' gas', (cm != null ? [{ t: 'Change cm³ to dm³', m: neat(cm) + ' ÷ 1000 = ' + neat(v) + ' dm³', why: '1 dm³ is 1000 cm³.' }] : []).concat({ t: 'Divide by the volume of one mole', m: 'moles = ' + neat(v) + ' ÷ 24\nmoles = ' + neat(v / 24) + ' mol', why: 'One mole of any gas takes up 24 dm³ at r.t.p.' }), v / 24, 'mol'); }
    if (/\bmass\b|how many grams|how much/i.test(t) && mol != null) return out('Mass of ' + neat(mol) + ' mol of ' + F, [first, { t: 'Multiply by the number of moles', m: 'mass = ' + neat(mol) + ' × ' + neat(M) + '\nmass = ' + neat(mol * M) + ' g', why: 'Mass = moles × molar mass.' }], mol * M, 'g');
    if (/volume/i.test(t) && (mol != null || g != null) && /gas|r\.?t\.?p|room/i.test(t)) { const n = mol != null ? mol : g / M; return out('Volume of ' + F + ' gas', (g != null ? [first, { t: 'Turn the mass into moles', m: neat(g) + ' ÷ ' + neat(M) + ' = ' + neat(n) + ' mol', why: 'Moles = mass ÷ molar mass.' }] : []).concat({ t: 'Multiply by 24', m: 'volume = ' + neat(n) + ' × 24\nvolume = ' + neat(n * 24) + ' dm³', why: 'One mole of any gas takes up 24 dm³ at r.t.p.' }), n * 24, 'dm³'); }
    return null;
  }

  /* ---------- Half-life ---------- */
  function halfLife(text) {
    if (!/half-?life/i.test(text)) return null; const U = '(seconds?|minutes?|hours?|days?|weeks?|months?|years?)', hl = new RegExp('half-?life[^.\\d]{0,24}(\\d+(?:\\.\\d+)?) ?' + U, 'i').exec(text); if (!hl) return null;
    const rest = text.replace(hl[0], ' '), tm = new RegExp('(\\d+(?:\\.\\d+)?) ?' + U, 'i').exec(rest); if (!tm || tm[2].replace(/s$/i, '').toLowerCase() !== hl[2].replace(/s$/i, '').toLowerCase()) return null;
    const n = +tm[1] / +hl[1]; if (n !== Math.round(n) || n < 1 || n > 12) return null; const amt = /(\d+(?:\.\d+)?) ?(g|mg|kg|Bq|counts?(?: per (?:minute|second))?|%)/.exec(rest.replace(tm[0], ' ')), frac = /fraction|proportion/i.test(text); if (!amt && !frac) return null; if ((rest.replace(tm[0], ' ').match(/\d+(?:\.\d+)?/g) || []).length > (amt ? 1 : 0)) return null; if (/decayed|has gone|lost/i.test(text)) return null;
    const v = amt ? +amt[1] / 2 ** n : 1 / 2 ** n, u = amt ? ' ' + amt[2] : '', chain = Array.from({ length: n + 1 }, (_, i) => (amt ? neat(+amt[1] / 2 ** i) : i ? '1/' + 2 ** i : '1')).join(' → ');
    return { kind: 'half-life', topic: 'Radioactivity', title: 'Amount left', read: 'Half-life ' + hl[1] + ' ' + hl[2] + ', after ' + tm[1] + ' ' + tm[2] + (amt ? ', starting with ' + amt[1] + u : ''), answer: amt ? neat(v) + u : '1/' + 2 ** n, values: [v], exact: true, check: null, steps: [{ t: 'Count the half-lives', m: tm[1] + ' ÷ ' + hl[1] + ' = ' + n, why: 'Time passed ÷ half-life.' }, { t: 'Halve it that many times', m: chain, why: 'Half of what is left decays in every half-life.' }] };
  }

  S.chem = { atoms, mr, working, sub, digits, NAMES, balance }; // js/solve-words.js uses these
  S.EXTRA.push((t) => (/\bbalance\b/i.test(t) || /[A-Z][a-z]?[\d₂-₉]*.*(→|->)/.test(t) && !/\bmass|volume|mol/i.test(t) ? balance(t) : null), halfLife, circuits, efficiency, moles, physics);
})(window.TL = window.TL || {});
