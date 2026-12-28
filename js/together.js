/* Study together, live: a shared carriage for up to eight riders. Uses the free live channel of the same small
   Supabase project as the world board (js/world.js); nothing is stored there, a carriage is gone when its last rider
   gets off. There is no typing to each other anywhere: only five ready-made cheers. In a friend's carriage riders see
   each other's names. In the open carriage strangers see only an animal and a made-up nickname. */
(function (TL) {
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a; };
  const MAX = 8, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MIN = 6e4, LENGTHS = [15, 25, 50];
  const CHEERS = { wave: 'Hi!', nice: 'Nice work', go: 'Keep going', tea: 'Tea break?', choo: 'Choo choo!' };

  /* ---------- Small rules, tested in tests/together.test.js ---------- */
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => ABC[b % ABC.length]).join('');
  /* A carriage code out of anything pasted: the code itself, or a whole invite link. '' when there is none. */
  function readCode(text) {
    const s = String(text || '').trim(), link = /#together\/([A-Za-z0-9]{6})\b/.exec(s), c = (link ? link[1] : s.replace(/[\s-]/g, '')).toUpperCase();
    return c.length === 6 && [...c].every(x => ABC.includes(x)) ? c : '';
  }
  /* The open carriage runs to a timetable, so nobody has to be in charge: 25 minutes of riding, then 5 of rest, from every half hour. */
  function timetable(now) { const into = now % (30 * MIN), ride = into < 25 * MIN; return { ride, left: (ride ? 25 * MIN : 30 * MIN) - into, next: now - into + 30 * MIN }; }
  const NICK = ['Sleepy', 'Sunny', 'Quiet', 'Brave', 'Cosy', 'Merry', 'Clever', 'Gentle', 'Busy', 'Lucky', 'Mellow', 'Swift'];
  function nick(key, a) { let h = 7; for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return NICK[h % NICK.length] + ' ' + TL.kapiArt.SPECIES[a].name.toLowerCase(); }
  /* What another rider's Termline sent, made safe: known animals and outfits only, short names, sensible numbers. */
  function clean(key, p, open) {
    p = p && typeof p === 'object' ? p : {};
    const a = own(TL.kapiArt.SPECIES, p.a) ? p.a : 'capy', o = p.o && typeof p.o === 'object' ? p.o : {}, has = (slot, id) => TL.capy.ITEMS.some(i => i.slot === slot && i.id === id) ? id : undefined;
    const st = ['ride', 'rest', 'away'].includes(p.st) ? p.st : 'rest', name = String(typeof p.n === 'string' ? p.n : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 24);
    return { key: String(key).slice(0, 40), a, name: open ? nick(key, a) : name || 'Rider', st, until: st === 'ride' ? num(p.u, 0, 1e14) : 0, len: num(p.l, 0, 600), today: Math.round(num(p.t, 0, 1440)),
      look: { species: a, skin: a === 'capy' && own(TL.capy.SKINS, o.s) ? o.s : 'classic', hat: has('hat', o.h), neck: has('neck', o.k), face: has('face', o.f) } };
  }

  /* ---------- The live channel (Phoenix messages over one web socket) ---------- */
  const key = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); // new every visit: it says nothing about who you are
  let ws = null, room = null, status = 'off', why = '', ref = 0, beat = 0, tries = 0, again = 0, sent = '', cheeredAt = 0, start = null, saved = false;
  const metas = new Map(), seats = new Map(), lastCheer = new Map(), subs = new Set();
  const say = (what, data) => subs.forEach(f => { try { f(what, data); } catch (e) { console.error(e); } });
  const put = (event, payload, topic) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: topic || 'realtime:' + room.topic, event, payload, ref: String(++ref), join_ref: '1' })); };

  function mine() { // what the others may see of you
    const r = TL.S.running, c = TL.S.capy, a = (TL.accounts && TL.accounts.animal()) || 'capy';
    const p = { a, st: !r ? 'rest' : r.held ? 'away' : 'ride', t: Math.floor((TL.todayMinutes() + (r ? TL.runElapsed() / MIN : 0)) / 5) * 5, o: { s: c.skin, h: c.hat, k: c.neck, f: c.face } };
    if (r && r.mode === 'timer') { p.u = Math.round(r.start + (r.pausedMs || 0) + r.length * MIN); p.l = r.length; }
    if (!room.open) p.n = String(TL.S.profile.name || 'Rider').slice(0, 24);
    return p;
  }
  function track() { if (status !== 'on') return; const p = mine(), s = JSON.stringify(p); if (s === sent) return; sent = s; put('presence', { type: 'presence', event: 'track', payload: p }); say('people'); }
  function people() { // you first, then the others in the order they sat down
    if (!room) return [];
    const list = [Object.assign(clean(key, mine(), room.open), { me: true })];
    metas.forEach((m, k) => { if (k !== key && m.length) list.push(clean(k, m[m.length - 1], room.open)); });
    [...seats.keys()].forEach(k => { if (!list.some(p => p.key === k)) seats.delete(k); });
    list.forEach(p => { if (!seats.has(p.key)) { let i = 0; const used = [...seats.values()]; while (used.includes(i)) i++; seats.set(p.key, i); } p.seat = seats.get(p.key); });
    return list.sort((x, y) => (y.me ? 1 : 0) - (x.me ? 1 : 0) || x.seat - y.seat).slice(0, MAX + 1);
  }

  function heard(d) {
    if (!room || d.topic !== 'realtime:' + room.topic) return;
    const p = d.payload || {};
    if (d.event === 'phx_reply' && d.ref === room.joinRef) {
      if (p.status !== 'ok') { drop('That carriage did not open. Try again in a moment'); return; }
      status = 'on'; tries = 0; why = ''; say('status');
    } else if (d.event === 'presence_state') {
      metas.clear(); Object.keys(p).slice(0, 40).forEach(k => metas.set(k, (p[k] && p[k].metas) || []));
      const others = [...metas.keys()].filter(k => k !== key).length;
      if (others >= MAX) { if (room.open && room.n < 25) { openAt(room.n + 1); return; } leave(); why = 'That carriage is full: it has eight riders. Start another one'; say('status'); return; }
      sent = ''; track(); say('people');
    } else if (d.event === 'presence_diff') {
      const L = p.leaves || {}, J = p.joins || {}, was = new Set(metas.keys());
      Object.keys(L).forEach(k => { const gone = (L[k].metas || []).map(m => m.phx_ref), left = (metas.get(k) || []).filter(m => !gone.includes(m.phx_ref)); if (left.length) metas.set(k, left); else metas.delete(k); });
      Object.keys(J).forEach(k => { if (metas.has(k) || metas.size < 40) metas.set(k, (metas.get(k) || []).concat(J[k].metas || [])); });
      Object.keys(J).forEach(k => { if (k !== key && !was.has(k)) say('joined', people().find(x => x.key === k)); });
      say('people');
    } else if (d.event === 'broadcast') {
      const b = p.payload || {}, from = people().find(x => x.key === b.id && !x.me); // a rider's message can come a moment before the news that they sat down
      if (p.event === 'cheer' && from && own(CHEERS, b.k)) { const t = Date.now(); if (t - (lastCheer.get(from.key) || 0) < 1200) return; lastCheer.set(from.key, t); say('cheer', { from, k: b.k }); }
      else if (p.event === 'ride' && !room.open && LENGTHS.includes(b.l) && !start) begin(b.l, from ? from.name : 'A friend');
    } else if (d.event === 'phx_error' || d.event === 'phx_close') lost();
  }
  function connect() {
    clearTimeout(again); clearInterval(beat); if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; try { ws.close(); } catch (e) { /* already closed */ } }
    status = tries ? 'lost' : 'joining'; say('status');
    try { ws = new WebSocket(TL.world.url.replace('https:', 'wss:') + '/realtime/v1/websocket?apikey=' + TL.world.key + '&vsn=1.0.0'); } catch (e) { lost(); return; }
    ws.onopen = () => {
      metas.clear(); sent = ''; room.joinRef = String(ref + 1);
      put('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key, enabled: true }, postgres_changes: [], private: false } });
      beat = setInterval(() => put('heartbeat', {}, 'phoenix'), 25e3);
    };
    ws.onmessage = (m) => { let d = null; try { d = JSON.parse(m.data); } catch (e) { return; } if (d) heard(d); };
    ws.onclose = lost;
  }
  function lost() { // the line dropped: keep the seat and try again, slower each time
    if (!room) return; clearInterval(beat); clearTimeout(again); tries++; status = 'lost'; metas.clear(); say('status'); say('people');
    again = setTimeout(connect, Math.min(30e3, 1500 * Math.pow(1.7, tries)));
  }
  function drop(msg) { leave(); why = msg; say('status'); }

  const store = (v) => { try { if (v) sessionStorage.setItem('termline.carriage', v); else sessionStorage.removeItem('termline.carriage'); } catch (e) { /* storage blocked */ } };
  function join(code) { const c = readCode(code); if (!c) return false; leave(); room = { code: c, topic: 'tl-' + c, open: false }; store(c); tries = 0; connect(); return true; }
  function openAt(n) { leave(); room = { code: '', topic: 'tl-open-' + n, open: true, n }; store('open'); tries = 0; connect(); }
  function leave() {
    if (room) put('phx_leave', {}); clearInterval(beat); clearTimeout(again); if (start) { clearTimeout(start.t); start = null; }
    if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; try { ws.close(); } catch (e) { /* already closed */ } ws = null; }
    room = null; status = 'off'; why = ''; saved = false; metas.clear(); seats.clear(); store(''); say('status');
  }

  /* ---------- Riding together ---------- */
  function begin(len, who) { // a short countdown on every screen, then all timers start as one
    start = { len, who, at: Date.now() + 5000 }; start.t = setTimeout(() => { start = null; if (room && !TL.S.running && !document.hidden) { ride(len); TL.toast('All aboard. ' + len + ' minutes together'); } say('ride'); }, 5000);
    if (who) TL.toast(who + ' is starting a ' + len + ' minute ride for everyone'); say('ride');
  }
  function ride(len) { if (TL.S.running) return; TL.justArrived = 0; TL.startRun('any', 'timer', Math.round(len * 100) / 100); track(); if (['home', 'together'].includes(TL.current())) TL.refresh(); }
  function startRide(len) { if (!room || room.open || start || !LENGTHS.includes(len) || TL.S.running) return; put('broadcast', { type: 'broadcast', event: 'ride', payload: { id: key, l: len } }); begin(len, ''); }
  function notNow() { if (start) { clearTimeout(start.t); start = null; say('ride'); } }
  /* The ride somebody else is on now, for a rider who comes in late: minutes left, or null. */
  function onNow() {
    if (!room) return null; if (room.open) { const t = timetable(Date.now()); return t.ride && t.left > MIN ? { left: t.left / MIN } : null; }
    const r = people().filter(p => !p.me && p.st === 'ride' && p.until - Date.now() > MIN && p.until - Date.now() <= p.len * MIN + 5000).sort((a, b) => b.until - a.until)[0]; return r ? { left: (r.until - Date.now()) / MIN, who: r.name } : null;
  }
  function hop() { const n = onNow(); if (n && !TL.S.running) { ride(n.left); TL.toast('You hopped on. ' + Math.round(n.left) + ' minutes to go'); say('ride'); } }
  function cheer(k) { if (status !== 'on' || !own(CHEERS, k) || Date.now() - cheeredAt < 1500) return false; cheeredAt = Date.now(); put('broadcast', { type: 'broadcast', event: 'cheer', payload: { id: key, k } }); say('cheer', { from: people()[0], k }); return true; }

  setInterval(() => { if (!room) return; track();
    if (saved && room.open && !TL.S.running) { const t = timetable(Date.now()); if (t.ride && t.left > 24 * MIN) { saved = false; ride(t.left / MIN); TL.toast('Your train is leaving. All aboard'); say('ride'); } } }, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && room && status === 'lost') { tries = 1; connect(); } });
  const HOME = 'https://termline-study.netlify.app/';
  const link = () => (room && room.code ? (/^https:$/.test(location.protocol) && location.hostname !== 'localhost' ? location.origin + location.pathname : HOME) + '#together/' + room.code : '');

  TL.together = { MAX, LENGTHS, CHEERS, newCode, readCode, timetable, nick, clean, join, openIn: () => openAt(1), leave, people, cheer, startRide, notNow, hop, onNow, link, key,
    can: () => !!(TL.world && TL.world.on() && window.WebSocket), on: (f) => { subs.add(f); return () => subs.delete(f); },
    get room() { return room; }, get status() { return status; }, get why() { return why; }, get start() { return start; }, get saved() { return saved; }, set saved(v) { saved = !!v; say('ride'); } };
  // back in the same carriage after a reload
  addEventListener('load', () => setTimeout(() => { let c = ''; try { c = sessionStorage.getItem('termline.carriage') || ''; } catch (e) { return; } if (c && !room && TL.S && TL.together.can()) { if (c === 'open') openAt(1); else join(c); } }, 600));
})(window.TL = window.TL || {});
