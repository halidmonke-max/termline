/* Study together: the first page of the Friends tab. Outside a carriage it offers two doors: a private carriage with
   friends (a code or a link) and the open carriage, which runs to a timetable. Inside, every rider's animal sits in one
   shared carriage, reading while they ride, and the timers run as one. The live part is js/together.js. */
(function (TL) {
  const esc = TL.esc, T = TL.together, MIN = 6e4;
  /* Where riders sit on the floor of the shared carriage (c, r), spread so nobody hides anybody. */
  const SEATS = [[4.2, 1.95], [5.6, 4.6], [6.7, 1.95], [3, 4.6], [8.1, 4.6], [1.7, 1.95], [9.3, 1.95], [10.4, 4.6], [.7, 4.5]];
  const DECOR = ['rug', 'moonrug', 'sofa', 'shelf', 'trolley', 'monstera', 'map', 'clock', 'frames', 'lights', 'bunting'], LAY = { sofa: 'backRight', shelf: 'frontLeft', trolley: 'backEnd', monstera: 'corner' };
  const IC = {
    wave: '<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500V4.800a1.500 1.500 0 0 1 3 0V11M13 10.800V6a1.500 1.500 0 0 1 3 0v7.500c0 4-2 7-5.500 7-3 0-4.500-1.500-6-4.500l-1.500-3a1.400 1.400 0 0 1 2.400-1.400L7 13.500M19 4.500c1 .8 1.700 2 1.900 3.300"/>',
    nice: '<path d="M12 3.500l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>', go: '<path d="M13 3L5 13.500h6L10 21l8-10.500h-6z"/>',
    tea: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.500h1.500a2.250 2.250 0 0 1 0 4.500H16M8.500 3c-1 1.200 1 1.800 0 3M12.500 3c-1 1.200 1 1.800 0 3"/>',
    choo: '<path d="M4 17V11h8V6h7v11zM6 11V7.500h3V11M14.500 9h2"/><circle cx="7.500" cy="18.500" r="1.800"/><circle cx="15.500" cy="18.500" r="1.800"/>',
  };
  const ico = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
  let err = '', len = 25, unsub = null, tick = 0, bye = false;

  const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const hour = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const doing = (p) => (p.st === 'away' ? 'Dozed off' : p.st === 'rest' ? 'Resting' : p.until > Date.now() ? 'Riding, ' + Math.max(1, Math.ceil((p.until - Date.now()) / MIN)) + ' min left' : 'Riding');
  function animal(p, pose) { const K = TL.kapiArt; return K.sprite(p.look, p.a === 'capy' ? TL.capy.SKINS[p.look.skin] || TL.capy.SKINS.classic : K.SPECIES[p.a], pose || 'front'); }
  const face = (p, cls) => '<svg class="' + (cls || 'rkAva') + '" viewBox="-82 -150 164 164" aria-hidden="true">' + animal(p) + '</svg>';
  const BOOK = '<g class="mBook" stroke="#2b1a12" stroke-width="4" stroke-linejoin="round"><path d="M0-6C-12-14-34-15-48-9V-45C-34-51-12-50 0-41C12-50 34-51 48-45V-9C34-15 12-14 0-6Z" fill="#c0443a"/><path d="M0-12C-11-19-29-20-42-15V-46C-29-51-11-49 0-41C11-49 29-51 42-46V-15C29-20 11-19 0-12Z" fill="#fff6e2" stroke-width="3"/><path d="M0-41V-12M-33-38q12-2 24 3M-33-29q12-2 24 3M33-38q-12-2-24 3M33-29q-12-2-24 3" fill="none" stroke-width="2.4" opacity=".55"/></g>';
  const CUP = '<g stroke="#2b1a12" stroke-width="4" stroke-linejoin="round"><path d="M-13-34h26v12q0 13-13 13t-13-13z" fill="#7fb0c4"/><path d="M13-30q11 0 9 8t-11 6" fill="none"/></g>';
  const ZZZ = '<g class="mZzz" font-family="Corben, Georgia, serif" font-weight="700" fill="#fff4dd" stroke="#2b1a12" stroke-width="5" paint-order="stroke"><text x="38" y="-78" font-size="34">z</text><text x="58" y="-104" font-size="26">z</text></g>';
  const art = (p) => '<svg viewBox="-82 -150 164 164" aria-hidden="true">' + animal(p, p.st === 'away' ? 'sleep' : 'front') + (p.st === 'ride' ? BOOK : p.st === 'rest' ? CUP : ZZZ) + '</svg>';

  /* ---------- Your place on the world board, wherever it helps (Home, and the two doors) ---------- */
  let board = null, boardAt = 0, meId = '';
  async function standing(host) {
    if (!host) return; const paint = () => { if (!host.isConnected) return; const p = place(); host.innerHTML = host.id === 'tgStand' && !(p && p.all.length > 1) ? '' : standHTML(); }; // this page is the invitation already
    if (board && Date.now() - boardAt < 5 * MIN) { paint(); return; }
    if (!TL.world || !TL.world.on() || !navigator.onLine || !(TL.accounts && TL.accounts.email())) { paint(); return; }
    paint(); try { meId = await TL.world.myId(); board = await TL.world.top(100); boardAt = Date.now(); } catch (e) { board = null; } paint();
  }
  function place() { // your row by today's own numbers, so a ride counts before the board hears of it
    if (!board) return null; const rows = board.filter(r => r.id !== meId).map(r => ({ name: String(r.name || 'Rider').slice(0, 24), a: r.animal, week: +r.week_min || 0 }));
    const me = { me: true, name: TL.S.profile.name, a: (TL.accounts && TL.accounts.animal()) || 'capy', week: Math.round(TL.weekMinutes()) }, all = rows.concat(me).sort((x, y) => y.week - x.week || (x.me ? -1 : 0)), i = all.indexOf(me);
    return { all, i, me, up: all[i - 1] || null };
  }
  const bust = (r) => face(T.clean('x', { a: r.a }), 'standAva');
  function standHTML() {
    const p = place(); let text = '', faces = '';
    if (!p || p.all.length < 2) { faces = ['bunny', 'capy', 'frog'].map(a => bust({ a })).join(''); text = '<b>Studying is easier with company</b><small>Share a carriage with friends, or sit with other riders in the open one.</small>'; }
    else {
      const n = p.i + 1; faces = p.all.slice(0, 3).map(bust).join('');
      text = p.me.week < 1 ? '<b>' + (p.all.length - 1) + ' rider' + (p.all.length === 2 ? ' is' : 's are') + ' on this week\'s board</b><small>One ride puts you on it too.</small>'
        : '<b>You are number ' + n + ' of ' + p.all.length + ' this week</b><small>' + (p.up ? TL.fmtMin(Math.max(1, p.up.week - p.me.week + 1)) + ' more and you pass ' + esc(p.up.name) + '.' : 'Top of the board. ' + (p.all[1] ? esc(p.all[1].name) + ' is ' + TL.fmtMin(Math.max(1, p.me.week - p.all[1].week)) + ' behind.' : '')) + '</small>';
    }
    return '<span class="standFaces" aria-hidden="true">' + faces + '</span><span class="standText">' + text + '</span>';
  }

  /* ---------- Two doors ---------- */
  function doorsHTML() {
    const t = T.timetable(Date.now());
    return (T.why || err ? '<p class="tgErr" role="alert">' + esc(err || T.why) + '</p>' : '') +
      '<div class="doorsGrid"><section class="door"><div class="doorPic" aria-hidden="true">' + ['cat', 'capy', 'duck'].map(a => face(T.clean('x', { a }), 'doorAni')).join('') + '</div>' +
      '<h2>Ride with friends</h2><p>A private carriage for up to eight. One person starts the timer and it starts for everyone.</p>' +
      '<label class="f" for="tgName">Your friends see you as</label><input id="tgName" maxlength="24" autocomplete="nickname" value="' + esc(TL.S.profile.name) + '">' +
      '<button class="sig big" id="tgNew">Open a carriage</button>' +
      '<form id="tgJoin" class="tgJoin"><label class="f" for="tgCode">Got a code or a link?</label><div class="row"><input id="tgCode" class="grow" placeholder="ABC234" autocomplete="off" autocapitalize="characters" spellcheck="false"><button>Join</button></div></form></section>' +
      '<section class="door"><div class="doorBoard" role="timer" aria-label="Open carriage timetable"><span id="odWhat">' + (t.ride ? 'Riding now' : 'At the platform') + '</span><b class="num" id="odLeft">' + clock(t.left) + '</b><small id="odNext">' + (t.ride ? 'then a 5 minute rest' : 'until the next train') + '</small></div>' +
      '<h2>The open carriage</h2><p>Sit with other riders, wherever they are. Trains leave every half hour: 25 minutes of studying, then 5 of rest.</p>' +
      '<p class="t2">Nobody can type to anyone. Others see your animal and a nickname, never your name.</p><button class="big" id="tgOpen">Step in</button></section></div>' +
      '<div class="stand" id="tgStand"></div>';
  }
  function invitedHTML(code) {
    return '<section class="door invited"><div class="doorPic" aria-hidden="true">' + ['bunny', 'capy', 'panda'].map(a => face(T.clean('x', { a }), 'doorAni')).join('') + '</div><h2>A friend saved you a seat</h2><p>Carriage <b class="codeWord">' + esc(code) + '</b>. The others will see your name and your animal, whether you are studying, and how long you studied today.</p>' +
      '<label class="f" for="tgName">Your friends see you as</label><input id="tgName" maxlength="24" autocomplete="nickname" value="' + esc(TL.S.profile.name) + '"><div class="row"><button class="sig big" id="tgYes">Get on</button><a class="btn ghost big" href="#together">Not now</a></div></section>';
  }

  /* ---------- Inside the carriage ---------- */
  function insideHTML() {
    const R = T.room;
    const day = getComputedStyle(document.documentElement).colorScheme === 'light', car = { place: R.open ? 'sky' : 'library', decor: DECOR, layout: Object.fromEntries(Object.entries(LAY).map(([k, s]) => [k, { c: 0, r: 0, s }])), empty: true, style: {} };
    return '<div class="tgGrid"><div><div class="carriage iso tgScene" id="tgScene" role="img" aria-label="The shared carriage">' + TL.iso.backdrop(car.place, { day, station: R.open ? 'Everywhere' : 'Friends' }) + TL.iso.room(car, { still: true, desk: ['books', 'lamp', 'tea', 'train'] }, 'idle') + '<div class="mates" id="mates"></div></div>' +
      '<div class="cheers" role="group" aria-label="Send a cheer">' + Object.keys(T.CHEERS).map(k => '<button data-cheer="' + k + '">' + ico(k) + '<span>' + T.CHEERS[k] + '</span></button>').join('') + '</div></div>' +
      '<div class="tgSide"><section class="panel" id="tgRide" aria-live="polite"></section><section class="panel"><div class="panelH"><h3 id="tgCount"></h3>' + (R.open ? '' : '<button class="sm" id="tgInvite">' + TL.icon('copy') + 'Invite</button>') + '</div><ol class="riders" id="riders"></ol></section>' +
      '<button class="ghost" id="tgLeave">Get off the carriage</button></div></div>';
  }
  function rideHTML() {
    const r = TL.S.running, R = T.room, t = T.timetable(Date.now()), on = T.onNow(), s = T.start;
    if (s) return '<span class="tgLbl">' + (s.who ? esc(s.who) + ' starts a ride' : 'Starting for everyone') + '</span><b class="tgClock num" data-tg="start">' + clock(s.at - Date.now()) + '</b><p class="t2">' + s.len + ' minutes, all together.</p><button class="ghost" id="tgNot">Sit this one out</button>';
    if (r) return '<span class="tgLbl">' + (r.held ? 'Waiting at a signal' : 'You are riding') + '</span><b class="tgClock num" data-tg="run">' + TL.fmtClock(TL.logic.runClockMs(r, Date.now())) + '</b><p class="t2">' + (r.held ? 'You left the app, so this ride earns no stamps.' : r.mode === 'timer' ? 'Everyone keeps going until the bell.' : 'Ride as long as you like.') + '</p><button class="ghost" id="tgStop">Get off early</button>';
    if (R.open) return '<span class="tgLbl">' + (t.ride ? 'The train is riding' : 'Rest until the next train') + '</span><b class="tgClock num" data-tg="open">' + clock(t.left) + '</b><p class="t2">Next train leaves at ' + hour(t.next) + '.</p>' +
      (on ? '<button class="sig big" id="tgHop">Hop on now</button>' : T.saved ? '<button class="big" id="tgSeat" aria-pressed="true">' + TL.icon('check') + 'Seat saved</button>' : '<button class="sig big" id="tgSeat" aria-pressed="false">Save my seat</button>');
    return (on ? '<span class="tgLbl">' + esc(on.who) + ' is riding</span><b class="tgClock num" data-tg="on">' + clock(on.left * MIN) + '</b><button class="sig big" id="tgHop">Hop on</button>'
      : '<span class="tgLbl">Next ride</span><div class="seg" role="group" aria-label="How long">' + T.LENGTHS.map(n => '<button data-len="' + n + '" aria-pressed="' + (n === len) + '">' + n + ' min</button>').join('') + '</div><button class="sig big" id="tgGo">Start for everyone</button><p class="t2">Anyone on board can start it.</p>');
  }
  /* Moves only what changed, so nobody's animal blinks when someone else sits down. */
  function update(el) {
    const box = el.querySelector('#mates'); if (!box || !T.room) return;
    const all = T.people(), live = new Set(all.map(p => p.key));
    box.querySelectorAll('.mate').forEach(n => { if (!live.has(n.dataset.key) && !n.classList.contains('off')) { n.classList.add('off'); setTimeout(() => n.remove(), 260); } });
    all.forEach(p => {
      const seat = SEATS[p.seat % SEATS.length], q = TL.iso.iso(seat[0], seat[1]), sig = p.st + p.a + JSON.stringify(p.look); let n = [...box.children].find(x => x.dataset.key === p.key && !x.classList.contains('off'));
      if (!n) { n = document.createElement('div'); n.className = 'mate new'; n.dataset.key = p.key; n.innerHTML = '<div class="mateBody"></div><b class="mateTag"></b><span class="mateSay" aria-hidden="true"></span>'; n.style.left = ((q[0] + 156) / 474 * 100).toFixed(2) + '%'; n.style.top = ((q[1] + 142) / 402 * 100).toFixed(2) + '%'; n.style.zIndex = Math.round(q[1]) + 100; n.style.setProperty('--d', (-p.seat * .7) + 's'); box.appendChild(n); setTimeout(() => n.classList.remove('new'), 700); }
      if (n.dataset.sig !== sig) { n.dataset.sig = sig; n.querySelector('.mateBody').innerHTML = art(p); n.classList.toggle('riding', p.st === 'ride'); }
      const tag = n.querySelector('.mateTag'); tag.textContent = p.me ? 'You' : p.name; n.classList.toggle('me', !!p.me);
    });
    const list = all.slice().sort((x, y) => y.today - x.today), sum = all.reduce((a, p) => a + p.today, 0);
    el.querySelector('#tgCount').textContent = T.status !== 'on' ? 'Finding the carriage' : all.length === 1 ? 'Just you so far' : all.length + ' riders';
    el.querySelector('#riders').innerHTML = list.map((p, i) => '<li class="' + (p.me ? 'me' : '') + '"><span class="pos num">' + (i + 1) + '</span>' + face(p) + '<span class="who"><b>' + esc(p.name) + (p.me ? ' <small>you</small>' : '') + '</b><small class="' + (p.st === 'ride' ? 'live' : '') + '">' + doing(p) + '</small></span><b class="v num">' + TL.fmtMin(p.today) + '</b></li>').join('') +
      (all.length === 1 && !T.room.open ? '<li class="riderHint">Send the code <b class="codeWord">' + esc(T.room.code) + '</b> to your friends and they sit down here.</li>' : all.length > 1 ? '<li class="riderHint">' + TL.fmtMin(sum) + ' of studying today, all together.</li>' : '<li class="riderHint">Others sit down here when they step in.</li>');
    const st = el.querySelector('#tgStatus'); if (st) { st.textContent = T.status === 'on' ? '' : T.status === 'lost' ? 'The line dropped. Kapi is trying again, and your timer keeps going.' : 'Coupling the carriage...'; st.hidden = T.status === 'on'; }
    el.querySelectorAll('[data-cheer]').forEach(b => { b.disabled = T.status !== 'on'; });
  }
  function ridePanel(el) { const b = el.querySelector('#tgRide'); if (b) b.innerHTML = rideHTML(); }
  function shout(el, d) { const n = [...el.querySelectorAll('.mate')].find(x => x.dataset.key === d.from.key); if (!n) return; const s = n.querySelector('.mateSay'); s.innerHTML = ico(d.k) + esc(T.CHEERS[d.k]); n.classList.remove('say'); void n.offsetWidth; n.classList.add('say'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('say'), 2800); }

  async function invite() {
    const url = T.link(), text = 'Come study with me on Termline. Carriage ' + T.room.code;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Termline', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + '\n' + url); TL.toast('Invite copied. Send it to your friends'); } catch (e) { prompt('Copy this and send it to your friends', url); }
  }

  function render(el) {
    const asked = T.readCode((location.hash.split('/')[1] || '')), R = T.room, ask = asked && !(R && R.code === asked);
    const name = () => { const n = el.querySelector('#tgName'); if (n) { TL.S.profile.name = n.value.trim().slice(0, 24) || 'Rider'; TL.save(); } };
    el.innerHTML = '<div class="head"><div><h1 id="h-together">' + (R && !ask ? (R.open ? 'The open carriage' : 'Your friends\' carriage') : 'Study together') + '</h1><p>' + (R && !ask ? (R.open ? 'Riders from anywhere, one timetable.' : 'Code <b class="codeWord">' + esc(R.code) + '</b>. Anyone with it can sit down.') : 'Sit in one carriage and let the timers run as one.') + '</p></div></div>' +
      (!T.can() ? '<div class="panel"><p>Study together needs the internet and a browser with live connections. Everything else works without it.</p></div>' : ask ? invitedHTML(asked) : R ? '<p class="tgErr quiet" id="tgStatus" role="status" hidden></p>' + insideHTML() : doorsHTML());
    const on = (s, f, e) => { const n = el.querySelector(s); if (n) n.addEventListener(e || 'click', f); };
    on('#tgNew', () => { name(); err = ''; T.join(T.newCode()); });
    on('#tgOpen', () => { err = ''; T.openIn(); });
    on('#tgYes', () => { name(); err = ''; history.replaceState(null, '', '#together'); T.join(asked); TL.refresh(); });
    on('#tgJoin', (e) => { e.preventDefault(); name(); err = T.join(el.querySelector('#tgCode').value) ? '' : 'That is not a carriage code. It has six letters and numbers, like ABC234'; TL.refresh(); }, 'submit');
    on('#tgInvite', invite); on('#tgLeave', () => { bye = true; T.leave(); bye = false; TL.refresh(); });
    el.querySelectorAll('[data-cheer]').forEach(b => b.addEventListener('click', () => T.cheer(b.dataset.cheer)));
    const panel = el.querySelector('#tgRide');
    if (panel) panel.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.len) len = +b.dataset.len; else if (b.id === 'tgGo') T.startRide(len); else if (b.id === 'tgNot') T.notNow(); else if (b.id === 'tgHop') T.hop(); else if (b.id === 'tgSeat') T.saved = !T.saved; else if (b.id === 'tgStop') TL.finishRun(); ridePanel(el); update(el); });
    if (panel) { ridePanel(el); update(el); TL.windowScene.setPhase(el.querySelector('#tgScene'), getComputedStyle(document.documentElement).colorScheme === 'light' ? 'day' : .12); }
    standing(el.querySelector('#tgStand'));
    if (unsub) unsub(); unsub = T.on((what, d) => { if (!el.classList.contains('on')) return;
      if (what === 'status' && !bye) { if (!T.room !== !el.querySelector('#mates')) TL.refresh(); else update(el); }
      if (what === 'people') { update(el); const p = el.querySelector('#tgRide'); if (p && !p.querySelector('[data-tg]') === !!T.onNow()) ridePanel(el); }
      if (what === 'ride') { ridePanel(el); update(el); } if (what === 'cheer') shout(el, d); });
    clearInterval(tick); let last = shape();
    tick = setInterval(() => { // the clocks, once a second; the panel is redrawn only when its state changes
      if (!el.isConnected || !el.classList.contains('on')) { clearInterval(tick); return; }
      const t = T.timetable(Date.now()), od = el.querySelector('#odLeft'); if (od) { od.textContent = clock(t.left); el.querySelector('#odWhat').textContent = t.ride ? 'Riding now' : 'At the platform'; el.querySelector('#odNext').textContent = t.ride ? 'then a 5 minute rest' : 'until the next train'; }
      if (!T.room) return; const now = shape(); if (now !== last) { last = now; ridePanel(el); update(el); return; }
      const c = el.querySelector('[data-tg]'); if (!c) return; const r = TL.S.running, o = c.dataset.tg === 'on' && T.onNow(), k = c.dataset.tg;
      c.textContent = k === 'start' && T.start ? clock(T.start.at - Date.now()) : k === 'run' && r ? TL.fmtClock(TL.logic.runClockMs(r, Date.now())) : k === 'open' ? clock(t.left) : o ? clock(o.left * MIN) : c.textContent;
    }, 1000);
  }
  const shape = () => { const r = TL.S.running, t = T.timetable(Date.now()); return [!!T.start, !!r, r && r.held, !!T.onNow(), t.ride, Math.floor(Date.now() / 6e4)].join(); }; // a new minute also refreshes "min left"

  /* ---------- On Home: your place, and who is riding with you ---------- */
  let homeOff = null;
  function home(host) {
    const paint = () => {
      const R = T.room, all = R && T.status === 'on' ? T.people().filter(p => !p.me) : [];
      if (!R) { host.innerHTML = '<div class="stand" id="hStand"></div><div class="standBtns"><a class="btn sig" href="#together">' + TL.icon('friends') + 'Study together</a><a class="btn" href="#ranks">Ranks</a></div>'; standing(host.querySelector('#hStand')); return; }
      host.innerHTML = '<div class="stand"><span class="standFaces" aria-hidden="true">' + all.slice(0, 4).map(p => face(p, 'standAva')).join('') + '</span><span class="standText"><b>' + (all.length ? (all.length === 1 ? esc(all[0].name) + ' is' : all.length + ' riders are') + ' in the carriage with you' : 'Your carriage is open') + '</b><small>' + (all.length ? all.slice(0, 3).map(p => esc(p.name) + ': ' + doing(p).toLowerCase()).join('. ') : R.open ? 'Nobody else is in yet.' : 'Send the code ' + esc(R.code) + ' to a friend.') + '</small></span></div>' +
        '<div class="standBtns">' + (all.length ? ['nice', 'go'].map(k => '<button data-hc="' + k + '">' + ico(k) + T.CHEERS[k] + '</button>').join('') : '') + '<a class="btn sig" href="#together">See the carriage</a></div>';
      host.querySelectorAll('[data-hc]').forEach(b => b.addEventListener('click', () => { if (T.cheer(b.dataset.hc)) TL.toast('Sent: ' + T.CHEERS[b.dataset.hc]); }));
    };
    paint(); if (homeOff) homeOff(); homeOff = T.on((w) => { if (!host.isConnected) { homeOff(); homeOff = null; return; } if (w !== 'cheer' && TL.current() === 'home') paint(); });
  }
  T.on((what, d) => { if (TL.current() === 'together') return; if (what === 'cheer' && !d.from.me) TL.toast(d.from.name + ': ' + T.CHEERS[d.k]); if (what === 'joined' && d && !T.room.open) TL.toast(d.name + ' sat down in your carriage'); });

  TL.friendsHome = home; TL.friendsPlace = place;
  TL.addRoom('together', 'Together', 'ranks', 'words', ['together', 'Together', 'Friends platform', '#4a8fa8']);
  TL.rooms.together = { render, leave() { err = ''; clearInterval(tick); if (unsub) { unsub(); unsub = null; } } };
})(window.TL = window.TL || {});
