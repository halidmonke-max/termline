/* The railway that ties the rooms together. Every room is a platform on one line:
   a platform badge beside the title, a strip of track under the header where a small
   train pulls in when you arrive, and a "next stop" link to the following room.
   Also the split-flap digits used by the Focus clock. */
(function (TL) {
  const STOPS = [
    ['line', 'Line', 'Terminus', '#d8372b'], ['focus', 'Focus', 'Quiet carriage', '#e3a400'], ['cards', 'Cards', 'Flash halt', '#1d6fd6'],
    ['sources', 'Sources', 'Library junction', '#178a52'], ['exam', 'Exam', 'Ticket inspection', '#c22f78'], ['words', 'Words', 'Phrasebook stop', '#0d8a8c'],
    ['ranks', 'Ranks', 'Departure board', '#c99a4b'], ['shop', 'Train', 'Depot', '#e0662e'], ['store', 'Shop', 'Station kiosk', '#d4502f'], ['log', 'Log', 'Logbook sidings', '#8d949e'],
  ];
  const esc = (s) => TL.esc(s);

  /* A small locomotive pulling one carriage for every carriage you own (at least one, at most eight). */
  function trainSVG(color, only) { // only: how many carriages to draw (0 = just the engine)
    const owned = (k) => !!TL.S && (TL.S.owned.includes(k) || !!(TL.supporter && TL.supporter.owns(k)));
    const n = only != null ? Math.max(0, Math.min(8, only)) : Math.max(1, Math.min(8, TL.capy ? TL.capy.ITEMS.filter(i => i.slot === 'place' && owned(i.key)).length : 1));
    const W = 44 + n * 50;
    let cars = '', wheels = [12, 30];
    for (let i = 0; i < n; i++) {
      const x = 46 + i * 50;
      cars += '<rect x="' + x + '" y="8" width="46" height="18" rx="5" fill="' + color + '" opacity="' + (i % 2 ? '.85' : '1') + '"/>' +
        [4, 16, 28].map(d => '<rect x="' + (x + d) + '" y="12" width="9" height="6" rx="1.5" fill="#fff3d6"/>').join('');
      wheels.push(x + 8, x + 38);
    }
    return '<svg class="miniTrain" viewBox="0 0 ' + W + ' 34" style="width:' + W + 'px" aria-hidden="true">' +
      '<g class="puff"><circle cx="18" cy="6" r="4" fill="#f3e8d2" opacity=".55"/><circle cx="11" cy="3" r="3" fill="#f3e8d2" opacity=".35"/></g>' + cars +
      '<path d="M4 26V14q0-6 6-6h20l10 8v10z" fill="#2a1e15"/><rect x="14" y="2" width="7" height="8" rx="1.5" fill="#2a1e15"/><rect x="22" y="11" width="8" height="6" rx="1.5" fill="#ffd27a"/>' +
      '<circle cx="4" cy="20" r="2.2" fill="#ffe7a8"/>' +
      wheels.map(x => '<circle cx="' + x + '" cy="27" r="3.6" fill="#1a120d" stroke="#c99a4b" stroke-width="1.2"/>').join('') + '</svg>';
  }

  let lastRoom = null, added = 0;
  /* Called by the router after a room renders. arrived: the user came from another room. */
  function dress(el, room) {
    while (added < TL.newStops.length) { const [after, stop] = TL.newStops[added++], at = STOPS.findIndex(x => x[0] === after); STOPS.splice(at < 0 ? 1 : at + 1, 0, stop); } // pages added by their own files (TL.addRoom)
    const i = STOPS.findIndex(s => s[0] === room); if (i < 0) return;
    const [, name, station, color] = STOPS[i], next = STOPS[(i + 1) % STOPS.length];
    const head = el.querySelector(':scope > .head'); if (!head) return;
    const group = (TL.TABS || []).find(t => t[2].includes(room) && (t[2].length > 2 || t[0] === 'ranks'));
    if (group && !el.querySelector(':scope > .subnav')) {
      const NAMES = { line: 'Plan', cards: 'Cards', sources: 'Notes', exam: 'Exam', words: 'Words', log: 'Logbook', ranks: 'Ranks' };
      TL.newStops.forEach(([, x]) => { NAMES[x[0]] = x[1]; });
      const rooms = group[2].filter(k => NAMES[k]);
      head.insertAdjacentHTML('beforebegin', '<nav class="subnav" aria-label="' + group[1] + '">' + (group[0] === 'study' ? '<a href="#study">All</a>' : '') +
        rooms.map(k => '<a href="#' + k + '"' + (k === room ? ' aria-current="page"' : '') + '>' + NAMES[k] + '</a>').join('') + '</nav>');
      const nav = el.querySelector(':scope > .subnav'), cur = nav && nav.querySelector('[aria-current]'); if (cur) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; // on a phone the row slides, with this page in the middle
    }
    const h1 = head.querySelector('h1');
    if (h1 && !h1.querySelector('.plat')) h1.insertAdjacentHTML('afterbegin', '<span class="plat" style="--line:' + color + '" title="Platform ' + (i + 1) + '" aria-hidden="true">' + (i + 1) + '</span>');
    let strip = el.querySelector(':scope > .platform');
    if (!strip) {
      head.insertAdjacentHTML('afterend', '<div class="platform" style="--line:' + color + '"><div class="rails">' + trainSVG(color) + '</div>' +
        '<div class="stopInfo"><span><b>Platform ' + (i + 1) + '</b> ' + esc(station) + '</span><a href="#' + next[0] + '">Next stop: ' + esc(next[1]) + ' <span aria-hidden="true">&rarr;</span></a></div></div>');
      strip = el.querySelector(':scope > .platform');
    }
    if (TL.platformBuddy) TL.platformBuddy(strip, lastRoom !== room);
    if (lastRoom !== room) { // pull in once per arrival, never on a re-render
      strip.classList.remove('pullin'); void strip.offsetWidth; strip.classList.add('pullin');
      el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
      setTimeout(() => el.classList.remove('enter'), 800); // or every later redraw would play the arrival again
    } else el.classList.remove('enter');
    lastRoom = room;
    document.documentElement.style.setProperty('--roomLine', color);
  }

  /* Split-flap digits: each character is its own tile, and only the tiles that change flip. */
  function flap(el, text) {
    if (!el) return;
    text = String(text);
    if (el.dataset.flap !== '1' || el.children.length !== text.length) {
      el.innerHTML = [...text].map(c => '<span class="' + (/\d/.test(c) ? 'tile' : 'sep') + '">' + esc(c) + '</span>').join('');
      el.dataset.flap = '1'; el.setAttribute('aria-label', text);
      return;
    }
    el.setAttribute('aria-label', text);
    [...text].forEach((c, i) => {
      const t = el.children[i];
      if (t.textContent === c) return;
      t.textContent = c;
      t.classList.remove('flip'); void t.offsetWidth; t.classList.add('flip');
    });
  }

  // Rooms rebuild their own HTML on many clicks; put the platform back each time, without a new arrival.
  document.querySelectorAll('.room').forEach(r => new MutationObserver(() => {
    if (r.classList.contains('on') && r.querySelector(':scope > .head') && !r.querySelector(':scope > .platform')) dress(r, r.id.slice(5));
  }).observe(r, { childList: true }));

  /* The loading bar for slow work: a little train running along the track, with what is happening under it. */
  function load(msg) {
    return '<div class="trainLoad" role="status" aria-live="polite"><div class="tlTrack" aria-hidden="true"><span class="tlTrain">' + trainSVG('#e0662e', 2) + '</span></div><p>' + esc(msg) + '</p></div>';
  }
  TL.trainLoad = load;
  /* Work that takes a while (a deck, a test, notes) keeps going when you open another page. A small train pill in
     the corner says what is being made, on every page, and a note says when it is ready. */
  const jobs = new Map(); let pill = null, jid = 0;
  function drawPill() {
    if (!jobs.size) { if (pill) { pill.remove(); pill = null; } return; }
    if (!pill) { pill = document.createElement('div'); pill.className = 'jobPill'; pill.setAttribute('role', 'status'); document.body.appendChild(pill); }
    const first = [...jobs.values()][0];
    pill.innerHTML = '<span class="jpTrain" aria-hidden="true">' + trainSVG('#e0662e', 1) + '</span><span>' + esc(first) + (jobs.size > 1 ? ' and ' + (jobs.size - 1) + ' more' : '') + '</span>';
  }
  function job(label) {
    const id = ++jid; jobs.set(id, label); drawPill();
    return (doneMsg) => { jobs.delete(id); drawPill(); if (doneMsg && TL.toast) TL.toast(doneMsg); };
  }
  TL.job = job;
  TL.train = { STOPS, dress, flap, trainSVG, load };
})(window.TL = window.TL || {});
