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

// ---- blocos parciais: lajes e escadas (ids 42..89, 6 variantes por material) ----
// k=0 laje embaixo · k=1 laje em cima · k=2..5 escada que sobe para +x, -x, +z, -z
const PART_MATS = [7, 8, 25, 33, 40, 16, 35, 24];   // tábuas, pedregulho, tijolos de pedra, mármore, mogno, tijolos, telha, arenito
const PART0 = 42, STAIR1 = PART0 + PART_MATS.length * 6 - 1, DOOR0 = 90, PART1 = 97;   // 42..89 lajes/escadas · 90..97 portas
for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) BLK[PART0 + m * 6 + k] = BLK[PART_MATS[m]];
const isPart = (id) => id >= PART0 && id <= PART1;
const isDoor = (id) => id >= DOOR0 && id <= PART1;
// porta: 4 formas (placa fina em z baixo/alto, x baixo/alto); abrir = girar 90° (k ^ 2). Ids 90..93 = metade de baixo, 94..97 = de cima
const DOOR_BOX = [[0, 0, 0, 1, 1, .19], [0, 0, .81, 1, 1, 1], [0, 0, 0, .19, 1, 1], [.81, 0, 0, 1, 1, 1]];
const doorToggled = (id) => { const base = id >= 94 ? 94 : 90; return base + ((id - base) ^ 2); };
const STAIR_UP = [[.5, .5, 0, 1, 1, 1], [0, .5, 0, .5, 1, 1], [0, .5, .5, 1, 1, 1], [0, .5, 0, 1, 1, .5]];
// caixas de colisão/forma em frações do bloco: [x0,y0,z0,x1,y1,z1]
function partBoxes(id) {
  if (id >= DOOR0) return [DOOR_BOX[(id - DOOR0) & 3]];
  const k = (id - PART0) % 6;
  if (k === 0) return [[0, 0, 0, 1, .5, 1]];
  if (k === 1) return [[0, .5, 0, 1, 1, 1]];
  return [[0, 0, 0, 1, .5, 1], STAIR_UP[k - 2]];
}
