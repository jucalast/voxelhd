'use strict';
/* menu.js — telas do menu (principal, mundos, opções, controles), logo animado e opções salvas */

const SCREENS = ['main', 'worlds', 'options', 'controls'];
let curScreen = 'main', everPlayed = false;

function showScreen(name) {
  curScreen = name;
  for (const s of SCREENS) {
    const e = document.getElementById('scr-' + s);
    if (e) e.hidden = s !== name;
  }
  if (name === 'worlds') renderWorlds();
  if (name === 'options') syncOptionsUI();
  updateMenuLabels();
}
function updateMenuLabels() {
  btnPlay.textContent = everPlayed ? '▶ Continuar' : '▶ Jogar';
  const tag = document.querySelector('.tagline');
  if (tag) tag.textContent = everPlayed ? 'jogo pausado' : 'construa · minere · fabrique';
}

// navegação: botões com data-go trocam de tela; cliques dentro dos painéis não iniciam o jogo
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); showScreen(b.dataset.go); }));
const btnMansion = document.getElementById('btn-mansion');
if (btnMansion) btnMansion.addEventListener('click', (e) => {         // teleporta e volta ao jogo
  e.stopPropagation();
  if (!ready || !gotoMansion()) return;
  btnPlay.click();
});
document.querySelectorAll('#menu .screen').forEach((s) => s.addEventListener('click', (e) => e.stopPropagation()));

// ao pausar (Esc) volta para a tela principal com "Continuar"
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) { everPlayed = true; return; }
  if (!uiOpen) showScreen('main');
});

// logo com blocos do jogo
(function () {
  const row = document.querySelector('.logo-blocks');
  if (!row) return;
  [1, 2, 3, 7, 23].forEach((id, i) => {
    const c = iconEl(id); c.style.animationDelay = (i * 0.18) + 's'; row.append(c);
  });
})();

/* ---------- opções ---------- */
const OPT_RANGES = [
  { id: 'o-sens', key: 'sens', fmt: (v) => v.toFixed(2) + '×' },
  { id: 'o-fov', key: 'fov', fmt: (v) => Math.round(v) + '°' },
  { id: 'o-vol', key: 'volume', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'o-dist', key: 'dist', fmt: (v) => Math.round(v) + ' chunks' }
];
const OPT_TOGGLES = [{ id: 'o-bob', key: 'bob' }, { id: 'o-fps', key: 'fps' }, { id: 'o-shadow', key: 'shadows' }];

const wBtn = document.getElementById('o-weather');
function optValue(key) { return key === 'dist' ? R : key === 'shadows' ? shadowsOn : OPT[key]; }
function syncOptionsUI() {
  for (const r of OPT_RANGES) {
    const inp = document.getElementById(r.id), out = document.getElementById(r.id + '-v'); if (!inp) continue;
    inp.value = optValue(r.key); out.textContent = r.fmt(+inp.value);
  }
  for (const t of OPT_TOGGLES) { const c = document.getElementById(t.id); if (c) c.checked = !!optValue(t.key); }
  document.querySelectorAll('#quality-box button').forEach((b) => b.classList.toggle('on', b.dataset.q === Q.mode));
  if (wBtn) wBtn.textContent = WEATHER_NAMES[weatherMode];
}
for (const r of OPT_RANGES) {
  const inp = document.getElementById(r.id); if (!inp) continue;
  inp.addEventListener('input', () => {
    const v = +inp.value;
    document.getElementById(r.id + '-v').textContent = r.fmt(v);
    if (r.key === 'dist') { OPT.dist = v; R = v; } else OPT[r.key] = v;
    applyOptions(); saveOptions();
  });
}
for (const t of OPT_TOGGLES) {
  const c = document.getElementById(t.id); if (!c) continue;
  c.addEventListener('change', () => {
    if (t.key === 'shadows') shadowsOn = c.checked; else OPT[t.key] = c.checked;
    applyOptions(); saveOptions();
  });
}

if (wBtn) wBtn.addEventListener('click', () => { cycleWeather(); wBtn.textContent = WEATHER_NAMES[weatherMode]; });

showScreen('main');
