/* Started from a file rather than inline so the page can run under a strict CSP. */
TL.start();
// Offline: cache the app shell so Termline opens with no connection at all.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline cache is a bonus, never a blocker */ });
}
