'use strict';
/* fluids.js — água que flui: cai, se espalha até 7 blocos (nível decrescente) e seca quando perde o suprimento.
   Fonte = bloco de água SEM entrada em `flow` (oceano, lagos gerados). Água corrente guarda o nível (1..7) em `flow`.
   Água corrente não é salva no mundo (é derivada): ao recarregar, ela volta a fluir onde existem buracos escavados. */
const flow = new Map();               // "x,y,z" -> nível da água corrente
const fluidQ = new Map();             // "x,y,z" -> [x, y, z, tentativas]: células a reavaliar
let fluidT = 0;
const FL_STEP = 0.18, FL_BATCH = 160, FL_QMAX = 6000, FL_RETRY = 30, FL_MAXCELLS = 5000;   // teto de água corrente (protege o desempenho em encostas longas)
const fk = (x, y, z) => x + ',' + y + ',' + z;
const FL_H = [[1, 0], [-1, 0], [0, 1], [0, -1]];       // vizinhos horizontais

function fluidQueue(x, y, z) {
  const k = fk(x, y, z);
  if (!fluidQ.has(k) && fluidQ.size < FL_QMAX) fluidQ.set(k, [x, y, z, 0]);
}
// reavalia a célula e seus vizinhos (chamado quando um bloco muda)
function fluidPoke(x, y, z) {
  fluidQueue(x, y, z); fluidQueue(x + 1, y, z); fluidQueue(x - 1, y, z);
  fluidQueue(x, y + 1, z); fluidQueue(x, y - 1, z); fluidQueue(x, y, z + 1); fluidQueue(x, y, z - 1);
}
const waterLevelAt = (x, y, z) => {
  if (getBlock(x, y, z) !== 10) return 0;
  const l = flow.get(fk(x, y, z)); return l === undefined ? 8 : l;     // 8 = fonte
};
const fluidFree = (x, y, z) => { const b = getBlock(x, y, z); return b === 0 || isPlant(b); };

function putFlow(x, y, z, level) {
  if (flow.size >= FL_MAXCELLS && !flow.has(fk(x, y, z))) return;
  flow.set(fk(x, y, z), level);
  setBlock(x, y, z, 10, true);                                          // true = não registra como edição do jogador
  fluidQueue(x, y, z);
}

function fluidEval(x, y, z) {
  const b = getBlock(x, y, z);
  if (b === -1) return false;                                           // chunk ainda não carregado: tenta de novo
  if (b !== 10) return true;
  const k = fk(x, y, z), src = !flow.has(k);
  let level = src ? 8 : flow.get(k);
  if (!src) {                                                           // água corrente: precisa de suprimento
    let sup = waterLevelAt(x, y + 1, z) > 0 ? 7 : 0;                    // vinda de cima (cai com nível 7)
    for (const [dx, dz] of FL_H) { const nl = waterLevelAt(x + dx, y, z + dz); if (nl - 1 > sup) sup = nl - 1; }
    if (sup <= 0) {                                                     // secou
      flow.delete(k); setBlock(x, y, z, 0, true); fluidPoke(x, y, z); return true;
    }
    if (sup !== level) { flow.set(k, sup); level = sup; fluidPoke(x, y, z); }
  }
  const below = getBlock(x, y - 1, z);
  if (below === -1) return false;
  if (fluidFree(x, y - 1, z)) { putFlow(x, y - 1, z, 7); return true; }  // cai
  if (!src && below === 10) return true;                                 // corrente sobre outra água: não espalha em lâmina
  if (level > 1) {
    for (const [dx, dz] of FL_H) {
      const nx = x + dx, nz = z + dz;
      if (fluidFree(nx, y, nz)) putFlow(nx, y, nz, level - 1);
      else if (getBlock(nx, y, nz) === 10 && flow.has(fk(nx, y, nz)) && flow.get(fk(nx, y, nz)) < level - 1) {
        flow.set(fk(nx, y, nz), level - 1); fluidQueue(nx, y, nz);       // água mais forte chegando: sobe o nível
      }
    }
  }
  return true;
}

function tickFluids(dt) {
  fluidT += dt;
  if (fluidT < FL_STEP || !fluidQ.size) return;
  fluidT = 0;
  let n = 0;
  for (const [k, c] of [...fluidQ]) {
    if (n++ >= FL_BATCH) break;
    fluidQ.delete(k);
    if (!fluidEval(c[0], c[1], c[2]) && c[3] < FL_RETRY) fluidQ.set(k, [c[0], c[1], c[2], c[3] + 1]);
  }
}
function fluidReset() { flow.clear(); fluidQ.clear(); fluidT = 0; }
