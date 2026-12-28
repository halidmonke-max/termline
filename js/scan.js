/* Scan: turn a photo of notes, a worksheet or a textbook page into text, offline.
   Tesseract (vendor/tesseract, Apache 2.0) runs in a worker from this folder; nothing is uploaded.
   The photo is cleaned first (size, greyscale, contrast) because that matters more than anything else
   for phone pictures. With a Claude key the student can ask Claude to read a messy page instead. */
(function (TL) {
  const BASE = 'vendor/tesseract/';
  let libP = null, workerP = null;

  function loadLib() {
    if (window.Tesseract) return Promise.resolve();
    return libP = libP || new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = BASE + 'tesseract.min.js';
      s.onload = res; s.onerror = () => { libP = null; rej(new Error('The text reader did not load')); };
      document.head.appendChild(s);
    });
  }
  async function worker(onProgress) {
    await loadLib();
    workerP = workerP || window.Tesseract.createWorker('eng', 1, {
      workerPath: BASE + 'worker.min.js', corePath: BASE, langPath: BASE, gzip: true, workerBlobURL: false, cacheMethod: 'none',
      logger: (m) => { if (current && m.progress != null) current(m.status, m.progress); },
    }).catch(e => { workerP = null; throw e; });
    current = onProgress;
    return workerP;
  }
  let current = null;

  /* Downscale, greyscale and stretch contrast: phone photos are big, dim and tinted. */
  async function prepare(blob) {
    const bmp = await createImageBitmap(blob);
    const max = 2200, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    let lo = 255, hi = 0;
    const lum = new Uint8ClampedArray(w * h);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) { const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0; lum[p] = v; }
    const hist = new Uint32Array(256); lum.forEach(v => hist[v]++);
    let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > lum.length * 0.02) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > lum.length * 0.02) { hi = v; break; } }
    const span = Math.max(30, hi - lo);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) { const v = Math.max(0, Math.min(255, (lum[p] - lo) * 255 / span)); d[i] = d[i + 1] = d[i + 2] = v; }
    g.putImageData(img, 0, 0);
    return c;
  }

  /* Returns {text, confidence 0..100}. onProgress(label, 0..1). */
  async function ocr(blob, onProgress) {
    const say = onProgress || (() => {});
    say('Getting the page ready', 0.05);
    const canvas = await prepare(blob);
    say('Loading the text reader', 0.15);
    const w = await worker((status, p) => say(/recogn/.test(status) ? 'Reading the page' : 'Loading the text reader', /recogn/.test(status) ? 0.3 + p * 0.7 : 0.15 + p * 0.15));
    const r = await w.recognize(canvas);
    const text = String(r.data.text || '').replace(/[ \t]+/g, ' ').replace(/(\w)-\n(\w)/g, '$1$2').replace(/\n{3,}/g, '\n\n').trim();
    return { text, confidence: Math.round(r.data.confidence || 0) };
  }

  async function viaClaude(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const type = /png|webp|gif/.test(blob.type) ? blob.type : 'image/jpeg';
    return TL.ai.ask('Transcribe all readable text in this photo of study material, in reading order. Describe diagrams in one plain sentence each, marked [Figure]. No commentary.',
      [{ type: 'image', source: { type: 'base64', media_type: type, data: btoa(s) } }, { type: 'text', text: 'Transcribe this.' }], { maxTokens: 8000 });
  }

  /* ---------- The scan sheet: camera or photo, a live progress line, editable result ---------- */
  function open(opts) {
    opts = opts || {};
    const esc = TL.esc;
    const dlg = document.createElement('dialog'); dlg.className = 'scanSheet';
    dlg.innerHTML = '<form method="dialog" class="scanHead"><h2>Scan a page</h2><button class="icon ghost" aria-label="Close">' + TL.icon('x') + '</button></form>' +
      '<div class="scanBody"><div class="scanView"><video playsinline muted hidden></video><img alt="" hidden><div class="scanEmpty">' + TL.icon('camera') +
      '<p>Take a photo of your notes, a worksheet or a textbook page. Hold it flat, fill the frame, good light.</p></div><i class="scanLine" hidden></i></div>' +
      '<div class="row scanBtns"><button type="button" class="sig" data-a="cam">' + TL.icon('camera') + 'Use camera</button><button type="button" class="pri" data-a="snap" hidden>Take photo</button>' +
      '<label class="btn">Choose a photo<input type="file" accept="image/*" capture="environment" class="sr"></label></div>' +
      '<p class="sm t2 scanStatus" aria-live="polite"></p><div class="progress" hidden><i style="transform:scaleX(0)"></i></div>' +
      '<div class="scanResult" hidden><label class="f">What the page says. Fix anything it misread.<textarea rows="8"></textarea></label>' +
      '<label class="f">Title<input name="t" maxlength="80"></label>' +
      '<div class="row"><button type="button" class="sig" data-a="use">' + esc(opts.useLabel || 'Save to Notes') + '</button>' +
      (TL.ai.sees() ? '<button type="button" data-a="claude">Ask Claude to read it</button>' : '') + '</div></div></div>';
    document.body.appendChild(dlg);
    const $ = (s) => dlg.querySelector(s), video = $('video'), img = $('img'), status = $('.scanStatus'), bar = $('.progress');
    let stream = null, photo = null;
    const stop = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
    dlg.addEventListener('close', () => { stop(); if (img.src) URL.revokeObjectURL(img.src); dlg.remove(); });
    const progress = (label, p) => { status.textContent = label; bar.hidden = false; bar.firstChild.style.transform = 'scaleX(' + p + ')'; };
    async function read(blob) {
      photo = blob; stop(); video.hidden = true; $('[data-a=snap]').hidden = true;
      img.src = URL.createObjectURL(blob); img.hidden = false; $('.scanEmpty').hidden = true; $('.scanLine').hidden = false;
      try {
        const r = await ocr(blob, progress);
        $('.scanLine').hidden = true; bar.hidden = true;
        if (!r.text) { status.textContent = 'No text found. Try a closer, brighter photo' + (TL.ai.sees() ? ', or ask Claude to read it.' : '.'); }
        else status.textContent = 'Read with ' + r.confidence + '% confidence.' + (r.confidence < 60 ? ' Check the text below; handwriting is hard to read offline.' : '');
        $('.scanResult').hidden = false; $('textarea').value = r.text;
        $('[name=t]').value = 'Scan, ' + TL.fmtDate(Date.now(), { day: 'numeric', month: 'short' }) + ' ' + TL.fmtTime(Date.now());
      } catch (e) { $('.scanLine').hidden = true; bar.hidden = true; status.textContent = 'Could not read it: ' + e.message; }
    }
    $('[data-a=cam]').addEventListener('click', async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
        video.srcObject = stream; video.hidden = false; img.hidden = true; $('.scanEmpty').hidden = true; await video.play();
        $('[data-a=snap]').hidden = false; status.textContent = 'Line the page up, then take the photo.';
      } catch (e) { status.textContent = 'The camera is not available here. Choose a photo instead.'; }
    });
    $('[data-a=snap]').addEventListener('click', () => {
      const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0); c.toBlob(b => b && read(b), 'image/jpeg', 0.92);
    });
    $('input[type=file]').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) read(f); });
    const cl = $('[data-a=claude]');
    if (cl) cl.addEventListener('click', async () => {
      if (!photo) return; cl.disabled = true; status.textContent = 'Claude is reading the page';
      try { $('textarea').value = await viaClaude(photo); status.textContent = 'Read by Claude.'; } catch (e) { status.textContent = e.message; }
      cl.disabled = false;
    });
    $('[data-a=use]').addEventListener('click', () => {
      const text = $('textarea').value.trim(); if (!text) { status.textContent = 'There is no text to save yet.'; return; }
      const src = { id: TL.uid(), title: ($('[name=t]').value.trim() || 'Scan').slice(0, 80), text, added: Date.now(), kind: 'image', file: null, subjectId: opts.subjectId || null };
      TL.S.sources.push(src); TL.save(); dlg.close();
      TL.toast('Saved ' + src.title + ' to Notes');
      if (opts.onSaved) opts.onSaved(src);
    });
    dlg.showModal();
  }

  TL.scan = { ocr, open, prepare };
})(window.TL = window.TL || {});
