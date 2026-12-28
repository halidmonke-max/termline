/* The study scene, in the style of cosy focus apps: while a run is on, the carriage gives way to a close view of
   the animal at its desk, back to us, writing, with a big window where the countryside rolls past, painted for the
   carriage it rides in. Rain runs down the glass and snow drifts past when the weather says so. At a signal the
   view stops and the animal nods off. Today's study time adds small rewards to the room (see tiers below). */
(function (TL) {
  const esc = (s) => TL.esc(s);
  /* Rewards for today's study time, in the spirit of study-group apps: each tier keeps what came before. */
  const TIERS = [[60, 'lamp', '1 hour today: the desk lamp glows'], [120, 'flies', '2 hours today: fireflies came out'], [240, 'gold', '4 hours today: gold trim for your carriage'], [360, 'express', '6 hours today: the night express sky']];
  const tierOf = (min) => TIERS.filter(t => min >= t[0]).length;

  /* The pencil sits inside the right paw's group, so it goes wherever the paw goes. Drawn first, so the paw holds it. */
  function withPencil(sprite, ink) {
    const pencil = '<g class="fsPencil"><path d="M50 -28l26 -38" stroke="#e3a43c" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M76 -66l4 -6" stroke="#f4a7a0" stroke-width="8" stroke-linecap="round"/><path d="M50 -28l4 -6" stroke="' + ink + '" stroke-width="8" stroke-linecap="round"/></g>';
    // from behind, arms that work on the desk reach forward: lift the paws to desk height and tuck them behind the body,
    // so only their tips show past the shoulders (and the pencil above them)
    const grab = (cls) => { const m = sprite.match(new RegExp('<g class="' + cls + '"><ellipse[^>]*/></g>')); if (m) sprite = sprite.replace(m[0], ''); return m ? m[0] : ''; };
    grab('pawL'); grab('pawR'); // the paws are drawn up on the page instead (two paws only)
    return sprite;
  }
  function front(look, pose) {
    const sp = look.species || 'capy';
    const sk = sp === 'capy' ? (TL.capy.SKINS[look.skin] || TL.capy.SKINS.classic) : TL.kapiArt.SPECIES[sp];
    const pl = TL.capy.PLACES[look.place] || TL.capy.PLACES.night;
    const desk = pl.table || '#7a4a2a', edge = pl.edge || '#5a3520', ink = '#2a1a10';
    // viewBox 400 x 200: the desk across the bottom, the animal on a stool in front of it
    return '<svg class="fsFront" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' +
      '<ellipse class="fsGlow" cx="92" cy="112" rx="88" ry="46" fill="#ffd77a"/>' +
      // desk top and front
      '<path d="M18 118h364l10 18H8z" fill="' + desk + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="8" y="136" width="384" height="70" fill="' + edge + '" stroke="' + ink + '" stroke-width="3"/>' +
      '<path d="M8 150h384" stroke="' + ink + '" stroke-width="2" opacity=".35"/>' +
      // lamp, books, mug, a little plant
      '<g class="fsLamp"><path d="M70 118h36l-6-6H76z" fill="#3b2a20" stroke="' + ink + '" stroke-width="2.5"/><path d="M88 112V82" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M70 86l18-26 22 18z" fill="#e3a43c" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/><circle class="fsBulb" cx="94" cy="84" r="5" fill="#fff4c9"/></g>' +
      '<g><rect x="286" y="96" width="44" height="10" rx="2" fill="#6fb3a8" stroke="' + ink + '" stroke-width="2.5"/><rect x="290" y="86" width="40" height="10" rx="2" fill="#d0614a" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<rect x="284" y="106" width="48" height="12" rx="2" fill="#e8c766" stroke="' + ink + '" stroke-width="2.5"/></g>' +
      '<g><path d="M344 98h20v18a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill="#f3e6c4" stroke="' + ink + '" stroke-width="2.5"/><path d="M364 104q8 0 8 6t-8 6" fill="none" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<g class="fsSteam" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M350 92q-4-6 0-12"/><path d="M358 90q-4-6 0-12"/></g></g>' +
      '<g><path d="M30 118l4-14h16l4 14z" fill="#c8693f" stroke="' + ink + '" stroke-width="2.5" stroke-linejoin="round"/><path d="M42 104c-8-10-12-18-6-24M42 104c4-12 10-16 16-18M42 104c0-10 2-18-2-26" fill="none" stroke="#5f8a4e" stroke-width="4" stroke-linecap="round"/></g>' +
      // the animal, big, its back to us, sitting up at the desk with its paws on the desk top
            '<g class="fsStand"><path d="M152 118l5-66h70l5 66z" fill="#8a5a34" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M159 112l3-56h60l3 56z" fill="#fff8e8" stroke="' + ink + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path class="fsLine l1" d="M168 62h48"/><path class="fsLine l2" d="M168 68h48"/><path class="fsLine l3" d="M168 74h36"/></g>' +
      // two paws at the sides of the head, behind the body; the right one holds the pencil, its tip on the page
      '<ellipse class="fsHandRest" cx="158" cy="88" rx="8" ry="9" fill="' + sk.fur + '" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<g class="fsHandFront"><path d="M214 80l9 -12" stroke="#e3a43c" stroke-width="5" stroke-linecap="round"/><path d="M223 68l2 -2" stroke="' + ink + '" stroke-width="5" stroke-linecap="round"/>' +
      '<ellipse cx="214" cy="88" rx="8" ry="9" fill="' + sk.fur + '" stroke="' + ink + '" stroke-width="2.5"/></g>' +
      '<g class="zzz" font-family="Corben, Georgia, serif" font-weight="700" fill="#fff4dd"><text x="232" y="96" font-size="18">z</text><text x="244" y="80" font-size="14">z</text><text x="254" y="66" font-size="11">z</text></g>' +
      '<g class="isoKapi fsKapi" transform="translate(192 160) scale(.7)"><g class="kHop">' + withPencil(TL.kapiArt.sprite(look, sk, 'back'), ink) + '</g></g>' +
      '<g class="fsChair"><rect x="146" y="158" width="92" height="10" rx="3" fill="#8a5a34" stroke="' + ink + '" stroke-width="3"/>' +
      '<rect x="150" y="166" width="8" height="34" fill="#6b4226" stroke="' + ink + '" stroke-width="2.5"/><rect x="226" y="166" width="8" height="34" fill="#6b4226" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<rect x="148" y="132" width="10" height="34" rx="3" fill="#8a5a34" stroke="' + ink + '" stroke-width="2.5"/><rect x="226" y="132" width="10" height="34" rx="3" fill="#8a5a34" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<rect x="146" y="136" width="92" height="12" rx="5" fill="#a06a3e" stroke="' + ink + '" stroke-width="3"/></g>' +
      // the writing paw, raised by the head with a short pencil, its tip on the page of the stand
      '</svg>';
  }

  /* ---------- The view from the study window ----------
     Painted in layers, a different country for each carriage: hills, snow, coast, blossom, city. Every layer is one still
     picture, two tiles wide, and only slides sideways (far things slowly, near things quickly), so the ride stays smooth on
     weak computers. No ink outlines out here: soft shapes and mist sit back, and the desk in front stays the focus. */
  const T = 1600, H = 360, n1 = (v) => (+v).toFixed(1);
  const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const ridge = (base, parts) => {
    const y = (x) => base - parts.reduce((t, [a, k, p]) => t + a * Math.sin(x / T * Math.PI * 2 * k + p), 0); // whole waves per tile: no seam
    let d = 'M0 ' + H + 'V' + n1(y(0)); for (let x = 10; x <= T; x += 10) d += 'L' + (x === T ? T + 1 : x) + ' ' + n1(y(x));
    return { y, d: d + 'V' + H + 'Z' };
  };
  const path = (d, fill, more) => '<path d="' + d + '" fill="' + fill + '"' + (more || '') + '/>';
  const dot = (x, y, rx, ry, fill, op) => '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  const grad = (id, stops, y1, y2) => '<linearGradient id="@' + id + '" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + y1 + '" y2="' + y2 + '">' + stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
  const GLOW = '<radialGradient id="@g"><stop offset="0" stop-color="#ffd27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>';
  const glow = (x, y, r) => dot(x, y, r, r, 'url(#@g)');
  // a hill or mountain: its own colour at the top, fading into the mist below
  const land = (id, r, top, low, y1, y2) => '<defs>' + grad(id, [[0, top], [1, low]], y1, y2) + '</defs>' + path(r.d, 'url(#@' + id + ')');
  function pine(x, y, h, c, l, snow) {
    let a = '', b = '', s = '';
    for (let i = 0; i < 3; i++) {
      const t = y - h + i * h * .25, e = t + h * .4, w = h * (.13 + .065 * i);
      a += 'M' + n1(x) + ' ' + n1(t) + 'Q' + n1(x + w * .45) + ' ' + n1(e - h * .1) + ' ' + n1(x + w) + ' ' + n1(e) + 'Q' + n1(x) + ' ' + n1(e + h * .07) + ' ' + n1(x - w) + ' ' + n1(e) + 'Q' + n1(x - w * .45) + ' ' + n1(e - h * .1) + ' ' + n1(x) + ' ' + n1(t) + 'Z';
      b += 'M' + n1(x) + ' ' + n1(t) + 'Q' + n1(x + w * .45) + ' ' + n1(e - h * .1) + ' ' + n1(x + w) + ' ' + n1(e) + 'Q' + n1(x + w * .5) + ' ' + n1(e + h * .03) + ' ' + n1(x + w * .2) + ' ' + n1(e + h * .03) + 'Z';
      if (snow) s += 'M' + n1(x) + ' ' + n1(t) + 'Q' + n1(x + w * .45) + ' ' + n1(e - h * .1) + ' ' + n1(x + w) + ' ' + n1(e) + 'Q' + n1(x + w * .5) + ' ' + n1(e - h * .09) + ' ' + n1(x + w * .2) + ' ' + n1(e - h * .05) + 'Q' + n1(x - w * .15) + ' ' + n1(e - h * .15) + ' ' + n1(x - w * .5) + ' ' + n1(e - h * .1) + 'Z';
    }
    return path('M' + n1(x - h * .025) + ' ' + n1(y - h * .14) + 'h' + n1(h * .05) + 'v' + n1(h * .15) + 'h' + n1(-h * .05) + 'z', '#3a2c24') + path(a, c) + path(b, l) + (snow ? path(s, snow) : '');
  }
  const tree = (x, y, h, c, l) => path('M' + n1(x - h * .03) + ' ' + n1(y) + 'l' + n1(h * .015) + ' ' + n1(-h * .4) + 'h' + n1(h * .04) + 'l' + n1(h * .015) + ' ' + n1(h * .4) + 'z', '#3a2c24') +
    dot(x - h * .19, y - h * .47, h * .2, h * .18, c) + dot(x + h * .2, y - h * .46, h * .21, h * .19, c) + dot(x, y - h * .64, h * .29, h * .28, c) + dot(x + h * .1, y - h * .72, h * .16, h * .14, l) + dot(x + h * .25, y - h * .52, h * .1, h * .08, l) + dot(x - h * .14, y - h * .53, h * .09, h * .06, l);
  function cottage(x, y, s, wall, roof, snow) {
    const g = (d, f, m) => path(d, f, m), dk = TL.kapiArt.mix(wall, '#1a1a2a', .28), rd = TL.kapiArt.mix(roof, '#1a1a2a', .25);
    return '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') scale(' + s + ')">' + glow(20, -12, 46) +
      g('M52 -46h7v16h-7z', rd) + '<g fill="none" stroke="#fff4e0" stroke-width="4" stroke-linecap="round" opacity=".16"><path d="M56 -52c-5 -8 6 -12 2 -21c-3 -7 5 -10 4 -16"/></g>' +
      g('M0 0v-23h42v23z', wall) + g('M42 0v-23l12 -17l12 17v23z', dk) + g('M-5 -20l11 -21h48l-11 21z', snow || roof) + g('M54 -41l15 21h-4l-11 -16l-11 16h-1z', snow || rd) + (snow ? g('M-5 -20h48l-1 3h-48z', roof) : '') +
      g('M7 -16h9v9h-9zM27 -16h9v9h-9zM50 -26h8v8h-8z', '#ffd98a') + g('M11 -16h1v9h-1zM31 -16h1v9h-1zM7 -12h9v1h-9zM27 -12h9v1h-9z', '#a5703a') + g('M49 0v-12h9v12z', '#6b3f28') + '</g>';
  }
  // posts and wires beside the line; the wires sag from post to post and meet at the seam
  function poles(y, c, wire) {
    let s = ''; const at = [300, 1100];
    [-500, 300, 1100].forEach(x => [[-20, 0], [-8, 5], [20, 0]].forEach(([dx, dy]) => { s += 'M' + (x + dx) + ' ' + (y - 176 + dy) + 'Q' + (x + dx + 400) + ' ' + (y - 132 + dy) + ' ' + (x + dx + 800) + ' ' + (y - 176 + dy); }));
    return path(s, 'none', ' stroke="' + wire + '" stroke-width="1.3" opacity=".75"') + at.map(x => path('M' + (x - 3) + ' ' + y + 'l1 -190h4l1 190zM' + (x - 26) + ' ' + (y - 172) + 'h52v4h-52zM' + (x - 17) + ' ' + (y - 156) + 'h34v3.5h-34z', c) + path([-22, -10, 18].map(d => 'M' + (x + d) + ' ' + (y - 177) + 'h4v5h-4z').join(''), '#c9d6d0', ' opacity=".7"')).join('');
  }
  function grass(r, seed, c, count, h) { const q = rng(seed); let d = ''; for (let i = 0; i < count; i++) { const x = 10 + q() * (T - 20), y = r.y(x) + 3, k = h * (.6 + q() * .7); d += 'M' + n1(x - 5) + ' ' + n1(y) + 'q-1 ' + n1(-k * .5) + ' -5 ' + n1(-k * .8) + 'q5 ' + n1(k * .2) + ' 6 ' + n1(k * .55) + 'q0 ' + n1(-k * .5) + ' 3 ' + n1(-k) + 'q1 ' + n1(k * .5) + ' 1 ' + n1(k * .75) + 'q2 ' + n1(-k * .4) + ' 6 ' + n1(-k * .5) + 'q-4 ' + n1(k * .3) + ' -5 ' + n1(k * .8) + 'z'; } return path(d, c); }
  const cloud = (x, y, w, c, op) => '<g fill="' + c + '" opacity="' + op + '"><rect x="' + x + '" y="' + n1(y - w * .05) + '" width="' + w + '" height="' + n1(w * .05) + '" rx="' + n1(w * .025) + '"/>' + path([[.2, .07], [.36, .115], [.54, .09], [.7, .06]].map(([k, r]) => 'M' + n1(x + w * (k - r * 1.25)) + ' ' + n1(y - w * .02) + 'a' + n1(w * r * 1.25) + ' ' + n1(w * r) + ' 0 0 1 ' + n1(w * r * 2.5) + ' 0z').join(''), c) + '</g>';
  function sky(stops, o) {
    const q = rng(o.seed || 11); let st = '';
    for (let i = 0; i < 70; i++) { const y = Math.pow(q(), 1.5) * 170; st += '<circle cx="' + n1(q() * 800) + '" cy="' + n1(y) + '" r="' + n1(.5 + q() * .9) + '" opacity="' + n1((.35 + q() * .6) * (1 - y / 230)) + '"/>'; }
    return '<svg class="fsHeaven" viewBox="0 0 800 ' + H + '" preserveAspectRatio="xMidYMax slice"><defs>' + grad('s', stops, 0, H) + '<radialGradient id="@m"><stop offset="0" stop-color="#fff0c8" stop-opacity=".5"/><stop offset=".3" stop-color="#fff0c8" stop-opacity=".16"/><stop offset="1" stop-color="#fff0c8" stop-opacity="0"/></radialGradient></defs>' +
      '<rect y="-300" width="800" height="700" fill="url(#@s)"/><g class="fsClear"><g fill="#fff6dc">' + st + '</g>' + dot(o.mx || 640, o.my || 66, 120, 120, 'url(#@m)') + dot(o.mx || 640, o.my || 66, 21, 21, '#fdf0cd') + dot((o.mx || 640) - 6, (o.my || 66) - 5, 5, 4.4, '#ecd9ab') + dot((o.mx || 640) + 7, (o.my || 66) + 6, 3.4, 3, '#ecd9ab') + dot((o.mx || 640) + 5, (o.my || 66) - 9, 2.2, 2, '#ecd9ab') + '</g>' + (o.more || '') + '</svg>';
  }
  const SCENE = {
    hills() {
      const a = ridge(188, [[20, 3, 0], [9, 7, 1.2], [4, 17, 2]]), b = ridge(214, [[15, 4, 2.4], [6, 9, .4], [2, 23, 1]]), c = ridge(246, [[14, 2, 1], [6, 5, 2.2]]), d = ridge(286, [[11, 2, 4], [5, 5, .8]]), e = ridge(334, [[5, 3, 1], [2, 9, 2]]);
      const q = rng(5); let far = '', mid = '', near = '';
      for (let i = 0; i < 74; i++) { const x = 20 + q() * 1560; if (x > 640 && x < 1010) continue; far += pine(x, c.y(x) + 3, 15 + q() * 13, '#24474b', '#32595a'); }
      [[60, 44], [118, 56], [540, 50], [592, 38], [905, 60], [962, 46], [1330, 58], [1390, 42], [1500, 52]].forEach(([x, h]) => { mid += tree(x, d.y(x) + 4, h, '#2f5a45', '#467a56'); });
      [[430, 62], [470, 48], [1215, 70], [1255, 52], [1290, 60]].forEach(([x, h]) => { mid += pine(x, d.y(x) + 4, h, '#1f4238', '#2f5a48'); });
      const church = (x) => { const y = d.y(x) + 3; return glow(x + 8, y - 20, 40) + path('M' + x + ' ' + n1(y) + 'v-46h16v46z', '#c9b79a') + path('M' + (x - 3) + ' ' + n1(y - 45) + 'l11 -30l11 30z', '#7b4a40') + path('M' + (x + 16) + ' ' + n1(y) + 'v-22h34v22z', '#a89880') + path('M' + (x + 14) + ' ' + n1(y - 21) + 'l7 -13h27l6 13z', '#8e5648') + path('M' + (x + 5) + ' ' + n1(y - 36) + 'a3 3 0 0 1 6 0v8h-6zM' + (x + 23) + ' ' + n1(y - 15) + 'a3 3 0 0 1 6 0v8h-6zM' + (x + 37) + ' ' + n1(y - 15) + 'a3 3 0 0 1 6 0v8h-6z', '#ffd98a'); };
      // strips of field following the hill, and hay bales
      [[0, 9], [1, 24], [2, 42]].forEach(([i, dy]) => { near += '<path d="M0 ' + n1(d.y(0) + dy) + Array.from({ length: 80 }, (_, k) => 'L' + (k + 1) * 20 + ' ' + n1(d.y((k + 1) * 20) + dy + Math.sin(k / 80 * Math.PI * 4) * 3)).join('') + '" fill="none" stroke="#3c6a50" stroke-width="' + [3, 2, 2][i] + '" opacity=".35"/>'; });
      [700, 742, 1440].forEach((x, i) => { const y = d.y(x) + 14 + i * 3; near += dot(x, y, 9, 8, '#a98a4c') + dot(x + 2, y, 5, 5, '#c7a761') + dot(x + 2, y, 2, 2, '#a98a4c'); });
      return { sky: sky([[0, '#0e1b35'], [.28, '#23456a'], [.44, '#6d8598'], [.54, '#d9ab88'], [.6, '#f0c89a']], {}), layers: [
        [260, cloud(120, 92, 210, '#f3d9c0', .14) + cloud(720, 60, 160, '#dfe9f2', .12) + cloud(1140, 110, 250, '#f3d9c0', .16)],
        [170, land('a', a, '#456684', '#b9a79a', 165, 250)],
        [110, land('b', b, '#2f5570', '#6f8f95', 195, 275)],
        [58, land('c', c, '#2d5a5c', '#4b7d72', 230, 310) + dot(820, 270, 150, 9, '#8fb0b8') + dot(840, 268, 96, 4, '#d9d3bf', .7) + path('M700 272h60v1.6h-60zM860 274h70v1.6h-70zM780 276h50v1.4h-50z', '#e9dfc6', ' opacity=".6"') + far],
        [30, land('d', d, '#2f5f49', '#1d4035', 275, 350) + near + mid + cottage(190, d.y(215) + 5, 1, '#d8c2a0', '#a24a38') + cottage(286, d.y(310) + 6, .82, '#c9b596', '#5a5f78') + church(368) + cottage(1060, d.y(1090) + 5, 1.05, '#d8c2a0', '#8a4a3c') + path('M170 ' + n1(d.y(260) + 7) + 'q90 -3 180 6t130 22l-12 6q-60 -20 -150 -24t-150 0z', '#8b8768', ' opacity=".55"')],
        [12, poles(338, '#16241f', '#1a2a26') + path(e.d, '#132a24') + grass(e, 21, '#1d3a30', 110, 15) + [[80, 30], [116, 22], [640, 34], [690, 24], [1380, 32], [1430, 24]].map(([x, r]) => dot(x, e.y(x) + 4, r, r * .7, '#173229') + dot(x + r * .3, e.y(x) - r * .22, r * .5, r * .3, '#21453a')).join('')],
      ] };
    },
    snow() {
      const a = ridge(176, [[24, 3, .4], [13, 7, 1], [6, 13, 2.4]]), b = ridge(214, [[14, 4, 2], [5, 9, 1]]), c = ridge(246, [[13, 2, 2.2], [5, 5, .6]]), d = ridge(288, [[11, 2, .4], [5, 5, 2.8]]), e = ridge(336, [[5, 3, 2], [2, 7, 0]]);
      const q = rng(9); let far = '', near = '', caps = '';
      const cap = (x) => Math.max(0, 186 - a.y(x)) * (.5 + .22 * Math.sin(x * .11) + .16 * Math.sin(x * .29)); for (let x = 0; x < T; x += 10) caps += 'M' + x + ' ' + n1(a.y(x)) + 'L' + (x + 10) + ' ' + n1(a.y(x + 10)) + 'v' + n1(cap(x + 10)) + 'L' + x + ' ' + n1(a.y(x) + cap(x)) + 'z';
      for (let i = 0; i < 80; i++) { const x = 20 + q() * 1560; far += pine(x, c.y(x) + 3, 17 + q() * 16, '#3c5a6c', '#4d6d7e', '#c3d3e2'); }
      [[70, 78], [112, 58], [150, 88], [470, 72], [520, 94], [566, 62], [900, 84], [944, 64], [1190, 92], [1236, 70], [1276, 82], [1480, 74], [1524, 58]].forEach(([x, h]) => { near += pine(x, d.y(x) + 5, h, '#264a4c', '#356062', '#eef4fb'); });
      return { sky: sky([[0, '#16243f'], [.3, '#35557d'], [.48, '#7f9dbb'], [.6, '#d5dde6']], { seed: 4 }), layers: [
        [240, cloud(260, 84, 230, '#e8eff7', .16) + cloud(980, 104, 280, '#e8eff7', .2)],
        [170, land('a', a, '#6d88a8', '#c4d1de', 150, 245) + path(caps, '#eef4fa')],
        [110, land('b', b, '#8fa8c1', '#cddae6', 195, 275)],
        [58, land('c', c, '#b4c7da', '#d4e0eb', 230, 310) + far],
        [30, land('d', d, '#dfe9f3', '#b7c9dc', 275, 350) + near + cottage(256, d.y(290) + 5, 1.15, '#8a5f44', '#6b3a34', '#f4f8fc') + cottage(700, d.y(725) + 5, .9, '#96694a', '#5a3a3a', '#f4f8fc') + cottage(1010, d.y(1040) + 5, 1.1, '#8a5f44', '#6b3a34', '#f4f8fc') +
          [[372, 1], [806, .8]].map(([x, s]) => { const y = d.y(x) + 5; return dot(x, y - 7 * s, 9 * s, 8 * s, '#f7fafd') + dot(x, y - 20 * s, 6.4 * s, 6 * s, '#f7fafd') + path('M' + n1(x - 7 * s) + ' ' + n1(y - 25 * s) + 'h' + 14 * s + 'v2h' + -14 * s + 'zM' + n1(x - 4 * s) + ' ' + n1(y - 34 * s) + 'h' + 8 * s + 'v' + 9 * s + 'h' + -8 * s + 'z', '#2d3a4c') + path('M' + n1(x - 6 * s) + ' ' + n1(y - 16 * s) + 'q' + 6 * s + ' 4 ' + 12 * s + ' 0v3q' + -6 * s + ' 4 ' + -12 * s + ' 0z', '#c0453a') + dot(x + 2 * s, y - 21 * s, .9, .9, '#2d3a4c') + dot(x + 5 * s, y - 21 * s, .9, .9, '#2d3a4c'); }).join('')],
        [12, poles(340, '#26343f', '#4a5b6c') + path(e.d, '#eef3f9') + path(e.d, '#9fb4cb', ' transform="translate(0 12)" opacity=".35"') + [[90, 40], [660, 46], [1400, 42]].map(([x, r]) => dot(x, e.y(x) + 6, r, r * .5, '#f8fbfe')).join('') + Array.from({ length: 17 }, (_, i) => 780 + i * 18).map(x => path('M' + x + ' ' + n1(e.y(x) + 2) + 'v-22h5v22z', '#6d5442') + dot(x + 2.5, e.y(x) - 21, 4, 2.6, '#ffffff')).join('') + path('M776 ' + n1(e.y(920) - 13) + 'h306v3h-306z', '#6d5442')],
      ] };
    },
    coast() {
      const b = ridge(226, [[16, 2, 1], [7, 5, 2]]), d = ridge(294, [[14, 2, 3.4], [5, 5, 1]]), e = ridge(334, [[6, 3, 0], [3, 7, 1]]);
      const q = rng(17); let glint = '', wave = '', near = '';
      for (let i = 0; i < 46; i++) { const y = 209 + q() * 145, k = (y - 205) / 150; glint += 'M' + n1(640 - (8 + 60 * k) * q() + (8 + 60 * k) * q()) + ' ' + n1(y) + 'h' + n1(10 + 26 * k * q()) + 'v' + n1(1 + 1.3 * k) + 'h' + n1(-10 - 18 * k * q()) + 'z'; }
      for (let i = 0; i < 90; i++) { const y = 214 + q() * 90; wave += 'M' + n1(q() * 1540) + ' ' + n1(y) + 'h' + n1(12 + q() * 34) + 'v1.4h-14z'; }
      const boat = (x, y, s, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + path('M-16 0h34l-6 9h-22z', '#3a2f38') + path('M1 -3V-40L20 -3z', '#f7e6c8') + path('M-2 -3V-32L-14 -3z', c) + dot(-1, -6, 2, 2, '#ffd98a') + path('M-14 11h28v1.6h-28zM-8 15h18v1.4h-18z', '#ffd98a', ' opacity=".4"') + '</g>';
      [[60, 40], [470, 46], [520, 34], [1330, 44], [1380, 34]].forEach(([x, h]) => { near += tree(x, d.y(x) + 4, h, '#33584a', '#4d7a5d'); });
      const lh = (x, y) => glow(x + 9, y - 92, 64) + '<defs><linearGradient id="@b1"><stop offset="0" stop-color="#ffe9b0" stop-opacity="0"/><stop offset="1" stop-color="#ffe9b0" stop-opacity=".42"/></linearGradient><linearGradient id="@b2"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".42"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></linearGradient></defs>' + path('M' + (x + 9) + ' ' + (y - 94) + 'L' + (x - 190) + ' ' + (y - 122) + 'v44z', 'url(#@b1)') + path('M' + (x + 9) + ' ' + (y - 94) + 'L' + (x + 208) + ' ' + (y - 116) + 'v40z', 'url(#@b2)') + path('M' + x + ' ' + y + 'l3 -82h12l3 82z', '#f3e6cf') + path('M' + (x + .8) + ' ' + (y - 22) + 'l.8 -20h14.8l.8 20zM' + (x + 2.2) + ' ' + (y - 60) + 'l.7 -16h12.2l.7 16z', '#c4493c') + path('M' + (x + 1) + ' ' + (y - 84) + 'h16v3h-16zM' + (x + 2) + ' ' + (y - 100) + 'l7 -9l7 9z', '#4a2a2e') + path('M' + (x + 4) + ' ' + (y - 99) + 'h10v15h-10z', '#ffe08e') + path('M' + (x + 22) + ' ' + y + 'v-14h26v14z', '#e2d2b6') + path('M' + (x + 19) + ' ' + (y - 13) + 'l5 -10h22l5 10z', '#a24a38') + path('M' + (x + 31) + ' ' + (y - 10) + 'h6v6h-6z', '#ffd98a');
      return { sky: sky([[0, '#172748'], [.24, '#44588a'], [.4, '#b58193'], [.52, '#f3b483'], [.57, '#fbd9a0']], { seed: 6, my: 92, more: '<defs>' + grad('sea', [[0, '#8b8aa0'], [.2, '#4f6a8a'], [1, '#1f3b5c']], 205, H) + '</defs><rect y="205" width="800" height="200" fill="url(#@sea)"/><g class="fsClear">' + path(glint, '#ffe6b4', ' opacity=".7"') + '</g>' }), layers: [
        [260, cloud(80, 120, 260, '#ffd9b8', .25) + cloud(620, 80, 180, '#e9d5dc', .16) + cloud(1080, 138, 320, '#ffd9b8', .24)],
        [130, '<defs>' + grad('b', [[0, '#5b6a86'], [1, '#7f86a0']], 200, 215) + '</defs>' + path('M60 206q50 -26 120 -20t96 -8t120 14t70 14zM940 206q70 -16 130 -12t100 12z', 'url(#@b)') + boat(700, 206, .42, '#e9c9a8') + boat(1330, 207, .5, '#d9705c')],
        [70, path(wave, '#dbe6ee', ' opacity=".28"') + boat(260, 240, .95, '#d9705c') + boat(760, 228, .7, '#7fb0a8') + boat(1240, 246, 1.05, '#e8b85a')],
        [30, land('d', d, '#4a7560', '#28493f', 280, 352) + near + lh(1120, d.y(1130) + 4) + cottage(160, d.y(190) + 5, 1, '#efe2ca', '#b4513e') + cottage(256, d.y(280) + 6, .86, '#cfe0e0', '#4f6f86') + cottage(340, d.y(365) + 6, .95, '#f0d3b8', '#8a4a3c') + cottage(760, d.y(790) + 5, .9, '#efe2ca', '#4f6f86')],
        [12, poles(338, '#2a2a30', '#34343c') + path(e.d, '#3c3b34') + grass(e, 31, '#6b6a48', 130, 22) + grass(e, 8, '#8d8757', 60, 16)],
      ] };
    },
    blossom() {
      const a = ridge(190, [[22, 3, 1], [9, 7, 0], [4, 11, 2]]), b = ridge(220, [[14, 4, 0], [6, 9, 2]]), c = ridge(248, [[12, 2, .4], [5, 5, 1]]), d = ridge(290, [[10, 2, 2.2], [5, 5, 0]]), e = ridge(334, [[5, 3, 1.4], [2, 9, 2]]);
      const q = rng(23); let far = '', near = '', petals = '';
      const cherry = (x, y, h, c1, c2, c3) => path('M' + n1(x - h * .05) + ' ' + n1(y) + 'q' + n1(h * .05) + ' ' + n1(-h * .2) + ' ' + n1(-h * .1) + ' ' + n1(-h * .45) + 'l' + n1(h * .05) + ' ' + n1(-h * .02) + 'l' + n1(h * .1) + ' ' + n1(h * .16) + 'l' + n1(h * .12) + ' ' + n1(-h * .2) + 'l' + n1(h * .05) + ' ' + n1(h * .03) + 'q' + n1(-h * .13) + ' ' + n1(h * .25) + ' ' + n1(-h * .09) + ' ' + n1(h * .48) + 'z', '#4a3034') +
        [[-.3, -.5, .2], [.3, -.52, .22], [-.12, -.7, .24], [.16, -.74, .22], [0, -.52, .2]].map(([dx, dy, r]) => dot(x + dx * h, y + dy * h, r * h * 1.1, r * h * .9, c1)).join('') + [[-.24, -.57, .11], [.22, -.8, .13], [.36, -.58, .1], [-.06, -.78, .12]].map(([dx, dy, r]) => dot(x + dx * h, y + dy * h, r * h * 1.1, r * h * .85, c2)).join('') + [[.26, -.84, .05], [-.1, -.83, .05], [.4, -.62, .04]].map(([dx, dy, r]) => dot(x + dx * h, y + dy * h, r * h * 1.2, r * h * .8, c3)).join('');
      for (let i = 0; i < 44; i++) { const x = 24 + q() * 1550; far += cherry(x, c.y(x) + 3, 20 + q() * 14, '#b87f98', '#cf97aa', '#e2b1bd'); }
      [[70, 86], [150, 66], [440, 92], [520, 70], [880, 96], [1230, 84], [1310, 100], [1400, 72], [1510, 86]].forEach(([x, h]) => { near += cherry(x, d.y(x) + 5, h, '#d98aa3', '#efabba', '#fbd3d4'); });
      for (let i = 0; i < 70; i++) petals += 'M' + n1(20 + q() * 1560) + ' ' + n1(120 + q() * 210) + 'q3 -3 5 0q-1 4 -5 0z';
      const by = d.y(1040) + 18, lamp = (x) => { const y = d.y(x) + 6; return glow(x, y - 20, 34) + path('M' + (x - 3) + ' ' + n1(y) + 'v-14h6v14zM' + (x - 8) + ' ' + n1(y - 26) + 'l8 -8l8 8z', '#8b8590') + path('M' + (x - 5) + ' ' + n1(y - 26) + 'h10v12h-10z', '#ffdf98'); };
      return { sky: sky([[0, '#2a2a52'], [.26, '#645a86'], [.42, '#c07f94'], [.54, '#f4b8a0'], [.6, '#fbd9b6']], { seed: 8, mx: 620 }), layers: [
        [260, cloud(200, 100, 240, '#ffe3dc', .2) + cloud(860, 72, 180, '#f3dcec', .16) + cloud(1260, 116, 240, '#ffe3dc', .22)],
        [170, land('a', a, '#6f6a92', '#c99bab', 165, 250)],
        [110, land('b', b, '#6b6684', '#b08a9f', 200, 275)],
        [58, land('c', c, '#66786c', '#8f8f82', 235, 312) + far],
        [30, land('d', d, '#5d7d5c', '#365244', 278, 350) + path('M930 ' + n1(by + 14) + 'q110 -14 230 4l-14 20q-90 -10 -200 0z', '#8fb0b8') + path('M970 ' + n1(by + 15) + 'h60v1.6h-60zM1060 ' + n1(by + 18) + 'h50v1.6h-50z', '#e6eef0', ' opacity=".7"') + near + // a red bridge over a stream, with stone lanterns lit
          path('M968 ' + n1(by + 10) + 'Q1040 ' + n1(by - 36) + ' 1112 ' + n1(by + 10) + 'l-10 3Q1040 ' + n1(by - 24) + ' 978 ' + n1(by + 13) + 'z', '#b8392f') + '<path d="M972 ' + n1(by - 6) + 'Q1040 ' + n1(by - 52) + ' 1108 ' + n1(by - 6) + 'M972 ' + n1(by - 8) + 'v16M1000 ' + n1(by - 22) + 'v16M1040 ' + n1(by - 30) + 'v18M1080 ' + n1(by - 22) + 'v16M1108 ' + n1(by - 8) + 'v16" fill="none" stroke="#d8503f" stroke-width="3.4" stroke-linecap="round"/>' + lamp(940) + lamp(1146) + cottage(250, d.y(280) + 5, 1.05, '#efdcc6', '#5b4a63') + cottage(650, d.y(680) + 5, .95, '#efdcc6', '#8a4a50')],
        [12, poles(338, '#2b2430', '#3a3040') + path(e.d, '#2c4238') + grass(e, 12, '#3e5a48', 110, 15) + path(petals, '#ffd7dc', ' opacity=".85"')],
      ] };
    },
    city() {
      const q = rng(41), c1 = '#ffd98a', c2 = '#ffb870', c3 = '#a9d2e8';
      function tower(x, w, y, col, top, dens, sz) {
        let a = '', b = '', k = ''; const g = sz * 2.1, cols = Math.floor((w - g * .6) / g), x0 = x + (w - cols * g + g - sz) / 2;
        for (let r = 0; r * g * 1.15 < H - y - 14; r++) for (let i = 0; i < cols; i++) { const v = q(); if (v > dens) continue; const s = 'M' + n1(x0 + i * g) + ' ' + n1(y + 9 + r * g * 1.15) + 'h' + sz + 'v' + n1(sz * 1.2) + 'h-' + sz + 'z'; if (v < dens * .62) a += s; else if (v < dens * .88) b += s; else k += s; }
        return path('M' + n1(x) + ' ' + H + 'V' + n1(y) + 'h' + n1(w) + 'V' + H + 'z' + (top === 1 ? 'M' + n1(x + w * .2) + ' ' + n1(y + 1) + 'v-10h' + n1(w * .6) + 'v10z' : top === 2 ? 'M' + n1(x + w / 2 - 1) + ' ' + n1(y + 1) + 'v-26h2v26z' : top === 3 ? 'M' + n1(x) + ' ' + n1(y + 1) + 'l' + n1(w / 2) + ' -20l' + n1(w / 2) + ' 20z' : ''), col) + path(a, c1, ' opacity=".9"') + path(b, c2, ' opacity=".85"') + path(k, c3, ' opacity=".8"') + (top === 2 ? dot(x + w / 2, y - 27, 1.8, 1.8, '#ff6a5a') : '');
      }
      const row = (y0, dy, w0, dw, col, dens, sz, gap) => { let s = '', x = 6; while (x < T - 24) { let w = w0 + q() * dw; if (T - x - w < w0) w = T - x - 1; /* the last one fills the tile: no gap at the seam */ s += tower(x, w, y0 - q() * dy, col[Math.floor(q() * col.length)], Math.floor(q() * 5), dens, sz); x += w + gap * q(); } return s; };
      const e = ridge(338, [[1, 3, 1]]);
      const tank = (x, y) => path('M' + (x + 3) + ' ' + y + 'l3 -20h3l-3 20zM' + (x + 23) + ' ' + y + 'l-3 -20h-3l3 20z', '#3a2f3a') + path('M' + x + ' ' + (y - 18) + 'v-22h26v22z', '#6a4a44') + path('M' + (x - 2) + ' ' + (y - 39) + 'l15 -13l15 13z', '#4a343a') + path('M' + x + ' ' + (y - 32) + 'h26v2h-26zM' + x + ' ' + (y - 24) + 'h26v2h-26z', '#4a343a');
      const low = [[20, 190, 268], [230, 150, 288], [400, 210, 276], [980, 180, 270], [1180, 160, 292], [1360, 210, 278]].map(([x, w, y], i) => tower(x, w, y, ['#3a3350', '#2f3352', '#433650'][i % 3], 0, .34, 8) + path('M' + (x - 4) + ' ' + (y - 5) + 'h' + (w + 8) + 'v7h-' + (w + 8) + 'z', '#524a6a')).join('');
      const bulbs = (x, w, y) => '<path d="M' + x + ' ' + y + 'q' + w / 2 + ' 22 ' + w + ' 0" fill="none" stroke="#1d1a2c" stroke-width="1.4"/>' + Array.from({ length: 9 }, (_, i) => { const t = (i + .5) / 9; return dot(x + w * t, y + 44 * t * (1 - t) + 3, 2.4, 2.8, '#ffe0a0'); }).join('');
      return { sky: sky([[0, '#0e1633'], [.3, '#2b3a6b'], [.48, '#7a6488'], [.6, '#e09a7c'], [.7, '#f3bf8c']], { seed: 13, my: 58 }), layers: [
        [240, cloud(160, 96, 220, '#f0c9b8', .14) + cloud(900, 120, 280, '#f0c9b8', .16)],
        [140, '<g>' + row(212, 62, 34, 40, ['#56597f', '#4f5479', '#5d5c82'], .1, 3, 10) + '</g>'],
        [70, row(236, 96, 48, 46, ['#343a62', '#2c3358', '#3b3a64'], .42, 4.4, 14)],
        // rooftops close by, and a lit bridge over the river between them
        [28, '<rect x="600" y="312" width="400" height="60" fill="#4b5d85"/>' + path('M620 322h90v2h-90zM760 330h120v2h-120zM880 320h70v2h-70z', '#ffcf94', ' opacity=".6"') + '<path d="M600 236Q690 306 712 214Q800 330 888 214Q910 306 1000 236" fill="none" stroke="#d98a6a" stroke-width="3"/>' + path('M706 ' + 210 + 'h12v110h-12zM882 210h12v110h-12z', '#b8664f') + path('M596 296h408v9h-408z', '#8c4b42') + path(Array.from({ length: 21 }, (_, i) => 'M' + (604 + i * 19.6).toFixed(1) + ' 290h3v6h-3z').join(''), '#ffe0a0') + low + tank(80, 264) + tank(1080, 266) + tank(1500, 274) + bulbs(236, 140, 268) + bulbs(1186, 150, 272) + glow(300, 280, 60) + glow(1260, 284, 60)],
        [11, poles(340, '#15152a', '#20203a') + path(e.d, '#191a30') + path('M0 318h1601v3h-1601zM0 328h1601v2.4h-1601z' + Array.from({ length: 40 }, (_, i) => 'M' + (i * 40 + 18) + ' 316h3v26h-3z').join(''), '#2b2c4a')],
      ] };
    },
  };
  const painted = {}; let viewId = 0;
  function view(scenery) {
    const k = SCENE[scenery] ? scenery : 'hills', s = painted[k] || (painted[k] = SCENE[k]()), id = 'fv' + (++viewId), now = Date.now() / 1000;
    // each layer starts where the clock says, so a redraw in the middle of a ride never makes the country jump
    return '<div class="fsView" aria-hidden="true">' + (s.sky + s.layers.map(([dur, art], i) =>
      '<div class="fsLayer" style="--d:' + dur + 's;--at:-' + (now % dur).toFixed(2) + 's"><svg viewBox="0 0 ' + T * 2 + ' ' + H + '"><defs>' + GLOW.replace('@g', '@g' + i) + '</defs><g id="@l' + i + '">' + art.replace(/@g\)/g, '@g' + i + ')') + '</g><use href="#@l' + i + '" x="' + T + '"/></svg></div>').join('')).replace(/@/g, id) + '</div>';
  }

  function flies() { // a few fireflies beyond the glass, from the 2 hour tier
    let s = ''; for (let i = 0; i < 9; i++) s += '<i style="--x:' + (8 + i * 10.5) + '%;--y:' + (20 + (i * 37) % 60) + '%;--d:' + (i * .7).toFixed(1) + 's"></i>';
    return '<div class="fsFlies" aria-hidden="true">' + s + '</div>';
  }

  /* The whole scene as HTML, placed inside the .carriage box by TL.capy.mount. */
  function html(look, pose, todayMin) {
    const pl = TL.capy.PLACES[look.place] || TL.capy.PLACES.night, tier = tierOf(todayMin || 0);
    return '<div class="fsScene tier' + tier + '" style="--wall:' + pl.wall + ';--wall2:' + (pl.wall2 || pl.wall) + ';--frame:' + (pl.frame || '#2c1a0f') + ';--curtain:' + (pl.curtain || '#8e2f2b') + '">' +
      '<div class="fsWin">' + view(pl.scenery) +
      '<div class="fsSky" aria-hidden="true"></div>' + (tier >= 2 ? flies() : '') +
      '<div class="fsRain" aria-hidden="true"><i></i></div><div class="fsSnow" aria-hidden="true"><i></i></div><div class="fsDrops" aria-hidden="true"></div><div class="fsGlass" aria-hidden="true"></div></div>' +
      '<div class="fsCurtain l" aria-hidden="true"></div><div class="fsCurtain r" aria-hidden="true"></div>' +
      (tier >= 4 ? '<span class="fsBadge">Night express</span>' : '') +
      front(look, pose) + '</div>';
  }

  /* Study time today, with the run that is on now counted as it goes. */
  function minutesNow() {
    const r = TL.S && TL.S.running, base = TL.todayMinutes ? TL.todayMinutes() : 0;
    return base + (r && !r.held && r.start ? Math.max(0, (Date.now() - r.start) / 60000) : 0);
  }
  // twice a minute, see whether a new tier was reached during the run; redraw only when it was
  setInterval(() => {
    const t = tierOf(minutesNow());
    if ([...document.querySelectorAll('.carriage.focusView')].some(c => c.offsetParent && +c.dataset.tier < t) && TL.refresh) TL.refresh();
  }, 30000);

  TL.studyScene = { html, view, TIERS, tierOf, minutesNow };
})(window.TL = window.TL || {});
