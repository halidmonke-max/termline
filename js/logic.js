/* Termline pure logic. No DOM, no storage. Tested by tests/index.html. */
(function (TL) {
  const MIN = 60e3, HOUR = 36e5, DAY = 864e5;

  /* ---------- Scheduler (FSRS-style, simplified) ----------
     Card: {state:'new'|'learn'|'review', s: stability in days, d: difficulty 1..10,
            reps, lapses, due: ms, last: ms}. Grades: 1 Again, 2 Hard, 3 Good, 4 Easy.
     A review interval equals stability, which targets about 90% recall. */
  function newCard() { return { state: 'new', s: 0, d: 5, reps: 0, lapses: 0, due: 0, last: 0 }; }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function schedule(card, grade, now, examMs) {
    const c = Object.assign({}, card, { reps: card.reps + 1, last: now });
    c.d = clamp(card.d + (3 - grade) * 0.6, 1, 10);
    let wait;
    if (card.state === 'new' || card.state === 'learn') {
      if (grade === 1) { c.state = 'learn'; wait = MIN; }
      else if (grade === 2) { c.state = 'learn'; wait = 6 * MIN; }
      else if (grade === 3 && card.state === 'new') { c.state = 'learn'; wait = 10 * MIN; }
      else { c.state = 'review'; c.s = grade === 4 ? 4 : 1; wait = c.s * DAY; }
    } else if (grade === 1) {
      c.state = 'learn'; c.lapses = card.lapses + 1;
      c.s = Math.max(0.2, card.s * 0.3); wait = 10 * MIN;
    } else {
      const elapsed = Math.max(0, (now - card.last) / DAY);
      const R = Math.pow(1 + elapsed / (9 * Math.max(card.s, 0.1)), -1);
      const gain = Math.exp(1.1) * (11 - c.d) * Math.pow(Math.max(card.s, 0.1), -0.2) * (Math.exp((1 - R) * 1.4) - 1 + 0.08);
      const mult = grade === 2 ? 0.45 : grade === 4 ? 1.6 : 1;
      c.s = Math.max(card.s * (grade === 2 ? 1.1 : 1.3), card.s * (1 + gain * mult));
      wait = c.s * DAY;
    }
    c.due = now + wait;
    // Spacing tied to the exam: a long gap that would skip past the exam is pulled to the day before it.
    if (examMs && c.state === 'review' && c.due > examMs - DAY && now < examMs - DAY) {
      c.due = Math.max(now + HOUR, examMs - DAY);
    }
    return c;
  }

  function previewIntervals(card, now, examMs) {
    return [1, 2, 3, 4].map(g => schedule(card, g, now, examMs).due - now);
  }

  function formatInterval(ms) {
    if (ms < HOUR) return Math.max(1, Math.round(ms / MIN)) + 'm';
    if (ms < DAY) return Math.round(ms / HOUR) + 'h';
    const d = ms / DAY;
    if (d < 30) return Math.round(d) + 'd';
    if (d < 365) return Math.round(d / 30) + 'mo';
    return (d / 365).toFixed(1).replace(/\.0$/, '') + 'y';
  }

  /* ---------- Cloze: {{c1::answer::hint}} ---------- */
  const CLOZE = /\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g;
  function parseCloze(text) {
    const nums = [...new Set([...String(text).matchAll(CLOZE)].map(m => +m[1]))].sort((a, b) => a - b);
    return nums.map(n => {
      const answers = [];
      const front = text.replace(CLOZE, (_, k, ans, hint) => {
        if (+k !== n) return ans;
        answers.push(ans);
        return '[' + (hint || '...') + ']';
      });
      return { n, front, back: answers.join(', ') };
    });
  }

  /* ---------- Quick add: "essay draft fri 4pm #history" ---------- */
  const WEEKDAY = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3,
    thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  function parseQuickAdd(text, now, subjects) {
    const words = String(text).trim().split(/\s+/).filter(Boolean);
    let day = null, hour = null, minute = 0, subjectId = null;
    const rest = [];
    for (const w of words) {
      const lw = w.toLowerCase();
      let m;
      if (lw === 'today') day = 0;
      else if (lw === 'tomorrow' || lw === 'tmr' || lw === 'tmrw') day = 1;
      else if (lw in WEEKDAY) {
        const diff = (WEEKDAY[lw] - now.getDay() + 7) % 7;
        day = diff === 0 ? 7 : diff;
      }
      else if ((m = lw.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/))) {
        hour = +m[1] % 12 + (m[3] === 'pm' ? 12 : 0); minute = m[2] ? +m[2] : 0;
      }
      else if ((m = lw.match(/^(\d{1,2}):(\d{2})$/)) && +m[1] < 24) { hour = +m[1]; minute = +m[2]; }
      else if ((m = w.match(/^#([\w-]+)$/))) {
        const tag = m[1].toLowerCase();
        const hit = (subjects || []).find(s => s.name.toLowerCase().split(/\s+/).some(p => p.startsWith(tag)) || s.name.toLowerCase().replace(/\s+/g, '').startsWith(tag));
        if (hit) subjectId = hit.id;
      }
      else rest.push(w);
    }
    let due = null;
    if (day !== null || hour !== null) {
      const d = new Date(now);
      d.setDate(d.getDate() + (day || 0));
      d.setHours(hour === null ? 23 : hour, hour === null ? 59 : minute, 0, 0);
      if (day === null && d.getTime() < now.getTime()) d.setDate(d.getDate() + 1);
      due = d.getTime();
    }
    const title = rest.join(' ');
    return { title: title.charAt(0).toUpperCase() + title.slice(1), due, subjectId };
  }

  /* ---------- Source search (BM25 over ~60-word chunks) ---------- */
  const STOP = new Set('the and for are but not you all any can had her was one our out has his how its may new now old see two who did get let say she too use that with this from they will have what when your which their there been were than then them into more some such only also each just like over very'.split(' '));
  function tokens(text) {
    return (String(text).toLowerCase().match(/[a-z0-9À-ɏ]+/g) || [])
      .filter(w => w.length > 2 && !STOP.has(w))
      .map(w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) ? w.slice(0, -1) : w);
  }
  function chunkText(text, size) {
    const sentences = String(text).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [];
    const out = []; let cur = '', n = 0;
    for (const s of sentences) {
      const c = s.split(' ').length;
      if (n + c > size && cur) { out.push(cur.trim()); cur = ''; n = 0; }
      cur += s; n += c;
      while (n > size * 2) { // very long run-on text: hard split
        const parts = cur.trim().split(' ');
        out.push(parts.slice(0, size).join(' '));
        cur = parts.slice(size).join(' '); n = parts.length - size;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function buildIndex(sources) {
    const chunks = [], df = new Map();
    for (const src of sources) {
      for (const text of chunkText(src.text, 60)) {
        const tf = new Map(), toks = tokens(text);
        toks.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
        tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
        chunks.push({ sourceId: src.id, title: src.title, text, tf, len: toks.length || 1 });
      }
    }
    const avg = chunks.reduce((a, c) => a + c.len, 0) / (chunks.length || 1);
    return { chunks, df, avg };
  }
  function search(index, query, k) {
    const q = [...new Set(tokens(query))], N = index.chunks.length;
    if (!q.length || !N) return [];
    const k1 = 1.4, b = 0.75;
    return index.chunks.map(c => {
      let score = 0;
      for (const t of q) {
        const f = c.tf.get(t); if (!f) continue;
        const n = index.df.get(t);
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * c.len / index.avg));
      }
      return { sourceId: c.sourceId, title: c.title, chunk: c.text, score };
    }).filter(r => r.score > 0).sort((a, b2) => b2.score - a.score).slice(0, k);
  }

  /* ---------- Days, streaks, stamps ---------- */
  function dayKey(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const QUALIFY = 10;
  /* frozen: days already covered by a spent freeze (they bridge forever).
     freezes: freezes still in stock. newlyFrozen: days this call would spend
     stock on; the caller records them and takes them out of stock. */
  function streak(totals, freezes, now, frozen) {
    const fz = new Set(frozen || []);
    const at = (i) => (totals[dayKey(now - i * DAY)] || 0) >= QUALIFY;
    let i = at(0) ? 0 : 1, count = 0, used = 0;
    const newlyFrozen = [];
    while (i < 3650) {
      if (at(i)) { count++; i++; continue; }
      const k = dayKey(now - i * DAY);
      if (count > 0 && at(i + 1) && fz.has(k)) { i++; continue; }
      if (count > 0 && used < freezes && at(i + 1)) { used++; newlyFrozen.push(k); i++; continue; }
      break;
    }
    return { count, usedFreezes: used, newlyFrozen };
  }

  /* ---------- Answers and hints ---------- */
  // Letters of any script count, so Greek, Cyrillic or Chinese answers can be right
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  function checkTyped(typed, want) {
    const a = norm(typed), w = norm(want);
    if (!a) return false;
    if (a === w) return true;
    const firstClause = norm(String(want).split(/[,;(]/)[0]);
    return a === firstClause;
  }
  function hintText(ans, level) {
    const words = String(ans).split(/\s+/).filter(Boolean);
    const mask = (w, keep) => w.slice(0, keep) + w.slice(keep).replace(/[^,.;:]/g, '_');
    if (level === 1) return words.map(w => mask(w, 1)).join(' ');
    if (level === 2) return words.map(w => mask(w, Math.ceil(w.length / 2))).join(' ');
    return '';
  }
  const stampsFor = (minutes) => Math.floor(minutes / 15); // one stamp per 15 focused minutes: stamps are meant to feel earned;

  /* ---------- Key terms from notes ---------- */
  function keyTerms(text, k) {
    const out = [], seen = new Set();
    // [^.!?]* then the end: fails fast on a long tail with no full stop (bullet lists, slides)
    const sentences = (String(text).replace(/\s+/g, ' ').match(/[^.!?]*[.!?]|[^.!?]+$/g) || []).filter(s => /[.!?]$/.test(s));
    for (const s of sentences) {
      let m = s.trim().match(/^(?:The |A |An )?([A-Z][\w'-]*(?: [\w'-]+){0,3}?) (?:is|are|was|means|refers to|describes) (.{8,})$/);
      // "An ammeter is an instrument that..." defines a word written with a small letter; "The current is the same..." does not
      const small = !m || /^(the|a|an)\s/i.test(m[1]) ? s.trim().match(/^(?:The|An?) ([a-z][\w'-]*(?: [\w'-]+){0,3}?) (?:is|means|refers to) ((?:an?|any|the (?!same\b|only\b|reason\b|case\b|one\b|answer\b)|when|how) ?.{8,})$/) : null;
      if (small) m = [small[0], small[1].charAt(0).toUpperCase() + small[1].slice(1), small[2]];
      // "X is limited by..." is a fact, not a definition; and a term never starts with an article
      if (m && (/^(the|a|an)\s/i.test(m[1]) || /^(it|this|that|these|those|they|there|he|she|we|you|here|what|who|one|some|many|most|all|both|each)\b/i.test(m[1]) ||
        /^(\w+ed|split|made|found|given|known|taken|shown|seen|kept|held|built|lost|left|put|sent|brought|broken|driven|drawn|chosen|written|born|also|not|then|often|usually|always|very|more|less)\b/i.test(m[2]))) continue;
      if (m && !seen.has(m[1].toLowerCase())) {
        seen.add(m[1].toLowerCase());
        const def = m[2].replace(/[.!?]+$/, '');
        out.push({ term: m[1], sentence: s.trim(), definition: def.charAt(0).toUpperCase() + def.slice(1) });
        if (out.length >= k) break;
      }
    }
    return out;
  }

  /* ---------- Boarding: "Biology 18 Jan, Calculus Dec 13, Spanish" ---------- */
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseBoarding(text, now) {
    const out = [], seen = new Set();
    const today = new Date(now); today.setHours(9, 0, 0, 0);
    for (const raw of String(text).split(/[,;\n]+/)) {
      let part = raw.trim(), exam = null, m;
      if (!part) continue;
      const at = (y, mo, d) => { const x = new Date(y, mo, d, 9, 0, 0, 0); return x; };
      const future = (mo, d) => { let x = at(today.getFullYear(), mo, d); if (x < today) x = at(today.getFullYear() + 1, mo, d); return x.getTime(); };
      if ((m = part.match(/\bin\s+(\d{1,3})\s*(day|days|week|weeks|wk|wks)\b/i))) {
        const n = +m[1] * (/^w/i.test(m[2]) ? 7 : 1);
        exam = new Date(today.getTime() + n * DAY).getTime(); part = part.replace(m[0], '');
      } else if ((m = part.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) {
        exam = at(+m[1], +m[2] - 1, +m[3]).getTime(); part = part.replace(m[0], '');
      } else {
        // Only real month names count ("Decision 1" is not 1 Dec), and every candidate is tried.
        const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
        const pats = [new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + MON + '\\.?(?![a-z])', 'gi'), new RegExp('\\b' + MON + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b', 'gi')];
        outer: for (const [pi, re] of pats.entries()) {
          for (const mm of part.matchAll(re)) {
            const day = +(pi === 0 ? mm[1] : mm[2]), mon = MONTHS.indexOf((pi === 0 ? mm[2] : mm[1]).slice(0, 3).toLowerCase());
            if (mon < 0 || day < 1 || day > 31) continue;
            exam = future(mon, day); part = part.replace(mm[0], ''); break outer;
          }
        }
      }
      let past = false;
      if (exam !== null && exam < today.getTime()) { exam = null; past = true; } // an ISO date already gone
      const name = part.replace(/\b(exam|on|by|test)\b\s*$/i, '').replace(/[-:–]\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      if (out.length >= 8) { out.dropped = (out.dropped || 0) + 1; continue; }
      out.push(Object.assign({ name: name.charAt(0).toUpperCase() + name.slice(1), exam }, past ? { past: true } : {}));
    }
    return out;
  }

  /* ---------- Notes generator (offline) ----------
     Each note: {format, title, sections:[{heading, items:[{text|q+a|label, cite}]}], cues?, summary?}.
     Sentences are ranked by how many of the source's frequent terms they carry. */
  function sentencesOf(text) {
    return (String(text).replace(/\s+/g, ' ').match(/[^.!?]*[.!?]+|[^.!?]+$/g) || []).filter(s => /[.!?]$/.test(s)).map(s => s.trim()).filter(s => s.split(' ').length >= 4);
  }
  function rankSentences(text) {
    const sents = sentencesOf(text), freq = new Map();
    tokens(text).forEach(t => freq.set(t, (freq.get(t) || 0) + 1));
    return sents.map((s, i) => {
      const toks = [...new Set(tokens(s))];
      let score = toks.reduce((a, t) => a + (freq.get(t) > 1 ? freq.get(t) : 0), 0) / Math.sqrt(toks.length || 1);
      // A sentence that leans on the one before it ("It uses...") reads badly on its own
      if (/^(it|this|that|they|these|those|he|she|its|their)\b/i.test(s)) score *= 0.35;
      return { s, i, score };
    });
  }
  function central(text, k) {
    return rankSentences(text).sort((a, b) => b.score - a.score).slice(0, k).sort((a, b) => a.i - b.i).map(x => x.s);
  }
  /* The one table of note formats: id, title of a made note, button label, button hint. */
  const NOTE_FORMAT_TABLE = [
    ['briefing', 'Briefing', 'Briefing', 'Summary, key points, terms'],
    ['outline', 'Outline', 'Outline', 'Key points, source by source'],
    ['guide', 'Study guide', 'Study guide', 'Gap-fill questions and glossary'],
    ['faq', 'Questions and answers', 'Q and A', 'Questions from definitions'],
    ['cornell', 'Cornell notes', 'Cornell notes', 'Cues, notes and a summary'],
    ['timeline', 'Timeline', 'Timeline', 'Dated events in order'],
  ];
  const NOTE_TITLES = Object.fromEntries(NOTE_FORMAT_TABLE.map(f => [f[0], f[1]]));
  const NOTE_FORMATS = NOTE_FORMAT_TABLE.map(f => f[0]);

  /* Cleans note data from any outside source (Claude's JSON, a backup).
     cite: a source id; for Claude output, mapCite turns "S2" into the second source's id. */
  function cleanNoteData(d, mapCite) {
    const str = (x, max) => (typeof x === 'string' ? x : x == null ? '' : String(x)).slice(0, max);
    const objs = (a) => (Array.isArray(a) ? a : []).filter(o => o && typeof o === 'object' && !Array.isArray(o));
    d = d && typeof d === 'object' ? d : {};
    return {
      sections: objs(d.sections).slice(0, 50).map(x => ({ heading: str(x.heading, 200), items: objs(x.items).slice(0, 200).map(i => {
        const o = {};
        for (const k of ['text', 'q', 'a', 'label']) if (i[k] != null && i[k] !== '') o[k] = str(i[k], 4000);
        const c = mapCite ? mapCite(i.cite) : (i.cite != null ? str(i.cite, 60) : undefined);
        if (c) o.cite = c;
        return o;
      }).filter(o => o.text || o.q || o.label) })).filter(x => x.items.length),
      cues: (Array.isArray(d.cues) ? d.cues : []).filter(c => c != null && typeof c !== 'object').map(c => str(c, 200)).slice(0, 40),
      summary: str(d.summary, 4000),
    };
  }
  /* "S2", "[S2]", "p. 3 (S2)" -> ids[1]. A bare "2" also counts. Anything else: no citation. */
  function citeMapper(ids) {
    return (c) => {
      const s = String(c == null ? '' : c);
      const m = s.match(/\bS(\d+)\b/i) || s.match(/^\s*\[?(\d+)\]?\s*$/);
      return m && ids[+m[1] - 1] ? ids[+m[1] - 1] : undefined;
    };
  }
  /* Question items and glossary entries become cards. Year labels (timeline) do not. */
  function notesToCards(data) {
    const out = [];
    (data.sections || []).forEach(s => s.items.forEach(i => {
      if (i.q && i.a) out.push({ front: i.q.replace(/^Fill the gap: /, ''), back: i.a, src: i.cite || null });
      else if (i.label && i.text && !/^\d{3,4}$/.test(i.label)) out.push({ front: i.label, back: i.text, src: i.cite || null });
    }));
    return out;
  }
  /* The first line to ride: the nearest upcoming exam, else the first line. */
  function firstStop(subjects, now) {
    const up = subjects.filter(s => s.exam && s.exam >= now - DAY).sort((a, b) => a.exam - b.exam);
    return up[0] || subjects[0] || null;
  }
  function buildNotes(format, sources) {
    const note = { format, title: NOTE_TITLES[format] || 'Notes', sections: [] };
    const srcs = (sources || []).filter(s => s && s.text);
    const per = (s) => Math.min(8, Math.max(3, Math.round(sentencesOf(s.text).length / 3)));
    const terms = () => srcs.flatMap(s => keyTerms(s.text, 10).map(t => Object.assign({ cite: s.id }, t)));
    if (format === 'outline' || format === 'cornell') {
      note.sections = srcs.map(s => ({ heading: s.title, items: central(s.text, per(s)).map(text => ({ text, cite: s.id })) }));
      if (format === 'cornell') {
        const t = terms();
        note.cues = (t.length ? t.map(x => x.term) : srcs.flatMap(s => [...new Set(tokens(s.text))].slice(0, 4))).slice(0, 10);
        note.summary = srcs.map(s => central(s.text, 1)[0] || '').join(' ').trim();
      }
    } else if (format === 'timeline') {
      const items = [];
      srcs.forEach(s => sentencesOf(s.text).forEach(text => { const m = text.match(/\b(1[0-9]{3}|20[0-9]{2})\b/); if (m) items.push({ label: m[1], text, cite: s.id }); }));
      items.sort((a, b) => +a.label - +b.label);
      if (items.length) note.sections = [{ heading: 'Timeline', items }];
    } else if (format === 'faq') {
      const items = terms().map(t => ({ q: 'What ' + (new RegExp(t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' are ', 'i').test(t.sentence) ? 'are ' : 'is ') + t.term.toLowerCase() + '?', a: t.definition, cite: t.cite }));
      if (items.length) note.sections = [{ heading: 'Questions and answers', items }];
    } else if (format === 'briefing') {
      const all = srcs.map(s => s.text).join(' ');
      note.summary = central(all, 2).join(' ');
      note.sections = [
        { heading: 'Key points', items: srcs.flatMap(s => central(s.text, 3).map(text => ({ text, cite: s.id }))) },
        { heading: 'Terms to know', items: terms().slice(0, 8).map(x => ({ label: x.term, text: x.definition, cite: x.cite })) },
      ].filter(s => s.items.length);
    } else if (format === 'guide') {
      const t = terms();
      const questions = srcs.flatMap(s => central(s.text, 3).map(text => {
        const toks = tokens(text).filter(w => w.length > 5);
        const hide = toks.sort((a, b) => b.length - a.length)[0];
        const re = hide ? new RegExp('\\b' + hide.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*', 'i') : null;
        return re && re.test(text) ? { q: 'Fill the gap: ' + text.replace(re, '_____'), a: text.match(re)[0], cite: s.id } : null;
      })).filter(Boolean).concat(t.slice(0, 5).map(x => ({ q: 'Explain ' + x.term + ' in your own words.', a: x.definition, cite: x.cite })));
      note.sections = [{ heading: 'Check yourself', items: questions }, { heading: 'Glossary', items: t.map(x => ({ label: x.term, text: x.definition, cite: x.cite })) }];
    }
    return note;
  }
  function notesToMarkdown(note, titles) {
    const cite = (c) => (c && titles && titles[c] ? ' (' + titles[c] + ')' : '');
    let md = '# ' + note.title + '\n\n';
    const summaryFirst = note.format === 'briefing';
    if (summaryFirst && note.summary) md += note.summary + '\n\n';
    if (note.cues && note.cues.length) md += '**Cues:** ' + note.cues.join(', ') + '\n\n';
    for (const s of note.sections) {
      md += '## ' + s.heading + '\n\n';
      for (const i of s.items) md += '- ' + (i.q ? '**' + i.q + '** ' + (i.a || '') : (i.label ? '**' + i.label + '** ' : '') + (i.text || '')) + cite(i.cite) + '\n';
      md += '\n';
    }
    if (note.summary && !summaryFirst) md += '## Summary\n\n' + note.summary + '\n';
    return md;
  }

  /* ---------- Runs ----------
     A run's logged minutes come from timestamps. Timed runs never log past their
     length (a laptop that slept through the end must not overpay), and a forgotten
     stopwatch is capped at MAX_RUN_MIN. Held runs log time but earn nothing. */
  const MAX_RUN_MIN = 240;
  const SKY_STOPWATCH_MIN = 50; // a stopwatch run walks the window sky from dusk to dawn over 50 minutes
  const runElapsedMs = (run, now) => Math.max(0, now - run.start - (run.pausedMs || 0));
  /* 0..1 through the run: drives the window sky. */
  function runProgress(run, now) {
    if (!run) return 0;
    const len = run.mode === 'timer' && run.length ? run.length : SKY_STOPWATCH_MIN;
    return Math.min(1, runElapsedMs(run, now) / (len * MIN));
  }
  /* What the clock shows: time left for a timed run, time so far for a stopwatch. */
  function runClockMs(run, now) {
    return run.mode === 'timer' ? Math.max(0, run.length * MIN - runElapsedMs(run, now)) : runElapsedMs(run, now);
  }
  function runResult(run, now) {
    const raw = Math.max(0, now - run.start - (run.pausedMs || 0)) / MIN;
    const cap = run.mode === 'timer' && run.length ? run.length : MAX_RUN_MIN;
    const min = Math.min(raw, cap);
    return { min: Math.round(min * 10) / 10, stamps: run.held ? 0 : stampsFor(min), capped: raw > cap };
  }

  /* ---------- State parsing ----------
     Always returns a fresh object (never shares arrays with defaults) whose
     fields have the default's type, so old or hand-edited saves cannot crash. */
  function normalizeState(v, defaults) {
    const out = JSON.parse(JSON.stringify(defaults));
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const k of Object.keys(v)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; // a backup must never reach Object.prototype
      const d = Object.prototype.hasOwnProperty.call(defaults, k) ? defaults[k] : undefined, x = v[k];
      if (d === undefined) out[k] = x;
      else if (Array.isArray(d)) { if (Array.isArray(x)) out[k] = x; }
      else if (d && typeof d === 'object') { if (x && typeof x === 'object' && !Array.isArray(x)) out[k] = Object.assign(out[k], x); }
      else if (d === null) out[k] = x;
      else if (typeof x === typeof d && !(typeof x === 'number' && !isFinite(x))) out[k] = x;
    }
    return out;
  }
  /* Deep clean of every record, so a hand-made or hostile backup can only ever
     hold the types the app renders: numbers stay numbers, colours come from the
     palette, strings are strings. Rendering still escapes; this is the second wall. */
  function sanitizeData(s, colors) {
    const num = (x, d) => { const n = typeof x === 'number' ? x : (typeof x === 'string' && x.trim() !== '' ? +x : NaN); return isFinite(n) ? n : d; };
    const str = (x, max) => (typeof x === 'string' ? x : x == null ? '' : String(x)).slice(0, max || 200000);
    const optStr = (x) => (x == null || x === '' ? null : str(x, 200));
    const objs = (a) => (Array.isArray(a) ? a : []).filter(o => o && typeof o === 'object' && !Array.isArray(o));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const STATES = ['new', 'learn', 'review'];
    s.subjects = objs(s.subjects).map(o => ({ id: str(o.id, 60), name: str(o.name, 60) || 'Untitled', color: colors.includes(o.color) ? o.color : colors[0],
      exam: o.exam == null ? null : num(o.exam, null), target: clamp(Math.round(num(o.target, 20)), 1, 999) }));
    s.sessions = objs(s.sessions).map(o => ({ id: str(o.id, 60), subjectId: str(o.subjectId, 60), start: num(o.start, 0), min: clamp(num(o.min, 0), 0, MAX_RUN_MIN), held: !!o.held }));
    s.tasks = objs(s.tasks).map(o => ({ id: str(o.id, 60), title: str(o.title, 300), due: o.due == null ? null : num(o.due, null), subjectId: optStr(o.subjectId), done: !!o.done, paid: !!o.paid }));
    s.decks = objs(s.decks).map(o => ({ id: str(o.id, 60), name: str(o.name, 60) || 'Deck', subjectId: optStr(o.subjectId), fromSources: !!o.fromSources, fromTests: !!o.fromTests }));
    s.cards = objs(s.cards).map(o => {
      const c = o.sched && typeof o.sched === 'object' ? o.sched : {};
      return { id: str(o.id, 60), deckId: str(o.deckId, 60), front: str(o.front, 2000), back: str(o.back, 2000), src: optStr(o.src),
        sched: { state: STATES.includes(c.state) ? c.state : 'new', s: num(c.s, 0), d: clamp(num(c.d, 5), 1, 10), reps: num(c.reps, 0), lapses: num(c.lapses, 0), due: num(c.due, 0), last: num(c.last, 0) } };
    });
    const KINDS = ['text', 'pdf', 'docx', 'pptx', 'image', 'web'];
    s.sources = objs(s.sources).map(o => ({ id: str(o.id, 60), title: str(o.title, 80) || 'Source', text: str(o.text, 400000), added: num(o.added, 0),
      kind: KINDS.includes(o.kind) ? o.kind : 'text', file: optStr(o.file), subjectId: optStr(o.subjectId) }));
    s.owned = [...new Set((Array.isArray(s.owned) ? s.owned : []).filter(x => typeof x === 'string' && x !== 'place:golden').map(x => x.slice(0, 40)))].slice(0, 300);
    const cp = s.capy && typeof s.capy === 'object' && !Array.isArray(s.capy) ? s.capy : {};
    const slot = (x) => (typeof x === 'string' && x ? x.slice(0, 40) : null);
    s.capy = { skin: slot(cp.skin) || 'classic', hat: slot(cp.hat), neck: slot(cp.neck), face: slot(cp.face), place: slot(cp.place) || 'night',
      desk: (Array.isArray(cp.desk) ? cp.desk : []).filter(x => typeof x === 'string').slice(0, 20), decor: (Array.isArray(cp.decor) ? cp.decor : []).filter(x => typeof x === 'string').slice(0, 40),
      weather: ['auto', 'rain', 'clear'].includes(cp.weather) ? cp.weather : 'auto', sound: !!cp.sound, migrated: !!cp.migrated, tints: (() => {
      // the colour picked for each piece of decor (0 is its natural colour)
      const o = Object.create(null), t = cp.tints && typeof cp.tints === 'object' ? cp.tints : {};
      for (const k of Object.keys(t).slice(0, 120)) if (!/^(__proto__|constructor|prototype)$/.test(k)) o[k.slice(0, 40)] = clamp(Math.floor(num(t[k], 0)), 0, 7);
      return o; })(), cars: (() => {
      // each carriage: its decor and where its floor things stand
      const o = Object.create(null), src = cp.cars && typeof cp.cars === 'object' ? cp.cars : {};
      for (const k of Object.keys(src).slice(0, 20)) { const v = src[k]; if (!v || typeof v !== 'object' || /^(__proto__|constructor|prototype)$/.test(k)) continue;
        const lay = Object.create(null), L0 = v.layout && typeof v.layout === 'object' ? v.layout : {};
        for (const id of Object.keys(L0).slice(0, 40)) { const q = L0[id]; if (q && typeof q === 'object' && !/^(__proto__|constructor|prototype)$/.test(id)) lay[id.slice(0, 40)] = Object.assign({ c: clamp(num(q.c, 0), 0, 11), r: clamp(num(q.r, 0), 0, 5) }, typeof q.s === 'string' && /^[a-zA-Z0-9]{1,20}$/.test(q.s) ? { s: q.s } : {}); }
        o[k.slice(0, 40)] = { decor: (Array.isArray(v.decor) ? v.decor : []).filter(x => typeof x === 'string').map(x => x.slice(0, 40)).slice(0, 40), layout: lay };
        if (v.style && typeof v.style === 'object') { const y = v.style, n = (x, m) => clamp(Math.floor(num(x, 0)), 0, m), t = { f: n(y.f, 9), p: n(y.p, 3), w: n(y.w, 9), o: n(y.o, 9) }; if (t.f || t.p || t.w || t.o) o[k.slice(0, 40)].style = t; } }
      return o; })() };
    const pf = s.profile && typeof s.profile === 'object' ? s.profile : {};
    const chars = (x, n) => [...str(x, 200)].slice(0, n).join('').replace(/[\uD800-\uDFFF]/gu, ''); // whole characters only
    s.profile = { id: chars(pf.id, 24) || Math.random().toString(36).slice(2, 12), name: chars(pf.name, 24) || 'Rider' };
    s.groups = objs(s.groups).slice(0, 20).map(g => ({ id: str(g.id, 24), name: str(g.name, 40) || 'Study group', goal: clamp(Math.round(num(g.goal, 10)), 1, 80),
      members: [...new Set((Array.isArray(g.members) ? g.members : []).filter(x => typeof x === 'string').map(x => x.slice(0, 24)))].slice(0, 50) })).filter(g => g.id);
    s.friends = objs(s.friends).slice(0, 100).map(f => ({ id: str(f.id, 24), name: str(f.name, 24) || 'Rider', skin: str(f.skin, 20) || 'classic',
      week: clamp(num(f.week, 0), 0, 10080), today: clamp(num(f.today, 0), 0, 1440), streak: clamp(num(f.streak, 0), 0, 3650), at: num(f.at, 0), ride: clamp(num(f.ride, 0), 0, num(f.at, 0)) }));
    s.tests = objs(s.tests).slice(-100).map(t => ({ id: str(t.id, 60), created: num(t.created, 0), title: str(t.title, 120), score: clamp(num(t.score, 0), 0, 40), total: clamp(num(t.total, 0), 0, 40),
      items: objs(t.items).slice(0, 40).map(it => ({ topic: str(it.topic, 80), subjectId: optStr(it.subjectId), ok: !!it.ok })) }));
    s.testStamps = (() => { const o = Object.create(null); if (s.testStamps && typeof s.testStamps === 'object') for (const k of Object.keys(s.testStamps).slice(-60)) { const v = num(s.testStamps[k], null); if (v !== null) o[str(k, 10)] = v; } return o; })();
    const numMap = (m) => { const o = Object.create(null); if (m && typeof m === 'object') for (const k of Object.keys(m)) { const v = num(m[k], null); if (v !== null) o[str(k, 60)] = v; } return o; };
    s.notes = objs(s.notes).slice(0, 300).map(n => ({ id: str(n.id, 60), title: str(n.title, 120) || 'Notes', format: NOTE_FORMATS.includes(n.format) ? n.format : 'outline',
      created: num(n.created, 0), by: n.by === 'claude' ? 'claude' : 'termline', md: n.md == null ? null : str(n.md, 200000), data: cleanNoteData(n.data),
      srcTitles: (() => { const o = Object.create(null); if (n.srcTitles && typeof n.srcTitles === 'object') for (const k of Object.keys(n.srcTitles).slice(0, 50)) if (typeof n.srcTitles[k] === 'string') o[str(k, 60)] = str(n.srcTitles[k], 80); return o; })() }));
    s.reviews = numMap(s.reviews);
    s.taskStamps = numMap(s.taskStamps);
    s.frozenDays = (Array.isArray(s.frozenDays) ? s.frozenDays : []).filter(x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x));
    s.matchBest = numMap(s.matchBest);
    const plan = Object.create(null);
    if (s.plan && typeof s.plan === 'object') for (const day of Object.keys(s.plan)) {
      const d = s.plan[day]; if (!d || typeof d !== 'object') continue;
      plan[str(day, 10)] = Object.create(null);
      for (const i of Object.keys(d)) if (/^\d{1,3}$/.test(i) && +i < 144 && typeof d[i] === 'string') plan[str(day, 10)][i] = str(d[i], 60);
    }
    s.plan = plan;
    const r = s.running;
    s.running = r && typeof r === 'object' && !Array.isArray(r) ? { subjectId: str(r.subjectId, 60), mode: r.mode === 'timer' ? 'timer' : 'watch', length: clamp(num(r.length, 0), 0, 600),
      start: num(r.start, Date.now()), strict: !!r.strict, held: !!r.held } : null;
    s.stamps = clamp(Math.floor(num(s.stamps, 0)), 0, 1e6);
    s.freezes = clamp(Math.floor(num(s.freezes, 0)), 0, 2);
    return s;
  }

  function parseState(raw, defaults) {
    let v = null;
    try { v = JSON.parse(raw); } catch (e) { /* corrupt: use defaults */ }
    return normalizeState(v, defaults);
  }

  TL.logic = { central, NOTE_TITLES, NOTE_FORMAT_TABLE, cleanNoteData, citeMapper, notesToCards, firstStop, runProgress, runClockMs, SKY_STOPWATCH_MIN, parseBoarding, buildNotes, notesToMarkdown, sentencesOf, checkTyped, hintText, newCard, schedule, previewIntervals, formatInterval, parseCloze, parseQuickAdd,
    tokens, buildIndex, search, dayKey, streak, stampsFor, keyTerms, parseState, normalizeState, sanitizeData, runResult, MAX_RUN_MIN, MIN, HOUR, DAY };
})(window.TL = window.TL || {});
