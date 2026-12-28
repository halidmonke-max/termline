/* Kapi the capybara and the carriage Kapi rides in.
   One SVG, drawn in layers so any outfit sits on the same body:
   seat, body, neckwear, table, desk things, arms, head, face, hat.
   Poses are CSS classes on the scene (st-study, st-idle, st-held), so a change
   of pose never rebuilds the drawing and the animations keep running. */
(function (TL) {
  const O = '#2e2019'; // outline ink

  /* ---------- Catalog ---------- */
  const SKINS = {
    classic: { name: 'Classic', fur: '#b07a4f', dark: '#86583a' },
    cocoa: { name: 'Cocoa', fur: '#7b5137', dark: '#5a3a26' },
    ginger: { name: 'Ginger', fur: '#d08a4a', dark: '#a8662f' },
    snow: { name: 'Snow', fur: '#efe4d6', dark: '#cdb9a2' },
    dusk: { name: 'Dusk', fur: '#8a7f9e', dark: '#665c7a' },
    berry: { name: 'Berry', fur: '#e0a39a', dark: '#bd7c74' },
    moss: { name: 'Moss', fur: '#9aa36b', dark: '#737c4a' },
  };
  const PLACES = {
    night: { name: 'Night carriage', wall: '#5a3a24', wall2: '#4a2f1d', frame: '#2c1a0f', table: '#7a4a2a', edge: '#5a3520', floor: '#241913', seatA: '#7a2e2a', seatB: '#c9944a', curtain: '#8e2f2b', scenery: 'hills' },
    sleeper: { name: 'Sleeper cabin', wall: '#24423f', wall2: '#1b3533', frame: '#10201f', table: '#6a4a30', edge: '#4d3522', floor: '#14201f', seatA: '#2f5f5a', seatB: '#d9b36a', curtain: '#c99a4b', scenery: 'hills' },
    dining: { name: 'Dining car', wall: '#d8c6a3', wall2: '#c4ae86', frame: '#6b4a2a', table: '#f4efe4', edge: '#ddd2bf', floor: '#5a3b2a', seatA: '#7a1f2b', seatB: '#e0b35a', curtain: '#7a1f2b', scenery: 'coast' },
    snow: { name: 'Snow line', wall: '#3c4a3d', wall2: '#2f3b30', frame: '#1d261e', table: '#8a6a48', edge: '#6a4f34', floor: '#1f261f', seatA: '#5a6b4a', seatB: '#e8dcc0', curtain: '#a33b2e', scenery: 'snow' },
    blossom: { name: 'Blossom line', wall: '#6e4550', wall2: '#5d3943', frame: '#3a2229', table: '#8a5a4a', edge: '#6a4236', floor: '#2e1d22', seatA: '#a8546a', seatB: '#f1c6d0', curtain: '#e8a3b8', scenery: 'blossom' },
    library: { name: 'Library car', wall: '#3d5a45', wall2: '#30483a', frame: '#1c2a22', table: '#8a5a3a', edge: '#6a4228', floor: '#2a2016', seatA: '#7a2e2a', seatB: '#e0b35a', curtain: '#7a2e2a', scenery: 'hills' },
    greenhouse: { name: 'Greenhouse car', wall: '#e6eedb', wall2: '#cddcbf', frame: '#4f7a3a', table: '#c49a6c', edge: '#a07a50', floor: '#7a5a3a', seatA: '#6aa35a', seatB: '#fff1c9', curtain: '#9fd07a', scenery: 'blossom' },
    sky: { name: 'Sky lounge', wall: '#cfe6f2', wall2: '#b5d6e8', frame: '#5a8fb8', table: '#f4e4cc', edge: '#d8c2a0', floor: '#c9a27a', seatA: '#f4a6b8', seatB: '#fff1c9', curtain: '#f4c6d0', scenery: 'coast' },
    golden: { name: 'Golden Express', wall: '#2a2236', wall2: '#221b2c', frame: '#c99a4b', table: '#7a4a2a', edge: '#5a3520', floor: '#3a2a1a', seatA: '#7a2e2a', seatB: '#f2c14e', curtain: '#c99a4b', scenery: 'city', supporter: true },
    city: { name: 'City sleeper', wall: '#232a40', wall2: '#1a2033', frame: '#0e1220', table: '#4a4f66', edge: '#363a4f', floor: '#121524', seatA: '#3c4f8a', seatB: '#e3b04b', curtain: '#3c4f8a', scenery: 'city' },
  };
  const ITEMS = [
    // Looks
    ['classic', 'skin', 'Classic', 0], ['cocoa', 'skin', 'Cocoa', 30], ['ginger', 'skin', 'Ginger', 30], ['snow', 'skin', 'Snow', 45],
    ['berry', 'skin', 'Berry', 45], ['moss', 'skin', 'Moss', 50], ['dusk', 'skin', 'Dusk', 60],
    // Hats
    ['beanie', 'hat', 'Knit beanie', 20], ['yuzu', 'hat', 'Yuzu', 12], ['cap', 'hat', 'Conductor cap', 40], ['beret', 'hat', 'Beret', 26],
    ['phones', 'hat', 'Headphones', 36], ['flowers', 'hat', 'Flower crown', 32], ['sunhat', 'hat', 'Straw hat', 28], ['grad', 'hat', 'Graduation cap', 80], ['crown', 'hat', 'Top-of-class crown', 120],
    // Neckwear
    ['scarf', 'neck', 'Striped scarf', 22], ['greenscarf', 'neck', 'Knit scarf', 22], ['bowtie', 'neck', 'Bow tie', 14], ['lanyard', 'neck', 'Ticket lanyard', 16], ['bandana', 'neck', 'Bandana', 18], ['watch', 'neck', 'Pocket watch', 34],
    // Glasses
    ['round', 'face', 'Round glasses', 18], ['reading', 'face', 'Reading glasses', 16], ['shades', 'face', 'Sunglasses', 24], ['blush', 'face', 'Rosy cheeks', 8], ['star', 'face', 'Star sticker', 10],
    // Desk
    ['notebook', 'desk', 'Notebook', 0], ['coffee', 'desk', 'Coffee', 6], ['laptop', 'desk', 'Laptop', 34], ['tea', 'desk', 'Teapot', 20], ['books', 'desk', 'Book stack', 16],
    ['lamp', 'desk', 'Banker\'s lamp', 30], ['cactus', 'desk', 'Cactus', 12], ['onigiri', 'desk', 'Onigiri', 8], ['punch', 'desk', 'Ticket punch', 14], ['train', 'desk', 'Toy train', 44], ['plush', 'desk', 'Baby Kapi plush', 40],
    // Decor
    ['curtains', 'decor', 'Velvet curtains', 24], ['lights', 'decor', 'String lights', 30], ['luggage', 'decor', 'Yellow suitcase', 22], ['poster', 'decor', 'Route poster', 18],
    ['clock', 'decor', 'Station clock', 14], ['lantern', 'decor', 'Lantern', 26], ['pothos', 'decor', 'Hanging plant', 18], ['bunting', 'decor', 'Bunting', 15], ['rug', 'decor', 'Striped rug', 16],
    ['signal', 'decor', 'Signal lamp', 28], ['map', 'decor', 'Line map', 20], ['shelf', 'decor', 'Bookshelf', 36], ['armchair', 'decor', 'Armchair', 42], ['stove', 'decor', 'Little stove', 48],

    ['beanbag', 'decor', 'Beanbag', 40], ['sofa', 'decor', 'Little sofa', 80], ['monstera', 'decor', 'Big monstera', 45], ['floorlamp', 'decor', 'Floor lamp', 50],
    ['fishtank', 'decor', 'Fish tank', 90], ['record', 'decor', 'Record player', 70], ['bed', 'decor', 'Cosy bunk', 110], ['cushions', 'decor', 'Floor cushions', 24],
    ['cattree', 'decor', 'Climbing tower', 60], ['pumpkin', 'decor', 'Little pumpkin', 12],
    ['moonrug', 'decor', 'Round moon rug', 26], ['table', 'decor', 'Tea table', 30], ['trolley', 'decor', 'Snack trolley', 52], ['telescope', 'decor', 'Telescope', 64],
    ['frames', 'decor', 'Photo frames', 20], ['cork', 'decor', 'Cork board', 26], ['hangplant', 'decor', 'Hanging ivy', 28], ['pennant', 'decor', 'Pennant', 14], ['stars', 'decor', 'Paper stars', 34],
    ['library', 'place', 'Library car', 140], ['greenhouse', 'place', 'Greenhouse car', 170], ['sky', 'place', 'Sky lounge', 200],
    // Places
    ['golden', 'place', 'Golden Express', 0],
    ['night', 'place', PLACES.night.name, 0], ['sleeper', 'place', PLACES.sleeper.name, 60], ['dining', 'place', PLACES.dining.name, 90],
    ['snow', 'place', PLACES.snow.name, 110], ['blossom', 'place', PLACES.blossom.name, 120], ['city', 'place', PLACES.city.name, 150],
  ].map(([id, slot, name, cost]) => ({ id, slot, name, cost: Math.round(cost * 1.5), key: slot + ':' + id })); // prices raised: stamps should feel earned
  /* Shelves in shop order: label, where it shows up, and how many can be on at once. */
  const SHELVES = [['skin', 'Looks', 'Kapi\'s fur colour', 'one'], ['hat', 'Hats', 'On Kapi\'s head', 'one'], ['neck', 'Neckwear', 'Round Kapi\'s neck', 'one'],
    ['face', 'Glasses', 'On Kapi\'s face', 'one'], ['desk', 'Desk', 'On the table', 'many'], ['decor', 'Decor', 'On the walls and floor', 'many'], ['place', 'Places', 'The whole carriage and the view', 'one']];
  const BLURB = {
    'hat:cap': 'Every carriage needs a conductor.', 'hat:crown': 'For a week at the top of your Ranks board.', 'hat:grad': 'Dress for the exam you want.', 'hat:yuzu': 'A capybara classic.',
    'neck:watch': 'Keeps the timetable honest.', 'neck:lanyard': 'Your season ticket, always on you.', 'face:shades': 'For the sunny coast line.',
    'desk:train': 'Runs along the luggage rack.', 'desk:punch': 'Clip a ticket for every run.', 'desk:plush': 'A tiny Kapi for Kapi.', 'desk:lamp': 'Warm light over the table.',
    'decor:trolley': 'Tea and buns, all the way to the last stop.', 'decor:telescope': 'For the clear nights between stations.', 'decor:signal': 'Turns green while you study.', 'decor:map': 'Every line you are riding this term.', 'decor:clock': 'Shows the real time.', 'decor:lights': 'They twinkle at night.',
    'place:sleeper': 'Teal panels and a quiet hill line.', 'place:dining': 'White tablecloth, sea out the window.', 'place:snow': 'Pines, snow, and rain turns to snow.',
    'place:blossom': 'Pink trees all the way.', 'place:city': 'Lit towers on the night express. A duck lives here.', 'place:library': 'Green lamps and a cat who reads.', 'place:greenhouse': 'Plants everywhere and a frog.', 'place:sky': 'Pastel and bright, with a bunny.', 'place:sleeper': 'Teal panels. A sleepy cat lives here.', 'decor:fishtank': 'Two fish, always swimming.', 'decor:record': 'It spins while you study.', 'decor:stars': 'They twinkle all day.',
  };
  ITEMS.forEach(i => { if (i.slot === 'place' && PLACES[i.id] && PLACES[i.id].supporter) i.supporter = true; }); // thank-you carriages come from the Supporter Pass, never from stamps
  const FREE = ITEMS.filter(i => !i.cost && !i.supporter).map(i => i.key);
  const find = (key) => ITEMS.find(i => i.key === key) || null;

  /* Pip's old platform items become carriage things the student already owns. */
  const OLD = { bench: 'decor:rug', plant: 'decor:pothos', clock: 'decor:clock', lamp: 'desk:lamp', board: 'decor:poster', kiosk: 'desk:tea' };
  function migrate(S) {
    if (S.capy.hat === 'frog') S.capy.hat = null; // the frog hat left the shop
    S.owned = S.owned.filter(k => k !== 'hat:frog');
    if (S.capy.migrated) return;
    const mapped = S.owned.map(x => OLD[x] || x).filter(k => find(k));
    S.owned = [...new Set(FREE.concat(mapped))];
    S.capy.desk = S.capy.desk.length ? S.capy.desk : ['notebook'].concat(mapped.filter(k => k.startsWith('desk:')).map(k => k.split(':')[1]));
    S.capy.decor = S.capy.decor.length ? S.capy.decor : mapped.filter(k => k.startsWith('decor:')).map(k => k.split(':')[1]);
    S.capy.migrated = true;
  }

  /* ---------- Drawing ---------- */
  const P = (d, fill, extra) => '<path d="' + d + '" fill="' + fill + '" stroke="' + O + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"' + (extra || '') + '/>';

  // Kapi is drawn in js/kapi-art.js. Desk things sit on the table (top face y 248 to 266), Kapi at x 190.
  const DX = { coffee: -130, onigiri: -58, tea: -92, cactus: -84, books: -78 }; // where each thing sits along the table
  function deskSVG(have) {
    let g = '';
    const on = (id) => have.includes(id), at = (id, s) => '<g transform="translate(' + (DX[id] || 0) + ' 0)">' + s + '</g>';
    if (on('train')) g += '<g class="toyTrain">' + P('M300 230h34v14h-34z', '#c0392b') + P('M326 220h8v10h-8z', '#2b2b2b') + P('M338 233h30v11h-30z', '#2f5fa8') +
      '<path d="M304 234h8v5h-8zM342 236h7v4h-7zM354 236h7v4h-7z" fill="#ffe2a6"/><circle cx="306" cy="245" r="3" fill="' + O + '"/><circle cx="326" cy="245" r="3" fill="' + O + '"/><circle cx="344" cy="245" r="3" fill="' + O + '"/><circle cx="362" cy="245" r="3" fill="' + O + '"/></g>';
    if (on('laptop')) g += '<g class="laptop"><path d="M152 208h76l-12 48h-52z" fill="#cfe9ff" opacity="0" class="screenGlow"/>' + P('M146 262L234 262L230 254L150 254Z', '#b9bcc3') +
      P('M152 254L228 254L224 208L156 208Z', '#8f939b') + '<circle cx="190" cy="230" r="6" fill="#b9bcc3"/></g>';
    else if (on('notebook')) g += '<g class="notebook">' + P('M150 262L230 262L224 250L156 250Z', '#f4ead8') + '<path d="M190 262V250M162 258h20M198 258h20M164 254h16M200 254h16" stroke="#b9a58c" stroke-width="1.5"/>' +
      '<path class="page" d="M190 262L229 262L223.5 250L190 250Z" fill="#fbf3e2" stroke="' + O + '" stroke-width="1.5" stroke-linejoin="round"/></g>';
    if (on('onigiri')) g += at('onigiri', P('M362 262C358 262 359 256 372 241C385 256 386 262 382 262Z', '#fbfaf5') + '<rect x="366" y="253" width="12" height="9" fill="#24302a"/>');
    if (on('coffee')) g += at('coffee', P('M397 231L417 231L414 262L400 262Z', '#fbfaf5') + '<path d="M398.5 240L415.6 240L414.6 252L399.6 252Z" fill="#2f5fa8"/><circle cx="407" cy="246" r="3" fill="#e3a400"/>' +
      P('M395 224L419 224L419 231L395 231Z', '#fbfaf5') + '<g class="steam"><path d="M403 218c-4-6 4-8 0-14M411 220c-4-6 4-8 0-14" stroke="#fff4dd" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/></g>');
    if (on('tea')) g += at('tea', P('M436 250C436 238 464 238 464 250C464 262 436 262 436 250Z', '#6f9fb3') + P('M462 246L474 238L472 244L464 252Z', '#6f9fb3') + '<path d="M438 246C428 244 428 256 438 256" stroke="' + O + '" stroke-width="3" fill="none"/>' +
      '<circle cx="450" cy="237" r="3.5" fill="#e3a400" stroke="' + O + '" stroke-width="2"/><g class="steam"><path d="M474 232c-4-5 3-7 0-12" stroke="#fff4dd" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/></g>');
    if (on('cactus')) g += at('cactus', P('M476 250L492 250L490 262L478 262Z', '#c4643b') + P('M478 250C478 236 490 236 490 250Z', '#5c9a5a') + '<circle cx="484" cy="236" r="2.5" fill="#f4a6b8"/>');
    if (on('books')) g += at('books', P('M500 262L548 262L548 254L500 254Z', '#8b3a3a') + P('M503 254L545 254L545 246L503 246Z', '#2f5f7a') + P('M498 246L540 246L540 239L498 239Z', '#c9a227') + '<path d="M506 258h36M508 250h32" stroke="rgb(255 255 255 / .35)" stroke-width="1.5"/>');
    if (on('punch')) g += '<g>' + P('M478 260L512 252L514 258L480 264Z', '#b9bcc3') + P('M478 254L508 244L510 250L480 260Z', '#9aa0a8') + '<circle cx="482" cy="258" r="3" fill="' + O + '"/>' +
      '<path d="' + 'M492 262h18v-8h-18z' + '" fill="#f3e8d2" stroke="' + O + '" stroke-width="1.5" transform="rotate(8 501 258)"/></g>';
    if (on('lamp')) g += '<g><path d="M560 262L600 218L628 214L640 262Z" fill="#ffd98a" opacity=".16" class="lampGlow"/>' + '<ellipse cx="592" cy="260" rx="15" ry="4.5" fill="#c99a4b" stroke="' + O + '" stroke-width="2.5"/>' +
      '<path d="M592 258L584 228L604 210" stroke="' + O + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M592 258L584 228L604 210" stroke="#c99a4b" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      P('M594 206L616 198L628 214L602 220Z', '#2f6b4f') + '</g>';
    if (on('plush')) { const k = TL.kapiArt.kapi({ skin: 'classic' }, { fur: '#c79a6e', dark: '#9a7350' }); g += '<g transform="translate(536 247) scale(.2)">' + k.back + '</g>'; }
    return g;
  }

  function decorBack(have, pl) {
    let g = '';
    const on = (id) => have.includes(id);
    if (on('clock')) {
      const d = new Date(), h = (d.getHours() % 12 + d.getMinutes() / 60) * 30, m = d.getMinutes() * 6;
      g += '<g transform="translate(64 66)"><circle r="23" fill="#fbf4e6" stroke="' + O + '" stroke-width="4"/><circle r="17" fill="none" stroke="#d9c9ad" stroke-width="1.5" stroke-dasharray="1.5 7.4"/>' +
        '<path d="M0 0L0 -10" stroke="' + O + '" stroke-width="3" stroke-linecap="round" transform="rotate(' + h.toFixed(0) + ')"/><path d="M0 0L0 -15" stroke="' + O + '" stroke-width="2" stroke-linecap="round" transform="rotate(' + m + ')"/><circle r="2" fill="#c0392b"/></g>';
    }
    if (on('poster')) g += '<g><rect x="112" y="40" width="88" height="62" rx="3" fill="#f3e8d2" stroke="' + O + '" stroke-width="3"/>' +
      '<path d="M122 88h20l14-22h34" stroke="#d8372b" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M122 66h68" stroke="#1d6fd6" stroke-width="3.5" stroke-linecap="round"/>' +
      '<circle cx="156" cy="66" r="4" fill="#fff" stroke="' + O + '" stroke-width="2"/><circle cx="190" cy="66" r="4" fill="#fff" stroke="' + O + '" stroke-width="2"/><path d="M122 52h30" stroke="#9c8a70" stroke-width="3" stroke-linecap="round"/></g>';
    if (on('luggage')) g += '<g>' + P('M60 4L134 4L134 26L60 26Z', '#f2c14e') + '<path d="M84 4C84 -6 110 -6 110 4" stroke="' + O + '" stroke-width="3" fill="none"/><path d="M70 4V26M124 4V26" stroke="#c99a22" stroke-width="3"/>' +
      P('M146 10L196 10L194 26L148 26Z', '#8b5a2b') + '<path d="M150 16h42" stroke="#6b4420" stroke-width="2"/></g>';
    if (on('bunting')) { let b = '<path d="M20 31Q125 46 230 31" stroke="#3b2618" stroke-width="1.5" fill="none"/>'; const cs = ['#e0662e', '#f2c14e', '#4f8a5b', '#3a6ea5', '#c22f78'];
      for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, x = 20 + 210 * t, y = 31 + 30 * t * (1 - t) * 1; b += '<path d="M' + (x - 8).toFixed(1) + ' ' + y.toFixed(1) + 'L' + (x + 8).toFixed(1) + ' ' + y.toFixed(1) + 'L' + x.toFixed(1) + ' ' + (y + 15).toFixed(1) + 'Z" fill="' + cs[i % 5] + '"/>'; }
      g += '<g>' + b + '</g>'; }
    if (on('pothos')) g += '<g><path d="M216 30C214 60 220 86 212 112M222 30C230 52 226 70 234 90" stroke="#3f6b3a" stroke-width="2" fill="none"/>' +
      [[214, 48], [218, 70], [211, 96], [213, 112], [228, 50], [230, 72], [234, 90]].map(([x, y], i) => '<ellipse cx="' + x + '" cy="' + y + '" rx="6" ry="4" transform="rotate(' + (i % 2 ? 30 : -30) + ' ' + x + ' ' + y + ')" fill="' + (i % 2 ? '#6aa35a' : '#4f8a45') + '"/>').join('') +
      P('M206 20L232 20L229 32L209 32Z', '#c4643b') + '</g>';
    if (on('lantern')) g += '<g><path d="M236 0V40" stroke="#2b2b2b" stroke-width="1.5"/><circle cx="236" cy="62" r="20" fill="#ffc768" opacity=".18" class="lampGlow"/>' + P('M226 44L246 44L248 78L224 78Z', '#3b2618') +
      '<rect x="229" y="49" width="14" height="24" rx="2" fill="#ffd27a"/><path d="M222 44h28M222 78h28" stroke="' + O + '" stroke-width="3" stroke-linecap="round"/></g>';
    if (on('signal')) g += '<g><rect x="24" y="150" width="6" height="128" fill="#2b2b2b"/>' + P('M12 112h30v44h-30z', '#1d1d22') +
      '<circle cx="27" cy="124" r="7" fill="#5a1a14"/><circle cx="27" cy="144" r="7" fill="#143a22"/><circle class="sigRed" cx="27" cy="124" r="6" fill="#ff5a3c"/><circle class="sigGreen" cx="27" cy="144" r="6" fill="#4ee07a"/></g>';
    if (on('map')) g += '<g>' + P('M48 190h46v66h-46z', '#f3e8d2') + '<path d="M54 248l10-16h10l8-14h8M54 206h34" stroke="#d8372b" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M54 232h34" stroke="#178a52" stroke-width="3" stroke-linecap="round"/><circle cx="74" cy="232" r="3.5" fill="#fff" stroke="' + O + '" stroke-width="1.8"/></g>';
    return g;
  }
  function decorFront(have, pl) {
    let g = '';
    const on = (id) => have.includes(id);
    if (on('curtains')) {
      const c = pl.curtain;
      g += '<g>' + P('M244 22C258 22 266 24 274 22C268 70 262 120 268 150C264 190 256 230 262 252L246 252C242 200 250 150 246 120C244 80 240 50 244 22Z', c) +
        '<path d="M254 40C256 90 252 140 254 240M264 40C260 90 262 130 258 150" stroke="rgb(0 0 0 / .22)" stroke-width="2" fill="none"/>' +
        P('M624 22C610 22 602 24 594 22C600 70 606 120 600 150C604 190 612 230 606 252L622 252C626 200 618 150 622 120C624 80 628 50 624 22Z', c) +
        '<path d="M614 40C612 90 616 140 614 240M604 40C608 90 606 130 610 150" stroke="rgb(0 0 0 / .22)" stroke-width="2" fill="none"/>' +
        '<rect x="246" y="146" width="26" height="7" rx="3" fill="#c99a4b" stroke="' + O + '" stroke-width="2"/><rect x="596" y="146" width="26" height="7" rx="3" fill="#c99a4b" stroke="' + O + '" stroke-width="2"/>' +
        '<rect x="236" y="14" width="398" height="8" rx="4" fill="#c99a4b" stroke="' + O + '" stroke-width="2.5"/></g>';
    }
    if (on('lights')) {
      let b = '<path d="M8 12Q320 54 632 12" stroke="#2b2118" stroke-width="1.5" fill="none"/>';
      const cs = ['#ffd27a', '#ffb06a', '#fff1c9'];
      for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16, x = 8 + 624 * t, y = 12 + 84 * t * (1 - t);
        b += '<circle class="bulb" style="animation-delay:' + (-(i * 0.37) % 3).toFixed(2) + 's" cx="' + x.toFixed(1) + '" cy="' + (y + 4).toFixed(1) + '" r="3.6" fill="' + cs[i % 3] + '"/>'; }
      g += '<g class="lights">' + b + '</g>';
    }
    if (on('rug')) g += '<g><ellipse cx="300" cy="372" rx="170" ry="15" fill="#8e2f2b"/><ellipse cx="300" cy="372" rx="150" ry="10" fill="none" stroke="#e0b35a" stroke-width="3" stroke-dasharray="10 8"/></g>';
    return g;
  }

  let uid = 0;
  /* The full carriage. look: TL.S.capy-like {skin,hat,neck,face,place,desk,decor}. */
  function interior(look) {
    const pl = PLACES[look.place] || PLACES.night, id = 'c' + (++uid);
    const desk = look.desk || [], k = TL.kapiArt.kapi(look, SKINS[look.skin] || SKINS.classic, { pencil: desk.includes('notebook') && !desk.includes('laptop') });
    const hole = 'M262 80Q262 34 308 34L560 34Q606 34 606 80L606 202Q606 248 560 248L308 248Q262 248 262 202Z';
    let panels = '';
    for (let x = 16; x < 640; x += 68) panels += '<path d="M' + x + ' 290V348" stroke="' + pl.wall2 + '" stroke-width="3"/>';
    return '<svg class="cIn" viewBox="0 0 640 400" aria-hidden="true">' +
      '<defs><pattern id="' + id + 'm" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="' + pl.seatA + '"/>' +
      '<path d="M11 3l8 8-8 8-8-8z" fill="none" stroke="' + pl.seatB + '" stroke-width="2" opacity=".55"/><circle cx="11" cy="11" r="1.8" fill="' + pl.seatB + '" opacity=".7"/></pattern>' +
      '<clipPath id="' + id + 'h"><path d="' + hole + '"/></clipPath>' +
      '<linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".35" stop-color="#000" stop-opacity="0"/></linearGradient></defs>' +
      // glass: faint reflection streaks
      '<g clip-path="url(#' + id + 'h)"><path d="M300 248L420 34L452 34L332 248Z" fill="#fff" opacity=".05"/><path d="M470 248L560 34L574 34L484 248Z" fill="#fff" opacity=".04"/></g>' +
      // wall with the window cut out, ceiling shade, wainscot, floor
      '<path fill-rule="evenodd" fill="' + pl.wall + '" d="M0 0H640V400H0Z ' + hole + '"/><rect width="640" height="400" fill="url(#' + id + 'w)"/>' +
      '<rect x="0" y="282" width="640" height="70" fill="' + pl.wall2 + '"/>' + panels +
      '<rect x="0" y="348" width="640" height="52" fill="' + pl.floor + '"/><path d="M0 349H640" stroke="rgb(0 0 0 / .35)" stroke-width="2"/>' +
      // window frame, rivets, sill, latch
      '<path d="' + hole + '" fill="none" stroke="' + pl.frame + '" stroke-width="14"/><path d="' + hole + '" fill="none" stroke="#c99a4b" stroke-width="2" opacity=".75"/>' +
      [[276, 60], [592, 60], [276, 224], [592, 224], [434, 27]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.2" fill="#c99a4b"/>').join('') +
      '<rect x="252" y="242" width="364" height="10" rx="3" fill="' + pl.frame + '"/><rect x="424" y="236" width="20" height="7" rx="2" fill="#c99a4b" stroke="' + O + '" stroke-width="1.5"/>' +
      // luggage rack
      '<path d="M14 28H232M14 36H232" stroke="#c99a4b" stroke-width="3" stroke-linecap="round"/><path d="M30 28V44M120 28V44M216 28V44" stroke="#c99a4b" stroke-width="2.5"/>' +
      decorBack(look.decor || [], pl) +
      // the bench Kapi sits on: high back, base under the table
      '<path d="M100 266L100 138C100 116 116 106 138 106L240 106C262 106 274 116 274 138L274 266Z" fill="url(#' + id + 'm)" stroke="' + O + '" stroke-width="3"/>' +
      '<path d="M112 118h150" stroke="rgb(0 0 0 / .25)" stroke-width="3"/>' +
      '<g transform="translate(190 300)">' + k.back + '</g>' +
      '<rect x="100" y="266" width="174" height="82" fill="#1a120d"/>' + // bench under the table hides Kapi's lap
      // table
      '<path d="M140 248L640 248L640 266L124 266Z" fill="' + pl.table + '" stroke="' + O + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<rect x="120" y="265" width="526" height="12" rx="2" fill="' + pl.edge + '" stroke="' + O + '" stroke-width="2.5"/><rect x="556" y="276" width="14" height="74" fill="' + pl.edge + '" stroke="' + O + '" stroke-width="2.5"/>' +
      '<rect x="400" y="252" width="30" height="9" rx="1.5" fill="#f3e8d2" transform="rotate(-8 415 256)" stroke="' + O + '" stroke-width="1.5"/>' +
      deskSVG(desk) +
      '<g transform="translate(190 300)">' + k.front + '</g>' +
      '<g class="zzz" font-family="Corben, Georgia, serif" font-weight="700" fill="#fff4dd"><text x="252" y="150" font-size="22">z</text><text x="266" y="130" font-size="17">z</text><text x="278" y="114" font-size="13">z</text></g>' +
      decorFront(look.decor || [], pl) +
      '</svg>';
  }

  /* A small portrait for the shop, the ranks board and the coach: head and shoulders. */
  function avatar(look, cls) {
    const k = TL.kapiArt.kapi(Object.assign({ skin: 'classic' }, look), SKINS[(look && look.skin)] || SKINS.classic, {});
    return '<svg class="' + (cls || 'avatar') + '" viewBox="-82 -150 164 164" aria-hidden="true">' + k.back + '</svg>';
  }

  /* ---------- Scene (persistent) ---------- */
  /* The student's own colours for a carriage: { f: floor, p: floor pattern, w: walls, o: outside }, all 0 when untouched. */
  const styleOf = (place) => { const c = TL.S && TL.S.capy && TL.S.capy.cars && TL.S.capy.cars[place]; return (c && c.style) || {}; };
  const sig = (look) => [JSON.stringify(styleOf(look.place)), look.skin, look.hat, look.neck, look.face, look.place, (look.desk || []).join(','), (look.decor || []).join(','), JSON.stringify(look.tints || {}), look.decorating ? 'deco' : ''].join('|');
  function drops() {
    let d = ''; let s = 5;
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 14; i++) d += '<i style="left:' + (r() * 96 + 2).toFixed(1) + '%;top:' + (r() * 40).toFixed(1) + '%;animation-delay:' + (-r() * 9).toFixed(2) + 's;animation-duration:' + (6 + r() * 6).toFixed(1) + 's"></i>';
    return d;
  }
  /* Builds or updates the carriage in host. state: study | idle | held. */
  /* Each carriage keeps its own decor and layout. look.decor mirrors the active carriage. */
  function car(S, place) {
    const cars = S.capy.cars;
    if (!cars[place]) cars[place] = { decor: place === S.capy.place ? S.capy.decor.slice() : [], layout: {} };
    return cars[place];
  }
  function switchCar(S, place) {
    if (place === S.capy.place) return;
    car(S, S.capy.place).decor = S.capy.decor.slice();
    const next = car(S, place); // made while the old carriage is still current, so it starts empty
    S.capy.place = place;
    S.capy.decor = next.decor.slice();
  }
  /* Putting a decor item in this carriage takes it out of any other carriage. */
  function syncDecor(S) {
    const here = S.capy.place;
    car(S, here).decor = S.capy.decor.slice();
    Object.keys(S.capy.cars).forEach(p => { if (p !== here) S.capy.cars[p].decor = S.capy.cars[p].decor.filter(k => !S.capy.decor.includes(k)); });
  }

  /* Builds or updates the carriage room in host. state: study | idle | held. */
  /* A carriage scrolled out of view stops all its little animations (lights, rain, breathing): no work nobody sees. */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach(e => {
    e.target.classList.toggle('asleep', !e.isIntersecting);
  }), { rootMargin: '80px' }) : null;
  function sleepOffscreen(el) { if (io && el) io.observe(el); }
  TL.sleepOffscreen = sleepOffscreen;
  /* Coming back to a page: wake its scenes, then let the observer look again with fresh eyes. A scene that was
     hidden with its page could stay marked asleep (its animations and window view paused) after the page came back. */
  TL.wakeScenes = (root) => (root || document).querySelectorAll('.carriage').forEach(c => {
    c.classList.remove('asleep');
    if (io) { io.unobserve(c); io.observe(c); }
  });
  /* Crossing a daily tier mid-run: a short burst and a note, once per tier per day. */
  function celebrateTier(sc, tier) {
    const key = 'termline.tier.' + new Date().toDateString();
    let got = 0; try { got = +localStorage.getItem(key) || 0; } catch (e) { /* storage blocked */ }
    if (tier <= got) return;
    try { localStorage.setItem(key, tier); } catch (e) { /* storage blocked */ }
    const t = TL.studyScene.TIERS[tier - 1]; if (t && TL.toast) TL.toast(t[2]);
    if (TL.fx && TL.fx.burst) TL.fx.burst(sc, 28);
  }
  function mount(host, look, state, moving, progress, weather, layout) {
    // studying or at a signal: the close study scene (the animal at its desk, its own view); otherwise the carriage
    const focus = state !== 'idle' && !!TL.studyScene && !look.decorating;
    const tier = focus ? TL.studyScene.tierOf(TL.studyScene.minutesNow()) : 0;
    const day = getComputedStyle(document.documentElement).colorScheme === 'light', at = TL.study && TL.totalKm ? TL.study.journeyAt(TL.totalKm()).here.name : '';
    const s = sig(look) + '|' + state + '|' + (focus ? '' : (day ? 'day' : 'night') + at + '|') + JSON.stringify(layout || {}) + '|' + (focus ? 'f' + tier + (TL.lite ? 'L' : '') : '');
    let sc = host.querySelector('.carriage');
    if (!sc) { host.insertAdjacentHTML('afterbegin', '<div class="carriage iso" role="img"></div>'); sc = host.querySelector('.carriage'); sleepOffscreen(sc); }
    if (sc.dataset.sig !== s) {
      if (focus) {
        const sp = (TL.iso.RESIDENT || {})[look.place] || 'capy';
        sc.innerHTML = TL.studyScene.html(sp === 'capy' ? look : Object.assign({}, look, { species: sp }), state, TL.studyScene.minutesNow());
        if (sc.dataset.tier && +sc.dataset.tier < tier) celebrateTier(sc, tier); // a new tier reached while studying
        sc.dataset.tier = tier;
      } else sc.innerHTML = TL.iso.backdrop(look.place, { day, station: at }) + TL.iso.room({ place: look.place, decor: look.decor || [], layout: layout || {} }, look, state);
      sc.classList.toggle('focusView', focus);
      sc.dataset.sig = s; sc.dataset.wx = ''; // a rebuilt room needs its weather badge again
      if (TL.kapiWalk) TL.kapiWalk.start(sc.querySelector('svg.isoRoom') || sc.querySelector('svg'));
    }
    sc.classList.toggle('moving', !!moving);
    TL.windowScene.setPhase(sc, moving ? progress : day ? 'day' : 0.12); // waiting: dusk outside in the dark theme, morning in the light one
    sc.classList.remove('st-study', 'st-idle', 'st-held');
    sc.classList.add('st-' + state);
    if (sc.dataset.wx !== weather) { // a small badge says when the weather changes, so the change is never missed
      sc.dataset.wx = weather; const old = sc.querySelector('.wxBadge'); if (old) old.remove();
      if (weather === 'rain' || weather === 'snow') sc.insertAdjacentHTML('beforeend', '<span class="wxBadge">' + (weather === 'rain' ? 'Raining' : 'Snowing') + '</span>');
    }
    sc.setAttribute('aria-label', 'Kapi the capybara ' + (state === 'study' ? 'is studying at the desk' : state === 'held' ? 'has dozed off. The train is waiting at a signal' : 'is relaxing in the carriage') +
      (weather === 'rain' ? '. It is raining' : weather === 'snow' ? '. It is snowing' : ''));
    return sc;
  }

  /* ---------- Carriage sounds (synthesised, no files) ---------- */
  let ac = null, nodes = null;
  function noiseBuffer(ctx, brown) {
    const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  function sound(on, opts) {
    if (!on) { if (nodes) { nodes.stop(); nodes = null; } return; }
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume();
    if (!nodes) {
      const out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      const rain = ac.createBufferSource(); rain.buffer = noiseBuffer(ac, false); rain.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 2400;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
      const rg = ac.createGain(); rg.gain.value = 0; rain.connect(bp).connect(hp).connect(rg).connect(out); rain.start();
      const rum = ac.createBufferSource(); rum.buffer = noiseBuffer(ac, true); rum.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const mg = ac.createGain(); mg.gain.value = 0; rum.connect(lp).connect(mg).connect(out); rum.start();
      // the carriage body: a low boom from the floor that sways slowly, like a car rocking on its springs
      const body = ac.createBufferSource(); body.buffer = noiseBuffer(ac, true); body.loop = true;
      const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 320; bf.Q.value = 0.8;
      const bg = ac.createGain(); bg.gain.value = 0; body.connect(bf).connect(bg).connect(mg); body.start();
      const sway = ac.createOscillator(), sg = ac.createGain(); sway.frequency.value = 0.35; sg.gain.value = 0.05; sway.connect(sg).connect(bg.gain); sway.start();
      bg.gain.value = 0.12;
      // the rail joints: "clickety-clack". Each joint is hit by the front and back wheels of one bogie (da-dum),
      // then by the next bogie a little later (da-dum): a metal tick through a narrow filter over a soft low thump
      const white = noiseBuffer(ac, false);
      function hit(t, loud) {
        const n = ac.createBufferSource(); n.buffer = white;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 300; f.Q.value = 6;
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + 0.09);
        const o = ac.createOscillator(), og = ac.createGain();
        o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
        og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.09 * loud, t + 0.008); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(og).connect(out); o.start(t); o.stop(t + 0.16);
      }
      const timer = setInterval(() => {
        if (!nodes || !nodes.moving) return;
        const t = ac.currentTime + 0.05;
        [[0, 1], [0.12, 0.8], [0.62, 0.9], [0.74, 0.7]].forEach(([dt, l]) => hit(t + dt + Math.random() * 0.01, l));
      }, 1600);
      nodes = { rg, mg, moving: false, stop() { clearInterval(timer); try { rain.stop(); rum.stop(); body.stop(); sway.stop(); } catch (e) { /* already stopped */ } out.disconnect(); } };
    }
    const t = ac.currentTime;
    nodes.moving = !!opts.moving;
    nodes.rg.gain.setTargetAtTime(opts.rain ? 0.12 : 0, t, 0.6);
    nodes.mg.gain.setTargetAtTime(opts.moving ? 0.28 : 0.06, t, 1.2); // calm: a soft rumble, never loud
  }

  /* Shop thumbnails: wearables on a portrait, desk and decor cropped from the carriage, places as a small carriage. */
  const BOX = {
    notebook: [144, 236, 92, 34], coffee: [384, 196, 48, 70], laptop: [140, 200, 100, 66], tea: [424, 224, 58, 42], books: [492, 232, 64, 34], lamp: [550, 190, 92, 76],
    cactus: [466, 228, 34, 38], onigiri: [352, 234, 40, 32], plush: [512, 206, 48, 44], clock: [36, 38, 56, 56], poster: [104, 32, 104, 78], luggage: [52, -12, 152, 44],
    punch: [472, 238, 46, 30], train: [294, 214, 80, 38], signal: [6, 104, 42, 178], map: [42, 184, 58, 78],
    bunting: [14, 24, 224, 44], pothos: [198, 12, 46, 108], lantern: [210, -2, 52, 88], curtains: [230, 6, 412, 252], lights: [0, 4, 640, 66], rug: [118, 348, 364, 42],
  };
  function thumb(item, cur) {
    const base = { skin: cur.skin, hat: null, neck: null, face: null };
    if (['skin', 'hat', 'neck', 'face'].includes(item.slot)) { base[item.slot] = item.id; return avatar(base, 'thumbSvg'); }
    if (item.slot === 'decor' && TL.iso.FLOOR[item.id]) return TL.iso.thumb('floor', item.id); // furniture, drawn the way it stands in the room
    if (item.slot === 'place') return TL.iso.room({ place: item.id, decor: ['rug', 'lantern'], layout: {} }, { skin: cur.skin, desk: ['notebook'] }, 'idle').replace('class="isoRoom"', 'class="thumbSvg place"');
    if (false) {
      const v = { hills: ['#3a2f4a', '#e89a5c', '#1b1a20'], snow: ['#4a5d7a', '#f6d29a', '#e6ebf1'], coast: ['#3a2f4a', '#f0a86a', '#1d2b45'], blossom: ['#4b3550', '#f2b4a0', '#d98aa3'], city: ['#0d1424', '#3a3346', '#161a2a'] }[PLACES[item.id].scenery];
      const view = '<linearGradient id="tv' + item.id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + v[0] + '"/><stop offset="1" stop-color="' + v[1] + '"/></linearGradient>' +
        '</defs><rect x="262" y="34" width="344" height="214" fill="url(#tv' + item.id + ')"/><path d="M262 248V196Q330 170 400 190T520 178T606 192V248Z" fill="' + v[2] + '"/>';
      return interior({ skin: cur.skin, place: item.id, desk: ['notebook'], decor: [] }).replace('class="cIn"', 'class="thumbSvg place"').replace('</defs>', view);
    }
    if (item.slot === 'desk' || TL.iso.WALL_ITEMS[item.id]) return TL.iso.thumb(item.slot === 'desk' ? 'desk' : 'wall', item.id, PLACES[cur.place] || PLACES.night);
    const b = (BOX[item.id] || [0, 0, 640, 400]).slice(), pl = PLACES[cur.place] || PLACES.night;
    b[0] += DX[item.id] || 0; // things that sit further along the table
    const inner = item.slot === 'desk' ? '<rect x="0" y="248" width="640" height="30" fill="' + pl.table + '"/>' + deskSVG([item.id]) : decorBack([item.id], pl) + decorFront([item.id], pl);
    return '<svg class="thumbSvg" viewBox="' + b.join(' ') + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + inner + '</svg>';
  }

  /* A happy hop and a few sparkles: the moment Kapi gets something new. */
  function celebrate(host) {
    const sc = host && host.querySelector('.carriage'); if (!sc) return;
    if (TL.fx) TL.fx.burst(sc.querySelector('.isoKapi') || sc, 18);
    sc.classList.remove('happy'); void sc.offsetWidth; sc.classList.add('happy');
    clearTimeout(sc._hop); sc._hop = setTimeout(() => sc.classList.remove('happy'), 1100);
  }

  /* Shows the student where a new thing went: scrolls the carriage into view and drops the thing in place. */
  function spotlight(host, item) {
    const sc = host && host.querySelector('.carriage'); if (!sc || !item) return;
    const sel = item.slot === 'decor' ? '[data-thing="' + item.id + '"]' : item.slot === 'desk' ? '.desk' : item.slot === 'place' ? 'svg' : '.isoKapi .kHop';
    const t = sc.querySelector(sel);
    const r = sc.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) sc.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    if (!t) return;
    t.classList.remove('landed'); void sc.offsetWidth; t.classList.add('landed');
    setTimeout(() => t.classList.remove('landed'), 1600);
  }

  TL.capy = { spotlight, SKINS, PLACES, ITEMS, SHELVES, BLURB, FREE, find, migrate, interior, avatar, mount, sound, sig, thumb, celebrate, car, switchCar, syncDecor, styleOf };
})(window.TL = window.TL || {});
