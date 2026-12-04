'use strict';
/* interact.js — usar portas, eletrodomésticos e móveis (models.js define o tipo de uso de cada bloco em MD.usage).
   Clique direito na FRENTE do móvel usa (Shift+clique direito coloca ao lado); clique esquerdo quebra.
   Portas: qualquer face. Armários, geladeira, guarda-roupa, rack...: guardam itens (27 slots, salvos com o mundo). */
const FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];                   // rotação k -> direção (dx, dz) da frente do móvel
const FRONT_ONLY = { storage: 1, stove: 1, oven: 1, tv: 1, washer: 1 };
const conts = new Map();                                            // "x,y,z" (célula de baixo) -> 27 slots de um móvel de armazenamento
let sitting = null;                                                 // { x, y, z, k } enquanto o jogador está sentado
const CONT_SIZE = 27;

// ---------- portas de vários blocos ----------
// origem (canto de menor x/z, linha de baixo) e células de uma porta a partir de uma peça
function doorCells(x, y, z, b) {
  const di = MD.doorOf[b], d = MD.byKey[di.key], cells = [], ax = di.s >> 1;      // ax 0: a porta corre ao longo de x; 1: ao longo de z
  const ox = ax === 0 ? x - di.c : x, oz = ax === 0 ? z : z - (d.cols - 1 - di.c), oy = y - di.r;
  for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) cells.push([ax === 0 ? ox + c : ox, oy + r, ax === 0 ? oz : oz + (d.cols - 1 - c), r, c]);
  return { d, cells, ax };
}
function toggleDoor(x, y, z) {
  const b = getBlock(x, y, z); if (!isDoor(b)) return false;
  const { d, cells } = doorCells(x, y, z, b);
  for (const [cx, cy, cz] of cells) { const q = getBlock(cx, cy, cz); if (isDoor(q)) setBlock(cx, cy, cz, doorToggled(q)); }
  puff(380 + (d.itemId % 3) * 40, 0.14, 0.5, 0.8);
  return true;
}
function removeDoor(x, y, z, b) {                                   // quebrar uma peça remove a porta toda (1 item)
  for (const [cx, cy, cz] of doorCells(x, y, z, b).cells) if (isDoor(getBlock(cx, cy, cz))) setBlock(cx, cy, cz, 0);
}
// coloca uma porta (cols × rows) com o canto inferior no bloco clicado; o eixo vem de para onde o jogador olha
function placeDoorModel(d, x, y, z) {
  const ax = Math.abs(Math.sin(P.yaw)) > Math.abs(Math.cos(P.yaw)) ? 1 : 0;        // olhando em x => a porta corre ao longo de z (parede com normal x)
  const st = ax === 1 ? 2 : 0, cells = [];
  for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) cells.push([ax === 0 ? x + c : x, y + r, ax === 0 ? z : z + (d.cols - 1 - c), r, c]);
  for (const [cx, cy, cz, r] of cells) {
    if (!freeCell(cx, cy, cz) || hitsPlayer(cx, cy, cz)) return false;
    if (r === 0) { const below = getBlock(cx, cy - 1, cz); if (below === 0 || below === 10 || isPlant(below) || below === -1) return false; }
  }
  for (const [cx, cy, cz, r, c] of cells) setBlock(cx, cy, cz, d.ids[r][c][st]);
  sndPlace(7); return true;
}

