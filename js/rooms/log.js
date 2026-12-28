/* Log: where the time went. Heatmap, subject share, today's line, streak with
   freezes, recent runs, and settings (theme, Claude key, backup). */
(function (TL) {
  const L = TL.logic, esc = TL.esc;
  const FREEZE_COST = 15, FREEZE_MAX = 2;

  function heatHTML() {
    const totals = TL.dayTotals(), today = new Date(); today.setHours(12, 0, 0, 0);
    const start = new Date(today); // 16 columns, each Monday to Sunday, ending this week
    start.setDate(start.getDate() - 15 * 7 - ((today.getDay() + 6) % 7));
    let cells = '';
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const k = L.dayKey(d.getTime()), m = totals[k] || 0;
      const lv = m === 0 ? 0 : m < 30 ? 1 : m < 75 ? 2 : m < 150 ? 3 : 4;
      cells += '<i data-l="' + lv + '"' + (k === L.dayKey(Date.now()) ? ' class="today"' : '') + ' title="' + esc(d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })) + ': ' + TL.fmtMin(m) + '"></i>';
    }
    return '<div class="heat" role="img" aria-label="Focused time per day for the last 16 weeks">' + cells + '</div>' +
      '<div class="row xs mut" style="margin-top:8px;gap:6px">Less<span class="heat" style="grid-template-rows:16px;display:inline-grid"><i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i></span>More</div>';
  }

  /* 30 days as one smooth line: a story, not a grid of boxes. */
  function trendHTML() {
    const totals = TL.dayTotals(), days = [];
    for (let i = 29; i >= 0; i--) { const t = Date.now() - i * L.DAY; days.push({ t, m: totals[L.dayKey(t)] || 0 }); }
    const W = 600, H = 150, pad = 10, max = Math.max(60, ...days.map(d => d.m)) * 1.15;
    const pts = days.map((d, i) => [pad + i * (W - pad * 2) / 29, H - 20 - d.m / max * (H - 34)]);
    let path = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 0; i < pts.length - 1; i++) { // Catmull-Rom to Bezier, clamped so the line never dips below zero
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(H - 20, p1[1] + (p2[1] - p0[1]) / 6)], c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(H - 20, p2[1] - (p3[1] - p1[1]) / 6)];
      path += ' C' + c1.map(v => v.toFixed(1)).join(' ') + ' ' + c2.map(v => v.toFixed(1)).join(' ') + ' ' + p2.map(v => v.toFixed(1)).join(' ');
    }
    const avg = days.reduce((a, d) => a + d.m, 0) / 30, ay = H - 20 - avg / max * (H - 34), last = pts[29];
    const labels = [0, 10, 20, 29].map(i => '<text x="' + pts[i][0].toFixed(0) + '" y="' + (H - 3) + '" text-anchor="' + (i === 0 ? 'start' : i === 29 ? 'end' : 'middle') + '">' + esc(i === 29 ? 'Today' : TL.fmtDate(days[i].t)) + '</text>').join('');
    const hits = days.map((d, i) => '<rect x="' + (pts[i][0] - 10).toFixed(0) + '" y="0" width="20" height="' + (H - 16) + '" fill="transparent"><title>' + esc(TL.fmtDate(d.t, { weekday: 'short', day: 'numeric', month: 'short' })) + ': ' + TL.fmtMin(d.m) + '</title></rect>').join('');
    return '<svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Focused minutes per day for the last 30 days, averaging ' + TL.fmtMin(avg) + '">' +
      '<defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--signal)" stop-opacity=".38"/><stop offset="1" stop-color="var(--signal)" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + path + ' L' + last[0].toFixed(1) + ' ' + (H - 20) + ' L' + pad + ' ' + (H - 20) + 'Z" fill="url(#trendFill)"/>' +
      '<path d="M' + pad + ' ' + ay.toFixed(1) + 'H' + (W - pad) + '" stroke="var(--mut)" stroke-dasharray="3 5" stroke-width="1.2"/>' +
      '<path d="' + path + '" fill="none" stroke="var(--signal)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="5" fill="var(--signal)" stroke="var(--panel)" stroke-width="2.5"/>' + labels + hits + '</svg><p class="trendKey"><i></i>Average, ' + esc(TL.fmtMin(avg)) + ' a day</p>';
  }
  function storyLine(st, reviews) {
    const week = TL.weekMinutes();
    let prev = 0; const from = Date.now() - 14 * L.DAY, to = Date.now() - 7 * L.DAY;
    TL.S.sessions.forEach(s => { if (s.start >= from && s.start < to) prev += s.min; });
    const diff = week - prev;
    return 'You rode <b>' + esc(TL.fmtMin(week)) + '</b> this week' + (prev ? ', ' + esc(TL.fmtMin(Math.abs(diff))) + (diff >= 0 ? ' more' : ' less') + ' than last week' : '') +
      '. Streak <b>' + esc(st.count) + (st.count === 1 ? ' day' : ' days') + '</b>, <b>' + esc(reviews) + '</b> cards reviewed, <b>' + esc(TL.S.freezes) + '</b> of ' + FREEZE_MAX + ' freezes ready' + (st.frozen ? ' (' + esc(st.frozen) + ' used)' : '') + '.';
  }

  function shareHTML() {
    const from = Date.now() - 30 * L.DAY, by = {};
    TL.S.sessions.forEach(s => { if (s.start >= from) by[s.subjectId] = (by[s.subjectId] || 0) + s.min; });
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    if (!total) return '<p class="sm t2">No focus logged in the last 30 days.</p>';
    const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
    return '<div class="share" role="img" aria-label="Share of focus by subject">' + rows.map(([id, m]) => '<i style="flex:' + m + ';background:' + esc(TL.color(id)) + '"></i>').join('') + '</div>' +
      '<div class="legend">' + rows.map(([id, m]) => '<div><i class="dot" style="background:' + esc(TL.color(id)) + '"></i>' + esc((TL.subject(id) || { name: 'Removed line' }).name) + '<b>' + TL.fmtMin(m) + ', ' + Math.round(m / total * 100) + '%</b></div>').join('') + '</div>';
  }

  function daylineHTML() {
    const k = L.dayKey(Date.now()), d0 = new Date().setHours(0, 0, 0, 0);
    const segs = TL.S.sessions.filter(s => L.dayKey(s.start) === k).map(s =>
      '<i style="left:' + ((s.start - d0) / L.DAY * 100) + '%;width:' + (s.min / 1440 * 100) + '%;background:' + esc(TL.color(s.subjectId)) + (s.held ? ';opacity:.45' : '') + '" title="' + esc(TL.fmtTime(s.start)) + ', ' + TL.fmtMin(s.min) + '"></i>').join('');
    return '<div class="dayline" role="img" aria-label="Today\'s focus runs on a 24 hour line">' + segs + '</div><div class="daylineScale"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>';
  }

  function recentHTML() {
    const list = TL.S.sessions.slice().sort((a, b) => b.start - a.start).slice(0, 8);
    if (!list.length) return '<div class="empty">No runs yet. Start one in Focus.</div>';
    return '<ul class="list">' + list.map(s => '<li><i class="dot" style="background:' + esc(TL.color(s.subjectId)) + '"></i><span style="flex:1">' + esc((TL.subject(s.subjectId) || { name: 'Removed line' }).name) +
      (s.held ? ' <span class="xs mut">signal held</span>' : '') + '</span><span class="sm t2 num">' + esc(TL.fmtDate(s.start, { weekday: 'short', day: 'numeric', month: 'short' })) + ', ' + esc(TL.fmtTime(s.start)) + '</span><b class="num" style="min-width:64px;text-align:right;font-weight:500">' + TL.fmtMin(s.min) + '</b></li>').join('') + '</ul>';
  }

  function render(el) {
    const st = TL.streakNow();
    let reviews = 0;
    for (let i = 0; i < 7; i++) reviews += TL.S.reviews[L.dayKey(Date.now() - i * L.DAY)] || 0;
    const s = TL.S.settings, hasKey = !!TL.getKey();
    el.innerHTML = '<div class="head"><div><h1 id="h-log">Log</h1><p>Where your time went. A day counts toward the streak at 10 focused minutes.</p></div></div>' +
      '<div class="stack">' + (!TL.S.sessions.length ? TL.lead('Your first ride starts the log', 'Board for 25 minutes. Your chart, streak and calendar fill in from there.', '<a class="btn sig" href="#home">Go to the train</a>') :
      '<div class="panel trendPanel"><p class="story">' + storyLine(st, reviews) + '</p>' + trendHTML() + '</div>' +
      '<div class="panel"><div class="panelH"><h3>Last 16 weeks</h3><button class="sm" id="freeze"' + (TL.S.freezes >= FREEZE_MAX || TL.S.stamps < FREEZE_COST ? ' disabled' : '') + '>Buy a freeze, ' + FREEZE_COST + ' stamps</button></div>' + heatHTML() +
      '<p class="xs mut" style="margin-top:10px">A freeze covers one missed day between two studied days. It is spent only when it saves the streak.</p></div>' +
      '<div class="cols"><div class="panel"><h3>Subjects, last 30 days</h3>' + shareHTML() + '</div>' +
      '<div class="panel"><h3>Today</h3>' + daylineHTML() + '<h3 style="margin:20px 0 4px">Recent runs</h3>' + recentHTML() + '</div></div>') +
      '<div class="panel" id="settings"><h3>Settings</h3><div class="stack" style="gap:18px;margin-top:6px">' +
      '<div class="row" style="justify-content:space-between"><span>Theme</span><div class="seg" role="group" aria-label="Theme">' + [['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => '<button data-theme="' + k + '" aria-pressed="' + (s.theme === k) + '">' + l + '</button>').join('') + '</div></div>' +
      '<div class="row" style="justify-content:space-between;margin-top:10px"><span>Light mode<small class="xs mut" style="display:block">Still window, no looping animations. Use it if Termline freezes or crashes.</small></span><div class="seg" role="group" aria-label="Light mode">' + [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']].map(([k, l]) => '<button data-lite="' + k + '" aria-pressed="' + (TL.liteSetting() === k) + '">' + l + '</button>').join('') + '</div></div>' +
      brainHTML() + claudeHTML() + (TL.supporter ? TL.supporter.html() : '') +
      '<div class="row"><span class="grow">Account: <b>' + TL.esc((TL.accounts && TL.accounts.me() || {}).name || TL.S.profile.name) + '</b></span><button class="sm" id="switchAcc">Switch or add account</button><button class="ghost sm" id="tourAgain">Replay the tour</button></div>' +
      '<div class="row"><button id="export">Download backup</button><label class="btn" style="cursor:pointer">Restore backup<input type="file" id="import" accept="application/json,.json" class="sr"></label>' +
      '<button class="ghost" id="seedAgain">Load sample term</button><button class="ghost" id="reset" style="color:var(--bad)">Erase everything</button></div></div></div></div>';
    bind(el);
  }

  /* Claude, the online teacher: on or off, how many questions are left today, and exactly what leaves this device. */
  function claudeHTML() {
    const C = TL.claude; if (!C || C.off) return ''; const on = C.allowed(), n = C.left();
    return '<div class="brainBox"><h3>Claude, an extra for hard questions</h3><div class="row" style="justify-content:space-between;align-items:center"><p class="sm t2" style="max-width:56ch">Termline works without it. Switch it on and Claude, an AI made by Anthropic, takes the questions, quizzes and marking your study brain finds hard. Free, with a daily limit.' + (on && n != null ? ' <b>' + n + ' question' + (n === 1 ? '' : 's') + ' left today.</b>' : '') + '</p>' +
      '<div class="seg" role="group" aria-label="Claude">' + [['1', 'On'], ['', 'Off']].map(([k, l]) => '<button data-claude="' + k + '" aria-pressed="' + (on === !!k) + '">' + l + '</button>').join('') + '</div></div>' +
      '<p class="xs mut">' + (on ? 'When you use it, your question and the notes or photo it needs go over the internet to Claude. Termline does not keep them. It can be wrong, so check important answers with your teacher.' : 'Off: nothing you write is sent to an AI. Your notes, cards and quizzes stay on this device either way.') + '</p></div>';
  }

  /* The study brain: pick a size, download once, then it works offline. */
  function brainHTML() {
    const B = TL.brain; if (!B) return '';
    const st = B.state, have = B.chosen();
    if (!B.supported()) return '<div class="brainBox"><h3>Study brain</h3><p class="sm t2">This browser cannot run the study brain (it needs WebGPU). Open Termline in a recent Chrome or Edge on a laptop or desktop. Everything else still works.</p></div>';
    const pct = Math.round((st.progress || 0) * 100);
    let body;
    if (st.phase === 'loading') {
      const mb = (String(st.text).match(/(\d+)MB fetched/) || [])[1];
      body = '<div class="brainProg"><b class="num">' + pct + '%</b><span>' + (mb ? mb + ' MB downloaded. ' : '') + (/cache\[|fetch/i.test(st.text) ? 'Downloading the brain. You can keep studying meanwhile.' : TL.esc(st.text || 'Getting ready')) + '</span></div>' +
        '<div class="brainBar" role="progressbar" aria-label="Study brain download" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + Math.max(2, pct) + '%"></i></div>';
    }
    else if (st.phase === 'ready' || st.phase === 'asleep') body = '<p class="sm"><b>' + TL.esc((B.MODELS.find(m => m.id === st.model) || {}).name || '') + ' brain is on.</b> Notes, tests, Kapi’s chat and answers to your questions now use it. It runs offline on this computer.</p>' +
      '<button class="ghost sm" id="brainOff">Delete the brain from this device</button>';
    else body = '<div class="brainPick" role="group" aria-label="Brain size">' + B.MODELS.filter(m => !m.old || have === m.id).sort((a, b) => (b.best ? 1 : 0) - (a.best ? 1 : 0)).map(m => '<button data-brain="' + m.id + '"' + (have === m.id ? ' aria-pressed="true"' : '') + (m.best ? ' class="best"' : '') + '><b>' + m.name + (m.best ? ' <span class="bestTag">Recommended</span>' : '') + '</b><small>' + m.size + '</small><small>' + m.note + '</small></button>').join('') + '</div>' +
      (st.phase === 'error' ? '<p class="sm" style="color:var(--bad)">' + TL.esc(st.error) + '</p>' : '') +
      '<p class="xs mut">Pressing one downloads the model once from Hugging Face, then it lives on this computer and works without internet. Your notes never leave the device.</p>';
    return '<div class="brainBox" id="brainBox"><h3>Study brain</h3><p class="sm t2">A small AI that runs on your own computer. It answers first, as often as you like, also without internet, and it sends nothing anywhere.</p>' + body + '</div>';
  }

  function bind(el) {
    if (TL.brain) {
      if (el._brainOff) el._brainOff();
      el._brainOff = TL.brain.on(() => { const box = el.querySelector('#brainBox'); if (box) { box.outerHTML = brainHTML(); bindBrain(el); } else if (el._brainOff) { el._brainOff(); el._brainOff = null; } });
      bindBrain(el);
    }
    const on = (sel, ev, fn) => { const n = el.querySelector(sel); if (n) n.addEventListener(ev, fn); };
    el.querySelectorAll('[data-claude]').forEach(b => b.addEventListener('click', () => { if (!b.dataset.claude) { TL.claude.set(false); render(el); } else TL.claude.consent(); }));
    on('#freeze', 'click', () => {
      if (TL.S.stamps < FREEZE_COST || TL.S.freezes >= FREEZE_MAX) return;
      TL.S.stamps -= FREEZE_COST; TL.S.freezes++; TL.save(); TL.toast('Freeze ready. It covers one missed day'); render(el);
    });
    el.querySelectorAll('[data-lite]').forEach(b => b.addEventListener('click', () => { TL.setLite(b.dataset.lite); render(el); }));
    el.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => { TL.S.settings.theme = b.dataset.theme; TL.applyTheme(); TL.save(); render(el); }));
    on('#keyForm', 'submit', (e) => { e.preventDefault(); const k = e.target.k.value.trim(); if (!k) return; TL.setKey(k); TL.toast('Key saved in this browser'); render(el); });
    on('#forget', 'click', () => { TL.setKey(''); TL.toast('Key removed'); render(el); });
    if (TL.supporter) TL.supporter.bind(el, () => render(el));
    on('#switchAcc', 'click', () => TL.accounts && TL.accounts.signOut());
    on('#tourAgain', 'click', () => TL.tutorial && TL.tutorial.start());
    on('#export', 'click', () => {
      const a = document.createElement('a'); // the key lives in its own store, so it is never in a backup
      a.href = URL.createObjectURL(new Blob([JSON.stringify(TL.S, null, 1)], { type: 'application/json' }));
      a.download = 'termline-backup-' + L.dayKey(Date.now()) + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    on('#import', 'change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        if (!confirm('Replace everything here with this backup?')) { e.target.value = ''; return; }
        const err = TL.importState(r.result);
        TL.toast(err || 'Backup restored');
        e.target.value = '';
      };
      r.onerror = () => TL.toast('Could not read that file');
      r.readAsText(f);
    });
    on('#seedAgain', 'click', () => { if (TL.S.subjects.length && !confirm('Replace your lines, cards and sources with the sample term?')) return; TL.seed(); location.hash = '#line'; });
    on('#reset', 'click', () => { if (confirm('Erase all lines, runs, cards and sources in this browser? This cannot be undone. Download a backup first if you want one.')) { TL.resetAll(); location.hash = '#line'; } });
  }

  function bindBrain(el) {
    el.querySelectorAll('[data-brain]').forEach(b => b.addEventListener('click', () => { TL.brain.load(b.dataset.brain).then(() => TL.toast('The study brain is on'), () => {}); }));
    const off = el.querySelector('#brainOff');
    if (off) off.addEventListener('click', () => { if (confirm('Delete the study brain from this device? You can download it again later.')) TL.brain.remove().then(() => TL.toast('Study brain deleted')); });
  }

  TL.rooms.log = { render };
})(window.TL = window.TL || {});
