/* Words: find a better word. Synonyms grouped by part of speech, marked by how
   common they are, with opposites. Runs offline from Termline's own thesaurus.
   No paraphraser on purpose: it rewrites your work, and gets students flagged. */
(function (TL) {
  const esc = TL.esc;
  const POS = { n: 'Nouns', v: 'Verbs', adj: 'Adjectives', adv: 'Linking words and adverbs' };
  let q = '', data = null, posOff = new Set(), hideRare = false, picked = null, example = '';
  const recent = [];
  const bandName = (b) => b === 'common' ? 'Common' : b === 'rare' ? 'Rare' : 'Less common';

  function lookup(el, word) {
    q = word.trim().toLowerCase(); if (!q) return;
    picked = null; example = '';
    const r = TL.thesaurus.lookup(q), seen = new Set([q]), list = [], ant = [];
    r.entries.forEach(e => {
      if (!r.exact) { if (!seen.has(e.word)) { seen.add(e.word); list.push({ word: e.word, pos: e.pos, band: 'common', strict: false }); } }
      e.syn.forEach(s => { if (!seen.has(s.word)) { seen.add(s.word); list.push({ word: s.word, pos: e.pos, band: s.band, strict: r.exact }); } });
      e.ant.forEach(a => { if (!ant.includes(a)) ant.push(a); });
    });
    data = { list, ant, exact: r.exact, from: r.from };
    if (list.length && !recent.includes(q)) { recent.unshift(q); recent.length = Math.min(recent.length, 8); }
    render(el);
  }

  function resultsHTML() {
    if (!data) return '<div class="empty"><b>Search a word you keep overusing.</b>Try "important", "show" or "however". Bold words are common, dashed ones are rare and may read as forced.</div>';
    if (!data.list.length) {
      const near = TL.thesaurus.suggest(q.slice(0, 2));
      return '<div class="empty"><b>"' + esc(q) + '" is not in Termline\'s thesaurus yet.</b>It covers ' + TL.thesaurus.size + ' words students lean on most.' +
        (near.length ? '<div class="wlist">' + near.map(w => '<button class="w" data-again="' + esc(w) + '">' + esc(w) + '</button>').join('') + '</div>' : '') + '</div>';
    }
    const groups = {};
    data.list.forEach(w => { if (posOff.has(w.pos) || (hideRare && w.band === 'rare')) return; (groups[w.pos] = groups[w.pos] || []).push(w); });
    const rank = { common: 0, '': 1, rare: 2 };
    Object.values(groups).forEach(g => g.sort((a, b) => (b.strict - a.strict) || rank[a.band] - rank[b.band]));
    const out = Object.keys(POS).filter(p => groups[p]).map(p =>
      '<div class="wgroup"><h3>' + POS[p] + '<small>' + groups[p].length + '</small></h3><div class="wlist">' +
      groups[p].map(w => '<button class="w ' + w.band + '" data-w="' + esc(w.word) + '" title="' + bandName(w.band) + (w.strict ? ', close synonym' : ', related word') + '">' + esc(w.word) + '</button>').join('') + '</div></div>').join('');
    return (data.exact ? '' : '<p class="sm t2" style="margin-bottom:12px">Not a headword, so these are words "' + esc(q) + '" sits beside.</p>') + (out || '<p class="t2">Every result is hidden by your filters.</p>');
  }

  function render(el) {
    const present = data ? new Set(data.list.map(w => w.pos)) : new Set();
    el.innerHTML = '<div class="head"><div><h1 id="h-words">Words</h1><p>Find the word you mean. Pick one to see how common it is. Works with no connection.</p></div></div>' +
      '<div class="wordsGrid"><div class="panel">' +
      '<form id="wq" class="row"><input class="grow" name="q" value="' + esc(q) + '" placeholder="important" aria-label="Word to look up" autocomplete="off" spellcheck="true"><button class="pri">' + TL.icon('search') + 'Look up</button></form>' +
      (data && data.list.length ? '<div class="row" style="margin:14px 0 18px">' + Object.keys(POS).filter(p => present.has(p)).map(p => '<button class="chip" data-pos="' + p + '" aria-pressed="' + !posOff.has(p) + '">' + POS[p] + '</button>').join('') +
        '<button class="chip" id="rare" aria-pressed="' + hideRare + '">Hide rare</button></div>' : '<div style="height:16px"></div>') +
      resultsHTML() + '</div>' +
      '<div class="stack">' +
      (picked ? '<div class="panel"><div class="panelH"><h2>' + esc(picked.word) + '</h2><button class="sm" id="copyW">' + TL.icon('copy') + 'Copy</button></div>' +
        '<p class="sm t2">' + POS[picked.pos].replace(/s$/, '').replace(/ and adverb$/, '') + ', ' + bandName(picked.band).toLowerCase() + (picked.strict ? ', close synonym of ' : ', related to ') + '"' + esc(q) + '"</p>' +
        (example ? '<p style="margin-top:12px">' + esc(example) + '</p>' : '') +
        '<div class="row" style="margin-top:14px"><button class="sm" id="lookW">Look up ' + esc(picked.word) + '</button>' +
        '</div></div>' : '') +
      (data && data.ant.length ? '<div class="panel"><h3>Opposites</h3><div class="wlist">' + data.ant.map(w => '<button class="w" data-again="' + esc(w) + '">' + esc(w) + '</button>').join('') + '</div></div>' : '') +
      (recent.length ? '<div class="panel"><h3>Recent</h3><div class="wlist">' + recent.map(r => '<button class="w" data-again="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div></div>' : '') +
      '<p class="xs mut">Termline\'s own word list, bundled with the app. It does not rewrite your sentences for you.</p></div></div>';

    el.querySelector('#wq').addEventListener('submit', (e) => { e.preventDefault(); lookup(el, e.target.q.value); });
    el.querySelectorAll('[data-pos]').forEach(b => b.addEventListener('click', () => { const p = b.dataset.pos; posOff.has(p) ? posOff.delete(p) : posOff.add(p); render(el); }));
    const r = el.querySelector('#rare'); if (r) r.addEventListener('click', () => { hideRare = !hideRare; render(el); });
    el.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { picked = data.list.find(w => w.word === b.dataset.w); example = ''; render(el); }));
    el.querySelectorAll('[data-again]').forEach(b => b.addEventListener('click', () => lookup(el, b.dataset.again)));
    const cw = el.querySelector('#copyW');
    if (cw) cw.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(picked.word); TL.toast('Copied ' + picked.word); } catch (e) { TL.toast('Copy is blocked here. Select the word instead'); }
    });
    const lw = el.querySelector('#lookW'); if (lw) lw.addEventListener('click', () => lookup(el, picked.word));
    const ex = el.querySelector('#exW');
    if (ex) ex.addEventListener('click', async () => {
      ex.disabled = true; ex.textContent = 'Writing';
      const forWord = picked.word;
      try { const sent = await TL.ai.ask('Write one natural example sentence (max 25 words) using the given word with the given sense. Output the sentence only.', 'Word: ' + forWord + '\nSense: like "' + q + '"', { maxTokens: 1500 });
        if (picked && picked.word === forWord) example = sent; } // ignore if another word was picked meanwhile
      catch (e2) { TL.toast(e2.message); }
      if (TL.current() === 'words') render(el);
    });
  }

  TL.rooms.words = { render };
})(window.TL = window.TL || {});
