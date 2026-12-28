/* The world board: every Termline rider's study time this week, kept on a small Supabase database
   (server/world-board.sql). Sends only a hash of the account email, the name, the animal and three numbers.
   Off until URL and KEY are filled in; the rest of Termline never needs it. */
(function (TL) {
  const URL = 'https://eohwoveyuuzzcplhobeg.supabase.co'; // the Termline project in the personal Supabase group
  const KEY = 'sb_publishable_bUoFv24eeEdbM95QNqSZxg_t96z_frU'; // public key: safe to ship, the database only allows reads and board_submit
  const on = () => /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(URL) && KEY.length > 20;
  const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const who = () => (TL.accounts && TL.accounts.current()) || 'main';
  function deviceKey() { // a random key per account on this device: only it can update this account's row
    const k = 'termline.worldKey.' + who();
    let v = null; try { v = localStorage.getItem(k); } catch (e) { /* storage blocked */ }
    if (!v) { v = hex(crypto.getRandomValues(new Uint8Array(24))); try { localStorage.setItem(k, v); } catch (e) { /* this session only */ } }
    return v;
  }
  const head = () => ({ apikey: KEY, 'Content-Type': 'application/json' });
  let lastPush = 0;
  async function push(force) {
    const email = TL.accounts && TL.accounts.email();
    if (!on() || !email || (!force && Date.now() - lastPush < 60e3)) return 'off';
    lastPush = Date.now();
    const body = { p_id: await sha('termline:' + email), p_key: deviceKey(), p_name: String(TL.S.profile.name || 'Rider').slice(0, 24), p_animal: String((TL.accounts && TL.accounts.animal()) || 'capy').slice(0, 12),
      p_week: Math.round(TL.weekMinutes()), p_today: Math.round(TL.todayMinutes()), p_streak: TL.streakNow().count };
    try {
      const r = await fetch(URL + '/rest/v1/rpc/board_submit', { method: 'POST', headers: head(), body: JSON.stringify(body) });
      return r.ok ? await r.json() : 'error';
    } catch (e) { return 'offline'; }
  }
  async function top(n) {
    if (!on()) return null;
    const r = await fetch(URL + '/rest/v1/board?select=id,name,animal,week_min,today_min,streak&order=week_min.desc&limit=' + (n || 50), { headers: head() });
    if (!r.ok) throw new Error('The world board did not answer. Try again later');
    return r.json();
  }
  const myId = async () => { const e = TL.accounts && TL.accounts.email(); return e ? sha('termline:' + e) : ''; };
  // after every finished run, send the new week total (quietly; offline is fine)
  addEventListener('load', () => { const f = TL.finishRun; if (!f) return; TL.finishRun = function () { const r = f.apply(this, arguments); setTimeout(() => push(true), 800); return r; }; });
  TL.world = { on, push, top, myId, url: URL, key: KEY };
})(window.TL = window.TL || {});
