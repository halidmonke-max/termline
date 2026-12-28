/* Paying for stamps and the Supporter Pass.
   In the phone apps (Google Play, App Store) the stores require their own in-app purchase for digital things:
   this uses cordova-plugin-purchase (window.CdvPurchase), set up in mobile/. Products to create in Play Console and
   App Store Connect, with exactly these ids:
     stamps_500, stamps_1500, stamps_4000   consumable
     supporter_pass                         non-consumable
   On the web there is no store: each button opens a Stripe Payment Link (WEB_LINKS below), and the buyer gets a
   code by email (node tools/supporter-keys.mjs make --stamps 500 "Name"), typed into the Shop. */
(function (TL) {
  const PRODUCTS = { stamps_500: 500, stamps_1500: 1500, stamps_4000: 4000, supporter_pass: 0 };
  const WEB_LINKS = { stamps_500: '', stamps_1500: '', stamps_4000: '', supporter_pass: '' }; // https://buy.stripe.com/...
  let store = null, ready = false;
  const native = () => !!(TL.storeApp && window.CdvPurchase && window.CdvPurchase.store);

  function grant(id) {
    if (!TL.S) return;
    if (id === 'supporter_pass') { if (TL.supporter && TL.supporter.grantPass) TL.supporter.grantPass(); TL.toast && TL.toast('Thank you! The Golden Express joined your train'); }
    else if (PRODUCTS[id]) { TL.S.stamps += PRODUCTS[id]; TL.save(); TL.toast && TL.toast(PRODUCTS[id] + ' stamps added. Thank you!'); }
    if (TL.refresh) TL.refresh();
  }
  function init() {
    if (!native() || store) return;
    const C = window.CdvPurchase; store = C.store;
    const plat = /android/i.test(navigator.userAgent) ? C.Platform.GOOGLE_PLAY : C.Platform.APPLE_APPSTORE;
    store.register(Object.keys(PRODUCTS).map(id => ({ id, platform: plat, type: id === 'supporter_pass' ? C.ProductType.NON_CONSUMABLE : C.ProductType.CONSUMABLE })));
    // approved: give the stamps or the pass once, then tell the store it is done (a finished consumable can be bought again)
    store.when().approved(t => { (t.products || []).forEach(p => grant(p.id)); t.finish(); })
      .productUpdated(() => { ready = true; if (TL.refresh) TL.refresh(); });
    store.initialize([plat]).then(() => { ready = true; if (TL.refresh) TL.refresh(); });
    // a pass bought before (new phone, reinstall) comes back by itself
    store.when().receiptUpdated(() => { const p = store.get('supporter_pass'); if (p && p.owned && TL.supporter && TL.supporter.grantPass) TL.supporter.grantPass(true); });
  }
  /* What a button shows: the store's own price when it is known, else the fallback price. */
  function price(id, fallback) {
    if (native() && store) { const p = store.get(id); const o = p && p.getOffer && p.getOffer(); if (o && o.pricingPhases && o.pricingPhases[0]) return o.pricingPhases[0].price; }
    return fallback;
  }
  const can = (id) => native() ? ready : /^https:\/\//.test(WEB_LINKS[id] || '');
  function buy(id) {
    if (native()) { const p = store && store.get(id), o = p && p.getOffer(); if (o) o.order(); else TL.toast && TL.toast('The store is not ready yet. Try again in a moment'); return; }
    if (/^https:\/\//.test(WEB_LINKS[id] || '')) open(WEB_LINKS[id], '_blank', 'noopener');
  }
  function restore() { if (native() && store) store.restorePurchases(); }
  document.addEventListener('deviceready', init, false);
  if (document.readyState === 'complete') setTimeout(init, 0); else addEventListener('load', init);
  TL.pay = { buy, can, price, restore, native, PRODUCTS };
})(window.TL = window.TL || {});
