'use strict';
/* tools/wiring.js — fiação embutida das casas prontas (usada pelos geradores em tools/).
   Cada CIRCUITO = um interruptor + as luminárias do cômodo. O fio passa escondido por dentro dos blocos da própria casa
   (paredes, lajes, forros, pisos, deck, móveis), sem trocar material nenhum: o jogo guarda essas células em world.wires.
   Regras para os circuitos não se misturarem (o jogo junta condutores encostados numa rede só):
     - o fio de um circuito nunca encosta no fio, no interruptor ou numa luminária de outro circuito;
     - cada luminária fica encostada no fio do seu circuito.
   Uso: routeCircuits(get, circuits) -> [[u, v, y], ...]
     get(u, v, y) = id do bloco na casa (0 = vazio); circuits = [{ name, sw: [u, v, y], lamps: [[u, v, y], ...] }]
     (luminária alta: passe as duas células). */
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const kk = (u, v, y) => u + ',' + v + ',' + y;
const unk = (s) => s.split(',').map(Number);

function routeCircuits(get, circuits, opts) {
  opts = opts || {};
  const blocked = opts.blocked || (() => false);                 // células que não podem ter fio (ex.: água)
  const lampOf = new Map(), swOf = new Map();
  const cellsOf = (l) => (Array.isArray(l[0]) ? l : [l]);         // luminária = uma célula ou várias (peça alta)
  circuits.forEach((c, i) => { for (const l of c.lamps) for (const p of cellsOf(l)) lampOf.set(kk(...p), i); swOf.set(kk(...c.sw), i); });
  const wiresOf = circuits.map(() => new Set()), taken = new Map();
  const near = (s, i) => {                                       // encosta em algo de outro circuito?
    const [u, v, y] = unk(s);
    for (const d of [[0, 0, 0], ...N6]) {
      const n = kk(u + d[0], v + d[1], y + d[2]);
      const li = lampOf.get(n); if (li !== undefined && li !== i) return true;
      const si = swOf.get(n); if (si !== undefined && si !== i) return true;
    }
    return false;
  };
  const ok = (s, i) => {
    const [u, v, y] = unk(s);
    if (lampOf.has(s) || swOf.has(s)) return false;
    const tk = taken.get(s); if (tk !== undefined && tk !== i) return false;   // a célula já tem o cabo de outro circuito
    const id = get(u, v, y);
    if (!id || id === 10 || blocked(u, v, y, id)) return false;
    return !near(s, i);
  };
  const attempt = (order) => {
  for (const w of wiresOf) w.clear(); taken.clear();
  for (const c of circuits) delete c.missed;
  const report = [];
  let total = 0;
  for (const i of order) { const c = circuits[i];
    const net = new Set([kk(...c.sw)]);
    let miss = 0;
    // luminárias mais perto do interruptor primeiro (a rede cresce como uma árvore)
    const lamps = c.lamps.map((l) => { const p = cellsOf(l)[0]; return { l, d: Math.abs(p[0] - c.sw[0]) + Math.abs(p[1] - c.sw[1]) + Math.abs(p[2] - c.sw[2]) }; }).sort((a, b) => a.d - b.d).map((o) => o.l);
    for (const l of lamps) {
      const touch = new Set(); for (const p of cellsOf(l)) for (const d of N6) touch.add(kk(p[0] + d[0], p[1] + d[1], p[2] + d[2]));
      if ([...net].some((s) => touch.has(s))) continue;           // já encosta na rede
      const prev = new Map(), q = [...net];
      for (const s of q) prev.set(s, null);
      let hit = null;
      for (let h = 0; h < q.length && h < 20000; h++) {
        const s = q[h], [u, v, y] = unk(s);
        for (const d of N6) {
          const n = kk(u + d[0], v + d[1], y + d[2]);
          if (prev.has(n) || !ok(n, i)) continue;
          prev.set(n, s); q.push(n);
          if (touch.has(n)) { hit = n; break; }
        }
        if (hit) break;
      }
      if (!hit) { miss++; (c.missed = c.missed || []).push(JSON.stringify(cellsOf(l)[0]) + ' (busca ' + prev.size + ')'); continue; }
      for (let s = hit; s && !net.has(s); s = prev.get(s)) { net.add(s); wiresOf[i].add(s); taken.set(s, i); }
    }
    total += c.lamps.length - miss;
    report.push(c.name + ': ' + (c.lamps.length - miss) + '/' + c.lamps.length + ' luzes ligadas, ' + wiresOf[i].size + ' células de fio' + (c.missed ? ' · sem fio: ' + c.missed.join(' ') : ''));
  }
  const cells = [];
  wiresOf.forEach((w, i) => { for (const s of w) cells.push([...unk(s), i]); });
  return { total, cells, report };
  };
  // a ordem importa (um circuito pode fechar a passagem de outro): testa várias ordens e fica com a que liga mais luzes
  const n = circuits.length, all = circuits.reduce((a, c) => a + c.lamps.length, 0), orders = [];
  const perm = (pre, rest) => { if (orders.length > 60) return; if (!rest.length) { orders.push(pre); return; } for (let k = 0; k < rest.length; k++) perm([...pre, rest[k]], rest.filter((_, j) => j !== k)); };
  perm([], [...Array(n).keys()]);
  let best = null;
  for (const o of orders) {
    const r = attempt(o);
    if (!best || r.total > best.total || (r.total === best.total && r.cells.length < best.cells.length)) best = r;
    if (best.total === all) break;                                // todas ligadas: basta
  }
  return { cells: best.cells, report: best.report };
}
module.exports = { routeCircuits };
