'use strict';
/* input.js — Entrada, clima, quebrar/colocar e controles touch */
function startPlay(isTouch) {
  if (!ready) return;
  everPlayed = true;
  audioInit(); if (AC && AC.state === 'suspended') AC.resume();
  if (isTouch || touchMode || !canvas.requestPointerLock) {
    touchMode = true; document.body.classList.add('touch', 'playing');
    locked = true; menu.style.display = 'none';
    if (typeof showTouchHelp === 'function') showTouchHelp();      // dicas dos gestos na 1a vez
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
  if (!locked) { for (const k in keys) keys[k] = false; held = -1; WPN.adsHeld = false; brk = null; ignite = null; if (ready) saveCurrentWorld(false); }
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
let weatherMode = 0, coldAmt = 0, rainAmt = 0, wetAmt = 0, weatherTimer = 180;
function cycleWeather() {
  weatherMode = (weatherMode + 1) % 3;
  weatherTimer = 180; dirtySave = true;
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
  if (typeof MAP !== 'undefined' && MAP.open) { if (e.code === 'KeyN' || e.code === 'Escape') closeMap(); return; }   // mapa aberto
  if (uiOpen) { if (e.code === 'KeyE' || e.code === 'Escape') closeUI(); else uiKey(e); return; }
  keys[e.code] = true;
  if (!locked) return;
  if (e.code === 'KeyE') openUI();
  if (e.code === 'KeyN') openMap();                                // mapa com teletransporte (map.js)
  if (e.code === 'KeyG') { creative = !creative; toast(creative ? 'Modo criativo' : 'Modo sobrevivência'); updateHotbar(); }
  if (e.code === 'KeyC') cycleWeather();
  if (e.code === 'KeyL') toggleAllLights();
  if (e.code === 'KeyK') toggleDirectLights();
  if (e.code === 'KeyO') cycleQuality();
  if (e.code === 'KeyP' || e.code === 'F5') { e.preventDefault(); OPT.cam = ((OPT.cam || 0) + 1) % 3; saveOptions(); toast(['Primeira pessoa', 'Terceira pessoa (por trás)', 'Terceira pessoa (de frente)'][OPT.cam]); }
  if (e.code === 'KeyV') {
    if (!POST.on) toast('Visual cinematográfico indisponível nesta placa de vídeo');
    else { OPT.cine = !OPT.cine; saveOptions(); toast(OPT.cine ? 'Visual cinematográfico (bloom, raios de luz, tons quentes)' : 'Visual clássico'); }
  }
  if (e.code === 'KeyF') { P.fly = !P.fly; P.vy = 0; }
  if (e.code === 'KeyR') weaponReload();                           // recarregar arma de fogo (weapons.js)
  if (e.code === 'KeyX') weaponLightToggle();                      // lanterna acoplada / lanterna tática
  if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) setSel(n - 1); }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') { R = Math.min(20, R + 1); OPT.dist = R; saveOptions(); }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') { R = Math.max(3, R - 1); OPT.dist = R; saveOptions(); }
  if (e.code === 'KeyT') { dayPaused = !dayPaused; dirtySave = true; toast(dayPaused ? 'Relógio parado' : 'Relógio andando'); }
  if (e.code === 'KeyY') { timeA += Math.PI * 2 / 24; dirtySave = true; }
  if (e.code === 'KeyB') shadowsOn = !shadowsOn;
  if (e.code === 'KeyH') document.body.classList.toggle('nohud');
  if (e.code === 'KeyM') { muted = !muted; if (master) master.gain.value = muted ? 0 : OPT.volume; }
  if (e.code === 'Comma') { fovBase = Math.max(50, fovBase - 4); OPT.fov = fovBase; saveOptions(); }
  if (e.code === 'Period') { fovBase = Math.min(110, fovBase + 4); OPT.fov = fovBase; saveOptions(); }
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.addEventListener('wheel', (e) => { if (locked) setSel(sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());

let held = -1, holdT = 0, target = null, brk = null, breakCool = 0, ignite = null, ignSndT = 0, breakChain = false, brkFxT = 0;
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
// objetos de vários blocos (models.js, prop): a peça quebrada guarda sua posição no conjunto, então a âncora e as demais peças são achadas por deslocamento
function removeProp(x, y, z, po) {
  const ax = x - po.dx, ay = y - po.dy, az = z - po.dz;
  for (const p of po.d.pieces[po.k]) { const cx = ax + p.dx, cy = ay + p.dy, cz = az + p.dz; if (getBlock(cx, cy, cz) === p.id) { if (cx !== x || cy !== y || cz !== z) spawnDebris(cx, cy, cz, p.id, 3); setBlock(cx, cy, cz, 0); } }
}
// coloca um objeto de vários blocos: a âncora vai na célula mirada e o resto se estende (girado para o jogador); precisa de todas as células livres
function placeProp(d, x, y, z) {
  const k = d.rot ? facingK(null) : 0, list = d.pieces[k];
  for (const p of list) { const cx = x + p.dx, cy = y + p.dy, cz = z + p.dz; if (cy < 0 || cy >= H || !freeCell(cx, cy, cz) || hitsPlayer(cx, cy, cz)) { toast('Sem espaço: o objeto ocupa ' + d.size[0] + '×' + d.size[2] + ' de base e ' + d.size[1] + ' de altura'); return false; } }
  for (const p of list) setBlock(x + p.dx, y + p.dy, z + p.dz, p.id);
  sndPlace(d.ids[0]); return true;
}
function mineBlock(x, y, z) {
  const b = getBlock(x, y, z); if (b <= 0 || b === 10) return;
  const tool = selTool(), toolId = selItem();
  if (MD.usage[b] && MD.usage[b].t === 'storage') dumpContainer(x, y, z, b);       // o conteúdo do armário cai no chão
  if (isDoor(b)) removeDoor(x, y, z, b);
  setBlock(x, y, z, 0); sndBreak(b); spawnDebris(x, y, z, b, 16);
  const pr = MD.pair[b];                                                           // porta, geladeira, guarda-roupa...: somem inteiros (1 item)
  if (pr && MD.pair[getBlock(x, y + pr.dy, z)]) setBlock(x, y + pr.dy, z, 0);
  const po = MD.propOf[b]; if (po) removeProp(x, y, z, po);                       // carro, poste, ônibus...: todas as peças do objeto somem juntas (1 item)
  if (!creative) {
    const d = dropOf(b, tool);
    if (d) spawnDrop(d[0], d[1], x + 0.5, y + 0.5, z + 0.5);   // o item cai no chão e é coletado ao chegar perto
    else if (b !== 11 && b !== 6 && b !== 9 && b !== 30) toast('Sem ferramenta adequada: nada foi coletado');
    // a ferramenta se desgasta ao quebrar blocos que oferecem resistência
    if (tool && (HARD[b] || 0) > 0 && invDamage(sel, 1)) { toast(NAMES[toolId] + ' quebrou!'); puff(500, 0.25, 0.7, 0.8); }
  }
}
// direção da frente do móvel: voltada para o jogador (ou para fora da parede clicada) -> rotação 0..3 (+z, +x, -z, -x)
function facingK(wallN) {
  const fx = wallN ? wallN[0] : Math.sin(P.yaw), fz = wallN ? wallN[1] : Math.cos(P.yaw);
  return Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : (fz > 0 ? 0 : 2);
}
const freeCell = (x, y, z) => { const q = getBlock(x, y, z); return q === 0 || isPlant(q) || q === 10; };
const hitsPlayer = (x, y, z) => x + 1 > P.x - HALF && x < P.x + HALF && z + 1 > P.z - HALF && z < P.z + HALF && y + 1 > P.y && y < P.y + HGT;
// coloca móvel/porta/eletro (models.js): gira para o jogador, peças altas ocupam 2 blocos
function placeModel(d) {
  const { px: x, py: y, pz: z } = target;
  if (!freeCell(x, y, z) || hitsPlayer(x, y, z)) return;
  let wn = null;
  if (d.wall) { const nx = x - target.x, nz = z - target.z; if (nx || nz) wn = [nx, nz]; }
  if (d.prop) { if (!placeProp(d, x, y, z)) return; }
  else if (d.door) {
    if (!placeDoorModel(d, x, y, z)) { toast('Sem espaço: a porta ocupa ' + d.cols + ' de largura × ' + d.rows + ' de altura'); return; }
  } else {
    const k = d.rot ? facingK(wn) : 0;
    if (d.tall && !freeCell(x, y + 1, z)) return;
    setBlock(x, y, z, d.ids[k]); if (d.tall) setBlock(x, y + 1, z, d.top[k]);
    sndPlace(d.ids[0]);
  }
  if (!creative) invTakeSlot(sel, 1);
}
function placeBlock(dir) {
  if (useBucket(dir || cam.f)) return;
  if (!target) return;
  if (!(keys.ShiftLeft || keys.ShiftRight) && useBlock(target)) return;       // usar porta/eletro/móvel (Shift+clique coloca ao lado)
  let id = selItem();
  if (id === undefined || !placeable(id)) return;
  if (MD.item[id]) { placeModel(MD.item[id]); return; }
  const { px: x, py: y, pz: z } = target, b = getBlock(x, y, z);
  // como no Minecraft, o resultado depende da FACE clicada: normal da face (nx,ny,nz) e altura do clique dentro do bloco
  const nx = target.px - target.x, ny = target.py - target.y, nz = target.pz - target.z, fyr = target.hy - Math.floor(target.hy);
  const upper = ny < 0 || (ny === 0 && fyr > 0.5);      // base de um bloco (ou metade de cima do lado) -> peça na metade de cima
  if (isPart(id) && id <= STAIR1) {                    // laje: em cima se clicou na base ou na metade de cima do lado; escada: vira para o jogador e fica de cabeça para baixo na metade de cima
    const k = (id - PART0) % 6, base = id - k;
    if (k < 2) {
      const tb = getBlock(target.x, target.y, target.z);   // laje sobre a metade livre de uma laje igual = bloco inteiro (laje dupla)
      if (isPart(tb) && tb <= STAIR1 && (tb - PART0) % 6 < 2 && Math.floor((tb - PART0) / 6) === Math.floor((id - PART0) / 6)) {
        const kb = (tb - PART0) % 6;
        if ((ny > 0 && kb === 0) || (ny < 0 && kb === 1) || (ny === 0 && ((kb === 0 && fyr > 0.5) || (kb === 1 && fyr <= 0.5)))) {
          setBlock(target.x, target.y, target.z, PART_MATS[Math.floor((tb - PART0) / 6)]); sndPlace(id);
          if (!creative) invTakeSlot(sel, 1);
          return;
        }
      }
      id = base + (upper ? 1 : 0);
    } else {
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); id = base + 2 + (Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3));
      if (upper && MD.stairInv[id]) id = MD.stairInv[id];
    }
  } else if (MD.pillar[id]) {                          // tronco e coluna: o eixo segue a face clicada (topo/base = em pé, lado = deitado)
    if (nx !== 0) id = MD.pillar[id][0]; else if (nz !== 0) id = MD.pillar[id][1];
  }
  if (b !== 0 && b !== 10 && !isPlant(b)) return;
  if (!isPlant(id) && hitsPlayer(x, y, z)) return;
  setBlock(x, y, z, id); sndPlace(id);
  if (!creative) invTakeSlot(sel, 1);   // consome da pilha que está na mão
}
canvas.addEventListener('mousedown', (e) => {
  if (!locked || touchMode) return;
  if (e.button === 2 && isWeapon(selItem())) { WPN.adsHeld = true; return; }   // arma na mão: clique direito = mirar (weapons.js)
  if (e.button === 2) {
    if (selItem() === 132 && refuelLantern()) { /* lanterna de mão: reabastece com carvão */ }
    else if (selItem() === 106) { held = 3; }
    else { placeBlock(); held = 2; holdT = 0.28; }
  } else if (e.button === 0) {
    // clique esquerdo sempre quebra (como no Minecraft); usar é no clique direito
    held = 0; breakChain = false;                     // o 1º bloco leva o tempo cheio; segurando, os seguintes saem mais rápido (criativo)
  }
  else if (e.button === 1 && target) { const tb = getBlock(target.x, target.y, target.z), i = invFindHotbar(MD.canon[tb] !== undefined ? MD.canon[tb] : tb); if (i >= 0) setSel(i); }
});
document.addEventListener('mouseup', (e) => { if (e.button === 2) WPN.adsHeld = false; held = -1; brk = null; ignite = null; brkEl.style.display = 'none'; brkBar.style.background = '#ffd98a'; });
