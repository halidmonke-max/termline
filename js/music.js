/* Cosy jazz in the background, played live by the browser (no audio files): a soft electric piano on a
   ii-V-I-vi loop, a walking bass, brushes on 2 and 4, and now and then a few vibraphone notes. Slow (68 bpm), swung,
   quiet. On or off from Home; remembered per device. Browsers only allow sound after a tap, so it starts on the next tap. */
(function (TL) {
  const KEY = 'termline.music', BPM = 68, BEAT = 60 / BPM, SWING = 0.62;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // F major: Gm9, C13, Fmaj9, Dm9 (voicings without roots; the bass plays them)
  const CHORDS = [
    { root: 43, notes: [58, 62, 65, 69] }, { root: 36, notes: [58, 64, 69, 74] },
    { root: 41, notes: [57, 60, 64, 67] }, { root: 38, notes: [60, 65, 69, 72] },
  ];
  const SCALE = [65, 67, 69, 72, 74, 77, 79, 81]; // F major pentatonic, for the vibraphone
  let ac = null, out = null, timer = 0, next = 0, step = 0, on = false;
  const saved = () => { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } };

  function tone(f, t, dur, vol, type, cut) {
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let noise = null;
  function brush(t, vol) {
    if (!noise) { const len = ac.sampleRate * 0.3; noise = ac.createBuffer(1, len, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.25);
  }
  // one swung eighth note per step, 8 steps a bar, one chord a bar
  function play(t) {
    const bar = Math.floor(step / 8) % CHORDS.length, e = step % 8, c = CHORDS[bar];
    if (e === 0) c.notes.forEach((n, i) => { tone(midi(n), t + i * 0.012, BEAT * 3.6, 0.035, 'sine', 1600); tone(midi(n), t + i * 0.012, BEAT * 1.2, 0.012, 'triangle', 2400); });
    if (e === 5) c.notes.slice(1).forEach(n => tone(midi(n), t, BEAT * 1.4, 0.02, 'sine', 1400)); // a soft push before the next bar
    if (e % 2 === 0) { // walking bass on every beat: root, third, fifth, a step towards the next root
      const nx = CHORDS[(bar + 1) % CHORDS.length].root, walk = [c.root, c.root + 4, c.root + 7, nx + (nx > c.root ? -1 : 1)];
      tone(midi(walk[e / 2]), t, BEAT * 0.9, 0.09, 'triangle', 500);
    }
    if (e === 2 || e === 6) brush(t, 0.025); // 2 and 4
    if (e % 2 === 1) brush(t, 0.008); // the swung ride
    if (e === 3 && Math.random() < 0.35) { // a few vibraphone notes now and then
      const k = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < k; i++) tone(midi(SCALE[Math.floor(Math.random() * SCALE.length)]), t + i * BEAT * 0.5, BEAT * 1.5, 0.03, 'sine', 3000);
    }
    step++;
  }
  function tick() {
    while (next < ac.currentTime + 0.25) {
      play(next);
      next += BEAT * ((step - 1) % 2 === 0 ? SWING : 1 - SWING); // swung eighths: long, short
    }
  }
  function start() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume();
    if (!out) { out = ac.createGain(); out.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000; out.connect(lp).connect(ac.destination); }
    out.gain.setTargetAtTime(0.55, ac.currentTime, 1.2); // fade in
    if (!timer) { next = ac.currentTime + 0.1; timer = setInterval(tick, 100); }
  }
  function stop() {
    if (!ac || !out) return;
    out.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    setTimeout(() => { if (!on) { clearInterval(timer); timer = 0; } }, 1500);
  }
  function set(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ } if (on) start(); else stop(); }
  // a hidden tab stays quiet; coming back picks the music up again
  document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) stop(); else start(); });
  // remembered as on: start with the first tap (browsers need one before any sound)
  if (saved() && !TL.lite) { on = true; addEventListener('pointerdown', function first() { removeEventListener('pointerdown', first); if (on) start(); }); }
  TL.music = { set, isOn: () => on };
})(window.TL = window.TL || {});
