/* Kapi's drawing: a front-facing, chubby capybara with a soft fur edge.
   Local coordinates: (0,0) is where Kapi sits on the seat; the head is near y -126.
   Every outfit is drawn in the same coordinates so it stacks on any look. */
(function (TL) {
  const O = '#3a2a20'; // outline ink, warm
  const f = (n) => n.toFixed(1);
  const P = (d, fill, w) => '<path d="' + d + '" fill="' + fill + '" stroke="' + O + '" stroke-width="' + (w || 3) + '" stroke-linejoin="round" stroke-linecap="round"/>';
  const mix = (a, b, t) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
  };

  /* A closed blob with a scalloped fur edge. pear > 0 widens the bottom; sq > 1 makes it squarer. */
  function fuzz(cx, cy, rx, ry, n, amp, pear, sq) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (sq || 2);
      const k = 1 + (i % 2 ? amp : -amp * 0.4), w = 1 + (pear || 0) * Math.max(0, s);
      pts.push([cx + Math.sign(c) * Math.pow(Math.abs(c), e) * rx * k * w, cy + Math.sign(s) * Math.pow(Math.abs(s), e) * ry * k]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    let d = 'M' + f(m0[0]) + ' ' + f(m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); d += 'Q' + f(pts[i][0]) + ' ' + f(pts[i][1]) + ' ' + f(m[0]) + ' ' + f(m[1]); }
    return d + 'Z';
  }
  const rr = (x, y, w, h, r) => 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + 'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) +
    'H' + (x + r) + 'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Z';

  const BODY = fuzz(0, -58, 62, 58, 46, 0.03, 0.14);
  const HEAD = fuzz(0, -126, 58, 46, 62, 0.018, 0, 3);

  /* ---------- Outfits ----------
     Drawn straight onto the mochi head: the top of the head is y -104, the eyes are at y -66, and a brim curves from
     (-50, -90) down to y -80 in the middle, so it wraps the forehead and never covers the eyes.
     Each hat comes in two parts: `under` goes on first, then the ears poke up through it, then `over` (the brim or band)
     covers the ears' roots. v is the view: front, back or side (the side hat is made smaller and tilted onto the head). */
  const L = (d, c, w, more) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>';
  const F = (d, c, more) => '<path d="' + d + '" fill="' + c + '"' + (more || '') + '/>';
  const C = (x, y, r, c, w) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + (w ? ' stroke="' + O + '" stroke-width="' + w + '"' : '') + '/>';
  const flower = (x, y, r, c, m) => { let g = ''; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - .3; g += C(f(x + Math.cos(a) * r * .95), f(y + Math.sin(a) * r * .95), f(r * .72), c, 1.8); } for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - .3; g += C(f(x + Math.cos(a) * r * .8), f(y + Math.sin(a) * r * .8), f(r * .55), c); } return g + C(x, y, f(r * .5), m || '#f2b632', 1.4); };
  const leafy = (x, y, l, a, c) => '<path d="M0 0Q' + l * .5 + ' ' + -l * .42 + ' ' + l + ' 0Q' + l * .5 + ' ' + l * .42 + ' 0 0Z" transform="translate(' + x + ' ' + y + ') rotate(' + a + ')" fill="' + c + '" stroke="' + O + '" stroke-width="1.8" stroke-linejoin="round"/>';
  const HATS = {
    beanie: () => ({
      under: P('M-50 -90C-56 -146 56 -146 50 -90Q0 -78 -50 -90Z', '#d95f2b', 3.4) + F('M20 -128C44 -120 49 -104 47 -89Q36 -85 25 -84C32 -100 30 -116 20 -128Z', '#b94a1c', ' opacity=".55"') +
        L('M-31 -92C-31 -112 -22 -124 -12 -130M-11 -88C-11 -108 -8 -122 -4 -131M11 -88C11 -108 8 -122 4 -131M31 -92C31 -112 22 -124 12 -130', '#b0451a', 2.4, ' opacity=".75"') +
        L('M-48 -108Q0 -96 48 -108', '#f6e8cd', 8) + L('M-42 -106l7 -3 7 6 7 -4 7 5 7 -4 7 4 7 -4 7 4 7 -5 7 4 7 -6', '#d95f2b', 2.2) +
        '<path d="' + fuzz(0, -136, 13, 12, 18, .07) + '" fill="#f6e8cd" stroke="' + O + '" stroke-width="3"/>' + L('M-5 -140q3 -4 8 -3', '#ffffff', 2.6),
      over: P('M-54 -98Q0 -85 54 -98Q57 -90 54 -84Q0 -71 -54 -84Q-57 -90 -54 -98Z', '#c9501f', 3.4) + L('M-42 -93v9M-30 -90v9M-18 -88v9M-6 -87v9M6 -87v9M18 -88v9M30 -90v9M42 -93v9', '#a53d14', 2.2, ' opacity=".8"') + L('M-48 -94Q0 -82 48 -94', '#ef8450', 2, ' opacity=".7"'),
    }),
    yuzu: () => ({ under: '', over: '<ellipse cx="1" cy="-102" rx="15" ry="4" fill="' + O + '" opacity=".22"/>' + P('M-15 -115C-16 -129 18 -130 18 -115C18 -103 9 -100 1 -100C-7 -100 -15 -104 -15 -115Z', '#f6b92c', 3.2) + F('M8 -102C16 -105 18 -112 16 -120C13 -110 8 -106 0 -102Z', '#dd9518', ' opacity=".7"') + L('M-9 -119q2 -4 6 -5', '#ffe9a8', 3.2) +
      [[-3, -110], [5, -108], [9, -115], [2, -117]].map(p => C(p[0], p[1], 1, '#d08a16')).join('') + L('M1 -126q1 -4 3 -6', '#5b4a2c', 3) + leafy(3, -130, 17, -18, '#6fa443') + L('M6 -131l10 -3', '#4d7a2c', 1.4) }),
    cap: (v) => ({
      under: P('M-50 -92C-64 -124 -40 -138 0 -138C40 -138 64 -124 50 -92Q0 -80 -50 -92Z', '#2b4066', 3.4) + F('M22 -136C50 -130 60 -118 49 -92Q40 -89 28 -87C38 -106 36 -122 22 -136Z', '#1c2c4a', ' opacity=".6"') + L('M-46 -116C-38 -127 -22 -131 -4 -131', '#5b77a8', 3, ' opacity=".8"') + (v === 'back' ? C(0, -136, 3.4, '#2b4066', 2.4) : ''),
      over: P('M-51 -101Q0 -88 51 -101L52 -88Q0 -75 -52 -88Z', '#8f2f2a', 3.2) + L('M-49 -98Q0 -85 49 -98M-49 -91Q0 -78 49 -91', '#f2c14e', 1.8) +
        (v === 'back' ? '' : v === 'side' ? P('M30 -90Q62 -92 80 -78Q60 -72 34 -81Z', '#17191f', 3) + L('M42 -86Q58 -87 70 -80', '#4a5160', 2.2) + badge(26, -106) : P('M-43 -87Q0 -76 43 -87Q38 -74 0 -72Q-38 -74 -43 -87Z', '#17191f', 3) + L('M-28 -80Q-12 -76.5 6 -77', '#4a5160', 2.2) + badge(0, -108)),
    }),
    beret: () => ({
      under: '<g transform="rotate(-7 0 -96)">' + P('M-50 -92C-72 -106 -46 -134 2 -134C50 -134 76 -112 52 -92Q0 -80 -50 -92Z', '#a52a40', 3.4) + F('M18 -133C52 -130 70 -112 51 -92Q38 -88 24 -87C44 -100 44 -120 18 -133Z', '#7f1c30', ' opacity=".6"') + L('M-42 -114C-34 -123 -20 -127 -6 -127', '#d65f74', 3.4, ' opacity=".8"') + L('M3 -133q-1 -6 3 -10', O, 4.4) + '</g>',
      over: '<g transform="rotate(-7 0 -96)">' + P('M-49 -97Q0 -84 50 -97L50 -89Q0 -76 -49 -89Z', '#6d1628', 3) + '</g>',
    }),
    phones: (v) => v === 'side' ? { under: '', over: '' } : ({ under: L('M-61 -66C-69 -142 69 -142 61 -66', O, 13) + L('M-61 -66C-69 -142 69 -142 61 -66', '#4a4f66', 7) + L('M-30 -114C-14 -123 14 -123 30 -114', O, 17) + L('M-30 -114C-14 -123 14 -123 30 -114', '#e58a6b', 11) + L('M-24 -118C-10 -123 4 -124 14 -122', '#f6b79d', 2.6),
      over: [-1, 1].map(k => '<g transform="translate(' + 63 * k + ' -58) scale(' + k + ' 1)"><path d="' + rr(-13, -17, 11, 34, 5) + '" fill="#3a3f52" stroke="' + O + '" stroke-width="3"/><path d="' + rr(-4, -20, 16, 40, 8) + '" fill="#e07a5f" stroke="' + O + '" stroke-width="3.2"/>' + L('M7 -12v14', '#f6b79d', 3) + '</g>').join('') }),
    flowers: () => ({ under: '', over: L('M-50 -92Q0 -78 50 -92', O, 7) + L('M-50 -92Q0 -78 50 -92', '#5f8f45', 3.6) + leafy(-38, -91, 15, 200, '#79ab58') + leafy(-22, -87, 14, 60, '#5f8f45') + leafy(20, -87, 14, 120, '#79ab58') + leafy(38, -91, 15, -30, '#5f8f45') + leafy(-8, -86, 13, 250, '#79ab58') + leafy(9, -86, 13, -60, '#5f8f45') +
      flower(-46, -94, 6.4, '#f7b7c6') + flower(-29, -89, 7.4, '#fff1d6') + flower(-10, -87, 6.4, '#cbaae6') + flower(9, -87, 8.4, '#f58ca6') + flower(29, -89, 6.6, '#ffe08a', '#d9822b') + flower(46, -94, 6.8, '#fff1d6') }),
    sunhat: () => ({
      under: P('M-84 -90C-78 -108 78 -108 84 -90C74 -76 -74 -76 -84 -90Z', '#d9b063', 3.2) + P('M-43 -94C-48 -142 48 -142 43 -94Q0 -82 -43 -94Z', '#edcb84', 3.4) + F('M18 -128C38 -122 43 -108 42 -94Q34 -90 24 -89C30 -104 28 -118 18 -128Z', '#cfa253', ' opacity=".55"') +
        L('M-39 -112Q0 -101 39 -112M-34 -120Q0 -111 34 -120M-22 -126Q0 -121 22 -126', '#c99b4c', 1.8, ' opacity=".8"'),
      over: F('M-83 -90C-60 -84 60 -84 83 -90C74 -75 -74 -75 -83 -90Z', '#edcb84') + L('M-84 -90C-74 -75 74 -75 84 -90', O, 3.2) + L('M-70 -85C-40 -78 40 -78 70 -85', '#c99b4c', 1.8, ' opacity=".8"') + P('M-44 -105Q0 -92 44 -105L44 -93Q0 -80 -44 -93Z', '#c0443a', 3) + L('M-40 -101Q0 -89 40 -101', '#e2776c', 2, ' opacity=".8"') + flower(30, -96, 5.4, '#fff7e8'),
    }),
    grad: () => ({
      under: P('M-47 -90C-49 -118 49 -118 47 -90Q0 -78 -47 -90Z', '#33343d', 3.4) + L('M-46 -95Q0 -83 46 -95', '#6a6d7c', 2.4),
      over: P('M-68 -115L0 -98L68 -115L68 -110L0 -92L-68 -110Z', '#17181d', 3) + P('M-68 -115L0 -134L68 -115L0 -98Z', '#26272e', 3.2) + L('M-52 -116L-2 -129', '#5d606e', 2.6, ' opacity=".8"') + C(0, -116, 4, '#f2c14e', 2) +
        '<g class="tassel">' + L('M0 -116Q30 -114 49 -108L50 -92', O, 5) + L('M0 -116Q30 -114 49 -108L50 -92', '#f2c14e', 2.6) + P('M46 -93h8l2 15q-6 3 -12 0z', '#f2c14e', 2.4) + L('M48.5 -86v7M52 -86v7', '#c08a1e', 1.4) + '</g>',
    }),
    crown: () => ({
      under: F('M-37 -98C-34 -110 34 -110 37 -98Z', '#a87414') + L('M-37 -98C-34 -110 34 -110 37 -98', O, 3),
      over: P('M-39 -92L-46 -124L-25 -108L-14 -132L0 -108L14 -132L25 -108L46 -124L39 -92Q0 -81 -39 -92Z', '#f4c64e', 3.4) + F('M24 -107L43 -119L37 -93Q28 -89 20 -88Z', '#d59a26', ' opacity=".55"') + L('M-37 -98Q0 -87 37 -98', '#c98d1f', 2.2) + L('M-40 -115l3 14', '#fff0b8', 3) +
        C(-46, -125, 4, '#fff0b8', 2.4) + C(-14, -133, 4, '#fff0b8', 2.4) + C(14, -133, 4, '#fff0b8', 2.4) + C(46, -125, 4, '#fff0b8', 2.4) + P('M0 -104l6 6 -6 7 -6 -7z', '#d1453b', 2) + C(-20, -98, 3.4, '#4a86c0', 1.8) + C(20, -98, 3.4, '#4a86c0', 1.8),
    }),
  };
  function badge(x, y) { return P('M' + (x - 19) + ' ' + (y - 3) + 'q10 -4 19 1q9 -5 19 -1q-6 8 -19 6q-13 2 -19 -6z', '#e0a63a', 1.8) + C(x, y, 7, '#f2c14e', 2.4) + C(x, y, 2.6, '#8f2f2a'); }
  const hatParts = (id, v) => (HATS[id] ? HATS[id](v || 'front') : { under: '', over: '' });
  const hat = (id) => { const h = hatParts(id); return h.under + h.over; };

  /* Neckwear sits in the fold under the chin (y -40 at the sides, -30 in the middle), behind the paws. */
  function neck(id, v) {
    const back = v === 'back', side = v === 'side';
    if (id === 'scarf' || id === 'greenscarf') {
      const s = id === 'scarf', c = s ? '#d95f2b' : '#4f8a5b', d = s ? '#b4481b' : '#39694a', p = s ? '#f6e8cd' : '#cfe0b4';
      if (side) return P('M17 -77C24 -54 22 -24 14 -3L-5 -1C4 -24 6 -56 -2 -79Q8 -82 17 -77Z', c, 3.2) + L('M1 -64l18 -1M4 -46l17 0M3 -28l17 2M-1 -12l17 3', p, 4.4) + P('M-2 -30C-14 -26 -22 -14 -20 0L-5 4C-6 -8 -2 -16 6 -20Z', c, 3) + L('M-17 -8l14 4', p, 4);
      const band = P('M-60 -47Q0 -21 60 -47Q65 -38 61 -29Q0 -1 -61 -29Q-65 -38 -60 -47Z', c, 3.4) + F('M-60 -35Q0 -8 60 -35L60 -30Q0 -3 -60 -30Z', d, ' opacity=".6"') +
        (s ? L('M-47 -41l-3 15M-28 -34l-2 16M-9 -30l-1 16M10 -30l1 16M29 -34l2 16M48 -41l3 15', p, 5) : L('M-52 -40l5 5 6 -1 5 5 6 -2 6 5 6 -2 6 4 6 -3 6 3 6 -4 6 2 6 -5 6 2 6 -5 6 1 6 -5', p, 2.4));
      return band + (back ? '' : P('M26 -27Q32 -30 42 -29C46 -16 48 -6 48 5L30 7C31 -6 30 -16 26 -27Z', c, 3.2) + (s ? L('M31 -14l14 -1M32 -3l15 -1', p, 4.4) : L('M31 -14l5 3 4 -3 5 2M32 -4l5 3 4 -3 6 2', p, 2.2)) + L('M33 7v5M38 7v5M44 6v5', d, 2.6) + P('M22 -34Q34 -39 44 -33Q46 -24 40 -20Q30 -17 23 -22Z', c, 3));
    }
    if (id === 'bowtie') return side ? '<g transform="translate(47 -26) scale(.62) translate(0 28)">' + bow() + '</g>' : back ? L('M-60 -42Q0 -16 60 -42', O, 8) + L('M-60 -42Q0 -16 60 -42', '#962c20', 4) : bow();
    if (id === 'lanyard') {
      const tick = (x, y, r) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' + P('M-15 0h30v7a3 3 0 0 0 0 6v8h-30v-8a3 3 0 0 0 0 -6z', '#fff7e4', 2.6) + F('M-13.5 1.500h27v4.500h-27z', '#d8372b') + L('M-8 11h11M-8 16h7', '#3a6ea5', 2.4) + C(8, 14.5, 2.2, '#f2c14e') + '</g>';
      if (side) return L('M20 -76C26 -58 32 -44 36 -34', O, 6) + L('M20 -76C26 -58 32 -44 36 -34', '#d8372b', 3) + '<g transform="translate(37 -34) scale(.8)">' + tick(0, 0, -4) + '</g>';
      const cord = 'M-59 -46Q-26 -30 0 -21Q26 -30 59 -46';
      return back ? L('M-60 -44Q0 -20 60 -44', O, 7) + L('M-60 -44Q0 -20 60 -44', '#d8372b', 3.6) : L(cord, O, 7) + L(cord, '#d8372b', 3.6) + tick(0, -20, 0);
    }
    if (id === 'bandana') {
      const dots = (a) => a.map(([x, y]) => C(x, y, 2.4, '#fff')).join('');
      if (side) return P('M16 -78C22 -56 21 -40 17 -30L46 -20C52 -28 48 -36 40 -38C28 -46 20 -60 22 -76Z', '#3a6ea5', 3.2) + dots([[24, -40], [35, -31], [25, -30], [21, -54]]);
      return P('M-60 -47Q0 -21 60 -47Q63 -40 60 -34Q0 -8 -60 -34Q-63 -40 -60 -47Z', '#3a6ea5', 3.2) + (back ? P('M-4 -22L-24 -6L-12 -3Z', '#2c578a', 2.8) + P('M4 -22L22 -4L10 -2Z', '#2c578a', 2.8) + C(0, -23, 7, '#3a6ea5', 3) : P('M-37 -31Q0 -14 37 -31L3 4Q0 6 -3 4Z', '#3a6ea5', 3.2) + dots([[-18, -18], [0, -14], [18, -18], [-8, -6], [8, -6]])) + dots([[-46, -35], [-28, -28], [28, -28], [46, -35]]);
    }
    if (id === 'watch') {
      const w = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-4 -17h8v5h-8z" fill="#c99a4b" stroke="' + O + '" stroke-width="2"/>' + C(0, 0, 13, '#e8c26a', 3) + C(0, 0, 9, '#fffaf0', 1.4) + L('M0 -6v1M6 0h-1M0 6v-1M-6 0h1', '#a5895a', 1.5) + L('M0 0v-5M0 0l4 2', O, 2) + '</g>';
      if (side) return L('M12 -40Q26 -20 40 -30', '#7a5520', 5) + L('M12 -40Q26 -20 40 -30', '#eac56d', 2.4, ' stroke-dasharray="3 3.5"') + w(41, -22, .72);
      return back ? '' : L('M-52 -40Q-18 -8 12 -20', '#7a5520', 5.5) + L('M-52 -40Q-18 -8 12 -20', '#eac56d', 2.8, ' stroke-dasharray="3 4"') + w(14, -14, .95);
    }
    return '';
  }
  const bow = () => P('M0 -28C-10 -42 -26 -44 -29 -38C-31 -32 -31 -22 -29 -17C-26 -11 -10 -14 0 -28Z', '#cf3f33', 3.2) + P('M0 -28C10 -42 26 -44 29 -38C31 -32 31 -22 29 -17C26 -11 10 -14 0 -28Z', '#cf3f33', 3.2) + L('M-10 -30l-10 -4M-10 -26l-10 5M10 -30l10 -4M10 -26l10 5', '#962c20', 2.6) + [[-22, -28], [22, -28]].map(p => C(p[0], p[1], 2, '#ffd9c8')).join('') + '<path d="' + rr(-7, -36, 14, 16, 5) + '" fill="#b23226" stroke="' + O + '" stroke-width="3"/>';

  /* Glasses find the eyes: the frog's are up on top of its head. */
  function face(id, sp, v) {
    const frog = sp === 'frog', x = frog ? 30 : 25, y = frog ? -100 : -66, r = frog ? 18.5 : 14;
    const lens = (cx, cy, k, frame, arm) => C(cx, cy, k, 'rgb(214 236 255 / .22)') + '<circle cx="' + cx + '" cy="' + cy + '" r="' + k + '" fill="none" stroke="' + O + '" stroke-width="5.4"/><circle cx="' + cx + '" cy="' + cy + '" r="' + k + '" fill="none" stroke="' + frame + '" stroke-width="2.4"/>' + L('M' + (cx - k * .45) + ' ' + (cy - k * .3) + 'l' + f(k * .3) + ' ' + f(-k * .3), '#fff', 2.2, ' opacity=".85"') + (arm || '');
    if (v === 'side') {
      const sx = frog ? 45 : 46, sy = frog ? -74 : -60, arm = L('M' + (sx - 9) + ' ' + (sy - 2) + 'L' + (sx - 24) + ' ' + (sy - 5), O, 3);
      if (id === 'round') return lens(sx, sy, frog ? 13 : 9.5, '#d9963a', arm);
      if (id === 'reading') return arm + P('M' + (sx - 10) + ' ' + (sy + 1) + 'h19a9.5 9 0 0 1 -19 0z', 'rgb(214 236 255 / .35)', 3) + L('M' + (sx - 10) + ' ' + (sy + 1) + 'h19', '#c0443a', 2.6);
      if (id === 'shades') return arm + P('M' + (sx - 11) + ' ' + (sy - 8) + 'h20q2 16 -8 17q-11 0 -12 -17z', '#23232b', 2.8) + L('M' + (sx - 6) + ' ' + (sy - 4) + 'h6', '#7d8296', 2.2);
      if (id === 'blush') return '<ellipse cx="50" cy="-42" rx="10" ry="6" fill="#f07a7a" opacity=".75"/>' + L('M46 -42l2 -3M51 -42l2 -3', '#d95b5b', 1.6);
      if (id === 'star') return '<g transform="translate(34 -41) scale(.9)">' + star() + '</g>';
      return '';
    }
    const bridge = L('M' + (-x + r - 1) + ' ' + (y - 2) + 'Q0 ' + (y - 9) + ' ' + (x - r + 1) + ' ' + (y - 2), O, 3), arms = frog ? '' : L('M' + (-x - r) + ' ' + (y - 3) + 'L-58 ' + (y - 6) + 'M' + (x + r) + ' ' + (y - 3) + 'L58 ' + (y - 6), O, 3);
    if (id === 'round') return arms + bridge + lens(-x, y, r, '#d9963a') + lens(x, y, r, '#d9963a');
    if (id === 'reading') { const h = y + (frog ? 3 : 1); return arms + bridge + [-x, x].map(c => P('M' + (c - r) + ' ' + h + 'h' + 2 * r + 'a' + r + ' ' + f(r * .85) + ' 0 0 1 ' + -2 * r + ' 0z', 'rgb(214 236 255 / .3)', 3.4) + L('M' + (c - r + 1) + ' ' + h + 'h' + (2 * r - 2), '#c0443a', 3)).join(''); }
    if (id === 'shades') { const k = r + 2, one = (c, m) => '<g transform="translate(' + c + ' ' + y + ') scale(' + m + ' 1)">' + P('M' + -k + ' -10Q0 -14 ' + (k + 2) + ' -12Q' + (k + 3) + ' ' + f(k * .8) + ' 2 ' + f(k * .85) + 'Q' + f(-k * .9) + ' ' + f(k * .8) + ' ' + -k + ' -10Z', '#23232b', 3.2) + '</g>'; return arms + L('M-10 ' + (y - 9) + 'H10', O, 5) + one(-x, -1) + one(x, 1) + L('M' + (-x - 7) + ' ' + (y - 5) + 'l7 -1M' + (x - 7) + ' ' + (y - 5) + 'l7 -1', '#8b90a6', 2.6); }
    if (id === 'blush') return [-39, 39].map(c => '<ellipse cx="' + c + '" cy="-50" rx="12" ry="7.5" fill="#f0716f" opacity=".72"/>' + L('M' + (c - 6) + ' -49l3 -4M' + (c - .5) + ' -49l3 -4M' + (c + 5) + ' -49l3 -4', '#c94c4c', 1.8)).join('');
    if (id === 'star') return '<g transform="translate(40 -49) rotate(10)">' + star() + '</g>';
    return '';
  }
  const star = () => P('M0 -10L3 -3.600L10 -2.800L4.9 2L6.2 9L0 5.500L-6.2 9L-4.9 2L-10 -2.800L-3 -3.600Z', '#ffd54a', 2.4) + L('M-3 -1l2 -3', '#fff6cf', 1.8);

  /* Kapi v5 and friends: soft mochi animals. One round, squishy loaf (wider than tall, no corners),
     sleepy dash eyes, rosy cheeks, tiny paws. Each animal changes only its ears, face and colours,
     so every carriage can have its own resident. Local coords: (0,0) is the ground; the top of the head is y -104.
     Poses: 'front' (sitting), 'back' (at the desk), 'sleep', 'side' (walking, facing right). */
  const MOCHI = fuzz(0, -52, 62, 52, 72, 0.006, 0.05, 2.25);
  const SIDE = fuzz(-4, -40, 62, 40, 64, 0.008, 0.1, 2.3);
  const SPECIES = {
    capy: { name: 'Capybara', fur: '#c99a6b', dark: '#8a6446' },
    cat: { name: 'Cat', fur: '#f0b070', dark: '#c4783c' },
    bunny: { name: 'Bunny', fur: '#f6eee6', dark: '#d9c6b6' },
    frog: { name: 'Frog', fur: '#9fd07a', dark: '#5f9a45' },
    panda: { name: 'Panda', fur: '#f8f5f0', dark: '#2e2a28' },
    duck: { name: 'Duck', fur: '#ffe07a', dark: '#e0a83a' },
  };
  const fit = (g, t) => g ? '<g transform="' + t + '">' + g + '</g>' : '';
  const SIDE_HAT_T = 'translate(21 -76) rotate(10) scale(.62) translate(0 90)'; // onto the head, which is at the right end of the side view
  const S = (d, fill, w) => '<path d="' + d + '" fill="' + fill + '" stroke="' + O + '" stroke-width="' + (w || 3.4) + '" stroke-linejoin="round" stroke-linecap="round"/>';

  /* Ears (or the frog's eye bumps), drawn behind the head. */
  function earsOf(sp, fur, dark, inner) {
    const pair = (fn) => '<g class="ear eL">' + fn(-1) + '</g><g class="ear eR">' + fn(1) + '</g>';
    switch (sp) {
      case 'cat': return pair(k => S('M' + 22 * k + ' -96L' + 46 * k + ' -122L' + 52 * k + ' -84Z', fur) + '<path d="M' + 32 * k + ' -98L' + 44 * k + ' -112L' + 46 * k + ' -92Z" fill="' + inner + '"/>');
      case 'bunny': return pair(k => S('M' + 18 * k + ' -96C' + 6 * k + ' -150 ' + 40 * k + ' -156 ' + 36 * k + ' -96Z', fur) + '<path d="M' + 21 * k + ' -100C' + 16 * k + ' -138 ' + 33 * k + ' -142 ' + 32 * k + ' -100Z" fill="' + inner + '"/>');
      case 'frog': return pair(k => '<circle cx="' + 30 * k + '" cy="-100" r="17" fill="' + fur + '" stroke="' + O + '" stroke-width="3.4"/><circle cx="' + 30 * k + '" cy="-100" r="9" fill="#fff"/><circle class="frogPupil" cx="' + (30 * k + 1) + '" cy="-99" r="5" fill="' + O + '"/>');
      case 'panda': return pair(k => '<circle cx="' + 42 * k + '" cy="-94" r="13" fill="' + dark + '" stroke="' + O + '" stroke-width="3"/>');
      case 'duck': return '<path d="M-2 -104q-6 -16 4 -18q-2 8 6 6q-2 10 -10 12z" fill="' + dark + '" stroke="' + O + '" stroke-width="2.4"/>';
      default: return pair(k => '<ellipse cx="' + 38 * k + '" cy="-96" rx="10" ry="8.5" fill="' + dark + '" stroke="' + O + '" stroke-width="3"/><ellipse cx="' + 38 * k + '" cy="-95" rx="4.5" ry="3.6" fill="' + inner + '"/>');
    }
  }
  /* Face: sleepy dash eyes (the frog keeps its eyes up top), cheeks, and the snout or beak. */
  function faceOf(sp, fur, dark) {
    const blush = '<ellipse cx="-38" cy="-50" rx="9" ry="5.5" fill="#f4908a" opacity=".55"/><ellipse cx="38" cy="-50" rx="9" ry="5.5" fill="#f4908a" opacity=".55"/>';
    const dash = (x) => '<path d="M' + (x - 8) + ' -66q8 -3 16 0" stroke="' + O + '" stroke-width="4.2" fill="none" stroke-linecap="round"/>';
    const round = (x) => '<ellipse cx="' + x + '" cy="-66" rx="4.6" ry="5.4" fill="' + O + '"/><circle cx="' + (x + 1.6) + '" cy="-68" r="1.8" fill="#fff"/>';
    const eyes = sp === 'frog' ? '' : '<g class="eyes"><g class="eyeOpen">' + (sp === 'capy' ? dash(-26) + dash(26) : round(-24) + round(24)) + '</g>' +
      '<path class="eyeShut" d="M-33 -64q7 5 14 0M19 -64q7 5 14 0" stroke="' + O + '" stroke-width="3.4" fill="none" stroke-linecap="round"/></g>';
    const patch = sp === 'panda' ? '<ellipse cx="-24" cy="-64" rx="12" ry="14" transform="rotate(-20 -24 -64)" fill="' + dark + '"/><ellipse cx="24" cy="-64" rx="12" ry="14" transform="rotate(20 24 -64)" fill="' + dark + '"/>' : '';
    let snout;
    switch (sp) {
      case 'cat': snout = '<path d="M-4 -52h8l-4 4z" fill="#e07a7a" stroke="' + O + '" stroke-width="2" stroke-linejoin="round"/><path d="M0 -48q-4 6 -9 3M0 -48q4 6 9 3" stroke="' + O + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M-30 -52h-16M-30 -46l-15 4M30 -52h16M30 -46l15 4" stroke="' + O + '" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>'; break;
      case 'bunny': snout = '<ellipse cx="0" cy="-51" rx="4.5" ry="3.4" fill="#f08a9a"/><path d="M0 -48v5M0 -43q-4 4 -8 1M0 -43q4 4 8 1" stroke="' + O + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; break;
      case 'frog': snout = '<path d="M-22 -56q22 16 44 0" stroke="' + O + '" stroke-width="3" fill="none" stroke-linecap="round"/>'; break;
      case 'panda': snout = '<ellipse cx="0" cy="-50" rx="6" ry="4" fill="' + O + '"/><path d="M0 -46v4M0 -42q-4 3 -7 0M0 -42q4 3 7 0" stroke="' + O + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; break;
      case 'duck': snout = S('M-16 -54q16 -8 32 0q-16 12 -32 0z', '#f39a3c', 2.6); break;
      default: snout = '<path d="M-19 -50C-19 -60 -10 -62 0 -62C10 -62 19 -60 19 -50C19 -40 11 -35 0 -35C-11 -35 -19 -40 -19 -50Z" fill="' + mix(dark, fur, 0.25) + '"/>' +
        '<path d="M-6 -54v-3M6 -54v-3" stroke="' + O + '" stroke-width="2.6" stroke-linecap="round"/><path d="M0 -46v4M-5 -39l5 -3 5 3" stroke="' + O + '" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    return patch + blush + eyes + snout;
  }

  function sprite(look, sk, pose, opts) {
    look = look || {}; opts = opts || {};
    const sp = look.species && SPECIES[look.species] ? look.species : 'capy';
    const fur = sk.fur, dark = sk.dark, belly = mix(fur, '#ffffff', 0.45), hi = mix(fur, '#ffffff', 0.55), inner = mix(fur, '#f08a8a', 0.45);
    // hats let the ears of the cat, bunny, capybara and panda poke through; a duck's tuft tucks away under a hat
    const hp = hatParts(look.hat, pose === 'side' || pose === 'back' ? pose : 'front'), through = look.hat && hp.under && !['phones', 'grad'].includes(look.hat) && ['cat', 'bunny', 'capy', 'panda'].includes(sp);
    const ears = () => (sp === 'duck' && look.hat && look.hat !== 'yuzu' && look.hat !== 'phones' ? '' : earsOf(sp, fur, dark, inner));
    const body = '<path class="beanPath" d="' + MOCHI + '" fill="' + fur + '" stroke="' + O + '" stroke-width="3.6" stroke-linejoin="round"/>' +
      '<path d="M-34 -92Q-10 -104 16 -98" stroke="' + hi + '" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>';
    const feet = '<ellipse cx="-28" cy="2" rx="13" ry="6.5" fill="' + dark + '" stroke="' + O + '" stroke-width="3"/><ellipse cx="28" cy="2" rx="13" ry="6.5" fill="' + dark + '" stroke="' + O + '" stroke-width="3"/>';
    if (pose === 'side') {
      const leg = (x, cls) => '<g class="leg ' + cls + '"><rect x="' + (x - 6) + '" y="-12" width="12" height="15" rx="6" fill="' + dark + '" stroke="' + O + '" stroke-width="3"/></g>';
      const nose = sp === 'capy' ? '<path d="M58 -60C68 -60 76 -54 76 -46C76 -38 70 -34 62 -35C56 -36 54 -42 56 -50Z" fill="' + mix(dark, fur, 0.25) + '"/><path d="M70 -52v-2" stroke="' + O + '" stroke-width="2.6" stroke-linecap="round"/>'
        : sp === 'duck' ? S('M54 -53q16 -4 25 4q-11 8 -24 4z', '#f39a3c', 2.6) : '<ellipse cx="58" cy="-48" rx="3.6" ry="2.8" fill="' + (sp === 'panda' ? O : '#e07a7a') + '"/>';
      const ear = sp === 'cat' ? S('M20 -74L30 -98L42 -72Z', fur) : sp === 'bunny' ? S('M18 -74C4 -120 34 -124 34 -74Z', fur) : sp === 'frog' ? '<circle cx="44" cy="-74" r="13" fill="' + fur + '" stroke="' + O + '" stroke-width="3.4"/><circle cx="46" cy="-74" r="5" fill="' + O + '"/>'
        : sp === 'duck' ? '' : '<ellipse cx="22" cy="-74" rx="9" ry="7.5" fill="' + (sp === 'panda' ? dark : dark) + '" stroke="' + O + '" stroke-width="3"/>';
      return '<g class="kapiG pose-side">' + leg(-38, 'lA') + leg(24, 'lB') +
        '<g class="capyBody"><path d="' + SIDE + '" fill="' + fur + '" stroke="' + O + '" stroke-width="3.6" stroke-linejoin="round"/>' +
        '<path d="M-44 -68Q-8 -82 28 -74" stroke="' + hi + '" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>' +
        '<ellipse cx="-8" cy="-14" rx="30" ry="10" fill="' + belly + '" opacity=".6"/></g>' + leg(-24, 'lB') + leg(38, 'lA') +
        neck(look.neck, 'side') + '<g class="capyHead">' + (through ? '' : ear) + nose + (sp === 'frog' ? '' : '<g class="eyes"><g class="eyeOpen">' + (sp === 'capy' ? '<path d="M38 -60q7 -3 13 0" stroke="' + O + '" stroke-width="4" fill="none" stroke-linecap="round"/>' : '<ellipse cx="46" cy="-60" rx="4.4" ry="5.2" fill="' + O + '"/><circle cx="47.6" cy="-62" r="1.6" fill="#fff"/>') + '</g></g>') +
        '<ellipse cx="50" cy="-42" rx="8" ry="4.5" fill="#f4908a" opacity=".55"/>' + face(look.face, sp === 'frog' ? '' : sp, 'side') + fit(hp.under, SIDE_HAT_T) + (through ? ear : '') + fit(hp.over, SIDE_HAT_T) +
        (look.hat === 'phones' ? L('M25 -56C22 -70 20 -78 21 -83', O, 10) + L('M25 -56C22 -70 20 -78 21 -83', '#4a4f66', 5) + '<ellipse cx="26" cy="-52" rx="10" ry="13" fill="#e07a5f" stroke="' + O + '" stroke-width="3"/>' + L('M22 -57q0 -4 3 -6', '#f6b79d', 2.6) : '') +
        (sp === 'frog' ? (look.hat ? ear : '') + face(look.face, sp, 'side') : '') + '</g></g>';
    }
    if (pose === 'back') {
      const behind = sp === 'frog' ? ears().replace(/<circle[^>]*fill="#fff"[^>]*\/>|<circle class="frogPupil"[^>]*\/>/g, '') : ears().replace(/<path d="[^"]*" fill="[^"]*"\/>|<ellipse cx="-?38" cy="-95"[^>]*\/>/g, ''); // from behind you see the backs of the ears
      return '<g class="kapiG pose-back">' + feet + '<g class="capyHead">' + behind + '</g><g class="capyBody">' + body +
        (sp === 'bunny' ? '<circle cx="0" cy="-10" r="10" fill="#fff" stroke="' + O + '" stroke-width="3"/>' : '') + neck(look.neck, 'back') +
        '<g class="pawL"><ellipse cx="-58" cy="-40" rx="10" ry="12" fill="' + fur + '" stroke="' + O + '" stroke-width="3"/></g><g class="pawR"><ellipse cx="58" cy="-40" rx="10" ry="12" fill="' + fur + '" stroke="' + O + '" stroke-width="3"/></g></g>' +
        '<g class="capyHead">' + hp.under + (through ? behind : '') + hp.over + '</g></g>';
    }
    const asleep = pose === 'sleep';
    const arms = '<g class="pawL"><ellipse cx="-26" cy="-16" rx="10" ry="8.5" fill="' + fur + '" stroke="' + O + '" stroke-width="3"/></g>' +
      '<g class="pawR"><ellipse cx="26" cy="-16" rx="10" ry="8.5" fill="' + fur + '" stroke="' + O + '" stroke-width="3"/>' + (opts.holding ? opts.holding : '') + '</g>';
    return '<g class="kapiG pose-' + (asleep ? 'sleep' : 'front') + ' sp-' + sp + '">' + feet + '<g class="capyHead">' + (through ? '' : ears()) + '</g>' +
      '<g class="capyBody">' + body + '<ellipse cx="0" cy="-22" rx="30" ry="14" fill="' + belly + '" opacity=".7"/>' + neck(look.neck) + arms + '</g>' +
      '<g class="capyHead">' + faceOf(sp, fur, dark) +
      '<circle class="noseBubble" cx="16" cy="-50" r="6" fill="#d6ecff" fill-opacity=".75" stroke="' + O + '" stroke-width="1.8"/>' +
      (sp === 'frog' ? '' : face(look.face, sp)) + hp.under + (through ? ears() : '') + hp.over + (sp === 'frog' ? (look.hat ? ears() : '') + face(look.face, sp) : '') + '</g>' + // the frog's eyes stay in front of any hat
      '<g class="sparkle"><path d="M-66 -104l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffd54a"/><path d="M66 -84l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#fff1c9"/><path d="M58 -120l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffd54a"/></g></g>';
  }
  /* Kapi made in Blender: frames rendered from a 3D model (films/kapi3d), played as a sprite sheet.
     'front' breathes and blinks, 'side' waddles (turned three quarters so the face shows), 'hop' is a happy jump.
     Drawn in the same local coordinates as the vector Kapi, with the hat laid on top. */
  /* One still picture per pose (rendered in Blender, flat cosy look), moved with light CSS: a breath, a waddle,
     a nod, a slow sleep. Far lighter than flipping dozens of frames, and it can never show a half-loaded frame. */
  const POSE_FILE = { front: 'idle', side: 'walk', back: 'back', sleep: 'sleep', hop: 'idle' };
  function picture(sp, pose) {
    const a = POSE_FILE[pose] || 'idle', n = a === 'walk' ? '04' : '01';
    if (sp === 'capy') return 'img/kapi/f/' + (a === 'idle' || a === 'walk' ? a : 'capy_' + a) + '_' + n + '.png';
    return 'img/kapi/f/' + sp + '_' + a + '_' + n + '.png';
  }
  const SPECIES_ALL = ['capy', 'cat', 'bunny', 'frog', 'panda', 'duck'];
  const PICTURES = SPECIES_ALL.flatMap(sp => ['front', 'side', 'back', 'sleep'].map(p => picture(sp, p)));
  let warmed = false;
  const warm = () => { if (warmed) return; warmed = true; PICTURES.forEach(src => { const im = new Image(); im.src = src; }); };
  function sprite3d(look, pose) {
    warm();
    const sp = (look && look.species) || 'capy', W = 250;
    const hat = sp === 'capy' && look && look.hat && pose !== 'sleep' ? '<g class="sprHat" transform="translate(' + (pose === 'side' ? 22 : 0) + ' -138) scale(1.35) translate(0 104)">' + TL.kapiArt.hat(look.hat) + '</g>' : '';
    return '<g class="kapiG k3d pose-' + pose + '"><g class="k3dMove"><image href="' + picture(sp, pose) + '" x="' + (-W / 2) + '" y="' + (-W * 0.86) + '" width="' + W + '" height="' + W + '"/>' + hat + '</g></g>';
  }

  /* Kept for older callers (plush, thumbnails): the sitting front pose. */
  function kapi(look, sk) { return { back: sprite(look, sk, 'front'), front: '' }; }

  TL.kapiArt = { PICTURES, HAS3D: [] /* flat 2D drawings in the rooms: crisp, light, and every animal can wear outfits */, sprite3d, SPECIES, kapi, sprite, hat, neck, face, fuzz, rr, mix, P, O };
})(window.TL = window.TL || {});
