'use strict';
/* tools/build-mansion-world.js — monta o mundo "Mansão Moderna" e grava em worlds/mansao-moderna.json.
   O jogo NÃO contém o gerador da mansão: o mundo é um save comum (seed + edições de blocos) que o jogo importa no IndexedDB
   na primeira abertura (ver importBundledWorlds em js/storage.js). Uso:  node tools/build-mansion-world.js [seed] */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const SEED = parseInt(process.argv[2] || '2024', 10);
const H = 96, SEA = 24;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

// terreno: o mesmo worker que o jogo usa
const out = [];
global.self = { postMessage: (d) => out.push(d) };
new Function(fs.readFileSync(path.join(root, 'js', 'models.js'), 'utf8') + fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8') + '\n;workerMain();')();
const orig = new Map();
function chunk(cx, cz) {
  const k = cx + ',' + cz;
  if (!orig.has(k)) { out.length = 0; self.onmessage({ data: { t: 'gen', cx, cz, k, id: 1, seed: SEED } }); orig.set(k, new Uint16Array(out[0].data)); }
  return orig.get(k);
}
const GROUND = new Set([1, 2, 3, 4, 15, 24, 31]);
function groundY(x, z) {
  const d = chunk(x >> 4, z >> 4), lx = x & 15, lz = z & 15;
  for (let y = H - 1; y > 0; y--) if (GROUND.has(d[(y * 16 + lz) * 16 + lx])) return y;
  return 0;
}

// gerador da mansão (coordenadas locais u,v,y; sem rotação: frente = +z)
// gerador escolhido: `node tools/build-mansion-world.js [seed] [mansao|apartamento|aconchegante]`
const WHICH = (process.argv[3] || 'mansao').toLowerCase();
const MG = require(WHICH === 'industrial' ? './loft2-gen.js' : WHICH === 'loft' ? './loft-gen.js' : WHICH === 'aconchegante' ? './apartment2-gen.js' : WHICH === 'apartamento' ? './apartment-gen.js' : './mansion-gen.js');
const { U0, U1, V0, V1, YB, YT } = MG.bounds;
const MARGIN = 9;

// 1) procura um terreno firme e plano perto da origem, de preferência gramado
function siteScore(mx, mz) {
  let lo = 999, hi = -1, sum = 0, n = 0, grass = 0;
  for (let du = U0 - MARGIN; du <= U1 + MARGIN; du += 4) for (let dv = V0 - MARGIN; dv <= V1 + MARGIN; dv += 4) {
    const h = groundY(mx + du, mz + dv); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; n++;
    const d = chunk((mx + du) >> 4, (mz + dv) >> 4); if (d[(h * 16 + ((mz + dv) & 15)) * 16 + ((mx + du) & 15)] === 1) grass++;
  }
  if (lo <= SEA + 3 || hi > 52 || hi - lo > 9) return null;
  return { gy: Math.round(sum / n), score: (hi - lo) * 6 + (1 - grass / n) * 60 + Math.hypot(mx - 8, mz - 8) * 0.25 };
}
let best = null;
for (let r = 40; r <= 200; r += 10) for (let a = 0; a < 16; a++) {
  const mx = Math.round(8 + Math.cos(a * Math.PI / 8) * r), mz = Math.round(8 + Math.sin(a * Math.PI / 8) * r), s = siteScore(mx, mz);
  if (s && (!best || s.score < best.score)) best = { mx, mz, gy: s.gy, score: s.score };
}
if (!best) throw new Error('nenhum terreno adequado para a mansão (tente outra seed)');
const { mx, mz, gy } = best;
console.log('seed', SEED, '· mansão em', mx, mz, '· altura', gy, '· pontuação', best.score.toFixed(1));

// 2) edita as colunas: nivela o terreno do lote (bordas suavizadas), limpa árvores e planta a estrutura
const fin = new Map();                                     // cópia editável de cada chunk
function fc(cx, cz) { const k = cx + ',' + cz; if (!fin.has(k)) fin.set(k, new Uint16Array(chunk(cx, cz))); return fin.get(k); }
const idx = (x, y, z) => (y * 16 + (z & 15)) * 16 + (x & 15);
const lotDist = (u, v) => Math.max(u < U0 ? U0 - u : u > U1 ? u - U1 : 0, v < V0 ? V0 - v : v > V1 ? v - V1 : 0);
function targetH(u, v, base) {
  const d = lotDist(u, v);
  if (d === 0) return gy;
  if (d < MARGIN) { const t = d / MARGIN, s = t * t * (3 - 2 * t); return Math.round(gy * (1 - s) + base * s); }
  return base;
}
for (let u = U0 - MARGIN; u <= U1 + MARGIN; u++) for (let v = V0 - MARGIN; v <= V1 + MARGIN; v++) {
  const x = mx + u, z = mz + v, d = fc(x >> 4, z >> 4), g0 = groundY(x, z), th = targetH(u, v, g0);
  const surf = d[idx(x, g0, z)];
  for (let y = 1; y <= th; y++) {
    const i = idx(x, y, z), b = d[i];
    if (b === 0 || b === 10 || (b >= 5 && b <= 6) || (b >= 11 && b <= 14) || b === 32) d[i] = y === th ? 1 : 2;
  }
  if (th !== g0) { d[idx(x, th, z)] = th > g0 || surf === 0 ? 1 : (surf === 31 ? 31 : 1); }
  for (let y = th + 1; y < Math.min(H, Math.max(g0, th) + 16); y++) d[idx(x, y, z)] = 0;       // limpa colinas, troncos e folhas
}
for (const [u, v, y, id] of MG.decode(MG.build())) {
  const x = mx + u, z = mz + v, Y = gy + y;
  if (Y < 1 || Y >= H) continue;
  fc(x >> 4, z >> 4)[idx(x, Y, z)] = id;
}

// 3) edições = diferença para o terreno gerado
const edits = []; let nEd = 0;
for (const [k, d] of fin) {
  const o = orig.get(k), [cx, cz] = k.split(',').map(Number), pairs = [];
  for (let i = 0; i < d.length; i++) if (d[i] !== o[i]) pairs.push([i, d[i]]);
  if (pairs.length) { edits.push([key(cx, cz), pairs]); nEd += pairs.length; }
}

// 4) jogador diante do portão e kit inicial
const SP = MG.spawn;
const px = SP ? mx + SP.du : mx + 0.5, pz = SP ? mz + SP.dv : mz + V1 + 5.5, py = SP ? gy + SP.dy : targetH(0, V1 + 5, groundY(mx, pz | 0)) + 1.01;
const slots = new Array(36).fill(null);
const MM = MG.MM, itemId = (key) => { const d = MM.byKey[key]; return d.door ? d.itemId : d.ids[0]; }, cubeId = (key) => MM.cubes[key];
const kitMansao = [[125, 1, 180], [112, 1, 180], [115, 1, 180], [127, 1], [128, 1], [129, 1],
  [cubeId('porc_b'), 64], [cubeId('porc_c'), 64], [cubeId('vin_o'), 64], [cubeId('cqueim'), 64], [cubeId('g_branco'), 64], [cubeId('tijolo_b'), 64], [cubeId('ripado_o'), 64], [cubeId('g3d'), 64], [cubeId('cobogo'), 32],
  ...['baixo_c', 'aereo_c', 'pia_c', 'fogao', 'cooktop', 'geladeira', 'sofa_m_cinza', 'poltrona_azul', 'mesa_u_c', 'cadeira_cinza', 'cama_c_b', 'guarda_c', 'vaso', 'espelho', 'quadro1', 'planta', 'porta_c', 'porta_g', 'janela', 'plafon', 'pendente'].map((k) => [itemId(k), k === 'porta_c' || k === 'porta_g' ? 4 : 8]),
  [itemId('spot'), 32]];
const kit = MG.kit ? MG.kit.map(([k, n, d]) => (typeof k === 'number' ? (d ? [k, n, d] : [k, n]) : [k.startsWith('c:') ? cubeId(k.slice(2)) : itemId(k), n])) : kitMansao;
kit.forEach((s, i) => { if (i < 36) slots[i] = s; });
const world = {
  id: MG.id || 'w_mansao_moderna_v3', name: MG.name || 'Mansão Moderna', seed: SEED, createdAt: 1767225600000, updatedAt: 1767225600000, v: 2, bundled: true,
  player: { x: px, y: py, z: pz, yaw: SP ? SP.yaw : 0, pitch: SP ? SP.pitch : -0.05, fly: false },
  inv: { v: 3, slots }, sel: 0, creative: true, timeA: MG.timeA !== undefined ? MG.timeA : 1.3, weatherMode: 0, edits
};
fs.mkdirSync(path.join(root, 'worlds'), { recursive: true });
const file = path.join(root, 'worlds', MG.file || 'mansao-moderna-v3.json');
fs.writeFileSync(file, JSON.stringify(world));
console.log('edições:', nEd, 'em', edits.length, 'chunks ·', (fs.statSync(file).size / 1024).toFixed(0), 'KB →', path.relative(root, file));
