/* Claude, the online teacher. Questions go to Termline's own server function (web/functions/claude.mjs), which asks
   Claude and sends the answer back as it is written. It runs on free credits, so there is a daily limit; when it is
   reached, or there is no internet, Termline's own solver, question bank and study brain carry on.
   Nothing is sent until the student has said yes once on this device. Only what they ask about is sent. */
(function (TL) {
  const OFF = true; // web/build.mjs --no-claude turns this on: a version where Claude is never offered or asked, so it can never use a credit
  const HOME = 'https://termline-study.netlify.app', KEY = 'termline.claude';
  const own = /\.netlify\.app$/.test(location.hostname) || !!window.TERMLINE_CLAUDE; // on the website itself the function is next door
  const URL_ = (window.TERMLINE_CLAUDE || (own ? '' : HOME)) + '/api/claude';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const put = (o) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(get(), o))); } catch (e) { /* this visit only */ } mem = Object.assign(mem, o); };
  let mem = get(), rest = 0, why = '', ctl = null;
  const today = () => new Date().toISOString().slice(0, 10);
  // a random number for this device, only so that one person cannot use everyone's free questions
  const id = () => { if (!mem.id) put({ id: [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('') }); return mem.id; };

  const answered = () => OFF || mem.yes != null, allowed = () => !OFF && mem.yes === true;
  const online = () => navigator.onLine !== false, resting = () => Date.now() < rest || mem.outOn === today();
  const ready = () => allowed() && online() && !resting();
  const left = () => (mem.leftOn === today() ? mem.left : null);

  /* Ask for one task. onText gets the words as they arrive. Resolves with the finished answer. */
  async function ask(task, data, opts) {
    const o = opts || {};
    if (!allowed()) throw fail('Turn on Claude first', 'off');
    if (!online()) throw fail('You are offline. Claude needs the internet.', 'offline');
    const mine = new AbortController(); if (o.own) o.own(mine); else ctl = mine;
    const slow = setTimeout(() => mine.abort(), 75000);
    let res;
    try { res = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Termline': id() }, body: JSON.stringify({ task, data }), signal: mine.signal }); } catch (e) { clearTimeout(slow); if (!mine.signal.aborted) rest = Date.now() + 60e3; throw fail(mine.signal.aborted ? 'Stopped' : 'Claude could not be reached. Try again in a minute.', mine.signal.aborted ? 'stopped' : 'offline'); }
    let text = '', done, left_ = null, err = null;
    const line = (l) => { if (!l.trim()) return; let m; try { m = JSON.parse(l); } catch (e) { return; } if (m.d) { text += m.d; if (o.onText) o.onText(text); } else if (m.step && o.onStep) o.onStep(m.step); else if (m.error) err = fail(m.error, m.why); else if ('done' in m) { done = m.done; left_ = m.left; } };
    try {
      if (!/json/.test(res.headers.get('content-type') || '')) throw fail('Claude is not set up here yet.', 'none');
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done: end } = await rd.read(); if (end) break; buf += dec.decode(value, { stream: true }); const parts = buf.split('\n'); buf = parts.pop(); parts.forEach(line); }
      line(buf);
    } catch (e) { if (!e.why) e = fail(mine.signal.aborted ? 'Stopped' : 'The connection dropped. Try again.', mine.signal.aborted ? 'stopped' : 'offline'); err = err || e; } finally { clearTimeout(slow); if (ctl === mine) ctl = null; }
    if (err) { why = err.why; if (err.why === 'you' || err.why === 'all') put({ outOn: today() }); else if (err.why === 'none') rest = Date.now() + 10 * 60e3; else if (err.why === 'busy') rest = Date.now() + 20e3; throw err; }
    if (done === undefined) throw fail('The connection dropped. Try again.', 'offline');
    if (left_ != null) put({ left: left_, leftOn: today() });
    return done;
  }
  function fail(m, w) { return Object.assign(new Error(m), { why: w }); }
  const stop = () => { if (ctl) ctl.abort(); };

  /* Reads a half-written JSON answer, so steps can appear while Claude is still writing them. */
  function partial(text) {
    let s = text, stack = [], q = false, esc = false, cut = 0;
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (esc) { esc = false; continue; } if (q) { if (c === '\\') esc = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') stack.push(c); else if (c === '}' || c === ']') { stack.pop(); cut = i + 1; } else if (c === ',') cut = i; }
    const close = (t) => { const st = []; let qq = false, ee = false; for (const c of t) { if (ee) { ee = false; continue; } if (qq) { if (c === '\\') ee = true; else if (c === '"') qq = false; continue; } if (c === '"') qq = true; else if (c === '{') st.push('}'); else if (c === '[') st.push(']'); else if (c === '}' || c === ']') st.pop(); } return t + (qq ? '"' : '') + st.reverse().join(''); };
    for (const t of [s, s.slice(0, cut)]) { try { return JSON.parse(close(t)); } catch (e) { /* try the shorter piece */ } }
    return null;
  }

  /* A photo, made small enough to send quickly. */
  async function photo(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('That picture could not be opened. Use a JPG or PNG.')); im.src = url; });
      const k = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', .82);
    } finally { URL.revokeObjectURL(url); }
  }

  /* The one question before anything is sent. Resolves true or false; asked once per device, changeable in You, then Settings. */
  function consent() {
    if (allowed()) return Promise.resolve(true);
    if (OFF) return Promise.resolve(false);
    return new Promise((ok) => {
      const back = document.activeElement, box = document.createElement('div'); box.className = 'gate claudeGate'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Use Claude, the online teacher');
      box.innerHTML = '<div class="gateCard claudeCard">' + (TL.kapiPic ? TL.kapiPic('hello') : '') + '<h1>Let Claude help with this?</h1>' +
        '<p class="t2">Claude is an AI made by Anthropic. It can solve maths and science, write your quizzes and mark your answers.</p>' +
        '<ul class="plainList"><li>It is free, with a daily limit.</li><li>Your question, and the notes or photo you use for it, go over the internet to Claude. Termline does not keep them.</li><li>Leave out names, faces and anything private.</li><li>It is an AI, not a person, and it can be wrong. Check important answers with your teacher.</li></ul>' +
        '<div class="row"><button class="btn sig" data-y="1">Yes, use Claude</button><button class="btn" data-y="">Not now</button></div><p class="xs mut">Without it, Termline uses its own solver and questions, on this device.</p></div>';
      const end = (y) => { put({ yes: y }); box.remove(); removeEventListener('keydown', key, true); if (back && back.focus) back.focus(); ok(y); if (TL.refresh) TL.refresh(); };
      const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); end(false); } else if (e.key === 'Tab') { const b = [...box.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } };
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-y]'); if (b) end(!!b.dataset.y); });
      addEventListener('keydown', key, true); document.body.append(box); box.querySelector('[data-y="1"]').focus();
    });
  }
  const note = () => (OFF || !answered() ? '' : !allowed() ? 'Claude is off. Termline is using its own tools.' : !online() ? 'You are offline, so Termline is using its own tools.' : resting() ? (mem.outOn === today() ? 'Today\'s free Claude questions are used up. They come back tomorrow.' : 'Claude is resting for a moment. Termline is using its own tools.') : left() != null ? left() + ' free Claude question' + (left() === 1 ? '' : 's') + ' left today.' : '');
  TL.claude = { off: OFF, ask, stop, ready, allowed, answered, consent, set: (y) => { put({ yes: !!y }); }, partial, photo, note, left, resting, lastWhy: () => why };
})(window.TL = window.TL || {});
