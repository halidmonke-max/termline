/* Notecraft: offline note making that reads like a person wrote it.
   1. Split sources into sentences, keeping any headings the source already has.
   2. Rank sentences with TextRank (a sentence is central if many others say similar things),
      then nudge for definitions, numbers and causes, and away from fragments and "It..." openers.
   3. Find the topics: the source's own headings if it has them, otherwise key phrases.
   4. Pull out definitions, facts with numbers, cause and effect, and comparisons.
   5. Build each format from that, in the shape notes.js renders: {summary, cues, sections:[{heading, items}]}. */
(function (TL) {
  const L = TL.logic;
  const STOP = new Set('a an the and or but of to in on at by for with from as is are was were be been being it its this that these those they them their there here which who whom whose what when where why how than then so such can could may might must will would shall should do does did has have had not no nor also very more most much many some any each other into over under about after before between during through while because however therefore thus'.split(' '));
  const LEAD = /^(however|also|additionally|in addition|furthermore|moreover|so|thus|therefore|for example|for instance|similarly|in other words|overall|in summary|in conclusion|this means that|it is important to note that|note that|basically|essentially)[,:]?\s+/i;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const title = (s) => s.split(' ').map((w, i) => (i && STOP.has(w.toLowerCase()) ? w.toLowerCase() : cap(w))).join(' ');
  const words = (s) => s.split(/\s+/).filter(Boolean).length;

  /* A sentence made ready to be a bullet: no lead-in filler, not too long. */
  /* Reading-error fixer for scanned books and photos. Scanners swap look-alike letters (h/b, rn/m, hi/in, cl/d).
     The document itself is the dictionary: when "tbe" turns up 40 times and "the" 4000 times, and one swap
     turns the first into the second, it was a misread. Common English words always count as real. */
  const COMMON = new Set(('the of and to in is was that for it with as his on be at by this had not are but from or have an they which one you ' +
    'were her all she there would their we him been has when who will more no if out so said what up its about into than them can only other ' +
    'new some could time these two may then do first any my now such like our over man even most made after also did many before must through ' +
    'back years where much your way well down should because each just those people how too little state good very make world still own see ' +
    'men work long get here between both life being under never day same another know while last might us great old year off come since against ' +
    'go came right used take three himself few house use during without again place around however home small found mrs thought went say part ' +
    'once general high upon school every why does got united left number course war until always away something fact though water less public ' +
    'put think almost hand enough far took head yet government system better set told nothing night end why called didn find look asked later ' +
    'knew point next program city business give group toward young days let room president side social given present several order national ' +
    'faith church soul modern search stages these whole things others nature mind form both human').split(' '));
  const SWAPS = [['b', 'h'], ['tb', 'th'], ['rn', 'm'], ['m', 'rn'], ['in', 'hi'], ['li', 'h'], ['cl', 'd'], ['1', 'l'], ['l', 'i'], ['0', 'o'], ['vv', 'w'],
    ['ii', 'u'], ['c', 'e'], ['e', 'c'], ['u', 'n'], ['n', 'u'], ['f', 't'], ['t', 'f'], ['m', 'r'], ['h', 'b'], ['5', 's'], ['8', 'B'], ['nn', 'm']];
  const fixCache = new Map();
  function fixOCR(text) {
    text = String(text || '');
    const key = text.length + ':' + text.slice(0, 64) + text.slice(-64);
    if (fixCache.has(key)) return fixCache.get(key);
    // Slide PDFs often split words after a narrow letter: "c ell", "m ore", "i s", "Expl oring".
    // A lone letter other than a / A / I is never a word, so it joins the word after it.
    text = text.replace(/\b([b-hj-wyzB-HJ-WYZ]|i) ([a-z]{1,})\b/g, '$1$2'); // x is left alone: "1000 x more"
    // A fragment that is not a word, followed by one that is not either, joins when the result is a word the text uses elsewhere
    const seen = new Map();
    for (const m of text.matchAll(/\p{L}+/gu)) { const w = m[0].toLowerCase(); seen.set(w, (seen.get(w) || 0) + 1); }
    text = text.replace(/\b([A-Za-z]{2,5}) ([a-z]{2,7})\b/g, (m, a, b) => {
      const j = (a + b).toLowerCase(), al = a.toLowerCase();
      if (COMMON.has(al) || COMMON.has(b)) return m;
      return (seen.get(j) || 0) >= 1 || /^(ex|in|con|com|pro|re|de|dis|un)/.test(al) && /(ing|ion|ed|ly|ity|ment|ous|ive)$/.test(b) ? a + b : m;
    });
    const count = new Map();
    for (const m of text.matchAll(/\p{L}[\p{L}\d]*/gu)) { const w = m[0].toLowerCase(); count.set(w, (count.get(w) || 0) + 1); }
    const n = (w) => count.get(w) || 0;
    const real = (w) => COMMON.has(w) || n(w) >= 8;
    const fix = new Map();
    for (const [w, c] of count) {
      if (w.length < 2 || COMMON.has(w) || c > 6) continue;
      let best = null, bestN = 0;
      for (const [a, b] of SWAPS) {
        for (let i = w.indexOf(a); i >= 0; i = w.indexOf(a, i + 1)) {
          const cand = w.slice(0, i) + b + w.slice(i + a.length);
          if (!real(cand)) continue;
          const cn = n(cand) + (COMMON.has(cand) ? 50 : 0);
          if (cn >= Math.max(5, c * 6) && cn > bestN) { best = cand; bestN = cn; }
        }
      }
      if (best) fix.set(w, best);
    }
    if (fix.size < 8) fix.clear(); // a clean text: leave it alone rather than risk changing real words
    const out = !fix.size ? text : text.replace(/\p{L}[\p{L}\d]*/gu, (m) => {
      const to = fix.get(m.toLowerCase()); if (!to) return m;
      if (m === m.toUpperCase() && m.length > 1) return to.toUpperCase();
      return /^\p{Lu}/u.test(m) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
    });
    if (fixCache.size > 20) fixCache.clear();
    fixCache.set(key, out);
    return out;
  }
  const BAD_TERM = /^(this|that|it|we|they|there|he|she|these|those|what|which|who|here|one|all|such|i|you|our|his|her|its|their|then|now|so|yet|but|and|or|thing|things|something|nothing|everything|man|men|people|life|one's)$/i;

  function tidy(s) {
    let t = s.trim().replace(/\s+/g, ' ').replace(LEAD, '');
    t = cap(t);
    if (words(t) > 34) { const cut = t.search(/;|, which |, while | – | — /); if (cut > 40) t = t.slice(0, cut).replace(/[,;]$/, '') + '.'; }
    return t;
  }

  /* Blocks of text under a heading. A heading is a short line with no full stop, or a "#" / "Slide" line. */
  function blocks(src) {
    const out = []; let cur = { heading: null, text: '' };
    let prevEnd = true; // a heading only comes after a blank line or a finished sentence, never mid-paragraph
    fixOCR(src.text).split(/\r?\n/).forEach(line => {
      const l = line.trim(); if (!l) { cur.text += '\n'; prevEnd = true; return; }
      const dangling = /\b(and|or|of|the|a|an|to|in|on|for|with|that|which|but|as|by|from|at|is|are|was|were|be|this|these|its|their|his|her)$/i.test(l);
      const wasEnd = prevEnd; prevEnd = /[.!?:"”)]$/.test(l);
      const isHead = /^#{1,4}\s/.test(l) || (!dangling && wasEnd && ((/^[A-Z0-9]/.test(l) && words(l) <= 8 && !/[.!?,;]$/.test(l) && l.length < 70 && !/^slide \d+$/i.test(l)) || /:$/.test(l) && words(l) <= 8));
      if (isHead) prevEnd = true;
      if (isHead) { if (cur.text.trim()) out.push(cur); cur = { heading: l.replace(/^#+\s*/, '').replace(/:$/, ''), text: '' }; }
      else cur.text += ' ' + l.replace(/^[•▪●◦·-]\s*/, '').replace(/\s*[•▪●◦]\s*/g, '. ').replace(/\bl ([a-z]{3,})\b/g, 'l$1'); // a scan's "l ayers" becomes "layers" // slide bullets become sentences; 'l ayers' becomes 'layers'
    });
    if (cur.text.trim()) out.push(cur);
    return out;
  }

  /* Lines that are not study material: figure credits, copyright notes, book references,
     and slide label dumps (a run of capitalised labels with no sentence in it). */
  function junk(t) {
    if (/image removed|copyright|all rights reserved|figure by|figure \d|courtesy of|opencourseware|creative commons|\bisbn\b|\bet al\b|\bpp?\.\s?\d|lippincott|wiley|elsevier|press,|publishers?\b|\bdoi\b|https?:|www\./i.test(t)) return true;
    if (/^\(?\d+\s*[a-z]?\b(,|\s)*(and|&)?/i.test(t) && /\b[A-Z][a-z]+,\s[A-Z]\.?/.test(t)) return true; // "17 a and b in Bear, Mark F."
    if (/\b[A-Z][a-z]+,\s(?:[A-Z]\.\s?){1,3}(?:[,.:]|$)/.test(t) && words(t) < 14) return true; // a citation
    if (/^[A-Z][a-z]+,\s[A-Z]{2}:/.test(t)) return true; // "Baltimore, MD: ..."
    const ws = t.split(/\s+/), caps = ws.filter(w => /^[A-Z]/.test(w)).length;
    const verb = /\b(is|are|was|were|be|been|has|have|had|can|could|will|would|may|might|do|does|did|causes?|means?|makes?|allows?|leads?|results?|uses?|produces?|converts?|helps?|turns?|becomes?)\b/i.test(t);
    if (ws.length >= 10 && caps / ws.length > 0.45 && !verb) return true;
    if (ws.length >= 18 && !verb) return true; // a long run of labels from a diagram
    return false;
  }

  function analyze(sources) {
    const sents = [];
    (sources || []).filter(s => s && s.text).forEach(src => blocks(src).forEach(b => L.sentencesOf(b.text).forEach(text => {
      if (words(text) < 5 || words(text) > 70 || junk(text)) return;
      sents.push({ text, src: src.id, heading: b.heading, toks: [...new Set(L.tokens(text))], i: sents.length });
    })));
    // TextRank compares every pair, so very long sources keep their 350 weightiest sentences first
    if (sents.length > 350) {
      const freq = new Map(); sents.forEach(x => x.toks.forEach(t => freq.set(t, (freq.get(t) || 0) + 1)));
      const keep = sents.map(x => ({ x, w: x.toks.reduce((a, t) => a + (freq.get(t) > 1 ? freq.get(t) : 0), 0) / Math.sqrt(x.toks.length || 1) }))
        .sort((a, b) => b.w - a.w).slice(0, 350).map(o => o.x).sort((a, b) => a.i - b.i);
      sents.length = 0; keep.forEach((x, k) => { x.i = k; sents.push(x); });
    }
    const N = sents.length; if (!N) return { sents, topics: [], terms: [], facts: [], causes: [], contrasts: [], dates: [], N: 0 };
    // TF-IDF weights, then a similarity graph and PageRank over it
    const df = new Map(); sents.forEach(s => s.toks.forEach(t => df.set(t, (df.get(t) || 0) + 1)));
    const idf = (t) => Math.log(1 + N / (df.get(t) || 1));
    const norm = sents.map(s => Math.sqrt(s.toks.reduce((a, t) => a + idf(t) ** 2, 0)) || 1);
    const sim = (a, b) => { let d = 0; const B = new Set(sents[b].toks); sents[a].toks.forEach(t => { if (B.has(t)) d += idf(t) ** 2; }); return d / (norm[a] * norm[b]); };
    const W = sents.map((_, a) => sents.map((__, b) => (a === b ? 0 : sim(a, b))));
    const out = W.map(row => row.reduce((x, y) => x + y, 0) || 1);
    let pr = new Array(N).fill(1 / N);
    for (let it = 0; it < 30; it++) pr = pr.map((_, b) => 0.15 / N + 0.85 * W.reduce((acc, row, a) => acc + (row[b] / out[a]) * pr[a], 0));
    sents.forEach((s, k) => {
      let w = pr[k] * N;
      if (/\b(is|are|means|refers to|is called|are called|is defined as)\b/i.test(s.text)) w *= 1.35;
      if (/\d/.test(s.text)) w *= 1.12;
      if (/\b(because|causes?|leads? to|results? in|due to|so that|therefore)\b/i.test(s.text)) w *= 1.2;
      if (/^(it|this|that|they|these|those|he|she|its|their)\b/i.test(s.text)) w *= 0.5;
      if (words(s.text) < 8) w *= 0.7;
      s.score = w;
    });
    // Topics: the source's headings when it has several, else key phrases
    // Lines that repeat on many slides (a course title, a book credit) are not ideas: drop them, and never use them as headings
    const rep = new Map(); sents.forEach(s => { const k = s.text.toLowerCase().replace(/\W+/g, ''); rep.set(k, (rep.get(k) || 0) + 1); });
    for (let i = sents.length - 1; i >= 0; i--) if (rep.get(sents[i].text.toLowerCase().replace(/\W+/g, '')) >= 3) sents.splice(i, 1);
    const hc = new Map(); sources.forEach(src => blocks(src).forEach(b => b.heading && hc.set(b.heading, (hc.get(b.heading) || 0) + 1)));
    sents.forEach((s, k) => { s.i = k; if (s.heading && (hc.get(s.heading) || 0) >= 3) s.heading = null; });
    const heads = [...new Set(sents.map(s => s.heading).filter(Boolean))];
    let topics;
    if (heads.length >= 2) topics = heads.slice(0, 10).map(h => ({ name: h, sents: sents.filter(s => s.heading === h) }));
    else {
      const phrases = new Map();
      sents.forEach(s => {
        const ws = s.text.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(Boolean);
        for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= ws.length; i++) {
          const g = ws.slice(i, i + n); if (g.some(w => STOP.has(w.toLowerCase())) || g.some(w => w.length < 3) || /^\d+$/.test(g[0])) continue;
          const key = g.join(' ').toLowerCase(); const p = phrases.get(key) || { key, n, count: 0, score: 0 };
          p.count++; p.score += s.score; phrases.set(key, p);
        }
      });
      const defTerms = new Set(sents.flatMap(s => L.keyTerms(s.text, 1).map(t => t.term.toLowerCase())));
      // When the source defines several things, those concepts are the topics; otherwise repeated phrases are
      const ranked = [...phrases.values()].filter(p => (defTerms.size >= 3 ? defTerms.has(p.key) : p.count >= 2 || defTerms.has(p.key)))
        .map(p => Object.assign(p, { w: p.score * (p.n === 1 ? 1 : 1.6) * (defTerms.has(p.key) ? 6 : 1) })).sort((a, b) => b.w - a.w);
      const picked = [];
      for (const p of ranked) { if (picked.some(q => q.key.includes(p.key) || p.key.includes(q.key))) continue; picked.push(p); if (picked.length >= 6) break; }
      const used = new Set();
      topics = picked.map(p => {
        const re = new RegExp('\\b' + p.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const ss = sents.filter(s => !used.has(s.i) && re.test(s.text)).sort((a, b) => b.score - a.score).slice(0, 5);
        ss.forEach(s => used.add(s.i));
        return { name: title(p.key), key: p.key, sents: ss.sort((a, b) => a.i - b.i) };
      }).filter(t => t.sents.length);
      const rest = sents.filter(s => !used.has(s.i)).sort((a, b) => b.score - a.score).slice(0, 4);
      if (rest.length) topics.push({ name: 'Also worth knowing', sents: rest.sort((a, b) => a.i - b.i) });
    }
    const terms = []; const seen = new Set();
    sents.forEach(s => L.keyTerms(s.text, 1).forEach(t => { const k = t.term.toLowerCase(); if (!seen.has(k) && !/^\w+,/.test(t.definition) && !BAD_TERM.test(t.term.trim()) && t.term.trim().length >= 4) { seen.add(k); terms.push({ term: t.term, def: t.definition, src: s.src, plural: / are /i.test(t.sentence.slice(0, t.term.length + 10)) }); } }));
    // A term stays capitalised in questions only when the text never writes it in lower case
    const allText = sents.map(s => s.text).join(' ');
    // A term keeps its capital in questions only if the text capitalises it mid-sentence (a name, like "the Calvin cycle")
    terms.forEach(t => {
      let proper = false, at = allText.indexOf(' ' + t.term);
      while (at > 0 && !proper) { if (!/[.!?]\s*$/.test(allText.slice(Math.max(0, at - 2), at + 1))) proper = true; at = allText.indexOf(' ' + t.term, at + 1); }
      t.ask = proper ? t.term : t.term.charAt(0).toLowerCase() + t.term.slice(1);
    });
    const facts = sents.filter(s => /\b\d[\d,.]*\s?(%|percent|°C|°|km|kg|g|m|cm|mm|years?|million|billion|thousand)?\b/i.test(s.text) && !/^\d+\.\s/.test(s.text)).sort((a, b) => b.score - a.score).slice(0, 6);
    const causes = sents.filter(s => /\b(because|due to|leads? to|causes?|results? in|so that|which means)\b/i.test(s.text)).sort((a, b) => b.score - a.score).slice(0, 6);
    const contrasts = sents.filter(s => /\b(whereas|unlike|in contrast|on the other hand|compared (to|with)|while)\b/i.test(s.text)).slice(0, 4);
    const dates = [];
    sents.forEach(s => { const m = s.text.match(/\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?(1[0-9]{3}|20[0-9]{2})s?\b|\b(\d{1,2}(?:st|nd|rd|th)) century\b/i);
      if (m) dates.push({ label: m[0], year: m[1] ? +m[1] : (+m[2].replace(/\D/g, '') - 1) * 100 + 50, s }); });
    dates.sort((a, b) => a.year - b.year);
    return { sents, topics, terms, facts, causes, contrasts, dates, N };
  }

  /* Question builders, each returns {q, a, cite} or null. */
  function causeQ(s) {
    const t = s.text.replace(/[.!?]+$/, '');
    // "...makes lactic acid, which causes an oxygen debt" -> What does lactic acid cause?
    let m = t.match(/(?:^|\s)((?:[\w-]+\s)?[\w-]+),\s*which\s+(causes?|leads? to|results? in)\s+(.{4,})$/i);
    if (m) m[1] = m[1].replace(/^(makes?|produces?|forms?|is|are|has|have|gives?|creates?)\s+/i, '');
    if (m && !/^(it|this|that|they|which)\b/i.test(m[1])) return { q: 'What does ' + lowerFirst(m[1]) + ' ' + (/^lead/i.test(m[2]) ? 'lead to' : /^cause/i.test(m[2]) ? 'cause' : 'result in') + '?', a: cap(m[3]) + '.', cite: s.src };
    m = t.match(/^(.{8,120}?)\s+because\s+(.{6,})$/i);
    if (m) return { q: 'Explain why ' + lowerFirst(m[1]) + '.', a: 'Because ' + m[2] + '.', cite: s.src };
    m = t.match(/^(.{6,100}?)\s+(leads? to|causes?|results? in)\s+(.{4,})$/i);
    if (m && !/,/.test(m[1]) && !/^(in|on|at|it|this|that|they|when|if|as)\b/i.test(m[1])) return { q: 'What does ' + lowerFirst(m[1]) + ' ' + (/^lead/.test(m[2]) ? 'lead to' : /^cause/.test(m[2]) ? 'cause' : 'result in') + '?', a: cap(m[3]) + '.', cite: s.src };
    return null;
  }
  const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  function clozeQ(s, avoid) {
    const toks = s.toks.filter(w => w.length > 4 && !avoid.has(w)).sort((a, b) => b.length - a.length);
    for (const w of toks) { const re = new RegExp('\\b(' + w + '\\w*)', 'i'), m = s.text.match(re); if (m) return { q: 'Fill the gap: ' + tidy(s.text).replace(re, '_____'), a: m[1], cite: s.src }; }
    return null;
  }

  function build(format, sources) {
    const A = analyze(sources), note = { format, title: L.NOTE_TITLES[format] || 'Notes', sections: [] };
    if (!A.N) return note;
    const item = (s) => ({ text: tidy(s.text), cite: s.src });
    const top = A.sents.slice().sort((a, b) => b.score - a.score);
    const summary = top.slice(0, 3).sort((a, b) => a.i - b.i).map(s => tidy(s.text)).join(' ');
    const termItems = A.terms.slice(0, 10).map(t => ({ label: t.term, text: t.def, cite: t.src }));
    const defQs = A.terms.slice(0, 8).map(t => ({ q: 'What ' + (t.plural ? 'are ' : 'is ') + t.ask + '?', a: t.def + '.', cite: t.src }));
    const causeQs = A.causes.map(causeQ).filter(Boolean);
    if (format === 'briefing') {
      note.summary = summary;
      note.sections = [
        { heading: 'Main ideas', items: A.topics.filter(t => t.name !== 'Also worth knowing').map(t => { const best = t.sents.find(s => defines(s.text, t.name)) || t.sents.slice().sort((a, b) => b.score - a.score)[0]; return { label: t.name, text: tidy(best.text), cite: best.src }; }) },
        { heading: 'Key facts', items: A.facts.slice(0, 5).map(item) },
        { heading: 'Cause and effect', items: A.causes.slice(0, 4).map(item) },
        { heading: 'Terms to know', items: termItems.slice(0, 8) },
      ].filter(s => s.items.length);
    } else if (format === 'outline') {
      note.sections = A.topics.map(t => ({ heading: t.name, items: t.sents.map(item) }));
    } else if (format === 'cornell') {
      note.sections = A.topics.map(t => ({ heading: t.name, items: t.sents.map(item) }));
      note.cues = defQs.slice(0, 5).map(q => q.q).concat(causeQs.slice(0, 3).map(q => q.q), A.topics.slice(0, 4).map(t => 'Key idea: ' + t.name)).slice(0, 10);
      note.summary = summary;
    } else if (format === 'faq') {
      const items = defQs.concat(causeQs).slice(0, 14);
      A.topics.slice(0, 4).forEach(t => { if (items.length < 16 && t.name !== 'Also worth knowing') { const best = t.sents.slice().sort((a, b) => b.score - a.score)[0]; items.push({ q: 'What should I know about ' + (t.key || lowerFirst(t.name)) + '?', a: tidy(best.text), cite: best.src }); } });
      if (items.length) note.sections = [{ heading: 'Questions and answers', items }];
    } else if (format === 'guide') {
      const avoid = new Set();
      const short = defQs.slice(0, 6).concat(causeQs.slice(0, 4));
      const gaps = top.slice(0, 10).map(s => clozeQ(s, avoid)).filter(Boolean).slice(0, 6);
      const essays = A.topics.filter(t => t.name !== 'Also worth knowing').slice(0, 3).map(t => ({ q: 'Explain ' + (t.key || lowerFirst(t.name)) + ', using two details from your notes.' }))
        .concat(A.contrasts.slice(0, 2).map(s => ({ q: 'Compare and contrast: ' + tidy(s.text).replace(/[.!?]$/, '') + '. What is the key difference?', cite: s.src })));
      note.sections = [{ heading: 'Short answer', items: short }, { heading: 'Fill the gaps', items: gaps }, { heading: 'Longer questions', items: essays }, { heading: 'Glossary', items: termItems }].filter(s => s.items.length);
    } else if (format === 'timeline') {
      const items = A.dates.map(d => ({ label: d.label, text: tidy(d.s.text), cite: d.s.src }));
      if (items.length) note.sections = [{ heading: 'Timeline', items }];
    }
    return note;
  }

  /* Flashcards from a source: every defined term becomes a card (term on the front, meaning on the back),
     then the strongest remaining sentences become fill-the-gap cards on their key word. */
  /* A real question, the way a teacher asks it, instead of a gap in a copied sentence:
     "An ammeter is connected in series..." -> "What is connected in series...?"
     "In a series circuit the current is the same..." -> "In what kind of circuit is it true that the current is the same...?"
     Anything else falls back to a fill-the-gap with the keyword taken out. */
  function askFor(text, key) {
    const t = text.replace(/[.!]+$/, ''), k = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let m = t.match(new RegExp('^(?:an?|the)?\\s*' + k + 's?\\s+(is|are|was|were|has|have|can|will|does|do|must|should)\\s+(.+)$', 'i'));
    if (m) return 'What ' + m[1].toLowerCase() + ' ' + m[2].replace(/\bit\b/g, 'it') + '?';
    m = t.match(new RegExp('^(?:an?|the)?\\s*' + k + 's?\\s+([a-z]+s)\\s+(.+)$', 'i')); // "An ammeter measures current"
    if (m) return 'What ' + m[1].toLowerCase() + ' ' + m[2] + '?';
    m = t.match(new RegExp('^in\\s+an?\\s+' + k + '\\s+(\\w+),?\\s+(.+)$', 'i')); // "In a series circuit ..."
    if (m) return 'In what kind of ' + m[1] + ' is it true that ' + m[2] + '?';
    return 'Fill the gap: ' + t.replace(new RegExp('\\b' + k + '\\b'), '_____') + '.';
  }
  function cardsFrom(sources, max) {
    max = max || 40;
    const A = analyze(sources), cards = [], used = new Set();
    A.terms.forEach(t => {
      if (cards.length >= max) return;
      const back = tidy(t.def).replace(/\.$/, '');
      if (words(back) < 3) return;
      if (/[‘’'"(]\s*[+–-]?\s*$|\(\s*[A-Z]\)|^\W/.test(back) || (back.match(/\b(?![aiAI]\b)[a-zA-Z]\b/g) || []).length >= 2) return; // a broken scrap, not a definition
      cards.push({ front: (t.plural ? 'What are ' : 'What is ') + (t.ask || t.term) + '?', back });
      used.add(t.term.toLowerCase());
    });
    const best = A.sents.slice().sort((a, b) => b.score - a.score);
    for (const s of best) {
      if (cards.length >= max) break;
      if (words(s.text) < 8 || words(s.text) > 40) continue;
      if (TL.study && TL.study.isProse && !TL.study.isProse(tidy(s.text))) continue; // labels, headings and broken scans make no card
      // the gap goes on the least common long word: the one that carries the meaning
      const head0 = s.text.split(/\s+/).slice(0, 4).map(w => w.toLowerCase().replace(/\W/g, ''));
      if (head0.some(w => used.has(w))) continue; // already asked as "What is ...?"
      // keywords of 6+ letters anywhere, or short ones (fuse, cell, mass) when they are what the sentence is about
      const cands = (s.text.match(/\b[\p{L}][\p{L}-]{3,}\b/gu) || []).filter(w => !STOP.has(w.toLowerCase()) && !used.has(w.toLowerCase()) && (w.length >= 6 || head0.includes(w.toLowerCase())));
      if (!cands.length) continue;
      // the gap goes on the idea word: a term from the material or a word it repeats, never a verb like "connected"
      const all = A.sents.map(x => x.text).join(' ').toLowerCase(), termSet = new Set(A.terms.map(t => t.term.toLowerCase()));
      // what the sentence is about sits in its first few words ("An ammeter is...", "In a series circuit..."): that is the keyword to test
      const head = s.text.split(/\s+/).slice(0, 5).join(' ').toLowerCase();
      const hw = head.split(' '), at = (w) => hw.findIndex(x => x.replace(/\W/g, '') === w.toLowerCase());
      const rank = (w) => (at(w) >= 0 ? 12 + (5 - at(w)) * 1.5 : 0) + /* the subject, and its first describing word ("series" in "a series circuit") */ (termSet.has(w.toLowerCase()) ? 10 : 0) + Math.min(5, all.split(w.toLowerCase()).length - 1) * 2 - (/(ed|ing|ly)$/i.test(w) ? 6 : 0) + w.length / 10;
      const LINK = /^(across|through|between|without|within|because|during|before|after|around|against|towards?|however|therefore|another|always|should|would|could)$/i;
      const key = cands.filter(w => !LINK.test(w)).sort((a, b) => rank(b) - rank(a))[0];
      if (!key) continue;
      used.add(key.toLowerCase());
      cards.push({ front: askFor(tidy(s.text), key), back: key });
    }
    return cards;
  }

  /* A long source cut down to its most important sentences, in reading order, so a small model sees the whole
     book's key points instead of only its first pages. */
  function condense(src, max) {
    const t = fixOCR(src.text || '');
    if (t.length <= max) return t;
    const A = analyze([src]), keep = [];
    let n = 0;
    for (const s of A.sents.slice().sort((a, b) => b.score - a.score)) { if (n + s.text.length > max) continue; keep.push(s); n += s.text.length + 1; }
    return keep.sort((a, b) => a.i - b.i).map(s => s.text).join(' ');
  }

  /* Does this sentence say what the thing IS? "Photosynthesis is the process ..." does; "the rate of photosynthesis is limited by ..." does not. */
  function defines(text, name) {
    const m = /^(.{2,70}?)\s+(?:is|are|means?|refers to)\s+(\S+(?:\s+\S+)?)/i.exec(String(text).trim()); if (!m) return false;
    if (/^(?:\w+ly\s+)?(?:\w+ed|made|found|split|given|kept|held|sent|built|broken|taken|shown|known|not|also|being|only)\b/i.test(m[2])) return false;
    const want = TL.logic.tokens(name), subject = TL.logic.tokens(m[1]);
    return subject.length > 0 && want.length > 0 && subject.every(w => want.includes(w));
  }

  TL.notecraft = { defines, condense, cardsFrom, fixOCR, analyze, build, tidy, blocks };
})(window.TL = window.TL || {});
