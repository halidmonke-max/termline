/* Supporter Pass: an optional one-time thank-you that keeps Termline free of ads.
   Rules, so it never spoils studying:
   - Nothing for studying is ever locked. Perks are looks only: the Golden Express carriage and a gold ticket.
   - It is offered in one place (You), and once, quietly, after 10 hours of study. No pop-ups, no timers, and
     the shop and train never advertise it.
   - Buyers get a key by email. The key is checked here, offline, against public keys only: the app can tell a
     real key from a fake one but can never make one (tools/supporter-keys.mjs makes them).
   - The pass is never written into anyone's saved study data. Ownership of supporter items is worked out from the
     pass each time (TL.supporter.owns), so a reset or restored backup cannot lose it, and an edited backup cannot fake it.
   - An owner key (made with "make --owner") unlocks every item for free, for the app's owner. */
(function (TL) {
  // Where the pass is sold. Set this to your own https Gumroad, Lemon Squeezy or Ko-fi page before you launch.
  const STORE_URL = '';
  const PRICE = '$4.99 once';
  // One entry per signing key pair. Add new ids, never remove old ones, or keys already sold stop working.
  const PUBLIC_KEYS = {
    '2026b': { kty: 'EC', crv: 'P-256', x: 'q9w-i9uKTJgfJAJx0YP-kSgSKg_DC0Au0j7diBQtcwc', y: 'xhumDqhHbAMogt7FWUhvYUFdpZ3uFp-6zLEHkE8AvwM' },
  };
  // one pass per account: an owner or supporter key typed into one account does not unlock the others on this computer
  const OLD_STORE = 'termline.supporter';
  const store = () => OLD_STORE + '.' + ((TL.accounts && TL.accounts.current()) || 'main');
  let ok = false, who = '', owner = false;
  const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  const clean = (key) => String(key || '').replace(/\s+/g, ''); // keys pasted from an email often pick up line breaks

  /* Returns {name, owner} for a genuine key, 'shape' if it is not a key at all, or null if the signature is wrong. */
  async function check(key, keys) {
    const m = clean(key).match(/^TLS-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/);
    if (!m) return 'shape';
    if (!window.crypto || !crypto.subtle) return null;
    try {
      const body = JSON.parse(new TextDecoder().decode(fromB64u(m[1])));
      const jwk = (keys || PUBLIC_KEYS)[body && body.k];
      if (!jwk) return null; // signed by an unknown (or retired) key pair
      const pub = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, fromB64u(m[2]), new TextEncoder().encode(m[1]));
      return good ? { name: String(body.n || 'Supporter').slice(0, 40), owner: body.o === 1, stamps: Math.max(0, Math.min(100000, Math.floor(+body.s || 0))), id: String(body.r || '') } : null;
    } catch (e) { return null; }
  }
  async function redeem(key) {
    const r = await check(key);
    if (!r || r === 'shape') return r === 'shape' ? 'shape' : false;
    if (r.stamps) return false; // a stamp code is not a Supporter Pass; it goes in the stamp box in Train
    try { localStorage.setItem(store(), clean(key)); } catch (e) { /* still active this session */ }
    ok = true; who = r.name; owner = r.owner;
    return true;
  }
  async function wake() {
    let k = null;
    try {
      const was = localStorage.getItem(OLD_STORE); // older versions kept one key for the whole device: it moves to the account open now, and the others lose it
      if (was) { if (!localStorage.getItem(store())) localStorage.setItem(store(), was); localStorage.removeItem(OLD_STORE); }
      k = localStorage.getItem(store());
    } catch (e) { /* storage blocked */ }
    try { if (localStorage.getItem(IAP()) === '1') { ok = true; who = (TL.S && TL.S.profile && TL.S.profile.name) || 'Supporter'; owner = false; } } catch (e) { /* storage blocked */ }
    const r = k && await check(k);
    if (r && r !== 'shape') { ok = true; who = r.name; owner = r.owner; if (TL.refresh) TL.refresh(); }
  }
  const IAP = () => 'termline.iapPass.' + ((TL.accounts && TL.accounts.current()) || 'main');
  function grantPass(quiet) {
    try { localStorage.setItem(IAP(), '1'); } catch (e) { /* storage blocked */ }
    if (!ok) { ok = true; who = (TL.S && TL.S.profile && TL.S.profile.name) || 'Supporter'; owner = false; if (!quiet && TL.refresh) TL.refresh(); }
  }
  const active = () => ok;
  const isOwner = () => ok && owner;
  /* Does the pass give this item? Supporter items for supporters; everything for the owner. */
  function owns(key) {
    if (!ok) return false;
    if (owner) return true;
    const it = TL.capy && TL.capy.find(key);
    return !!(it && it.supporter);
  }

  /* The card in You. */
  function html() {
    if (ok) return '<div class="supCard on"><span class="supTicket" aria-hidden="true">★</span><div class="grow"><b>Thank you, ' + TL.esc(who) + '</b><small>' +
      (owner ? 'Owner key: every item in the shop is yours, free, in this account only.' : 'Your Supporter Pass is on in this account. The Golden Express is in your train.') + '</small>' +
      '<button class="ghost sm" id="supForget" style="margin-top:6px;padding-left:0">Remove the key from this account</button></div></div>';
    const url = /^https:\/\//.test(STORE_URL) ? STORE_URL : '';
    return '<div class="supCard"><span class="supTicket" aria-hidden="true">★</span><div class="grow"><b>Keep Termline free of ads</b><small>Termline is free and always will be. If it helps you, the Supporter Pass (' + PRICE + ') pays for its making and adds the Golden Express carriage. Nothing for studying is locked.</small>' +
      '<div class="row" style="margin-top:10px;gap:8px">' + (TL.pay && TL.pay.can('supporter_pass') ? '<button class="btn sig sm" data-pay="supporter_pass">Get the Supporter Pass, ' + TL.esc(TL.pay.price('supporter_pass', PRICE)) + '</button>' + (TL.pay.native() ? '<button class="ghost sm" id="payRestore">Restore purchase</button>' : '') : url && !TL.storeApp ? '<a class="btn sig sm" href="' + TL.esc(url) + '" target="_blank" rel="noopener noreferrer">Get the Supporter Pass</a>' : '<span class="xs mut">The pass is not on sale yet.</span>') +
      '<button class="ghost sm" id="supHave">I have a key</button></div>' +
      '<form id="supForm" class="row" hidden style="margin-top:8px;gap:8px"><input class="grow" name="k" placeholder="TLS-..." aria-label="Supporter key" autocomplete="off"><button class="sm">Unlock</button></form><p class="sm" id="supErr" style="color:var(--bad)"></p></div></div>';
  }
  function bind(el, rerender) {
    const have = el.querySelector('#supHave'), form = el.querySelector('#supForm'), forget = el.querySelector('#supForget');
    if (forget) forget.addEventListener('click', () => {
      if (!confirm('Remove the key from this account? You can type it in again any time.')) return;
      try { localStorage.removeItem(store()); } catch (e) { /* storage blocked */ }
      ok = false; who = ''; owner = false; TL.toast('Key removed from this account'); if (TL.refresh) TL.refresh(); else rerender();
    });
    if (have) have.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.k.focus(); });
    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await redeem(form.k.value);
      if (r === true) { TL.toast(owner ? 'Owner key on: everything is free' : 'Thank you! The Golden Express joined your train'); if (TL.fx) TL.fx.burst(form, 30); setTimeout(rerender, 600); }
      else el.querySelector('#supErr').textContent = r === 'shape' ? 'That does not look like a Supporter key. It starts with TLS-' : 'That key did not work. Check it is the whole key from your email';
    });
  }
  /* One quiet mention after 10 hours of study, kept for the whole arrival screen it first appears on, then never again. */
  function nudgeOnce() {
    if (ok || !TL.S) return '';
    let seen = null; try { seen = localStorage.getItem('termline.supNudge'); } catch (e) { /* */ }
    const here = 'arrival:' + (TL.justArrived || 0);
    if (seen && seen !== here) return '';
    const hours = (TL.S.sessions || []).reduce((a, s) => a + (s.min || 0), 0) / 60;
    if (!seen && hours < 10) return '';
    try { localStorage.setItem('termline.supNudge', here); } catch (e) { /* */ }
    return '<p class="supNudge">10 hours studied with Kapi. If Termline is helping, the <a href="#log">Supporter Pass</a> keeps it free of ads.</p>';
  }

  /* Stamp codes: bought from the store, each one works once on this device. */
  const STAMP_URL = ''; // your store page for stamp packs (https), e.g. 500 stamps
  async function redeemStamps(key) {
    const r = await check(key);
    if (r === 'shape') return 'shape';
    if (!r || !r.stamps) return false;
    let used = []; try { used = JSON.parse(localStorage.getItem('termline.usedCodes') || '[]'); } catch (e) { used = []; }
    if (used.includes(r.id)) return 'used';
    used.push(r.id); try { localStorage.setItem('termline.usedCodes', JSON.stringify(used.slice(-500))); } catch (e) { return false; }
    TL.S.stamps += r.stamps; TL.save();
    return r.stamps;
  }
  function stampsHTML() {
    const url = /^https:\/\//.test(STAMP_URL) ? STAMP_URL : '';
    return '<details class="stampShop"><summary>Need more stamps?</summary><p class="sm t2">Stamps come from studying. If you want extra for decor, stamp packs are sold' + (url ? ' <a href="' + TL.esc(url) + '" target="_blank" rel="noopener noreferrer">here</a>' : ' soon') + '. Every pack comes with a code to type below.</p>' +
      '<form id="stampForm" class="row" style="gap:8px"><input class="grow" name="k" placeholder="TLS-..." aria-label="Stamp code" autocomplete="off"><button class="sm">Add stamps</button></form><p class="sm" id="stampErr"></p></details>';
  }
  /* Stamp packs and their prices, shown in the Shop. Change them here; each pack is sold on your store page
     (STAMP_URL) and the buyer gets a stamp code (node tools/supporter-keys.mjs make --stamps 500 "Name"). */
  const PACKS = [[500, '$0.99', 'A handful'], [1500, '$2.49', 'Most picked'], [4000, '$4.99', 'Best value']];
  function packsHTML() {
    const url = /^https:\/\//.test(STAMP_URL) ? STAMP_URL : '';
    return '<div class="packs" role="list">' + PACKS.map(([n, price, tag], i) => '<div class="pack' + (i === 1 ? ' hot' : '') + '" role="listitem"><span class="packTag">' + TL.esc(tag) + '</span>' +
      '<b class="packN num">' + n.toLocaleString() + '</b><span class="xs t2">stamps</span><span class="packPrice">' + TL.esc(price) + '</span>' +
      (TL.pay && TL.pay.can('stamps_' + n) ? '<button class="btn sm' + (i === 1 ? ' sig' : '') + '" data-pay="stamps_' + n + '">Buy</button>' : url && !TL.storeApp ? '<a class="btn sm' + (i === 1 ? ' sig' : '') + '" href="' + TL.esc(url) + '" target="_blank" rel="noopener noreferrer">Buy</a>' : '<span class="xs mut">Coming soon</span>') + '</div>').join('') + '</div>' +
      '<form id="stampForm" class="row stampCode" style="gap:8px"><label class="sr" for="stampK">Stamp code</label><input id="stampK" class="grow" name="k" placeholder="Got a code? TLS-..." autocomplete="off"><button class="sm">Add stamps</button></form><p class="sm" id="stampErr"></p>';
  }
  function bindStamps(el, rerender) {
    const f = el.querySelector('#stampForm'); if (!f || f._b) return; f._b = 1;
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await redeemStamps(f.k.value), msg = el.querySelector('#stampErr');
      if (typeof r === 'number') { TL.toast(r + ' stamps added. Thank you!'); if (TL.fx) TL.fx.burst(f, 26); setTimeout(rerender, 500); }
      else { f.classList.remove('nope'); void f.offsetWidth; f.classList.add('nope'); } // a small shake says the code was refused
      if (typeof r !== 'number') msg.textContent = r === 'used' ? 'That code has already been used on this device' : r === 'shape' ? 'That does not look like a stamp code. It starts with TLS-' : 'That code did not work. Check it is the whole code from your email';
    });
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-pay]'); if (b && TL.pay) { e.preventDefault(); TL.pay.buy(b.dataset.pay); }
    if (e.target.closest && e.target.closest('#payRestore') && TL.pay) TL.pay.restore();
  });
  TL.supporter = { grantPass, PACKS, packsHTML, PRICE, redeemStamps, stampsHTML, bindStamps, active, isOwner, owns, redeem, check, html, bind, nudgeOnce, wake };
  setTimeout(wake, 200);
})(window.TL = window.TL || {});
