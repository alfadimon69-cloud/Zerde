// Sound and vibration (team PL)
let ac = null, muted = false;
export function setMuted(v) { muted = !!v; }
export function tone(ok) {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = ok ? 660 : 200;
    g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .2);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .22);
  } catch (e) { /* no sound */ }
}
export function buzz(ok) { try { if (!ok && navigator.vibrate) navigator.vibrate(40); } catch (e) { /* no vibration */ } }
