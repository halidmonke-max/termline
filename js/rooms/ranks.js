/* Ranks: study time between friends, plus Battles.
   Termline has no server, so friends swap codes by message. A ticket code (TL-) is what that person's
   Termline reported when they copied it. A duel code (TD-) carries 5 quiz questions and the challenger's
   score, so a friend can answer the same questions offline and see who won. Pace rows are labelled
   target paces, never people. */
(function (TL) {
  const esc = TL.esc, L = TL.logic, St = TL.study;
  const DUELS = 'termline.duels'; // finished duels, kept apart from state like other small device lists
  let gerr = '', openGroup = null, metric = 'week', showPaces = true, err = '', view = 'board', race = null, quiz = null, done = null, derr = '';

  function me() {
    const st = TL.streakNow();
    return { id: TL.S.profile.id, name: TL.S.profile.name, skin: TL.S.capy.skin, week: Math.round(TL.weekMinutes()), today: Math.round(TL.todayMinutes()), streak: st.count, at: Date.now(), ride: TL.S.running && !TL.S.running.held ? TL.S.running.start : 0, me: true };
  }
  const ago = (ms) => { const d = Math.floor((Date.now() - ms) / L.DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
  const val = (row) => (metric === 'streak' ? row.streak + (row.streak === 1 ? ' day' : ' days') : TL.fmtMin(row[metric] || 0));
  const history = () => { try { const a = JSON.parse(localStorage.getItem(DUELS) || '[]'); return Array.isArray(a) ? a.slice(0, 20) : []; } catch (e) { return []; } };
  const remember = (h) => { try { localStorage.setItem(DUELS, JSON.stringify([h].concat(history()).slice(0, 20))); } catch (e) { /* storage blocked: the result still shows */ } };
  const secs = (ms) => (ms / 1000).toFixed(1) + 's';
  const ava = (skin, cls) => TL.capy.avatar({ skin }, cls || 'rkAva');
  const myAva = (cls) => TL.capy.avatar({ skin: TL.S.capy.skin, hat: TL.S.capy.hat, neck: TL.S.capy.neck, face: TL.S.capy.face }, cls);

  /* ---------- Board ---------- */
  function boardHTML(mine) {
    const rows = [mine].concat(TL.S.friends);
    if (showPaces && metric !== 'streak') St.PACES.forEach(p => rows.push({ id: p.id, name: p.name, pace: true, week: p.perDay * 7, today: p.perDay, streak: 0 }));
    const ranked = St.rankBoard(rows, metric);
    const top = Math.max(1, ...ranked.map(r => r[metric] || 0));
    let place = 0;
    const list = ranked.map(r => {
      if (!r.pace) place++;
      const stale = !r.me && !r.pace && Date.now() - r.at > 2 * L.DAY;
      return '<li class="rk' + (r.me ? ' me' : '') + (r.pace ? ' pace' : '') + (stale ? ' stale' : '') + '">' +
        '<span class="pos num">' + (r.pace ? '' : place) + '</span>' +
        (r.pace ? '<span class="paceDot" aria-hidden="true"></span>' : ava(r.skin)) +
        '<span class="who"><b>' + esc(r.name) + (r.me ? ' <small>you</small>' : '') + '</b><small>' + (r.pace ? TL.fmtMin(r.today) + ' a day' : r.me ? 'Live' : 'Code from ' + ago(r.at)) + '</small>' +
        '<span class="track" aria-hidden="true"><i style="width:' + Math.max(2, (r[metric] || 0) / top * 100).toFixed(1) + '%"></i></span></span>' +
        '<b class="v num">' + val(r) + '</b>' +
        (!r.me && !r.pace ? '<span class="row" style="gap:4px"><button class="sm" data-race="' + esc(r.id) + '">Race</button><button class="icon ghost" data-rm="' + esc(r.id) + '" aria-label="Remove ' + esc(r.name) + '">' + TL.icon('x') + '</button></span>' : '<span class="rmGap"></span>') + '</li>';
    }).join('');
    return '<div class="panel">' +
      '<div class="panelH"><div class="seg" role="group" aria-label="Rank by">' + [['today', 'Today'], ['week', 'This week'], ['streak', 'Streak']].map(([k, l]) => '<button data-m="' + k + '" aria-pressed="' + (metric === k) + '">' + l + '</button>').join('') + '</div>' +
      (metric !== 'streak' ? '<label class="row sm t2" style="gap:8px"><input type="checkbox" id="paces"' + (showPaces ? ' checked' : '') + '>Show target paces</label>' : '') + '</div>' +
      '<ol class="rankList">' + list + '</ol>' +
      (TL.S.friends.length ? '' : '<div class="empty"><b>Your board is just you so far.</b>Send your ticket code to a friend and paste theirs here. Then press Race to put your trains side by side.</div>') +
      '</div>';
  }

  /* Two trains on two tracks; each goes as far as that rider's minutes this week. */
  function raceHTML(mine, f) {
    const top = Math.max(1, mine.week, f.week), lead = mine.week - f.week;
    const lane = (r, cls) => '<div class="lane ' + cls + '"><div class="laneName">' + (r.me ? myAva('rkAva') : ava(r.skin)) + '<b>' + esc(r.name) + '</b><span class="num">' + TL.fmtMin(r.week) + '</span></div>' +
      '<div class="raceRails"><div class="loco" data-to="' + (r.week / top * 100).toFixed(1) + '"><svg viewBox="0 0 64 26" aria-hidden="true"><rect x="2" y="6" width="22" height="14" rx="3"/><rect x="26" y="2" width="30" height="18" rx="4"/><rect x="48" y="-2" width="6" height="8"/>' +
      '<circle cx="12" cy="22" r="4"/><circle cx="34" cy="22" r="4"/><circle cx="48" cy="22" r="4"/></svg></div></div></div>';
    return '<div class="panel racePanel"><div class="panelH"><h3>This week: you against ' + esc(f.name) + '</h3><button class="ghost sm" id="endRace">Close</button></div>' +
      lane(mine, 'you') + lane(f, 'them') +
      '<p class="raceSay">' + (lead > 0 ? 'You lead by <b>' + TL.fmtMin(lead) + '</b>. Keep the gap.' : lead < 0 ? '<b>' + TL.fmtMin(-lead) + '</b> more and you pass ' + esc(f.name) + '.' : 'Dead level. The next run decides it.') + '</p>' +
      (lead < 0 ? '<button class="sig" id="raceBoard">Board the train</button>' : '') + '</div>';
  }

  /* Who is studying right now. Your own row ticks every second while you ride. A friend's code carries the time they
     boarded, so their row keeps counting up too, for up to 3 hours after the code was made (codes are not live). */
  const RIDE_MAX = 3 * 3600e3;
  function liveTag(p) {
    if (!p.ride) return p.me ? '' : '<span class="grpSeen">Code from ' + esc(ago(p.at || 0)) + '. </span>';
    if (!p.me && Date.now() - p.at > RIDE_MAX) return '<span class="grpSeen">Was studying ' + esc(ago(p.at)) + '. </span>';
    return '<span class="grpLive"><i aria-hidden="true"></i>Studying <b class="num" data-since="' + p.ride + '">' + clock(Date.now() - p.ride) + '</b></span>';
  }
  const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  let ticker = 0;
  function tickLive(el) {
    clearInterval(ticker);
    if (!el.querySelector('[data-since]')) return;
    ticker = setInterval(() => {
      const n = el.querySelectorAll('[data-since]');
      if (!n.length || !el.isConnected || !el.classList.contains('on')) { clearInterval(ticker); return; }
      n.forEach(b => { b.textContent = clock(Date.now() - +b.dataset.since); });
    }, 1000);
  }

  /* ---------- World board: every rider's week, from the shared database (js/world.js) ---------- */
  let world = null, worldErr = '', worldMe = '';
  function worldHTML() {
    if (!TL.world || !TL.world.on()) return '<div class="panel"><h3>World board</h3><div class="empty"><b>The world board is not switched on yet.</b>It needs a small online database, set up by the app maker. Your friends board and groups work without it.</div></div>';
    if (worldErr) return '<div class="panel"><h3>World board</h3><p class="sm" style="color:var(--bad)">' + esc(worldErr) + '</p><button class="sm" id="worldRetry">Try again</button></div>';
    if (!world) return '<div class="panel"><h3>World board</h3><p class="t2">Loading the board...</p></div>';
    const top = Math.max(1, ...world.map(r => r.week_min));
    return podiumHTML(world.slice(0, 3)) + '<div class="panel"><div class="panelH"><h3>World board, this week</h3><span class="sm t2">' + world.length + ' riders</span></div>' +
      (world.length ? '<ol class="rankList">' + world.map((p, i) => '<li class="rk' + (p.id === worldMe ? ' me' : '') + '"><span class="pos num">' + (i + 1) + '</span>' + animalAva(p.animal) +
        '<span class="who"><b>' + esc(p.name) + (p.id === worldMe ? ' <small>you</small>' : '') + '</b><small>' + p.streak + ' day streak</small><span class="track" aria-hidden="true"><i style="width:' + Math.max(2, p.week_min / top * 100).toFixed(1) + '%"></i></span></span>' +
        '<b class="v num">' + TL.fmtMin(p.week_min) + '</b><span class="rmGap"></span></li>').join('') + '</ol>' : '<div class="empty"><b>Nobody yet.</b>Finish a run and you are first.</div>') +
      '<p class="xs mut" style="margin-top:10px">Shows your name, animal and study time. Your email stays on this device; only a scrambled code of it is sent.</p></div>';
  }
  /* The top three stand on a platform bench, the winner in the middle with a conductor's cap. */
  function podiumHTML(top) {
    if (top.length < 3 || !top[2].week_min) return '';
    return '<div class="podium" aria-hidden="true">' + [1, 0, 2].map(i => '<div class="pod p' + (i + 1) + '" style="--i:' + (2 - i) + '"><div class="podWho">' + animalAva(top[i].animal, i ? '' : 'cap') + '</div><div class="podStep"><b>' + (i + 1) + '</b><span>' + esc(top[i].name) + '</span><small class="num">' + TL.fmtMin(top[i].week_min) + '</small></div></div>').join('') + '</div>';
  }
  function animalAva(sp, hat) {
    const S = TL.kapiArt.SPECIES; sp = S[sp] ? sp : 'capy';
    return '<svg class="rkAva" viewBox="-82 -150 164 164" aria-hidden="true">' + TL.kapiArt.sprite({ species: sp, hat }, S[sp] || TL.capy.SKINS.classic, 'front') + '</svg>';
  }
  async function loadWorld(el) {
    worldErr = '';
    try { await TL.world.push(); worldMe = await TL.world.myId(); world = await TL.world.top(50); }
    catch (e) { worldErr = e.message || 'The world board did not answer'; }
    if (view === 'world' && el.classList.contains('on')) render(el);
  }

  /* ---------- Groups (like YPT): a shared weekly goal and a board of just the members ---------- */
  function groupsHTML() {
    const S = TL.S, mine = me(), gs = S.groups || [];
    const g = gs.find(x => x.id === openGroup) || gs[0];
    const list = '<div class="panel"><h3>Your groups</h3>' + (gs.length ? '<div class="grpTabs" role="tablist">' + gs.map(x => '<button role="tab" data-grp="' + esc(x.id) + '" aria-selected="' + (g && x.id === g.id) + '">' + esc(x.name) + '</button>').join('') + '</div>' : '<p class="t2">No groups yet. Make one for your class or study friends, or join with a code.</p>') +
      '<form id="newGrp" class="grpForm"><label class="f" for="gname">New group</label><div class="row"><input id="gname" name="n" maxlength="40" placeholder="Year 12 biology" required class="grow">' +
      '<label class="f" style="display:flex;gap:6px;align-items:center">Goal <input name="g" type="number" min="1" max="80" value="10" style="width:72px"> h a week each</label><button class="sig">Make group</button></div></form>' +
      '<form id="joinGrp" class="grpForm"><label class="f" for="gcode">Join with a group code</label><div class="row"><input id="gcode" name="c" placeholder="TG-..." class="grow" autocomplete="off"><button>Join</button></div></form>' +
      (gerr ? '<p class="sm" style="color:var(--bad)">' + esc(gerr) + '</p>' : '') + '</div>';
    if (!g) return '<div class="grpWrap">' + list + '</div>';
    const people = [mine].concat(S.friends.filter(f => g.members.includes(f.id)));
    const total = people.reduce((a, p) => a + (p.week || 0), 0), target = g.goal * 60 * people.length;
    const pct = Math.min(100, Math.round(total / Math.max(1, target) * 100)), top = Math.max(1, ...people.map(p => p.week || 0));
    const others = S.friends.filter(f => !g.members.includes(f.id));
    let code = ''; try { code = St.encodeGroup(g); } catch (e) { code = ''; }
    return '<div class="grpWrap">' + list +
      '<div class="panel grpBoard"><div class="panelH"><h3>' + esc(g.name) + '</h3><span class="sm t2">' + people.length + ' member' + (people.length === 1 ? '' : 's') + ', goal ' + g.goal + ' h a week each</span></div>' +
      '<div class="grpGoal"><div class="grpBar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Group goal this week"><i style="width:' + pct + '%"></i></div>' +
      '<p><b class="num">' + TL.fmtMin(total) + '</b> of ' + TL.fmtMin(target) + ' together this week' + (pct >= 100 ? '. Goal met!' : '') + '</p></div>' +
      '<ol class="rankList">' + St.rankBoard(people, 'week').map((p, i) => '<li class="rk' + (p.me ? ' me' : '') + '"><span class="pos num">' + (i + 1) + '</span>' + (p.me ? myAva('rkAva') : ava(p.skin)) +
        '<span class="who"><b>' + esc(p.name) + (p.me ? ' <small>you</small>' : '') + '</b><small>' + liveTag(p) + (p.week >= g.goal * 60 ? 'Goal met' : TL.fmtMin(Math.max(0, g.goal * 60 - p.week)) + ' to go') + '</small>' +
        '<span class="track" aria-hidden="true"><i style="width:' + Math.max(2, (p.week || 0) / top * 100).toFixed(1) + '%"></i></span></span><b class="v num">' + TL.fmtMin(p.week || 0) + '</b>' +
        (p.me ? '<span class="rmGap"></span>' : '<button class="icon ghost" data-grpout="' + esc(p.id) + '" aria-label="Take ' + esc(p.name) + ' out of the group">' + TL.icon('x') + '</button>') + '</li>').join('') + '</ol>' +
      '<div class="grpTools"><div><h4>Invite people</h4><p class="sm t2">Send this code. They join with it, then send you their ticket code from Board.</p><div class="row"><input readonly value="' + esc(code) + '" class="grow" aria-label="Group code"><button id="copyGrp">' + TL.icon('copy') + 'Copy</button></div></div>' +
      '<div><h4>Add a member</h4>' + (others.length ? '<div class="row">' + others.map(f => '<button class="chip" data-grpin="' + esc(f.id) + '">+ ' + esc(f.name) + '</button>').join('') + '</div>' : '') +
      '<form id="grpTicket" class="row" style="margin-top:8px"><input name="c" placeholder="Paste their TL- ticket code" class="grow" autocomplete="off"><button>Add</button></form></div></div>' +
      '<button class="ghost sm" id="leaveGrp" style="margin-top:14px;color:var(--bad)">Leave this group</button></div></div>';
  }

  /* ---------- Battles ---------- */
  function battlesHTML() {
    const h = history();
    return '<div class="ranksGrid"><div class="stack">' +
      '<div class="panel duelHero"><div class="duelVs" aria-hidden="true">' + myAva('duelAva') + '<span class="vs">VS</span><span class="duelQ">?</span></div>' +
      '<h3>Quiz duel</h3><p class="sm t2">Five questions from your own cards and notes. Answer fast, then send the code to a friend. They answer the same five, and the winner gets 3 stamps.</p>' +
      '<div class="row" style="margin-top:12px;gap:10px;flex-wrap:wrap"><button class="sig" id="newDuel">Start a duel</button><label class="btn" style="cursor:pointer">' + TL.icon('attach') + 'Duel on a PDF<input type="file" id="pdfDuel" class="sr" accept="' + TL.files.ACCEPT + '"></label></div><p class="xs mut" style="margin-top:6px">Pick a PDF, Word file or slides and the five questions come only from it.</p>' + (derr ? '<p class="sm" style="color:var(--bad);margin-top:8px">' + esc(derr) + '</p>' : '') + '</div>' +
      '<div class="panel"><h3>Got a duel code?</h3><form id="takeF" style="display:grid;gap:8px;margin-top:8px"><textarea name="c" rows="3" placeholder="Paste a TD- code" aria-label="Duel code" required></textarea><button class="pri">Take the duel</button></form></div>' +
      '</div><div class="panel"><h3>Past duels</h3>' + (h.length ? '<ol class="duelList">' + h.map(x => '<li class="' + x.r + '"><span class="dRes">' + (x.r === 'win' ? 'Won' : x.r === 'loss' ? 'Lost' : x.r === 'tie' ? 'Tie' : 'Sent') + '</span><b>' + esc(x.vs || 'Open challenge') + '</b><span class="num">' + x.me + (x.them != null ? ' to ' + x.them : ' of 5') + '</span><small>' + esc(ago(x.at)) + '</small></li>').join('') + '</ol>'
        : '<div class="empty"><b>No duels yet.</b>Start one, or paste a code a friend sent you.</div>') + '</div></div>';
  }
  function quizHTML() {
    const q = quiz.q[quiz.i], n = quiz.q.length;
    return '<div class="panel quizPanel"><div class="panelH"><span class="sm t2">' + (quiz.from ? 'Duel from ' + esc(quiz.from.name) : 'Your duel') + '</span><span class="num sm">Question ' + (quiz.i + 1) + ' of ' + n + '</span></div>' +
      '<div class="qDots" aria-hidden="true">' + quiz.q.map((_, i) => '<i class="' + (i < quiz.i ? (quiz.right[i] ? 'ok' : 'no') : i === quiz.i ? 'now' : '') + '"></i>').join('') + '</div>' +
      '<p class="qPrompt">' + esc(q.p) + '</p><div class="qOpts">' + q.o.map((o, i) => '<button data-opt="' + i + '">' + esc(o) + '</button>').join('') + '</div>' +
      '<button class="ghost sm" id="quitDuel" style="margin-top:14px">Give up</button></div>';
  }
  function doneHTML() {
    const d = done;
    if (!d.from) {
      return '<div class="panel duelDone"><h3>You got ' + d.score + ' of ' + d.total + ' in ' + secs(d.ms) + '</h3><p class="sm t2">Send this code to a friend. They answer the same five questions, and Termline shows them who won.</p>' +
        '<textarea class="codeBox" id="duelCode" readonly rows="3" aria-label="Your duel code">' + esc(d.code) + '</textarea>' +
        '<div class="row" style="margin-top:10px"><button class="sig" id="copyDuel">' + TL.icon('copy') + 'Copy duel code</button><button class="ghost" id="backBattles">Done</button></div></div>';
    }
    const w = d.winner, them = d.from;
    return '<div class="panel duelDone reveal ' + (w === 'a' ? 'won' : w === 'b' ? 'lost' : 'tied') + '">' +
      '<div class="vsCard"><div class="side me">' + myAva('duelAva') + '<b>You</b><span class="big num" data-count="' + d.score + '">0</span><small>' + secs(d.ms) + '</small></div>' +
      '<span class="vs">VS</span><div class="side them">' + ava(them.skin, 'duelAva') + '<b>' + esc(them.name) + '</b><span class="big num" data-count="' + them.score + '">0</span><small>' + secs(them.ms) + '</small></div></div>' +
      '<h3 class="verdict">' + (w === 'a' ? 'You win!' + (d.paid ? ' +3 stamps' : '') : w === 'b' ? esc(them.name) + ' wins this one' : 'A tie. Same score, same speed') + '</h3>' +
      '<div class="row" style="justify-content:center;margin-top:10px"><button class="sig" id="rematch">Send a rematch</button><button class="ghost" id="backBattles">Done</button></div></div>';
  }

  function render(el) {
    const mine = me();
    let myCode = '';
    try { myCode = St.encodeTicket(mine); } catch (e) { myCode = ''; } // never let a strange name blank the room
    const friend = race && TL.S.friends.find(f => f.id === race);
    const side = '<div class="stack">' +
      '<div class="panel"><h3>Your ticket</h3><div class="ticketMini">' + myAva('tmAva') +
      '<form id="nameF" class="grow"><label class="f" for="rname">Name on your ticket</label><input id="rname" maxlength="24" value="' + esc(TL.S.profile.name) + '" autocomplete="nickname"></form></div>' +
      '<p class="sm t2" style="margin:12px 0">This week ' + TL.fmtMin(mine.week) + ', today ' + TL.fmtMin(mine.today) + ', streak ' + mine.streak + ' days.</p>' +
      '<div class="row"><button class="sig" id="copyCode">' + TL.icon('copy') + 'Copy my code</button><button class="ghost sm" id="showCode">Show code</button></div>' +
      '<textarea class="codeBox" id="codeBox" readonly hidden rows="3" aria-label="Your ticket code">' + esc(myCode) + '</textarea></div>' +
      '<div class="panel"><h3>Add a friend</h3><form id="addF" style="display:grid;gap:8px;margin-top:8px"><textarea name="c" rows="3" placeholder="Paste a TL- code" aria-label="Friend\'s ticket code" required></textarea>' +
      (err ? '<p class="sm" style="color:var(--bad)">' + esc(err) + '</p>' : '') + '<button class="pri">Add to board</button></form>' +
      '<p class="xs mut" style="margin-top:10px">Codes show what a friend\'s Termline said when they copied it. Nothing goes through a server.</p></div></div>';
    const body = quiz ? quizHTML() : done ? doneHTML() : view === 'world' ? worldHTML() : view === 'groups' ? groupsHTML() : view === 'battles' ? battlesHTML()
      : (friend ? raceHTML(mine, friend) : '') + '<div class="ranksGrid">' + boardHTML(mine) + side + '</div>';
    el.innerHTML = '<div class="head"><div><h1 id="h-ranks">Ranks</h1><p>Race your friends on study time, or battle them in a quiz duel.</p></div>' +
      (quiz || done ? '' : '<div class="seg" role="group" aria-label="Ranks view">' + [['board', 'Friends'], ['world', 'World'], ['groups', 'Groups'], ['battles', 'Battles']].map(([k, l]) => '<button data-view="' + k + '" aria-pressed="' + (view === k) + '">' + l + '</button>').join('') + '</div>') + '</div>' + body;
    bind(el, myCode);
    // let the trains and the score counters run after they are on screen
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.querySelectorAll('.loco[data-to]').forEach(l => { l.style.left = 'calc(' + l.dataset.to + '% - ' + (l.dataset.to / 100 * 64).toFixed(1) + 'px)'; });
      el.querySelectorAll('[data-count]').forEach(n => { const to = +n.dataset.count; let k = 0; const t = setInterval(() => { n.textContent = Math.min(to, ++k); if (k >= to) clearInterval(t); }, 260); if (!to) n.textContent = '0'; });
    }));
  }

  function material() { return { sources: TL.S.sources, cards: TL.S.cards, decks: TL.S.decks }; }
  function startQuiz(q, from) { quiz = { q, from, i: 0, right: [], t0: performance.now() }; done = null; derr = ''; }
  function finishQuiz() {
    const ms = performance.now() - quiz.t0, score = quiz.right.filter(Boolean).length, total = quiz.q.length, from = quiz.from, q = quiz.q;
    quiz = null;
    const mine = { score, ms };
    if (!from) {
      const code = St.encodeDuel({ id: TL.S.profile.id, name: TL.S.profile.name, skin: TL.S.capy.skin, q, score, ms, at: Date.now() });
      done = { score, total, ms, code };
      remember({ r: 'sent', me: score, at: Date.now() });
      return;
    }
    const winner = St.duelWinner(mine, from), key = from.id + ':' + from.at;
    const paid = winner === 'a' && !history().some(x => x.key === key); // one prize per duel code
    done = { score, total, ms, from, winner, q, paid };
    if (paid) { TL.S.stamps += 3; TL.save(); }
    remember({ key, r: winner === 'a' ? 'win' : winner === 'b' ? 'loss' : 'tie', vs: from.name, me: score, them: from.score, at: Date.now() });
  }

  function bind(el, myCode) {
    const on = (s, e, f) => { const n = el.querySelector(s); if (n) n.addEventListener(e, f); };
    const copy = async (text, box, msg) => {
      try { await navigator.clipboard.writeText(text); TL.toast(msg); }
      catch (e) { const b = el.querySelector(box); if (b) { b.hidden = false; b.select(); } TL.toast('Copy is blocked here. Select the code instead'); }
    };
    tickLive(el);
    if (view === 'world' && TL.world && TL.world.on() && !world && !worldErr) loadWorld(el);
    on('#worldRetry', 'click', () => { worldErr = ''; world = null; render(el); });
    el.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; race = null; if (view === 'world') world = null; render(el); }));
    el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { metric = b.dataset.m; render(el); }));
    el.querySelectorAll('[data-race]').forEach(b => b.addEventListener('click', () => { race = b.dataset.race; render(el); el.querySelector('.racePanel').scrollIntoView({ block: 'nearest' }); }));
    on('#endRace', 'click', () => { race = null; render(el); });
    on('#raceBoard', 'click', () => { location.hash = '#home'; });
    on('#paces', 'change', (e) => { showPaces = e.target.checked; render(el); });
    on('#nameF', 'submit', (e) => { e.preventDefault(); });
    on('#rname', 'change', (e) => { TL.S.profile.name = e.target.value.trim().slice(0, 24) || 'Rider'; TL.save(); render(el); });
    on('#copyCode', 'click', () => copy(myCode, '#codeBox', 'Ticket code copied. Send it to a friend'));
    on('#showCode', 'click', () => { const box = el.querySelector('#codeBox'); box.hidden = !box.hidden; if (!box.hidden) box.select(); });
    on('#addF', 'submit', (e) => {
      e.preventDefault();
      try {
        const raw = e.target.c.value.trim();
        if (/^TD-/.test(raw)) { view = 'battles'; startQuiz(St.decodeDuel(raw, Date.now()).q, St.decodeDuel(raw, Date.now())); render(el); return; }
        const f = St.decodeTicket(raw, Date.now());
        if (f.id && f.id === TL.S.profile.id) throw new Error('That is your own code');
        const i = TL.S.friends.findIndex(x => (f.id && x.id === f.id) || (!f.id && x.name === f.name));
        if (i >= 0) { if (TL.S.friends[i].at > f.at) throw new Error('You already have a newer code from ' + f.name); f.id = f.id || TL.S.friends[i].id; TL.S.friends[i] = f; TL.toast(f.name + ' updated'); }
        else {
          if (TL.S.friends.length >= 100) throw new Error('Your board is full at 100 friends. Remove one first');
          if (!f.id) f.id = TL.uid(); TL.S.friends.push(f); TL.toast(f.name + ' joined your board');
        }
        err = ''; TL.save();
      } catch (x) { err = x.message; }
      render(el);
    });
    el.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      const f = TL.S.friends.find(x => x.id === b.dataset.rm);
      if (!f || !confirm('Remove ' + f.name + ' from your board?')) return;
      TL.S.friends = TL.S.friends.filter(x => x !== f); if (race === f.id) race = null; TL.save(); render(el);
    }));
    // groups
    const saveG = () => { TL.save(); render(el); };
    el.querySelectorAll('[data-grp]').forEach(b => b.addEventListener('click', () => { openGroup = b.dataset.grp; render(el); }));
    on('#newGrp', 'submit', (e) => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return; const g = { id: TL.uid(), name: n.slice(0, 40), goal: Math.max(1, Math.min(80, +e.target.g.value || 10)), members: [] }; TL.S.groups.push(g); openGroup = g.id; gerr = ''; TL.toast(g.name + ' made. Copy its code to invite people'); saveG(); });
    on('#joinGrp', 'submit', (e) => { e.preventDefault(); try { const g = St.decodeGroup(e.target.c.value); if (TL.S.groups.some(x => x.id === g.id)) throw new Error('You are already in ' + g.name); TL.S.groups.push(Object.assign(g, { members: [] })); openGroup = g.id; gerr = ''; TL.toast('You joined ' + g.name); } catch (x) { gerr = x.message; } saveG(); });
    const grp = () => TL.S.groups.find(x => x.id === openGroup) || TL.S.groups[0];
    el.querySelectorAll('[data-grpin]').forEach(b => b.addEventListener('click', () => { const g = grp(); if (g && !g.members.includes(b.dataset.grpin)) g.members.push(b.dataset.grpin); saveG(); }));
    el.querySelectorAll('[data-grpout]').forEach(b => b.addEventListener('click', () => { const g = grp(); if (g) g.members = g.members.filter(x => x !== b.dataset.grpout); saveG(); }));
    on('#grpTicket', 'submit', (e) => {
      e.preventDefault();
      try {
        const f = St.decodeTicket(e.target.c.value, Date.now()); if (f.id && f.id === TL.S.profile.id) throw new Error('That is your own code');
        let have = TL.S.friends.find(x => (f.id && x.id === f.id) || (!f.id && x.name === f.name));
        if (have) Object.assign(have, f, { id: have.id }); else { if (!f.id) f.id = TL.uid(); TL.S.friends.push(f); have = f; }
        const g = grp(); if (g && !g.members.includes(have.id)) g.members.push(have.id);
        gerr = ''; TL.toast(have.name + ' is in the group');
      } catch (x) { gerr = x.message; }
      saveG();
    });
    on('#copyGrp', 'click', () => { const g = grp(); if (g) copy(St.encodeGroup(g), null, 'Group code copied. Send it to your group'); });
    on('#leaveGrp', 'click', () => { const g = grp(); if (!g || !confirm('Leave ' + g.name + '? Your friends stay on your board.')) return; TL.S.groups = TL.S.groups.filter(x => x !== g); openGroup = null; saveG(); });
    // battles
    on('#newDuel', 'click', () => {
      const q = St.duelQuestions(St.makeTest(material(), { n: 20, seed: Date.now() % 1e9, kinds: ['mc', 'tf'] }));
      if (q.length < 3) { derr = 'Not enough to quiz on yet. Add a deck with 4 or more cards, or a page with definitions in Notes.'; render(el); return; }
      startQuiz(q, null); render(el);
    });
    // a duel on one chosen file: the questions come only from it, and it is kept in Notes too
    on('#pdfDuel', 'change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      TL.toast('Reading ' + file.name);
      try {
        const got = await TL.files.read(file);
        const src = { id: TL.uid(), title: got.title, text: got.text, added: Date.now(), kind: got.kind, file: got.file, subjectId: null };
        TL.S.sources.push(src); TL.save();
        const q = St.duelQuestions(St.makeTest({ sources: [src], cards: [], decks: [] }, { n: 20, seed: Date.now() % 1e9, kinds: ['mc', 'tf'] }));
        if (q.length < 3) { derr = 'Could not make enough questions from ' + src.title + '. Try a file with definitions or explanations.'; render(el); return; }
        startQuiz(q, null); render(el);
      } catch (x) { derr = x.message; render(el); }
    });
    on('#takeF', 'submit', (e) => {
      e.preventDefault();
      try { const d = St.decodeDuel(e.target.c.value, Date.now()); if (d.id && d.id === TL.S.profile.id) throw new Error('That is your own duel. Send it to a friend'); startQuiz(d.q, d); }
      catch (x) { derr = x.message; }
      render(el);
    });
    el.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
      if (!quiz || quiz.lock) return;
      const q = quiz.q[quiz.i], pick = +b.dataset.opt, ok = pick === q.a;
      quiz.lock = true; quiz.right[quiz.i] = ok;
      b.classList.add(ok ? 'ok' : 'no');
      if (!ok) { const r = el.querySelector('[data-opt="' + q.a + '"]'); if (r) r.classList.add('ok'); }
      setTimeout(() => { if (!quiz) return; quiz.lock = false; quiz.i++; if (quiz.i >= quiz.q.length) finishQuiz(); render(el); }, ok ? 450 : 900);
    }));
    on('#quitDuel', 'click', () => { quiz = null; render(el); });
    on('#copyDuel', 'click', () => copy(done.code, '#duelCode', 'Duel code copied. Send it to a friend'));
    on('#backBattles', 'click', () => { done = null; view = 'battles'; render(el); });
    on('#rematch', 'click', () => { const q = done.q; done = null; startQuiz(q, null); render(el); });
  }

  TL.rooms.ranks = { render, leave() { err = ''; derr = ''; quiz = null; clearInterval(ticker); } };
})(window.TL = window.TL || {});
