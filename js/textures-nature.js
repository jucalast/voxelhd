'use strict';
/* textures-nature.js — texturas das matérias-primas: terras, rochas, madeiras (5 espécies) e plantas.
   natureTextures() usa os helpers de textures.js (H2, nz, det, TILE_FN, dirt, sandFn, flower, plantBlades) e é chamada por lá. */
function natureTextures() {
  const tint = (fn, m, a) => (x, y) => { const c = fn(x, y); return [c[0] * m[0] + (a ? a[0] : 0), c[1] * m[1] + (a ? a[1] : 0), c[2] * m[2] + (a ? a[2] : 0), c[3], c[4]]; };
  const O = (fn, nstr, pom) => ({ fn, nstr: nstr === undefined ? 4 : nstr, pom: pom || 0 });
  const noisy = (base, amp, seed, h) => (x, y) => { const d = det(x, y, seed) * amp, f = (H2(x, y, seed + 7) - 0.5) * amp * 0.35; return [base[0] + d + f, base[1] + d + f, base[2] + d * 0.9 + f, 255, h === undefined ? 0.5 + d / 120 : h]; };
  const speck = (base, dark, light, seed, amp) => (x, y) => {
    const d = det(x, y, seed) * amp, r = H2(x >> 1, y >> 1, seed + 3);
    if (r > 0.9) return [light[0], light[1], light[2], 255, 0.72];
    if (r < 0.1) return [dark[0], dark[1], dark[2], 255, 0.3];
    return [base[0] + d, base[1] + d, base[2] + d, 255, 0.5 + d / 100];
  };
  const T0 = {};
  // terras e argilas
  T0.barro = O(noisy([150, 158, 174], 9, 301, 0.55), 2.0);
  T0.argila_v = O(noisy([176, 98, 72], 11, 302, 0.55), 2.5);
  T0.lama = O((x, y) => { const c = noisy([66, 50, 40], 16, 303, 0.35)(x, y), g = nz(x, y, 304, 10) > 0.7 ? 24 : 0; return [c[0] + g, c[1] + g, c[2] + g * 0.8, 255, 0.3 + (g ? 0.3 : 0)]; }, 2.0);
  T0.terra_b = O(tint(dirt, [1.25, 1.1, 0.9], [8, 4, 0]), 5.0);
  T0.areia_v = O(tint(sandFn, [1.0, 0.56, 0.38], [0, -4, -10]), 2.5);
  T0.arenito_v = O(tint(TILE_FN[27], [1.0, 0.6, 0.42]), 3.0);
  // rochas
  T0.calcario = O((x, y) => { const c = noisy([222, 214, 190], 14, 305)(x, y), s = Math.sin(y * 0.36 + nz(x, y, 306, 16) * 3) * 5; return [c[0] + s, c[1] + s, c[2] + s, 255, c[4]]; }, 3.0);
  T0.granito = O(speck([158, 108, 92], [100, 64, 56], [214, 170, 150], 307, 22), 4.5);
  T0.diorito = O(speck([196, 196, 198], [120, 120, 124], [240, 240, 240], 308, 16), 4.5);
  T0.andesito = O(speck([138, 138, 140], [98, 98, 102], [172, 172, 174], 309, 16), 4.5);
  T0.basalto = O((x, y) => { const k = (nzs(x, y, 310, 3, 48) - 0.5) * 46, j = (x & 31) < 1 ? -26 : 0, f = (H2(x, y, 311) - 0.5) * 8; return [56 + k + j + f, 58 + k + j + f, 66 + k + j + f, 255, 0.5 + k / 140 + (j ? -0.3 : 0)]; }, 4.0);
  T0.obsidiana = O((x, y) => { const g = Math.max(0, Math.sin((x + y) * 0.2 + nz(x, y, 312, 16) * 4)) * (nz(x, y, 313, 20) > 0.45 ? 40 : 12); return [22 + g * 0.7, 14 + g * 0.3, 38 + g, 255, 0.85]; }, 1.0);
  T0.gelo = O((x, y) => { const v = Math.abs(nz(x, y, 314, 24) - 0.5), c = noisy([166, 206, 240], 10, 315, 0.75)(x, y); if (v < 0.03) return [232, 245, 255, 255, 0.9]; return c; }, 1.5);
  T0.feno = O((x, y) => {
    const band = (y >= 20 && y <= 24) || (y >= 42 && y <= 46), d = (H2(x, y, 316) - 0.5) * 30, line = (y & 3) === 0 ? -22 : 0;
    if (band) return [140 + d * 0.5, 92 + d * 0.4, 44, 255, 0.7];
    return [214 + d + line, 176 + d + line, 70 + d * 0.5 + line * 0.5, 255, 0.5 + line / 80];
  }, 3.0);
  T0.musgo = O((x, y) => { const d = det(x, y, 317), s = H2(x >> 1, y >> 1, 318) > 0.8 ? -22 : 0; return [58 + d * 64 + s, 114 + d * 84 + s, 34 + d * 30 + s * 0.5, 255, 0.55 + d]; }, 3.5);
  // madeiras: cada espécie tem casca (cs), anéis do corte (an), tábuas (tb) e folhas (fl)
  const birchBark = (x, y) => { const d = det(x, y, 320) * 18, dash = H2(x >> 3, y >> 3, 321) > 0.72 && (y & 7) < 3; if (dash) return [44, 42, 40, 255, 0.2]; const k = 226 + d; return [k, k - 2, k - 8, 255, 0.5 + d / 80]; };
  const cherryLeaf = (x, y) => { const c = TILE_FN[7](x, y); if (c[3] === 0) return c; const k = (c[1] - 60) / 140; return [210 + k * 44, 118 + k * 58, 158 + k * 44, 255, c[4]]; };
  const W = {
    bet: { cs: birchBark, an: tint(TILE_FN[6], [1.25, 1.22, 1.1]), tb: tint(TILE_FN[8], [1.1, 1.1, 0.95], [24, 20, 0]), fl: tint(TILE_FN[7], [1.25, 1.25, 0.7]) },
    pin: { cs: tint(TILE_FN[5], [0.62, 0.52, 0.48]), an: tint(TILE_FN[6], [0.62, 0.55, 0.5]), tb: tint(TILE_FN[8], [0.74, 0.6, 0.46]), fl: tint(TILE_FN[7], [0.55, 0.95, 0.85]) },
    aca: { cs: tint(TILE_FN[5], [1.0, 0.9, 0.85], [28, 24, 22]), an: tint(TILE_FN[6], [1.12, 0.7, 0.5]), tb: tint(TILE_FN[8], [1.25, 0.62, 0.38]), fl: tint(TILE_FN[7], [1.15, 1.05, 0.55]) },
    cer: { cs: tint(TILE_FN[5], [1.15, 0.8, 0.82], [20, 0, 6]), an: tint(TILE_FN[6], [1.2, 0.8, 0.8]), tb: tint(TILE_FN[8], [1.25, 0.86, 0.86]), fl: cherryLeaf },
    cav: { cs: tint(TILE_FN[5], [0.5, 0.45, 0.45]), an: tint(TILE_FN[6], [0.5, 0.42, 0.34]), tb: tint(TILE_FN[8], [0.48, 0.38, 0.3]), fl: tint(TILE_FN[7], [0.62, 0.82, 0.6]) }
  };
  for (const s in W) { T0[s + '_cs'] = O(W[s].cs, 4.5); T0[s + '_an'] = O(W[s].an, 4.0); T0[s + '_tb'] = O(W[s].tb, 4.0); T0[s + '_fl'] = O(W[s].fl, 4.0); }
  // plantas
  T0.tulipa_v = O(flower([222, 30, 44], [150, 12, 24], 20, 8, 42), 1.0);
  T0.tulipa_r = O(flower([246, 124, 172], [232, 76, 128], 20, 8, 42), 1.0);
  T0.margarida = O(flower([246, 246, 240], [248, 202, 40], 18, 10, 40), 1.0);
  T0.centaurea = O(flower([64, 96, 232], [30, 40, 140], 17, 9, 44), 1.0);
  T0.orquidea = O(flower([86, 204, 232], [255, 255, 255], 19, 9, 40), 1.0);
  T0.lavanda = O((x, y) => {
    const yb = 63 - y;
    for (let i = 0; i < 5; i++) {
      const cx = 10 + i * 11 + (H2(i, 0, 81) - 0.5) * 5, top = 40 + H2(i, 1, 82) * 16, lean = (H2(i, 2, 83) - 0.5) * 0.2, sx = cx + lean * yb;
      if (yb < top && Math.abs(x - sx) < 1.2 && yb < 30) { const v = (H2(x, y, 84) - 0.5) * 16; return [66 + v, 118 + v, 52 + v, 255, 0.5]; }
      if (yb >= 24 && yb < top && Math.abs(x - sx) < 3.2 - (yb - 24) / 14 && H2(x >> 1, y >> 1, 85) > 0.28) { const v = (H2(x, y, 86) - 0.5) * 36; return [150 + v, 100 + v * 0.7, 206 + v * 0.5, 255, 0.6]; }
    }
    return [0, 0, 0, 0];
  }, 1.0);
  T0.moita = O((x, y) => {
    const dx = (x - 31.5) / 28, dy = (y - 42) / 21, r = Math.hypot(dx, dy * (dy < 0 ? 1.15 : 1)) + (nz(x, y, 90, 8) - 0.5) * 0.35;
    if (r > 1.0 || y > 62) return [0, 0, 0, 0];
    if (H2(x >> 2, y >> 2, 93) > 0.94) return [200, 30, 52, 255, 0.7];
    const d = det(x, y, 91), k = H2(x >> 1, y >> 1, 92) > 0.8 ? -26 : 0;
    return [38 + d * 70 + k, 98 + d * 100 + k, 30 + d * 30, 255, 0.5];
  }, 1.0);
  const mush = (cap, spot) => (x, y) => {
    const dx = x - 31.5;
    if (Math.abs(dx) < 5.5 && y >= 36 && y <= 60) { const v = (H2(x, y, 94) - 0.5) * 16; return [226 + v, 214 + v, 188 + v, 255, 0.5]; }
    const cdx = dx / 19, cdy = (y - 38) / 13;
    if (y <= 40 && cdx * cdx + cdy * cdy < 1) {
      if (spot && (Math.hypot(x - 24, y - 33) < 3.4 || Math.hypot(x - 38, y - 31) < 3.1 || Math.hypot(x - 31, y - 26) < 2.7)) return [spot[0], spot[1], spot[2], 255, 0.7];
      const v = (H2(x, y, 95) - 0.5) * 22, sh = 1 - Math.max(0, (y - 30) / 14) * 0.3; return [(cap[0] + v) * sh, (cap[1] + v) * sh, (cap[2] + v) * sh, 255, 0.55];
    }
    return [0, 0, 0, 0];
  };
  T0.cogu_v = O(mush([206, 34, 40], [246, 240, 230]), 1.0);
  T0.cogu_m = O(mush([150, 104, 66], null), 1.0);
  T0.grama_s = O((x, y) => plantBlades(x, y, 14, 52, [118, 98, 44], [205, 184, 98], 95), 1.0);
  // pântano: lentilha-d'água (tapete de folhinhas com frestas), vitória-régia, taboa e barba-de-velho
  // praia: tronco de coqueiro (anéis), folha de coqueiro (folíolos em espinha de peixe, vazada), lona listrada do guarda-sol
  T0.tronco_coq = O((x, y) => {
    const ring = (y + Math.floor(H2(x >> 3, 0, 410) * 3)) % 9, d = det(x, y, 411) * 14, ed = ring < 2 ? -30 : ring === 2 ? 12 : 0;
    return [128 + d + ed, 112 + d + ed, 92 + d * 0.8 + ed, 255, ring < 2 ? 0.3 : 0.55 + d / 80];
  }, 4.0);
  T0.folha_coq = O((x, y) => {
    const v = (H2(x, y, 412) - 0.5) * 18;
    for (const cx of [16, 48]) {
      const dx = x - cx;
      if (Math.abs(dx) < 1.3) return [96 + v, 112 + v, 40, 255, 0.6];                             // nervura central
      const side = dx > 0 ? 1 : -1, t = ((y + Math.abs(dx) * 0.9) % 7);
      if (Math.abs(dx) < 15 && t < 3.2) return [60 + v + (t < 1 ? 20 : 0), 132 + v + (t < 1 ? 26 : 0), 46 + v * 0.5, 255, 0.5];   // folíolos inclinados
    }
    return [0, 0, 0, 0];
  }, 1.5);
  T0.tec_listra = O((x, y) => { const st = Math.floor(x / 8) % 2, v = (H2(x, y, 413) - 0.5) * 10; return st ? [236 + v, 228 + v, 210 + v, 255, 0.5] : [44 + v, 128 + v, 140 + v, 255, 0.5]; }, 1.0);
  // casa de praia (referências do usuário): tecido turquesa, manta estampada, juta, toalha, arenito esculpido, pastilha de vidro água
  T0.tec_turq = O((x, y) => { const w = ((x + y) & 1) ? 7 : -5, d = det(x, y, 420) * 18; return [38 + d + w, 160 + d + w, 172 + d + w, 255, 0.5 + d / 90]; }, 1.5);
  T0.tec_padrao = O((x, y) => {
    const row = Math.floor(y / 8), z = Math.abs(((x + row * 4) % 16) - 8), v = (H2(x, y, 421) - 0.5) * 10;
    return Math.abs(z - (y % 8)) < 1.6 ? [40 + v, 150 + v, 162 + v, 255, 0.6] : [236 + v, 230 + v, 216 + v, 255, 0.5];
  }, 1.2);
  T0.juta = O((x, y) => {
    const w = (((x >> 1) + (y >> 1)) & 1) ? 12 : -9, v = (H2(x, y, 422) - 0.5) * 16, ln = y & 31;
    if (ln === 3 && (x & 3) < 2) return [56 + v, 150 + v, 150 + v, 255, 0.6];                  // pontilhado turquesa
    if (ln === 7 || ln === 8) return [150 + v, 112 + v, 70 + v, 255, 0.45];                     // faixa marrom
    return [198 + w + v, 170 + w + v, 124 + w * 0.8 + v, 255, 0.5 + w / 60];
  }, 2.0);
  T0.toalha = O((x, y) => { const d = det(x, y, 423) * 16, r = Math.abs(((x + y * 0.3) % 10) - 5) < 0.8 ? -14 : 0; return [238 + d + r, 234 + d + r, 224 + d + r, 255, 0.55 + d / 80]; }, 2.0);
  T0.arenito_e = O((x, y) => {
    // arenito liso bege-tostado com o desenho esculpido bem suave (como na referência)
    const d = Math.abs((x & 15) - 7.5) + Math.abs((y & 15) - 7.5), gr = (d > 6.8 && d < 8.2) ? -8 : (d < 2.2 ? -4 : 0), n = det(x, y, 424) * 10, f = (H2(x >> 1, y >> 1, 425) - 0.5) * 10;
    return [222 + n + gr + f, 192 + n + gr + f, 142 + n * 0.8 + gr + f, 255, 0.5 + (gr ? -0.08 : 0) + n / 120];
  }, 3.0);
  T0.pastilha_aqua = O((x, y) => {
    if ((x & 7) === 0 || (y & 7) === 0) return [214, 226, 224, 255, 0.2];                         // rejunte
    const t = (H2(x >> 3, y >> 3, 426) - 0.5) * 26, s = (H2(x, y, 427) - 0.5) * 8;
    return [118 + t + s, 198 + t * 0.6 + s, 204 + t * 0.4 + s, 255, 0.7];
  }, 1.5);
  T0.lentilha = O((x, y) => {
    const r = H2(x >> 1, y >> 1, 401), v = (H2(x, y, 402) - 0.5) * 22;
    if (r < 0.34) return [0, 0, 0, 0];
    return r > 0.86 ? [150 + v, 196 + v, 64 + v * 0.5, 255, 0.6] : [92 + v, 150 + v, 38 + v * 0.5, 255, 0.5];
  }, 1.0);
  T0.vitoria = O((x, y) => {
    const pads = [[20, 22, 13], [45, 40, 15], [16, 50, 9]];
    for (let i = 0; i < pads.length; i++) {
      const [cx, cy, rr] = pads[i], dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      if (d > rr || (Math.abs(ang - (0.6 + i)) < 0.22 && d > 2)) continue;              // fenda da folha
      if (i === 1 && Math.hypot(x - 49, y - 36) < 3.2) return Math.hypot(x - 49, y - 36) < 1.3 ? [250, 214, 90, 255, 0.9] : [244, 150, 196, 255, 0.8];   // flor rosa
      const v = (H2(x, y, 403) - 0.5) * 14, rim = d > rr - 1.3 ? -26 : 0, vein = (Math.abs(Math.sin(ang * 7)) < 0.12 && d > 3) ? 14 : 0;
      return [58 + v + rim + vein, 124 + v + rim + vein, 40 + v * 0.5 + rim, 255, 0.55];
    }
    return [0, 0, 0, 0];
  }, 1.0);
  T0.taboa = O((x, y) => {
    const yb = 63 - y;
    for (const [cx, top] of [[22, 58], [40, 50]]) if (Math.abs(x - cx) < 2.6 && yb > top - 16 && yb < top) { const v = (H2(x, y, 404) - 0.5) * 16; return [104 + v, 66 + v, 36 + v, 255, 0.7]; }   // espiga marrom
    for (const cx of [22, 40]) if (Math.abs(x - cx) < 0.8 && yb < 62) { const v = (H2(x, y, 405) - 0.5) * 12; return [80 + v, 112 + v, 48, 255, 0.5]; }
    return plantBlades(x, y, 9, 60, [44, 92, 34], [118, 160, 70], 406);
  }, 1.0);
  T0.barba = O((x, y) => {
    for (let i = 0; i < 9; i++) {
      const cx = 4 + i * 7 + (H2(i, 0, 407) - 0.5) * 4, len = 26 + H2(i, 1, 408) * 38, sx = cx + Math.sin(y * 0.22 + i) * 1.6;
      if (y < len && Math.abs(x - sx) < 1.1 + (y < 10 ? 0.8 : 0)) { const v = (H2(x, y, 409) - 0.5) * 26; return [146 + v, 156 + v, 128 + v, 255, 0.5]; }
    }
    return [0, 0, 0, 0];
  }, 1.0);
  return T0;
}
