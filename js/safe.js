/* Crash safety. A browser tab that runs out of memory dies without any event, so Termline notes "running" when it
   opens and clears it when the page is left normally. Still set on the next start means the last visit crashed:
   this visit then runs in light mode (no window film, no looping animations, the next smaller study brain, music
   waits for a tap), so the app cannot keep crashing. A visit that ends normally turns light mode off again. */
(function (TL) {
  const RUN = 'termline.running', KEY = 'termline.brain';
  let crashed = false;
  try { crashed = localStorage.getItem(RUN) === '1'; localStorage.setItem(RUN, '1'); } catch (e) { /* storage blocked */ }
  // light mode: on, off, or auto (on after a crash, and on computers with 4 GB of memory or less)
  const LK = 'termline.lite';
  const setting = () => { try { return localStorage.getItem(LK) || 'auto'; } catch (e) { return 'auto'; } };
  const weak = !!(navigator.deviceMemory && navigator.deviceMemory <= 4);
  const want = setting() === 'on' || (setting() === 'auto' && (crashed || weak));
  TL.lite = want;
  TL.liteSetting = setting;
  TL.setLite = (v) => { try { localStorage.setItem(LK, v); } catch (e) { /* storage blocked */ } const on = v === 'on' || (v === 'auto' && weak); TL.lite = on; document.documentElement.classList.toggle('lite', on); if (TL.refresh) TL.refresh(); };
  if (want) document.documentElement.classList.add('lite');
  if (crashed && setting() !== 'off') {
    try { // a crash with the biggest brain: use the middle one from now on
      if (/3B/.test(localStorage.getItem(KEY) || '')) localStorage.setItem(KEY, 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC');
    } catch (e) { /* storage blocked */ }
    addEventListener('load', () => setTimeout(() => { if (TL.toast) TL.toast('Termline closed unexpectedly last time, so it is running in a lighter way for now'); }, 1500));
  }
  const clean = () => { try { localStorage.setItem(RUN, '0'); } catch (e) { /* storage blocked */ } };
  addEventListener('pagehide', clean);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clean(); else try { localStorage.setItem(RUN, '1'); } catch (e) { /* storage blocked */ } });
})(window.TL = window.TL || {});
