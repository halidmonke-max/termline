/* Kapi wanders the carriage while you are not studying.
   Kapi sits for a while, then waddles to a free spot on the floor, never through furniture,
   and is redrawn in front of or behind things as it moves (the room is painted back to front).
   Tap Kapi for a happy hop. Nothing moves when the system asks for reduced motion. */
(function (TL) {
  const SPEED = 0.85; // tiles per second
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start(svg) {
    const kapi = svg && svg.querySelector('.walker');
    if (!kapi || svg._walk) return;
    const layer = kapi.closest('.layer'), iso = TL.iso.iso;
    const foot = [...svg.querySelectorAll('.layer[data-fp]')].map(g => g.dataset.fp.split(',').map(Number));
    let c = +kapi.dataset.c, r = +kapi.dataset.r, target = null, wait = 1500 + Math.random() * 2500, last = performance.now(), faceRight = true;

    // stay on the open floor in the middle of the carriage: never at the front edge (where Kapi would cover the room),
    // never squeezed against the walls, and a clear gap around every piece of furniture
    const blocked = (x, y) => x < 1.1 || y < 1.25 || x > TL.iso.COLS - 1.1 || y > TL.iso.ROWS - .85 ||
      foot.some(([fc, fr, fw, fd]) => x > fc - .6 && x < fc + fw + .6 && y > fr - .6 && y < fr + fd + .6);
    const clear = (x0, y0, x1, y1) => { for (let i = 1; i <= 12; i++) { const t = i / 12; if (blocked(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; } return true; };
    function pick() {
      for (let i = 0; i < 24; i++) {
        const x = 1.1 + Math.random() * (TL.iso.COLS - 2.2), y = 1.25 + Math.random() * (TL.iso.ROWS - 2.1);
        if (Math.hypot(x - c, y - r) > 1.2 && !blocked(x, y) && clear(c, r, x, y)) return { c: x, r: y };
      }
      return null;
    }
    if (blocked(c, r)) { // the resting spot is inside a gap around furniture: start from the nearest open floor instead
      let best = null;
      for (let x = 1.1; x <= TL.iso.COLS - 1.1; x += .25) for (let y = 1.25; y <= TL.iso.ROWS - .85; y += .25) if (!blocked(x, y) && (!best || Math.hypot(x - c, y - r) < Math.hypot(best[0] - c, best[1] - r))) best = [x, y];
      if (best) { c = best[0]; r = best[1]; }
    }
    const others = [...svg.querySelectorAll('.layer:not([data-kapi])')]; // the room's things never change while Kapi walks
    let seen = true, checks = 0;
    function draw() {
      const p = iso(c, r);
      kapi.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + (p[1] + 4).toFixed(1) + ') scale(.26)');
      // keep the painter's order: go just before the first thing that is in front of Kapi
      const depth = c + r + .8;
      const ahead = others.find(g => +g.dataset.depth > depth);
      if (ahead) { if (layer.nextElementSibling !== ahead) svg.insertBefore(layer, ahead); }
      else if (svg.lastElementChild !== layer) svg.appendChild(layer);
    }
    function tick(now) {
      if (!svg.isConnected) { svg._walk = null; return; }
      // rest while the tab is hidden or the room is scrolled away: no wasted work, no lag
      if (++checks % 15 === 0) { const b = svg.getBoundingClientRect(); seen = !document.hidden && b.width > 0 && b.bottom > 0 && b.top < innerHeight; }
      if (!seen) { last = now; svg._walk = requestAnimationFrame(tick); return; }
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      const sc = svg.closest('.carriage');
      if (sc && !sc.classList.contains('st-idle')) { svg._walk = requestAnimationFrame(tick); return; }
      if (!target) {
        wait -= dt * 1000;
        if (wait <= 0) {
          target = pick();
          if (target) {
            const p0 = iso(c, r), p1 = iso(target.c, target.r);
            if (Math.abs(p1[0] - p0[0]) > 2) faceRight = p1[0] > p0[0];
            kapi.classList.toggle('left', !faceRight);
            kapi.classList.add('walking'); kapi.classList.remove('dozy');
          } else wait = 2000;
        }
      } else {
        const dx = target.c - c, dy = target.r - r, d = Math.hypot(dx, dy), step = SPEED * dt;
        if (d <= step) {
          c = target.c; r = target.r; target = null;
          kapi.classList.remove('walking');
          wait = 3000 + Math.random() * 6000;
          if (Math.random() < .25) { kapi.classList.add('dozy'); wait += 5000; }
        } else { c += dx / d * step; r += dy / d * step; }
        draw();
      }
      svg._walk = requestAnimationFrame(tick);
    }
    kapi.style.cursor = 'pointer';
    kapi.addEventListener('click', (e) => {
      e.stopPropagation();
      kapi.classList.remove('dozy', 'boop'); void kapi.getBBox(); kapi.classList.add('boop');
      const p = iso(c, r), heart = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      heart.setAttribute('d', 'M' + p[0] + ' ' + (p[1] - 52) + 'c-4-6-14-4-12 4c1 5 12 11 12 11s11-6 12-11c2-8-8-10-12-4z');
      heart.setAttribute('class', 'heartPop'); heart.setAttribute('fill', '#f06b7a'); svg.appendChild(heart);
      setTimeout(() => heart.remove(), 1000); setTimeout(() => kapi.classList.remove('boop'), 700);
    });
    if (reduce()) return;
    draw();
    svg._walk = requestAnimationFrame(tick);
  }

  /* Every animal answers a tap with a hop and a heart: studying at the desk, napping, or in the whole-train strip.
     (A walking one has its own handler above, which also stops the click.) */
  document.addEventListener('click', (e) => {
    const k = e.target.closest && e.target.closest('.isoKapi');
    if (!k || k.classList.contains('walker')) return;
    e.stopPropagation(); e.preventDefault(); // a tap on the animal is a pat, not "step into this carriage"
    k.classList.remove('boop'); void k.getBBox(); k.classList.add('boop');
    const svg = k.ownerSVGElement, b = k.getBBox(), m = k.getCTM(), r = svg && svg.getCTM();
    if (svg && m && r) {
      const pt = new DOMPoint(b.x + b.width / 2, b.y).matrixTransform(r.inverse().multiply(m));
      const heart = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      heart.setAttribute('d', 'M' + pt.x + ' ' + (pt.y - 4) + 'c-4-6-14-4-12 4c1 5 12 11 12 11s11-6 12-11c2-8-8-10-12-4z');
      heart.setAttribute('class', 'heartPop'); heart.setAttribute('fill', '#f06b7a'); svg.appendChild(heart);
      setTimeout(() => heart.remove(), 1000);
    }
    setTimeout(() => k.classList.remove('boop'), 700);
  }, true);
  TL.kapiWalk = { start };
})(window.TL = window.TL || {});
