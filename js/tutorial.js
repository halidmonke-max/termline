/* A short first-time tour for a new account: five stops, a spotlight on each, Kapi explaining.
   Shown once per account (termline.tut.<id>), skippable at any step, and it can be replayed from You. */
(function (TL) {
  const STEPS = [
    ['#hscene', 'This is your carriage', 'Kapi lives here and studies with you. Tap Kapi any time for a hop.'],
    ['#board', 'Board the train', 'Pick how long, then board. Every focused minute moves the train 1 km down the line, and stations give stamps.'],
    ['#nav a[data-room="study"]', 'Study', 'Cards, notes from your PDFs, practice tests and today\'s plan all live here.'],
    ['#nav a[data-room="shop"]', 'Your train', 'Step inside your carriages. Press Decorate, then tap a plus spot to fill it.'],
    ['#nav a[data-room="store"]', 'Shop', 'Every price in one place: decor, outfits and carriages, how stamps are earned, and stamp packs.'],
    ['#nav a[data-room="you"]', 'You', 'Your log, friends and duels, and the study brain that writes smarter notes.'],
  ];
  const key = () => 'termline.tut.' + ((TL.accounts && TL.accounts.current()) || 'main');
  const get = () => { try { return localStorage.getItem(key()); } catch (e) { return null; } };
  const done = () => { try { localStorage.setItem(key(), 'done'); } catch (e) { /* storage blocked */ } };
  let box = null, at = 0;
  function show() {
    const [sel, title, text] = STEPS[at];
    const t = [...document.querySelectorAll(sel)].find(n => n.getBoundingClientRect().width > 0);
    if (!t) { if (++at < STEPS.length) return show(); return end(); }
    t.scrollIntoView({ block: t.getBoundingClientRect().height > innerHeight * .6 ? 'start' : 'center' });
    const r = t.getBoundingClientRect(), pad = 8;
    box.querySelector('.tutHole').style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px';
    const tip = box.querySelector('.tutTip'), below = r.top < innerHeight / 2;
    tip.innerHTML = '<span class="tutStep">' + (at + 1) + ' of ' + STEPS.length + '</span><h3>' + title + '</h3><p>' + text + '</p>' +
      '<div class="row"><button class="ghost sm" id="tutSkip">Skip tour</button><button class="sig sm" id="tutNext">' + (at === STEPS.length - 1 ? 'Start studying' : 'Next') + '</button></div>';
    tip.style.left = Math.max(12, Math.min(innerWidth - 332, r.left + r.width / 2 - 160)) + 'px';
    // always fully on screen: below the target if it fits, else above, else pinned to the bottom of the screen
    const th = tip.offsetHeight, fitsBelow = r.bottom + 18 + th <= innerHeight - 12, fitsAbove = r.top - 18 - th >= 12;
    const top = fitsBelow ? r.bottom + 18 : fitsAbove ? r.top - 18 - th : innerHeight - th - 16;
    tip.style.top = Math.max(12, Math.min(innerHeight - th - 12, top)) + 'px';
    void below;
    requestAnimationFrame(() => { const h = tip.offsetHeight, t0 = parseFloat(tip.style.top); if (t0 + h > innerHeight - 12) tip.style.top = Math.max(12, innerHeight - h - 12) + 'px'; }); // re-check once fonts and layout settle
    tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in');
    tip.querySelector('#tutNext').onclick = () => { if (++at < STEPS.length) show(); else end(); };
    tip.querySelector('#tutSkip').onclick = end;
    tip.querySelector('#tutNext').focus();
  }
  function end() { done(); if (box) { box.remove(); box = null; } }
  function start() {
    if (box) return;
    if (location.hash !== '#home') location.hash = '#home';
    at = 0;
    box = document.createElement('div'); box.className = 'tut'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Termline tour');
    box.innerHTML = '<div class="tutHole"></div><div class="tutTip"></div>';
    document.body.appendChild(box);
    setTimeout(show, 450);
    addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && box) { end(); removeEventListener('keydown', esc); } });
  }
  function maybe() { if (get() === 'todo' && !document.querySelector('.gate')) start(); }
  TL.tutorial = { start, maybe };
})(window.TL = window.TL || {});
