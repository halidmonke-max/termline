/* The view from the carriage window.
   The scenery only moves while a focus run is going: the train moves because you study.
   The sky is the run's progress bar: dusk at the start, deep night midway, dawn at the end.
   Themes follow the place Kapi rides in: hills, snow, coast, blossom, city. */
(function (TL) {
  const W = 1200, H = 300;

  // Periodic ridge line so two copies tile without a seam.
  function ridge(base, amps, seed) {
    let d = 'M0 ' + H + ' L0 ' + base;
    for (let x = 0; x <= W; x += 20) {
      let y = base;
      amps.forEach((a, i) => { y -= a * Math.sin((x / W) * Math.PI * 2 * (i + 1) + seed * (i + 1)); });
      d += ' L' + x + ' ' + y.toFixed(1);
    }
    return d + ' L' + W + ' ' + H + ' Z';
  }
  const ridgeY = (x, base, amps, seed) => amps.reduce((y, a, i) => y - a * Math.sin((x / W) * Math.PI * 2 * (i + 1) + seed * (i + 1)), base);
  function layer(cls, inner) {
    return '<g class="wl ' + cls + '"><g>' + inner + '</g><g transform="translate(' + W + ' 0)">' + inner + '</g></g>';
  }
  function seeded(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  function lights(n, y0, spread, seed, color) {
    const rnd = seeded(seed); let out = '';
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = y0 + rnd() * spread;
      out += '<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="' + (3 + rnd() * 4).toFixed(0) + '" height="3" rx="1" fill="' + (color || '#ffc768') + '" opacity="' + (0.5 + rnd() * 0.5).toFixed(2) + '"/>';
    }
    return out;
  }
  function trees(n, base, amps, seed, fill, h, rs) {
    const rnd = seeded(rs); let out = '';
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = ridgeY(x, base, amps, seed) + 3, t = h * (0.7 + rnd() * 0.6);
      out += '<path d="M' + x.toFixed(0) + ' ' + (y - t).toFixed(0) + 'l' + (t * 0.32).toFixed(1) + ' ' + t.toFixed(0) + 'h' + (-t * 0.64).toFixed(1) + 'z" fill="' + fill + '"/>';
    }
    return out;
  }
  function blossoms(n, base, amps, seed, rs) {
    const rnd = seeded(rs); let out = '';
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = ridgeY(x, base, amps, seed), r = 9 + rnd() * 9;
      out += '<rect x="' + (x - 1.5).toFixed(0) + '" y="' + (y - r).toFixed(0) + '" width="3" height="' + (r + 2).toFixed(0) + '" fill="#2a1a20"/><circle cx="' + x.toFixed(0) + '" cy="' + (y - r - 4).toFixed(0) + '" r="' + r.toFixed(0) + '" fill="' + (rnd() < 0.5 ? '#e8a3b8' : '#d98aa3') + '" opacity=".85"/>';
    }
    return out;
  }
  function skyline(seed, base, color, lit) {
    const rnd = seeded(seed); let out = '', x = 0;
    while (x < W) {
      const w = 26 + rnd() * 50, h = 30 + rnd() * 80;
      out += '<rect x="' + x.toFixed(0) + '" y="' + (base - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + (h + 60).toFixed(0) + '" fill="' + color + '"/>';
      for (let wy = base - h + 8; wy < base - 4; wy += 10) for (let wx = x + 5; wx < x + w - 6; wx += 9) if (rnd() < lit) out += '<rect x="' + wx.toFixed(0) + '" y="' + wy.toFixed(0) + '" width="4" height="4" fill="#ffd27a" opacity=".8"/>';
      x += w + 2 + rnd() * 6;
    }
    return out;
  }
  function poles() {
    let out = '';
    for (let x = 60; x < W; x += 400) out += '<rect x="' + x + '" y="196" width="5" height="104" fill="#0c0907"/><rect x="' + (x - 14) + '" y="204" width="33" height="4" rx="2" fill="#0c0907"/>';
    for (let x = 60; x < W; x += 400) out += '<path d="M' + (x + 2) + ' 206 Q' + (x + 202) + ' 228 ' + (x + 402) + ' 206" stroke="#0c0907" stroke-width="1.2" fill="none"/>';
    // a signal post with a lit lamp, once per tile
    out += '<g><rect x="760" y="214" width="4" height="70" fill="#0c0907"/><rect x="752" y="200" width="20" height="30" rx="5" fill="#0c0907"/><circle cx="762" cy="208" r="3.6" fill="#ff5a3c"/><circle cx="762" cy="208" r="9" fill="#ff5a3c" opacity=".25"/><circle cx="762" cy="221" r="3.2" fill="#2a2a2a"/></g>';
    return out;
  }
  function rails() {
    let s = '<rect x="0" y="284" width="' + W + '" height="16" fill="#0a0806"/>';
    for (let x = 0; x < W; x += 24) s += '<rect x="' + x + '" y="288" width="12" height="4" fill="#2a201a"/>';
    return s + '<rect x="0" y="285" width="' + W + '" height="2" fill="#6b5a48" opacity=".7"/>';
  }

  const THEMES = {
    hills: () => layer('far', '<path d="' + ridge(205, [14, 9, 5], 0.6) + '" fill="#2a2c3a" opacity=".9"/>') +
      layer('mid', '<path d="' + ridge(232, [10, 7, 6], 2.1) + '" fill="#1b1a20"/>' + trees(26, 232, [10, 7, 6], 2.1, '#141318', 22, 3) + lights(18, 222, 22, 7)) +
      layer('near', '<path d="' + ridge(268, [4, 3, 2], 4.2) + '" fill="#110d0a"/>' + poles()),
    snow: () => layer('far', '<path d="' + ridge(200, [16, 9, 5], 0.6) + '" fill="#8e9bb0"/>') +
      layer('mid', '<path d="' + ridge(232, [10, 7, 6], 2.1) + '" fill="#d4dbe4"/>' + trees(40, 232, [10, 7, 6], 2.1, '#2a3a3a', 26, 9) + lights(10, 226, 14, 3)) +
      layer('near', '<path d="' + ridge(268, [4, 3, 2], 4.2) + '" fill="#eef2f6"/>' + poles()),
    coast: () => layer('far', '<path d="' + ridge(196, [12, 6, 4], 1.4) + '" fill="#3c4a63"/><g><rect x="880" y="160" width="8" height="30" fill="#e9e2d0"/><path d="M878 160h12l-6-8z" fill="#c0392b"/><path d="M888 156L1000 146L1000 170Z" fill="#ffe7a8" opacity=".35"/></g>') +
      layer('mid', '<rect x="0" y="212" width="' + W + '" height="90" fill="#1d2b45"/>' + Array.from({ length: 30 }, (_, i) => '<rect x="' + ((i * 97) % W) + '" y="' + (218 + (i * 13) % 40) + '" width="' + (18 + (i * 7) % 30) + '" height="2" rx="1" fill="#8fb3d9" opacity=".35"/>').join('')) +
      layer('near', '<path d="' + ridge(270, [5, 3, 2], 4.2) + '" fill="#2a2118"/>' + poles()),
    blossom: () => layer('far', '<path d="' + ridge(205, [14, 9, 5], 0.6) + '" fill="#4b3550"/>') +
      layer('mid', '<path d="' + ridge(232, [10, 7, 6], 2.1) + '" fill="#2e2233"/>' + blossoms(22, 232, [10, 7, 6], 2.1, 5) + lights(10, 224, 18, 11)) +
      layer('near', '<path d="' + ridge(268, [4, 3, 2], 4.2) + '" fill="#1a1116"/>' + poles()),
    city: () => layer('far', skyline(4, 210, '#2a3048', 0.18)) +
      layer('mid', skyline(9, 240, '#161a2a', 0.3)) +
      layer('near', '<path d="' + ridge(270, [4, 3, 2], 4.2) + '" fill="#0b0d16"/>' + poles()),
  };

  let mounts = 0; // each window gets its own gradient id, or every sky reads the first one in the page
  function svg(theme) {
    const gid = 'sky' + (++mounts);
    let stars = '';
    const rnd = seeded(11);
    for (let i = 0; i < 70; i++) stars += '<circle cx="' + (rnd() * W).toFixed(0) + '" cy="' + (rnd() * 150).toFixed(0) + '" r="' + (rnd() < 0.15 ? 1.4 : 0.8) + '" fill="#fff4dd"/>';
    return '<svg class="winSvg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop class="s1" offset="0"/><stop class="s2" offset=".65"/><stop class="s3" offset="1"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + gid + ')"/>' +
      '<g class="stars">' + stars + '</g>' +
      '<circle class="moon" cx="668" cy="150" r="16" fill="#fbecc9"/><circle cx="676" cy="145" r="14.5" class="moonCut"/>' +
      (THEMES[theme] || THEMES.hills)() + layer('rail', rails()) +
      '</svg>';
  }

  // Sky colours at dusk, night and dawn: [top, middle, horizon]
  const SKY = [
    ['#3a2f4a', '#a4574a', '#e89a5c'],   // dusk
    ['#0d1424', '#1b2238', '#3a3346'],   // night
    ['#4a5d7a', '#d99a7a', '#f6d29a'],   // dawn
  ];
  const mix = (a, b, t) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
    return '#' + [16, 8, 0].map(sh => ch(sh).toString(16).padStart(2, '0')).join('');
  };
  function skyAt(p) {
    p = Math.max(0, Math.min(1, p));
    const [a, b, t] = p < 0.5 ? [SKY[0], SKY[1], p / 0.5] : [SKY[1], SKY[2], (p - 0.5) / 0.5];
    return a.map((c, i) => mix(c, b[i], t));
  }

  function setPhase(host, p) {
    const day = p === 'day', c = day ? ['#86bfe0', '#c3e0ec', '#f6ecd0'] : skyAt(p), q = (s) => host.querySelector(s); // 'day': a clear morning, for the light theme
    if (!q('.s1')) return;
    q('.s1').setAttribute('stop-color', c[0]);
    q('.s2').setAttribute('stop-color', c[1]);
    q('.s3').setAttribute('stop-color', c[2]);
    const night = 1 - Math.abs(p - 0.5) * 2; // 0 at dusk/dawn, 1 at midnight
    q('.stars').setAttribute('opacity', day ? 0 : (0.15 + night * 0.85).toFixed(2));
    q('.moonCut').setAttribute('fill', c[0]); q('.moonCut').setAttribute('opacity', day ? 0 : 1); // no bite out of it: a sun
    if (q('.isoLand')) q('.isoLand').setAttribute('opacity', day ? 0.5 : 1);
  }

  /* Mounts the window into host. moving: whether the train is running. p: 0..1 progress.
     opts.theme picks the scenery; changing it swaps the drawing. */
  function mount(host, moving, p, opts) {
    const theme = (opts && opts.theme) || 'hills';
    let el = host.querySelector('.winSvg');
    if (el && host.dataset.theme !== theme) { el.remove(); el = null; }
    if (!el) { host.insertAdjacentHTML('afterbegin', svg(theme)); host.dataset.theme = theme; }
    // Keep the moon clear of the text: the SVG is cropped to cover the host, so use the visible slice's top-right corner.
    const w = host.clientWidth || W, h = host.clientHeight || H;
    const scale = Math.max(w / W, h / H), visW = w / scale, visH = h / scale;
    const mx = Math.round(W / 2 + visW / 2 - 52), my = Math.round(H - visH + 44);
    const moon = host.querySelector('.moon'), cut = host.querySelector('.moonCut');
    moon.setAttribute('cx', mx); moon.setAttribute('cy', my); cut.setAttribute('cx', mx + 8); cut.setAttribute('cy', my - 5);
    host.classList.toggle('moving', !!moving);
    setPhase(host, moving ? p : 0.12);
  }

  TL.windowScene = { mount, setPhase, skyAt, THEMES: Object.keys(THEMES) };
})(window.TL = window.TL || {});
