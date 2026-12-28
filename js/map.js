/* The term map. Each subject is a line leaving the "Today" interchange and
   running to its exam station, placed by date. A train sits at studied/target.
   The one authored motion in the app: trains slide out to their place. */
(function (TL) {
  const L = TL.logic;
  const W = 1100, LEFT = 96, RIGHT = 150, ROW = 74, TOP = 64, BUNDLE = 14;

  function horizonDays(subs) {
    const d = subs.filter(s => s.exam).map(s => TL.daysUntil(s.exam));
    return Math.max(21, Math.ceil((Math.max(0, ...d) + 4) / 7) * 7);
  }

  function render(svgHost) {
    const subs = TL.S.subjects;
    if (!subs.length) { svgHost.innerHTML = ''; return; }
    const H = TOP + (subs.length - 1) * ROW + 52;
    const days = horizonDays(subs);
    const x0 = LEFT + 120, x1 = W - RIGHT;
    const xFor = (d) => x0 + (x1 - x0) * Math.min(1, Math.max(0, d) / days);
    const midY = TOP + (subs.length - 1) * ROW / 2;
    const esc = TL.esc;
    let g = '';

    // Week grid
    // a date every week when there is room, every 2 or more weeks when the term is long: labels never touch
    const every = 7 * Math.max(1, Math.ceil(64 / (7 * (x1 - x0) / Math.max(1, days))));
    for (let d = 0; d <= days; d += every) {
      const x = xFor(d);
      const label = d === 0 ? 'Today' : TL.fmtDate(Date.now() + d * L.DAY);
      g += '<line x1="' + x + '" y1="34" x2="' + x + '" y2="' + (H - 16) + '" stroke="var(--line)" stroke-width="1" ' + (d ? 'stroke-dasharray="3 5"' : '') + '/>';
      g += '<text class="gridTxt" x="' + x + '" y="24" text-anchor="middle">' + esc(label) + '</text>';
    }

    const paths = [];
    subs.forEach((s, i) => {
      const yb = midY + (i - (subs.length - 1) / 2) * BUNDLE; // bundled at the interchange
      const y = TOP + i * ROW;
      const dy = Math.abs(y - yb);
      const bendX = LEFT + 40;
      const endX = s.exam ? xFor(TL.daysUntil(s.exam)) : x1;
      const startDiag = Math.min(bendX + dy, endX - 10);
      const d = 'M' + (LEFT + 6) + ' ' + yb + ' H' + bendX + ' L' + startDiag + ' ' + y + ' H' + endX;
      paths.push({ s, d, y, endX });
      g += '<path d="' + d + '" fill="none" stroke="' + esc(s.color) + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
    });

    // Interchange capsule
    const capTop = midY - (subs.length - 1) * BUNDLE / 2 - 12, capH = (subs.length - 1) * BUNDLE + 24;
    g += '<rect x="' + (LEFT - 6) + '" y="' + capTop + '" width="24" height="' + capH + '" rx="12" fill="var(--panel)" stroke="var(--ink)" stroke-width="4"/>';
    g += '<text class="stName" x="' + (LEFT - 18) + '" y="' + (midY + 7) + '" text-anchor="end">Now</text>';

    paths.forEach(({ s, y, endX }) => {
      const mins = TL.subjectMinutes(s.id), hrs = mins / 60;
      const name = esc(s.name);
      if (s.exam) {
        const dl = TL.daysUntil(s.exam);
        g += '<circle cx="' + endX + '" cy="' + y + '" r="11" fill="var(--panel)" stroke="var(--ink)" stroke-width="5"/>';
        g += '<text class="stName" x="' + (endX + 20) + '" y="' + (y + 1) + '">' + name + '</text>';
        g += '<text x="' + (endX + 20) + '" y="' + (y + 19) + '" font-size="13">' + (dl === 0 ? 'Exam today' : dl < 0 ? 'Exam passed' :'Exam in ' + dl + ' day' + (dl === 1 ? '' : 's')) + '</text>';
      } else {
        g += '<path d="M' + (endX + 6) + ' ' + (y - 9) + ' v18" stroke="' + esc(s.color) + '" stroke-width="4" stroke-linecap="round"/>';
        g += '<text class="stName" x="' + (endX + 20) + '" y="' + (y + 1) + '">' + name + '</text>';
        g += '<text x="' + (endX + 20) + '" y="' + (y + 19) + '" font-size="13">No exam set</text>';
      }
      g += '<g class="train" data-id="' + esc(s.id) + '"><rect x="-17" y="-9" width="34" height="18" rx="5" fill="var(--ink)"/><rect x="-11" y="-4" width="22" height="5" rx="1.5" fill="' + esc(s.color) + '"/><circle cx="12" cy="0" r="0" /></g>';
      g += '<text class="trainLbl num" data-id="' + esc(s.id) + '" font-size="13" text-anchor="middle">' + esc(hrs >= s.target ? 'Target met, ' + Math.round(hrs) + 'h' : (Math.round(hrs * 10) / 10) + ' of ' + s.target + 'h') + '</text>';
    });

    svgHost.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svgHost.innerHTML = '<title>Term map: each subject line runs from now to its exam</title>' + g;

    // Place trains along their paths
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ns = 'http://www.w3.org/2000/svg';
    paths.forEach(({ s, d }) => {
      const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d);
      const len = p.getTotalLength();
      const frac = Math.min(1, TL.subjectMinutes(s.id) / 60 / Math.max(1, s.target));
      const from = 24, to = Math.max(from, (len - 22) * frac);
      const train = svgHost.querySelector('.train[data-id="' + CSS.escape(s.id) + '"]');
      const lbl = svgHost.querySelector('.trainLbl[data-id="' + CSS.escape(s.id) + '"]');
      const place = (at) => {
        const a = p.getPointAtLength(at), b = p.getPointAtLength(Math.min(len, at + 1));
        const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        train.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') rotate(' + ang + ')');
        // keep the label inside the map and clear of "Now": anchor it to whichever side has room
        // each label rides above its own line's straight part, so two trains near "Now" never pile their labels together
        const last = p.getPointAtLength(len), rowY = last.y, lx = Math.max(a.x + 22, x0 + 6), end = lx + 118 > last.x + 8; // the subject's name starts just past the end of the line
        lbl.setAttribute('text-anchor', end ? 'end' : 'start');
        lbl.setAttribute('x', end ? a.x - 22 : lx); lbl.setAttribute('y', rowY - 12);
      };
      if (reduce || !TL.mapAnimate) { place(to); return; }
      const t0 = performance.now(), dur = 900;
      const ease = (t) => 1 - Math.pow(1 - t, 4);
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        place(from + (to - from) * ease(t));
        if (t < 1) requestAnimationFrame(step);
      };
      place(from); requestAnimationFrame(step);
    });
    TL.mapAnimate = false;
  }

  TL.map = { render };
  TL.mapAnimate = true; // first paint of the session animates once
})(window.TL = window.TL || {});
