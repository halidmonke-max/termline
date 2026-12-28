/* The app's one door to AI writing. Two teachers can stand behind it: Claude, online (js/claude.js), once the
   student has said yes to it, and the study brain (js/brain.js), a small model that runs on this computer.
   Claude goes first because it is far better; when it is off, offline or out of free questions the brain takes over,
   and when neither is there ready() is false and every feature falls back to Termline's own offline tools. */
(function (TL) {
  try { localStorage.removeItem('termline.claudeKey'); } catch (e) { /* storage blocked */ } // a key some early versions kept

  const brainOn = () => !!(TL.brain && TL.brain.ready()), cloud = () => !!(TL.claude && TL.claude.ready());
  const ready = () => brainOn() || cloud();
  const strong = () => cloud() || !!(TL.brain && TL.brain.strong()); // good enough to write questions and cards
  const sees = cloud; // only Claude can read a picture
  const who = () => (cloud() ? 'Claude' : 'the study brain');

  async function ask(system, user, opts) {
    const o = opts || {}, blocks = Array.isArray(user) ? user : [{ type: 'text', text: String(user) }];
    const text = blocks.map(b => b.text || '').join('\n'), other = blocks.filter(b => b.type !== 'text'), pic = other.find(b => b.type === 'image');
    if (cloud() && (!other.length || pic)) {
      try {
        const image = pic && await TL.claude.photo(await (await fetch('data:' + pic.source.media_type + ';base64,' + pic.source.data)).blob());
        const out = String(await TL.claude.ask('study', Object.assign({ task: system, text }, image && { image }), { onText: o.onText })).trim();
        if (out) return out;
      } catch (e) { if (e.why === 'stopped' || !brainOn() || pic) throw e; } // the brain on this computer takes over
    }
    if (!brainOn()) throw new Error('Turn on Claude or the study brain in You, then Settings');
    if (other.length) throw new Error('Reading pictures needs Claude. Turn it on in You, then Settings');
    const out = await TL.brain.ask(system, text, o);
    if (!out || !out.trim()) throw new Error('The study brain gave an empty answer. Try again');
    return out.trim();
  }

  async function askJSON(system, user, opts) {
    const text = await ask(system + '\nReply with JSON only, no prose and no code fences.', user, Object.assign({}, opts, { json: true }));
    const start = text.search(/[\[{]/), end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (start < 0 || end < start) throw new Error('That answer did not come back in one piece. Try again');
    try { return JSON.parse(text.slice(start, end + 1)); }
    catch (e) { throw new Error('That answer did not come back in one piece. Try again'); }
  }
  const stop = () => { if (TL.claude) TL.claude.stop(); if (TL.brain) TL.brain.stop(); };

  /* How every AI task starts: a teacher who understands the subject, not a copier of text. */
  const TEACHER = 'You are an expert, patient teacher for secondary school students (O level). Read the material and understand the ideas behind it. ' +
    'Use your own knowledge of the subject to fill gaps and give context, but never contradict the material, and never invent numbers, dates or names. ' +
    'Write so a 15 year old understands: plain words, and every term explained the first time it appears. ';
  TL.ai = { ready, strong, sees, who, ask, askJSON, stop, TEACHER };
})(window.TL = window.TL || {});
