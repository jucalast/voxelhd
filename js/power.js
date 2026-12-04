'use strict';
/* power.js — energia construível no estilo do redstone.
   CONDUTORES (MD.cond): fio, interruptor, bateria, conduítes embutidos (concreto, forro, piso, tijolo), corrente, cabo e laje do mezanino.
   Condutores encostados (6 vizinhos) formam uma REDE. Ela está ENERGIZADA se tiver um interruptor ligado ou uma bateria.
   LUMINÁRIAS (lâmpadas com versão ligada/desligada e peças com fita de LED) encostadas numa rede que tenha interruptor ou bateria seguem a rede:
   acendem se ela estiver energizada e apagam se não estiver. Redes sem interruptor nem bateria não mexem nas luzes (clique manual continua valendo).
   Os fios mostram o estado: acesos quando energizados.
   FIAÇÃO EMBUTIDA (PW.hidden, salva no mundo em world.wires): células por onde passa fio escondido dentro de paredes, pisos e forros,
   sem trocar o material do bloco (as casas prontas vêm com ela ligando cada interruptor às luzes do seu cômodo). Quebrar o bloco corta o fio.
   Recalcula quando um condutor ou uma luminária muda (colocar, quebrar, clicar no interruptor) — ver setBlock em world.js. */
const PW = { busy: false, MAX: 8000, hidden: new Map() };   // hidden: "x,y,z" -> circuito do fio embutido
const PW_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const pwCond = (b) => b > 0 && MD.cond[b] === 1;
const pwLamp = (b) => b > 0 && MD.alt[b] !== undefined && ((MD.usage[b] && MD.usage[b].t === 'lamp') || MD.lampLike[b] === 1);
const pwKey = (x, y, z) => x + ',' + y + ',' + z;
const pwConducts = (x, y, z) => pwCond(getBlock(x, y, z)) || PW.hidden.has(pwKey(x, y, z));   // condutor de verdade ou fio embutido
// dois fios embutidos só se ligam se forem do mesmo circuito (cabos separados); com um condutor de verdade (interruptor, fio, corrente) liga sempre
const pwLinks = (ka, kb) => { const ta = PW.hidden.get(ka), tb = PW.hidden.get(kb); return ta === undefined || tb === undefined || ta === tb; };

// uma rede: todos os condutores ligados a (x, y, z)
function pwComponent(x, y, z, seen) {
  const cells = [], q = [[x, y, z, pwKey(x, y, z)]];
  let powered = false, ctrl = false;
  seen.add(pwKey(x, y, z));
  while (q.length && cells.length < PW.MAX) {
    const c = q.pop(), b = getBlock(c[0], c[1], c[2]);
    cells.push([c[0], c[1], c[2], b]);
    if (MD.powerSrc[b] || MD.switchOn[b]) { powered = true; ctrl = true; }
    else if (MD.switchOff[b]) ctrl = true;
    for (const d of PW_N) {
      const nx = c[0] + d[0], ny = c[1] + d[1], nz = c[2] + d[2], k = pwKey(nx, ny, nz);
      if (seen.has(k) || !pwConducts(nx, ny, nz)) continue;
      const hidN = PW.hidden.has(k), hidC = PW.hidden.has(c[3]);
      if (hidN && hidC && !pwLinks(c[3], k)) continue;                // cabos de circuitos diferentes não se ligam
      if (hidN && !hidC && !pwCond(c[3] ? getBlock(c[0], c[1], c[2]) : 0)) continue;
      seen.add(k); q.push([nx, ny, nz, k]);
    }
  }
  return { cells, powered, ctrl };
}

// aplica o estado da rede nos fios e nas luminárias encostadas (e nas luminárias que também conduzem, como a laje com LED)
function pwApply(comp) {
  for (const [x, y, z, b] of comp.cells) if (MD.wire[b] && (MD.wireOn[b] === 1) !== comp.powered) setBlock(x, y, z, MD.alt[b]);
  if (!comp.ctrl) return;
  const done = new Set();
  const drive = (x, y, z) => {
    const k = pwKey(x, y, z); if (done.has(k)) return; done.add(k);
    const b = getBlock(x, y, z);
    if (pwLamp(b) && (MD.emit[b] > 0) !== comp.powered) swapPair(x, y, z, b);
  };
  for (const [x, y, z] of comp.cells) { drive(x, y, z); for (const d of PW_N) drive(x + d[0], y + d[1], z + d[2]); }
}

// recalcula as redes que tocam (x, y, z)
function powerUpdate(x, y, z) {
  if (PW.busy) return;
  PW.busy = true;
  try {
    const done = new Set();
    for (const s of [[0, 0, 0], ...PW_N]) {
      const sx = x + s[0], sy = y + s[1], sz = z + s[2];
      if (done.has(pwKey(sx, sy, sz)) || !pwConducts(sx, sy, sz)) continue;
      const seen = new Set(), comp = pwComponent(sx, sy, sz, seen);
      for (const c of comp.cells) done.add(pwKey(c[0], c[1], c[2]));
      pwApply(comp);
    }
  } finally { PW.busy = false; }
}

// chamado por setBlock: só reage quando entra ou sai um condutor ou uma luminária (e nunca durante o próprio recálculo)
function powerChanged(x, y, z, prev, id) {
  if (PW.busy || !ready) return;
  const k = pwKey(x, y, z);
  if (PW.hidden.has(k) && (id === 0 || id === 10)) { PW.hidden.delete(k); dirtySave = true; powerUpdate(x, y, z); return; }   // quebrou o bloco: o fio embutido foi cortado
  if (pwCond(prev) || pwCond(id) || pwLamp(id) || PW.hidden.has(k)) powerUpdate(x, y, z);
}
