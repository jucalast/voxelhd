'use strict';
/* config.js — Constantes globais do mundo e tabela de blocos */
'use strict';
/* =====================================================================
   VoxelHD — motor voxel em WebGL2 puro
   Desempenho: workers (gen + malha), greedy meshing, vértice de 8 bytes,
   texture array, frustum culling, streaming, origem flutuante.
   Visual: ciclo dia/noite, sombras, parallax occlusion mapping, vento na
   vegetação, grading lo-fi/vintage (grão, tons divididos, quantização).
   Jogo: ferramentas, minérios, inventário, fabricação, fornalha.
   ===================================================================== */

const H = 96, SECS = H / 16, SEA = 24;
// id do bloco -> [camada topo, camada base, camada lateral]
const BLK = {
  1: [0, 2, 1], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [6, 6, 5], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 11, 11],
  11: [12, 12, 12], 12: [13, 13, 13], 13: [14, 14, 14], 14: [15, 15, 15],           // plantas
  15: [16, 16, 16], 16: [17, 17, 17], 17: [8, 8, 18], 18: [19, 8, 20], 19: [22, 22, 21],
  20: [23, 23, 23], 21: [24, 24, 24], 22: [25, 25, 25], 23: [26, 26, 26],           // minérios
  24: [27, 27, 27], 25: [28, 28, 28], 26: [29, 29, 29], 27: [30, 30, 30], 28: [31, 31, 31], 29: [32, 32, 32],
  30: [33, 33, 33], 31: [34, 34, 34], 32: [36, 36, 35],  // fogueira, neve, cacto
  33: [37, 37, 37], 34: [38, 38, 39], 35: [40, 40, 40], 36: [41, 41, 41], 37: [42, 42, 42], 38: [43, 43, 43], 39: [44, 44, 44], 40: [45, 45, 45], 41: [46, 46, 46],   // mansão
  98: [49, 49, 49], 99: [50, 50, 50],                                       // concreto branco / grafite
  90: [45, 45, 47], 91: [45, 45, 47], 92: [45, 45, 47], 93: [45, 45, 47],            // portas (metade de baixo)
  94: [45, 45, 48], 95: [45, 45, 48], 96: [45, 45, 48], 97: [45, 45, 48]             // portas (metade de cima, com vidro)
};

// ---- blocos 3D (models.js): lajes, escadas, portas com batente, móveis, eletros, luminárias, revestimentos ----
// lajes/escadas: ids 42..89 (6 variantes por material) · portas antigas: 90..97 · modelos novos: 200+
const MBIAS = 256;                                              // viés das posições de 16 bits dos móveis (ver worker.js)
const MD = makeModels();
for (const id in MD.blk) BLK[id] = MD.blk[id];                  // revestimentos (cubos cheios) novos
const PART_MATS = [7, 8, 25, 33, 40, 16, 35, 24];   // tábuas, pedregulho, tijolos de pedra, mármore, mogno, tijolos, telha, arenito
const PART0 = 42, STAIR1 = PART0 + PART_MATS.length * 6 - 1, DOOR0 = 90, PART1 = 97;   // 42..89 lajes/escadas · 90..97 portas
for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) BLK[PART0 + m * 6 + k] = BLK[PART_MATS[m]];
const isPart = (id) => id >= PART0 && id <= PART1;
const isModel = (id) => MD.box[id] !== undefined;                // qualquer bloco composto por caixas (inclui lajes, escadas, portas)
const isDoor = (id) => MD.toggle[id] !== undefined;
const doorToggled = (id) => MD.toggle[id];
const placeable = (id) => (BLK[id] !== undefined && id !== 10 && !isDoor(id)) || MD.item[id] !== undefined;   // vira bloco ao clicar
// caixas em frações do bloco: [x0,y0,z0,x1,y1,z1]. modelHit = todas (mira); modelCol = só as que colidem
const _hit = {}, _col = {};
const _fr = (b) => [b.b[0] / 64, b.b[1] / 64, b.b[2] / 64, b.b[3] / 64, b.b[4] / 64, b.b[5] / 64];   // caixas em 64avos de bloco
function modelHit(id) { return _hit[id] || (_hit[id] = MD.box[id].map(_fr)); }
function modelCol(id) { return _col[id] || (_col[id] = MD.box[id].filter((b) => !b.nc).map(_fr)); }
const partBoxes = modelHit;
