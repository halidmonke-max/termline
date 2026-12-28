/* The carriage room, drawn isometric like a doll's house with the roof off.
   Grid: COLS tiles along the long side (c), ROWS across (r). Screen: x = (c - r) * 28, y = (c + r) * 14 - z.
   Back walls: the long one (r = 0) has four windows with the moving view; the short one (c = 0) has the door.
   The floor slab shows the carriage body, bogies and rails, so it always reads as a train car. */
(function (TL) {
  const O = '#3a2a20', COLS = 11, ROWS = 5, WALL = 118;
  const LEN = Math.round(COLS * 31.3), DEEP = Math.round(ROWS * 31.3); // the two back walls, in wall pixels
  const WINS = [[38, 82], [106, 150], [175, 219], [244, 288]]; // the windows along the long wall, from and to
  const VIEWBOX = '-156 -138 474 402'; // the whole room; the station behind it is drawn in the same frame
  const iso = (c, r, z) => [(c - r) * 28, (c + r) * 14 - (z || 0)];
  const pt = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  const poly = (pts, fill, extra) => '<polygon points="' + pts.map(pt).join(' ') + '" fill="' + fill + '"' + (extra || ' stroke="' + O + '" stroke-width="2" stroke-linejoin="round"') + '/>';
  const shade = (hex, t) => TL.kapiArt.mix(hex, t < 0 ? '#000000' : '#ffffff', Math.abs(t));

  let mirrored = false; // true while a thing is drawn as its mirror image, so the light still falls from the same side
  const lit = (t) => (mirrored ? (t === 1 ? -1 : t === -.12 ? -.26 : t === -.26 ? -.12 : t === -.1 ? -.22 : -.1) : t);
  /* A box on the floor: footprint (c, r, w, d), height h, lifted z. Draws the top and the two faces you can see. */
  function box(c, r, w, d, h, color, z, noLine) {
    z = z || 0;
    const top = [iso(c, r, z + h), iso(c + w, r, z + h), iso(c + w, r + d, z + h), iso(c, r + d, z + h)];
    const left = [iso(c, r + d, z), iso(c + w, r + d, z), iso(c + w, r + d, z + h), iso(c, r + d, z + h)];
    const right = [iso(c + w, r, z), iso(c + w, r + d, z), iso(c + w, r + d, z + h), iso(c + w, r, z + h)];
    const ln = noLine ? ' stroke="none"' : null;
    return poly(left, shade(color, lit(-.12)), ln) + poly(right, shade(color, lit(-.26)), ln) + poly(top, shade(color, 0.06), ln);
  }
  /* Art on a back wall: draw flat (x right, y down, px), and it is sheared onto the wall plane. */
  const onLong = (u, v, inner) => { const p = iso(u / 31.3, 0, WALL - v); return '<g transform="matrix(.894 .447 0 1 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')">' + inner + '</g>'; };
  const onShort = (u, v, inner) => { const p = iso(0, u / 31.3, WALL - v); return '<g transform="matrix(-.894 .447 0 1 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')">' + inner + '</g>'; };

  /* ---------- The view through the windows (flat, then sheared onto the long wall) ---------- */
  const VIEW = {
    hills: ['#2a2c3a', '#1b1a20', '#121015'], snow: ['#8e9bb0', '#d4dbe4', '#eef2f6'], coast: ['#3c4a63', '#1d2b45', '#2a2118'],
    blossom: ['#4b3550', '#2e2233', '#1a1116'], city: ['#2a3048', '#161a2a', '#0b0d16'],
  };
  function land(theme, id) {
    const v = VIEW[theme] || VIEW.hills, W = 500;
    const ridge = (base, a, s) => { let d = 'M0 120V' + base; for (let x = 0; x <= W; x += 10) d += 'L' + x + ' ' + (base - a * Math.sin(x / W * Math.PI * 4 + s) - a * .5 * Math.sin(x / W * Math.PI * 10 + s * 2)).toFixed(1); return d + 'V120Z'; };
    let extra = '';
    if (theme === 'snow' || theme === 'hills') for (let i = 0; i < 18; i++) { const x = (i * 53) % W, y = 70 - 6 * Math.sin(x / W * Math.PI * 4 + 2.1); extra += '<path d="M' + x + ' ' + (y - 14) + 'l5 14h-10z" fill="' + (theme === 'snow' ? '#2a3a3a' : '#141318') + '"/>'; }
    if (theme === 'blossom') for (let i = 0; i < 14; i++) { const x = (i * 61) % W; extra += '<circle cx="' + x + '" cy="62" r="9" fill="#e8a3b8" opacity=".85"/>'; }
    if (theme === 'city') for (let i = 0; i < 26; i++) { const x = (i * 37) % W, h = 18 + (i * 13) % 34; extra += '<rect x="' + x + '" y="' + (82 - h) + '" width="20" height="' + h + '" fill="#161a2a"/><rect x="' + (x + 5) + '" y="' + (86 - h) + '" width="4" height="4" fill="#ffd27a" opacity=".8"/>'; }
    if (theme === 'coast') extra += '<rect x="0" y="66" width="' + W + '" height="54" fill="#1d2b45"/>' + Array.from({ length: 16 }, (_, i) => '<rect x="' + ((i * 71) % W) + '" y="' + (72 + (i * 7) % 26) + '" width="22" height="2" fill="#8fb3d9" opacity=".4"/>').join('');
    let lights = ''; for (let i = 0; i < 12; i++) lights += '<rect x="' + ((i * 89) % W) + '" y="' + (78 + (i * 5) % 8) + '" width="4" height="2" fill="#ffc768"/>';
    const one = '<path d="' + ridge(52, 8, .6) + '" fill="' + v[0] + '"/>' + extra + '<path d="' + ridge(80, 5, 2.1) + '" fill="' + v[1] + '"/>' + lights +
      '<path d="' + ridge(100, 3, 4.2) + '" fill="' + v[2] + '"/><rect x="40" y="70" width="3" height="40" fill="#0c0907"/><rect x="290" y="70" width="3" height="40" fill="#0c0907"/>';
    return '<g class="isoLand"><g>' + one + '</g><g transform="translate(' + W + ' 0)">' + one + '</g></g>';
  }
  function windows(place, theme, id) {
    let stars = ''; for (let i = 0; i < 40; i++) stars += '<circle cx="' + ((i * 47) % LEN) + '" cy="' + ((i * 29) % 50) + '" r=".9" fill="#fff4dd"/>';
    const holes = WINS.map(([a, b]) => '<rect x="' + a + '" y="22" width="' + (b - a) + '" height="52" rx="10"/>').join('');
    const view = '<defs><clipPath id="' + id + 'w">' + holes + '</clipPath>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop class="s1" offset="0"/><stop class="s2" offset=".65"/><stop class="s3" offset="1"/></linearGradient></defs>' +
      '<g clip-path="url(#' + id + 'w)"><rect x="0" y="0" width="' + LEN + '" height="120" fill="url(#' + id + 's)"/><g class="stars">' + stars + '</g>' +
      '<circle cx="272" cy="36" r="6" fill="#fbecc9"/><circle class="moonCut" cx="275" cy="34" r="5.4"/>' +
      '<g class="isoLand" transform="translate(0 -12)">' + land(theme, id) + '</g><g class="isoRain"><rect x="-24" y="-40" width="' + (LEN + 60) + '" height="200" fill="url(#rainP)"/></g>' +
      '<g class="isoSnow"><rect x="-32" y="-60" width="' + (LEN + 72) + '" height="260" fill="url(#snowP)"/></g></g>';
    const frames = WINS.map(([a, b]) => '<rect x="' + a + '" y="22" width="' + (b - a) + '" height="52" rx="10" fill="none" stroke="' + place.frame + '" stroke-width="6"/>' +
      '<rect x="' + a + '" y="22" width="' + (b - a) + '" height="52" rx="10" fill="none" stroke="#c99a4b" stroke-width="1.4"/>' +
      '<path d="M' + (a + 8) + ' 70L' + (a + 22) + ' 26" stroke="#fff" stroke-width="4" opacity=".08"/>').join('');
    return onLong(0, 0, view + frames);
  }

  /* ---------- Shapes for the decorations ---------- */
  const N = (v) => (+v).toFixed(1), rowOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const ln = (d, c, w, more) => '<path d="' + d + '" fill="none" stroke="' + (c || O) + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>';
  const fl = (d, c, w, more) => '<path d="' + d + '" fill="' + c + '"' + (w ? ' stroke="' + O + '" stroke-width="' + w + '" stroke-linejoin="round"' : '') + (more || '') + '/>';
  const el = (p, rx, ry, c, w, more) => '<ellipse cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" rx="' + N(rx) + '" ry="' + N(ry) + '" fill="' + c + '"' + (w ? ' stroke="' + O + '" stroke-width="' + w + '"' : '') + (more || '') + '/>';
  const flat = ' stroke="none"';
  // the two faces you can see: L runs along the front (r side), R along the right (c side). u is the distance along it, z the height
  const faceL = (c, r) => (u, z) => iso(c + u, r, z), faceR = (c, r) => (u, z) => iso(c, r + u, z);
  const pane = (F, u, z, w, h, fill, extra) => poly([F(u, z), F(u + w, z), F(u + w, z + h), F(u, z + h)], fill, extra);
  const seam = (F, pts, c, w, more) => ln('M' + pts.map(p => pt(F(p[0], p[1]))).join('L'), c, w, more);
  /* A padded block with rounded corners: cushions, mattresses, sofa arms. k is how round it is. */
  function soft(c, r, w, d, h, color, z, k) {
    z = z || 0; k = k || 6; const e = k / 56, a = c + e, b = r + e, w2 = w - 2 * e, d2 = d - 2 * e, lo = z + k * .3, hi = z + h - k * .3;
    const sil = [iso(a, b, hi), iso(a + w2, b, hi), iso(a + w2, b, lo), iso(a + w2, b + d2, lo), iso(a, b + d2, lo), iso(a, b + d2, hi)];
    const st = (f, s) => ' stroke="' + f + '" stroke-width="' + s + '" stroke-linejoin="round"', lt = shade(color, lit(-.1)), rt = shade(color, lit(-.22)), up = shade(color, .1);
    return poly(sil, O, st(O, k + 3.6)) + poly(sil, lt, st(lt, k)) +
      poly([iso(a + w2, b, lo), iso(a + w2, b + d2, lo), iso(a + w2, b + d2, hi), iso(a + w2, b, hi)], rt, st(rt, k)) +
      poly([iso(a, b, hi), iso(a + w2, b, hi), iso(a + w2, b + d2, hi), iso(a, b + d2, hi)], up, st(up, k));
  }
  /* A round thing standing on the floor, R0 wide at the foot and R1 at the top: pots, lamp feet, posts. */
  function round(c, r, R0, R1, z0, z1, color, top) {
    const p = iso(c, r, z0), q = iso(c, r, z1), a = R0 * 39.6, b = R1 * 39.6, s = lit(1) > 0 ? 1 : -1;
    return fl('M' + N(p[0] - a) + ' ' + N(p[1]) + 'A' + N(a) + ' ' + N(a / 2) + ' 0 0 0 ' + N(p[0] + a) + ' ' + N(p[1]) + 'L' + N(q[0] + b) + ' ' + N(q[1]) + 'H' + N(q[0] - b) + 'Z', shade(color, -.06), 1.8) +
      fl('M' + N(p[0] + a * .3 * s) + ' ' + N(p[1] + a * .47) + 'Q' + N(p[0] + a * .86 * s) + ' ' + N(p[1] + a * .3) + ' ' + N(p[0] + a * .96 * s) + ' ' + N(p[1]) + 'L' + N(q[0] + b * .96 * s) + ' ' + N(q[1]) + 'L' + N(q[0] + b * .3 * s) + ' ' + N(q[1] + b * .3) + 'Z', shade(color, -.22)) + el(q, b, b / 2, top || shade(color, .1), 1.8);
  }
  const glowAt = (p, r) => '<circle class="lampGlow" cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="' + r + '" fill="url(#glowG)"/>';
  const frond = (x, y, l, a, c, w) => '<g transform="translate(' + N(x) + ' ' + N(y) + ') rotate(' + a + ')"><path d="M0 0C' + N(l * .2) + ' ' + N(-l * (w || .42)) + ' ' + N(l * .7) + ' ' + N(-l * (w || .42) * .9) + ' ' + l + ' 0C' + N(l * .7) + ' ' + N(l * (w || .42) * .9) + ' ' + N(l * .2) + ' ' + N(l * (w || .42)) + ' 0 0Z" fill="' + c + '" stroke="' + O + '" stroke-width="1.5" stroke-linejoin="round"/><path d="M1 0H' + N(l * .8) + '" stroke="' + shade(c, .3) + '" stroke-width="1" stroke-linecap="round"/></g>';
  // a monstera leaf, pointing up from its stalk, with the splits that make it one
  const split = (x, y, s, a, c) => '<g transform="translate(' + N(x) + ' ' + N(y) + ') rotate(' + a + ') scale(' + s + ')"><path d="M0 0C-6 3 -14 -1 -15 -9L-8 -10L-16 -14C-16 -20 -13 -25 -10 -28L-5 -21L-7 -31C-4 -34 -2 -35 0 -36C2 -35 4 -34 7 -31L5 -21L10 -28C13 -25 16 -20 16 -14L8 -10L15 -9C14 -1 6 3 0 0Z" fill="' + c + '" stroke="' + O + '" stroke-width="' + N(1.6 / s) + '" stroke-linejoin="round"/><path d="M0 -1V-29M0 -8l-6 -3M0 -8l6 -3M0 -16l-5 -4M0 -16l5 -4" stroke="' + shade(c, .28) + '" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>';

  /* ---------- Wall decor ----------
     Drawn flat in a box of size s = [width, height]; a spot centres it. Strips run along the whole wall and have no size. */
  const WALL_ITEMS = {
    clock: { wall: 'short', s: [30, 30], art: (d) => { const h = (d.getHours() % 12 + d.getMinutes() / 60) * 30, m = d.getMinutes() * 6;
      return '<g transform="translate(15 15)"><circle r="14.2" fill="#c99a4b" stroke="' + O + '" stroke-width="2"/><circle r="11" fill="#fbf4e6" stroke="' + O + '" stroke-width="1.4"/>' + rowOf(12, i => '<path d="M0 -9.4v' + (i % 3 ? 1.2 : 2.4) + '" stroke="' + O + '" stroke-width="' + (i % 3 ? .8 : 1.4) + '" transform="rotate(' + i * 30 + ')"/>') +
        '<path d="M0 1.500V-5" stroke="' + O + '" stroke-width="2.2" stroke-linecap="round" transform="rotate(' + h.toFixed(0) + ')"/><path d="M0 2V-7.8" stroke="' + O + '" stroke-width="1.5" stroke-linecap="round" transform="rotate(' + m + ')"/><circle r="1.5" fill="#c0443a"/></g>'; } },
    poster: { wall: 'short', s: [30, 40], art: () => '<rect width="30" height="40" rx="1.5" fill="#f6ead0" stroke="' + O + '" stroke-width="2"/><rect x="3" y="3" width="24" height="26" fill="#f2b56b"/><circle cx="19" cy="12" r="5" fill="#fff0c4"/>' + fl('M3 21l7 -8 6 6 4 -4 7 7v7h-24z', '#5b7f8c') + fl('M3 25q12 -5 24 0v4h-24z', '#4f8a5b') + // a travel poster: a red train under the hills
      '<rect x="6" y="20.5" width="16" height="6" rx="1.8" fill="#c8402f" stroke="' + O + '" stroke-width="1"/>' + fl('M8.5 22h2.500v2h-2.500zM12.5 22h2.500v2h-2.500zM16.5 22h2.500v2h-2.500z', '#ffe7ad') + ln('M5 28h20', O, 1.2) + ln('M6 33.500h18M10 36.500h10', '#c8402f', 1.8) },
    map: { wall: 'long', s: [16, 34], art: () => '<rect width="16" height="34" rx="1.5" fill="#f6ead0" stroke="' + O + '" stroke-width="1.8"/>' + ln('M4 5v8l5 5v11', '#d8372b', 2) + ln('M12 5v6l-8 8v10', '#2f7d57', 2) + ln('M4 24h8', '#3a6ea5', 2) + [[4, 5], [12, 5], [8, 15.5], [9, 29], [4, 29], [12, 24]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.5" fill="#fff" stroke="' + O + '" stroke-width=".9"/>').join('') },
    lights: { wall: 'long', art: () => { let w = '', b = ''; const cs = ['#ffd27a', '#ff9f68', '#fff1c9', '#ffb84f']; [[5, 88], [88, 171], [171, 254], [254, 337]].forEach(([a, z], j) => { w += 'M' + a + ' 9Q' + (a + z) / 2 + ' 27 ' + z + ' 9'; for (let i = 0; i < 5; i++) { const t = (i + .5) / 5, x = a + (z - a) * t, y = 9 + 36 * t * (1 - t); b += '<circle class="lampGlow" cx="' + N(x) + '" cy="' + N(y + 4) + '" r="8" fill="url(#glowG)"/><path d="M' + N(x - 1.5) + ' ' + N(y - .5) + 'h3v2.500h-3z" fill="#3b2a20"/><ellipse class="bulb" style="animation-delay:' + (-((i + j * 5) * .37) % 3).toFixed(2) + 's" cx="' + N(x) + '" cy="' + N(y + 4.6) + '" rx="2.5" ry="3.2" fill="' + cs[(i + j) % 4] + '" stroke="' + O + '" stroke-width=".7"/>'; } }); return ln(w, '#2b2118', 1.2) + b; } },
    bunting: { wall: 'short', art: () => { let b = ''; const cs = ['#d95f2b', '#f2c14e', '#4f8a5b', '#3a6ea5', '#c65a86'], y = (t) => 6 + 26 * t * (1 - t); for (let i = 0; i < 10; i++) { const t = (i + .5) / 10, x = 4 + 146 * t, a = Math.atan((26 - 52 * t) / 146) * 57.3, c = cs[i % 5]; b += '<g transform="translate(' + N(x) + ' ' + N(y(t)) + ') rotate(' + N(a) + ')">' + fl('M-6 0h12l-6 13z', c, 1.2) + (i % 2 ? '<circle cy="4" r="1.5" fill="#fff6e0"/>' : ln('M-3.5 3h7M-2 6h4', '#fff6e0', 1.2)) + '</g>'; } return ln('M4 6Q77 19 150 6', '#3b2618', 1.4) + b; } },
    // tied back at the sides, so the view stays open and nothing between the windows is covered
    curtains: { wall: 'long', art: (d, pl) => { const dk = shade(pl.curtain, -.25), hi = shade(pl.curtain, .16);
      const half = (x, k) => '<g transform="translate(' + x + ' 0) scale(' + k + ' 1)">' + fl('M-3 17H15C14 34 8 46 1 53C5 60 6 72 5 81Q1 83 -3 81C-2 70 -3 62 -3.5 53Z', pl.curtain, 1.5) + fl('M8 17.500H14.500C13.5 33 8 45 1.5 52C6 42 8 30 8 17.500Z', dk, 0, ' opacity=".5"') + ln('M1.5 19C1.5 32 0 44 -1.5 51M5 19C5 32 3 43 0 51M0 57C1.5 65 1.5 73 1 80', hi, 1.1, ' opacity=".75"') + fl('M-4 51.500q3.5 -2 6.5 0v3.500q-3 1.8 -6.5 0z', '#e0b35a', 1) + '</g>';
      return WINS.map(([a, b]) => half(a, 1) + half(b, -1) + ln('M' + (a - 6) + ' 16H' + (b + 6), O, 4.6) + ln('M' + (a - 6) + ' 16H' + (b + 6), '#d9ab56', 2.4) + '<circle cx="' + (a - 6) + '" cy="16" r="2.6" fill="#d9ab56" stroke="' + O + '" stroke-width="1"/><circle cx="' + (b + 6) + '" cy="16" r="2.6" fill="#d9ab56" stroke="' + O + '" stroke-width="1"/>').join(''); } },
    frames: { wall: 'long', s: [18, 36], art: () => '<rect width="18" height="18" rx="1" fill="#b07a42" stroke="' + O + '" stroke-width="1.6"/><rect x="2.5" y="2.5" width="13" height="13" fill="#cfe3ea"/>' + fl('M4 15.500q0 -8 5 -8t5 8z', '#b98a5c') + '<circle cx="7.3" cy="11.6" r=".7" fill="' + O + '"/><circle cx="10.7" cy="11.6" r=".7" fill="' + O + '"/><ellipse cx="9" cy="13.4" rx="1.7" ry="1.1" fill="#7a5638"/>' + // a photo of Kapi, and one of the mountains
      '<rect x="2" y="21.5" width="14" height="14" rx="1" fill="#f2e6cf" stroke="' + O + '" stroke-width="1.6"/><rect x="4.5" y="24" width="9" height="9" fill="#f6c48b"/>' + fl('M4.5 33v-3l3 -3.5 2.2 2.5 1.5 -1.5 2.3 2.500v3z', '#4f7a6a') },
    cork: { wall: 'short', s: [38, 28], art: () => '<rect width="38" height="28" rx="2" fill="#8a5a34" stroke="' + O + '" stroke-width="1.8"/><rect x="2.5" y="2.5" width="33" height="23" fill="#d1a470"/>' + ln('M9 6L20 8L30 6', '#c0443a', .9) + '<g stroke="' + O + '" stroke-width=".7"><path d="M5 6l9 -.8.8 9 -9 .8z" fill="#fff0a0"/><path d="M16.5 7.500l8 .4 -.5 9.6 -8 -.4z" fill="#fffaf0"/><path d="M26.5 6l7 .8 -.9 8 -7 -.8z" fill="#f7c3cf"/><path d="M8 17.500h11v6h-11z" fill="#bfe0f2"/></g>' + ln('M7 8.500l5 -.4M7.3 11l4 -.4', '#c9a227', .9) + fl('M17.8 14.800l2 -3 1.5 1.8 1 -1 1.3 2.400z', '#4f8a5b') + ln('M10 19.500h7M10 21.500h5', '#3a6ea5', .9) + '<circle cx="9" cy="6" r="1.3" fill="#d8372b"/><circle cx="20.5" cy="8" r="1.3" fill="#3a6ea5"/><circle cx="30" cy="6.5" r="1.3" fill="#f2c14e"/>' },
    hangplant: { wall: 'long', s: [22, 44], art: () => ln('M11 0V4L4.5 16M11 4L17.5 16M11 4V14', '#e8d9c0', 1.3) + '<circle cx="11" cy="1.5" r="1.5" fill="#c99a4b" stroke="' + O + '" stroke-width=".8"/>' + ln('M5 20C1 26 5 30 2.5 37M11 22C9 30 13 34 11 42M17 20C21 27 17 31 19.5 38', '#4a7d40', 1.6) + [[3, 25, 150], [4.5, 29, 40], [2.5, 34, 140], [3, 38, 80], [10, 28, 150], [12, 32, 30], [11.5, 37, 150], [11, 41, 80], [19, 25, 30], [18, 30, 150], [19, 34, 30], [19.5, 38, 90]].map(([x, y, a], i) => frond(x, y, 5.6, a, i % 2 ? '#6fae5c' : '#548f49', .5)).join('') +
      fl('M3 15h16l-2.5 9q-5.5 2 -11 0z', '#f1e4cb', 1.6) + ln('M4 18l3 2 3 -2 3 2 3 -2 2 1.5', '#c8693f', 1.2) + [[5, 15, -130], [9, 14.5, -105], [13, 14.5, -75], [17, 15, -50]].map(([x, y, a], i) => frond(x, y, 7, a, i % 2 ? '#548f49' : '#6fae5c', .5)).join('') },
    pennant: { wall: 'short', s: [34, 20], art: () => fl('M2 1L33 10L2 19Z', '#33689f', 1.6) + fl('M2 1L7 2.500V17.500L2 19Z', '#f2c14e') + ln('M2 0V20', '#8a5a34', 2.2) + '<g fill="none" stroke="#fff6e0"><circle cx="14" cy="10" r="4" stroke-width="1.4"/><path d="M14 6v8M10 10h8M11.2 7.200l5.6 5.600M16.8 7.200l-5.6 5.6" stroke-width=".8"/></g>' + ln('M20.5 10h6', '#fff6e0', 1.5) },
    stars: { wall: 'long', art: () => { let g = ''; const cs = ['#ffd54a', '#fff0c0', '#ffb86b']; for (let i = 0; i < 12; i++) { const x = 14 + i * 28.5, y = 7 + [5, 12, 3, 9, 14, 4, 11, 6, 12][i % 9], r = [6, 4.6, 5.2][i % 3]; let p = ''; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .5 : r; p += (k ? 'L' : 'M') + N(x + Math.cos(a) * q) + ' ' + N(y + Math.sin(a) * q); } g += ln('M' + x + ' -1V' + N(y - r), '#e8d9c0', .8) + '<g class="twinkle" style="animation-delay:' + (-(i * .5)).toFixed(1) + 's">' + fl(p + 'Z', cs[i % 3], 1.2) + ln('M' + x + ' ' + N(y - r * .8) + 'V' + y + 'L' + N(x + r * .7) + ' ' + N(y - r * .25) + 'M' + x + ' ' + y + 'L' + N(x - r * .7) + ' ' + N(y - r * .25), '#c98d1f', .7, ' opacity=".7"') + '</g>'; } return g; } },
  };

  /* ---------- Floor things: footprint (w along c, d along r) and art, drawn at their own c, r ----------
     face says which way the front looks: 'r' (from the long wall) or 'c' (from the short wall). A spot against the other
     wall shows it mirrored, so furniture always has its back to a wall. */
  const FLOOR = {
    rug: { w: 3, d: 2, flat: true, art: (c, r) => { const R = (i, fill, ex) => poly([iso(c + i, r + i), iso(c + 3 - i, r + i), iso(c + 3 - i, r + 2 - i), iso(c + i, r + 2 - i)], fill, ex || flat);
      const dia = (x, y, a, b, fill) => poly([iso(x - a, y), iso(x, y - b), iso(x + a, y), iso(x, y + b)], fill, flat); let f = '';
      for (let i = 0; i <= 16; i++) { const v = r + .06 + i * .1175; f += 'M' + pt(iso(c, v)) + 'L' + pt(iso(c - .13, v)) + 'M' + pt(iso(c + 3, v)) + 'L' + pt(iso(c + 3.13, v)); }
      return ln(f, '#ead9b4', 1.6) + R(0, '#8e2f2b', ' stroke="#5a1d1a" stroke-width="2" stroke-linejoin="round"') + R(.13, '#e6c27c') + R(.19, '#7a2623') + R(.42, '#e6c27c') + R(.47, '#a63d33') + rowOf(12, i => dia(c + .305 + i * .217, r + .305, .07, .07, '#e6c27c') + dia(c + .305 + i * .217, r + 1.695, .07, .07, '#e6c27c')) + rowOf(6, i => dia(c + .305, r + .5 + i * .2, .07, .07, '#e6c27c') + dia(c + 2.695, r + .5 + i * .2, .07, .07, '#e6c27c')) +
        dia(c + 1.5, r + 1, .78, .44, '#e6c27c') + dia(c + 1.5, r + 1, .66, .37, '#7a2623') + dia(c + 1.5, r + 1, .4, .22, '#d98a4a') + dia(c + 1.5, r + 1, .18, .1, '#fff0c9') + [[.68, .66], [2.32, .66], [.68, 1.34], [2.32, 1.34]].map(p => dia(c + p[0], r + p[1], .13, .09, '#e6c27c')).join(''); } },
    pothos: { w: .6, d: .6, art: (c, r) => { const p = iso(c + .3, r + .3, 21), q = iso(c + .3, r + .3, 0); return round(c + .3, r + .3, .24, .24, 0, 3, '#e8d9c0') + ln('M' + N(p[0] - 9) + ' ' + p[1] + 'q-8 6 -7 17M' + N(p[0] + 9) + ' ' + p[1] + 'q9 5 8 15', '#4a7d40', 2) + round(c + .3, r + .3, .16, .24, 3, 20, '#c8693f', '#4a3022') + ln('M' + N(p[0] - 8) + ' ' + N(q[1] - 13) + 'q8 5 16 0', '#e79a6d', 1.8) +
      [[-14, 6, 120], [-17, 12, 70], [14, 5, 60], [17, 11, 110], [-6, -2, 200], [7, -2, -20], [-9, -6, 225], [9, -7, -45], [-3, -8, 255], [4, -9, -75], [0, -5, -95], [-5, 0, 160], [6, 1, 25]].map(([x, y, a], i) => frond(p[0] + x, p[1] + y, [12, 14, 13][i % 3], a, ['#5a9a4e', '#79b765', '#4a8443'][i % 3], .5)).join(''); } },
    lantern: { w: .5, d: .5, art: (c, r) => { const b = iso(c + .25, r + .25, 3), x = b[0], y = b[1], lx = x + 13, ly = y - 44; return glowAt([lx, ly + 4], 28) + round(c + .25, r + .25, .2, .15, 0, 5, '#6b5a4c') + ln('M' + x + ' ' + (y - 2) + 'V' + (y - 58) + 'q0 -10 8 -10q6 0 5 8', O, 5) + ln('M' + x + ' ' + (y - 2) + 'V' + (y - 58) + 'q0 -10 8 -10q6 0 5 8', '#5b4636', 2.2) + ln('M' + lx + ' ' + (ly - 15) + 'v4', O, 1.6) +
      fl('M' + (lx - 8) + ' ' + (ly - 5) + 'l5 -7h6l5 7z', '#c0443a', 1.7) + fl('M' + (lx - 6.5) + ' ' + (ly - 5) + 'h13l1 15h-15z', '#ffe08e', 1.7) + fl('M' + lx + ' ' + (ly - 1) + 'q4 5 0 9q-4 -4 0 -9z', '#ff9a3c') + ln('M' + (lx - 2.5) + ' ' + (ly - 4) + 'l-.6 13M' + (lx + 2.5) + ' ' + (ly - 4) + 'l.6 13', O, 1) + fl('M' + (lx - 9) + ' ' + (ly + 10) + 'h18v4h-18z', '#c0443a', 1.7); } },
    luggage: { w: .9, d: .5, face: 'r', art: (c, r) => { const F = faceL(c, r + .5), G = faceR(c + .9, r), h = 25, top = iso(c + .46, r + .24, h), S = faceL(c + .12, r + .44); return box(c, r, .9, .5, h, '#eab63f') + [[0, 0], [.78, 0], [0, h - 5], [.78, h - 5]].map(([u, z]) => pane(F, u, z, .12, 5, '#8a5a34', flat)).join('') + pane(F, .2, 0, .08, h, '#8a5a34', flat) + pane(F, .62, 0, .08, h, '#8a5a34', flat) + poly([iso(c + .2, r, h), iso(c + .28, r, h), iso(c + .28, r + .5, h), iso(c + .2, r + .5, h)], '#9c6a40', flat) + poly([iso(c + .62, r, h), iso(c + .7, r, h), iso(c + .7, r + .5, h), iso(c + .62, r + .5, h)], '#9c6a40', flat) + pane(G, 0, 0, .1, 5, '#6f4628', flat) + pane(G, .4, 0, .1, 5, '#6f4628', flat) +
      pane(F, .19, h - 9, .1, 4, '#e8d9c0') + pane(F, .61, h - 9, .1, 4, '#e8d9c0') + (() => { const p = F(.45, 9); return '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="4" fill="#f6ead0" stroke="' + O + '" stroke-width="1"/>' + ln('M' + N(p[0] - 2) + ' ' + N(p[1] + 1) + 'l2 -3 2 3', '#c0443a', 1.2); })() +
      box(c + .12, r + .06, .66, .38, 12, '#4f8f8a', h) + pane(S, .28, h + 4, .1, 4, '#e8d9c0') + seam(S, [[0, h + 6], [.66, h + 6]], '#2f5f5c', 1) + ln('M' + N(top[0] - 6) + ' ' + N(top[1] - 11) + 'q6 -8 12 1', O, 3.4) + ln('M' + N(top[0] - 6) + ' ' + N(top[1] - 11) + 'q6 -8 12 1', '#8a5a34', 1.5); } },
    signal: { w: .4, d: .4, art: (c, r) => { const b = iso(c + .2, r + .2), x = b[0], y = b[1]; return round(c + .2, r + .2, .19, .15, 0, 5, '#5a5f68') + ln('M' + x + ' ' + (y - 5) + 'V' + (y - 50), O, 6) + ln('M' + x + ' ' + (y - 5) + 'V' + (y - 50), '#e9e4da', 3) + ln('M' + x + ' ' + (y - 14) + 'v7M' + x + ' ' + (y - 30) + 'v7', '#c0443a', 3) + fl('M' + (x - 7) + ' ' + (y - 42) + 'h14v8h-14z', '#f6ead0', 1.4) + ln('M' + (x - 3.5) + ' ' + (y - 38) + 'h7', O, 1.6) +
      '<rect x="' + (x - 9.5) + '" y="' + (y - 84) + '" width="19" height="34" rx="8" fill="#26272e" stroke="' + O + '" stroke-width="1.8"/>' + ln('M' + (x - 6) + ' ' + (y - 79) + 'v24', '#4a4d58', 1.6) + '<circle cx="' + x + '" cy="' + (y - 75) + '" r="5.4" fill="#101116"/><circle cx="' + x + '" cy="' + (y - 60) + '" r="5.4" fill="#101116"/><circle class="sigRed" cx="' + x + '" cy="' + (y - 75) + '" r="4" fill="#ff5a3c"/><circle class="sigGreen" cx="' + x + '" cy="' + (y - 60) + '" r="4" fill="#4ee07a"/>' + ln('M' + (x - 5.5) + ' ' + (y - 77) + 'q5.5 -6 11 0M' + (x - 5.5) + ' ' + (y - 62) + 'q5.5 -6 11 0', '#4a4d58', 2.2); } },
    shelf: { w: .5, d: 1.25, face: 'c', art: (c, r) => { const F = faceR(c + .5, r), wood = '#8a5a34', cols = ['#b5443a', '#3f7391', '#e0b03c', '#4f8a5b', '#e8dcc0', '#8a5a86'], H = 54; let b = ''; let n = 0;
      [3, 20, 37].forEach((z, s) => { b += pane(F, .07, z, 1.11, 14.5, '#4a2f1d', flat); let u = .1; const stop = [.98, .62, .86][s]; while (u < stop) { const w = .075 + ((n * 7) % 3) * .02, h = 9.5 + ((n * 5) % 4) * 1.1; b += pane(F, u, z, w, h, cols[n % 6], ' stroke="' + O + '" stroke-width=".7"') + seam(F, [[u + .015, z + h * .7], [u + w - .015, z + h * .7]], '#fff0cf', 1); u += w + .012; n++; } });
      const g = F(.95, 25), v = F(1.02, 38.5), t = iso(c + .25, r + .4, H), t2 = iso(c + .25, r + .95, H);
      return box(c, r, .5, 1.25, H, wood) + b + [3, 20, 37].map(z => seam(F, [[.05, z - .5], [1.2, z - .5]], shade(wood, .16), 2)).join('') + '<circle cx="' + N(g[0]) + '" cy="' + N(g[1]) + '" r="4.6" fill="#6fa9c4" stroke="' + O + '" stroke-width="1.1"/>' + fl('M' + N(g[0] - 3) + ' ' + N(g[1] - 1) + 'q3 -3 5 0q-1 3 -3 2z', '#79b765') + ln('M' + N(g[0]) + ' ' + N(g[1] + 5) + 'v2', '#c99a4b', 2) + fl('M' + N(v[0] - 2.5) + ' ' + N(v[1] + 1) + 'q-2 -5 1 -9h3q3 4 1 9z', '#e58a6b', 1) +
        fl('M' + N(t[0] - 4) + ' ' + N(t[1] - 6) + 'h8l-1.3 6q-2.7 1.4 -5.4 0z', '#c8693f', 1.4) + [[-3, -6, 215], [-1, -7, 250], [1, -7, -70], [3, -6, -35], [-3, -5, 155], [3, -5, 25]].map(([x, y, a], i) => frond(t[0] + x, t[1] + y, 6.5, a, i % 2 ? '#79b765' : '#548f49', .5)).join('') + box(c + .1, r + .82, .3, .34, 4, '#3f7391', H) + box(c + .12, r + .84, .26, .28, 3.5, '#e0b03c', H + 4); } },
    armchair: { w: 1.1, d: .95, face: 'r', art: (c, r) => { const col = '#8a4a66', p = iso(c + .56, r + .42, 28); return [[.08, .88], [1.02, .88], [1.02, .1]].map(([a, b]) => round(c + a, r + b, .04, .05, 0, 6, '#5a3a24')).join('') + soft(c, r, 1.1, .3, 37, col, 4, 9) + soft(c, r + .12, .25, .8, 21, col, 4, 7) + soft(c + .2, r + .2, .7, .73, 9, col, 4, 4) + soft(c + .22, r + .26, .66, .68, 7, shade(col, .16), 12, 6) +
      ln('M' + pt(iso(c + .4, r + .3, 32)) + 'l0 .1M' + pt(iso(c + .7, r + .3, 32)) + 'l0 .1', shade(col, -.35), 3) + '<g transform="translate(' + N(p[0]) + ' ' + N(p[1]) + ') rotate(12)">' + fl('M-8 -8Q0 -6 8 -8Q6 0 8 8Q0 6 -8 8Q-6 0 -8 -8Z', '#f2c14e', 1.7) + ln('M-4 -3l8 6M4 -3l-8 6', '#c98d1f', 1.2) + '</g>' + soft(c + .85, r + .12, .25, .8, 21, col, 4, 7); } },
    stove: { w: .75, d: .7, face: 'r', art: (c, r) => { const F = faceL(c + .06, r + .64), g = F(.31, 17), p = iso(c + .2, r + .2, 36), k = iso(c + .5, r + .42, 36), q = (u, z) => pt(F(u, z)); return ln('M' + p[0] + ' ' + p[1] + 'V' + (p[1] - 58), O, 9) + ln('M' + p[0] + ' ' + p[1] + 'V' + (p[1] - 58), '#3a3b42', 5.6) + ln('M' + (p[0] - 3) + ' ' + (p[1] - 28) + 'h6', '#6a6c78', 2) + [[.1, .6], [.65, .6], [.65, .1]].map(([a, b]) => round(c + a, r + b, .04, .05, 0, 6, '#2b2b2e')).join('') + box(c + .06, r + .06, .63, .58, 28, '#3a3b42', 5) + box(c, r, .75, .7, 3, '#4a4c55', 33) +
      '<path d="M' + q(.1, 9) + 'L' + q(.1, 20) + 'Q' + q(.13, 27) + ' ' + q(.31, 27) + 'Q' + q(.5, 27) + ' ' + q(.53, 20) + 'L' + q(.53, 9) + 'Z" fill="#c99a4b" stroke="' + O + '" stroke-width="1.4"/><path class="lampGlow" style="opacity:1" d="M' + q(.15, 11) + 'L' + q(.15, 20) + 'Q' + q(.18, 24.5) + ' ' + q(.31, 24.5) + 'Q' + q(.45, 24.5) + ' ' + q(.48, 20) + 'L' + q(.48, 11) + 'Z" fill="#ff8a3c"/>' + fl('M' + N(g[0] - 4) + ' ' + N(g[1] + 5) + 'q-2 -6 3 -11q0 4 3 5q1 5 -1 9z', '#ffe08e') + seam(F, [[.31, 11], [.31, 24]], '#3a3b42', 1.2) + glowAt([g[0], g[1]], 22) +
      fl('M' + N(k[0] - 7) + ' ' + N(k[1]) + 'q-1 -10 7 -10t7 10q-7 4 -14 0z', '#c0443a', 1.6) + ln('M' + N(k[0] - 5) + ' ' + N(k[1] - 9) + 'q5 -8 10 0', O, 1.8) + ln('M' + N(k[0] + 7) + ' ' + N(k[1] - 3) + 'l5 -4', O, 3) + '<path class="steam" d="M' + N(k[0] + 13) + ' ' + N(k[1] - 11) + 'c-3 -4 3 -6 0 -10" stroke="#fff4dd" stroke-width="1.6" fill="none" opacity=".7"/>'; } },
    beanbag: { w: .9, d: .9, art: (c, r) => { const p = iso(c + .45, r + .45), x = p[0], y = p[1]; return '<g transform="translate(' + x + ' ' + y + ') scale(.82)">' + fl('M-31 1C-34 -10 -24 -22 -12 -31C-7 -36 2 -37 6 -32C16 -26 32 -14 31 0C30 12 14 15 0 15C-15 15 -29 12 -31 1Z', '#e2745c', 2.2) + fl('M8 -31C18 -24 32 -13 31 0C30 11 16 15 4 15C18 8 20 -14 8 -31Z', '#c4583f', 0, ' opacity=".75"') + fl('M-22 -7C-16 -17 14 -18 20 -7C16 3 -16 4 -22 -7Z', '#f09a80') + ln('M-2 -33C-14 -22 -20 -12 -21 -6M3 -33C14 -24 19 -14 20 -7M-20 -4C-16 5 -14 10 -13 14M19 -4C16 4 15 9 14 13', '#a8452f', 1.3, ' opacity=".7"') + ln('M-14 -10q10 -5 20 -3', '#ffd0bf', 2.6) + fl('M-5 -33q4 -6 10 -1l-3 4z', '#a8452f', 1.5) + '</g>'; } },
    sofa: { w: 2, d: .95, face: 'r', art: (c, r) => { const col = '#6f9f74', lt = shade(col, .14), F = faceR(c + 2, r); const pil = (u, a, f, s) => { const p = iso(c + u, r + .4, 31); return '<g transform="translate(' + N(p[0]) + ' ' + N(p[1]) + ') rotate(' + a + ')">' + fl('M-8 -8Q0 -6 8 -8Q6 0 8 8Q0 6 -8 8Q-6 0 -8 -8Z', f, 1.7) + s + '</g>'; };
      return [[.08, .88], [1.92, .88], [1.92, .1]].map(([a, b]) => round(c + a, r + b, .04, .05, 0, 6, '#5a3a24')).join('') + soft(c, r, 2, .3, 36, col, 4, 9) + soft(c, r + .12, .26, .8, 21, col, 4, 7) + soft(c + .2, r + .2, 1.6, .73, 9, col, 4, 4) + soft(c + .24, r + .24, .75, .16, 17, lt, 14, 6) + soft(c + 1.01, r + .24, .75, .16, 17, lt, 14, 6) + soft(c + .24, r + .3, .76, .65, 7, lt, 12, 6) + soft(c + 1, r + .3, .76, .65, 7, lt, 12, 6) +
        pil(.52, 10, '#f2b7c4', ln('M-3 -2q3 -3 3 1q0 -4 3 -1q0 3 -3 5q-3 -2 -3 -5z', '#c65a86', 1.2)) + pil(1.42, 14, '#fff0cf', ln('M-5 -3h10M-5 1h10M-5 5h10', '#d98a4a', 1.2)) + soft(c + 1.74, r + .12, .26, .8, 21, col, 4, 7) +
        // a knitted throw over the near arm
        poly([iso(c + 1.74, r + .42, 25.5), iso(c + 2, r + .42, 25.5), iso(c + 2, r + .76, 25.5), iso(c + 1.74, r + .76, 25.5)], '#f6e8cd', ' stroke="' + O + '" stroke-width="1.2" stroke-linejoin="round"') + pane(F, .42, 9, .34, 16.5, '#ecd9b4', ' stroke="' + O + '" stroke-width="1.2" stroke-linejoin="round"') + seam(F, [[.44, 21], [.74, 21]], '#c8693f', 1.8) + seam(F, [[.44, 14], [.74, 14]], '#c8693f', 1.8) + rowOf(5, i => seam(F, [[.45 + i * .07, 9], [.45 + i * .07, 6]], '#ecd9b4', 1.2)); } },
    monstera: { w: .7, d: .7, art: (c, r) => { const p = iso(c + .35, r + .35, 22), x = p[0], y = p[1], lv = [[-13, -18, .66, -56], [14, -20, .7, 54], [-9, -32, .74, -26], [10, -36, .78, 24], [0, -26, .86, -3], [-12, -7, .54, -82], [13, -8, .56, 80]]; return round(c + .35, r + .35, .2, .27, 0, 20, '#ead9b8', '#4a3022') + ln('M' + N(x - 9) + ' ' + N(y + 9) + 'l4 4 5 -3 5 3 4 -4M' + N(x - 9) + ' ' + N(y + 15) + 'l4 4 5 -3 5 3 4 -4', '#c8693f', 1.5) +
      lv.map(([a, b]) => ln('M' + N(x) + ' ' + N(y) + 'Q' + N(x + a * .3) + ' ' + N(y + b * .7) + ' ' + N(x + a) + ' ' + N(y + b), '#3f6e3a', 2.4)).join('') + lv.map(([a, b, s, t], i) => split(x + a, y + b, s, t, ['#4c8a47', '#5f9e55', '#4c8a47', '#6aad5e', '#58964f', '#6aad5e', '#4c8a47'][i])).join(''); } },
    floorlamp: { w: .5, d: .5, art: (c, r) => { const b = iso(c + .25, r + .25, 4), x = b[0], y = b[1]; return glowAt([x, y - 66], 38) + round(c + .25, r + .25, .22, .2, 0, 4, '#6b4a30') + ln('M' + x + ' ' + (y - 1) + 'V' + (y - 62), O, 5) + ln('M' + x + ' ' + (y - 1) + 'V' + (y - 62), '#c99a4b', 2.4) + ln('M' + (x + 8) + ' ' + (y - 58) + 'v12', '#e8d9c0', 1.2) + '<circle cx="' + (x + 8) + '" cy="' + (y - 45) + '" r="1.8" fill="#c99a4b" stroke="' + O + '" stroke-width=".8"/>' + fl('M' + (x - 11) + ' ' + (y - 84) + 'h22l8 24q-19 7 -38 0z', '#f6d99a', 2) + fl('M' + (x + 4) + ' ' + (y - 83) + 'h7l7 23q-5 2 -10 2.500z', '#dfb36a', 0, ' opacity=".8"') + el([x, y - 84], 11, 3, '#fff0c9', 1.6) + ln('M' + (x - 17.5) + ' ' + (y - 63) + 'q17.5 6 35 0', '#c0443a', 2) + ln('M' + (x - 6) + ' ' + (y - 80) + 'l-4 17M' + (x + 1) + ' ' + (y - 80) + 'v19', '#fff0c9', 1.3, ' opacity=".8"'); } },
    fishtank: { w: 1.1, d: .55, face: 'r', art: (c, r) => { const F = faceL(c, r + .55), G = faceR(c + 1.1, r), z = 20, P = (u, h) => F(u, z + h), at = (u, h) => { const p = P(u, h); return N(p[0]) + ' ' + N(p[1]); }; const fish = (u, h, a, b) => { const p = P(u, h); return '<g class="fish"><g transform="translate(' + N(p[0]) + ' ' + N(p[1]) + ') skewY(26)">' + fl('M-5 0Q0 -5 5 0Q0 5 -5 0Z', a, .9) + fl('M-4 0l-4 -3.500v7z', a, .9) + ln('M0 -2.500v5', b, 1.4) + '<circle cx="2.8" cy="-.6" r=".8" fill="' + O + '"/></g></g>'; };
      return box(c, r, 1.1, .55, z, '#8a5a34') + pane(F, .07, 3, .46, 14, '#9c6a40', ' stroke="' + O + '" stroke-width="1"') + pane(F, .57, 3, .46, 14, '#9c6a40', ' stroke="' + O + '" stroke-width="1"') + [.47, .63].map(u => { const p = F(u, 10); return '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="1.3" fill="#e0b35a"/>'; }).join('') +
        pane(F, 0, z, 1.1, 24, '#8fd0e0', flat) + pane(G, 0, z, .55, 24, '#6bb3c8', flat) + pane(F, 0, z, 1.1, 4, '#ecd29a', flat) + pane(G, 0, z, .55, 4, '#cfae72', flat) + ln('M' + at(.16, 4) + 'q-3 -6 1 -9t0 -8M' + at(.24, 4) + 'q3 -4 0 -8M' + at(.94, 4) + 'q3 -6 -1 -10t1 -6', '#4f9a55', 2.2) + fl('M' + at(.6, 3) + 'l0 -8 3 1.5 0 -3 3 1.5 0 -2 3 1.5 0 10z', '#c79a8a', 1) + fish(.42, 15, '#ff8a3c', '#fff') + fish(.72, 11, '#ffd54a', '#fff4c9') + '<g fill="#eafaff" opacity=".9">' + [[.33, 9, 1.2], [.35, 14, 1], [.32, 18, 1.5]].map(q => { const p = P(q[0], q[1]); return '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="' + q[2] + '"/>'; }).join('') + '</g>' +
        pane(F, .08, z + 5, .07, 17, '#ffffff', ' stroke="none" opacity=".35"') + pane(F, 0, z, 1.1, 24, 'none') + pane(G, 0, z, .55, 24, 'none') + box(c, r, 1.1, .55, 3.5, '#4a4c55', z + 24); } },
    record: { w: 1, d: .6, face: 'r', art: (c, r) => { const F = faceL(c, r + .6), p = iso(c + .42, r + .3, 30.5), cols = ['#c0443a', '#3f7391', '#e0b03c', '#4f8a5b', '#8a5a86', '#e8dcc0']; return [[.06, .54], [.94, .54], [.94, .06]].map(([a, b]) => round(c + a, r + b, .035, .045, 0, 6, '#5a3a24')).join('') + box(c, r, 1, .6, 20, '#a0623a', 6) + pane(F, .07, 9, .5, 14, '#4a2f1d', flat) + rowOf(9, i => pane(F, .09 + i * .052, 9, .04, 11.5 + (i % 3), cols[i % 6], ' stroke="' + O + '" stroke-width=".5"')) + pane(F, .63, 9, .3, 14, '#6b4a30', ' stroke="' + O + '" stroke-width="1"') + rowOf(4, i => seam(F, [[.67, 12 + i * 2.8], [.89, 12 + i * 2.8]], '#c99a4b', 1)) +
      box(c + .06, r + .05, .74, .5, 4, '#e8dcc0', 26) + el(p, 12.5, 6.2, '#1d1d22', 1.5) + '<g transform="translate(' + N(p[0]) + ' ' + N(p[1]) + ') scale(1 .5)"><g class="spin"><circle r="11.5" fill="#1d1d22"/><path d="M-9 -3a9.5 9.5 0 0 1 6 -6M9 3a9.5 9.5 0 0 1 -6 6" stroke="#6a6c78" stroke-width="1.6" fill="none"/><circle r="4.4" fill="#e05a4a"/><path d="M-2.5 -1.500h5" stroke="#ffe7c9" stroke-width="1.3"/></g></g>' + (() => { const a = iso(c + .72, r + .14, 32); return ln('M' + pt(a) + 'l-1 9l-7 1', O, 3) + ln('M' + pt(a) + 'l-1 9l-7 1', '#d9ab56', 1.3) + '<circle cx="' + N(a[0]) + '" cy="' + N(a[1]) + '" r="2.2" fill="#d9ab56" stroke="' + O + '" stroke-width="1"/>'; })() + (() => { const a = iso(c + .91, r + .3, 26); return fl('M' + N(a[0] - 3.5) + ' ' + N(a[1] - 7) + 'h7l-1 7q-2.5 1.5 -5 0z', '#4f8f8a', 1.2) + frond(a[0] - 1, a[1] - 7, 9, -120, '#5a9a4e', .45) + frond(a[0] + 1, a[1] - 7, 9, -60, '#79b765', .45) + frond(a[0], a[1] - 7, 10, -90, '#5a9a4e', .4); })(); } },
    // painted back to front: headboard, frame, mattress, pillow, then the quilt with its turned-down edge and the footboard
    bed: { w: 2.3, d: 1.2, art: (c, r) => { const F = faceL(c, r + 1.2), Q = faceL(c + .82, r + 1.17), col = '#5f93c4', z = 26, st = (u) => poly([iso(c + u, r + .05, z), iso(c + u + .1, r + .05, z), iso(c + u + .1, r + 1.15, z), iso(c + u, r + 1.15, z)], '#f6e8cd', ' stroke="none" opacity=".85"'); return soft(c, r, .2, 1.2, 40, '#8a5a34', 0, 6) + box(c + .14, r + .02, 2.05, 1.16, 11, '#9c6a40') + pane(F, .3, 2, .8, 7, '#8a5a34', ' stroke="' + O + '" stroke-width="1"') + pane(F, 1.2, 2, .8, 7, '#8a5a34', ' stroke="' + O + '" stroke-width="1"') + [.7, 1.6].map(u => { const p = F(u, 5.5); return '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="1.3" fill="#e0b35a"/>'; }).join('') +
      soft(c + .17, r + .04, 1.98, 1.12, 11, '#f6efe6', 11, 5) + soft(c + .24, r + .18, .44, .84, 8, '#ffffff', 21, 7) + soft(c + .8, r, 1.36, 1.2, 15, col, 11, 6) + [1.18, 1.5, 1.82].map(st).join('') + [.4, .72, 1.04].map(u => pane(Q, u - .02, 13, .1, 12, '#e4d3b2', ' stroke="none" opacity=".85"')).join('') + soft(c + .74, r - .01, .28, 1.22, 6, '#dbe9f5', 22, 5) + soft(c + 2.13, r, .17, 1.2, 22, '#8a5a34', 0, 6); } },
    cushions: { w: .95, d: .95, art: (c, r) => { const p = iso(c + .5, r + .5, 5), cu = (x, y, rx, f, k) => { const d = shade(f, -.2); return fl('M' + (x - rx) + ' ' + y + 'C' + (x - rx - 2) + ' ' + (y + 13) + ' ' + (x + rx + 2) + ' ' + (y + 13) + ' ' + (x + rx) + ' ' + y + 'Z', d, 1.8) + el([x, y], rx, rx * .5, f, 1.8) + ln('M' + (x - rx * .55) + ' ' + (y - rx * .2) + 'L' + (x + rx * .55) + ' ' + (y + rx * .2) + 'M' + (x + rx * .55) + ' ' + (y - rx * .2) + 'L' + (x - rx * .55) + ' ' + (y + rx * .2) + 'M' + (x - rx * .75) + ' ' + y + 'H' + (x + rx * .75), k, 1.2, ' opacity=".7"') + el([x, y], 2.2, 1.4, k, 1); }; const x = p[0], y = p[1]; return cu(x + 11, y + 3, 17, '#f2c14e', '#b87f1a') + cu(x - 9, y - 1, 19, '#8d6bb0', '#dcc6ee') + cu(x - 7, y - 10, 16, '#e58a6b', '#fff0dc'); } },
    cattree: { w: .8, d: .8, art: (c, r) => { const post = (a, b, z0, z1) => { const p = iso(c + a, r + b, z0); return round(c + a, r + b, .075, .075, z0, z1, '#dcbf8c') + ln(rowOf(Math.floor((z1 - z0) / 4), i => 'M' + N(p[0] - 2.6) + ' ' + N(p[1] - 3 - i * 4) + 'q2.6 1.8 5.2 0'), '#a8854e', 1.1); }, plush = '#c98f8a', F = faceL(c + .3, r + .72), h = F(.21, 9), b = iso(c + .68, r + .3, 46), t = iso(c + .4, r + .34, 78); return soft(c, r, .8, .8, 6, plush, 0, 5) + post(.18, .2, 5, 72) + box(c + .3, r + .3, .42, .42, 18, '#e3cda6', 5) + el([h[0], h[1] - 4], 5, 6, '#4a2f1d', 1.4) + soft(c + .26, r + .26, .5, .5, 4, plush, 23, 4) + soft(c + .02, r + .06, .66, .52, 5, plush, 46, 5) + ln('M' + N(b[0]) + ' ' + N(b[1]) + 'v13', '#e8d9c0', 1.2) + '<circle cx="' + N(b[0]) + '" cy="' + N(b[1] + 16) + '" r="3.6" fill="#f2c14e" stroke="' + O + '" stroke-width="1.3"/>' + post(.34, .3, 50, 74) + soft(c + .08, r + .06, .62, .56, 9, plush, 72, 8) + el([t[0], t[1] - 2], 12, 6, shade(plush, -.3)) + el([t[0], t[1] - .5], 10, 4.4, '#f0d3c6'); } },
    moonrug: { w: 2.3, d: 2.3, flat: true, art: (c, r) => { const p = iso(c + 1.15, r + 1.15), R = (k, f, w) => el(p, 45.5 * k, 22.8 * k, f, w || 0); let fr = ''; for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; fr += 'M' + N(p[0] + Math.cos(a) * 45) + ' ' + N(p[1] + Math.sin(a) * 22.5) + 'L' + N(p[0] + Math.cos(a) * 49) + ' ' + N(p[1] + Math.sin(a) * 24.6); }
      return ln(fr, '#ead9b4', 1.6) + R(1, '#33536e', 1.8) + R(.9, '#e6cf9a') + R(.86, '#3f6786') + R(.5, '#e6cf9a') + R(.46, '#33536e') + rowOf(12, i => { const a = i / 12 * Math.PI * 2, x = p[0] + Math.cos(a) * 31, y = p[1] + Math.sin(a) * 15.5; return el([x, y], 3, 1.6, i % 2 ? '#e6cf9a' : '#e58f6a'); }) + fl('M' + N(p[0] + 5) + ' ' + N(p[1] - 7) + 'a14 7 0 1 0 0 14a11 5.6 0 1 1 0 -14z', '#f4e3b4'); } },
    table: { w: .95, d: .95, art: (c, r) => { const p = iso(c + .475, r + .475, 15), x = p[0], y = p[1]; return [[.2, .2], [.75, .2], [.2, .75], [.75, .75]].map(([a, b]) => round(c + a, r + b, .045, .055, 0, 12, '#5a3a24')).join('') + round(c + .475, r + .475, .46, .46, 11, 15, '#a86d42') + el([x, y], 18, 9, '#c08552', 0, ' opacity=".55"') + el([x - 7, y - 1], 5, 2.5, '#f6ead0', 1) + el([x - 7, y - 2], 3.2, 1.5, '#8a5638') + el([x + 8, y + 2], 5, 2.5, '#f6ead0', 1) + el([x + 8, y + 1], 3.2, 1.5, '#8a5638') + fl('M' + N(x - 2) + ' ' + N(y - 8) + 'q-1 6 4 6t5 -6z', '#7fb0c4', 1.3) + ln('M' + N(x + 7) + ' ' + N(y - 7) + 'l3 -3', O, 2) + el([x + 2.500, y - 8], 4.6, 1.9, '#9cc6d6', 1.1) + '<circle cx="' + N(x + 2.5) + '" cy="' + N(y - 10.5) + '" r="1.3" fill="#e0b35a" stroke="' + O + '" stroke-width=".8"/>' + '<path class="steam" d="M' + N(x - 7) + ' ' + N(y - 5) + 'c-3-4 3-6 0-10" stroke="#fff4dd" stroke-width="1.4" fill="none" opacity=".6"/>'; } },
    trolley: { w: 1.05, d: .55, face: 'r', art: (c, r) => { const F = faceL(c, r + .55), wh = (u, v) => { const p = iso(c + u, r + v, 3); return '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="3.4" fill="#2b2320" stroke="' + O + '" stroke-width="1"/><circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="1.2" fill="#d9ab56"/>'; }, cup = (u, v, col) => { const p = iso(c + u, r + v, 32); return fl('M' + N(p[0] - 2.8) + ' ' + N(p[1] - 6) + 'h5.6l-.9 6q-1.900 .9 -3.8 0z', col, .9); };
      return wh(.12, .08) + wh(.93, .08) + box(c, r, 1.05, .55, 5, '#c0443a', 5) + [[.05, .5], [1, .5], [1, .05]].map(([a, b]) => round(c + a, r + b, .025, .03, 10, 28, '#d9ab56')).join('') + pane(F, .1, 10, .36, 9, '#f2e2c0', ' stroke="' + O + '" stroke-width=".9"') + pane(F, .56, 10, .34, 11, '#e8a24a', ' stroke="' + O + '" stroke-width=".9"') + seam(F, [[.16, 14], [.4, 14]], '#c0443a', 1.4) + box(c, r, 1.05, .55, 4, '#c0443a', 28) + seam(F, [[.06, 30], [.99, 30]], '#f2c14e', 1.2) + cup(.2, .2, '#fbf3e6') + cup(.42, .2, '#fbf3e6') + (() => { const p = iso(c + .74, r + .26, 32); return el(p, 9, 4.6, '#dbe7ea', 1.1) + el([p[0] - 3, p[1] - 2.5], 3.6, 2.6, '#e2a25c', 1) + el([p[0] + 3.2, p[1] - 2], 3.6, 2.6, '#d98f4a', 1) + el([p[0], p[1] - 5], 3.6, 2.6, '#edb26c', 1); })() + wh(.12, .55) + wh(.93, .55) + ln('M' + pt(iso(c, r + .5, 32)) + 'L' + pt(iso(c - .12, r + .5, 42)) + 'L' + pt(iso(c - .12, r + .05, 42)) + 'L' + pt(iso(c, r + .05, 32)), O, 3.4) + ln('M' + pt(iso(c, r + .5, 32)) + 'L' + pt(iso(c - .12, r + .5, 42)) + 'L' + pt(iso(c - .12, r + .05, 42)) + 'L' + pt(iso(c, r + .05, 32)), '#d9ab56', 1.7); } },
    telescope: { w: .75, d: .75, art: (c, r) => { const top = iso(c + .37, r + .37, 44), t = (a, b) => { const p = iso(c + a, r + b, 0); return ln('M' + pt(top) + 'L' + pt(p), O, 4.4) + ln('M' + pt(top) + 'L' + pt(p), '#a86d42', 2.4); }; const [x, y] = top;
      return t(.05, .3) + t(.7, .08) + t(.42, .72) + '<g transform="translate(' + N(x) + ' ' + N(y - 3) + ') rotate(-34)">' + fl('M-15 -3.500h13v7h-13z', '#d9ab56', 1.4) + fl('M-3 -4.500h17v9h-17z', '#33536e', 1.4) + fl('M13 -5.800h6v11.600h-6z', '#d9ab56', 1.4) + fl('M-19 -2.300h4.500v4.600h-4.5z', '#2b2320', 1.1) + ln('M0 -2h11', '#7fa3b8', 1.4) + '</g>' + el([x, y], 3, 2.6, '#d9ab56', 1.2); } },
    pumpkin: { w: .55, d: .5, art: (c, r) => { const p = iso(c + .27, r + .25, 9), x = p[0], y = p[1]; return el([x - 9, y + 1], 7, 9, '#d9702a', 1.7) + el([x + 9, y + 1], 7, 9, '#c9621f', 1.7) + el([x - 4.5, y], 7, 10.5, '#ee8a38', 1.7) + el([x + 4.5, y], 7, 10.5, '#e27c2c', 1.7) + el([x, y + .5], 5.5, 11, '#f59a48', 1.7) + ln('M' + N(x - 5) + ' ' + N(y - 5) + 'q-2 4 -1 9', '#ffc58a', 1.6) + fl('M' + N(x - 2.5) + ' ' + N(y - 9) + 'q1 -5 -2 -8l4 -2q3 5 3 10z', '#6a7d3a', 1.5) + frond(x + 3, y - 11, 10, -14, '#6fa443', .55) + ln('M' + N(x - 2) + ' ' + N(y - 11) + 'q-8 -1 -7 -5t4 -1t-3 4', '#6a7d3a', 1.3) + ln('M' + N(x - 3) + ' ' + N(y + 3) + 'q3 2 6 0', '#a84f16', 0); } },
  };
  // how much room each one takes up when drawn at 0, 0 [x, y, width, height], so its shop picture fits the card
  const SIZE = { rug: [-58, -1, 144, 72], pothos: [-24, -34, 48, 49], lantern: [-8, -64, 30, 75], luggage: [-14, -34, 39, 54], signal: [-9, -78, 19, 88], shelf: [-35, -62, 49, 86], armchair: [-24, -34, 52, 62], stove: [-20, -88, 41, 107], beanbag: [-26, -18, 52, 43], sofa: [-24, -33, 77, 73], monstera: [-39, -79, 80, 93], floorlamp: [-19, -84, 38, 95], fishtank: [-18, -47, 48, 71], record: [-17, -28, 45, 50], bed: [-29, -35, 90, 83], cushions: [-28, -9, 56, 31], cattree: [-17, -76, 35, 94], pumpkin: [-15, -21, 32, 31], moonrug: [-50, 7, 100, 52], table: [-20, -14, 40, 42], trolley: [-20, -46, 52, 70], telescope: [-22, -62, 46, 84] };
  const DESK = { c: 2.9, r: 0, w: 2.2, d: .9, h: 32 };
  /* The desk: a top that juts out a little, drawers on the front, a brass knob on each. */
  function deskBody(color) {
    const F = faceL(DESK.c + .06, DESK.r + DESK.d - .06), dk = shade(color, -.2);
    return box(DESK.c + .06, DESK.r, DESK.w - .12, DESK.d - .06, DESK.h - 4, color) + [[.08, 5, .56, 20], [1.44, 16, .56, 9], [1.44, 5, .56, 9]].map(([u, z, w, h]) => { const p = F(u + w / 2, z + h / 2 + (h > 12 ? 5 : 0)); return pane(F, u, z, w, h, shade(color, -.04), ' stroke="' + O + '" stroke-width="1.2" stroke-linejoin="round"') + '<circle cx="' + N(p[0]) + '" cy="' + N(p[1]) + '" r="1.5" fill="#e0b35a" stroke="' + O + '" stroke-width=".7"/>'; }).join('') +
      pane(F, .72, 0, .64, DESK.h - 5, dk, flat) + box(DESK.c, DESK.r, DESK.w, DESK.d, 4, color, DESK.h - 4);
  }

  /* Where each desk thing stands on the desk top (u along it, v towards you), so none of them share a place. */
  const ON_DESK = { lamp: [.2, .2], cactus: [1.16, .15], plush: [1.52, .18], books: [1.95, .18], notebook: [1.04, .52], laptop: [1.04, .52], coffee: [.24, .6], onigiri: [.58, .74], punch: [1.54, .74], tea: [2, .68] };
  function deskTop(have) {
    const on = (id) => have.includes(id), at = (id) => iso(DESK.c + ON_DESK[id][0], DESK.r + ON_DESK[id][1], DESK.h), sh = (p, a) => el(p, a, a / 2, '#000', 0, ' opacity=".16"');
    const steam = (x, y) => '<path class="steam" d="M' + N(x) + ' ' + N(y) + 'c-3-4 3-6 0-10" stroke="#fff4dd" stroke-width="1.6" fill="none" opacity=".7"/>';
    const ART = {
      laptop: ([x, y]) => fl('M' + (x - 19) + ' ' + (y + 1) + 'l19 9.5 19 -9.5 -19 -9.500z', '#c9ccd3', 1.5) + ln('M' + (x - 10) + ' ' + (y + 1) + 'l9 4.5 9.5 -4.500M' + (x - 5) + ' ' + (y - 1.5) + 'l9 4.5', '#8f939b', 1.4) + fl('M' + (x - 19) + ' ' + (y + 1) + 'l19 -9.500v-22l-19 9.500z', '#5a5f6b', 1.5) + fl('M' + (x - 17) + ' ' + (y - 2) + 'l15 -7.500v-16l-15 7.500z', '#ffe9b8') + ln('M' + (x - 14) + ' ' + (y - 13) + 'l8 -4M' + (x - 14) + ' ' + (y - 9) + 'l9 -4.5', '#d98a4a', 1.4),
      notebook: ([x, y]) => fl('M' + (x - 19) + ' ' + (y + 1) + 'l19 9.5 19 -9.5 -19 -9.500z', '#a8452f', 1.5) + fl('M' + (x - 17) + ' ' + (y - .5) + 'q9 1 17 9q9 -9 17 -9q-8 -2 -17 -8.500q-9 6 -17 8.500z', '#fbf3e0', 1.2) + ln('M' + x + ' ' + (y - 8) + 'v16', '#b9a58c', 1) + ln('M' + (x - 11) + ' ' + (y - .5) + 'l8 4.500M' + (x - 8) + ' ' + (y - 2.5) + 'l7 4M' + (x + 4) + ' ' + (y + 1.5) + 'l7 -3.5', '#8a9bb5', 1) + '<g class="pencil">' + ln('M' + (x + 3) + ' ' + (y + 1) + 'l12 -11', O, 4.4) + ln('M' + (x + 5) + ' ' + (y - .8) + 'l10 -9.2', '#f0b429', 2.4) + '</g>',
      coffee: ([x, y]) => sh([x, y], 8) + fl('M' + (x - 6) + ' ' + (y - 11) + 'h12v9q-6 5 -12 0z', '#f6ead0', 1.5) + ln('M' + (x + 6) + ' ' + (y - 9) + 'q5 0 4 4t-4 3', O, 1.7) + ln('M' + (x - 5) + ' ' + (y - 5) + 'q5 3.5 10 0', '#3a6ea5', 2) + el([x, y - 11], 6, 2.6, '#6b4028', 1.4) + steam(x, y - 15),
      tea: ([x, y]) => sh([x, y], 11) + ln('M' + (x - 9) + ' ' + (y - 10) + 'q-7 -1 -5 5t6 3', O, 2) + fl('M' + (x + 8) + ' ' + (y - 4) + 'q4 -1 7 -8l2 1q-1 9 -8 12z', '#6f9fb3', 1.4) + el([x, y - 6], 10, 8, '#7fb0c4', 1.6) + ln('M' + (x - 5) + ' ' + (y - 10) + 'q3 -2 6 -2', '#d3ebf2', 1.8) + el([x, y - 13], 5, 2, '#6f9fb3', 1.3) + '<circle cx="' + x + '" cy="' + (y - 16) + '" r="1.7" fill="#e0b35a" stroke="' + O + '" stroke-width="1"/>' + steam(x + 16, y - 15),
      books: () => box(DESK.c + 1.72, .03, .46, .3, 5, '#b5443a', DESK.h) + box(DESK.c + 1.76, .05, .4, .26, 4.5, '#e8dcc0', DESK.h + 5) + box(DESK.c + 1.73, .04, .42, .27, 5, '#3f7391', DESK.h + 9.5) + seam(faceL(DESK.c + 1.72, .33), [[.06, DESK.h + 2.5], [.3, DESK.h + 2.5]], '#f2c14e', 1.2) + seam(faceL(DESK.c + 1.73, .31), [[.06, DESK.h + 12], [.26, DESK.h + 12]], '#ffe7ad', 1.2),
      lamp: ([x, y]) => glowAt([x + 3, y - 17], 24) + el([x, y], 7.5, 3.8, '#c99a4b', 1.5) + ln('M' + x + ' ' + (y - 1) + 'v-17', O, 4) + ln('M' + x + ' ' + (y - 1) + 'v-17', '#e0b35a', 1.8) + fl('M' + (x - 10) + ' ' + (y - 17) + 'q1 -10 11 -10t13 10q-12 4 -24 0z', '#2f7d57', 1.5) + ln('M' + (x - 5) + ' ' + (y - 21) + 'q2 -3 6 -3', '#8fd0ad', 1.6) + el([x + 2, y - 16.5], 6, 1.6, '#fff0b8'),
      cactus: ([x, y]) => sh([x, y], 7) + fl('M' + (x - 5) + ' ' + (y - 7) + 'h10l-1.5 7q-3.5 1.8 -7 0z', '#c8693f', 1.3) + fl('M' + (x - 4) + ' ' + (y - 7) + 'v-9a4 4 0 0 1 8 0v9z', '#5c9a5a', 1.3) + ln('M' + (x - 4) + ' ' + (y - 11) + 'h-3v-4M' + (x + 4) + ' ' + (y - 9) + 'h3v-5', O, 4) + ln('M' + (x - 4) + ' ' + (y - 11) + 'h-3v-4M' + (x + 4) + ' ' + (y - 9) + 'h3v-5', '#5c9a5a', 2) + ln('M' + (x - 1.3) + ' ' + (y - 17) + 'v8M' + (x + 1.3) + ' ' + (y - 17) + 'v8', '#a5d19a', .8) + '<circle cx="' + x + '" cy="' + (y - 20.5) + '" r="2.2" fill="#f28aa5" stroke="' + O + '" stroke-width=".9"/>',
      onigiri: ([x, y]) => el([x, y], 9, 4.5, '#dbe7ea', 1.3) + fl('M' + (x - 6.5) + ' ' + (y - 1.5) + 'q-1 -3 4 -9q2.5 -2.5 5 0q5 6 4 9q-6.5 3 -13 0z', '#fbfaf5', 1.4) + fl('M' + (x - 3) + ' ' + (y - 5) + 'h6v5q-3 1 -6 0z', '#24302a'),
      punch: ([a, b]) => { const x = 0, y = 0; return '<g transform="translate(' + N(a) + ' ' + N(b) + ') scale(.82)">' + sh([x, y + 1], 9) + ln('M' + (x - 9) + ' ' + (y - 4) + 'l9 3l8 -1M' + (x - 8) + ' ' + (y + 3) + 'l8 -4', O, 4.6) + ln('M' + (x - 9) + ' ' + (y - 4) + 'l9 3l8 -1M' + (x - 8) + ' ' + (y + 3) + 'l8 -4', '#b9bec7', 2.4) + '<circle cx="' + x + '" cy="' + (y - 1) + '" r="1.5" fill="#e0b35a" stroke="' + O + '" stroke-width=".7"/>' + fl('M' + (x + 6) + ' ' + (y + 1) + 'l9 -3 2 4 -9 3z', '#f2c14e', 1) + '</g>'; },
      plush: ([x, y]) => sh([x, y], 9) + '<g transform="translate(' + N(x) + ' ' + N(y - .5) + ') scale(.17)">' + TL.kapiArt.sprite({ neck: 'bowtie' }, { fur: '#c79a6e', dark: '#9a7350' }, 'front') + '</g>',
    };
    let g = Object.keys(ART).filter(k => on(k) && !(k === 'notebook' && on('laptop'))).sort((a, b) => (ON_DESK[a][0] + ON_DESK[a][1]) - (ON_DESK[b][0] + ON_DESK[b][1])).map(k => ART[k](at(k))).join('');
    if (on('train')) { // a wind-up train that runs along the luggage rack above the windows
      const wheels = (x) => [4, 12].map(d => '<circle cx="' + (x + d) + '" cy="0" r="2.2" fill="#d9ab56" stroke="' + O + '" stroke-width="1"/>').join('');
      const car = (x, col) => '<rect x="' + x + '" y="-11" width="16" height="10" rx="2" fill="' + col + '" stroke="' + O + '" stroke-width="1.2"/>' + fl('M' + (x + 2.5) + ' -8.500h3v3.500h-3zM' + (x + 6.5) + ' -8.500h3v3.500h-3zM' + (x + 10.5) + ' -8.500h3v3.500h-3z', '#ffe7ad') + wheels(x);
      g += onLong(12, 9, '<g class="rackTrain">' + ln('M15 -3h4M33 -3h4', O, 1.6) + car(0, '#3f7391') + car(18, '#e0b03c') + fl('M37 -1v-13h7v5h9q3 4 1 8z', '#c0443a', 1.2) + fl('M39 -12h3v3h-3z', '#ffe7ad') + fl('M48 -9v-6h4v6z', '#3a3b42', 1) + wheels(38) + '<circle class="puff" cx="50" cy="-19" r="3" fill="#fff4dd"/></g>');
    }
    return g;
  }

  /* ---------- The student's own colours ----------
     Each carriage can have its own floor, walls and outside. 0 is how the carriage came. */
  const PAINT = {
    floor: ['', '#c08a4e', '#74492b', '#8f8a84', '#4f7d94', '#7f9a6c', '#c48a8c', '#6d4f74', '#dcc9a4', '#3c3a40'],
    wall: ['', '#d9c6a3', '#b4623f', '#2f4d3c', '#6f9cb5', '#7f6f9e', '#c07f86', '#b98c35', '#252b42', '#4a4038'],
    outside: ['', '#b23a32', '#c97a2b', '#c9a02f', '#3f7a4c', '#2f6f86', '#34508c', '#74508a', '#b3607c', '#33302f'],
  };
  const PAINT_NAMES = { floor: ['As it came', 'Honey oak', 'Walnut', 'Ash', 'Sea blue', 'Sage', 'Rose', 'Plum', 'Cream', 'Charcoal'], wall: ['As it came', 'Cream', 'Terracotta', 'Forest', 'Sky', 'Lilac', 'Rose', 'Mustard', 'Midnight', 'Cocoa'], outside: ['As it came', 'Signal red', 'Orange', 'Mustard', 'Green', 'Teal', 'Navy', 'Purple', 'Pink', 'Coal'] };
  const PATTERNS = ['Boards', 'Parquet', 'Checks', 'Carpet'];
  const dress = (pl, st) => { // the place, wearing the student's colours
    const f = PAINT.floor[st.f], w = PAINT.wall[st.w], out = Object.assign({}, pl, { pattern: st.p || 0 });
    if (f) out.boards = f; if (w) { out.wall = w; out.wall2 = shade(w, -.2); } return out;
  };
  /* The floor, drawn as a few big paths so a whole train of rooms stays light. */
  function floorArt(wood, pattern) {
    const line = shade(wood, -.2), Z = (c, r, w, d) => 'M' + pt(iso(c, r)) + 'L' + pt(iso(c + w, r)) + 'L' + pt(iso(c + w, r + d)) + 'L' + pt(iso(c, r + d)) + 'Z', fill = (d, col) => '<path d="' + d + '" fill="' + col + '"/>', tones = [.05, -.03, .02, -.06], sets = ['', '', '', '']; let lines = '';
    if (pattern === 1) { // parquet: little squares of four boards, turned one way and then the other
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (let k = 0; k < 4; k++) { const d = (c + r) % 2 ? Z(c, r + k / 4, 1, .25) : Z(c + k / 4, r, .25, 1); sets[(k + c * 3 + r) % 4] += d; }
      return sets.map((d, i) => fill(d, shade(wood, tones[i] * 1.6))).join('') + '<path d="' + sets.join('') + '" fill="none" stroke="' + line + '" stroke-width=".7"/>';
    }
    if (pattern === 2) { let a = '', b = ''; for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { if ((c + r) % 2) a += Z(c, r, 1, 1); else b += Z(c, r, 1, 1); } return fill(a, shade(wood, .34)) + fill(b, shade(wood, -.1)) + '<path d="' + a + '" fill="none" stroke="' + line + '" stroke-width=".9"/>'; }
    if (pattern === 3) { let dots = ''; for (let c = .5; c < COLS; c += .5) for (let r = .5; r < ROWS; r += .5) dots += 'M' + pt(iso(c + (r % 1 ? .25 : 0), r)) + 'h.1'; return fill(Z(0, 0, COLS, ROWS), wood) + '<path d="' + dots + '" stroke="' + shade(wood, .16) + '" stroke-width="1.8" stroke-linecap="round"/><path d="' + Z(.35, .35, COLS - .7, ROWS - .7) + Z(.5, .5, COLS - 1, ROWS - 1) + '" fill="none" stroke="' + shade(wood, .3) + '" stroke-width="1.4"/>'; }
    for (let i = 0; i < ROWS * 2; i++) { // long boards in close tones, their ends staggered
      const r = i / 2; sets[i % 4] += Z(0, r, COLS, .5); if (i) lines += 'M' + pt(iso(0, r)) + 'L' + pt(iso(COLS, r));
      for (let c = 1.1 + (i * 1.7) % 2.6; c < COLS; c += 2.6) lines += 'M' + pt(iso(c, r)) + 'L' + pt(iso(c, r + .5));
    }
    return sets.map((d, i) => fill(d, shade(wood, tones[i]))).join('') + '<path d="' + lines + '" stroke="' + line + '" stroke-width="1" fill="none"/>';
  }

  /* ---------- The carriage shell ---------- */
  function shell(pl, livery, id) {
    const floor = [iso(0, 0), iso(COLS, 0), iso(COLS, ROWS), iso(0, ROWS)];
    const wood = pl.boards || TL.kapiArt.mix(pl.table, pl.floor, .4); // a warm plank floor, or the colour the student chose
    const planks = floorArt(wood, pl.pattern) +
      // light from the windows and the lamps lies on the floor, and the walls shade the corner
      WINS.map(([a, b]) => [a / 31.3, b / 31.3]).map(([a, b]) => poly([iso(a + .5, .9), iso(b + .5, .9), iso(b + 1.5, 2.7), iso(a + 1.5, 2.7)], '#ffe6b0', ' stroke="none" opacity=".09"')).join('') +
      poly([iso(0, 0), iso(COLS, 0), iso(COLS, .32), iso(.32, .32), iso(.32, ROWS), iso(0, ROWS)], '#000', ' stroke="none" opacity=".2"');
    const longWall = [iso(0, 0), iso(COLS, 0), iso(COLS, 0, WALL), iso(0, 0, WALL)], shortWall = [iso(0, 0), iso(0, ROWS), iso(0, ROWS, WALL), iso(0, 0, WALL)];
    const slabFront = [iso(0, ROWS), iso(COLS, ROWS), iso(COLS, ROWS, -22), iso(0, ROWS, -22)], slabSide = [iso(COLS, 0), iso(COLS, ROWS), iso(COLS, ROWS, -22), iso(COLS, 0, -22)];
    const stripe = (a, b) => '<path d="M' + pt(a) + 'L' + pt(b) + '" stroke="#f2c14e" stroke-width="3"/>';
    // a bogie: dark frame with two wheels, tucked under the body
    const bogie = (c) => { const a = iso(c, ROWS - .1, -24), b = iso(c + 1.2, ROWS - .1, -24);
      return '<path d="M' + pt(a) + 'L' + pt(b) + '" stroke="#1a120d" stroke-width="9" stroke-linecap="round"/>' +
        [a, b].map(p => '<circle cx="' + p[0] + '" cy="' + (p[1] + 4) + '" r="10" fill="#1a120d" stroke="#5a4a3c" stroke-width="2"/><circle cx="' + p[0] + '" cy="' + (p[1] + 4) + '" r="3" fill="#c99a4b"/>').join(''); };
    // wainscot band and luggage rack on the long wall, door on the short wall
    const wains = poly([iso(0, 0, 0), iso(COLS, 0, 0), iso(COLS, 0, 34), iso(0, 0, 34)], pl.wall2, ' stroke="none"') + poly([iso(0, 0, 0), iso(0, ROWS, 0), iso(0, ROWS, 34), iso(0, 0, 34)], shade(pl.wall2, -.1), ' stroke="none"') +
      '<path d="' + Array.from({ length: COLS * 4 - 1 }, (_, i) => 'M' + pt(iso((i + 1) / 4, 0, 1)) + 'V' + (iso((i + 1) / 4, 0, 33)[1]).toFixed(1)).join('') + Array.from({ length: ROWS * 4 - 1 }, (_, i) => 'M' + pt(iso(0, (i + 1) / 4, 1)) + 'V' + (iso(0, (i + 1) / 4, 33)[1]).toFixed(1)).join('') + '" stroke="' + shade(pl.wall2, -.22) + '" stroke-width="1" fill="none"/>' + // panelled lower wall
      '<path d="M' + pt(iso(0, ROWS, 34)) + 'L' + pt(iso(0, 0, 34)) + 'L' + pt(iso(COLS, 0, 34)) + '" stroke="' + shade(pl.wall, .16) + '" stroke-width="2.4" fill="none"/>' +
      '<path d="M' + pt(iso(0, ROWS, 1.5)) + 'L' + pt(iso(0, 0, 1.5)) + 'L' + pt(iso(COLS, 0, 1.5)) + '" stroke="' + shade(pl.wall2, -.35) + '" stroke-width="3" fill="none"/>';
    const rack = onLong(10, 10, '<path d="M0 0H' + (LEN - 20) + 'M0 6H' + (LEN - 20) + '" stroke="#c99a4b" stroke-width="2"/><path d="M10 0V12M' + (LEN - 20) / 2 + ' 0V12M' + (LEN - 30) + ' 0V12" stroke="#c99a4b" stroke-width="1.6"/>');
    const door = onShort(42, 26, '<rect width="40" height="92" rx="6" fill="' + shade(pl.wall, -.28) + '" stroke="' + O + '" stroke-width="2"/><circle cx="20" cy="26" r="11" fill="#2a2c3a" stroke="#c99a4b" stroke-width="2"/><circle cx="33" cy="52" r="2.6" fill="#c99a4b"/>');
    // wall sconces between the windows
    const lamps = WINS.slice(1).map((w, i) => (WINS[i][1] + w[0]) / 62.6).map(c => { const p = iso(c, 0, 92); return '<circle class="lampGlow" cx="' + p[0] + '" cy="' + p[1] + '" r="16" fill="url(#glowG)"/><path d="M' + (p[0] - 4) + ' ' + (p[1] - 3) + 'h8l-2 9h-4z" fill="#ffe2a6" stroke="' + O + '" stroke-width="1.4"/>'; }).join('');
    return {
      back: '<defs><pattern id="rainP" width="9" height="15" patternUnits="userSpaceOnUse"><path class="rainDrop" d="M7 0l-3.5 10" stroke="#d6e6ff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/></pattern>' +
        '<pattern id="snowP" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="7" cy="6" r="1.9" fill="#fff"/><circle cx="25" cy="13" r="1.2" fill="#fff"/><circle cx="16" cy="25" r="2.3" fill="#fff"/><circle cx="34" cy="32" r="1.6" fill="#fff"/><circle cx="4" cy="35" r="1.1" fill="#fff"/></pattern>' +
        '<radialGradient id="glowG"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset=".45" stop-color="#ffd98a" stop-opacity=".18"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>' +
        // carriage body under the floor: livery, stripe, bogies, rails
        bogie(1) + bogie(COLS - 2.4) +
        poly(slabFront, livery) + poly(slabSide, shade(livery, -.22)) +
        '<path d="M' + pt(iso(.3, ROWS, -17)) + 'L' + pt(iso(COLS - .3, ROWS, -17)) + '" stroke="' + shade(livery, .3) + '" stroke-width="2" stroke-dasharray="0 11" stroke-linecap="round" opacity=".7"/>' + // rivets
        (() => { const p = iso(COLS, ROWS / 2, -18); return '<path d="M' + pt(p) + 'l14 7" stroke="#1a120d" stroke-width="6" stroke-linecap="round"/><circle cx="' + (p[0] + 15) + '" cy="' + (p[1] + 8) + '" r="4.5" fill="#3a2f28" stroke="#c99a4b" stroke-width="1.4"/>'; })() + stripe(iso(0, ROWS, -8), iso(COLS, ROWS, -8)) + stripe(iso(COLS, 0, -8), iso(COLS, ROWS, -8)) +
        poly(floor, wood) + planks +
        poly(longWall, pl.wall) + poly(shortWall, shade(pl.wall, -.12)) + wains + rack + door + lamps +
        // cut edge along the top of the walls, in the carriage's livery
        '<path d="M' + pt(iso(0, ROWS, WALL)) + 'L' + pt(iso(0, 0, WALL)) + 'L' + pt(iso(COLS, 0, WALL)) + '" fill="none" stroke="' + livery + '" stroke-width="7" stroke-linejoin="round"/>',
    };
  }

  /* ---------- Outside the carriage: a quiet station ----------
     A still picture in a layer of its own behind the room, so it costs nothing once painted: ground, track, the next
     carriage, a platform with the station's name, and whatever grows (or is built) along this line. */
  const G = -40, PZ = -16; // ground level, platform level
  const LAND = { // [night, day] for each kind of country
    hills: { ground: ['#1d231c', '#c6cda4'], low: ['#262d23', '#b7c092'], a: ['#2b3d2e', '#7c9a5c'], b: ['#223126', '#658350'] },
    snow: { ground: ['#46546a', '#eef2f6'], low: ['#3d4a5e', '#dde5ee'], a: ['#33504a', '#5f8573'], b: ['#2a433f', '#4e7363'] },
    coast: { ground: ['#2c2a22', '#dccfa6'], low: ['#25241d', '#cfc095'], a: ['#34452f', '#86a263'], b: ['#2a3827', '#6f8c52'] },
    blossom: { ground: ['#2a2226', '#d5d3ac'], low: ['#231c20', '#c8c69b'], a: ['#b9788d', '#f0b3c4'], b: ['#9c6177', '#e59bb1'] },
    city: { ground: ['#1b1e29', '#c9c8c4'], low: ['#161923', '#bbbab6'], a: ['#2a3047', '#a9aebb'], b: ['#232840', '#979cab'] },
  };
  function backdrop(place, o) {
    o = o || {};
    const pl = TL.capy.PLACES[place] || TL.capy.PLACES.night, n = o.day ? 1 : 0, T = LAND[pl.scenery] || LAND.hills, col = (k) => T[k][n], id = 'bk' + (++uid);
    const dim = (hex, t) => TL.kapiArt.mix(hex, col('ground'), t), liv = LIVERY[place] || '#7a2e2a';
    const plane = (c, r, w, d, z, fill, more) => poly([iso(c, r, z), iso(c + w, r, z), iso(c + w, r + d, z), iso(c, r + d, z)], fill, more || ' stroke="none"');
    const quad = (c, r, w, d, z) => 'M' + pt(iso(c, r, z)) + 'L' + pt(iso(c + w, r, z)) + 'L' + pt(iso(c + w, r + d, z)) + 'L' + pt(iso(c, r + d, z)) + 'Z';
    const shadow = (c, r, w, z) => { const p = iso(c, r, z); return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + w + '" ry="' + w / 2 + '" fill="#000" opacity="' + (n ? .12 : .28) + '"/>'; };
    const SNOW = n ? '#ffffff' : '#dfe8f3'; // settled snow, shown only while it snows
    /* what stands beside the line */
    const tree = (c, r, s, k) => { const p = iso(c, r, G), f = k % 2 ? col('a') : col('b'), x = p[0], y = p[1];
      if (pl.scenery === 'blossom') return shadow(c, r, 20 * s, G) + '<path d="M' + x + ' ' + y + 'v' + -26 * s + '" stroke="' + (n ? '#7a5648' : '#3b2a2a') + '" stroke-width="' + 5 * s + '"/>' + [[-11, -34, 15], [11, -36, 15], [0, -50, 17]].map(([a, b, q]) => '<circle cx="' + (x + a * s) + '" cy="' + (y + b * s) + '" r="' + q * s + '" fill="' + (a > 0 ? col('b') : col('a')) + '"/>').join('');
      const tier = (h, w, t) => '<path d="M' + x + ' ' + (y - (h + t) * s) + 'L' + (x + w * s) + ' ' + (y - h * s) + 'Q' + x + ' ' + (y - (h - 7) * s) + ' ' + (x - w * s) + ' ' + (y - h * s) + 'Z" fill="' + f + '"/>' +
        '<path d="M' + x + ' ' + (y - (h + t) * s) + 'L' + (x + w * s) + ' ' + (y - h * s) + 'Q' + (x + w * .4 * s) + ' ' + (y - (h - 5) * s) + ' ' + x + ' ' + (y - (h - 3) * s) + 'Z" fill="#000" opacity=".12"/>' +
        (pl.scenery === 'snow' ? '<path d="M' + x + ' ' + (y - (h + t) * s) + 'l' + w * .5 * s + ' ' + t * .5 * s + 'q' + -w * .25 * s + ' ' + 5 * s + ' ' + -w * .5 * s + ' 0q' + -w * .25 * s + ' ' + 5 * s + ' ' + -w * .5 * s + ' 0Z" fill="' + (n ? '#fff' : '#c9d4e2') + '"/>' : '');
      return shadow(c, r, 18 * s, G) + '<path d="M' + x + ' ' + y + 'v' + -12 * s + '" stroke="' + (n ? '#7a5a40' : '#33251c') + '" stroke-width="' + 6 * s + '"/>' + tier(10, 21, 26) + tier(25, 17, 24) + tier(40, 12, 22); };
    const tower = (c, r, w, h, k) => { let win = ''; const z0 = G; // two lit faces
      for (let z = 12; z < h - 8; z += 13) for (let u = .22; u < w - .2; u += .42) if ((Math.round(z + u * 50) + k) % 5) { win += 'M' + pt(iso(c + u, r + w, z0 + z)) + 'l5 2.5v-6l-5 -2.5z'; if (k % 2) win += 'M' + pt(iso(c + w, r + u + .2, z0 + z)) + 'l5 -2.5v-6l-5 2.5z'; }
      return box(c, r, w, w, h, k % 2 ? col('a') : col('b'), z0, true) + '<path d="' + win + '" fill="' + (n ? '#eef4fb' : '#ffcf7a') + '" opacity="' + (n ? .8 : .75) + '"/>'; };
    const at = (x, y) => { const e = (y + G) / 14, f = x / 28; return [(e + f) / 2, (e - f) / 2]; }; // the spot on the ground seen at x, y in the picture
    let far = '';
    if (pl.scenery === 'city') [[70, -118, 2, 74, 1], [150, -96, 2.2, 128, 2], [224, -84, 2, 92, 3], [286, -50, 2.2, 150, 4], [350, -30, 2, 104, 5], [420, -44, 2.4, 190, 6], [500, 0, 2, 120, 7], [570, 20, 2.2, 160, 8], [640, 30, 2, 96, 9]].forEach(([x, y, w, h, k]) => { const m = x > 200 ? COLS - 8 : 0, [c, q] = at(x + m * 28, y + m * 14); far += tower(c, q, w, h, k); });
    else {
      const sea = pl.scenery === 'coast';
      if (sea) far += plane(-20, -40, 80, 34, G, n ? '#8fc0d6' : '#22344f') + '<path d="' + Array.from({ length: 30 }, (_, i) => 'M' + pt(iso(...at(90 + (i * 53) % 560, -130 + (i * 53) % 560 * .5 - (i * 29) % 90, 0), G)) + 'l14 7').join('') + '" stroke="' + (n ? '#fff' : '#8fb3d9') + '" stroke-width="2" stroke-linecap="round" opacity=".35"/>' + plane(-20, -6, 80, .7, G, n ? '#f1e6c4' : '#3b382d');
      // the far row first, then nearer ones, always past the carriage's back wall
      const spots = [[44, -126, .75], [80, -112, .85], [116, -118, .7], [154, -98, .95], [192, -110, .75], [222, -86, 1], [258, -100, .8], [292, -84, .95], [132, -72, 1.05], [180, -58, 1.2], [238, -48, 1.15], [280, -34, 1.3], [264, -4, 1.25], [306, 12, 1.4], [330, -70, .9], [348, -24, 1.2], [378, -56, 1], [402, 4, 1.35], [436, -30, 1.1], [462, 26, 1.4], [496, -8, 1.15], [540, 18, 1.3], [586, -10, 1.1], [630, 30, 1.35]];
      const E = [(COLS - 8) * 28, (COLS - 8) * 14], wide = spots.flatMap(([x, y, q]) => (x < 220 ? [[x, y, q]] : x < 300 ? [[x, y, q], [x + E[0], y + E[1], q]] : [[x + E[0], y + E[1], q]])); // the far end moves out with the carriage
      wide.map(([x, y, q]) => at(x, y).concat(q)).filter((a) => !sea || a[1] > -5.2).sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach((a, i) => { far += tree(a[0], a[1], a[2], i); });
    }
    const tufts = pl.scenery === 'city' ? '' : '<path d="' + Array.from({ length: pl.scenery === 'coast' ? 0 : 40 }, (_, i) => { const x = 40 + (i * 67) % 620, p = [x, -128 + x * .5 - (i * 31) % 120 + 24]; return 'M' + p[0].toFixed(0) + ' ' + p[1].toFixed(0) + 'l-3 -5m3 5v-7m0 7l3 -5'; }).join('') + '" stroke="' + col('a') + '" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".55"/>';
    /* the track */
    let sleepers = '', stones = '';
    for (let c = -16; c < 26; c += .72) sleepers += quad(c, -.15, .3, ROWS + .95, G);
    for (let i = 0; i < 90; i++) { const p = iso(-14 + (i * 4.7) % 38, -.5 + (i * 1.37) % 5.6, G); stones += 'M' + p[0].toFixed(0) + ' ' + p[1].toFixed(0) + 'h.1'; }
    const rail = (r) => '<path d="M' + pt(iso(-18, r, G)) + 'L' + pt(iso(28, r, G)) + '" stroke="' + (n ? '#6d5f52' : '#120d0a') + '" stroke-width="7"/><path d="M' + pt(iso(-18, r, G + 4)) + 'L' + pt(iso(28, r, G + 4)) + '" stroke="' + (n ? '#c9c2b8' : '#8d7b68') + '" stroke-width="2.6"/>';
    const track = plane(-18, -.7, 46, ROWS + 2, G, n ? '#cdbfa8' : '#2b241e') + '<path d="' + stones + '" stroke="' + (n ? '#b3a48b' : '#443a31') + '" stroke-width="3" stroke-linecap="round"/><path d="' + sleepers + '" fill="' + (n ? '#8a6a4c' : '#3f3025') + '"/>' + rail(.5) + rail(ROWS - .1);
    /* the carriage in front of ours, a little dimmed so the open one stays the star */
    const c0 = -12, c1 = -1.3, H1 = 104, body = dim(liv, n ? .12 : .3), wheel = (c) => { const p = iso(c, ROWS - .1, -28); return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="10" fill="#1a120d" stroke="#5a4a3c" stroke-width="2"/>'; };
    let wins = ''; for (let c = c1 - 2.3; c > c0; c -= 1.9) wins += '<path d="' + 'M' + pt(iso(c, ROWS, 38)) + 'L' + pt(iso(c + 1.25, ROWS, 38)) + 'L' + pt(iso(c + 1.25, ROWS, 78)) + 'L' + pt(iso(c, ROWS, 78)) + 'Z" fill="' + (n ? '#dfeaf0' : '#f4bf63') + '" stroke="#c99a4b" stroke-width="2.4" stroke-linejoin="round"/>';
    const next = [c1 - .7, c1 - 1.9].map(wheel).join('') + '<path d="M' + pt(iso(c1, 2, -18)) + 'L' + pt(iso(0, 2, -18)) + '" stroke="#1a120d" stroke-width="7"/>' +
      poly([iso(c0, ROWS, -22), iso(c1, ROWS, -22), iso(c1, ROWS, H1), iso(c0, ROWS, H1)], body) + poly([iso(c1, 0, -22), iso(c1, ROWS, -22), iso(c1, ROWS, H1), iso(c1, 0, H1)], shade(body, -.24)) +
      poly([iso(c0, 0, H1 + 6), iso(c1 + .15, 0, H1 + 6), iso(c1 + .15, ROWS + .15, H1 + 6), iso(c0, ROWS + .15, H1 + 6)], dim(n ? '#d8cbb6' : '#4a3a30', .15)) +
      poly([iso(c0, ROWS + .15, H1 - 1), iso(c1 + .15, ROWS + .15, H1 - 1), iso(c1 + .15, ROWS + .15, H1 + 6), iso(c0, ROWS + .15, H1 + 6)], dim(n ? '#bfae95' : '#382b23', .1)) +
      [-3.2, -5.4, -7.6].map(c => box(c, 1.6, .9, .8, 6, dim(n ? '#c9baa2' : '#5a483b', .1), H1 + 6)).join('') +
      '<path d="M' + pt(iso(c0, ROWS, 28)) + 'L' + pt(iso(c1, ROWS, 28)) + 'M' + pt(iso(c0, ROWS, -8)) + 'L' + pt(iso(c1, ROWS, -8)) + '" stroke="' + dim('#f2c14e', .15) + '" stroke-width="2.6"/>' + wins;
    /* behind ours: an open wagon with everyone's parcels */
    const w0 = COLS + 1.1, wag = dim(liv, n ? .05 : .2), crate = (c, r, w, d, h, f) => box(c, r, w, d, h, dim(f, n ? 0 : .22), -2) + '<g class="bkWhite">' + plane(c + .04, r + .04, w - .08, d - .08, h - 1, SNOW) + '</g>';
    const wagon = [w0 + .7, w0 + 2].map(wheel).join('') + box(w0, .1, 9, ROWS - .2, 20, wag, -22) + crate(w0 + .4, .5, 1.2, 1, 24, '#c49a6c') + crate(w0 + 2, .6, .9, 1.3, 36, '#a9784a') + crate(w0 + .5, 2, 1, 1.2, 18, '#7fa3b8') + crate(w0 + 1.9, 2.3, 1.1, 1, 26, '#d8b483') + crate(w0 + 3.4, 1, 1.3, 1.6, 22, '#b98a5a');
    /* the platform */
    const P = ROWS + 1.5, stone = n ? '#e3dac9' : '#3a322b', slabs = Array.from({ length: 12 }, (_, i) => 'M' + pt(iso(-14 + i * 2.4, P + .75, PZ)) + 'L' + pt(iso(-14 + i * 2.4, P + 14, PZ))).join('') + [2.6, 4.6, 6.6].map(r => 'M' + pt(iso(-16, P + r, PZ)) + 'L' + pt(iso(26, P + r, PZ))).join('');
    const lampAt = (c, r) => { const b = iso(c, r, PZ), y = b[1] - 92; return '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="66" ry="32" fill="url(#' + id + 'g)"/>' + shadow(c, r, 9, PZ) + '<path d="M' + b[0] + ' ' + b[1] + 'V' + (y + 12) + '" stroke="' + (n ? '#4d5a50' : '#1a1512') + '" stroke-width="4.5" stroke-linecap="round"/>' + (n ? '' : '<circle cx="' + b[0] + '" cy="' + (y + 2) + '" r="34" fill="url(#' + id + 'g)"/>') + '<path d="M' + (b[0] - 9) + ' ' + (y + 12) + 'h18l-3 -20h-12z" fill="' + (n ? '#fff6df' : '#ffdf9c') + '" stroke="' + (n ? '#4d5a50' : '#1a1512') + '" stroke-width="2.6" stroke-linejoin="round"/><path d="M' + (b[0] - 11) + ' ' + (y - 7) + 'h22l-11 -9z" fill="' + (n ? '#4d5a50' : '#1a1512') + '"/>'; };
    const bench = (c, r) => { const w = n ? '#b07b48' : '#7a5233'; return shadow(c + 1, r + .4, 38, PZ) + box(c + .1, r + .1, .16, .5, 11, '#2b2320', PZ, true) + box(c + 1.7, r + .1, .16, .5, 11, '#2b2320', PZ, true) + box(c, r, 2, .12, 30, w, PZ + 4) + box(c, r + .1, 2, .6, 4, w, PZ + 11); };
    const tub = (c, r) => { const p = iso(c + .35, r + .35, PZ + 20); return shadow(c + .35, r + .35, 20, PZ) + box(c, r, .7, .7, 17, n ? '#b9684a' : '#7d4434', PZ) + [[-9, -3, 9], [9, -3, 9], [0, -11, 11], [-3, 1, 8], [5, 3, 7]].map(([x, y, q], i) => '<circle cx="' + (p[0] + x) + '" cy="' + (p[1] + y) + '" r="' + q + '" fill="' + (n ? ['#7fa35f', '#6b9150'] : ['#43613f', '#365034'])[i % 2] + '"/>').join('') + [[-7, -7], [6, -8], [1, -15], [-1, -2]].map(([x, y], i) => '<circle cx="' + (p[0] + x) + '" cy="' + (p[1] + y) + '" r="2.6" fill="' + ['#f2c14e', '#f4a6b8', '#fff1c9', '#f4a6b8'][i] + '"/>').join(''); };
    const sign = (c, r, name) => { const a = iso(c, r, PZ), wd = Math.max(74, name.length * 8.2 + 26); return shadow(c + 1.3, r, 34, PZ) + '<g transform="matrix(.894 .447 0 1 ' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ')"><path d="M8 0V-62M' + (wd - 8) + ' 0V-62" stroke="#1a1512" stroke-width="4"/><rect x="0" y="-64" width="' + wd + '" height="26" rx="4" fill="' + (n ? '#fffaf0' : '#f3e6cd') + '" stroke="' + dim(liv, .05) + '" stroke-width="4"/><text x="' + wd / 2 + '" y="-46" text-anchor="middle" font-family="Corben, Georgia, serif" font-weight="700" font-size="13" fill="#2b2018">' + TL.esc(name) + '</text></g>'; };
    const platform = plane(-18, P, 50, 16, PZ, stone) + '<path d="' + slabs + '" stroke="' + (n ? '#cfc3ad' : '#2b241f') + '" stroke-width="1.6"/>' + plane(-18, P, 50, .28, PZ, n ? '#cbbfa9' : '#50453b') + plane(-18, P + .42, 50, .2, PZ, n ? '#e8b23c' : '#c9962f') +
      (o.station ? sign(-6.6, P + 1.5, String(o.station).slice(0, 22)) : '') + lampAt(.2, P + .7) + bench(2.4, P + 2) + tub(4.7, P + 2) + lampAt(COLS - .4, P + 3.1);
    const lampTop = (c, r) => { const b = iso(c, r, PZ), y = b[1] - 92; return '<path d="M' + (b[0] - 11) + ' ' + (y - 8) + 'q11 -15 22 0q-5 3 -11 0q-6 3 -11 0z" fill="' + SNOW + '"/>'; };
    const heap = (c, r, w) => { const p = iso(c, r, PZ); return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + w + '" ry="' + w * .42 + '" fill="' + SNOW + '"/>'; };
    // snow lies on the platform, the bench, the lamps and the next roof; rain leaves puddles with rings
    const white = '<g class="bkWhite"><g opacity="' + (n ? .8 : .62) + '">' + plane(-18, P + .75, 50, 16, PZ, SNOW) + '</g>' + plane(c0, .12, c1 - c0, ROWS - .1, H1 + 7, SNOW) + [-3.2, -5.4, -7.6].map(c => box(c, 1.6, .9, .8, 6, SNOW, H1 + 7)).join('') +
      heap(.2, P + 1, 17) + heap(COLS - .4, P + 3.4, 17) + heap(5.4, P + 3.3, 24) + bench(2.4, P + 2) + plane(2.4, P + 2.12, 2, .55, PZ + 16, SNOW) + tub(4.7, P + 2) + lampAt(COLS - .4, P + 3.1) + lampTop(.2, P + .7) + lampTop(COLS - .4, P + 3.1) + '</g>';
    const wet = '<g class="bkWet">' + plane(-18, P + .75, 50, 16, PZ, '#1b2a40', ' stroke="none" opacity="' + (n ? .16 : .3) + '"') + [[-1.6, 2.2, 30], [1.6, 4, 38], [5.8, 1.7, 26], [9.4, 2.4, 34], [4.4, 5.4, 32]].map(([c, r, w]) => { const p = iso(c, P + r, PZ), q = (k, o) => '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + w * k + '" ry="' + w * k * .42 + '" fill="none" stroke="#dcebff" stroke-width="1.4" opacity="' + o + '"/>'; return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + w + '" ry="' + w * .42 + '" fill="' + (n ? '#9fb8cc' : '#4a627f') + '" opacity=".7"/>' + q(.55, .7) + q(.25, .9); }).join('') + '</g>';
    const m = iso(COLS / 2, ROWS / 2, G);
    return '<div class="isoBack" aria-hidden="true"><svg viewBox="' + VIEWBOX + '"><defs><radialGradient id="' + id + 'g"><stop offset="0" stop-color="#ffd98a" stop-opacity="' + (n ? .35 : .42) + '"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect x="-900" y="-700" width="1900" height="1500" fill="' + col('ground') + '"/>' + plane(-18, -2.4, 46, 1.7, G, col('low')) + tufts + far + track + next + wagon +
      '<ellipse cx="' + m[0] + '" cy="' + (m[1] + 6) + '" rx="300" ry="140" fill="url(#' + id + 'g)" opacity=".5"/>' + platform +
      wet + white + '</svg><div class="wxFall"><i></i><i></i><i></i></div></div>';
  }

  const LIVERY = { golden: '#b8862e', library: '#2f4a3a', greenhouse: '#4f7a3a', sky: '#5a8fb8', night: '#7a2e2a', sleeper: '#24423f', dining: '#7a1f2b', snow: '#2f5a3a', blossom: '#a8546a', city: '#3c4f8a' };
  let uid = 0;
  // a colour repaints most of the thing in that colour (outlines stay dark): sepia gives every fill one warm hue,
  // then it is turned to the chosen one. TINT is the target hue of each colour in the sheet's list.
  const TINT = [0, 20, 82, 150, 200, 228, 275, 335];
  const tintFilter = (n) => (n ? 'filter:sepia(.55) saturate(1.7) hue-rotate(' + (TINT[n] - 38) + 'deg)' : ''); // a wash of the colour: the item keeps some of its own shading and accents
  /* A colour repaints only the main part of a thing: the family of fills that covers most of it (a sofa's fabric,
     a shelf's wood, a poster's print) takes the new hue at its own lightness, so its shading stays. Cushions, books,
     paper, metal and outlines keep their colours. */
  const hex2hsl = (h) => {
    const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const hu = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [hu * 60, s, l];
  };
  const hsl2hex = (h, s, l) => {
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  function recolor(svg, n) {
    if (!n || !TINT[n]) return svg;
    const count = {};
    // fills and lines both count (a map's route, a clock's hands, a pennant's stripe are lines); #abc becomes #aabbcc
    const long = (h) => h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h;
    svg = String(svg).replace(/(fill|stroke|stop-color)="(#[0-9a-fA-F]{3})"/g, (m, a, h) => a + '="' + long(h) + '"');
    svg.replace(/(?:fill|stroke)="(#[0-9a-fA-F]{6})"/g, (m, h) => { count[h] = (count[h] || 0) + 1; return m; });
    const usable = (hsl) => hsl[1] >= 0.12 && hsl[2] > 0.15 && hsl[2] < 0.8; // pale sheets, paper and cream stay as they are
    const bins = {};
    Object.keys(count).forEach(h => { const c = hex2hsl(h); if (usable(c)) { const b = Math.round(c[0] / 30) % 12; bins[b] = (bins[b] || 0) + count[h]; } });
    const order = Object.keys(bins).sort((a, b) => bins[b] - bins[a]);
    // wood stays wood: when the biggest part is brown (a frame, a cabinet, a stand), the colour goes on the next part
    const wood = (c) => c[0] >= 12 && c[0] <= 48 && c[1] < 0.62 && c[2] < 0.6;
    const hasOther = Object.keys(count).map(hex2hsl).some(c => usable(c) && !wood(c));
    const woody = (b) => Object.keys(count).map(hex2hsl).filter(c => usable(c) && Math.round(c[0] / 30) % 12 == b).every(wood);
    const main = hasOther ? order.find(b => !woody(b)) : order[0];
    if (main == null) return svg;
    const centre = main * 30, near = (x) => Math.min(Math.abs(x - centre), 360 - Math.abs(x - centre)) <= 24;
    return svg.replace(/(fill|stroke)="(#[0-9a-fA-F]{6})"/g, (m, a, h) => {
      const c = hex2hsl(h);
      return usable(c) && near(c[0]) && !(hasOther && wood(c)) ? a + '="' + hsl2hex(TINT[n], Math.max(0.42, Math.min(0.75, c[1])), c[2]) + '"' : m;
    });
  }
  const RESIDENT = { golden: 'capy', library: 'cat', greenhouse: 'frog', sky: 'bunny', night: 'capy', sleeper: 'cat', dining: 'bunny', snow: 'panda', blossom: 'frog', city: 'duck' };
  /* The shade a thing throws on the floor: its footprint, a little bigger, pushed away from the lamps. */
  function ground(c, r, w, d) {
    const a = Math.max(0, c - .06), b = Math.min(COLS, c + w + .22), e = Math.min(ROWS, r + d + .26);
    return poly([iso(a, r), iso(b, r + .1), iso(b, e), iso(a + .1, e)], '#000', ' stroke="#000" stroke-width="5" stroke-linejoin="round" opacity=".17" style="pointer-events:none"');
  }
  /* car: {place, decor:[ids], layout:{id:{c,r}}}; look: Kapi's outfit + desk things; pose: study | idle | held. */
  function room(car, look, pose) {
    const st = car.style || (TL.capy.styleOf ? TL.capy.styleOf(car.place) : {}), pl = dress(TL.capy.PLACES[car.place] || TL.capy.PLACES.night, st), id = 'iso' + (++uid);
    // each carriage has its own resident animal; Kapi the capybara rides in the first and wears your outfits
    const sp = car.species || RESIDENT[car.place] || 'capy';
    const sk = sp === 'capy' ? TL.capy.SKINS[look.skin] || TL.capy.SKINS.classic : TL.kapiArt.SPECIES[sp];
    if (sp !== 'capy') look = Object.assign({}, look, { species: sp });
    const sh = shell(pl, PAINT.outside[st.o] || LIVERY[car.place] || '#7a2e2a', id);
    const decor = car.decor || [], layout = car.layout || {}, d = new Date();
    let wall = '';
    const spots = arrange({ decor, layout });
    const onWall = decor.filter(k => WALL_ITEMS[k] && spots[k]).sort((a, b) => !!WALL_ITEMS[a].s - !!WALL_ITEMS[b].s); // curtains and strings of lights first, pictures over them
    onWall.forEach(k => { const w = WALL_ITEMS[k], sl = spots[k], art = recolor(w.art(d, pl), look.tints && look.tints[k]);
      const m = w.s ? Math.min(1, sl.room[0] / w.s[0], sl.room[1] / w.s[1]) : 1;
      wall += '<g class="thing" data-thing="' + k + '">' + ((w.s ? sl.kind : w.wall) === 'long' ? onLong : onShort)(w.s ? sl.u - w.s[0] * m / 2 : 0, w.s ? sl.v - w.s[1] * m / 2 : 0, (m < 1 ? '<g transform="scale(' + m.toFixed(3) + ')">' : '<g>') + art + '</g>') + '</g>'; });
    // floor drawables, painted back to front
    const things = [];
    decor.forEach(k => { const f = FLOOR[k], sl = spots[k]; if (!f || !sl) return; const p = spotOf(sl, k), tint = look.tints && look.tints[k];
      mirrored = p.turn; const art = p.turn ? '<g transform="scale(-1 1)">' + f.art(p.r, p.c) + '</g>' : f.art(p.c, p.r); mirrored = false;
      things.push({ k, c: p.c, r: p.r, w: p.w, d: p.d, flat: f.flat, svg: (f.flat ? '' : ground(p.c, p.r, p.w, p.d)) + '<g class="thing" data-thing="' + k + '">' + recolor(art, tint) + '</g>' }); });
    const deskSvg = deskBody(pl.table) + deskTop(look.desk || []);
    things.push({ k: 'desk', c: DESK.c, r: DESK.r, w: DESK.w, d: DESK.d, svg: ground(DESK.c, DESK.r, DESK.w, DESK.d) + '<g class="desk">' + deskSvg + '</g>' });
    const seat = pose === 'study' ? { c: DESK.c + 1.1, r: 1.65 } : { c: 5.6, r: 2.5 };
    const kp = iso(seat.c, seat.r), lift = pose === 'study' ? 13 : 0; // studying, Kapi sits up on a stool clear of the desk, head over its edge
    // Animals made in Blender use their rendered frames in every pose; Kapi in other fur colours keeps the vector drawing
    const k3d = TL.kapiArt.sprite3d && (TL.kapiArt.HAS3D || []).includes(sp) && (sp !== 'capy' || !look.skin || look.skin === 'classic');
    const k = pose === 'idle'
      ? (k3d ? '<g class="kFace">' + TL.kapiArt.sprite3d(look, 'front', look.still) + '</g><g class="kSide"><g class="kDir">' + TL.kapiArt.sprite3d(look, 'side', look.still) + '</g></g>'
        : '<g class="kFace">' + TL.kapiArt.sprite(look, sk, 'front') + '</g><g class="kSide"><g class="kDir">' + TL.kapiArt.sprite(look, sk, 'side') + '</g></g>')
      : k3d ? TL.kapiArt.sprite3d(look, pose === 'study' ? 'back' : 'sleep', look.still) : TL.kapiArt.sprite(look, sk, pose === 'study' ? 'back' : 'sleep');
    if (!car.empty) things.push({ k: 'kapi', c: seat.c - .4, r: seat.r - .4, w: .8, d: .8, svg: (pose === 'study' ? box(seat.c - .3, seat.r - .3, .6, .6, 13, '#5a3520') : '') +
      '<g class="isoKapi' + (pose === 'idle' && !look.still ? ' walker' : '') + '" data-c="' + seat.c + '" data-r="' + seat.r + '" transform="translate(' + kp[0] + ' ' + (kp[1] + 4 - lift) + ') scale(.26)"><g class="kHop">' + k + '</g></g>' +
      '<g class="zzz" font-family="Corben, Georgia, serif" font-weight="700" fill="#fff4dd"><text x="' + (kp[0] + 20) + '" y="' + (kp[1] - 60) + '" font-size="14">z</text><text x="' + (kp[0] + 28) + '" y="' + (kp[1] - 72) + '" font-size="11">z</text><text x="' + (kp[0] + 34) + '" y="' + (kp[1] - 82) + '" font-size="9">z</text></g>' });
    things.sort((a, b) => (!!b.flat - !!a.flat) || ((a.c + a.w + a.r + a.d) - (b.c + b.w + b.r + b.d)));
    return ('<svg class="isoRoom" viewBox="' + VIEWBOX + '" data-room="' + id + '">' + sh.back + windows(pl, pl.scenery, id) + wall + things.map(t => '<g class="layer" data-depth="' + (t.flat ? -1 : (t.c + t.w + t.r + t.d).toFixed(2)) + '"' + (t.k === 'kapi' ? ' data-kapi="1"' : t.flat ? '' : ' data-fp="' + [t.c, t.r, t.w, t.d].join(',') + '"') + '>' + t.svg + '</g>').join('') + (look.decorating ? slotsSVG({ decor, layout }, look) : '') + '</svg>').replace(/\b(rainP|snowP|glowG)\b/g, '$1' + id); // ids of its own: a hidden room's copy must never be the one used
  }

  /* Screen point (in the room svg) to grid spot, for dragging things around. */
  function toGrid(svg, clientX, clientY) {
    const p = svg.createSVGPoint(); p.x = clientX; p.y = clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return { c: (q.x / 28 + q.y / 14) / 2, r: (q.y / 14 - q.x / 28) / 2 };
  }
  const FLOOR_IDS = Object.keys(FLOOR), WALL_IDS = Object.keys(WALL_ITEMS);
  /* Keep a thing inside the floor and off Kapi's desk and chair. Snaps to half tiles. */
  function place(k, c, r) {
    const f = FLOOR[k]; if (!f) return null;
    const snap = (v) => Math.round(v * 2) / 2;
    c = Math.max(0, Math.min(COLS - f.w, snap(c - f.w / 2))); r = Math.max(0, Math.min(ROWS - f.d, snap(r - f.d / 2)));
    const hitsDesk = !f.flat && c < DESK.c + DESK.w + .2 && c + f.w > DESK.c - .2 && r < 2.1;
    return hitsDesk ? null : { c, r };
  }

  // what the shop picture shows of a thing that runs along the whole wall: a piece of it, filling the card
  const STRIP_BOX = { stars: '3 -22 78 70', lights: '0 -6 86 48', bunting: '-3 -20 130 72', curtains: '22 2 144 88' };
  function thumb(kind, id, pl) {
    if (FLOOR[id]) { const [x, y, w, h] = SIZE[id], a = Math.max(w + 14, 62), b = Math.max(h + 12, 62); // small things still look small
      return '<svg class="thumbSvg" viewBox="' + [x + w / 2 - a / 2, y + h / 2 - b / 2, a, b].map(N).join(' ') + '" aria-hidden="true">' + FLOOR[id].art(0, 0) + '</svg>'; }
    if (kind === 'desk') {
      if (id === 'train') return '<svg class="thumbSvg" viewBox="2 -126 66 58" aria-hidden="true"><rect x="-200" y="-300" width="600" height="600" fill="' + pl.wall + '"/>' + deskTop([id]) + '</svg>';
      const a = ON_DESK[id] || [1.1, .5], p = iso(DESK.c + a[0], DESK.r + a[1], DESK.h); // close up on the thing, standing on the desk
      return '<svg class="thumbSvg" viewBox="' + (p[0] - 27).toFixed(1) + ' ' + (p[1] - 34).toFixed(1) + ' 54 50" aria-hidden="true">' + deskBody(pl.table) + deskTop([id]) + '</svg>';
    }
    const w = WALL_ITEMS[id]; if (!w) return '';
    const art = w.art(new Date(), pl);
    return '<svg class="thumbSvg" viewBox="' + (w.s ? '-5 -5 ' + (w.s[0] + 10) + ' ' + (w.s[1] + 10) : STRIP_BOX[id] + '" preserveAspectRatio="xMidYMid slice') + '" aria-hidden="true"><rect x="-300" y="-300" width="900" height="900" fill="' + pl.wall + '"/>' + art + '</svg>';
  }


  /* Decorating spots, like a cosy room game: each spot takes only things that fit there.
     kind floor: a place on the floor (c, r is its centre). kind long / short: a spot on a back wall (u, v as in onLong / onShort).
     kind desk: the desk top. In decorating mode each spot shows a plus (empty) or a swap ring (filled). */
  /* Fixed decorating spots, laid out like a real little room, so nothing hides anything else: big furniture has its back
     to a wall, tall plants and lamps stand in the corners, low things sit at the front edge, and the middle stays free for
     the rug and the animal. Nothing stands in front of the door (short wall, r 1.3 to 2.6) or the desk.
     The spots at the front and at the open side take only low things. mark: where the plus sits when the centre is taken.
     Wall spots are centres (u, v), all pictures on a wall hang at one height, and `room` is the space there [width, height]. */
  const BIG_WALL = ['poster', 'cork', 'clock', 'pennant', 'frames', 'map', 'hangplant'], SMALL_WALL = ['frames', 'map', 'hangplant'];
  const LOW = ['beanbag', 'cushions', 'pumpkin', 'luggage', 'table'], TALL = ['monstera', 'pothos', 'floorlamp', 'signal', 'cattree', 'lantern', 'telescope'];
  const SLOTS = [
    { id: 'backLeft', name: 'Under the first window', kind: 'floor', c: 1.6, r: .4, face: 'r', takes: ['fishtank', 'record', 'stove', 'trolley', 'cushions', 'beanbag', 'luggage', 'monstera', 'pothos', 'floorlamp', 'signal'] },
    { id: 'backRight', name: 'Under the third window', kind: 'floor', c: 6.25, r: .5, face: 'r', takes: ['sofa', 'armchair', 'beanbag', 'fishtank', 'record', 'cushions', 'stove', 'trolley'] },
    { id: 'backEnd', name: 'Under the last window', kind: 'floor', c: 8.6, r: .5, face: 'r', takes: ['fishtank', 'record', 'sofa', 'armchair', 'stove', 'trolley', 'beanbag', 'cushions', 'luggage'] },
    { id: 'corner', name: 'Back corner', kind: 'floor', c: 10.55, r: .42, takes: TALL },
    { id: 'frontLeft', name: 'By the short wall', kind: 'floor', c: .5, r: 3.4, face: 'c', takes: ['shelf', 'bed', 'stove', 'cattree', 'lantern', 'armchair', 'monstera', 'luggage'] },
    { id: 'leftCorner', name: 'Left corner', kind: 'floor', c: .45, r: 4.55, takes: ['telescope', 'pumpkin', 'lantern', 'luggage', 'pothos', 'floorlamp', 'monstera', 'signal'] },
    { id: 'frontRight', name: 'Right corner', kind: 'floor', c: 10.4, r: 4.5, takes: ['luggage', 'pumpkin', 'pothos', 'lantern', 'beanbag', 'cushions'] },
    { id: 'middle', name: 'Floor by the desk', kind: 'floor', c: 4, r: 2.85, flat: true, takes: ['rug', 'moonrug'] },
    { id: 'middle2', name: 'Lounge floor', kind: 'floor', c: 8.35, r: 2.75, flat: true, mark: [7.2, 3.1], takes: ['moonrug', 'rug'] },
    { id: 'lounge', name: 'Front, by the desk', kind: 'floor', c: 2.6, r: 4.4, takes: LOW },
    { id: 'table', name: 'Middle of the lounge', kind: 'floor', c: 8.35, r: 2.75, takes: ['table', 'cushions', 'beanbag', 'pumpkin', 'lantern'] },
    { id: 'side', name: 'By the open side', kind: 'floor', c: 10.35, r: 3, takes: ['armchair', 'beanbag', 'record', 'cushions', 'trolley', 'table'] },
    { id: 'front2', name: 'Front, in the middle', kind: 'floor', c: 5.3, r: 4.45, takes: LOW },
    { id: 'front3', name: 'Front of the lounge', kind: 'floor', c: 7.9, r: 4.45, takes: LOW },
    { id: 'wS1', name: 'Wall by the door', kind: 'short', u: 21, v: 46, room: [34, 42], takes: BIG_WALL },
    { id: 'wL0', name: 'Wall corner', kind: 'long', u: 18, v: 50, room: [28, 40], takes: SMALL_WALL.concat(['poster', 'pennant']) },
    { id: 'wL1', name: 'Between windows', kind: 'long', u: 94, v: 58, room: [16, 42], takes: SMALL_WALL },
    { id: 'wL2', name: 'Between windows', kind: 'long', u: 162.5, v: 58, room: [16, 42], takes: SMALL_WALL },
    { id: 'wL4', name: 'Between windows', kind: 'long', u: 231.5, v: 58, room: [16, 42], takes: SMALL_WALL },
    { id: 'wS2', name: 'Short wall', kind: 'short', u: 103, v: 46, room: [34, 42], takes: BIG_WALL },
    { id: 'wS3', name: 'End of the short wall', kind: 'short', u: 138, v: 46, room: [28, 42], takes: BIG_WALL },
    { id: 'wL3', name: 'End of the wall', kind: 'long', u: 317, v: 46, room: [40, 42], takes: SMALL_WALL.concat(['poster', 'pennant', 'clock', 'cork']) },
    { id: 'windows', name: 'Windows', kind: 'strip', at: ['long', 60, 40], takes: ['curtains'] },
    { id: 'ceiling', name: 'Ceiling', kind: 'strip', at: ['long', 162, 2], takes: ['lights', 'stars'] },
    { id: 'ceiling2', name: 'Ceiling', kind: 'strip', at: ['long', 60, 10], takes: ['stars', 'lights'] },
    { id: 'doorTop', name: 'Above the door', kind: 'strip', at: ['short', 60, 4], takes: ['bunting'] },
    { id: 'desk', name: 'Desk', kind: 'desk', takes: ['notebook', 'laptop', 'books', 'lamp', 'punch', 'coffee', 'tea', 'onigiri', 'cactus', 'plush', 'train'] },
  ];
  /* Which spot each decor thing sits in: spots the student chose first, then the first free spot that fits. */
  function arrange(car) {
    const decor = car.decor || [], lay = car.layout || {}, used = {}, out = {};
    decor.forEach(k => { const L = lay[k], sl = L && L.s && SLOTS.find(x => x.id === L.s); if (sl && sl.takes.includes(k) && !used[sl.id]) { used[sl.id] = k; out[k] = sl; } });
    decor.forEach(k => { if (out[k]) return; const sl = SLOTS.find(x => x.kind !== 'desk' && x.takes.includes(k) && !used[x.id]); if (sl) { used[sl.id] = k; out[k] = sl; } });
    return out;
  }
  const spotOf = (sl, k) => { const f = FLOOR[k], turn = !!(sl.face && f.face && sl.face !== f.face), w = turn ? f.d : f.w, d = turn ? f.w : f.d;
    return { c: Math.max(0, Math.min(COLS - w, sl.c - w / 2)), r: Math.max(0, Math.min(ROWS - d, sl.r - d / 2)), w, d, turn }; };
  const slotPoint = (sl) => sl.kind === 'floor' ? iso(...(sl.mark || [sl.c, sl.r]), sl.flat ? 4 : 14)
    : sl.kind === 'long' ? iso(sl.u / 31.3, 0, WALL - sl.v) : sl.kind === 'short' ? iso(0, sl.u / 31.3, WALL - sl.v)
    : sl.kind === 'strip' ? (sl.at[0] === 'long' ? iso(sl.at[1] / 31.3, 0, WALL - sl.at[2] - 8) : iso(0, sl.at[1] / 31.3, WALL - sl.at[2] - 8)) : iso(DESK.c + 1.1, DESK.r + .4, DESK.h + 14);
  /* Which thing fills a spot now: wall and desk spots by ownership, floor spots by where the thing stands. */
  function slotFill(sl, car, look) {
    if (sl.kind === 'desk') return (look.desk || []).filter(k => sl.takes.includes(k));
    const m = arrange(car); return Object.keys(m).filter(k => m[k] === sl);
  }
  function slotsSVG(car, look) {
    return '<g class="slots">' + SLOTS.map((sl, i) => {
      const p = slotPoint(sl), full = slotFill(sl, car, look).length > 0;
      return '<g transform="translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')"><g class="slotPlus' + (full ? ' full' : '') + '" data-slot="' + sl.id + '" style="--i:' + i + '" role="button" tabindex="0" aria-label="' + (full ? 'Change ' : 'Add to ') + sl.name + '">' +
        '<circle r="16" fill="transparent"/><circle r="10.5" class="spBg"/>' + (full ? '<path d="M-4 -2a4.5 4.5 0 0 1 8 -1M4 2a4.5 4.5 0 0 1 -8 1M4 -6v3h-3M-4 6v-3h3" class="spIc"/>' : '<path d="M-5 0h10M0 -5v10" class="spIc"/>') + '</g></g>';
    }).join('') + '</g>';
  }
  /* Put a thing in a spot: whatever filled that spot before goes back into storage. Floor things stand in the spot. */
  function placeInSlot(sl, k, car, look) {
    if (sl.kind === 'desk') { if (!look.desk.includes(k)) look.desk.push(k); return; } // the desk holds many things at once
    slotFill(sl, car, look).forEach(old => { if (old !== k) car.decor.splice(car.decor.indexOf(old), 1); }); // the old thing goes back to storage
    if (!car.decor.includes(k)) car.decor.push(k);
    car.layout = car.layout || {};
    car.layout[k] = { c: 0, r: 0, s: sl.id };
  }


  TL.iso = { PAINT, PAINT_NAMES, PATTERNS, VIEWBOX, backdrop, recolor, tintFilter, slotPoint, arrange, SLOTS, slotFill, placeInSlot, RESIDENT, thumb, room, toGrid, place, FLOOR, WALL_ITEMS, FLOOR_IDS, WALL_IDS, COLS, ROWS, LIVERY, box, iso };
})(window.TL = window.TL || {});
