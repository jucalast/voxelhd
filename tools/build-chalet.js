'use strict';
/* tools/build-chalet.js — monta o mundo "Chalé na Neve" (terreno com biomas, seed 2026) e grava em worlds/chale-na-neve-v7.json.
   Chalé escandinavo moderno e pequeno num platô nevado com montanhas atrás (oeste) e o vale à frente (leste):
   fachada de tábuas escuras queimadas, telhado de ardósia em duas águas com beiral, empena leste toda de vidro com porta para o deck,
   chaminé e parede de tijolo cinza com lareira, interior de madeira clara com pé-direito até o telhado, sala com sofá bouclé e tapete,
   copa com mesa e lanterna pendurada, cozinha de carvalho, cama de casal de frente para o vidro, banheiro pequeno, deck com guarda-corpo de vidro.
   O jogo NÃO contém este gerador: o mundo é um save comum (seed + edições) que o jogo importa na primeira abertura.
   Uso:  node tools/build-chalet.js
   COORDENADAS LOCAIS: u = leste (+x), v = sul→norte (+z), y = altura (0 = piso). Rotação k = frente do móvel: 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const SEED = 2026, H = 96, SEA = 24, GV = 2;
const SITE = { x: -1317, z: -399 };
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

const out = [];
global.self = { postMessage: (d) => out.push(d) };
const modelsSrc = fs.readFileSync(path.join(root, 'js', 'models.js'), 'utf8');
new Function(modelsSrc + fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8') + '\n;workerMain();')();
const MM = new Function(modelsSrc + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (k) => { const d = MM.byKey[k]; if (!d) throw new Error('modelo desconhecido: ' + k); return d; };
const orig = new Map();
function chunk(cx, cz) {
  const k = cx + ',' + cz;
  if (!orig.has(k)) { out.length = 0; self.onmessage({ data: { t: 'gen', cx, cz, k, id: 1, seed: SEED, gv: GV } }); orig.set(k, new Uint16Array(out[0].data)); }
  return orig.get(k);
}
const SOLID_GROUND = (b) => b !== 0 && b !== 10 && !(b >= 5 && b <= 6) && !(b >= 11 && b <= 14) && MM.plants[b] === undefined && !MM.snowK[b] && MM.box[b] === undefined
  && b !== C.tronco_pin && b !== C.folhas_pin && b !== C.tronco_bet && b !== C.folhas_bet && b !== C.tronco_cav && b !== C.folhas_cav;
function groundY(x, z) {
  const d = chunk(x >> 4, z >> 4), lx = x & 15, lz = z & 15;
  for (let y = H - 1; y > 0; y--) if (SOLID_GROUND(d[(y * 16 + lz) * 16 + lx])) return y;
  return 0;
}

// ---------- o chalé ----------
const KS = 0, KE = 1, KN = 2, KW = 3;
const SLATE_UP_N = 82, SLATE_UP_S = 83, SLATE = 35, GLASS = 9;   // escadas de ardósia: 82 sobe para +z, 83 para -z
const LOG_X = MM.pillar[5][0], LOG_Z = MM.pillar[5][1];   // tronco deitado ao longo de x / de z (o mesmo de colocar pela lateral)
const CEIL = C.forro_liso, BRICK = C.tijolo_g, POST = C.tronco_cav, FLOOR = C.vin_o, PLINTH = C.andesito, DECK = C.deck;
const U0 = 0, U1 = 12, V0 = 0, V1 = 10;                  // paredes externas
const level = (v) => 5 + Math.min(v + 1, V1 + 1 - v);   // altura do telhado na fileira v (beiral em 5, cumeeira em 11 na v = 5)

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const set = (u, v, y, id) => M.set(K(u, v, y), id);
  const rg = (a, b) => { const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(i); return o; };
  const fill = (u0, u1, v0, v1, y0, y1, id) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) for (const y of rg(y0, y1)) set(u, v, y, id); };
  const put = (u, v, y, k, rot = 0) => { const d = def(k); const r = d.rot ? rot : 0; set(u, v, y, d.ids[r]); if (d.tall) set(u, v, y + 1, d.top[r]); };
  const door = (u, v, y, axis, k) => { const d = def(k), st = axis === 'x' ? 2 : 0; for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') set(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else set(u + c, v, y + r, d.ids[r][c][st]); } };

  // base, piso e deck
  fill(U0, U1, V0, V1, -3, -1, 3);                                  // fundação de pedra
  fill(U0, U1, V0, V1, 0, 0, PLINTH);                               // soco de andesito sob as paredes
  fill(U0 + 1, U1 - 1, V0 + 1, V1 - 1, 0, 0, FLOOR);               // piso vinílico de carvalho
  fill(U1 + 1, U1 + 5, V0, V1, 0, 0, DECK);                         // deck de madeira para o leste
  for (const [u, v] of [[U1 + 5, V0], [U1 + 5, V1], [U1 + 5, 5]]) set(u, v, -1, POST);   // pilares do deck na neve

  // paredes
  for (const y of rg(1, 4)) {
    for (const u of rg(U0, U1)) { set(u, V0, y, LOG_X); set(u, V1, y, LOG_X); }
    for (const v of rg(V0, V1)) set(U0, v, y, LOG_Z);
  }
  for (const v of [V0, V1]) { fill(U0, U1, v, v, 5, level(v) - 1, LOG_X); }            // fecha o vão entre a parede e o telhado
  for (const v of rg(V0, V1)) {                                                      // empenas: oeste em tábua escura, leste toda de vidro liso
    for (const y of rg(5, level(v) - 1)) set(U0, v, y, LOG_Z);
    const top = level(v) - 1;
    for (const y of rg(1, top)) put(U1, v, y, y === 1 ? 'vidro_b' : y === top ? 'vidro_t' : 'vidro_m', KE);
  }
  for (const v of [V0, V1]) fill(U1, U1, v, v, 1, level(v) - 1, POST);             // montantes de tronco escuro nas quinas do vidro
  for (const v of [V0, V1]) for (const y of rg(1, level(v) - 1)) set(U0, v, y, (y & 1) ? LOG_X : LOG_Z);   // quinas de toras encaixadas (alternam o sentido a cada fileira)
  fill(U1, U1, 5, 5, 4, level(5) - 1, POST);                                         // montante central acima da porta de vidro
  // parede de tijolo cinza com lareira e chaminé (oeste)
  // (a parede livre da sala vai de v = 1 a 5; a lareira de 2 blocos fica no meio dela, com a coluna de tijolo de v = 1 a 4 em volta)
  for (const v of rg(1, 4)) for (const y of rg(1, level(v) - 1)) set(U0, v, y, BRICK);
  put(U0, 3, 1, 'lareira_e', KE); put(U0, 2, 1, 'lareira_d', KE);
  for (const v of rg(1, 4)) fill(U0 - 1, U0 - 1, v, v, -1, level(v), BRICK);         // chaminé atravessando o beiral
  fill(U0 - 1, U0 - 1, 2, 3, level(3) + 1, 13, BRICK);

  // telhado de ardósia em duas águas, beiral de 1 bloco em volta, forro de bétula clara por dentro
  for (const u of rg(U0 - 1, U1 + 1)) for (const v of rg(V0 - 1, V1 + 1)) {
    if (u === U0 - 1 && v >= 1 && v <= 4) continue;                                 // a chaminé passa
    const y = level(v);
    set(u, v, y, v === 5 ? SLATE : v < 5 ? SLATE_UP_N : SLATE_UP_S);
    if (v === 5) set(u, v, y + 1, def('neve_c2').ids[0]);                           // neve assentada na cumeeira
    if (u > U0 && u < U1 && v > V0 && v < V1) set(u, v, y - 1, CEIL);               // forro inclinado de madeira lisa clara
  }
  set(U0 - 1, 2, 14, def('neve_c1').ids[0]); set(U0 - 1, 3, 14, def('neve_c1').ids[0]);

  // janelas e portas
  door(3, V0, 1, 'z', 'porta_mogno');                                                // entrada (sul)
  for (const u of [6, 7]) { put(u, V0, 2, 'vidro_b', KS); put(u, V0, 3, 'vidro_t', KS); }   // janela ao sul
  door(U1, 3, 1, 'x', 'porta_g');                                                    // porta de vidro para o deck (2 folhas)

  // banheiro pequeno (u 1..3, v 7..9) com divisória de tábua clara
  fill(1, 4, 6, 6, 1, level(6) - 2, LOG_X);                                         // paredes do banheiro até o forro inclinado
  for (const v of rg(6, 9)) fill(4, 4, v, v, 1, level(v) - 2, LOG_Z);
  door(4, 8, 1, 'x', 'porta_mogno');
  put(1, 8, 1, 'vaso', KE);
  put(3, 9, 1, 'baixo_b', KN); put(3, 9, 2, 'cuba', KN); put(3, 9, 3, 'espelho_banheiro', KN);   // gabinete com cuba de apoio e espelho por cima
  put(1, 7, 3, 'chuveiro', KE); put(2, 9, 3, 'arandela', KN);                       // chuveiro de parede na altura da cabeça

  // sala de frente para a lareira
  for (const j of rg(0, 2)) for (const i of rg(0, 2)) put(1 + i, 1 + j, 1, 'tapete_p' + i + j);   // tapete persa 3×3 diante da lareira
  put(2, 2, 1, 'centro_m');                                                          // mesa de centro
  put(4, 1, 1, 'sofa_d_boucle', KW); put(4, 2, 1, 'sofa_m_boucle', KW); put(4, 3, 1, 'sofa_m_boucle', KW); put(4, 4, 1, 'sofa_e_boucle', KW);
  put(2, 4, 1, 'gato', KW);                                                          // o gato perto do fogo
  put(5, 1, 1, 'lum_piso'); put(1, 5, 1, 'planta');
  put(2, 2, 5, 'lanterna_p');                                                        // lanterna pendurada sobre a sala

  // cozinha de carvalho (parede norte) e copa
  // cozinha moderna escura com LED (parede norte): torre com forno, bancadas pretas com pia e cafeteira, armários de nogueira com fita de LED, geladeira
  put(5, 9, 1, 'torre_p_b', KN); put(5, 9, 2, 'torre_p_forno', KN);
  put(6, 9, 1, 'baixo_p', KN); put(6, 9, 2, 'cafeteira', KN); put(7, 9, 1, 'pia_p', KN); put(8, 9, 1, 'baixo_p_dec', KN); put(9, 9, 1, 'baixo_p', KN);
  put(10, 9, 1, 'geladeira', KN);
  for (const u of [6, 7, 8, 9]) put(u, 9, 3, 'armario_sup_n', KN);
  // ilha preta com LED e cooktop (serve de mesa), banquetas de nogueira e pendentes âmbar
  put(6, 7, 1, 'ilha_p_dec', KN); put(7, 7, 1, 'ilha_p_cook', KN); put(8, 7, 1, 'ilha_p', KN); put(9, 7, 1, 'ilha_p_fim', KN);
  for (const u of [7, 8, 9]) put(u, 6, 1, 'banqueta3');
  for (const u of [7, 8]) { put(u, 7, 4, 'pendente_box', KS); for (const y of rg(5, level(7) - 2)) put(u, 7, y, 'cabo'); }   // pendentes descendo do forro alto num cabo

  // quarto aberto de frente para o vidro
  for (const u of [9, 10]) { put(u, 1, 1, 'cama_c_c', KS); put(u, 2, 1, 'cama_p_c', KS); }
  put(8, 1, 1, 'criado_n', KS); put(11, 1, 1, 'criado_n', KS); put(8, 1, 2, 'lanterna_c'); put(11, 1, 2, 'lanterna_c');
  put(11, 7, 1, 'poltrona_cognac', KE); put(11, 9, 1, 'planta'); put(11, 6, 1, 'mesa_lateral');

  // deck com guarda-corpo de vidro, poltronas para a vista e lanterna
  for (const v of rg(V0, V1)) put(U1 + 5, v, 1, 'guarda_vidro', KW);
  for (const u of rg(U1 + 1, U1 + 4)) { put(u, V0, 1, 'guarda_vidro', KS); put(u, V1, 1, 'guarda_vidro', KN); }
  put(U1 + 3, 1, 1, 'poltrona_boucle', KE); put(U1 + 3, 8, 1, 'poltrona_boucle', KE); put(U1 + 4, 5, 1, 'lanterna_m');
  put(3, V0 - 1, 3, 'lanterna_p');                                                   // luz da entrada, sob o beiral
  // interruptores (um por cômodo; a fiação embutida é traçada depois, ver CIRCUITS)
  for (const [u, v, y, k] of SWITCHES) put(u, v, y, 'interruptor', k);
  return M;
}
// circuitos: interruptor (posição, rotação) + luminárias (peças altas: as duas células)
const SWITCHES = [[5, 1, 2, KS], [5, 6, 2, KE], [10, 1, 3, KS], [3, 7, 2, KS], [2, -1, 2, KN]];
const CIRCUITS = [
  { name: 'Sala', sw: [5, 1, 2], lamps: [[[2, 2, 5], [2, 2, 6]], [5, 1, 1]] },
  { name: 'Cozinha', sw: [5, 6, 2], lamps: [[7, 7, 4], [8, 7, 4], [6, 9, 3], [7, 9, 3], [8, 9, 3], [9, 9, 3], [6, 7, 1], [7, 7, 1], [8, 7, 1], [9, 7, 1]] },
  { name: 'Quarto', sw: [10, 1, 3], lamps: [[8, 1, 2], [11, 1, 2]] },
  { name: 'Banheiro', sw: [3, 7, 2], lamps: [[2, 9, 3]] },
  { name: 'Entrada e deck', sw: [2, -1, 2], lamps: [[[3, -1, 3], [3, -1, 4]], [16, 5, 1]] }
];
function decode(M) {
  const o = [];
  for (const [k, id] of M) { const y = (k % 64) - 16, t = Math.floor(k / 64), v = (t % 128) - 64, u = Math.floor(t / 128) - 64; o.push([u, v, y, id]); }
  return o;
}

// ---------- terreno: platô plano em volta da casa, limpo de pinheiros ----------
const { x: mx, z: mz } = SITE;
let sum = 0, n = 0;
for (let u = U0; u <= U1 + 5; u += 2) for (let v = V0; v <= V1; v += 2) { sum += groundY(mx + u, mz + v); n++; }
const gy = Math.round(sum / n), FL = gy + 1;              // o piso fica um bloco acima da neve
console.log('chalé em', mx, mz, '· chão', gy);
const fin = new Map();
function fc(cx, cz) { const k = cx + ',' + cz; if (!fin.has(k)) fin.set(k, new Uint16Array(chunk(cx, cz))); return fin.get(k); }
const idx = (x, y, z) => (y * 16 + (z & 15)) * 16 + (x & 15);
const LOT = { u0: U0 - 4, u1: U1 + 8, v0: V0 - 4, v1: V1 + 4 }, MARGIN = 6;
for (let u = LOT.u0 - MARGIN; u <= LOT.u1 + MARGIN; u++) for (let v = LOT.v0 - MARGIN; v <= LOT.v1 + MARGIN; v++) {
  const x = mx + u, z = mz + v, d = fc(x >> 4, z >> 4), g0 = groundY(x, z);
  const dd = Math.max(u < LOT.u0 ? LOT.u0 - u : u > LOT.u1 ? u - LOT.u1 : 0, v < LOT.v0 ? LOT.v0 - v : v > LOT.v1 ? v - LOT.v1 : 0);
  const t = Math.min(1, dd / MARGIN), s = t * t * (3 - 2 * t), th = Math.round(gy * (1 - s) + g0 * s);
  for (let y = 1; y <= th; y++) { const i = idx(x, y, z); if (!SOLID_GROUND(d[i])) d[i] = y >= th - 2 ? 2 : 3; }
  d[idx(x, th, z)] = 31;                                                             // superfície de neve
  const clearTop = dd < MARGIN ? Math.min(H - 1, Math.max(th, g0) + 22) : th;
  for (let y = th + 1; y <= clearTop; y++) d[idx(x, y, z)] = 0;                      // tira pinheiros e neve solta do lote
  if (dd > 0 && dd < MARGIN && th + 1 < H) d[idx(x, th + 1, z)] = def('neve_c1').ids[0];
}
const BUILT = build();
for (const [u, v, y, id] of decode(BUILT)) {
  const x = mx + u, z = mz + v, Y = FL + y;
  if (Y < 1 || Y >= H) continue;
  fc(x >> 4, z >> 4)[idx(x, Y, z)] = id;
}

// ---------- edições = diferença para o terreno gerado ----------
const edits = []; let nEd = 0;
for (const [k, d] of fin) {
  const o = orig.get(k), [cx, cz] = k.split(',').map(Number), pairs = [];
  for (let i = 0; i < d.length; i++) if (d[i] !== o[i]) pairs.push([i, d[i]]);
  if (pairs.length) { edits.push([key(cx, cz), pairs]); nEd += pairs.length; }
}
// jogador na sala, olhando a lareira; kit aconchegante
const itemId = (k) => { const d = MM.byKey[k]; return d.door ? d.itemId : d.ids[0]; };
const kitKeys = [['lanterna_p', 8], ['lanterna_m', 8], ['sofa_m_boucle', 8], ['poltrona_cognac', 4], ['tapete_p11', 8], ['planta', 8], ['gato', 2], ['estante', 4], ['lum_piso', 4], ['guarda_vidro', 16], ['neve_c1', 32]];
const slots = new Array(36).fill(null);
[[132, 1, 600], [C.tabuas_cav, 64], [C.tabuas_bet, 64], [C.tijolo_g, 64], [C.deck, 64], [C.vin_o, 64], [9, 64], [35, 64], [80, 64], ...kitKeys.map(([k, q]) => [itemId(k), q])].forEach((s, i) => { if (i < 36) slots[i] = s; });
// fiação embutida ligando cada interruptor às luzes do seu cômodo
const KK = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
const wiring = require('./wiring.js').routeCircuits((u, v, y) => BUILT.get(KK(u, v, y)) || 0, CIRCUITS);
wiring.report.forEach((r) => console.log('  ' + r));
const world = {
  id: 'w_chale_neve_v7', name: 'Chalé na Neve', seed: SEED, gen: GV, createdAt: 1767225600000, updatedAt: 1767225600000, v: 2, bundled: true,
  player: { x: mx + 6.5, y: FL + 1.01, z: mz + 3.5, yaw: Math.PI / 2, pitch: -0.05, fly: false },
  inv: { v: 3, slots }, sel: 0, creative: true, timeA: 3.3, weatherMode: 0, edits,
  wires: wiring.cells.map(([u, v, y, c]) => [(mx + u) + ',' + (FL + y) + ',' + (mz + v), 'chale:' + c]),
  marks: [{ n: 'Chalé na Neve', x: mx + 6.5, y: FL + 1.01, z: mz + 3.5 }]
};
const file = path.join(root, 'worlds', 'chale-na-neve-v7.json');
fs.writeFileSync(file, JSON.stringify(world));
console.log('edições:', nEd, 'em', edits.length, 'chunks ·', (fs.statSync(file).size / 1024).toFixed(0), 'KB →', path.relative(root, file));
