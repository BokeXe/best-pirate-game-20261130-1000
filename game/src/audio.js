// Procedural WebAudio: cannon boom, splash, coin chime and a soft sea loop. No audio files.
let ctx = null;
function ensure() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function noiseBurst(dur, freq, gain) {
  const c = ensure();
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(c.destination);
  src.start();
}
export function cannonSound() { noiseBurst(0.5, 320, 0.5); }
export function splashSound() { noiseBurst(0.3, 1400, 0.18); }
export function coinSound() {
  const c = ensure();
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(1180, c.currentTime);
  o.frequency.setValueAtTime(1560, c.currentTime + 0.07);
  g.gain.setValueAtTime(0.16, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.28);
  o.connect(g); g.connect(c.destination);
  o.start(); o.stop(c.currentTime + 0.3);
}
export function seaLoop() {
  const c = ensure();
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; data[i] = last * 2.4; }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = c.createGain(); g.gain.value = 0.05;
  src.connect(g); g.connect(c.destination);
  src.start();
}
