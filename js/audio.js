'use strict';
/* audio.js — Som sintetizado (Web Audio) */
/* ---------------------------------------------------------------------
   Som sintetizado
   --------------------------------------------------------------------- */
let AC = null, master = null, noiseBuf = null, rainGain = null, muted = false;
function audioInit() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : (typeof OPT !== 'undefined' ? OPT.volume : 0.55); master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = AC.createGain(); g.gain.value = 0.022;
    src.connect(lp); lp.connect(g); g.connect(master); src.start();
    const rSrc = AC.createBufferSource(); rSrc.buffer = noiseBuf; rSrc.loop = true;
    const rBp = AC.createBiquadFilter(); rBp.type = 'bandpass'; rBp.frequency.value = 1400; rBp.Q.value = 0.5;
    rainGain = AC.createGain(); rainGain.gain.value = 0;
    rSrc.connect(rBp); rBp.connect(rainGain); rainGain.connect(master); rSrc.start();
  } catch (e) { AC = null; }
}
function puff(freq, dur, vol, q) {
  if (!AC || muted) return;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * (0.9 + Math.random() * 0.2); f.Q.value = q || 1;
  const g = AC.createGain(), t = AC.currentTime;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const MATFREQ = { 1: 520, 2: 480, 3: 1500, 4: 900, 5: 800, 6: 2600, 7: 900, 8: 1700, 9: 3800, 10: 700, 11: 2800, 12: 2800, 13: 2800, 14: 2800, 15: 1300, 31: 700, 32: 1500, 33: 1900, 34: 1700, 35: 1500, 36: 450, 37: 2300, 38: 2500, 39: 3000, 40: 850, 41: 3800 };
for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) MATFREQ[PART0 + m * 6 + k] = MATFREQ[PART_MATS[m]];
for (let i = DOOR0; i <= PART1; i++) MATFREQ[i] = 850;
for (const id in MD.box) if (!MATFREQ[id]) MATFREQ[id] = MD.tool[id] === 'pick' ? 2000 : 900;     // móveis de metal tinem, de madeira batem
for (const id in MD.blk) MATFREQ[id] = 1700;
MATFREQ[98] = MATFREQ[99] = 1700;
const sndStep = (id) => puff(MATFREQ[id] || 1200, 0.09, 0.22, 0.9);
const sndBreak = (id) => { puff((MATFREQ[id] || 1200) * 0.7, 0.22, 0.6, 0.7); puff((MATFREQ[id] || 1200) * 1.6, 0.1, 0.3, 1.2); };
const sndTick = (id) => puff((MATFREQ[id] || 1200) * 1.1, 0.06, 0.3, 1.0);   // "toc" curto enquanto o bloco é quebrado
const sndPlace =(id) => puff((MATFREQ[id] || 1200) * 0.9, 0.12, 0.45, 1.0);