// ---------- armazenamento ----------
const contKey = (x, y, z) => x + ',' + y + ',' + z;
function baseCell(x, y, z, b) { const pr = MD.pair[b]; return pr && pr.dy < 0 ? [x, y - 1, z] : [x, y, z]; }   // peças altas guardam na célula de baixo
function openContainer(x, y, z, b) {
  const [bx, by, bz] = baseCell(x, y, z, b), key = contKey(bx, by, bz);
  let slots = conts.get(key); if (!slots) conts.set(key, slots = new Array(CONT_SIZE).fill(null));
  contOpen = { key, slots, title: NAMES[b] };
  openUI(); sfx('pick'); puff(700, 0.08, 0.3, 1);
}
function dumpContainer(x, y, z, b) {                                // móvel quebrado: o conteúdo cai no chão
  const [bx, by, bz] = baseCell(x, y, z, b), key = contKey(bx, by, bz), slots = conts.get(key);
  if (!slots) return;
  for (const s of slots) if (s) spawnDrop(s.id, s.count, x + 0.5, y + 0.6, z + 0.5, s.dur !== undefined ? { dur: s.dur } : undefined);
  conts.delete(key); dirtySave = true;
}
const contSerialize = () => [...conts].filter(([k, s]) => s.some(Boolean));

// ---------- sentar ----------
function sitOn(x, y, z, u) {
  if (sitting) return;
  const f = FRONT[u.k];
  sitting = { x, y, z, k: u.k };
  P.x = x + 0.5; P.z = z + 0.5; P.y = y + u.h - 0.9; P.vx = P.vy = P.vz = 0; P.fly = false;
  P.yaw = Math.atan2(-f[0], -f[1]);
  toast('Sentado (qualquer tecla de movimento levanta)');
}
function standUp() {
  const s = sitting; if (!s) return; sitting = null;
  const f = FRONT[s.k], cand = [[f[0] * 0.9, f[1] * 0.9], [-f[0] * 0.9, -f[1] * 0.9], [-f[1] * 0.9, f[0] * 0.9], [f[1] * 0.9, -f[0] * 0.9], [0, 0]];
  for (const [dx, dz] of cand) {
    const nx = s.x + 0.5 + dx, nz = s.z + 0.5 + dz;
    if (!collides(nx, s.y + 0.02, nz)) { P.x = nx; P.z = nz; P.y = s.y + 0.02; P.vy = 0; return; }
  }
  P.x = s.x + 0.5; P.z = s.z + 0.5; P.y = s.y + 1.1; P.vy = 0;
}

