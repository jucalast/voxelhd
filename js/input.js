'use strict';
/* input.js — Entrada, clima, quebrar/colocar e controles touch */
function startPlay(isTouch) {
  if (!ready) return;
  everPlayed = true;
  audioInit(); if (AC && AC.state === 'suspended') AC.resume();
  if (isTouch || touchMode || !canvas.requestPointerLock) {
    touchMode = true; document.body.classList.add('touch', 'playing');
    locked = true; menu.style.display = 'none';
  } else {
    touchMode = false; document.body.classList.remove('touch', 'playing');
    if (canvas.requestPointerLock) {
      try { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch {}
    }
  }
}
const btnPlay = document.getElementById('btn-play');
btnPlay.addEventListener('click', (e) => {
  e.stopPropagation();
  const isT = e.pointerType === 'touch' || (e.pointerType !== 'mouse' && touchMode);
  startPlay(isT);
});
menu.addEventListener('click', (e) => {
  const isT = e.pointerType === 'touch' || (e.pointerType !== 'mouse' && touchMode);
  startPlay(isT);
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!uiOpen && !touchMode) menu.style.display = locked ? 'none' : 'flex';
  if (!locked) { for (const k in keys) keys[k] = false; held = -1; brk = null; ignite = null; if (ready) saveCurrentWorld(false); }
});
let fovCur = 72;
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  const s = 0.0021 * (fovCur / 72) * OPT.sens;
  P.yaw -= e.movementX * s;
  P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - e.movementY * s));
});
let dayPaused = false, timeA = 1.15, shadowsOn = true;
const WEATHER_NAMES = ['Tempo bom', 'Dia frio', 'Chuva fria'];
let weatherMode = 0, coldAmt = 0, rainAmt = 0, weatherTimer = 180;
function cycleWeather() {
  weatherMode = (weatherMode + 1) % 3;
  weatherTimer = 180;
  toast('Clima: ' + WEATHER_NAMES[weatherMode]);
}
document.addEventListener('keydown', (e) => {
  // digitando num campo de texto (busca, nome do mundo): os atalhos do jogo não devem disparar
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') {
    if (e.code === 'Escape') e.target.blur();
    return;
  }
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (uiOpen) { if (e.code === 'KeyE' || e.code === 'Escape') closeUI(); else uiKey(e); return; }
  keys[e.code] = true;
  if (!locked) return;
  if (e.code === 'KeyE') openUI();
  if (e.code === 'KeyG') { creative = !creative; toast(creative ? 'Modo criativo' : 'Modo sobrevivência'); updateHotbar(); }
  if (e.code === 'KeyC') cycleWeather();
  if (e.code === 'KeyO') cycleQuality();
  if (e.code === 'KeyF') { P.fly = !P.fly; P.vy = 0; }
  if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) setSel(n - 1); }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') { R = Math.min(20, R + 1); OPT.dist = R; saveOptions(); }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') { R = Math.max(3, R - 1); OPT.dist = R; saveOptions(); }
  if (e.code === 'KeyT') dayPaused = !dayPaused;
  if (e.code === 'KeyY') timeA += Math.PI * 2 / 24;
  if (e.code === 'KeyB') shadowsOn = !shadowsOn;
  if (e.code === 'KeyH') document.body.classList.toggle('nohud');
  if (e.code === 'KeyM') { muted = !muted; if (master) master.gain.value = muted ? 0 : OPT.volume; }
  if (e.code === 'Comma') { fovBase = Math.max(50, fovBase - 4); OPT.fov = fovBase; saveOptions(); }
  if (e.code === 'Period') { fovBase = Math.min(110, fovBase + 4); OPT.fov = fovBase; saveOptions(); }
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.addEventListener('wheel', (e) => { if (locked) setSel(sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());

let held = -1, holdT = 0, target = null, brk = null, breakCool = 0, ignite = null, ignSndT = 0;
const brkEl = document.getElementById('brk'), brkBar = brkEl.firstChild;
function spawnSpark(x, y, z, n) {
  if (!window._sparks) window._sparks = [];
  for (let i = 0; i < n; i++) if (window._sparks.length < 120) {
    window._sparks.push({
      x: x + (Math.random() - 0.5) * 0.25, y: y + 0.08, z: z + (Math.random() - 0.5) * 0.25,
      vx: (Math.random() - 0.5) * 1.6, vy: 1.0 + Math.random() * 1.8, vz: (Math.random() - 0.5) * 1.6,
      t: 0, max: 0.35 + Math.random() * 0.45, sz: 0.045
    });
  }
}
function mineBlock(x, y, z) {
  const b = getBlock(x, y, z); if (b <= 0 || b === 10) return;
  const tool = selTool(), toolId = selItem();
  setBlock(x, y, z, 0); sndBreak(b);
  if (!creative) {
    const d = dropOf(b, tool);
    if (d) spawnDrop(d[0], d[1], x + 0.5, y + 0.5, z + 0.5);   // o item cai no chão e é coletado ao chegar perto
    else if (b !== 11 && b !== 6 && b !== 9 && b !== 30) toast('Sem ferramenta adequada: nada foi coletado');
    // a ferramenta se desgasta ao quebrar blocos que oferecem resistência
    if (tool && (HARD[b] || 0) > 0 && invDamage(sel, 1)) { toast(NAMES[toolId] + ' quebrou!'); puff(500, 0.25, 0.7, 0.8); }
  }
}
function placeBlock() {
  if (!target) return;
  const id = selItem();
  if (id === undefined || id >= 100) return;
  const { px: x, py: y, pz: z } = target, b = getBlock(x, y, z);
  if (b !== 0 && b !== 10 && !isPlant(b)) return;
  if (!isPlant(id) && x + 1 > P.x - HALF && x < P.x + HALF && z + 1 > P.z - HALF && z < P.z + HALF && y + 1 > P.y && y < P.y + HGT) return;
  setBlock(x, y, z, id); sndPlace(id);
  if (!creative) invTakeSlot(sel, 1);   // consome da pilha que está na mão
}
canvas.addEventListener('mousedown', (e) => {
  if (!locked || touchMode) return;
  if (e.button === 2) {
    if (selItem() === 106) { held = 3; }
    else { placeBlock(); held = 2; holdT = 0.28; }
  } else if (e.button === 0) {
    held = 0;
    if (creative && target) { mineBlock(target.x, target.y, target.z); breakCool = 0.08; }
  }
  else if (e.button === 1 && target) { const i = invFindHotbar(getBlock(target.x, target.y, target.z)); if (i >= 0) setSel(i); }
});
document.addEventListener('mouseup', () => { held = -1; brk = null; ignite = null; brkEl.style.display = 'none'; brkBar.style.background = '#ffd98a'; });

// ---- controles touch para celular ----
const joyEl = document.getElementById('joy'), joyKnob = document.getElementById('joy-knob');
let joyId = null, lookId = null, lookLX = 0, lookLY = 0;
joyEl.addEventListener('touchstart', (e) => {
  e.preventDefault(); e.stopPropagation();
  const t = e.changedTouches[0]; joyId = t.identifier;
}, { passive: false });
joyEl.addEventListener('touchmove', (e) => {
  e.preventDefault(); e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === joyId) {
    const r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, maxR = r.width * 0.42;
    let dx = t.clientX - cx, dy = t.clientY - cy, d = Math.hypot(dx, dy);
    if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
    joyX = dx / maxR; joyY = dy / maxR;
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}, { passive: false });
const resetJoy = (e) => {
  for (const t of e.changedTouches) if (t.identifier === joyId) {
    joyId = null; joyX = 0; joyY = 0; joyKnob.style.transform = '';
  }
};
joyEl.addEventListener('touchend', resetJoy); joyEl.addEventListener('touchcancel', resetJoy);

canvas.addEventListener('touchstart', (e) => {
  if (!locked) return;
  for (const t of e.changedTouches) if (lookId === null) { lookId = t.identifier; lookLX = t.clientX; lookLY = t.clientY; }
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!locked) return;
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === lookId) {
    const s = 0.0042 * (fovCur / 72) * OPT.sens;
    P.yaw -= (t.clientX - lookLX) * s;
    P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - (t.clientY - lookLY) * s));
    lookLX = t.clientX; lookLY = t.clientY;
  }
}, { passive: false });
const resetLook = (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
canvas.addEventListener('touchend', resetLook); canvas.addEventListener('touchcancel', resetLook);

const bindHold = (id, down, up) => {
  const el2 = document.getElementById(id);
  el2.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); el2.classList.add('on'); down(); }, { passive: false });
  const end = (e) => { e.preventDefault(); el2.classList.remove('on'); up(); };
  el2.addEventListener('touchend', end, { passive: false }); el2.addEventListener('touchcancel', end, { passive: false });
};
bindHold('t-brk', () => {
  held = 0;
  if (creative && target) { mineBlock(target.x, target.y, target.z); breakCool = 0.08; }
}, () => { held = -1; brk = null; brkEl.style.display = 'none'; });
bindHold('t-plc', () => {
  if (selItem() === 106) { held = 3; }
  else { placeBlock(); held = 2; holdT = 0.28; }
}, () => { held = -1; ignite = null; brkEl.style.display = 'none'; brkBar.style.background = '#ffd98a'; });
bindHold('t-jump', () => { tJump = true; }, () => { tJump = false; });
bindHold('t-down', () => { tDown = true; }, () => { tDown = false; });
document.getElementById('t-inv').addEventListener('click', (e) => { e.stopPropagation(); openUI(); });
document.getElementById('t-fly').addEventListener('click', (e) => {
  e.stopPropagation(); P.fly = !P.fly; P.vy = 0;
  document.body.classList.toggle('flying', P.fly);
  toast(P.fly ? 'Voando' : 'Andando');
});
document.getElementById('t-mode').addEventListener('click', (e) => { e.stopPropagation(); creative = !creative; toast(creative ? 'Modo criativo' : 'Modo sobrevivência'); updateHotbar(); });
document.getElementById('t-wth').addEventListener('click', (e) => { e.stopPropagation(); cycleWeather(); });
document.getElementById('t-menu').addEventListener('click', (e) => {
  e.stopPropagation(); locked = false; document.body.classList.remove('playing');
  menu.style.display = 'flex'; saveCurrentWorld(false);
});
