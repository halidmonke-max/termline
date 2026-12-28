/* The item sheet, in the style of cosy room games: tap a piece of decor and a card opens with a big
   picture, the other styles in its family, a grid of colours with prices, and Preview / Buy buttons.
   Preview shows the thing in your own carriage, in the colour you picked, before you spend anything. */
(function (TL) {
  const esc = TL.esc;
  const HUES = [[0, 'Natural'], [28, 'Peach'], [70, 'Lime'], [130, 'Mint'], [185, 'Sky'], [230, 'Ink'], [275, 'Lilac'], [325, 'Rose']];
  // a plain colour dot per tint: drawing the item eight times over with filters made the sheet lag
  const DOTS = ['linear-gradient(135deg,#c99a6b,#7a4a2a)', '#f3a47a', '#b9d36a', '#6cc6a0', '#6fb3e0', '#5a6fc0', '#b48ad8', '#ec8fb0'];
  const tintStyle = (i) => TL.iso.tintFilter(i);
  const FAMILIES = [
    ['Seating', ['armchair', 'sofa', 'beanbag', 'cushions']], ['Plants', ['pothos', 'monstera', 'hangplant', 'pumpkin']],
    ['Lights', ['lantern', 'floorlamp', 'lights', 'stars', 'signal']], ['Rugs and tables', ['rug', 'moonrug', 'table', 'trolley']], ['Cosy corner', ['bed', 'stove', 'fishtank', 'record', 'cattree', 'shelf', 'luggage', 'telescope']],
    ['On the walls', ['curtains', 'poster', 'clock', 'map', 'bunting', 'frames', 'cork', 'pennant']],
    ['Study things', ['notebook', 'laptop', 'books', 'lamp', 'punch']], ['Snacks and drinks', ['coffee', 'tea', 'onigiri']], ['Friends', ['cactus', 'plush', 'train']],
  ];
  const familyOf = (id) => FAMILIES.find(f => f[1].includes(id)) || ['', [id]];
  const tintCost = (it) => Math.max(6, Math.round(it.cost * 0.4)); // a new colour costs less than the thing itself

  function open(item, done, opts) {
    opts = opts || {};
    const S = TL.S, C = TL.capy;
    let cur = item, hue = (S.capy.tints && S.capy.tints[item.id]) || 0, view = opts.slot ? 'room' : 'item'; // from a plus spot, start by showing the thing in place
    const dlg = document.createElement('dialog');
    dlg.className = 'itemSheet';
    document.body.appendChild(dlg);
    const owns = (k) => S.owned.includes(k) || !!(TL.supporter && TL.supporter.owns(k)); // the owner key makes everything free
    const ownsTint = (it, i) => !i || owns('tint:' + it.id + ':' + i);
    const isOn = (it) => (it.slot === 'desk' ? S.capy.desk : S.capy.decor).includes(it.id);
    const canTint = (it) => it.slot === 'decor';
    function priceNow() {
      let p = 0;
      if (!owns(cur.key)) p += cur.cost;
      if (canTint(cur) && !ownsTint(cur, hue)) p += tintCost(cur);
      return p;
    }
    function big() {
      if (view === 'room') {
        // the carriage as it would look: the thing in its spot (or the first spot that fits), in the chosen colour
        const lay = JSON.parse(JSON.stringify(C.car(S, S.capy.place).layout || {}));
        const trial = { decor: S.capy.decor.slice(), layout: lay }, look0 = Object.assign({}, S.capy, { desk: S.capy.desk.slice() });
        if (opts.slot) TL.iso.placeInSlot(opts.slot, cur.id, trial, look0);
        else if (cur.slot === 'decor' && !trial.decor.includes(cur.id)) trial.decor.push(cur.id);
        else if (cur.slot === 'desk' && !look0.desk.includes(cur.id)) look0.desk.push(cur.id);
        const tints = Object.assign({}, S.capy.tints, { [cur.id]: hue });
        let svg = TL.iso.room({ place: S.capy.place, decor: trial.decor, layout: trial.layout }, Object.assign(look0, { decor: trial.decor, tints, still: true }), 'idle');
        // zoom in on the spot, so it is easy to see how the thing fits there
        const spot = opts.slot || TL.iso.arrange(trial)[cur.id];
        const p = spot && TL.iso.slotPoint ? TL.iso.slotPoint(spot) : null;
        const vb = (svg.match(/viewBox="([^"]*)"/) || [])[1];
        if (p && vb) { // keep the zoom inside the carriage, so no empty edge shows
          const [x0, y0, w0, h0] = vb.split(/[ ,]+/).map(Number), W = Math.min(220, w0), H = W * 160 / 220;
          const x = Math.max(x0, Math.min(x0 + w0 - W, p[0] - W / 2)), y = Math.max(y0, Math.min(y0 + h0 - H, p[1] - H * .62));
          svg = svg.replace(/viewBox="[^"]*"/, 'viewBox="' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + W.toFixed(0) + ' ' + H.toFixed(0) + '"');
        }
        return svg.replace('<svg class="isoRoom"', '<svg class="isoRoom previewZoom"');
      }
      // the colour goes on the thing, never on the wall square behind it
      const i = canTint(cur) ? hue : 0, th = C.thumb(cur, S.capy);
      // only the item's main colour changes; the wall square behind a wall thing stays as it is
      const bg = (th.match(/<rect x="-300"[^>]*\/>/) || [''])[0];
      return '<span>' + (i ? TL.iso.recolor(th.replace(bg, '\u0001'), i).replace('\u0001', bg) : th) + '</span>';
    }
    function draw() {
      const fam = opts.slot ? [opts.slot.name, opts.slot.takes] : familyOf(cur.id), members = fam[1].map(id => C.ITEMS.find(i => i.id === id && (i.slot === 'decor' || i.slot === 'desk'))).filter(Boolean);
      const p = priceNow(), short = S.stamps < p, haveAll = !p;
      dlg.innerHTML = '<div class="isHead"><span class="isPurse">' + TL.icon('shop') + '<b class="num">' + S.stamps + '</b></span><button class="isX" aria-label="Close">' + TL.icon('x') + '</button></div>' +
        '<div class="isCard"><h2>' + esc(cur.name) + '</h2>' + (fam[0] ? '<p class="isFam">' + esc(fam[0]) + '</p>' : '') +
        '<div class="isBig' + (view === 'room' ? ' room' : '') + '">' + big() + '</div>' +
        (members.length > 1 ? '<div class="isStyles" role="group" aria-label="Styles">' + members.map(m => '<button class="isStyle' + (m.id === cur.id ? ' on' : '') + '" data-style="' + esc(m.key) + '" aria-pressed="' + (m.id === cur.id) + '">' +
          '<span class="isMini">' + C.thumb(m, S.capy) + '</span><b>' + esc(m.name) + '</b>' + (owns(m.key) ? '<small>Owned</small>' : '<small>' + m.cost + '</small>') + '</button>').join('') + '</div>' : '') +
        (canTint(cur) ? '<div class="isTints" role="group" aria-label="Colours">' + HUES.map(([, name], i) => '<button class="isTint' + (i === hue ? ' on' : '') + '" data-hue="' + i + '" aria-pressed="' + (i === hue) + '" aria-label="' + name + '">' +
          '<span class="isDot" style="background:' + DOTS[i] + '"></span><small>' + (ownsTint(cur, i) && owns(cur.key) ? name : i ? '+' + tintCost(cur) : name) + '</small></button>').join('') + '</div>' : '') +
        '<div class="isBtns"><button class="isBtn" id="isPrev" aria-pressed="' + (view === 'room') + '">' + (view === 'room' ? 'Show item' : 'Preview') + '</button>' +
        '<button class="isBtn buy" id="isBuy"' + (short ? ' disabled' : '') + '>' + (haveAll ? (isOn(cur) && (!canTint(cur) || (S.capy.tints[cur.id] || 0) === hue) ? 'Take it out' : 'Put it in') : short ? 'Need ' + (p - S.stamps) + ' more' : 'Buy for ' + p) + '</button></div></div>';
      const q = (s) => dlg.querySelector(s);
      q('.isX').onclick = () => dlg.close();
      dlg.querySelectorAll('[data-style]').forEach(b => b.onclick = () => { cur = C.find(b.dataset.style); hue = (S.capy.tints && S.capy.tints[cur.id]) || 0; draw(); });
      dlg.querySelectorAll('[data-hue]').forEach(b => b.onclick = () => { hue = +b.dataset.hue; draw(); });
      q('#isPrev').onclick = () => { view = view === 'room' ? 'item' : 'room'; draw(); };
      q('#isBuy').onclick = () => {
        const cost = priceNow(); if (S.stamps < cost) return;
        const list = cur.slot === 'desk' ? S.capy.desk : S.capy.decor;
        if (!cost && isOn(cur) && (!canTint(cur) || (S.capy.tints[cur.id] || 0) === hue)) { list.splice(list.indexOf(cur.id), 1); }
        else {
          S.stamps -= cost;
          if (!owns(cur.key)) S.owned.push(cur.key);
          if (canTint(cur) && hue && !ownsTint(cur, hue)) S.owned.push('tint:' + cur.id + ':' + hue);
          if (canTint(cur)) S.capy.tints[cur.id] = hue;
          if (opts.slot) TL.iso.placeInSlot(opts.slot, cur.id, { decor: S.capy.decor, layout: C.car(S, S.capy.place).layout }, S.capy); // fills the spot, sending its old thing to storage
          else if (!list.includes(cur.id)) {
            const free = cur.slot !== 'decor' || TL.iso.arrange({ decor: list.concat(cur.id), layout: C.car(S, S.capy.place).layout })[cur.id];
            if (free) list.push(cur.id); else TL.toast('Every spot for ' + cur.name + ' is full. Press Decorate and tap a spot to swap'); // kept in storage
          }
          TL.toast(cost ? cur.name + ' is in your carriage' : cur.name + (hue ? ' in ' + HUES[hue][1].toLowerCase() : '') + ' is in');
        }
        if (cur.slot === 'decor') C.syncDecor(S);
        TL.save(); dlg.close();
        if (done) done(cur);
      };
    }
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    draw();
    dlg.showModal();
    if (view === 'room') TL.kapiWalk.start(dlg.querySelector('svg'));
  }

  TL.itemSheet = { open, HUES, tintStyle };
})(window.TL = window.TL || {});
