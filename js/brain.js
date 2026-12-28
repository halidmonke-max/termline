/* The study brain: a small language model that runs inside the browser with WebGPU (WebLLM).
   The model downloads once from Hugging Face (the only time Termline touches the internet, and only
   when the student presses Download), is cached on this device, and from then on works offline.
   Your notes and questions never leave the computer. */
(function (TL) {
  const MODELS = [
    { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', name: 'Light', size: 'about 0.4 GB', note: 'Rough answers that can be wrong. Notes only, no tests. Runs on most laptops.' },
    { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', name: 'Smart', size: 'about 1 GB', note: 'Good notes, answers and tests, and steady on most laptops.', best: true },
    { id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', name: 'Smartest', size: 'about 2 GB', note: '', old: true }, // its licence is for research only, so it is no longer offered; devices that already have it keep it
  ];
  const KEY = 'termline.brain'; // which model this device has, kept apart from your study data
  const CHARS = 9000; // what fits in the brain's memory (4096 tokens) with room left for its answer
  const BASE = (document.currentScript && document.currentScript.src) || location.href; // brain-worker.js sits next to this file
  let lib = null, engine = null, worker = null, busy = false;
  const state = { phase: 'off', progress: 0, text: '', model: null, error: '' };
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(state); } catch (e) { /* a closed view */ } });

  const supported = () => typeof navigator !== 'undefined' && !!navigator.gpu;
  /* If loading the brain crashed the tab last time, choose the next smaller brain, so the app keeps working. */
  const CRASH = 'termline.brainLoading';
  // once: devices set to Smartest before it froze browsers move to Smart (Smartest stays in Settings for strong computers)
  try { if (!localStorage.getItem('termline.brainMoved') && /3B/.test(localStorage.getItem(KEY) || '')) { localStorage.setItem(KEY, 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'); TL.brainDowngraded = 'Smart'; } localStorage.setItem('termline.brainMoved', '1'); } catch (e) { /* storage blocked */ }
  (() => {
    let was = null; try { was = localStorage.getItem(CRASH); localStorage.removeItem(CRASH); } catch (e) { return; }
    const i = MODELS.findIndex(x => x.id === was);
    if (i > 0) { try { localStorage.setItem(KEY, MODELS[i - 1].id); } catch (e) { /* storage blocked */ } TL.brainDowngraded = MODELS[i - 1].name; }
  })();
  const chosen = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  // 'asleep' = downloaded but not in memory: it loads on the first question and sleeps again after a quiet spell.
  // Keeping a 1 to 2 GB model in memory all the time is what made the app crash on weaker computers.
  const ready = () => (state.phase === 'ready' && !!engine) || state.phase === 'asleep';
  let idle = 0;
  const nap = () => { clearTimeout(idle); idle = setTimeout(async () => { if (busy || !engine) return; const m = state.model; await unload(); Object.assign(state, { phase: 'asleep', model: m, text: 'Resting until you need it' }); emit(); }, 60e3); /* rest after one quiet minute: the graphics chip is free again */ };
  // the Light brain writes fine notes and answers but is too small to write reliable test questions
  const strong = () => ready() && state.model !== MODELS[0].id;
  async function libOnce() { if (!lib) lib = await import('../vendor/web-llm/index.js'); return lib; }

  async function load(id) {
    if (!supported()) throw new Error('This browser has no WebGPU. Use a recent Chrome or Edge on a laptop or desktop');
    const m = MODELS.find(x => x.id === id) || MODELS[1];
    if (engine && state.model === m.id) return;
    await unload();
    Object.assign(state, { phase: 'loading', progress: 0, text: 'Starting', model: m.id, error: '' }); emit();
    try { localStorage.setItem(CRASH, m.id); } catch (e) { /* storage blocked */ } // cleared once it starts; still there next time means it crashed the tab
    // ask the browser to keep the brain: without this it may clear part of it when space runs low
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* best effort */ }
    try {
      const W = await libOnce();
      worker = new Worker(new URL('brain-worker.js', BASE), { type: 'module' });
      // a download can stall on a weak connection: give up after 45 s with no progress, keeping the finished pieces
      let last = Date.now(), lastP = -1, stallTimer = null;
      const stalled = new Promise((_, reject) => { stallTimer = setInterval(() => { if (Date.now() - last > 45000) reject(new Error('stalled')); }, 5000); });
      const made = W.CreateWebWorkerMLCEngine(worker, m.id, {
        initProgressCallback: (r) => { if ((r.progress || 0) !== lastP) { lastP = r.progress || 0; last = Date.now(); } state.progress = r.progress || 0; state.text = r.text || ''; emit(); },
      }, { context_window_size: 4096 }); // half the memory of 8192: weaker graphics chips no longer run out and crash the tab
      try { engine = await Promise.race([made, stalled]); } finally { clearInterval(stallTimer); }
      try { localStorage.setItem(KEY, m.id); } catch (e) { /* still works this session */ }
      load.tries = 0;
      try { localStorage.removeItem(CRASH); } catch (e) { /* storage blocked */ }
      Object.assign(state, { phase: 'ready', progress: 1, text: m.name + ' brain is ready' }); emit();
    } catch (e) {
      await unload();
      // a stalled download picks up where it stopped (finished pieces are cached), a few times on its own
      if (/stalled/.test(e.message) && (load.tries = (load.tries || 0) + 1) <= 6) { state.text = 'The connection hiccuped. Picking up where it stopped'; emit(); return load(id); }
      load.tries = 0;
      Object.assign(state, { phase: 'error', error: /fetch|network|stalled/i.test(e.message) ? 'The download stalled. Tap your brain size again: the parts already downloaded are kept' : String(e.message || e).slice(0, 200) }); emit();
      throw e;
    }
  }
  async function unload() {
    try { if (engine) await engine.unload(); } catch (e) { /* already gone */ }
    if (worker) worker.terminate();
    engine = null; worker = null;
    if (state.phase !== 'error') Object.assign(state, { phase: 'off', progress: 0, text: '' });
  }
  /* Deletes the downloaded model from this device. */
  async function remove() {
    const id = state.model || chosen();
    await unload();
    try { const W = await libOnce(); if (id) await W.deleteModelAllInfoInCache(id); } catch (e) { /* nothing cached */ }
    try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
    Object.assign(state, { phase: 'off', model: null, error: '' }); emit();
  }
  /* On start-up, wake a brain that is already downloaded. Never downloads by itself. */
  async function wake() {
    const id = chosen(); if (!id || !supported()) return;
    try {
      const W = await libOnce();
      if (await W.hasModelInCache(id)) { Object.assign(state, { phase: 'asleep', model: id, text: 'Resting until you need it' }); emit(); }
      else { Object.assign(state, { phase: 'error', model: null, error: 'Part of the study brain was cleared by the browser. Tap your brain size again to fix it (only the missing part downloads)' }); emit(); }
    } catch (e) { /* stays off; the student can retry */ }
  }

  async function ask(system, user, opts) {
    if (!ready()) throw new Error('The study brain is not on');
    if (state.phase === 'asleep') await load(state.model); // wake it just for this question
    if (busy) throw new Error('The study brain is still thinking about the last question');
    busy = true;
    try {
      const text = String(user).length > CHARS ? String(user).slice(0, CHARS) + '\n[...]' : String(user);
      const req = {
        messages: [{ role: 'system', content: system }, { role: 'user', content: text }],
        temperature: opts.temperature == null ? 0.3 : opts.temperature,
        max_tokens: Math.min(1500, opts.maxTokens || 900),
      };
      // (JSON mode is left off: this WebLLM build fails to start it; the prompt asks for JSON instead)
      if (opts.onText) { // word by word: the student reads along instead of watching a loading bar
        const chunks = await engine.chat.completions.create(Object.assign({ stream: true }, req));
        let out = '', last = 0;
        const show = () => { try { opts.onText(out); } catch (e) { /* the page that asked is gone */ } };
        for await (const c of chunks) {
          out += (c.choices && c.choices[0] && c.choices[0].delta && c.choices[0].delta.content) || '';
          const t = performance.now(); if (t - last > 70) { last = t; show(); } // about 14 updates a second is smooth to read and cheap to draw
        }
        show(); return out;
      }
      const res = await engine.chat.completions.create(req);
      return (res.choices && res.choices[0] && res.choices[0].message && res.choices[0].message.content) || '';
    } catch (e) { throw e instanceof Error ? e : new Error(String(e && e.message || e)); }
    finally { busy = false; nap(); }
  }
  /* Stop writing: what is on the page so far is kept as the answer. */
  function stop() { try { if (busy && engine) engine.interruptGenerate(); } catch (e) { /* already finished */ } }
  const on = (f) => { subs.add(f); return () => subs.delete(f); };

  TL.brain = { strong, MODELS, supported, chosen, ready, load, remove, wake, ask, stop, on, state };
  if (document.readyState === 'complete') setTimeout(wake, 800); else addEventListener('load', () => setTimeout(wake, 800));
})(window.TL = window.TL || {});
