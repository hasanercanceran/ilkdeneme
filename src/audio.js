// Prosedürel ses: dalga, rüzgâr, gövde gıcırtısı, yelken çırpıntısı (dış dosya gerektirmez)
export function createAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  const noise = (type) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (type === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s;
  };
  const chain = (src, filt, freq, q, gain) => { const f = ctx.createBiquadFilter(); f.type = filt; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = gain; src.connect(f); f.connect(g); g.connect(master); return { f, g }; };
  const sea = chain(noise('brown'), 'lowpass', 500, 0.7, 0.4);
  const wash = chain(noise('white'), 'bandpass', 900, 0.5, 0.0);
  const wind = chain(noise('white'), 'bandpass', 500, 0.8, 0.0);
  const flap = chain(noise('white'), 'highpass', 1500, 0.5, 0.0);
  const creak = ctx.createOscillator(); creak.type = 'sawtooth'; creak.frequency.value = 70;
  const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 220; cf.Q.value = 14; const cg = ctx.createGain(); cg.gain.value = 0;
  creak.connect(cf); cf.connect(cg); cg.connect(master); creak.start();
  return {
    ctx, master,
    update(t, o) {
      const now = ctx.currentTime, swell = 0.5 + 0.5 * Math.sin(t * 0.45);
      sea.g.gain.setTargetAtTime((0.25 + 0.2 * o.sea) * (0.7 + 0.5 * swell), now, 0.3); sea.f.frequency.setTargetAtTime(350 + 450 * o.sea, now, 0.3);
      wash.g.gain.setTargetAtTime(Math.min(0.5, o.speed * 0.028 * (0.6 + 0.8 * swell)) * (1 + o.sea), now, 0.2); wash.f.frequency.setTargetAtTime(700 + o.speed * 60, now, 0.2);
      wind.g.gain.setTargetAtTime(Math.min(0.5, (o.wind / 22) ** 2 * 0.7), now, 0.4); wind.f.frequency.setTargetAtTime(300 + o.wind * 45 + 120 * Math.sin(t * 0.7), now, 0.3);
      flap.g.gain.setTargetAtTime(o.luff * 0.18 * (0.5 + 0.5 * Math.sin(t * 9)), now, 0.1);
      cg.gain.setTargetAtTime(Math.min(0.05, o.sea * 0.035 + Math.abs(o.heel) * 0.05), now, 0.4); creak.frequency.setTargetAtTime(55 + 25 * Math.sin(t * 0.8) + o.heel * 40, now, 0.3);
    },
    thump() { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 60; g.gain.setValueAtTime(0.8, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6); o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.7); },
    mute(m) { master.gain.value = m ? 0 : 0.8; },
  };
}
