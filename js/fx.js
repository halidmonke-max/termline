/* Little moments: a confetti burst for wins (arriving, buying, a good test, a new deck or note).
   Pure CSS animation on a few throwaway spans; nothing happens when reduced motion is asked for. */
(function (TL) {
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLS = ['#f2ab45', '#f4908a', '#9fd07a', '#6f9fb3', '#c9a0dc', '#ffe07a'];
  /* at: an element (burst from its middle) or {x, y} in page pixels. */
  function burst(at, n) {
    if (calm() || !at) return;
    const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, top: at.y, width: 0, height: 0 };
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const box = document.createElement('div');
    box.className = 'fxBurst'; box.setAttribute('aria-hidden', 'true');
    box.style.left = x + 'px'; box.style.top = y + 'px';
    n = n || 16;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'), a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = 50 + Math.random() * 70;
      s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(a) * d - 30).toFixed(0) + 'px');
      s.style.setProperty('--rot', (Math.random() * 540 - 270).toFixed(0) + 'deg');
      s.style.background = COLS[i % COLS.length];
      if (i % 3 === 0) s.className = 'round';
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1100);
  }
  TL.fx = { burst };
})(window.TL = window.TL || {});
