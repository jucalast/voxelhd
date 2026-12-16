'use strict';
/* textures.js — Texturas procedurais 32px + mapas de normal/altura */
/* ---------------------------------------------------------------------
   Texturas procedurais (geradas a 64px, reduzidas a 32px) + normal/altura
   --------------------------------------------------------------------- */
const T = 64;   // resolução interna de geração
const TS = 32;  // resolução final (2x o Minecraft original)
function H2(x, y, s) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function vn2(x, y, s, Px, Py) { // value noise tileável
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const mx = (a) => ((a % Px) + Px) % Px, my = (a) => ((a % Py) + Py) % Py;
  const a = H2(mx(x0), my(y0), s), b = H2(mx(x0 + 1), my(y0), s), c = H2(mx(x0), my(y0 + 1), s), d = H2(mx(x0 + 1), my(y0 + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const nz = (x, y, s, sc) => vn2(x / sc, y / sc, s, T / sc, T / sc);
const nzs = (x, y, s, sx, sy) => vn2(x / sx, y / sy, s, T / sx, T / sy);
const det = (x, y, s) => nz(x, y, s, 32) * 0.35 + nz(x, y, s + 1, 16) * 0.3 + nz(x, y, s + 2, 8) * 0.2 + nz(x, y, s + 4, 4) * 0.1 + H2(x, y, s + 3) * 0.05 - 0.5;

function worley(x, y, cell, seed) { // devolve [d1, d2, id] com wrap
  let d1 = 1e9, d2 = 1e9, id = 0;
  const n = T / cell, cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const gx = cx + dx, gy = cy + dy, wx = ((gx % n) + n) % n, wy = ((gy % n) + n) % n;
    const px = gx * cell + cell * 0.25 + H2(wx, wy, seed) * cell * 0.5, py = gy * cell + cell * 0.25 + H2(wx, wy, seed + 1) * cell * 0.5;
    const d = Math.hypot(x - px, y - py);
    if (d < d1) { d2 = d1; d1 = d; id = H2(wx, wy, seed + 2); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
}
function cobble(x, y) {
  const [d1, d2, id] = worley(x, y, 16, 17);
  if (d2 - d1 < 3.4) return [50, 50, 54, 255, 0.04];
  const edge = Math.min(1, (d2 - d1) / 9), sh = (id - 0.5) * 44 + det(x, y, 20) * 36 + edge * 10;
  return [122 + sh, 121 + sh, 124 + sh, 255, 0.25 + Math.sqrt(edge) * 0.7 + (id - 0.5) * 0.12];
}
const grassTop = (x, y) => {
  const d = det(x, y, 1), bl = nzs(x, y, 30, 2, 8) - 0.5, sp = H2(x, y, 2) > 0.94 ? -14 : 0;
  return [70 + d * 60 + bl * 40 + sp, 116 + d * 70 + bl * 56 + sp, 38 + d * 36 + bl * 22 + sp, 255, 0.5 + bl * 1.2 + d * 0.7 + (sp ? -0.15 : 0)];
};
const dirt = (x, y) => {
  const d = det(x, y, 3), p = nz(x, y, 4, 4) > 0.78 ? -22 : 0, g = nz(x, y, 5, 8) > 0.7 ? 14 : 0;
  return [118 + d * 70 + p + g, 84 + d * 52 + p + g, 58 + d * 40 + p + g, 255, 0.45 + d * 0.9 + (p ? 0.3 : 0) + (g ? 0.12 : 0)];
};
const stone = (x, y) => {
  const d = det(x, y, 5), strata = (nzs(x, y, 21, 32, 8) - 0.5) * 28;
  const crack = Math.abs(nz(x, y, 6, 16) - 0.5) < 0.022 ? -34 : 0;
  const ore = H2(x, y, 22) > 0.985 ? -22 : 0;
  return [122 + d * 64 + strata + crack + ore, 122 + d * 64 + strata + crack + ore, 127 + d * 64 + strata + crack + ore, 255, 0.5 + d * 0.9 + strata / 60 + (crack ? -0.45 : 0) + (ore ? -0.2 : 0)];
};
const sandFn = (x, y) => {
  const d = det(x, y, 8) * 0.55, g = (H2(x, y, 9) - 0.5) * 14, rip = (nzs(x, y, 23, 32, 4) - 0.5) * 16;
  return [212 + d * 46 + g + rip, 188 + d * 42 + g + rip, 128 + d * 36 + g + rip, 255, 0.5 + d * 1.2 + rip / 35 + g / 40];
};
const planksFn = (x, y) => {
  const bd = y >> 4, seam = (y & 15) < 3, tone = (H2(bd, 0, 14) - 0.5) * 30, gr = (nzs(x, y, 15, 16, 2) - 0.5) * 34;
  if (seam || ((x + bd * 23) & 63) < 2) return [86, 62, 34, 255, 0.04];
  return [172 + tone + gr, 134 + tone + gr, 82 + tone + gr, 255, 0.6 + gr / 110 + tone / 200];
};
function oreFn(col, seed, hi) { // pedra + manchas de minério
  return (x, y) => {
    const base = stone(x, y);
    const n = T / 16, cx = Math.floor(x / 16), cy = Math.floor(y / 16);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = cx + dx, gy = cy + dy, wx = ((gx % n) + n) % n, wy = ((gy % n) + n) % n;
      if (H2(wx, wy, seed) < 0.38) continue;
      const px = gx * 16 + 5 + H2(wx, wy, seed + 1) * 6, py = gy * 16 + 5 + H2(wx, wy, seed + 2) * 6;
      const r = 4.4 + H2(wx, wy, seed + 3) * 2.2, d = Math.hypot(x - px, y - py) * (0.82 + 0.5 * nz(x, y, seed + 4, 8));
      if (d < r) {
        const k = 0.78 + 0.4 * H2(x, y, seed + 5) + (hi && (x + y) % 9 < 2 ? 0.28 : 0);
        return [col[0] * k, col[1] * k, col[2] * k, 255, 0.78 + H2(x, y, seed + 6) * 0.2];
      }
    }
    return base;
  };
}
const plantBlades = (x, y, nb, tall, g0, g1, seed) => {
  const yb = 63 - y;
  for (let i = 0; i < nb; i++) {
    const cx = 3 + i * (58 / nb) + (H2(i, 0, seed) - 0.5) * 5, h = tall * (0.45 + H2(i, 1, seed) * 0.55), lean = (H2(i, 2, seed) - 0.5) * 0.4;
    if (yb < h) {
      const cc = cx + lean * yb, hw = 2.4 * (1 - yb / h) + 0.5;
      if (Math.abs(x - cc) <= hw) {
        const t = yb / h, v = (H2(x, y, seed + 3) - 0.5) * 24;
        return [g0[0] + (g1[0] - g0[0]) * t + v, g0[1] + (g1[1] - g0[1]) * t + v, g0[2] + (g1[2] - g0[2]) * t + v * 0.5, 255, 0.5];
      }
    }
  }
  return [0, 0, 0, 0];
};
const flower = (petal, center, headY, rad, stemH) => (x, y) => {
  const dx = x - 31.5 - Math.sin((63 - y) * 0.05) * 1.5, hy = y - headY;
  const stem = Math.abs(dx) < 1.6 && y > headY && y < 64 && (63 - y) < stemH;
  const leafL = (63 - y) > 8 && (63 - y) < 22 && Math.abs((x - 31.5) - (y % 2 ? 1 : -1) * ((63 - y) - 8) * 0.9) < 2.2 && Math.abs(x - 31.5) < 13;
  if (Math.hypot(dx, hy) < rad) {
    const d = Math.hypot(dx, hy);
    if (d < rad * 0.38) return [center[0], center[1], center[2], 255, 0.8];
    const k = 0.78 + 0.34 * H2(x, y, 44) + 0.12 * Math.cos(Math.atan2(hy, dx) * 5);
    return [petal[0] * k, petal[1] * k, petal[2] * k, 255, 0.6];
  }
  if (stem || leafL) { const v = (H2(x, y, 45) - 0.5) * 20; return [52 + v, 120 + v, 38 + v, 255, 0.4]; }
  return [0, 0, 0, 0];
};
const wool = (col, seed) => (x, y) => {
  const wv = (((x >> 1) + (y >> 1)) & 1) ? 7 : -7, d = det(x, y, seed) * 24, f = (H2(x, y, seed + 1) - 0.5) * 16;
  return [col[0] + wv + d + f, col[1] + wv + d + f, col[2] + wv + d + f, 255, 0.5 + wv / 30 + f / 60];
};
const marbleFn = (x, y) => {                      // mármore branco com veios cinza e juntas de laje
  const v = Math.abs(nz(x, y, 200, 24) - 0.5), v2 = Math.abs(nz(x + 40, y + 12, 201, 12) - 0.5), d = det(x, y, 202) * 8;
  let k = 236 + d; const vein = v < 0.035 ? 1 - v / 0.035 : 0, vein2 = v2 < 0.02 ? 0.6 * (1 - v2 / 0.02) : 0;
  k -= (vein + vein2) * 46;
  if (x % 32 < 1 || y % 32 < 1) k -= 34;
  return [k, k + 1, k + 4, 255, 0.55 - (vein + vein2) * 0.3 + (x % 32 < 1 || y % 32 < 1 ? -0.35 : 0)];
};
const metalBlock = (base, hi, lo, seed) => (x, y) => {     // bloco metálico com chanfro e brilho diagonal
  const b = Math.min(x, y, 63 - x, 63 - y), d = det(x, y, seed) * 14;
  let c = base, h = 0.6 + det(x, y, seed + 1) * 0.3;
  if (b < 3) { c = (x + y < 64) ? hi : lo; h = 0.9; }
  else if (b < 5) { c = lo; h = 0.2; }
  const shine = Math.abs(((x + y) % 40) - 10) < 3 ? 18 : 0;
  return [c[0] + d + shine, c[1] + d + shine, c[2] + d * 0.6 + shine, 255, h];
};
const TILE_FN = [
  grassTop, // 0
  (x, y) => { // 1 lateral grama
    const edge = 8 + Math.floor(nz(x, 3, 7, 4) * 10 + H2(x, 1, 6) * 4);
    if (y < edge) { const g = grassTop(x, y); if (y >= edge - 3) { g[0] -= 20; g[1] -= 22; g[2] -= 12; } g[4] += 0.18; return g; }
    const dd = dirt(x, y); if (y < edge + 4) { dd[0] -= 14; dd[1] -= 12; dd[2] -= 8; } return dd;
  },
  dirt, // 2
  stone, // 3
  sandFn, // 4
  (x, y) => { // 5 casca
    const col = nzs(x, y, 9, 2, 32) - 0.5, groove = H2(x >> 1, 0, 10) > 0.6 ? -26 : 0, d = nz(x, y, 10, 8) - 0.5;
    return [92 + col * 70 + d * 30 + groove, 68 + col * 52 + d * 22 + groove, 42 + col * 34 + d * 12 + groove, 255, 0.5 + col * 0.8 + d * 0.5 + (groove ? -0.4 : 0)];
  },
  (x, y) => { // 6 tronco topo
    const dx = x - 31.5, dy = y - 31.5;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 28) return [88, 66, 40, 255, 0.7];
    const r = Math.hypot(dx, dy), ring = 0.5 + 0.5 * Math.sin(r * 0.95 + nz(x, y, 11, 16) * 2.2);
    return [172 * (0.78 + 0.28 * ring), 138 * (0.78 + 0.28 * ring), 84 * (0.78 + 0.28 * ring), 255, 0.3 + ring * 0.5];
  },
  (x, y) => { // 7 folhas (cachos com variação de luz)
    if (H2(x >> 2, y >> 2, 12) > 0.8) return [0, 0, 0, 0];
    const d = det(x, y, 11), k = H2(x >> 1, y >> 1, 13) > 0.76 ? -28 : 0, hl = H2(x >> 1, y >> 1, 15) > 0.86 ? 26 : 0;
    return [32 + d * 74 + k + hl, 94 + d * 104 + k + hl, 26 + d * 36 + k, 255, 0.5 + d * 1.1 + (k ? -0.3 : 0)];
  },
  planksFn, // 8
  cobble, // 9
  (x, y) => { // 10 vidro
    if (x < 3 || x > 60 || y < 3 || y > 60) return [205, 232, 242, 255];
    if (((x + y) % 24 < 3 && x > 5 && y > 5 && x < 58 && y < 58)) return [235, 248, 255, 255];
    return [190, 225, 240, 0];
  },
  (x, y) => [40, 100, 200, 255], // 11 (reservado: água)
  (x, y) => plantBlades(x, y, 13, 60, [40, 82, 28], [118, 176, 62], 40),                 // 12 capim alto
  flower([205, 32, 44], [235, 190, 60], 17, 11, 44),                                      // 13 rosa
  flower([248, 208, 38], [214, 150, 22], 25, 8, 36),                                      // 14 dente-de-leão
  (x, y) => { // 15 samambaia
    const yb = 63 - y; if (yb < 0) return [0, 0, 0, 0];
    const lobes = [[0, 0.0], [-14, 0.55], [14, -0.5]];
    for (const [off, tilt] of lobes) {
      const cx = 32 + off + tilt * yb * 0.12, t = Math.min(yb / 56, 1);
      if (yb > 56) continue;
      const w = (1 - t) * 15 + 1.2, dx = Math.abs(x - cx);
      if (dx < 1.4) { const v = (H2(x, y, 46) - 0.5) * 18; return [44 + v, 96 + v, 34 + v, 255, 0.5]; }
      if (dx < w && ((yb >> 2) + (x > cx ? 1 : 0)) % 2 === 0 && yb > (off ? 0 : 6)) { const v = (H2(x, y, 47) - 0.5) * 26; return [38 + v + t * 20, 100 + v + t * 36, 32 + v, 255, 0.55]; }
    }
    return [0, 0, 0, 0];
  },
  (x, y) => { // 16 cascalho
    const [d1, d2, id] = worley(x, y, 8, 80);
    if (d2 - d1 < 1.6) return [60, 58, 56, 255, 0.05];
    const k = (id - 0.5) * 70, warm = id > 0.7 ? 14 : 0;
    return [128 + k + warm, 124 + k, 118 + k - warm, 255, 0.35 + Math.min(1, (d2 - d1) / 4) * 0.5];
  },
  (x, y) => { // 17 tijolos: blocos grandes (4 linhas x 2 colunas), cimento cinza escuro e tons variados de vermelho/marrom
    const row = y >> 4, off = (row & 1) * 16, bx = (x + off) & 31, col = ((x + off) >> 5) & 1;
    if ((y & 15) < 2 || bx < 2) {
      const m = (H2(x, y, 80) - 0.5) * 12;
      return [74 + m, 72 + m, 76 + m, 255, 0.06];
    }
    const pal = [
      [138, 62, 50],  // vermelho tijolo
      [122, 54, 44],  // vermelho queimado
      [148, 72, 52],  // terracota suave
      [114, 66, 50],  // marrom avermelhado
      [132, 74, 52],  // marrom ocre
      [118, 48, 44]   // bordô terroso
    ];
    const base = pal[Math.floor(H2(col, row, 83) * pal.length)];
    const v = det(x, y, 81) * 30 + (H2(x, y, 84) - 0.5) * 8;
    const my = y & 15, rim = (my === 2 || my === 15 || bx === 2 || bx === 31) ? -12 : 0;
    return [base[0] + v + rim, base[1] + v * 0.7 + rim, base[2] + v * 0.55 + rim, 255, 0.74 + det(x, y, 82) * 0.35 + (rim ? -0.15 : 0)];
  },
  (x, y) => { // 18 estante: moldura chanfrada, nicho fundo e livros com lombadas detalhadas
    if (y < 6 || y > 57 || (y >= 28 && y <= 35) || x < 3 || x > 60) {
      const p = planksFn(x, y), rim = (y === 6 || y === 35 || y === 27 || y === 58) ? -18 : 0;
      return [p[0] + rim, p[1] + rim, p[2] + rim, 255, p[4] + 0.25];
    }
    const row = y < 28 ? 0 : 1, ry = row === 0 ? y - 6 : y - 36;
    const bw = 6 + Math.floor(H2(Math.floor(x / 6), row, 83) * 4), bi = Math.floor(x / bw), bx = x % bw;
    const h = H2(bi, row, 84), gap = H2(bi, row, 86) > 0.86;
    const topGap = 2 + Math.floor(H2(bi, row, 87) * 5);
    if (gap || ry < topGap || bx === 0) return [24, 18, 12, 255, 0.05];
    const cols = [[166, 46, 42], [44, 92, 152], [56, 132, 68], [192, 148, 44], [126, 62, 136], [196, 186, 164], [156, 86, 42]];
    const cc = cols[Math.floor(h * cols.length)], v = (H2(x, y, 85) - 0.5) * 18;
    const curve = Math.sin((bx / bw) * Math.PI) * 16;
    const band = (ry === topGap + 3 || ry === 18) ? [220, 195, 110] : null;
    if (band && bx > 1 && bx < bw - 1) return [band[0] + v * 0.4, band[1] + v * 0.4, band[2] + v * 0.4, 255, 0.72];
    return [cc[0] + v + curve, cc[1] + v + curve, cc[2] + v + curve, 255, 0.42 + (curve / 16) * 0.22];
  },
  (x, y) => { // 19 topo da bancada: grade 3x3 com sulcos, borda reforçada e pregos
    const rim = x < 5 || x > 58 || y < 5 || y > 58;
    if (rim) {
      const p = planksFn(x, y);
      const nail = (x === 2 || x === 61) && (y === 2 || y === 61);
      return nail ? [95, 96, 104, 255, 0.9] : [p[0] * 0.72, p[1] * 0.72, p[2] * 0.72, 255, 0.8];
    }
    const gx = Math.abs(((x - 5) % 18) - 0.5) < 1.2 || Math.abs(((y - 5) % 18) - 0.5) < 1.2;
    if (gx) return [64, 42, 22, 255, 0.08];
    const p = planksFn(x, y), grain = (H2(x >> 1, y, 88) - 0.5) * 10;
    return [p[0] + grain, p[1] + grain, p[2] + grain, 255, 0.62];
  },
  (x, y) => { // 20 lateral da bancada: tampo saliente, serra dentada, martelo e esquadro
    const p = planksFn(x, y);
    if (y < 10) return [p[0] * 0.78, p[1] * 0.78, p[2] * 0.78, 255, 0.85];
    if (y < 13) return [46, 30, 16, 255, 0.2];
    if (x < 4 || x > 59 || y > 59) return [p[0] * 0.74, p[1] * 0.74, p[2] * 0.74, 255, 0.78];
    // serra na esquerda
    if (x >= 10 && x <= 22 && y >= 18 && y <= 24) return [116, 76, 36, 255, 0.86];
    if (x >= 12 && x <= 20 && y > 24 && y <= 49) {
      const tooth = (x === 20 && (y & 3) < 2);
      if (!tooth) return [168 - (y - 24) * 0.8, 174 - (y - 24) * 0.8, 186 - (y - 24) * 0.8, 255, 0.88];
    }
    // martelo no centro-direita
    if (x >= 32 && x <= 49 && y >= 18 && y <= 26) {
      const sh = (y < 21 ? 16 : -10);
      return [120 + sh, 124 + sh, 134 + sh, 255, 0.92];
    }
    if (x >= 39 && x <= 42 && y > 26 && y <= 52) return [124, 84, 40, 255, 0.84];
    // esquadro/chave na direita
    if ((x >= 52 && x <= 55 && y >= 20 && y <= 46) || (x >= 47 && x <= 55 && y >= 20 && y <= 23)) {
      return [142, 146, 154, 255, 0.85];
    }
    return [p[0] * 0.92, p[1] * 0.92, p[2] * 0.92, 255, 0.45];
  },
  (x, y) => { // 21 frente da fornalha: arco de pedra com profundidade + brasas e chama viva
    const c = cobble(x, y);
    // boca superior (chaminé/forno)
    if (x >= 14 && x <= 50 && y >= 10 && y <= 24) {
      if (x === 14 || x === 50 || y === 10 || y === 24) return [c[0] * 0.65, c[1] * 0.65, c[2] * 0.65, 255, 0.55];
      const ash = (H2(x, y, 89) - 0.5) * 14;
      return [26 + ash, 24 + ash, 28 + ash, 255, 0.06];
    }
    // boca inferior com arco e brasas incandescentes
    const dx = Math.abs(x - 31.5), arch = y < 38 ? dx * dx * 0.05 : 0;
    if (x >= 16 && x <= 47 && y >= 31 + arch && y <= 55) {
      const ny = (y - 31) / 24;
      const fire = Math.sin(x * 0.45) * 0.25 + Math.cos(y * 0.5) * 0.15 + (H2(x, y, 90) - 0.5) * 0.35;
      const heat = Math.max(0, Math.min(1, ny * 1.15 - dx / 26 + fire * 0.45));
      if (heat > 0.72) return [255, 224, 110, 255, 0.08];
      if (heat > 0.42) return [245, 118, 28, 255, 0.08];
      if (heat > 0.22) return [165, 42, 14, 255, 0.08];
      return [34, 24, 22, 255, 0.05];
    }
    if (x >= 13 && x <= 50 && y >= 28 && y <= 57) return [c[0] * 0.76, c[1] * 0.76, c[2] * 0.76, 255, 0.68];
    return c;
  },
  (x, y) => { // 22 topo da fornalha: blocos de pedra com aro da chaminé
    const c = cobble(x, y), r = Math.hypot(x - 31.5, y - 31.5);
    if (r < 9) return [32, 30, 34, 255, 0.12];
    if (r < 14) return [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72, 255, 0.78];
    return [c[0] * 1.06, c[1] * 1.06, c[2] * 1.06, 255, c[4]];
  },
  oreFn([26, 26, 30], 90, true),     // 23 carvão
  oreFn([222, 178, 150], 100, false), // 24 ferro
  oreFn([250, 222, 60], 110, true),   // 25 ouro
  oreFn([90, 236, 226], 120, true),   // 26 diamante
  (x, y) => { // 27 arenito
    const s = sandFn(x, y), band = ((y + 6) % 16) < 2 ? -22 : 0, top = y < 10 ? 10 : 0;
    return [s[0] - 6 + band + top, s[1] - 8 + band + top, s[2] - 10 + band, 255, s[4] + (band ? -0.3 : 0)];
  },
  (x, y) => { // 28 tijolos de pedra
    const row = y >> 5, bx = (x + (row & 1) * 16) & 31, my = y & 31;
    if (my < 2 || bx < 2) return [78, 78, 84, 255, 0.05];
    const s = stone(x, y), ch = (my < 5 || bx < 5) ? 14 : (my > 28 || bx > 28) ? -14 : 0;
    return [s[0] * 1.06 + ch, s[1] * 1.06 + ch, s[2] * 1.06 + ch, 255, 0.7 + (s[4] - 0.5) * 0.3];
  },
  wool([168, 40, 40], 130),   // 29 lã vermelha
  wool([226, 184, 40], 140),  // 30 lã amarela
  wool([226, 226, 220], 150), // 31 lã branca
  (x, y) => { // 32 lanterna (emissiva)
    const e = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5));
    if (e > 27 || Math.abs(x - 31.5) < 1.5 || Math.abs(y - 31.5) < 1.5) return [64, 52, 40, 255, 0.9];
    const r = Math.hypot(x - 31.5, y - 31.5) / 28, v = (H2(x, y, 160) - 0.5) * 20;
    return [255, 215 - r * 70 + v, 120 - r * 70, 255, 0.55];
  },
  (x, y) => { // 33 fogueira: lenha cruzada na base + cone de fogo
    const yb = 63 - y, dx = Math.abs(x - 31.5);
    if (yb < 12 && dx < 24) {
      const log = Math.abs((x - 31.5) * 0.42 - (yb - 5)) < 3.5 || Math.abs((x - 31.5) * 0.42 + (yb - 5)) < 3.5 || yb < 5;
      if (log) { const v = (H2(x, y, 170) - 0.5) * 26; return [78 + v, 48 + v * 0.7, 26 + v * 0.4, 255, 0.5]; }
    }
    const h = yb / 54, w = (1 - h * 0.75) * 22 + Math.sin(y * 0.35 + x * 0.2) * 3;
    if (yb >= 6 && yb < 56 && dx < w) {
      const core = 1 - dx / Math.max(1, w) - h * 0.45;
      if (core > 0.35) return [255, 224, 96, 255, 0.5];
      return [245, 110 + core * 140, 24, 255, 0.5];
    }
    return [0, 0, 0, 0];
  },
  (x, y) => { // 34 neve
    const d = det(x, y, 180) * 22, sp = H2(x, y, 181) > 0.985 ? 18 : 0;
    return [234 + d + sp, 242 + d + sp, 250 + d * 0.6 + sp, 255, 0.5 + det(x, y, 182) * 0.9];
  },
  (x, y) => { // 35 cacto (lateral): gomos verticais com espinhos
    const rib = Math.abs((x % 16) - 8) / 8, d = det(x, y, 185) * 14;
    if (H2(x >> 1, y >> 2, 186) > 0.93 && (x % 16) > 3 && (x % 16) < 13) return [238, 232, 190, 255, 0.95];
    return [52 + (1 - rib) * 26 + d, 118 + (1 - rib) * 30 + d, 46 + (1 - rib) * 14 + d, 255, 0.25 + (1 - rib) * 0.75];
  },
  (x, y) => { // 36 cacto (topo)
    const dx = x - 31.5, dy = y - 31.5, e = Math.max(Math.abs(dx), Math.abs(dy)), d = det(x, y, 188) * 16;
    if (e > 27) return [38, 96, 34, 255, 0.35];
    const ring = 0.5 + 0.5 * Math.cos(Math.hypot(dx, dy) * 0.5);
    return [60 + ring * 24 + d, 128 + ring * 22 + d, 52 + d, 255, 0.4 + ring * 0.5];
  },
  marbleFn,                                                          // 37 mármore
  (x, y) => { // 38 capitel da coluna (topo/base): mármore com anel entalhado
    const m = marbleFn(x, y), e = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5));
    if (e > 28) return [m[0] * 0.8, m[1] * 0.8, m[2] * 0.82, 255, 0.85];
    if (e > 20 && e < 23) return [m[0] * 0.84, m[1] * 0.84, m[2] * 0.86, 255, 0.2];
    return m;
  },
  (x, y) => { // 39 coluna (lateral): caneluras verticais
    const m = marbleFn(x, y), f = Math.abs((x % 16) - 7.5) / 8, k = 0.86 + (1 - f) * 0.16;
    return [m[0] * k, m[1] * k, m[2] * k, 255, 0.25 + (1 - f) * 0.75];
  },
  (x, y) => { // 40 telha de ardósia azul: fileiras escamadas
    const row = y >> 4, off = (row & 1) * 8, bx = (x + off) & 15, by = y & 15;
    const sc = Math.hypot(bx - 7.5, by - 4) / 11, edge = by > 12 || bx < 1;
    const cv = H2((x + off) >> 4, row, 190), v = (det(x, y, 191) * 22) + (cv - 0.5) * 22;
    if (edge) return [30 + v * 0.3, 34 + v * 0.3, 46 + v * 0.3, 255, 0.05];
    return [64 + v, 82 + v, 112 + v * 1.1, 255, 0.35 + (1 - Math.min(1, sc)) * 0.5];
  },
  (x, y) => { // 41 carpete: vinho liso, trama fina e friso dourado discreto na borda
    const e = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)), w = (((x >> 1) + (y >> 1)) & 1) ? 5 : -5, d = (H2(x, y, 193) - 0.5) * 9;
    if (e > 27.5 && e < 29.5) return [176 + d, 140 + d, 70 + d * 0.5, 255, 0.6];
    if (e >= 29.5) return [78 + w + d, 18 + d * 0.4, 28 + d * 0.4, 255, 0.35];
    return [112 + w + d, 24 + d * 0.5, 38 + d * 0.5, 255, 0.5 + w / 40];
  },
  metalBlock([252, 208, 60], [255, 244, 160], [158, 112, 20], 195),    // 42 bloco de ouro
  metalBlock([214, 218, 226], [250, 252, 255], [112, 118, 132], 196),  // 43 bloco de ferro
  (x, y) => { // 44 bloco de diamante: facetas triangulares
    const m = metalBlock([86, 226, 224], [200, 255, 252], [30, 140, 150], 197)(x, y);
    const f = ((x + y) % 21 < 2 || (x - y + 64) % 21 < 2) ? 26 : 0;
    return [m[0] + f, m[1] + f, m[2] + f, 255, m[4]];
  },
  (x, y) => { // 45 madeira escura (mogno) em tábuas
    const p = planksFn(x, y);
    return [p[0] * 0.5 + 6, p[1] * 0.38 + 2, p[2] * 0.34, 255, p[4]];
  },
  (x, y) => { // 46 vitral: quatro painéis (azul/vinho) separados por chumbo
    const lead = x < 3 || y < 3 || x > 60 || y > 60 || (x >= 30 && x <= 33) || (y >= 30 && y <= 33);
    if (lead) return [40, 40, 48, 255, 0.05];
    const blue = ((x < 30) === (y < 30)), c = blue ? [52, 92, 176] : [150, 38, 56];
    const lx = (x % 32), ly = (y % 32), g = 0.88 + 0.2 * (1 - Math.hypot(lx - 16, ly - 16) / 22) + (H2(x >> 2, y >> 2, 199) - 0.5) * 0.08;
    return [c[0] * g, c[1] * g, c[2] * g, 255, 0.3 + g * 0.2];
  },
  (x, y) => { // 47 porta (metade de baixo): mogno com dois painéis em relevo e maçaneta dourada
    const p = planksFn(x, y), edge = x < 4 || x > 59 || y < 2;
    const pan = (x > 9 && x < 54 && y > 8 && y < 58), inner = (x > 15 && x < 48 && y > 14 && y < 52);
    let k = 0.46; if (edge) k = 0.36; else if (pan && !inner) k = 0.3; else if (inner) k = 0.54;
    if (x > 44 && x < 51 && y > 2 && y < 9) return [214, 168, 52, 255, 0.95];
    return [p[0] * k + 8, p[1] * k * 0.78 + 3, p[2] * k * 0.7, 255, 0.35 + (inner ? 0.35 : pan ? 0.0 : 0.5)];
  },
  (x, y) => { // 48 porta (metade de cima): moldura de mogno com vidro
    const p = planksFn(x, y), frame = x < 8 || x > 55 || y < 4 || y > 40;
    if (!frame) {
      const sh = 0.9 + 0.2 * Math.max(0, 1 - Math.abs((x + y * 0.6) % 40 - 20) / 6);
      return [150 * sh, 200 * sh, 224 * sh, 255, 0.2];
    }
    return [p[0] * 0.44 + 8, p[1] * 0.34 + 3, p[2] * 0.3, 255, 0.5];
  },
  (x, y) => { // 49 concreto branco liso: juntas finas de forma e poros
    const d = det(x, y, 210) * 7, j = (x % 32 < 1 || y % 32 < 1) ? -22 : 0, pore = H2(x, y, 211) > 0.996 ? -34 : 0;
    const k = 238 + d + j + pore; return [k, k, k - 2, 255, 0.5 + (j ? -0.3 : 0) + det(x, y, 212) * 0.3];
  },
  (x, y) => { // 50 concreto grafite
    const d = det(x, y, 213) * 9, j = (x % 32 < 1 || y % 32 < 1) ? -16 : 0, pore = H2(x, y, 214) > 0.996 ? -22 : 0;
    const k = 66 + d + j + pore; return [k, k + 1, k + 4, 255, 0.5 + (j ? -0.3 : 0) + det(x, y, 215) * 0.3];
  }
];
const RELIEF_STEPS = 3, RELIEF_GAIN = 0.55;   // degraus de altura e força geral do relevo (menor = mais liso)
const NSTR_DEFAULT = 4.0;
const NSTR = { 0: 4.0, 1: 4.0, 2: 5.0, 3: 6.0, 4: 2.5, 5: 6.0, 6: 4.0, 7: 5.0, 8: 4.5, 9: 7.0, 10: 0, 11: 0, 12: 1.5, 13: 1.5, 14: 1.5, 15: 1.5, 16: 5.0, 17: 5.0, 18: 4.0, 19: 4.5, 20: 4.5, 21: 5.0, 22: 7.0, 27: 3.0, 29: 2.0, 30: 2.0, 31: 2.0, 32: 3.0, 33: 1.0, 37: 3.0, 38: 3.5, 47: 3.5, 48: 2.5, 49: 2.0, 50: 2.0, 39: 4.0, 40: 5.0, 41: 2.5, 42: 3.0, 43: 3.0, 44: 4.0, 45: 4.5, 46: 3.0 };
// texturas modernas (textures-modern.js): camadas LAY0.. na ordem de MD.TEXN (models.js); POMX = profundidade do parallax por camada nova
const POMX = [];
{
  const MT = modernTextures();
  if (TILE_FN.length !== MD.LAY0) throw new Error('camadas antigas: ' + TILE_FN.length);
  Object.assign(MT, natureTextures());
  Object.assign(MT, urbanTextures());
  MT.tronco_h = { fn: (x, y) => TILE_FN[5](y, x), nstr: NSTR[5], pom: 0.03 };      // tronco/coluna deitados: mesma textura girada 90°
  MT.coluna_h = { fn: (x, y) => TILE_FN[39](y, x), nstr: NSTR[39], pom: 0.03 };
  if (MT.tabuas_lisa) { TILE_FN[8] = MT.tabuas_lisa.fn; NSTR[8] = MT.tabuas_lisa.nstr; }   // bloco de tábuas básico: madeira lisa
  MD.TEXN.forEach((n, i) => {
    const t = MT[n]; if (!t) throw new Error('textura ausente: ' + n);
    TILE_FN.push(t.fn); NSTR[MD.LAY0 + i] = t.nstr; POMX.push(t.pom);
  });
}
const tilePixels = [], tileNormals = [];
TILE_FN.forEach((fn, ti) => {
  const hi = new Float32Array(T * T), ci = new Float32Array(T * T * 4);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const c = fn(x, y), i = y * T + x;
    ci[i * 4] = c[0]; ci[i * 4 + 1] = c[1]; ci[i * 4 + 2] = c[2]; ci[i * 4 + 3] = c[3];
    hi[i] = c[4] !== undefined ? c[4] : (c[3] ? (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255 : 0.3);
  }
  const px = new Uint8ClampedArray(TS * TS * 4), hs = new Float32Array(TS * TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    let r = 0, g = 0, b = 0, a = 0, h = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = (y * 2 + dy) * T + x * 2 + dx, al = ci[i * 4 + 3];
      r += ci[i * 4] * al; g += ci[i * 4 + 1] * al; b += ci[i * 4 + 2] * al; a += al; h += hi[i];
    }
    const o = (y * TS + x) * 4, w = Math.max(a, 1), p0 = (y * 2 * T + x * 2), pa = ci[p0 * 4 + 3];
    const mixP = (avg, pt) => pa > 0 ? avg * 0.35 + pt * 0.65 : avg;
    const ct = (v) => Math.max(0, Math.min(255, 128 + (v - 128) * 1.14));
    px[o] = ct(mixP(r / w, ci[p0 * 4])); px[o + 1] = ct(mixP(g / w, ci[p0 * 4 + 1])); px[o + 2] = ct(mixP(b / w, ci[p0 * 4 + 2]));
    px[o + 3] = a / 4 > 127 ? 255 : 0;
    hs[y * TS + x] = h / 4 * 0.35 + hi[p0] * 0.65;
  }
  {
    let mn = 1e9, mx = -1e9;
    for (let i = 0; i < hs.length; i++) { if (hs[i] < mn) mn = hs[i]; if (hs[i] > mx) mx = hs[i]; }
    if (mx - mn > 1e-3) for (let i = 0; i < hs.length; i++) hs[i] = (hs[i] - mn) / (mx - mn);
    for (let i = 0; i < hs.length; i++) hs[i] = Math.round(hs[i] * RELIEF_STEPS) / RELIEF_STEPS;   // altura em poucos degraus: relevo de pixel (quadrado, sem veios nem borrões)
  }
  const nr = new Uint8ClampedArray(TS * TS * 4), k = (NSTR[ti] !== undefined ? NSTR[ti] : NSTR_DEFAULT) * RELIEF_GAIN;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const hl = hs[y * TS + (x + TS - 1) % TS], hr = hs[y * TS + (x + 1) % TS];
    const hu = hs[((y + TS - 1) % TS) * TS + x], hd = hs[((y + 1) % TS) * TS + x];
    const nx = (hl - hr) * 0.5 * k, ny = (hd - hu) * 0.5 * k, len = Math.hypot(nx, ny, 1), o = (y * TS + x) * 4;
    nr[o] = (nx / len * 0.5 + 0.5) * 255; nr[o + 1] = (ny / len * 0.5 + 0.5) * 255; nr[o + 2] = (1 / len * 0.5 + 0.5) * 255;
    nr[o + 3] = hs[y * TS + x] * 255;
  }
  tilePixels.push(px); tileNormals.push(nr);
});
