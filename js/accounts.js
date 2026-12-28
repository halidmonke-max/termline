/* Accounts on this device. Each account keeps its own save (see KEY in core.js), its own Kapi and train.
   A "Who's studying?" page opens when there is more than one account or the account has a PIN.
   The PIN is a light lock for a shared family computer: it is stored only as a hash, on this device.
   There is no server, so accounts do not sync between devices (use Download backup for that). */
(function (TL) {
  const REG = 'termline.accounts', WHO = 'termline.who', IN = 'termline.in';
  const ANIMALS = [['capy', 'Capybara'], ['cat', 'Cat'], ['bunny', 'Bunny'], ['frog', 'Frog'], ['panda', 'Panda'], ['duck', 'Duck']];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  const list = () => { try { const a = JSON.parse(get(REG) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.id) : []; } catch (e) { return []; } };
  const save = (a) => set(REG, JSON.stringify(a.slice(0, 12)));
  const current = () => get(WHO) || 'main';
  const face = (sp) => 'img/kapi/f/' + (sp === 'capy' || !sp ? 'idle' : sp + '_idle') + '_01.png';
  const okMail = (m) => /^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/i.test(m) && m.length <= 120;
  /* Accounts made before emails were asked for add one the first time they open. */
  function mailView(x) {
    slot().innerHTML = '<div class="gateCard"><h1>One more thing, ' + esc(x.name) + '</h1><p class="t2">Accounts now need an email. It names you on the world board and is never shown to anyone.</p>' +
      '<form id="mailForm" class="gateForm"><label class="f" for="mIn">Email</label><input id="mIn" type="email" required maxlength="120" autocomplete="email" placeholder="you@example.com">' +
      '<div class="row"><button type="button" class="ghost" id="mBack">Back</button><button class="sig grow">Continue</button></div></form></div>';
    box.querySelector('#mBack').addEventListener('click', () => open('pick'));
    box.querySelector('#mailForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const m = box.querySelector('#mIn').value.trim().toLowerCase(), a = migrate();
      if (!okMail(m)) { TL.toast && TL.toast('Type a whole email, like sam@example.com'); return; }
      if (a.some(y => y.id !== x.id && y.email === m)) { TL.toast && TL.toast('Another account here already uses that email'); return; }
      const me = a.find(y => y.id === x.id); me.email = m; save(a);
      if (me.pin) pinView(me); else login(me.id);
    });
    box.querySelector('#mIn').focus();
  }
  async function hash(pin, id) {
    const data = new TextEncoder().encode('termline:' + id + ':' + pin);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const esc = (s) => TL.esc ? TL.esc(s) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* First run: an existing save becomes the first account, so nobody loses anything. */
  function migrate() {
    const a = list(); if (a.length) return a;
    let name = '', has = false;
    try { const s = JSON.parse(get('termline.v1') || 'null'); has = !!(s && s.sessions && s.sessions.length); name = s && s.profile && s.profile.name; } catch (e) { /* no save yet */ }
    if (!has) return a;
    const first = [{ id: 'main', name: (name && name !== 'Rider' ? name : 'Me').slice(0, 24), animal: 'capy', pin: null, created: Date.now() }];
    save(first); return first;
  }
  function needsGate() {
    const a = migrate(), me = a.find(x => x.id === current());
    if (!a.length) return true; // a brand new device: make the first account
    if (me && !me.email) return true; // older accounts add an email once
    if (sessionStorage.getItem(IN) === current() && me) return false;
    return a.length > 1 || !me || !!(me && me.pin);
  }

  let box = null;
  const slot = () => box.querySelector('.gateSlot');
  /* Behind the log in card: the night carriage at its station, a still picture. */
  function scene() {
    const day = getComputedStyle(document.documentElement).colorScheme === 'light';
    try {
      return '<div class="gateScene" aria-hidden="true"><div class="carriage iso st-idle">' + TL.iso.backdrop('night', { day, station: 'Termline' }) +
        TL.iso.room({ place: 'night', decor: ['rug', 'floorlamp', 'shelf', 'pothos', 'lights', 'beanbag', 'poster'], layout: {} }, { skin: 'classic', desk: ['notebook', 'lamp', 'tea'], still: true }, 'idle') + '</div></div>';
    } catch (e) { return ''; } // the card works without its picture
  }
  function lightScene(b) { const c = b.querySelector('.gateScene .carriage'); if (c && TL.windowScene) TL.windowScene.setPhase(c, getComputedStyle(document.documentElement).colorScheme === 'light' ? 'day' : 0.12); }
  TL.gateScene = { html: scene, light: lightScene };
  function close() { if (box) { box.classList.add('out'); const b = box; setTimeout(() => b.remove(), 260); box = null; } }
  function login(id) {
    try { sessionStorage.setItem(IN, id); } catch (e) { /* private mode */ }
    if (id !== current()) { set(WHO, id); location.hash = '#home'; location.reload(); return; }
    close();
  }
  function open(view) {
    const a = migrate();
    if (!box) { box = document.createElement('div'); box.className = 'gate'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Log in to Termline'); box.innerHTML = scene() + '<div class="gateSlot"></div>'; document.body.appendChild(box); lightScene(box); }
    view = view || (a.length ? 'pick' : 'new');
    if (view === 'pick') {
      slot().innerHTML = '<div class="gateCard"><h1>Who\'s studying?</h1><p class="t2">Each account has its own Kapi, train and notes on this device.</p>' +
        '<div class="gateList">' + a.map((x, i) => '<button class="gateWho" data-who="' + esc(x.id) + '" style="--i:' + i + '"><img src="' + face(x.animal) + '" alt=""><b>' + esc(x.name) + '</b>' + (x.pin ? '<small>' + (TL.icon ? TL.icon('key') : '') + 'PIN</small>' : '') + '</button>').join('') +
        '<button class="gateWho add" id="gateNew" style="--i:' + a.length + '"><span>+</span><b>New account</b></button></div></div>';
      box.querySelectorAll('[data-who]').forEach(b => b.addEventListener('click', () => {
        const x = a.find(y => y.id === b.dataset.who); if (!x) return;
        if (!x.email) mailView(x); else if (x.pin) pinView(x); else login(x.id);
      }));
      box.querySelector('#gateNew').addEventListener('click', () => open('new'));
    } else {
      let animal = 'capy';
      slot().innerHTML = '<div class="gateCard"><h1>' + (a.length ? 'New account' : 'Welcome to Termline') + '</h1><p class="t2">Pick a name and a study buddy. Your email names you on the world board, and is never shown to anyone.</p>' +
        '<form id="gateForm" class="gateForm"><label class="f" for="gName">Your name</label><input id="gName" maxlength="24" required autocomplete="nickname" placeholder="Sam">' +
        '<label class="f" for="gMail">Email</label><input id="gMail" type="email" required maxlength="120" autocomplete="email" placeholder="you@example.com">' +
        '<span class="f">Your study buddy</span><div class="gateAnimals" role="group" aria-label="Study buddy">' + ANIMALS.map(([k, n], i) => '<button type="button" data-an="' + k + '" aria-pressed="' + (i === 0) + '" style="--i:' + i + '"><img src="' + face(k) + '" alt=""><small>' + n + '</small></button>').join('') + '</div>' +
        '<details class="gatePin"><summary>Add a PIN, if you share this computer</summary><input id="gPin" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="4 numbers" aria-label="PIN, 4 numbers">' +
        '<p class="xs mut">It keeps accounts apart. It is not a password: anyone using this computer could still read the files.</p></details>' +
        '<div class="row">' + (a.length ? '<button type="button" class="ghost" id="gateBack">Back</button>' : '') + '<button class="sig grow">Start studying</button></div></form></div>';
      box.querySelectorAll('[data-an]').forEach(b => b.addEventListener('click', () => { animal = b.dataset.an; box.querySelectorAll('[data-an]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
      const back = box.querySelector('#gateBack'); if (back) back.addEventListener('click', () => open('pick'));
      box.querySelector('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = box.querySelector('#gName').value.trim().slice(0, 24) || 'Me', pin = box.querySelector('#gPin').value.trim();
        if (pin && !/^\d{4}$/.test(pin)) { TL.toast && TL.toast('A PIN is 4 numbers'); return; }
        const email = box.querySelector('#gMail').value.trim().toLowerCase();
        if (!okMail(email)) { TL.toast && TL.toast('Type a whole email, like sam@example.com'); return; }
        if (a.some(x => x.email === email)) { TL.toast && TL.toast('An account here already uses that email'); return; }
        const id = a.length ? 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : 'main';
        a.push({ id, name, email, animal, pin: pin ? await hash(pin, id) : null, created: Date.now() }); save(a);
        set('termline.newname.' + id, name); set('termline.tut.' + id, 'todo');
        login(id);
        if (id === current()) welcomeHere(id);
      });
      box.querySelector('#gName').focus();
    }
  }
  function pinView(x) {
    slot().innerHTML = '<div class="gateCard"><img class="gateFace" src="' + face(x.animal) + '" alt=""><h1>Hi, ' + esc(x.name) + '</h1>' +
      '<form id="pinForm" class="gateForm"><label class="f" for="pinIn">Your PIN</label><input id="pinIn" inputmode="numeric" maxlength="4" autocomplete="off" required>' +
      '<p class="sm" id="pinErr" style="color:var(--bad);min-height:1.4em"></p><div class="row"><button type="button" class="ghost" id="pinBack">Back</button><button class="sig grow">Log in</button></div></form></div>';
    box.querySelector('#pinBack').addEventListener('click', () => open('pick'));
    box.querySelector('#pinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await hash(box.querySelector('#pinIn').value.trim(), x.id) === x.pin) login(x.id);
      else { box.querySelector('#pinErr').textContent = 'That PIN is not right. Try again'; const f = box.querySelector('.gateCard'); f.classList.remove('shakeIt'); void f.offsetWidth; f.classList.add('shakeIt'); }
    });
    box.querySelector('#pinIn').focus();
  }
  /* A brand new account on the save that is already open: name it and start the tour. */
  function welcomeHere(id) {
    const n = get('termline.newname.' + id);
    if (n && TL.S && TL.S.profile) { TL.S.profile.name = n; TL.save(); set('termline.newname.' + id, null); }
    if (TL.tutorial) setTimeout(() => TL.tutorial.maybe(), 400);
  }
  function signOut() { try { sessionStorage.removeItem(IN); } catch (e) { /* private mode */ } open('pick'); }
  const me = () => list().find(x => x.id === current()) || null;

  TL.accounts = { animal: () => { const me = migrate().find(x => x.id === current()); return (me && me.animal) || 'capy'; }, email: () => { const me = migrate().find(x => x.id === current()); return (me && me.email) || ''; }, list, current, me, open, signOut };
  // on start: name a just-made account, then show the log in page when needed, else maybe the tour
  setTimeout(() => welcomeHere(current()), 300); // after the save has loaded, or the name is overwritten
  if (needsGate()) open(); else if (TL.tutorial) setTimeout(() => TL.tutorial.maybe(), 600);
})(window.TL = window.TL || {});
