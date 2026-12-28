/* Notes generator. Turns ticked sources into a saved, titled, editable note.
   Offline, Termline builds it from the text itself (central sentences, definitions,
   dates). With the study brain on, the local model writes it in the same structure and must cite sources.
   Each note keeps its sources' titles, so citations survive deleting a source and export. */
(function (TL) {
  const L = TL.logic, esc = TL.esc;

  const FORMATS = L.NOTE_FORMAT_TABLE.map(([id, , label, hint]) => [id, label, hint]);

  function titleFor(format, sources) {
    const base = L.NOTE_TITLES[format] || 'Notes';
    return sources.length === 1 ? base + ': ' + sources[0].title : base;
  }

  /* Claude version: same shape as buildNotes, cites as S1, S2 which map back to source ids. */
  async function viaClaude(format, sources) {
    const shapes = {
      briefing: '{"summary": "...", "sections": [{"heading": "Key points", "items": [{"text": "...", "cite": "S1"}]}, {"heading": "Terms to know", "items": [{"label": "term", "text": "definition", "cite": "S1"}]}]}',
      outline: '{"sections": [{"heading": "<topic>", "items": [{"text": "...", "cite": "S1"}]}]}',
      guide: '{"sections": [{"heading": "Check yourself", "items": [{"q": "short-answer question", "a": "answer", "cite": "S1"}]}, {"heading": "Essay questions", "items": [{"q": "..."}]}, {"heading": "Glossary", "items": [{"label": "term", "text": "definition", "cite": "S1"}]}]}',
      faq: '{"sections": [{"heading": "Questions and answers", "items": [{"q": "...", "a": "...", "cite": "S1"}]}]}',
      cornell: '{"cues": ["question or term", "..."], "sections": [{"heading": "<topic>", "items": [{"text": "...", "cite": "S1"}]}], "summary": "2 to 3 sentences"}',
      timeline: '{"sections": [{"heading": "Timeline", "items": [{"label": "date", "text": "event", "cite": "S1"}]}, {"heading": "People", "items": [{"label": "name", "text": "who they are", "cite": "S1"}]}]}',
    };
    void shapes; // kept for reference: the local brain writes a simple text layout instead (small models fumble JSON)
    const text = sources.map((s, i) => '[S' + (i + 1) + '] ' + s.title + '\n' + TL.notecraft.condense(s, Math.floor(9000 / sources.length))).join('\n\n');
    const LAYOUT = {
      briefing: 'First line: SUMMARY: two sentences. Then "# Key points" with 5 to 8 "- " lines. Then "# Terms to know" with "- term: meaning" lines.',
      outline: 'Several "# topic" headings, each followed by 3 to 6 "- " lines.',
      guide: '"# Check yourself" with "Q: question" then "A: answer" pairs. Then "# Glossary" with "- term: meaning" lines.',
      faq: '"# Questions and answers" with 6 to 10 "Q: question" then "A: answer" pairs.',
      cornell: 'First line: CUES: 5 short questions separated by " | ". Then "# topic" headings with "- " lines. Last line: SUMMARY: two sentences.',
      timeline: '"# Timeline" with "- date: event" lines in time order. Then "# People" with "- name: who they are" lines.',
    };
    const raw = await TL.ai.ask(TL.ai.TEACHER + 'You write clear study notes that teach the ideas, not just repeat them: explain why and how, and add a short everyday example where it helps. Fix obvious scanning typos. Skip figure credits, page numbers, references and runs of diagram labels. ' +
      'Use plain sentences. Use exactly this layout and nothing else: ' + LAYOUT[format], text, { maxTokens: 1200 });
    const out = parseLayout(raw);
    if (!out.sections.length) throw new Error('The study brain did not return usable notes. Try again, or turn the brain off for Termline\'s own notes');
    return Object.assign({ format, title: titleFor(format, sources) }, L.cleanNoteData(out, L.citeMapper(sources.map(s => s.id))));
  }
  /* Reads the simple layout back into note data: "# heading", "- point", "- term: meaning", "Q:" / "A:", "SUMMARY:", "CUES:". */
  function parseLayout(raw) {
    const out = { sections: [] }; let sec = null, q = null;
    const clean = (t) => t.replace(/\*\*|__|`/g, '').trim();
    String(raw || '').split(/\r?\n/).forEach(line => {
      const l = clean(line); if (!l) return;
      let m;
      if ((m = l.match(/^summary\s*:\s*(.+)/i))) { out.summary = m[1]; return; }
      if ((m = l.match(/^cues\s*:\s*(.+)/i))) { out.cues = m[1].split(/\s*\|\s*/).filter(Boolean).slice(0, 10); return; }
      if ((m = l.match(/^#{1,4}\s*(.+)/))) { sec = { heading: m[1].replace(/:$/, ''), items: [] }; out.sections.push(sec); q = null; return; }
      if (!sec) { sec = { heading: 'Notes', items: [] }; out.sections.push(sec); }
      if ((m = l.match(/^(?:[-*•]\s*)?Q\s*[:.)]\s*(.+)/i))) { q = { q: m[1] }; sec.items.push(q); return; }
      if ((m = l.match(/^(?:[-*•]\s*)?A\s*[:.)]\s*(.+)/i)) && q) { q.a = m[1]; q = null; return; }
      const body = l.replace(/^([-*•]|\d+[.)])\s*/, '');
      const kv = body.match(/^([^:]{2,40}):\s+(.+)/);
      sec.items.push(kv && /^[-*•\d]/.test(l) ? { label: kv[1], text: kv[2] } : { text: body });
    });
    out.sections = out.sections.filter(s => s.items.length).map(s => Object.assign(s, { items: s.items.slice(0, 14) }));
    return out;
  }

  async function generate(format, sources, useClaude) {
    const built = useClaude ? await viaClaude(format, sources)
      : Object.assign((TL.notecraft ? TL.notecraft.build : L.buildNotes)(format, sources), { title: titleFor(format, sources) });
    const empty = !built.sections.some(s => s.items.length) && !built.summary;
    if (empty) throw new Error(format === 'timeline' ? 'No dates found in these sources' : format === 'faq' ? 'No definitions found to turn into questions' : 'Not enough text in these sources to make notes');
    const srcTitles = {};
    sources.forEach(s => { srcTitles[s.id] = s.title; });
    return {
      id: TL.uid(), title: built.title, format, created: Date.now(), by: useClaude ? 'claude' : 'termline', md: null, srcTitles,
      data: { sections: built.sections, cues: built.cues || [], summary: built.summary || '' },
    };
  }

  // Prefer the title saved with the note; fall back to the live source.
  const titleOf = (n, id) => (n.srcTitles && n.srcTitles[id]) || (TL.S.sources.find(s => s.id === id) || {}).title || '';
  function itemHTML(n, i) {
    const c = i.cite && Object.keys(n.srcTitles || {}).length > 1 && titleOf(n, i.cite) ? ' <span class="c">' + esc(titleOf(n, i.cite)) + '</span>' : '';
    if (i.q) return '<li><span class="q">' + esc(i.q) + '</span>' + (i.a ? ' ' + esc(i.a) : '') + c + '</li>';
    return '<li>' + (i.label ? '<span class="lbl">' + esc(i.label) + '</span>' : '') + esc(i.text || '') + c + '</li>';
  }
  const sectionsHTML = (n) => n.data.sections.map(s => '<h3>' + esc(s.heading) + '</h3><ul>' + s.items.map(i => itemHTML(n, i)).join('') + '</ul>').join('');

  /* A small, safe Markdown subset for edited notes: headings, bullets, bold. Escapes first. */
  function mdHTML(md) {
    const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    let html = '', list = false;
    for (const raw of String(md).split('\n')) {
      const line = raw.trimEnd();
      const li = line.match(/^\s*[-*]\s+(.*)$/);
      if (li) { if (!list) { html += '<ul>'; list = true; } html += '<li>' + inline(li[1]) + '</li>'; continue; }
      if (list) { html += '</ul>'; list = false; }
      const h = line.match(/^(#{1,3})\s+(.*)$/);
      if (h) html += '<h3>' + inline(h[2]) + '</h3>';
      else if (line.trim()) html += '<p>' + inline(line) + '</p>';
    }
    return html + (list ? '</ul>' : '');
  }

  /* The note as a page of lined paper. */
  function pageHTML(n, editing) {
    const meta = '<div class="meta">' + esc(L.NOTE_TITLES[n.format] || 'Notes') + ', ' + esc(TL.fmtDate(n.created, { day: 'numeric', month: 'short', year: 'numeric' })) +
      (n.by === 'claude' ? ', written by the study brain' : '') + (n.md != null ? ', edited' : '') + '</div>';
    if (editing) return '<div class="paper"><input id="noteTitle" value="' + esc(n.title) + '" aria-label="Note title" maxlength="120" style="font:700 20px var(--disp);margin-bottom:8px">' +
      '<textarea id="noteText" aria-label="Note text">' + esc(n.md != null ? n.md : bodyMarkdown(n)) + '</textarea></div>';
    let body;
    if (n.md != null) body = mdHTML(n.md);
    else if (n.format === 'cornell') body = '<div class="cornell"><div class="cues">' + n.data.cues.map(c => '<div>' + esc(c) + '</div>').join('') + '</div><div>' + sectionsHTML(n) + '</div>' +
      (n.data.summary ? '<div class="sum"><h3>Summary</h3><p>' + esc(n.data.summary) + '</p></div>' : '') + '</div>';
    else body = (n.data.summary ? '<p>' + esc(n.data.summary) + '</p>' : '') + sectionsHTML(n);
    return '<article class="paper"><h2>' + esc(n.title) + '</h2>' + meta + body + '</article>';
  }

  function titlesFor(n) {
    const t = Object.assign({}, n.srcTitles || {});
    TL.S.sources.forEach(s => { if (!t[s.id]) t[s.id] = s.title; });
    return t;
  }
  const bodyMarkdown = (n) => L.notesToMarkdown(Object.assign({}, n.data, { title: n.title, format: n.format }), titlesFor(n)).replace(/^# .*\n+/, '');
  const toMarkdown = (n) => '# ' + n.title + '\n\n' + (n.md != null ? n.md : bodyMarkdown(n));

  TL.notes = { FORMATS, generate, pageHTML, toMarkdown, toCards: (n) => L.notesToCards(n.data) };
})(window.TL = window.TL || {});
