/* Shop: the dining car kiosk. Spend stamps on Kapi and the carriage.
   Left: Kapi live, with what Kapi has on. Right: Shop (buy) or My things (put on, take off),
   one shelf at a time, each shelf saying where its things go. Anything can be tried on first. */
(function (TL) {
  const esc = TL.esc;
  let shelf = 'hat', tab = 'shop', trying = null, affordOnly = false, editing = false, lastShelf = '';

  // owned by stamps, or given by the Supporter Pass (worked out live, never saved into study data)
  const owns = (key) => TL.S.owned.includes(key) || !!(TL.supporter && TL.supporter.owns(key));
  const forSale = (it) => !it.supporter || owns(it.key); // the shop never advertises the pass: unowned thank-you items stay hidden
  const isOn = (it) => {
    const c = TL.S.capy;
    if (it.slot === 'desk' || it.slot === 'decor') return c[it.slot].includes(it.id);
    return c[it.slot] === it.id;
  };
  function lookWith(key) {
    const c = TL.S.capy, look = { skin: c.skin, hat: c.hat, neck: c.neck, face: c.face, place: c.place, desk: c.desk.slice(), decor: c.decor.slice(), tints: c.tints || {} };
    const it = key && TL.capy.find(key); if (!it) return look;
    if (it.slot === 'desk' || it.slot === 'decor') { if (!look[it.slot].includes(it.id)) look[it.slot].push(it.id); }
    else look[it.slot] = it.id;
    return look;
  }
  function equip(it, on) {
    const c = TL.S.capy;
    if (it.slot === 'decor' && on && !c.decor.includes(it.id)) { // only if a fitting spot is free; never push something else out
      const spots = TL.iso.arrange({ decor: c.decor.concat(it.id), layout: TL.capy.car(TL.S, c.place).layout });
      if (!spots[it.id]) { TL.toast('Every spot for ' + it.name + ' is full. Press Decorate and tap a spot to swap'); return false; }
    }
    if (it.slot === 'desk' || it.slot === 'decor') c[it.slot] = on ? [...new Set(c[it.slot].concat(it.id))] : c[it.slot].filter(x => x !== it.id);
    else if (it.slot === 'place') { if (on) TL.capy.switchCar(TL.S, it.id); }
    else if (it.slot === 'skin') { if (on) c.skin = it.id; }
    else c[it.slot] = on ? it.id : null;
    if (it.slot === 'decor') TL.capy.syncDecor(TL.S);
  }

  /* Your train: the engine, then one carriage for every place you own. Tap one to go inside. */
  function trainHTML() {
    const cars = TL.capy.ITEMS.filter(i => i.slot === 'place' && owns(i.key));
    const car = (it, i) => {
      const on = TL.S.capy.place === it.id, liv = TL.iso.LIVERY[it.id] || '#7a2e2a', pl = TL.capy.PLACES[it.id];
      return '<button class="car' + (on ? ' on' : '') + '" data-car="' + esc(it.id) + '" aria-pressed="' + on + '" aria-label="' + esc(pl.name) + (on ? ', you are here' : '') + '">' +
        '<svg viewBox="0 0 120 54" aria-hidden="true"><rect x="2" y="6" width="116" height="34" rx="7" fill="' + liv + '" stroke="#1a120d" stroke-width="2"/>' +
        '<rect x="2" y="30" width="116" height="3" fill="#f2c14e"/>' + [12, 40, 68, 96].map(x => '<rect x="' + x + '" y="12" width="16" height="13" rx="3" fill="' + (on ? '#ffd98a' : '#3a3346') + '" stroke="#1a120d" stroke-width="1.4"/>').join('') +
        '<circle cx="24" cy="44" r="7" fill="#1a120d"/><circle cx="96" cy="44" r="7" fill="#1a120d"/><circle cx="24" cy="44" r="2" fill="#c99a4b"/><circle cx="96" cy="44" r="2" fill="#c99a4b"/></svg>' +
        '<span>' + esc(pl.name) + '</span></button>';
    };
    return '<div class="trainBar"><div class="trainScroll"><span class="engine" aria-hidden="true">' + '<svg viewBox="0 0 112 62"><g stroke="#1a120d" stroke-width="2" stroke-linejoin="round"><path d="M20 22h52q10 0 10 12v10H20z" fill="#3a5a6e"/><path d="M4 6h26v38H4z" fill="#7a2e2a"/><path d="M1 2h32v6H1z" fill="#c99a4b"/><rect x="10" y="13" width="14" height="12" rx="2" fill="#ffd98a"/><path d="M62 22l-3 -15h14l-3 15z" fill="#2a2320"/><path d="M42 22q0 -8 6 -8t6 8z" fill="#c99a4b"/><path d="M82 44l16 6H4v-6z" fill="#c0443a"/></g><circle cx="81" cy="32" r="4.500" fill="#ffe7ad" stroke="#1a120d" stroke-width="1.6"/><path d="M20 34h60" stroke="#f2c14e" stroke-width="2.4"/>' + [[16, 9], [44, 7], [66, 7]].map(([x, r]) => '<circle cx="' + x + '" cy="' + (60 - r) + '" r="' + r + '" fill="#1a120d"/><circle cx="' + x + '" cy="' + (60 - r) + '" r="2.2" fill="#c99a4b"/>').join('') + '</svg></span>' +
      cars.map(car).join('') + '<button class="car add" data-addcar="1"><span class="plus">' + TL.icon('plus') + '</span><span>Add a carriage</span></button></div></div>';
  }
  const shelfOf = (k) => TL.capy.SHELVES.find(s => s[0] === k);
  const stampIcon = '<svg class="stampIco" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12v2.2a1.8 1.8 0 0 0 0 3.6V12H2V9.8a1.8 1.8 0 0 0 0-3.6z" fill="currentColor"/></svg>';

  function cardHTML(it) {
    const own = owns(it.key), on = own && isOn(it), short = TL.S.stamps < it.cost, single = it.slot === 'skin' || it.slot === 'place';
    let btn;
    if (!own && it.supporter) btn = '<a class="btn sm" href="#log">Supporter thank-you</a>';
    else if (!own) btn = '<button class="sm ' + (short ? '' : 'sig') + '" data-buy="' + esc(it.key) + '"' + (short ? ' disabled' : '') + '>' + (short ? (it.cost - TL.S.stamps) + ' more' : 'Buy') + '</button>';
    else if (single) btn = on ? '<span class="inUse">' + TL.icon('check') + 'In use</span>' : '<button class="sm" data-eq="' + esc(it.key) + '">Use</button>';
    else btn = '<button class="sm' + (on ? ' pri' : '') + '" data-eq="' + esc(it.key) + '" aria-pressed="' + on + '">' + (on ? 'Take off' : 'Put on') + '</button>';
    const blurb = TL.capy.BLURB[it.key];
    return '<div class="item' + (trying === it.key ? ' trying' : '') + (on ? ' on' : '') + '">' +
      '<button class="thumb" data-try="' + esc(it.key) + '" aria-label="' + (own ? 'Show ' : 'Try on ') + esc(it.name) + '">' + TL.capy.thumb(it, TL.S.capy) +
      (own ? '' : it.supporter ? '<span class="price sup">★ Supporter</span>' : '<span class="price">' + stampIcon + (it.cost || 'Free') + '</span>') + (on ? '<span class="onTag">On</span>' : '') + '</button>' +
      '<div class="itemFoot"><span><b>' + esc(it.name) + '</b>' + (blurb ? '<small>' + esc(blurb) + '</small>' : '') + '</span>' + btn + '</div></div>';
  }

  function wearingHTML() {
    const c = TL.S.capy, chips = [];
    [['skin', c.skin], ['hat', c.hat], ['neck', c.neck], ['face', c.face], ['place', c.place]].forEach(([slot, id]) => {
      if (!id) return;
      const it = TL.capy.find(slot + ':' + id); if (!it) return;
      chips.push('<span class="wear">' + esc(it.name) + (slot === 'skin' || slot === 'place' ? '' : '<button class="x" data-off="' + esc(it.key) + '" aria-label="Take off ' + esc(it.name) + '">' + TL.icon('x') + '</button>') + '</span>');
    });
    const things = c.desk.length + c.decor.length;
    if (things) chips.push('<span class="wear mut">' + things + ' thing' + (things > 1 ? 's' : '') + ' in the carriage</span>');
    return '<div class="wearing"><span class="xs mut">Kapi has on</span>' + chips.join('') + '</div>';
  }

  /* Paint: the carriage's own floor, walls and outside. Free, one set for each carriage. */
  function paintHTML() {
    const st = TL.capy.styleOf(TL.S.capy.place), P = TL.iso.PAINT, N = TL.iso.PAINT_NAMES, pl = TL.capy.PLACES[TL.S.capy.place] || TL.capy.PLACES.night;
    const came = { floor: TL.kapiArt.mix(pl.table, pl.floor, .4), wall: pl.wall, outside: TL.iso.LIVERY[TL.S.capy.place] || '#7a2e2a' };
    const row = (kind, k, label) => '<div class="paintRow"><span id="pt-' + k + '">' + label + '</span><div class="swatches" role="group" aria-labelledby="pt-' + k + '">' + P[kind].map((c, i) => '<button class="swatch' + (i ? '' : ' came') + '" data-paint="' + k + '" data-v="' + i + '" style="--c:' + (c || came[kind]) + '" aria-pressed="' + ((st[k] || 0) === i) + '" aria-label="' + N[kind][i] + '" title="' + N[kind][i] + '"></button>').join('') + '</div></div>';
    return '<section class="paint" aria-label="Colours"><div class="paintTop"><h2>Colours</h2>' + (st.f || st.p || st.w || st.o ? '<button class="linkBtn" id="paintBack">Back to how it came</button>' : '') + '</div>' + row('floor', 'f', 'Floor') +
      '<div class="paintRow"><span id="pt-p">Floor pattern</span><div class="seg" role="group" aria-labelledby="pt-p">' + TL.iso.PATTERNS.map((n, i) => '<button data-paint="p" data-v="' + i + '" aria-pressed="' + ((st.p || 0) === i) + '">' + n + '</button>').join('') + '</div></div>' + row('wall', 'w', 'Walls') + row('outside', 'o', 'Outside') + '</section>';
  }
  function paint(k, v) {
    const car = TL.capy.car(TL.S, TL.S.capy.place), st = k ? Object.assign({ f: 0, p: 0, w: 0, o: 0 }, car.style, { [k]: v }) : null;
    if (st && (st.f || st.p || st.w || st.o)) car.style = st; else delete car.style; TL.save();
  }

  /* All owned carriages side by side, each with its resident animal wandering about. */
  function wholeTrain(el, look) {
    const host = el.querySelector('#wtScroll'); if (!host) return;
    const S = TL.S, places = TL.capy.ITEMS.filter(i => i.slot === 'place' && owns(i.key)).map(i => i.id);
    const sig = places.join(',') + '|' + S.capy.place + '|' + JSON.stringify(S.capy.cars) + '|' + S.capy.decor.join(',') + '|' + TL.capy.sig(look);
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    const who = (p) => (TL.kapiArt.SPECIES[TL.iso.RESIDENT[p] || 'capy'] || {}).name || 'Capybara';
    host.innerHTML = places.map((p, i) => {
      const car = TL.capy.car(S, p), here = p === S.capy.place;
      return (i ? '<span class="coupler" aria-hidden="true"></span>' : '') + '<button class="wtCar' + (here ? ' here' : '') + '" data-car="' + esc(p) + '" aria-label="' + esc(TL.capy.PLACES[p].name) + (here ? ', you are here' : '') + '">' +
        '<span class="wtRoom carriage st-idle">' + TL.iso.room({ place: p, decor: here ? S.capy.decor : car.decor, layout: car.layout }, Object.assign({}, look, { decorating: false, still: true }), 'idle') + '</span>' +
        '<span class="wtName"><b>' + esc(TL.capy.PLACES[p].name) + '</b><small>' + (p === 'night' ? 'Kapi the capybara' : who(p)) + (here ? ', you are here' : '') + '</small></span></button>';
    }).join('') + TL.capy.ITEMS.filter(i => i.slot === 'place' && !owns(i.key) && !i.supporter).map(i => {
      // carriages you do not own yet wait at the end of the train, greyed out, with their price
      const short = S.stamps < i.cost;
      if (i.supporter) return '<span class="coupler ghost" aria-hidden="true"></span><div class="wtCar locked"><span class="wtRoom carriage">' + TL.iso.room({ place: i.id, decor: [], layout: {} }, Object.assign({}, look, { decorating: false, still: true }), 'idle') + '</span><span class="lockTag"><b>' + esc(i.name) + '</b><small>A thank-you for supporters</small><a class="btn sm" href="#log">See the Supporter Pass</a></span></div>';
      return '<span class="coupler ghost" aria-hidden="true"></span><div class="wtCar locked"><span class="wtRoom carriage">' + TL.iso.room({ place: i.id, decor: [], layout: {} }, Object.assign({}, look, { decorating: false, still: true }), 'idle').replace('class="isoRoom"', 'class="isoRoom" aria-hidden="true"') + '</span>' +
        '<span class="lockTag"><b>' + esc(i.name) + '</b><small>' + who(i.id) + ' lives here</small><button class="sm' + (short ? '' : ' sig') + '" data-unlock="' + esc(i.key) + '"' + (short ? ' disabled' : '') + '>' + (short ? 'Need ' + (i.cost - S.stamps) + ' more' : 'Unlock for ' + i.cost) + '</button></span></div>';
    }).join('');
    // the little carriages are still pictures: nine walking rooms at once made the page lag
    host.querySelectorAll('[data-car]').forEach(b => b.addEventListener('click', () => { TL.capy.switchCar(TL.S, b.dataset.car); TL.save(); render(el); el.querySelector('#shopScene').scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
    host.querySelectorAll('[data-unlock]').forEach(b => b.addEventListener('click', () => {
      const it = TL.capy.find(b.dataset.unlock); if (!it || it.supporter || S.stamps < it.cost || owns(it.key)) return;
      S.stamps -= it.cost; S.owned.push(it.key); TL.capy.switchCar(S, it.id); TL.save();
      TL.toast(it.name + ' joined your train');
      render(el); TL.capy.celebrate(el.querySelector('#shopScene')); el.querySelector('#shopScene').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  }

  function render(el) {
    TL.capy.migrate(TL.S);
    const t = trying && TL.capy.find(trying), sh = shelfOf(shelf);
    const store = el.id === 'room-store'; // the Shop tab: prices and shelves. The Train tab: your carriages and decorating
    if (!el.querySelector('#shopScene')) {
      el.innerHTML = store
        ? '<div class="head"><div><h1 id="h-store">Shop</h1><p>Everything for your train and its riders, with prices in stamps. Tap anything to try it on first.</p></div><div class="purse" id="purse"></div></div>' +
          '<div class="shopGrid storeGrid"><div class="shopLeft"><div id="shopScene" class="sceneWrap"></div><div id="tryBar"></div></div><div id="shelves"></div></div>' +
          '<section class="getMore" aria-labelledby="h-more"><h2 id="h-more">Get more stamps</h2><div class="prices" id="prices"></div></section>'
        : '<div class="head"><div><h1 id="h-shop">Your train</h1><p>Step into any carriage and decorate its spots. New things and carriages are in the Shop.</p></div>' +
          '<div class="row" style="gap:10px"><a class="btn sm" href="#store">' + TL.icon('store') + 'Shop</a><div class="purse" id="purse"></div></div></div>' +
          '<div class="shopGrid trainOnly"><div class="shopLeft"><div id="trainHost"></div><div id="shopScene" class="sceneWrap"></div><div id="tryBar"></div></div></div><section class="wholeTrain" aria-labelledby="h-whole"><h2 id="h-whole">The whole train</h2><p class="sm t2">Every carriage you own, coupled together. Each one has its own resident. Tap a carriage to step inside.</p><div class="wtScroll" id="wtScroll"></div></section>';
    }
    const purse = el.querySelector('#purse'); if (purse.dataset.n && +purse.dataset.n !== TL.S.stamps) { purse.classList.remove('pop'); void purse.offsetWidth; purse.classList.add('pop'); } purse.dataset.n = TL.S.stamps;
    el.querySelector('#purse').innerHTML = stampIcon + '<b class="num">' + TL.S.stamps + '</b><span>stamps<small>1 for every 15 focused minutes</small></span>';
    const r = TL.S.running, look = lookWith(trying);
    look.decorating = editing && !store; // pluses on every spot while decorating
    TL.capy.mount(el.querySelector('#shopScene'), look, r ? (r.held ? 'held' : 'study') : 'idle', !!(r && !r.held), TL.runProgress(), TL.study.weatherAt(Date.now(), TL.S.capy.weather, look.place === 'snow'),
      TL.capy.car(TL.S, look.place).layout);
    const sc = el.querySelector('#shopScene .carriage'); sc.classList.toggle('editing', editing && !store);
    if (store) {
      el.querySelector('#prices').innerHTML = pricesHTML();
      if (TL.supporter) { TL.supporter.bindStamps(el, () => render(el)); TL.supporter.bind(el, () => render(el)); }
    } else {
    wholeTrain(el, look);
    el.querySelector('#trainHost').innerHTML = trainHTML() +
      '<div class="row roomTools"><button class="sm' + (editing ? ' sig' : '') + '" id="editRoom" aria-pressed="' + editing + '">' + TL.icon('edit') + (editing ? 'Done decorating' : 'Decorate') + '</button>' +
      '<span class="xs mut">' + (editing ? 'Tap a plus to fill a spot, or a swap ring to change it. Colours are under the picture.<span class="slideHint"> Slide the picture sideways to see all of it.</span>' : esc((TL.capy.PLACES[look.place] || {}).name || '') + ': tap a carriage to step inside it.') + '</span></div>';
    }
    el.querySelector('#tryBar').innerHTML = (t && !owns(t.key)
      ? '<div class="tryBar"><span>Trying on <b>' + esc(t.name) + '</b></span><span class="row"><button class="sm ghost" id="stopTry">Take it off</button>' +
        (t.supporter ? '<span class="xs mut">A thank-you for supporters</span>' :
        '<button class="sm sig" data-buy="' + esc(t.key) + '"' + (TL.S.stamps < t.cost ? ' disabled' : '') + '>' + (TL.S.stamps < t.cost ? 'Need ' + (t.cost - TL.S.stamps) + ' more stamps' : 'Buy for ' + t.cost) + '</button>') + '</span></div>'
      : editing && !store ? paintHTML() : wearingHTML() + (store ? '' : '<div class="tryBar quiet"><span>Weather</span><div class="seg" role="group" aria-label="Weather">' +
        [['auto', 'Changes'], ['rain', 'Rain'], ['clear', 'Clear']].map(([k, l]) => '<button data-wx="' + k + '" aria-pressed="' + (TL.S.capy.weather === k) + '">' + l + '</button>').join('') + '</div></div>'));

    if (!store) { bind(el); return; }
    const all = TL.capy.ITEMS.filter(i => i.slot === shelf);
    let items = tab === 'mine' ? all.filter(i => owns(i.key)) : all.filter(i => forSale(i) && (!affordOnly || owns(i.key) || (!i.supporter && i.cost <= TL.S.stamps)));
    items = items.slice().sort((a, b) => (owns(a.key) - owns(b.key)) || a.cost - b.cost);
    const mineCount = TL.capy.ITEMS.filter(i => owns(i.key)).length, fresh = lastShelf !== shelf + tab; // cards deal in only when the shelf changes
    lastShelf = shelf + tab;
    el.querySelector('#shelves').innerHTML =
      '<div class="row" style="justify-content:space-between;margin-bottom:14px"><div class="seg" role="tablist" aria-label="Shop or your things">' +
      '<button role="tab" data-tab="shop" aria-selected="' + (tab === 'shop') + '" aria-pressed="' + (tab === 'shop') + '">Shop</button>' +
      '<button role="tab" data-tab="mine" aria-selected="' + (tab === 'mine') + '" aria-pressed="' + (tab === 'mine') + '">My things, ' + mineCount + '</button></div>' +
      (tab === 'shop' ? '<label class="row sm t2" style="gap:8px"><input type="checkbox" id="afford"' + (affordOnly ? ' checked' : '') + '>Only what I can buy</label>' : '') + '</div>' +
      '<div class="shelfTabs" role="tablist" aria-label="Shelves">' + TL.capy.SHELVES.map(([k, l]) => {
        const tot = TL.capy.ITEMS.filter(i => i.slot === k), got = tot.filter(i => owns(i.key)).length;
        return '<button role="tab" class="shelf" data-shelf="' + k + '" aria-selected="' + (shelf === k) + '" aria-pressed="' + (shelf === k) + '">' + l + '<small class="num">' + got + '/' + tot.length + '</small></button>';
      }).join('') + '</div>' +
      '<div class="shelfHead"><h3>' + esc(sh[1]) + '</h3><span class="xs mut">' + esc(sh[2]) + (sh[3] === 'one' ? ', one at a time' : ', as many as you like') + '</span></div>' +
      (items.length ? '<div class="items' + (shelf === 'place' ? ' wide' : '') + (fresh ? ' fresh' : '') + '">' + items.map(cardHTML).join('') + '</div>'
        : '<div class="empty"><b>' + (tab === 'mine' ? 'Nothing from this shelf yet.' : 'Nothing you can buy here yet.') + '</b>' + (tab === 'mine' ? 'Switch to Shop to see what is on it.' : 'A 50 minute run earns 3 stamps, and every station pays a gift.') + '</div>');
    bind(el);
  }

  /* Drag furniture: move the drawing live, then save the spot and redraw so it sorts in depth. */
  function bindDrag(el) {
    const sc = el.querySelector('#shopScene .carriage'), svg = sc && sc.querySelector('svg.isoRoom'); if (!svg || !editing) return;
    svg.querySelectorAll('[data-slot]').forEach(g => {
      const go = (e) => {
        e.stopPropagation(); e.preventDefault();
        const sl = TL.iso.SLOTS.find(x => x.id === g.dataset.slot); if (!sl) return;
        const now = TL.iso.slotFill(sl, { decor: TL.S.capy.decor, layout: TL.capy.car(TL.S, TL.S.capy.place).layout }, TL.S.capy)[0] || sl.takes.find(k => TL.capy.find('decor:' + k) || TL.capy.find('desk:' + k));
        const it = TL.capy.find((sl.kind === 'desk' ? 'desk:' : 'decor:') + now); if (!it) return;
        TL.itemSheet.open(it, (got) => { render(el); TL.capy.spotlight(el.querySelector('#shopScene'), got); }, { slot: sl });
      };
      g.addEventListener('pointerdown', go); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    });
    // things are not dragged: each one lives in a spot that fits it, chosen with the plus buttons

  }

  function bind(el) {
    bindDrag(el);
    const ed = el.querySelector('#editRoom'); if (ed) ed.addEventListener('click', () => { editing = !editing; trying = null; render(el); });
    el.querySelectorAll('[data-car]').forEach(b => b.addEventListener('click', () => { TL.capy.switchCar(TL.S, b.dataset.car); TL.save(); render(el); }));
    el.querySelectorAll('[data-addcar]').forEach(b => b.addEventListener('click', () => { tab = 'shop'; shelf = 'place'; trying = null; location.hash = '#store'; }));
    el.querySelectorAll('[data-shelf]').forEach(b => b.addEventListener('click', () => { shelf = b.dataset.shelf; trying = null; render(el); }));
    el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; trying = null; render(el); }));
    const af = el.querySelector('#afford'); if (af) af.addEventListener('change', () => { affordOnly = af.checked; render(el); });
    el.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
      const pick = TL.capy.find(b.dataset.try);
      if (pick && (pick.slot === 'decor' || pick.slot === 'desk')) { TL.itemSheet.open(pick, (it) => { render(el); TL.capy.celebrate(el.querySelector('#shopScene')); TL.capy.spotlight(el.querySelector('#shopScene'), it); }); return; }
      const it = TL.capy.find(b.dataset.try);
      trying = owns(it.key) ? null : (trying === it.key ? null : it.key);
      render(el);
    }));
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const it = TL.capy.find(b.dataset.buy);
      if (!it || it.supporter || owns(it.key) || TL.S.stamps < it.cost) return;
      TL.S.stamps -= it.cost; TL.S.owned.push(it.key); equip(it, true); trying = null; TL.save();
      TL.toast(it.name + (it.slot === 'place' ? ': all aboard' : it.slot === 'desk' || it.slot === 'decor' ? ' is in the carriage' : ' looks good on Kapi'));
      render(el); TL.capy.celebrate(el.querySelector('#shopScene')); TL.capy.spotlight(el.querySelector('#shopScene'), it);
    }));
    el.querySelectorAll('[data-eq]').forEach(b => b.addEventListener('click', () => {
      const it = TL.capy.find(b.dataset.eq); if (!it || !owns(it.key)) return;
      const on = !isOn(it); equip(it, on); TL.save(); render(el);
      if (on) { TL.capy.celebrate(el.querySelector('#shopScene')); TL.capy.spotlight(el.querySelector('#shopScene'), it); }
    }));
    el.querySelectorAll('[data-off]').forEach(b => b.addEventListener('click', () => { const it = TL.capy.find(b.dataset.off); if (it) { equip(it, false); TL.save(); render(el); } }));
    el.querySelectorAll('[data-wx]').forEach(b => b.addEventListener('click', () => { TL.S.capy.weather = b.dataset.wx; TL.save(); render(el); }));
    el.querySelectorAll('[data-paint]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.paint, v = b.dataset.v; paint(k, +v); render(el); const n = el.querySelector('[data-paint="' + k + '"][data-v="' + v + '"]'); if (n) n.focus({ preventScroll: true }); }));
    const pb = el.querySelector('#paintBack'); if (pb) pb.addEventListener('click', () => { paint(); render(el); });
    const st = el.querySelector('#stopTry'); if (st) st.addEventListener('click', () => { trying = null; render(el); });
  }

  /* The price list at the top of the Shop: how stamps are earned, stamp packs, and the Supporter Pass. */
  function pricesHTML() {
    const Sp = TL.supporter;
    return '<div class="priceCard earn"><h2>Earn stamps by studying</h2><ul class="earnList">' +
      '<li><b class="num">1</b><span>stamp for every 15 focused minutes</span></li>' +
      '<li><b class="num">3</b><span>stamps for a 50 minute run</span></li>' +
      '<li><b class="num">6+</b><span>stamps as a gift at every new station</span></li>' +
      '<li><b class="num">3</b><span>stamps for winning a quiz duel</span></li></ul>' +
      '<p class="xs mut">Everything in the shop can be earned this way. Nothing for studying is ever locked.</p></div>' +
      (Sp ? '<div class="priceCard"><h2>Stamp packs</h2><p class="xs t2">Want decor sooner? A pack adds stamps straight away and comes with a code to type here.</p>' + Sp.packsHTML() + '</div>' +
        '<div class="priceCard pass"><h2>Supporter Pass <span class="packPrice">' + esc(Sp.PRICE) + '</span></h2>' + Sp.html() + '</div>' : '');
  }

  TL.rooms.shop = { render, leave() { trying = null; editing = false; } };
  TL.rooms.store = { render, leave() { trying = null; } };
})(window.TL = window.TL || {});
