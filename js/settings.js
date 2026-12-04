'use strict';
/* settings.js — qualidade gráfica (Auto / Baixa / Média / Alta), resolução dinâmica e persistência */

// Parallax (pomMax) desligado nos 3 presets: com relevo em degraus quadrados ele serrilhava as bordas; o relevo vem do mapa de normais, estável. Cada preset controla o custo por pixel (autossombra), a sombra, a escala de render e a distância.
const QUALITY = {
  low:  { label: 'Baixa', scale: 0.6,  mobMax: 5, shadowSize: 1024, shadows: false, pomMax: 0,  pomMin: 0,  pomDist: 0,  selfSteps: 0, R: 5, plantR: 42, shadowEvery: 3 },
  med:  { label: 'Média', scale: 0.85, mobMax: 9, shadowSize: 1024, shadows: true,  pomMax: 0,  pomMin: 0,  pomDist: 0,  selfSteps: 0, R: 7, plantR: 60, shadowEvery: 3 },
  high: { label: 'Alta',  scale: 1.0,  mobMax: 14, shadowSize: 2048, shadows: true,  pomMax: 0,  pomMin: 0,  pomDist: 0,  selfSteps: 0, R: 8, plantR: 78, shadowEvery: 2 }
};
const QUALITY_MODES = ['auto', 'low', 'med', 'high'];

// Q é o estado vigente consumido pelo renderizador (main.js).
const Q = Object.assign({ mode: 'auto', name: 'high', tag: '', auto: true, minScale: 0.5 }, QUALITY.high);

// no modo Auto, começa pelo preset que combina com o aparelho e ajusta a resolução em tempo real
function detectBaseQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  if (touchMode) return 'low';
  return cores <= 4 ? 'med' : 'high';
}

function setQuality(mode, silent) {
  if (!QUALITY_MODES.includes(mode)) mode = 'auto';
  const name = mode === 'auto' ? detectBaseQuality() : mode;
  const p = QUALITY[name];
  const sizeChanged = p.shadowSize !== SM;
  Object.assign(Q, p);
  Q.mode = mode; Q.name = name; Q.auto = mode === 'auto';
  Q.tag = mode === 'auto' ? 'Auto (' + p.label + ')' : p.label;
  R = p.R; OPT.dist = null;           // distância volta a ser definida pelo preset
  shadowsOn = p.shadows;
  if (sizeChanged) allocShadow(p.shadowSize);
  try { localStorage.setItem('voxelhd.quality', mode); } catch (e) { /* armazenamento indisponível */ }
  document.querySelectorAll('#quality-box button').forEach((b) => b.classList.toggle('on', b.dataset.q === mode));
  if (!silent) toast('Qualidade: ' + Q.tag);
}
function cycleQuality() { setQuality(QUALITY_MODES[(QUALITY_MODES.indexOf(Q.mode) + 1) % QUALITY_MODES.length]); }

// Resolução dinâmica (só no modo Auto): reduz a escala se o FPS cair, devolve aos poucos se sobrar folga.
let _lowN = 0, _highN = 0;
function downTier() {
  const order = ['high', 'med', 'low'], i = order.indexOf(Q.name);
  if (i < 0 || i >= order.length - 1) return;
  const next = order[i + 1], p = QUALITY[next], keepScale = Q.scale, sizeChanged = p.shadowSize !== SM;
  Object.assign(Q, p);
  Q.scale = keepScale; Q.name = next; Q.tag = 'Auto (' + p.label + ')';
  R = Math.min(R, p.R); shadowsOn = p.shadows;
  if (sizeChanged) allocShadow(p.shadowSize);
  toast('Auto: qualidade reduzida para ' + p.label + ' (FPS baixo)');
}
function adaptQuality(f) {
  if (!Q.auto || !ready || !locked || document.hidden) { _lowN = _highN = 0; return; }
  if (f < 40) { _lowN++; _highN = 0; }
  else if (f >= 57) { _highN++; _lowN = 0; }
  else { _lowN = _highN = 0; }
  if (_lowN >= 2) {                                   // ~1 s abaixo de 40 FPS
    _lowN = 0;
    if (Q.scale > Q.minScale + 0.01) Q.scale = Math.max(Q.minScale, +(Q.scale - 0.1).toFixed(2));
    else downTier();
  } else if (_highN >= 8 && Q.scale < 1) {            // ~4 s folgados
    _highN = 0; Q.scale = Math.min(1, +(Q.scale + 0.05).toFixed(2));
  }
}

// Opções do jogador (menu Opções): sensibilidade, FOV, volume, distância, balanço da câmera, FPS na tela
const OPT = { sens: 1, fov: 72, volume: 0.55, dist: null, bob: true, fps: true, cine: true, hand: true, cam: 0 };   // cam: 0 primeira pessoa, 1 terceira por trás, 2 terceira de frente   // hand: mão e item em primeira pessoa   // cine: visual cinematográfico (post.js)
function loadOptions() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('voxelhd.options') || '{}') || {}; } catch (e) { saved = {}; }
  for (const k of ['sens', 'fov', 'volume', 'bob', 'fps', 'cine', 'hand', 'cam']) if (saved[k] !== undefined) OPT[k] = saved[k];
  return saved;
}
function saveOptions() { try { localStorage.setItem('voxelhd.options', JSON.stringify(OPT)); } catch (e) { /* ignora */ } }
function applyOptions() {
  fovBase = OPT.fov;
  if (master) master.gain.value = muted ? 0 : OPT.volume;
  const d = document.getElementById('dbg'); if (d) d.style.display = OPT.fps ? '' : 'none';
}

// UI do menu + restauração da escolha salva
(function () {
  const box = document.getElementById('quality-box');
  if (box) {
    box.addEventListener('click', (e) => e.stopPropagation());
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setQuality(b.dataset.q)));
  }
  const savedOpt = loadOptions();
  let saved = 'auto';
  try { saved = localStorage.getItem('voxelhd.quality') || 'auto'; } catch (e) { /* ignora */ }
  setQuality(saved, true);
  if (typeof savedOpt.dist === 'number') { OPT.dist = savedOpt.dist; R = savedOpt.dist; }
  applyOptions();
})();