// ---------- usar ----------
const slotItem = () => inv.slots[sel];
function cookInHand(label) {                                        // carne crua na mão vira carne assada
  const s = slotItem(); if (!s || s.id !== 107) return false;
  if (!creative) invTakeSlot(sel, 1);
  if (invAdd(108, 1) > 0) spawnDrop(108, 1, P.x, P.y + 1, P.z);
  toast(label + ': carne assada'); puff(4200, 0.5, 0.18, 0.5);
  return true;
}
function frontHit(t, u) { const f = FRONT[u.k]; return t.py === t.y && t.px - t.x === f[0] && t.pz - t.z === f[1]; }
function swapPair(x, y, z, b) {                                     // alterna ligado/desligado (e a outra metade de peças altas)
  const o = MD.alt[b]; if (o === undefined) return false;
  setBlock(x, y, z, o);
  const pr = MD.pair[b];
  if (pr) { const ob = getBlock(x, y + pr.dy, z); if (MD.alt[ob] !== undefined) setBlock(x, y + pr.dy, z, MD.alt[ob]); }
  return true;
}
// `dry`: só diz se o bloco seria usado (para decidir entre usar e quebrar no clique esquerdo)
// a chuva alcança a célula? (nada sólido acima dela até o céu; plantas não protegem)
function rainExposed(x, y, z) {
  if (typeof rainAmt === 'undefined' || rainAmt < 0.4) return false;
  for (let yy = y + 1; yy < H; yy++) { const b = getBlock(x, yy, z); if (b === -1) return false; if (b !== 0 && !isPlant(b)) return false; }
  return true;
}
// fogo exposto à chuva se apaga aos poucos (fogueira vira fogueira apagada; lareira desliga as duas metades)
let douseT = 0, douseMsgT = 0;
function rainDouseFires(dt) {
  douseMsgT -= dt;
  if (typeof rainAmt === 'undefined' || rainAmt < 0.5) return;
  douseT -= dt; if (douseT > 0) return; douseT = 1;
  const px = Math.floor(P.x), pz = Math.floor(P.z);
  for (let dz = -22; dz <= 22; dz++) for (let dx = -22; dx <= 22; dx++) {
    const x = px + dx, z = pz + dz; let y = H - 1, b = 0;
    for (; y > 0; y--) { b = getBlock(x, y, z); if (b === -1) break; if (b !== 0) break; }
    if (b <= 0) continue;
    const lit = b === 30 || (MD.usage[b] && MD.usage[b].t === 'fire' && MD.emit[b] > 0);
    if (!lit || Math.random() > 0.35 * rainAmt) continue;
    setBlock(x, y, z, MD.alt[b]);
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = getBlock(x + ax, y, z + az); if (nb > 0 && MD.usage[nb] && MD.usage[nb].t === 'fire' && MD.emit[nb] > 0) setBlock(x + ax, y, z + az, MD.alt[nb]); }
    puff(3200, 0.6, 0.18, 0.5);                                         // chiado da brasa molhada
    if (douseMsgT <= 0) { toast('A chuva apagou o fogo'); douseMsgT = 40; }
  }
}
// lanterna de mão: ilumina enquanto está na mão; no sobrevivência queima carvão (durabilidade = segundos de combustível)
let lanternAcc = 0, lanternWarn = false;
function handLantern(dt) {
  const s = inv.slots[sel];
  if (!s || s.id !== 132) return false;
  if (creative) return true;                                            // criativo: infinita
  if (!(s.dur > 0)) { if (!lanternWarn) { toast('Lanterna sem combustível: clique direito com carvão no inventário'); lanternWarn = true; } return false; }
  lanternWarn = false;
  lanternAcc += dt;
  if (lanternAcc >= 1) { lanternAcc -= 1; s.dur = Math.max(0, s.dur - 1); if (s.dur % 5 === 0 || s.dur === 0) invChanged(); }
  return true;
}
function refuelLantern() {
  const s = inv.slots[sel];
  if (!s || s.id !== 132) return false;
  if (creative) { toast('No modo criativo a lanterna não gasta'); return true; }
  if (s.dur >= LANTERN_FUEL) { toast('A lanterna já está cheia'); return true; }
  if (!(inv.n[101] > 0)) { toast('Precisa de 1 carvão para reabastecer a lanterna'); return true; }
  invTake(101, 1); s.dur = LANTERN_FUEL; invChanged(); toast('Lanterna reabastecida (1 carvão = 10 min)'); puff(1800, 0.12, 0.3, 1.0);
  return true;
}
function useBlock(t, dry) {
  if (!t) return false;
  const { x, y, z } = t, b = getBlock(x, y, z);
  if (b <= 0) return false;
  if (isDoor(b)) return dry ? true : toggleDoor(x, y, z);
  const u = MD.usage[b]; if (!u) return false;
  if (FRONT_ONLY[u.t] && !frontHit(t, u)) return false;
  if (dry) return true;
  switch (u.t) {
    case 'lamp': swapPair(x, y, z, b); puff(2000, 0.05, 0.35, 4); return true;
    case 'switch': swapPair(x, y, z, b); puff(2600, 0.03, 0.3, 3); return true;   // interruptor: o setBlock recalcula a rede (power.js)
    case 'fire': {                                                     // fogueira e lareira: apaga/acende (lareira: as duas metades juntas)
      const on = MD.emit[b] > 0 || b === 30;
      if (!on) {
        if (rainExposed(x, y, z)) { toast('Está chovendo aqui: o fogo não pega'); puff(3000, 0.3, 0.2, 0.6); return true; }
        if (b !== 30 && MD.alt[b] === 30 && !creative && selItem() !== 106) { toast('Segure o acendedor manual para acender a fogueira'); return true; }
        if (b !== 30 && MD.alt[b] === 30 && !creative && invDamage(sel, 1)) toast('O acendedor gastou');   // gasta um uso do acendedor
      }
      swapPair(x, y, z, b);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nb = getBlock(x + dx, y, z + dz);
        if (nb > 0 && MD.usage[nb] && MD.usage[nb].t === 'fire' && (MD.emit[nb] > 0) === on) setBlock(x + dx, y, z + dz, MD.alt[nb]);
      }
      const nm = b === 30 || MD.alt[b] === 30 ? 'Fogueira' : 'Lareira';
      puff(on ? 700 : 300, on ? 0.4 : 0.8, 0.3, 0.6); toast(on ? nm + ' apagada' : nm + ' acesa'); return true;
    }
    case 'tv': { const on = MD.emit[b] > 0; swapPair(x, y, z, b); puff(on ? 260 : 520, 0.25, 0.3, 0.8); toast(on ? 'TV desligada' : 'TV ligada'); return true; }
    case 'stove': {
      if (cookInHand('Fogão')) return true;
      const on = MD.emit[b] > 0; swapPair(x, y, z, b);
      puff(on ? 900 : 3800, on ? 0.15 : 0.7, on ? 0.25 : 0.12, 0.6); toast(on ? 'Bocas desligadas' : 'Bocas acesas · segure carne crua e clique para assar');
      return true;
    }
    case 'oven': if (!cookInHand('Forno')) { toast('Segure carne crua e clique para assar'); puff(1500, 0.08, 0.3, 2); } return true;
    case 'storage': openContainer(x, y, z, b); return true;
    case 'bed': {
      const ph = ((timeA % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (ph < Math.PI * 0.9) { toast('Só dá para dormir à noite'); return true; }
      timeA = Math.ceil(timeA / (Math.PI * 2)) * Math.PI * 2 + 0.4; dirtySave = true;
      toast('Você dormiu. Bom dia!'); puff(500, 0.6, 0.3, 0.5); return true;
    }
    case 'seat': sitOn(x, y, z, u); return true;
    case 'tap': {
      const s = slotItem();
      if (s && s.id === 129) { inv.slots[sel] = { id: 130, count: 1 }; invChanged(); toast('Balde cheio de água'); }
      else toast('Água corrente');
      puff(2600, 0.5, 0.22, 0.5); return true;
    }
    case 'toilet': puff(500, 0.9, 0.5, 0.4); toast('Descarga'); return true;
    case 'washer': puff(320, 0.9, 0.3, 0.5); toast('Lavando…'); return true;
  }
  return false;
}

// luzes ao redor (raio 40): `kind` filtra ('direct' = spots/plafons/pendentes; 'indirect' = sancas, abajures, arandelas, luminárias de piso; vazio = todas).
// Se alguma estiver acesa, apaga todas as do filtro; senão acende.
function toggleLights(kind, label) {
  const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z), lamps = [];
  let anyOn = false;
  for (let dy = -20; dy <= 20; dy++) for (let dz = -40; dz <= 40; dz++) for (let dx = -40; dx <= 40; dx++) {
    const x = px + dx, y = py + dy, z = pz + dz, b = getBlock(x, y, z), u = b > 0 ? MD.usage[b] : null;
    if (((u && u.t === 'lamp') || MD.lampLike[b]) && MD.alt[b] !== undefined && (!kind || (u && u.kind === kind))) { lamps.push([x, y, z, b]); if (MD.emit[b] > 0) anyOn = true; }
  }
  if (!lamps.length) { toast('Nenhuma luminária ' + label + ' por perto'); return; }
  let n = 0;
  for (const [x, y, z, b] of lamps) if ((MD.emit[b] > 0) === anyOn) { setBlock(x, y, z, MD.alt[b]); n++; }
  toast((anyOn ? 'Luzes ' + label + ' apagadas' : 'Luzes ' + label + ' acesas') + ' (' + n + ')'); puff(2000, 0.06, 0.35, 4);
}
const toggleAllLights = () => toggleLights(null, '');
const toggleDirectLights = () => toggleLights('direct', 'diretas');
