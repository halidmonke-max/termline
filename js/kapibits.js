/* The buddy, wherever a page needs a friendly face: TL.kapiPic(mood). It is the student's own animal.
   'idle' and 'walk' are short films (js swaps the frame); 'yes' hops, 'no' tips its head, 'sleep' rests. */
(function (TL) {
  const calm = () => TL.lite || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const animal = () => (TL.accounts && TL.accounts.animal && TL.accounts.animal()) || 'capy';
  const src = (a, film, n) => 'img/kapi/f/' + (a === 'capy' ? (film === 'idle' || film === 'walk' ? film : 'capy_' + film) : a + '_' + film) + '_' + String(film === 'idle' && a === 'capy' ? 2 * n - 1 : n).padStart(2, '0') + '.png';
  const LEN = { idle: 24, walk: 12, sleep: 12 }, ready = {};
  function load(a, film) { // the whole film first, so frames never blink
    const k = a + film; if (ready[k]) return ready[k] === true; ready[k] = 1; let left = LEN[film];
    for (let i = 1; i <= LEN[film]; i++) { const im = new Image(); im.onload = () => { if (!--left) ready[k] = true; }; im.onerror = () => { ready[k] = 2; }; im.src = src(a, film, i); }
    return false;
  }
  TL.kapiPic = (mood, cls) => { const a = animal(), film = mood === 'walk' ? 'walk' : mood === 'sleep' ? 'sleep' : 'idle'; return '<img class="kp kp-' + (mood || 'idle') + (cls ? ' ' + cls : '') + '" data-a="' + a + '" data-film="' + film + '" src="' + src(a, film, 1) + '" alt="" width="190" height="190">'; };
  let t = 0;
  setInterval(() => {
    if (document.hidden) return; const all = document.querySelectorAll('img.kp[data-film]'); if (!all.length || calm()) return; t++;
    all.forEach(im => { const f = im.dataset.film, a = im.dataset.a; if (!im.offsetParent || !load(a, f) || (f !== 'walk' && t % 2)) return; im.src = src(a, f, 1 + (Math.floor(f === 'walk' ? t : t / 2) % LEN[f])); });
  }, 90);

  /* ---------- The buddy on the platform ----------
     On every page the student's animal walks in and waits beside the little train. Tap it and it says one true thing
     about today: cards due, the next exam, the time ridden. It stands still in between, so it costs nothing. */
  let said = -1;
  function news() {
    const S = TL.S, out = [], now = Date.now(), due = S.cards.filter(c => c.sched.state !== 'new' && c.sched.due <= now).length, day = 864e5, min = TL.todayMinutes(), st = TL.streakNow().count;
    const ex = S.subjects.filter(s => s.exam && s.exam > now - day).map(s => [s.name, Math.ceil((new Date(s.exam).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / day)]).sort((a, b) => a[1] - b[1])[0];
    if (due) out.push(due === 1 ? 'One card is due. It takes a moment.' : due + ' cards are due, about ' + Math.max(1, Math.round(due * .15)) + ' min.');
    if (ex && ex[1] >= 0) out.push(ex[1] === 0 ? ex[0] + ' is today. You can do this.' : ex[1] === 1 ? ex[0] + ' is tomorrow.' : ex[0] + ' is in ' + ex[1] + ' days.');
    const weak = S.tests.length && TL.study ? (TL.study.weakness(S, now).weakTopics || []).find(t => t.topic !== 'General') : null; if (weak) out.push('Let us practise ' + weak.topic + ' again.');
    out.push(min ? 'We rode ' + TL.fmtMin(min) + ' today.' : 'We have not ridden yet today.'); if (st > 1) out.push(st + ' days in a row!');
    if (TL.study && TL.study.journeyAt) { const j = TL.study.journeyAt(TL.totalKm()); if (j.next) out.push(j.next.name + ' is ' + j.toNext + ' minutes of studying away.'); }
    return out;
  }
  TL.platformBuddy = (strip, arrived) => {
    if (strip.querySelector('.platBuddy')) return; const a = animal(), walk = arrived && !calm();
    strip.insertAdjacentHTML('beforeend', '<button class="platBuddy' + (walk ? ' walkIn' : '') + '" aria-label="Ask ' + (TL.kapiArt ? 'your ' + TL.kapiArt.SPECIES[a].name.toLowerCase() : 'Kapi') + ' how today is going"><img src="' + src(a, 'idle', 1) + '" alt="" width="190" height="190"></button><span class="platSay" role="status"></span>');
    const b = strip.querySelector('.platBuddy'), im = b.firstChild, say = strip.querySelector('.platSay');
    if (walk && load(a, 'walk')) { let n = 0; const t = setInterval(() => { im.src = src(a, 'walk', 1 + n++ % LEN.walk); if (n > 11 || !im.isConnected) { clearInterval(t); im.src = src(a, 'idle', 1); } }, 75); }
    b.addEventListener('click', () => { const l = news(); said = (said + 1) % l.length; say.textContent = l[said]; say.classList.add('on'); b.classList.remove('walkIn', 'hop'); void b.offsetWidth; b.classList.add('hop'); clearTimeout(b._t); b._t = setTimeout(() => say.classList.remove('on'), 4600); });
  };

  /* Every "nothing here yet" box gets the buddy: asleep when it waits for you, hopping when you have just finished something. */
  let due = 0;
  function visitEmpty() {
    due = 0; document.querySelectorAll('.room.on .empty:not(.hasKapi):not(.kapiEmpty):not(.hubExams)').forEach(n => { n.classList.add('hasKapi'); n.insertAdjacentHTML('afterbegin', TL.kapiPic(/complete|cleared|nothing due/i.test(n.textContent) ? 'yes' : 'sleep')); });
  }
  addEventListener('load', () => { const m = document.querySelector('.room') && document.querySelector('.room').parentNode; if (m) { new MutationObserver(() => { if (!due) due = requestAnimationFrame(visitEmpty); }).observe(m, { childList: true, subtree: true }); visitEmpty(); } });
})(window.TL = window.TL || {});
