'use strict';
/* worker.js — Web Worker: geração de terreno + greedy meshing (serializado em Blob) */
/* ---------------------------------------------------------------------
   WORKER: terreno + malha
   --------------------------------------------------------------------- */
function workerMain() {
  const H = 96, SECS = 6, SEA = 24;
  const BLK = {
    1: [0, 2, 1], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [6, 6, 5], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 11, 11],
    11: [12, 12, 12], 12: [13, 13, 13], 13: [14, 14, 14], 14: [15, 15, 15],
    15: [16, 16, 16], 16: [17, 17, 17], 17: [8, 8, 18], 18: [19, 8, 20], 19: [22, 22, 21],
    20: [23, 23, 23], 21: [24, 24, 24], 22: [25, 25, 25], 23: [26, 26, 26],
    24: [27, 27, 27], 25: [28, 28, 28], 26: [29, 29, 29], 27: [30, 30, 30], 28: [31, 31, 31], 29: [32, 32, 32],
    30: [33, 33, 33], 31: [34, 34, 34], 32: [36, 36, 35],
    33: [37, 37, 37], 34: [38, 38, 39], 35: [40, 40, 40], 36: [41, 41, 41], 37: [42, 42, 42], 38: [43, 43, 43], 39: [44, 44, 44], 40: [45, 45, 45], 41: [46, 46, 46]   // mansão
  };
  const MD = makeModels();                                           // blocos 3D e revestimentos (models.js)
  const PART_MATS = [7, 8, 25, 33, 40, 16, 35, 24], PART0 = 42;   // duplicado de config.js (42..89 lajes/escadas)
  BLK[98] = [49, 49, 49]; BLK[99] = [50, 50, 50];
  for (let i = 90; i < 94; i++) BLK[i] = [45, 45, 47];
  for (let i = 94; i < 98; i++) BLK[i] = [45, 45, 48];
  for (const id in MD.blk) BLK[id] = MD.blk[id];
  for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) BLK[PART0 + m * 6 + k] = BLK[PART_MATS[m]];
  const NID = 8192;
  const BOXES = new Array(NID).fill(null);                           // id -> caixas do modelo (lajes, escadas, portas, móveis...)
  for (const id in MD.box) BOXES[id] = MD.box[id];
  const TR = new Uint8Array(NID); // transparentes p/ culling de faces
  TR[0] = TR[6] = TR[9] = TR[10] = TR[11] = TR[12] = TR[13] = TR[14] = TR[30] = 1;
  for (const id in MD.box) TR[id] = 1;                               // modelos não vedam as faces vizinhas
  for (const id in MD.box) {                                         // ...exceto peça que ocupa o bloco inteiro (tronco/coluna deitados): é parede de verdade
    const bx = MD.box[id];                                           // (segura a luz do céu e esconde as faces vizinhas)
    if (bx.some((b) => !b.nc && b.b[0] <= 0 && b.b[1] <= 0 && b.b[2] <= 0 && b.b[3] >= 64 && b.b[4] >= 64 && b.b[5] >= 64)) TR[id] = 0;
  }
  for (const id in MD.trans) TR[id] = 1;                             // cobogó (vazado)
  const FLOATY = MD.floaty || {};                                   // tapetes que boiam: não escondem a face de cima da água
  const PLANT_LAYER = { 11: 12, 12: 13, 13: 14, 14: 15, 30: 33 };
  for (const id in MD.plants) { PLANT_LAYER[id] = MD.plants[id]; TR[id] = 1; }   // plantas novas (models.js)

  let SEED = 0;
  function hash(x, z, s) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul((s | 0) + SEED, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vnoise(x, z, s) {
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(x0, z0, s), b = hash(x0 + 1, z0, s), c = hash(x0, z0 + 1, s), d = hash(x0 + 1, z0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, s, o) {
    let a = 0.5, t = 0, n = 0;
    for (let i = 0; i < o; i++) { t += vnoise(x, z, s + i) * a; n += a; a *= 0.5; x *= 2; z *= 2; }
    return t / n;
  }
  function heightAt(x, z) {
    const n1 = fbm(x / 120, z / 120, 1, 4);
    const n2 = fbm(x / 40, z / 40, 20, 3);
    const ridge = Math.abs(fbm(x / 220, z / 220, 40, 3) * 2 - 1);
    const mount = Math.pow(1 - ridge, 4);
    const h = 27 + (n1 - 0.5) * 26 + (n2 - 0.5) * 8 + mount * 34;
    return Math.max(2, Math.min(H - 14, Math.floor(h)));
  }
  function ore(x, y, z) {
    const a = x + y * 1031, b = z + y * 7919;
    if (y <= 14 && hash(a, b, 55) < 0.0014) return 23;   // diamante
    if (y <= 26 && hash(a, b, 56) < 0.0045) return 22;   // ouro
    if (y <= 46 && hash(a, b, 57) < 0.016) return 21;    // ferro
    if (hash(a, b, 58) < 0.03) return 20;                // carvão
    return 3;
  }

  // ruído de valor 3D (cavernas)
  function noise3(x, y, z, s) {
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = x - x0, fy = y - y0, fz = z - z0;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const g = (i, j, k) => hash(i + k * 1013, j + k * 3571, s);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(g(x0, z0, y0), g(x0 + 1, z0, y0), u), l(g(x0, z0 + 1, y0), g(x0 + 1, z0 + 1, y0), u), w),
      l(l(g(x0, z0, y0 + 1), g(x0 + 1, z0, y0 + 1), u), l(g(x0, z0 + 1, y0 + 1), g(x0 + 1, z0 + 1, y0 + 1), u), w),
      v);
  }
  // biomas por temperatura x umidade: 0 planície, 1 floresta, 2 deserto, 3 neve
  function biomeAt(x, z) {
    const t = fbm(x / 180, z / 180, 100, 3), m = fbm(x / 150, z / 150, 110, 3);
    if (t > 0.58 && m < 0.5) return 2;
    if (t < 0.40) return 3;
    if (m > 0.56) return 1;
    return 0;
  }
  const treeDensity = (b) => (b === 1 ? 0.03 : b === 3 ? 0.006 : b === 2 ? 0 : 0.009);

  function gen(cx, cz) {
    const data = new Uint16Array(16 * H * 16);
    const x0 = cx * 16, z0 = cz * 16;
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const wx = x0 + lx, wz = z0 + lz, h = heightAt(wx, wz), bio = biomeAt(wx, wz);
      const beach = h <= SEA + 1, peak = h > 58;
      const gravel = beach && fbm(wx / 9, wz / 9, 70, 2) > 0.62;
      let surf, sub;
      if (beach) { surf = gravel ? 15 : 4; sub = 4; }
      else if (peak) { surf = 31; sub = 3; }               // picos nevados
      else if (bio === 2) { surf = 4; sub = 4; }           // deserto
      else if (bio === 3) { surf = 31; sub = 2; }          // neve
      else { surf = 1; sub = 2; }
      const sandy = beach || (bio === 2 && !peak);
      for (let y = 0; y <= h; y++) {
        let id;
        if (y === h) id = surf;
        else if (sandy) id = y >= h - 3 ? 4 : y >= h - 6 ? 24 : 3;
        else if (peak) id = 3;
        else id = y >= h - 3 ? sub : 3;
        if (id === 3) id = ore(wx, y, wz);
        data[(y * 16 + lz) * 16 + lx] = id;
      }
      for (let y = h + 1; y <= SEA; y++) data[(y * 16 + lz) * 16 + lx] = 10;
      // cavernas: túneis (interseção de duas superfícies de ruído) + salas amplas; a superfície é preservada
      if (h > SEA + 2) {
        for (let y = 3; y <= h - 3; y++) {
          const i = (y * 16 + lz) * 16 + lx;
          if (data[i] === 0) continue;
          const a = noise3(wx / 24, y / 12, wz / 24, 200), b = noise3(wx / 24, y / 12, wz / 24, 201);
          if ((Math.abs(a - 0.5) < 0.03 && Math.abs(b - 0.5) < 0.03) || (y < 44 && noise3(wx / 32, y / 16, wz / 32, 202) > 0.8)) data[i] = 0;
        }
      }
      // vegetação rasteira: capim alto (mais denso em campinas), flores, samambaias (mais em florestas)
      if (surf === 1 && h + 1 < H) {
        const r = hash(wx, wz, 50), m = fbm(wx / 24, wz / 24, 60, 2), pT = m > 0.55 ? 0.42 : 0.07, fernP = bio === 1 ? 0.07 : 0.01;
        let id = 0;
        if (r < pT) id = 11; else if (r < pT + 0.012) id = 12; else if (r < pT + 0.024) id = 13; else if (r < pT + 0.024 + fernP) id = 14;
        if (id) data[((h + 1) * 16 + lz) * 16 + lx] = id;
      }
      // cactos no deserto
      if (bio === 2 && surf === 4 && !beach && !peak && hash(wx, wz, 52) < 0.007) {
        const ch = 1 + ((hash(wx, wz, 53) * 3) | 0);
        for (let k = 1; k <= ch && h + k < H; k++) data[((h + k) * 16 + lz) * 16 + lx] = 32;
      }
    }
    for (let tz = z0 - 2; tz < z0 + 18; tz++) for (let tx = x0 - 2; tx < x0 + 18; tx++) {
      if (hash(tx, tz, 7) >= treeDensity(biomeAt(tx, tz))) continue;
      const h = heightAt(tx, tz);
      if (h <= SEA + 1 || h > 52) continue;
      const th = 4 + ((hash(tx, tz, 8) * 3) | 0), top = h + th;
      const put = (x, y, z, id, force) => {
        const lx = x - x0, lz = z - z0;
        if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= H) return;
        const i = (y * 16 + lz) * 16 + lx;
        if (force || data[i] === 0) data[i] = id;
      };
      for (let y = top - 2; y <= top + 1; y++) {
        const r = y >= top ? 1 : 2;
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (r === 2 || y === top + 1)) continue;
          put(tx + dx, y, tz + dz, 6, false);
        }
      }
      for (let y = h + 1; y < top; y++) put(tx, y, tz, 5, true);
    }
    return data;
  }


  /* ================= GERADOR v2 (mundos novos): biomas =================
     Clima contínuo (temperatura, umidade, "estranheza") + continentalidade, cordilheiras, rios e mesas em degraus.
     Biomas: 0 planície florida · 1 floresta · 2 deserto de dunas · 3 taiga nevada · 4 bosque de cerejeiras · 5 campos de lavanda
             6 savana · 7 floresta escura · 8 taiga · 9 cânion de terracota (badlands) · 10 floresta de bétulas
     Cada coluna também gera a cor da vegetação (seco/dourado e frio/azulado), lida pelo shader. */
  const CB = MD.cubes, PK = MD.plantK;
  const B2 = {
    tBet: CB.tronco_bet, fBet: CB.folhas_bet, tPin: CB.tronco_pin, fPin: CB.folhas_pin, tAca: CB.tronco_aca, fAca: CB.folhas_aca,
    tCer: CB.tronco_cer, fCer: CB.folhas_cer, tCav: CB.tronco_cav, fCav: CB.folhas_cav,
    argila: CB.argila_v, areiaV: CB.areia_v, arenitoV: CB.arenito_v, calc: CB.calcario, gran: CB.granito, dior: CB.diorito, ande: CB.andesito,
    gelo: CB.gelo, musgo: CB.musgo, terraB: CB.terra_b, lama: CB.lama, barro: CB.barro, basalto: CB.basalto,
    tulV: PK.tulipa_v, tulR: PK.tulipa_r, marg: PK.margarida, lav: PK.lavanda, cent: PK.centaurea, orq: PK.orquidea, moita: PK.moita,
    cogV: PK.cogu_v, cogM: PK.cogu_m, gSeca: PK.grama_s, taboa: PK.taboa, barba: PK.barba,
    lent: MD.byKey.lentilha.ids[0], vit: MD.byKey.vitoria.ids[0], tCoq: CB.tronco_coq, fCoq: CB.folhas_coq
  };
  const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const stretch = (v) => Math.max(0, Math.min(1, (v - 0.5) * 2.6 + 0.5));
  const COLC = new Map();
  function col2(x, z) {
    const kk = x * 73856093 ^ z * 19349663;
    let c = COLC.get(kk);
    if (c && c.x === x && c.z === z) return c;
    /* Geografia com critério (como na Terra):
       1) continentes grandes e oceanos; litoral com praia larga e plana (pedregosa onde a cordilheira chega no mar)
       2) clima em FAIXAS LARGAS e contínuas (temperatura e umidade em escala de ~1000 blocos, com bordas onduladas por distorção)
       3) bioma pelo diagrama de Whittaker: temperatura × umidade, com vizinhança lógica (neve → taiga → floresta/planície → savana → deserto)
       4) variantes (lavanda, bétulas, cerejeiras, cânion) em manchas grandes DENTRO do bioma certo; pântano só em terra baixa, úmida e quente perto do mar
       5) a temperatura cai com a altitude (montanha alta = taiga e depois neve; deserto alto = rocha nua) */
    const dO = Math.hypot(x, z), near = Math.max(0, 1 - dO / 420);
    const qx = x + (fbm(x / 320, z / 320, 190, 2) - 0.5) * 260, qz = z + (fbm(x / 320, z / 320, 191, 2) - 0.5) * 260;   // bordas orgânicas
    const st = (v, k) => Math.max(0, Math.min(1, (v - 0.5) * k + 0.5));
    const T = st(fbm(qx / 1600, qz / 1600, 100, 3), 2.6) * (1 - near * 0.75) + 0.47 * near * 0.75;
    const M = st(fbm(qx / 1000, qz / 1000, 110, 3), 2.4) * (1 - near * 0.4) + 0.48 * near * 0.4;
    const V = st(fbm(qx / 460, qz / 460, 120, 2), 2.4);
    const C = st(fbm(qx / 950, qz / 950, 130, 4), 2.2) + 0.3 * near;
    const land = C - 0.3, inland = sst(0, 0.12, land);
    const D = fbm(x / 72, z / 72, 20, 4), D2 = fbm(x / 22, z / 22, 25, 2);
    const ridge = 1 - Math.abs(fbm(x / 260, z / 260, 40, 4) * 2 - 1);
    const mMask = sst(0.55, 0.75, st(fbm(qx / 700, qz / 700, 141, 3), 2.2)) * (1 - near) * sst(0.04, 0.16, land);
    const temperate = sst(0.3, 0.38, T) * sst(0.66, 0.58, T);
    const cherryPot = sst(0.56, 0.68, V) * temperate * sst(0.48, 0.56, M) * sst(0.78, 0.7, M) * inland;
    const hotDry = sst(0.68, 0.76, T) * sst(0.42, 0.34, M);
    const swampPot = sst(0.62, 0.72, M) * sst(0.36, 0.44, T) * sst(0.22, 0.1, land) * sst(-0.01, 0.01, land) * (1 - mMask);
    const ridgeS = 1 - Math.abs(fbm(x / 260, z / 260, 40, 2) * 2 - 1);           // cordilheira sem os detalhes (para o clima)
    const hBig = land < 0 ? SEA : SEA + 1.2 + land * 26 + Math.pow(ridgeS, 3) * mMask * 52 + cherryPot * 10;
    let h;
    if (land < 0) h = SEA - 1 + land * 80 + (D - 0.5) * 4;                        // oceano: fundo que afunda longe da costa
    else {
      h = SEA + 1.2 + land * 26;
      const hillAmp = 3 + 9 * sst(0.45, 0.75, M) + 4 * sst(0.4, 0.7, V);
      h += ((D - 0.5) * hillAmp * 2 + (D2 - 0.5) * 2.5) * inland;
      h += cherryPot * (10 + (D - 0.5) * 12);                                    // cerejeiras em planaltos ondulados
      h += Math.pow(ridge, 3) * mMask * 52;
      h += hotDry * inland * (Math.abs(Math.sin(x * 0.075 + z * 0.03 + D * 7)) * 4.5 - 1.5);   // dunas
      const mesa = hotDry * sst(0.55, 0.66, V) * inland;
      if (mesa > 0) {
        const hh = SEA + 8 + fbm(x / 95, z / 95, 150, 3) * 38, sp = 5, fr = hh / sp - Math.floor(hh / sp);
        h = h * (1 - mesa) + (Math.floor(hh / sp) * sp + sst(0.8, 1, fr) * sp) * mesa;
      }
      if (swampPot > 0) { const sw = sst(0.15, 0.5, swampPot), sh = SEA - 0.3 + (fbm(x / 14, z / 14, 170, 2) - 0.5) * 5.5; h = h * (1 - sw) + sh * sw; }
    }
    // rios: só em terra firme, descendo até um pouco abaixo do mar
    const rv = Math.abs(fbm(x / 340, z / 340, 160, 4) - 0.5), rw = 0.019 + 0.016 * fbm(x / 520, z / 520, 161, 2);   // rios mais largos, alargando e estreitando
    const river = land > 0.02 ? sst(rw, rw * 0.35, rv) * (1 - mMask * sst(0.55, 0.8, ridge) * 0.7) : 0;
    const bank = land > 0.02 ? sst(rw * 2.6, rw, rv) : 0;
    if (h > SEA + 1) h = h * (1 - bank * 0.6) + Math.min(h, SEA + 2 + (h - SEA) * 0.25) * bank * 0.6;
    if (h > SEA - 4) h = h * (1 - river) + (SEA - 4 + (1 - river) * 2) * river;   // leito mais fundo no meio
    h = Math.max(3, Math.min(H - 14, Math.floor(h)));
    const Te = T - Math.max(0, hBig - (SEA + 22)) * 0.009;                      // só montanha de verdade esfria (morrinhos não trocam de bioma)
    // bioma (Whittaker): temperatura × umidade
    let bio;
    if (hotDry > 0.5 && Te > 0.3) bio = sst(0.55, 0.66, V) * inland > 0.35 ? 9 : 2;      // deserto quente e seco (cânion nas manchas de variante)
    else if (Te < 0.15) bio = 3;                                                // frio extremo: taiga nevada
    else if (Te < 0.31) bio = 8;                                                // frio: taiga
    else if (swampPot > 0.35) bio = 11;                                         // baixada úmida e quente perto do mar: pântano
    else if (T > 0.66) bio = M < 0.5 ? 6 : M < 0.66 ? 0 : 7;                    // quente: savana → campina → mata fechada
    else if (cherryPot > 0.32) bio = 4;                                         // planalto ameno e úmido: cerejeiras
    else if (M < 0.38) bio = V > 0.58 && T > 0.42 ? 5 : 0;                      // ameno e seco: campina (ou lavanda)
    else if (M < 0.55) bio = V > 0.6 ? 10 : 0;                                  // ameno: campina florida (ou bosque de bétulas)
    else if (M < 0.72) bio = V < 0.4 ? 10 : 1;                                  // ameno e úmido: floresta
    else bio = T > 0.5 ? 7 : 1;                                                 // muito úmido: floresta escura
    const swamp = bio === 11 ? Math.max(0.5, swampPot) : swampPot * 0.5;
    const dry = Math.max(swamp * 0.32, Math.min(1, sst(0.55, 0.75, T) * sst(0.7, 0.4, M) * 1.5));
    const cool = Math.max(swamp * 0.5, Math.min(1, sst(0.42, 0.2, Te) + 0.3 * sst(0.62, 0.85, M) * sst(0.6, 0.45, Te)));
    const hot = bio === 2 || bio === 9, ocean = land < 0 && h < SEA;
    const beach = !ocean && land < 0.045 && h <= SEA + 2 && mMask < 0.3 && bio !== 11 && river < 0.3;
    c = { x, z, h, bio, T, Te, M, W: V, river, rbank: bank > 0.45 && h >= SEA && h <= SEA + 2 && !ocean, dry, cool, hot, ocean, beach, swamp, snow: !hot && (bio === 3 || (h > 70 && Te < 0.2)) };
    if (COLC.size > 6000) COLC.clear();
    COLC.set(kk, c);
    return c;
  }
  // rocha do subsolo: pedra com bolsões de granito, diorito e andesito (e basalto bem no fundo)
  function rock2(x, y, z) {
    const r = noise3(x / 14, y / 10, z / 14, 210);
    if (r > 0.78) return B2.gran; if (r < 0.2) return B2.dior;
    const a = noise3(x / 18, y / 12, z / 18, 211);
    if (a > 0.8) return B2.ande;
    if (y < 8 && a < 0.25) return B2.basalto;
    return ore(x, y, z);
  }
  // aberturas no chão (só mundos com biomas): ravinas (fendas longas e fundas) e regiões onde os túneis rompem a superfície (entradas de caverna)
  function ravineAt(x, z, h) {
    if (h <= SEA + 4) return 0;
    if (fbm(x / 420, z / 420, 231, 2) < 0.6) return 0;
    const rv = Math.abs(fbm(x / 150, z / 150, 230, 3) - 0.5), w = 0.011;
    if (rv >= w) return 0;
    const d = 1 - rv / w;                                                  // 0 na borda, 1 no meio
    return Math.min(h - 6, Math.round(5 + d * d * 26 + (fbm(x / 20, z / 20, 232, 2) - 0.5) * 6));   // profundidade a partir da superfície
  }
  const entranceAt = (x, z, h) => h > SEA + 4 && fbm(x / 46, z / 46, 220, 2) > 0.66;
  const BAND = () => [B2.argila, B2.terraB, B2.areiaV, B2.calc, B2.argila, B2.arenitoV, B2.argila, B2.barro, B2.argila, B2.terraB];

  function gen2(cx, cz) {
    const data = new Uint16Array(16 * H * 16), x0 = cx * 16, z0 = cz * 16;
    const bio = new Uint8Array(16 * 16 * 4), bid = new Uint8Array(256);   // bid: bioma por coluna (+32 = neve na superfície), para o clima local
    const idx = (lx, y, lz) => (y * 16 + lz) * 16 + lx;
    const bands = BAND();
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const wx = x0 + lx, wz = z0 + lz, c = col2(wx, wz), h = c.h, b = c.bio;
      bid[lz * 16 + lx] = b | (c.snow ? 32 : 0); const bo = (lz * 16 + lx) * 4; bio[bo] = 1 + Math.round(c.dry * 254); bio[bo + 1] = Math.round(c.cool * 255); bio[bo + 2] = Math.round(sst(0.15, 0.45, c.swamp) * 255);   // B: água verde do pântano
      const cold = c.Te < 0.2 && !c.hot;
      const under = h < SEA, steep = Math.abs(col2(wx + 1, wz).h - col2(wx - 1, wz).h) + Math.abs(col2(wx, wz + 1).h - col2(wx, wz - 1).h) > 5;
      let surf, sub, subD = 3;
      if (under) {                                                     // fundo de rio, lago e mar
        const n = fbm(wx / 11, wz / 11, 71, 2);
        surf = b === 11 ? (n > 0.5 ? B2.lama : B2.barro) : c.river > 0.2 ? (n > 0.55 ? 15 : n < 0.32 ? B2.barro : 4) : (n > 0.62 ? 15 : n < 0.3 ? B2.barro : 4); sub = surf === B2.barro || surf === B2.lama ? B2.barro : 4;
      } else if (c.beach && b !== 9) { surf = cold ? 15 : 4; sub = 4; subD = 4; }
      else if (c.rbank && b !== 11 && b !== 3 && b !== 9) { surf = fbm(wx / 8, wz / 8, 79, 2) > 0.55 ? 15 : 4; sub = 4; }   // margem do rio: areia e cascalho
      else if (c.snow && b !== 3) { surf = steep && hash(wx, wz, 77) < 0.4 ? 3 : 31; sub = 3; }   // picos nevados (só onde faz frio de verdade)
      else if (c.hot && (steep || h > 58)) { surf = b === 9 ? B2.arenitoV : 24; sub = surf; subD = 4; }   // deserto alto: rocha nua de arenito, sem neve
      else if (steep && h > 46) { surf = hash(wx, wz, 72) < 0.5 ? 3 : B2.ande; sub = 3; }
      else if (b === 2) { surf = 4; sub = 4; subD = 5; }
      else if (b === 9) { surf = B2.areiaV; sub = B2.areiaV; subD = 1; }
      else if (b === 3) { surf = 31; sub = 2; }
      else if (b === 8 || b === 7) { const n = fbm(wx / 9, wz / 9, 73, 2); surf = n > 0.64 ? B2.musgo : n < 0.3 ? B2.terraB : 1; sub = 2; }
      else if (b === 6) { surf = fbm(wx / 10, wz / 10, 74, 2) > 0.66 ? B2.terraB : 1; sub = 2; }
      else if (b === 11) { surf = fbm(wx / 7, wz / 7, 78, 2) > 0.64 ? B2.lama : 1; sub = h <= SEA + 1 ? B2.barro : 2; }
      else { surf = 1; sub = 2; }
      for (let y = 0; y <= h; y++) {
        let id;
        if (y === h) id = surf;
        else if (b === 9 && !under && y > SEA - 2) id = bands[((y + Math.floor(fbm(wx / 40, wz / 40, 76, 2) * 4)) % bands.length + bands.length) % bands.length];
        else if (y >= h - subD) id = sub;
        else if ((b === 2 || c.beach) && y >= h - subD - 4) id = 24;   // arenito embaixo da areia
        else id = rock2(wx, y, wz);
        data[idx(lx, y, lz)] = id;
      }
      for (let y = h + 1; y <= SEA; y++) data[idx(lx, y, lz)] = 10;
      if (h < SEA && !c.hot && c.Te < 0.2) data[idx(lx, SEA, lz)] = B2.gelo;   // lagos e rios congelados no frio
      // cavernas: túneis e salões; nas regiões de entrada os túneis (mais largos) rompem a superfície; ravinas cortam o chão de cima
      const ent = entranceAt(wx, wz, h), rav = ravineAt(wx, wz, h);
      if (h > SEA + 2) for (let y = 3; y <= (ent ? h : h - 4); y++) {
        const i = idx(lx, y, lz);
        const a = noise3(wx / 24, y / 12, wz / 24, 200), bb = noise3(wx / 24, y / 12, wz / 24, 201), tw = ent && y > h - 12 ? 0.05 : 0.03;
        if ((Math.abs(a - 0.5) < tw && Math.abs(bb - 0.5) < tw) || (y < 40 && noise3(wx / 32, y / 16, wz / 32, 202) > 0.8)) data[i] = 0;
      }
      if (rav > 0) for (let y = Math.max(4, h - rav); y <= h; y++) data[idx(lx, y, lz)] = 0;
      // vegetação rasteira por bioma
      if (h + 1 < H && !under && data[idx(lx, h, lz)] !== 0 && (surf === 1 || surf === B2.terraB || surf === B2.musgo || surf === 4 || surf === B2.areiaV || surf === 31 || (surf === 15 && c.rbank))) {
        const r = hash(wx, wz, 50), fm = fbm(wx / 26, wz / 26, 60, 2), fp = fbm(wx / 13, wz / 13, 61, 2), pick = hash(wx, wz, 51);
        let id = 0;
        if (c.rbank && (surf === 4 || surf === 15) && !c.hot && !cold) { if (r < 0.22) id = B2.taboa; else if (r < 0.3) id = 11; }   // taboas na beira do rio
        else if (surf === 4 || surf === B2.areiaV) { if (c.beach ? (h >= SEA + 2 && r < 0.05) : r < 0.012) id = c.beach && r < 0.02 ? 11 : B2.gSeca; }   // praia: tufos de capim e grama seca na parte alta
        else if (surf === 31) { if (r < 0.03 && b === 3) id = 14; }
        else if (b === 0) {                                           // planície: campinas floridas em manchas
          if (fp > 0.6 && r < 0.38) id = [B2.marg, B2.cent, B2.tulV, B2.tulR, 12, 13, B2.marg, B2.orq][(pick * 8) | 0];
          else if (r < (fm > 0.55 ? 0.5 : 0.14)) id = 11;
          else if (r < 0.16) id = pick < 0.5 ? 12 : 13;
        } else if (b === 5) {                                         // lavanda em fileiras ondulando com o terreno
          const row = ((wx + Math.floor(fbm(wx / 30, wz / 30, 62, 2) * 6)) % 4 + 4) % 4;
          if (row < 2 && fp > 0.3) id = r < 0.9 ? B2.lav : B2.marg; else if (r < 0.35) id = 11;
        } else if (b === 4) {                                         // cerejeiras: tulipas rosa, margaridas e capim
          if (r < 0.1) id = B2.tulR; else if (r < 0.16) id = B2.marg; else if (r < 0.45) id = 11;
        } else if (b === 1 || b === 10) {
          if (r < 0.05) id = 14; else if (r < 0.065) id = pick < 0.5 ? B2.cogM : B2.cogV; else if (r < 0.08) id = b === 10 ? B2.marg : B2.moita;
          else if (r < (fm > 0.5 ? 0.4 : 0.18)) id = 11; else if (b === 10 && r < 0.21) id = B2.orq;
        } else if (b === 7) {
          if (r < 0.06) id = 14; else if (r < 0.1) id = pick < 0.6 ? B2.cogM : B2.cogV; else if (r < 0.2) id = 11;
        } else if (b === 8) {
          if (r < 0.12) id = 14; else if (r < 0.16) id = B2.moita; else if (r < 0.18) id = B2.cogM; else if (r < 0.3) id = 11;
        } else if (b === 11) {                                        // pântano: capim alto, samambaias, orquídeas azuis e cogumelos
          if (r < 0.08) id = 14; else if (r < 0.11) id = B2.orq; else if (r < 0.13) id = B2.cogM; else if (r < 0.45) id = 11;
        } else if (b === 6) {
          if (r < 0.3) id = B2.gSeca; else if (r < 0.55) id = 11;
        } else if (r < 0.2) id = 11;
        if (id) data[idx(lx, h + 1, lz)] = id;
      }
      // cactos no deserto e no cânion
      if ((surf === 4 || surf === B2.areiaV) && (b === 2 || b === 9) && !under && !c.beach && data[idx(lx, h, lz)] !== 0 && hash(wx, wz, 52) < (b === 2 ? 0.006 : 0.002)) {
        const ch = 1 + ((hash(wx, wz, 53) * 3) | 0);
        for (let k = 1; k <= ch && h + k < H; k++) data[idx(lx, h + k, lz)] = 32;
      }
    }
    // ---- árvores e rochas (podem atravessar a borda do chunk: margem de 6) ----
    const put = (x, y, z, id, force) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= H) return;
      const i = idx(lx, y, lz), o = data[i];
      if (force || o === 0 || o === 11 || o === 14 || (o !== 10 && MD.plants[o] !== undefined)) data[i] = id;
    };
    const blob = (cx_, cy, cz_, rx, ry, rz, id, s) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz_ - rz); z <= Math.ceil(cz_ + rz); z++) for (let x = Math.floor(cx_ - rx); x <= Math.ceil(cx_ + rx); x++) {
        const d = ((x - cx_) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz_) / rz) ** 2;
        if (d <= 1 - (hash(x * 3 + y, z * 5 - y, s) * 0.35) * (d > 0.55 ? 1 : 0)) put(x, y, z, id, false);
      }
    };
    const trunk = (x, y0, y1, z, id) => { for (let y = y0; y <= y1; y++) put(x, y, z, id, true); };
    // coqueiro: tronco fino e alto que se inclina, copa em estrela com folhas compridas que caem nas pontas
    const palm = (x, y, z, s) => {
      const th = 6 + ((s * 4) | 0), lean = s < 0.5 ? [1, 0] : [0, 1], sgn = s < 0.25 || (s >= 0.5 && s < 0.75) ? 1 : -1;
      let px = x, pz = z;
      for (let k = 0; k < th; k++) { if (k === (th >> 1) || k === th - 2) { px += lean[0] * sgn; pz += lean[1] * sgn; } put(px, y + k, pz, B2.tCoq, true); }
      const ty = y + th;
      put(px, ty, pz, B2.fCoq, false);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(px + dx, ty, pz + dz, B2.fCoq, false); put(px + dx * 2, ty, pz + dz * 2, B2.fCoq, false); put(px + dx * 3, ty - 1, pz + dz * 3, B2.fCoq, false); put(px + dx * 3, ty - 2, pz + dz * 3, B2.fCoq, false); }
      for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { put(px + dx, ty, pz + dz, B2.fCoq, false); put(px + dx * 2, ty - 1, pz + dz * 2, B2.fCoq, false); }
      put(px, ty + 1, pz, B2.fCoq, false);
    };
    const TREES = { 0: 0.0035, 1: 0.03, 2: 0, 3: 0.022, 4: 0.012, 5: 0.0025, 6: 0.0028, 7: 0.05, 8: 0.035, 9: 0, 10: 0.03, 11: 0.014 };
    for (let tz = z0 - 6; tz < z0 + 22; tz++) for (let tx = x0 - 6; tx < x0 + 22; tx++) {
      const c = col2(tx, tz), b = c.bio, h = c.h, r = hash(tx, tz, 7);
      if (c.beach && c.Te > 0.42 && !c.hot && h >= SEA + 1 && r < 0.012) { palm(tx, h + 1, tz, hash(tx, tz, 34)); continue; }   // coqueiros nas praias quentes
      if ((h <= SEA + 1 && !(c.bio === 11 && h >= SEA - 3)) || c.beach || c.Te < 0.07 || (c.snow && b !== 3) || c.river > 0.05) continue;   // acima da linha das árvores, só rocha e neve
      if (ravineAt(tx, tz, h) > 0 || (entranceAt(tx, tz, h) && hash(tx, tz, 233) < 0.6)) continue;   // nada de árvore na boca da ravina
      if (h > 46 && Math.abs(col2(tx + 1, tz).h - col2(tx - 1, tz).h) + Math.abs(col2(tx, tz + 1).h - col2(tx, tz - 1).h) > 5) continue;   // nada de árvore em paredão de pedra
      // rochas com musgo na taiga e na floresta escura
      if ((b === 8 || b === 7 || b === 3) && hash(tx, tz, 9) < 0.0025) { blob(tx, h + 0.5, tz, 1.6, 1.3, 1.6, hash(tx, tz, 10) < 0.5 ? B2.musgo : B2.ande, 11); continue; }
      if (b === 6 && hash(tx, tz, 9) < 0.004) { blob(tx, h + 1, tz, 1.4, 1.0, 1.4, 6, 12); continue; }   // moitas da savana
      if (r >= TREES[b]) continue;
      const s = hash(tx, tz, 8), y = h + 1;
      if (b === 3 || b === 8) {                                        // pinheiro cônico (às vezes bem alto)
        const th = 7 + ((s * 6) | 0), top = y + th;
        trunk(tx, y, top - 1, tz, B2.tPin);
        let rad = 0;
        for (let yy = top; yy >= y + 2; yy--) {
          const k = top - yy, rr = k === 0 ? 0 : (k % 2 === 1 ? Math.min(3, 1 + (k >> 2)) : Math.max(1, Math.min(3, (k >> 2)))) ;
          rad = rr;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dz * dz <= rad * rad + 0.5) put(tx + dx, yy, tz + dz, B2.fPin, false);
        }
        put(tx, top + 1, tz, B2.fPin, false);
      } else if (b === 6) {                                            // acácia: tronco que entorta e copa chata e larga
        const th = 4 + ((s * 2) | 0), dir = (hash(tx, tz, 13) * 4) | 0, ddx = [1, -1, 0, 0][dir], ddz = [0, 0, 1, -1][dir];
        trunk(tx, y, y + th - 1, tz, B2.tAca);
        let bx_ = tx, bz_ = tz, by = y + th;
        for (let k = 0; k < 3; k++) { bx_ += ddx; bz_ += ddz; put(bx_, by + k, bz_, B2.tAca, true); }
        by += 2;
        for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) + Math.abs(dz) <= 4 && !(Math.abs(dx) === 3 && Math.abs(dz) === 3)) put(bx_ + dx, by + 1, bz_ + dz, B2.fAca, false);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -2; dx <= 2; dx++) put(bx_ + dx, by + 2, bz_ + dz, B2.fAca, false);
        if (s > 0.5) {                                                  // segundo galho com copa menor
          const ox = tx - ddx * 2, oz = tz - ddz * 2, oy = y + th - 1;
          put(tx - ddx, oy, tz - ddz, B2.tAca, true); put(ox, oy + 1, oz, B2.tAca, true);
          for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dz) <= 3) put(ox + dx, oy + 2, oz + dz, B2.fAca, false);
        }
      } else if (b === 4) {                                            // cerejeira: galhos abertos e copas rosadas fofas
        const th = 4 + ((s * 2) | 0);
        trunk(tx, y, y + th, tz, B2.tCer);
        const arms = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((_, i) => hash(tx + i, tz, 14) > 0.35).slice(0, 3);
        if (!arms.length) arms.push([1, 0]);
        blob(tx, y + th + 1.5, tz, 2.6, 1.8, 2.6, B2.fCer, 15);
        for (const [ax, az] of arms) {
          const ex = tx + ax * 3, ez = tz + az * 3, ey = y + th + 1;
          put(tx + ax, y + th - 1, tz + az, B2.tCer, true); put(tx + ax * 2, y + th, tz + az * 2, B2.tCer, true); put(ex, ey, ez, B2.tCer, true);
          blob(ex, ey + 1.2, ez, 2.8, 1.7, 2.8, B2.fCer, 16);
          for (let k = 0; k < 4; k++) { const hx = ex + Math.round((hash(ex, k, 17) - 0.5) * 5), hz = ez + Math.round((hash(ez, k, 18) - 0.5) * 5); put(hx, ey - 1, hz, B2.fCer, false); }   // cachos pendentes
        }
      } else if (b === 7) {                                            // carvalho-escuro: tronco 2×2 e copa larga e baixa
        const th = 6 + ((s * 3) | 0);
        for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) trunk(tx + ox, y, y + th, tz + oz, B2.tCav);
        blob(tx + 0.5, y + th + 0.5, tz + 0.5, 4.2, 2.3, 4.2, B2.fCav, 19);
        blob(tx + 0.5, y + th + 2.2, tz + 0.5, 2.6, 1.4, 2.6, B2.fCav, 20);
      } else if (b === 11 && s < 0.7) {                                // cipreste-calvo: sai da água, base alargada, "joelhos" e copa alta e rala com barba-de-velho
        const th = 9 + ((s * 7) | 0) % 5, top = y + th;
        trunk(tx, y, top, tz, B2.tPin);
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { trunk(tx + ox, y, y + 1 + (hash(tx + ox, tz + oz, 25) < 0.5 ? 1 : 0), tz + oz, B2.tPin); }
        for (const [ox, oz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (hash(tx + ox, tz + oz, 26) < 0.6) put(tx + ox, y, tz + oz, B2.tPin, true);
        for (let k = 0; k < 4; k++) {                                   // joelhos: tocos saindo da água ao redor
          const a = hash(tx, tz, 27 + k) * 6.283, kx = tx + Math.round(Math.cos(a) * (2.5 + k * 0.4)), kz = tz + Math.round(Math.sin(a) * (2.5 + k * 0.4));
          const kh = col2(kx, kz).h; for (let yy = kh + 1; yy <= Math.max(kh + 1, SEA + 1); yy++) put(kx, yy, kz, B2.tPin, true);
        }
        for (let yy = top - 3; yy <= top + 1; yy++) {                   // copa em camadas ralas e chatas
          const rad = yy === top + 1 ? 1.5 : yy === top - 3 ? 2.6 : 3.6;
          for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dz * dz <= rad * rad && hash(tx + dx * 7, tz + dz * 5 + yy, 28) > 0.28) put(tx + dx, yy, tz + dz, 6, false);
        }
        for (let k = 0; k < 14; k++) {                                  // barba-de-velho pendurada embaixo da copa
          const a = hash(tx, tz + k, 29) * 6.283, rr = 1 + hash(tx + k, tz, 30) * 2.6, mx = tx + Math.round(Math.cos(a) * rr), mz = tz + Math.round(Math.sin(a) * rr);
          const len = 1 + ((hash(mx, mz, 31) * 3) | 0);
          for (let j = 1; j <= len; j++) put(mx, top - 3 - j, mz, B2.barba, false);
        }
      } else if (b === 11) {                                           // árvore do pântano: copa larga e achatada com galhos pendentes
        const th = 4 + ((s * 2) | 0), top = y + th;
        trunk(tx, y, top, tz, 5);
        for (let yy = top - 1; yy <= top + 1; yy++) {
          const rad = yy === top + 1 ? 2 : 3;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dz * dz <= rad * rad + 1) put(tx + dx, yy, tz + dz, 6, false);
        }
        for (let k = 0; k < 10; k++) {                                  // galhos pendentes na borda da copa
          const a = hash(tx, tz + k, 23) * 6.283, hx = tx + Math.round(Math.cos(a) * 3.4), hz = tz + Math.round(Math.sin(a) * 3.4), len = 1 + ((hash(tx + k, tz, 24) * 3) | 0);
          for (let j = 0; j <= len; j++) put(hx, top - j, hz, 6, false);
        }
      } else if (b === 10 || ((b === 1 || b === 5 || b === 0) && s < 0.3)) {   // bétula: fina e alta
        const th = 6 + ((s * 3) | 0), top = y + th;
        trunk(tx, y, top - 1, tz, B2.tBet);
        for (let yy = top - 3; yy <= top + 1; yy++) {
          const rad = yy >= top ? 1 : 2;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
            if (Math.abs(dx) === rad && Math.abs(dz) === rad && (rad === 2 || yy === top + 1 || hash(tx + dx, tz + dz + yy, 21) < 0.5)) continue;
            put(tx + dx, yy, tz + dz, B2.fBet, false);
          }
        }
      } else {                                                         // carvalho (às vezes grande e arredondado)
        if (s > 0.82) {
          const th = 6 + ((s * 10) | 0) % 3;
          trunk(tx, y, y + th, tz, 5);
          blob(tx, y + th, tz, 3.4, 2.6, 3.4, 6, 22);
          put(tx + 1, y + th - 2, tz, 5, true); put(tx - 1, y + th - 1, tz, 5, true);
        } else {
          const th = 4 + ((s * 3) | 0), top = y + th;
          for (let yy = top - 2; yy <= top + 1; yy++) {
            const rad = yy >= top ? 1 : 2;
            for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
              if (Math.abs(dx) === rad && Math.abs(dz) === rad && (rad === 2 || yy === top + 1)) continue;
              put(tx + dx, yy, tz + dz, 6, false);
            }
          }
          trunk(tx, y, top - 1, tz, 5);
        }
      }
    }
    // cachoeiras: só em lugares especiais e raras (no máximo uma por região):
    //  1) na borda de uma ravina: a água despenca da borda até o fundo da fenda e forma um poço lá embaixo
    //  2) em montanha altíssima: nasce no paredão alto e desce larga (2 blocos) em quedas até um lago, rio ou poço no vale
    const fall = (x, z, yTop, yBot) => { for (let y = yBot; y <= yTop; y++) put(x, y, z, 10, true); };
    const pool = (x, z, y, r) => {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + 1) {
        const px = x + dx, pz = z + dz; put(px, y, pz, 10, true); put(px, y - 1, pz, 10, true); put(px, y + 1, pz, 0, true); put(px, y + 2, pz, 0, true);
      }
    };
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // 1) ravinas: um ponto candidato por célula de 56×56
    for (let gz = Math.floor((z0 - 60) / 56); gz <= Math.floor((z0 + 76) / 56); gz++) for (let gx = Math.floor((x0 - 60) / 56); gx <= Math.floor((x0 + 76) / 56); gx++) {
      if (hash(gx, gz, 241) > 0.45) continue;
      for (let t = 0; t < 40; t++) {                                     // procura na célula uma borda de ravina funda
        const sx = gx * 56 + Math.floor(hash(gx * 3 + t, gz, 242) * 56), sz = gz * 56 + Math.floor(hash(gx, gz * 3 + t, 243) * 56), c = col2(sx, sz);
        if (c.snow || c.hot || ravineAt(sx, sz, c.h) > 0) continue;
        let dir = null;
        for (const [dx, dz] of DIRS) { const n = col2(sx + dx, sz + dz), d = ravineAt(sx + dx, sz + dz, n.h); if (d >= 14) { dir = [dx, dz, n.h - d]; break; } }
        if (!dir) continue;
        const [dx, dz, floorY] = dir, px = -dz, pz = dx;                // largura de 2 blocos ao longo da borda
        for (const k of [0, 1]) {
          const ex = sx + px * k, ez = sz + pz * k, ch = col2(ex, ez).h;
          put(ex, ch, ez, 10, true);                                      // nascente na borda
          fall(ex + dx, ez + dz, ch, Math.max(4, floorY));                // cortina d'água colada na parede
        }
        pool(sx + dx * 3, sz + dz * 3, Math.max(4, floorY), 2);
        break;
      }
    }
    // 2) montanhas altíssimas: um candidato por célula de 120×120
    for (let gz = Math.floor((z0 - 70) / 120); gz <= Math.floor((z0 + 86) / 120); gz++) for (let gx = Math.floor((x0 - 70) / 120); gx <= Math.floor((x0 + 86) / 120); gx++) {
      let sx = 0, sz = 0, c0 = null;
      for (let t = 0; t < 60; t++) {
        const tx = gx * 120 + Math.floor(hash(gx * 5 + t, gz, 244) * 120), tz = gz * 120 + Math.floor(hash(gx, gz * 5 + t, 245) * 120), c = col2(tx, tz);
        if (c.h >= 64 && c.h <= 80 && !c.snow && !c.hot) { sx = tx; sz = tz; c0 = c; break; }
      }
      if (!c0) continue;
      let cx_ = sx, cz_ = sz, ch = c0.h, lvl = c0.h - 1, flat = 0;
      const seen = new Set([cx_ * 7919 + cz_]);
      put(cx_, lvl, cz_, 10, true);
      for (let step = 0; step < 70; step++) {
        let nb = null, nd = null;
        for (const [dx, dz] of DIRS) {
          const nx = cx_ + dx, nz = cz_ + dz; if (seen.has(nx * 7919 + nz)) continue;
          const n = col2(nx, nz); if (!nb || n.h < nb.h) { nb = { x: nx, z: nz, h: n.h }; nd = [dx, dz]; }
        }
        if (!nb || nb.h > ch) break;
        if (nb.h === ch && ++flat > 2) break;
        if (nb.h < ch) flat = 0;
        seen.add(nb.x * 7919 + nb.z);
        const top = Math.max(lvl, nb.h + 1), wx2 = nb.x - nd[1], wz2 = nb.z + nd[0], h2 = col2(wx2, wz2).h;
        fall(nb.x, nb.z, top, nb.h + 1);
        if (h2 < top) fall(wx2, wz2, top, h2 + 1);                        // segunda faixa: cachoeira larga
        cx_ = nb.x; cz_ = nb.z; ch = nb.h; lvl = nb.h + 1;
        if (nb.h < SEA) break;
      }
      if (ch >= SEA && c0.h - ch >= 14) pool(cx_, cz_, ch, 2);
    }
    // pântano: lentilha-d'água em tapetes e vitórias-régias na água parada; taboas na beira
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const wx = x0 + lx, wz = z0 + lz, c = col2(wx, wz);
      if (c.bio !== 11) continue;
      if (c.h < SEA && data[idx(lx, SEA, lz)] === 10 && data[idx(lx, SEA + 1, lz)] === 0) {
        const f = fbm(wx / 9, wz / 9, 180, 2), r = hash(wx, wz, 181);
        if (r < 0.05) data[idx(lx, SEA + 1, lz)] = B2.vit;
        else if (f > 0.46 || r < 0.12) data[idx(lx, SEA + 1, lz)] = B2.lent;
      } else if (c.h >= SEA && c.h <= SEA + 1) {
        const o = data[idx(lx, c.h + 1, lz)];
        const wet = col2(wx + 1, wz).h < SEA || col2(wx - 1, wz).h < SEA || col2(wx, wz + 1).h < SEA || col2(wx, wz - 1).h < SEA;
        if (wet && (o === 0 || o === 11) && hash(wx, wz, 182) < 0.55) data[idx(lx, c.h + 1, lz)] = B2.taboa;
      }
    }
    // neve assentada: camada fina sobre TUDO que fica exposto ao céu nas regiões de neve (cada folha de cima da copa, troncos, rochas);
    // plantas rasteiras ficam soterradas. O chão já é bloco de neve.
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const c = col2(x0 + lx, z0 + lz);
      if (!c.snow && c.bio !== 3) continue;
      let y = H - 1; while (y > 0 && data[idx(lx, y, lz)] === 0) y--;
      const id = data[idx(lx, y, lz)];
      if (id === 10 || id === 31 || id === 32 || id === B2.gelo) continue;
      const k = (id === 6 || id === B2.fPin || TR[id]) ? 1 + (hash(x0 + lx, z0 + lz, 81) < 0.45 ? 1 : 0) : 2;
      if (id >= 11 && id <= 14 || MD.plants[id] !== undefined) data[idx(lx, y, lz)] = MD.snowL[k - 1];
      else if (y + 1 < H) data[idx(lx, y + 1, lz)] = MD.snowL[k - 1];
    }
    return { data, bio, bid };
  }

  // ---------- Greedy mesher (sólidos | água | plantas em buffers separados) ----------
  const PW = 18;
  let pad, CX = 0, CZ = 0;
  const get = (x, y, z) => {
    if (y < 0) return 1;
    if (y >= H) return 0;
    return pad[(y * PW + (z + 1)) * PW + (x + 1)];
  };
  const sol = (x, y, z) => { const id = get(x, y, z); return id !== 0 && TR[id] === 0 ? 1 : 0; };
  const AOB = [0.42, 0.64, 0.82, 1.0];
  // luz do céu por face: 1 = exposta ao céu; menor quanto mais fundo/coberta (cavernas ficam escuras)
  const SKYF = [1.0, 0.55, 0.32, 0.2];   // (antigo; a luz do céu agora é propagada: ver computeSky)
  // luz do céu propagada: céu aberto = 8; a cada bloco para dentro (janela, porta, vão) cai 1; paredes e lajes barram. Interiores ganham
  // gradiente a partir das janelas e ficam escuros no fundo, em vez de um escurecimento fixo por profundidade.
  // Na vida real a luz do dia entra pela janela uns 2 a 3 vezes a altura dela e as paredes e o piso a espalham (luz refletida): o fundo do cômodo
  // fica claro de dia. A curva foi levantada nos níveis baixos (era 0.085, 0.145, 0.23...), mas sem céu (nível 0: caverna) continua escuro.
  const SKYMAX = 8, SKYT = [0.04, 0.16, 0.25, 0.35, 0.46, 0.58, 0.71, 0.85, 1.0];
  const TOP = new Int16Array(PW * PW);   // y do bloco opaco mais alto de cada coluna (-1 = nenhum)
  // luz de bloco: propagacao por inundacao a partir de emissores, numa area ampliada (±7 blocos)
  const LW = 30, LO = 7;
  const EMIT = new Uint8Array(NID); EMIT[29] = 7; EMIT[30] = 7; EMIT[19] = 5;   // lanterna, fogueira, fornalha
  for (const id in MD.emit) EMIT[id] = MD.emit[id];                // luminárias, TV ligada
  const lightBuf = new Uint8Array(LW * LW * H), padBuf = new Uint16Array(PW * PW * H), lq = new Int32Array(LW * LW * H);
  let lpad = null, light = null;
  const c = new Int32Array(3), q = new Int32Array(3), pos = new Int32Array(3);
  const mask = new Int32Array(256);
  const skyBuf = new Uint8Array(LW * LW * H), stopA = new Int16Array(LW * LW);   // nível de céu por célula e topo opaco por coluna (janela 30x30)

  function aoCorner(d, u, v, s, su, sv, y0) {
    q[d] = c[d] + s; q[u] = c[u] + su; q[v] = c[v];
    const s1 = sol(q[0], q[1] + y0, q[2]);
    q[u] = c[u]; q[v] = c[v] + sv;
    const s2 = sol(q[0], q[1] + y0, q[2]);
    q[u] = c[u] + su; q[v] = c[v] + sv;
    const cc = sol(q[0], q[1] + y0, q[2]);
    return (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
  }

  function computeTop() {
    for (let pz = 0; pz < PW; pz++) for (let px = 0; px < PW; px++) {
      let y = H - 1;
      while (y >= 0) { const id = pad[(y * PW + pz) * PW + px]; if (id !== 0 && TR[id] === 0) break; y--; }
      TOP[pz * PW + px] = y;
    }
  }

  function computeSky() {
    for (let pz = 0; pz < LW; pz++) for (let px = 0; px < LW; px++) {
      let y = H - 1;
      while (y >= 0) { const id = lpad[(y * LW + pz) * LW + px]; if (id !== 0 && TR[id] === 0) break; y--; }
      stopA[pz * LW + px] = y;
    }
    skyBuf.fill(0);
    let n = 0;
    for (let pz = 0; pz < LW; pz++) for (let px = 0; px < LW; px++) {           // sementes: células de céu ao lado de colunas mais altas
      const c = pz * LW + px; let mx = stopA[c];
      if (px > 0) mx = Math.max(mx, stopA[c - 1]); if (px < LW - 1) mx = Math.max(mx, stopA[c + 1]);
      if (pz > 0) mx = Math.max(mx, stopA[c - LW]); if (pz < LW - 1) mx = Math.max(mx, stopA[c + LW]);
      for (let y = stopA[c] + 1; y <= mx && y < H; y++) { const i = (y * LW + pz) * LW + px; skyBuf[i] = SKYMAX; lq[n++] = i; }
    }
    for (let h = 0; h < n; h++) {
      const i = lq[h], l = skyBuf[i];
      if (l <= 1) continue;
      const x = i % LW, t = (i - x) / LW, z = t % LW, y = (t - z) / LW;
      for (let k = 0; k < 6; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), nz = z + (k === 4 ? 1 : k === 5 ? -1 : 0);
        if (nx < 0 || nx >= LW || nz < 0 || nz >= LW || ny < 0 || ny >= H) continue;
        if (ny > stopA[nz * LW + nx]) continue;                                  // já é céu aberto
        const j = (ny * LW + nz) * LW + nx;
        if (skyBuf[j] >= l - 1) continue;
        const id = lpad[j];
        if (id !== 0 && TR[id] === 0) continue;                                  // bloco opaco barra a luz do céu
        skyBuf[j] = l - 1; lq[n++] = j;
      }
    }
  }
  // nível de céu da célula (x, y, z em coordenadas do chunk; vale -7..22)
  function skyLevel(x, y, z) {
    if (y < 0) return 0;
    if (y >= H) return SKYMAX;
    const c = (z + LO) * LW + (x + LO);
    return y > stopA[c] ? SKYMAX : skyBuf[(y * LW + (z + LO)) * LW + (x + LO)];
  }

  // niveis 0..7 (um a menos por bloco); blocos opacos barram a luz. light = null se nao ha emissores por perto.
  function computeLight() {
    light = null;
    let n = 0, any = false;
    const N = LW * LW * H;
    for (let i = 0; i < N; i++) if (EMIT[lpad[i]]) { if (!any) { lightBuf.fill(0); any = true; } lightBuf[i] = EMIT[lpad[i]]; lq[n++] = i; }
    if (!any) return;
    for (let h = 0; h < n; h++) {
      const i = lq[h], l = lightBuf[i];
      if (l <= 1) continue;
      const x = i % LW, t = (i - x) / LW, z = t % LW, y = (t - z) / LW;
      for (let k = 0; k < 6; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), nz = z + (k === 4 ? 1 : k === 5 ? -1 : 0);
        if (nx < 0 || nx >= LW || nz < 0 || nz >= LW || ny < 0 || ny >= H) continue;
        const j = (ny * LW + nz) * LW + nx;
        if (lightBuf[j] >= l - 1) continue;
        const id = lpad[j];
        if (id !== 0 && TR[id] === 0) continue;              // bloco opaco barra a luz
        lightBuf[j] = l - 1; lq[n++] = j;
      }
    }
    light = lightBuf;
  }

  function makeBuf() {
    const B = { vb: new Uint8Array(1 << 15), vn: 0, vcount: 0, ib: new Uint32Array(1 << 13), inn: 0 };
    B.pushV = (x, y, z, f, tu, tv, layer, light) => {
      if (B.vn + 8 > B.vb.length) { const n = new Uint8Array(B.vb.length * 2); n.set(B.vb); B.vb = n; }
      const vb = B.vb; let k = B.vn;
      vb[k++] = x; vb[k++] = y; vb[k++] = z; vb[k++] = f; vb[k++] = tu; vb[k++] = tv; vb[k++] = layer; vb[k++] = light;   // oitavos de bloco (o vertex shader divide por 8)
      B.vn = k; return B.vcount++;
    };
    B.pushI = (a, b, cc) => {
      if (B.inn + 3 > B.ib.length) { const n = new Uint32Array(B.ib.length * 2); n.set(B.ib); B.ib = n; }
      B.ib[B.inn++] = a; B.ib[B.inn++] = b; B.ib[B.inn++] = cc;
    };
    B.done = () => B.inn === 0 ? null : { vtx: B.vb.slice(0, B.vn).buffer, idx: B.ib.slice(0, B.inn).buffer, n: B.inn };
    return B;
  }

  function buildPass(y0, water) {
    const B = makeBuf();
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3, v = (d + 2) % 3;
      for (let si = 0; si < 2; si++) {
        const s = si === 0 ? 1 : -1, face = d * 2 + si;
        for (let k = 0; k < 16; k++) {
          let n = 0, has = false;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++, n++) {
            c[d] = k; c[u] = i; c[v] = j;
            const x = c[0], y = c[1] + y0, z = c[2];
            const a = get(x, y, z);
            if (a === 0 || (a === 10) !== water || PLANT_LAYER[a] !== undefined || BOXES[a]) { mask[n] = 0; continue; }
            const nb = get(x + (d === 0 ? s : 0), y + (d === 1 ? s : 0), z + (d === 2 ? s : 0));
            if (water ? (nb !== 0 && !FLOATY[nb] && !BOXES[nb]) : (nb !== 0 && !(TR[nb] === 1 && nb !== a))) { mask[n] = 0; continue; }
            const layer = BLK[a][d === 1 ? (s > 0 ? 0 : 1) : 2];
            if (water) { mask[n] = 1 | (layer << 1) | (3 << 9) | (3 << 11) | (3 << 13) | (3 << 15); has = true; continue; }
            const a0 = aoCorner(d, u, v, s, -1, -1, y0), a1 = aoCorner(d, u, v, s, 1, -1, y0);
            const a2 = aoCorner(d, u, v, s, 1, 1, y0), a3 = aoCorner(d, u, v, s, -1, 1, y0);
            const noMerge = !(a0 === a1 && a1 === a2 && a2 === a3) || a === 6; // folhas: 1 quad por bloco (vento por vértice)
            // luz do céu da célula de ar para onde a face aponta (coluna coberta => mais escuro)
            const ay = y + (d === 1 ? s : 0);
            const sl = skyLevel(x + (d === 0 ? s : 0), ay, z + (d === 2 ? s : 0)), sk = sl >= SKYMAX ? 0 : sl >= 5 ? 1 : sl >= 1 ? 2 : 3;   // sk: sol direto (0 aberto .. 3 sem céu)
            const bl = (light && ay >= 0 && ay < H) ? light[(ay * LW + (z + (d === 2 ? s : 0) + LO)) * LW + (x + (d === 0 ? s : 0) + LO)] : 0;
            mask[n] = 1 | (layer << 1) | (a0 << 9) | (a1 << 11) | (a2 << 13) | (a3 << 15) | (noMerge ? 1 << 17 : 0) | (sk << 18) | (bl << 20) | (sl << 23);
            has = true;
          }
          if (!has) continue;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
            const idx = j * 16 + i, key = mask[idx];
            if (key === 0) continue;
            let w = 1, h = 1;
            if (!(key & (1 << 17))) {
              while (i + w < 16 && mask[idx + w] === key) w++;
              outer: while (j + h < 16) {
                for (let x = 0; x < w; x++) if (mask[(j + h) * 16 + i + x] !== key) break outer;
                h++;
              }
            }
            for (let jj = 0; jj < h; jj++) for (let ii = 0; ii < w; ii++) mask[idx + jj * 16 + ii] = 0;
            const layer = (key >> 1) & 255;
            const ao = [(key >> 9) & 3, (key >> 11) & 3, (key >> 13) & 3, (key >> 15) & 3], skI = (key >> 18) & 3, skyF = SKYT[(key >> 23) & 15], blv = (key >> 20) & 7;
            const pd = k + (s > 0 ? 1 : 0);
            const vi = [0, 0, 0, 0];
            for (let m = 0; m < 4; m++) {
              const cu = m === 1 || m === 2, cv = m >= 2;
              pos[d] = pd; pos[u] = cu ? i + w : i; pos[v] = cv ? j + h : j;
              const tu = cu ? w : 0, tv = cv ? h : 0;
              vi[m] = B.pushV(pos[0] * 8, pos[1] * 8, pos[2] * 8, face | (skI << 3) | (blv << 5), (d === 0 ? tv : tu) * 8, (d === 0 ? tu : tv) * 8, layer, Math.round(255 * AOB[ao[m]]));
            }
            if (ao[0] + ao[2] > ao[1] + ao[3]) {
              if (s > 0) { B.pushI(vi[0], vi[1], vi[2]); B.pushI(vi[0], vi[2], vi[3]); }
              else { B.pushI(vi[0], vi[2], vi[1]); B.pushI(vi[0], vi[3], vi[2]); }
            } else {
              if (s > 0) { B.pushI(vi[1], vi[2], vi[3]); B.pushI(vi[1], vi[3], vi[0]); }
              else { B.pushI(vi[1], vi[3], vi[2]); B.pushI(vi[1], vi[0], vi[3]); }
            }
          }
        }
      }
    }
    return B.done();
  }

  // blocos compostos por caixas (lajes, escadas, portas, móveis, eletros...): uma face por vez, sem mesclar, em resolução de 1/64 de bloco
  // (vértices de 16 bits num buffer próprio). As caixas ficam em 64avos (0..64 = bloco) e podem sair do bloco (a posição leva um viés de MBIAS).
  // Faces encostadas em outra caixa do mesmo bloco são ocultadas/recortadas; faces no limite do bloco somem contra cubos opacos.
  const MBIAS = 256, UVB = 256;
  function makeBuf16() {
    const B = { vb: new Uint16Array(1 << 14), vn: 0, vcount: 0, ib: new Uint32Array(1 << 13), inn: 0 };
    B.pushV = (x, y, z, f, tu, tv, layer, light) => {
      if (B.vn + 8 > B.vb.length) { const n = new Uint16Array(B.vb.length * 2); n.set(B.vb); B.vb = n; }
      const vb = B.vb; let k = B.vn;
      vb[k++] = x + MBIAS; vb[k++] = y + MBIAS; vb[k++] = z + MBIAS; vb[k++] = f; vb[k++] = tu; vb[k++] = tv; vb[k++] = layer; vb[k++] = light;
      B.vn = k; return B.vcount++;
    };
    B.pushI = (a, b, cc) => {
      if (B.inn + 3 > B.ib.length) { const n = new Uint32Array(B.ib.length * 2); n.set(B.ib); B.ib = n; }
      B.ib[B.inn++] = a; B.ib[B.inn++] = b; B.ib[B.inn++] = cc;
    };
    B.done = () => B.inn === 0 ? null : { vtx: B.vb.slice(0, B.vn).buffer, idx: B.ib.slice(0, B.inn).buffer, n: B.inn };
    return B;
  }
  function buildModels(y0) {
    const B = makeBuf16(), p3 = [0, 0, 0];
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const boxes = BOXES[pad[(y * PW + z + 1) * PW + x + 1]];
      if (!boxes) continue;
      for (let bi = 0; bi < boxes.length; bi++) {
        const bo = boxes[bi], bb = bo.b;
        for (let d = 0; d < 3; d++) for (let si = 0; si < 2; si++) {
          const s = si === 0 ? 1 : -1, face = d * 2 + si, plane = s > 0 ? bb[d + 3] : bb[d];
          const u = (d + 1) % 3, v = (d + 2) % 3;
          let a0 = bb[u], a1 = bb[u + 3], b0 = bb[v], b1 = bb[v + 3], hide = false;
          for (let oi = 0; oi < boxes.length && !hide; oi++) {
            if (oi === bi) continue;
            const ob = boxes[oi].b;
            if ((s > 0 ? ob[d] : ob[d + 3]) !== plane) continue;           // face oposta da outra caixa, no mesmo plano
            const c0 = ob[u], c1 = ob[u + 3], e0 = ob[v], e1 = ob[v + 3];
            if (c1 <= a0 || c0 >= a1 || e1 <= b0 || e0 >= b1) continue;
            const covA = c0 <= a0 && c1 >= a1, covB = e0 <= b0 && e1 >= b1;
            if (covA && covB) hide = true;
            else if (covA) { if (e0 <= b0) b0 = e1; else if (e1 >= b1) b1 = e0; }
            else if (covB) { if (c0 <= a0) a0 = c1; else if (c1 >= a1) a1 = c0; }
            if (a0 >= a1 || b0 >= b1) hide = true;
          }
          if (hide) continue;
          const edge = s > 0 ? plane === 64 : plane === 0;
          const dx = d === 0 && edge ? s : 0, dy = d === 1 && edge ? s : 0, dz = d === 2 && edge ? s : 0;
          if (edge) { const nb = get(x + dx, y + dy, z + dz); if (nb !== 0 && TR[nb] === 0) continue; }
          const ay = y + dy, sl = skyLevel(x + dx, ay, z + dz), sk = sl >= SKYMAX ? 0 : sl >= 5 ? 1 : sl >= 1 ? 2 : 3;
          const blv = (light && ay >= 0 && ay < H) ? light[(ay * LW + (z + dz + LO)) * LW + (x + dx + LO)] : 0;
          const layer = bo.l[face], lt = 255, fit = (bo.fit >> face) & 1;
          const vi = [0, 0, 0, 0];
          for (let m = 0; m < 4; m++) {
            const cu = m === 1 || m === 2, cv = m >= 2;
            p3[d] = plane; p3[u] = cu ? a1 : a0; p3[v] = cv ? b1 : b0;
            let U, V;
            if (!fit) { const tu = (cu ? a1 : a0) + UVB, tv = (cv ? b1 : b0) + UVB; U = d === 0 ? tv : tu; V = d === 0 ? tu : tv; }   // textura por posição no bloco (viés inteiro não muda a amostra)
            else {                                                                                                                     // textura cobre a face inteira, de pé e sem espelhar
              const fu = cu ? 1 : 0, fv = cv ? 1 : 0;
              if (d === 2) { U = (s > 0 ? fu : 1 - fu) * 64; V = fv * 64; }
              else if (d === 0) { U = (s > 0 ? 1 - fv : fv) * 64; V = fu * 64; }
              else {                                                                                                                   // topo/fundo: frente do móvel embaixo da imagem
                const fx = fv, fz = fu, k = bo.k;
                const rx = k === 0 ? fx : k === 1 ? 1 - fz : k === 2 ? 1 - fx : fz, rz = k === 0 ? fz : k === 1 ? fx : k === 2 ? 1 - fz : 1 - fx;
                U = rx * 64; V = (1 - rz) * 64;
              }
            }
            vi[m] = B.pushV(x * 64 + p3[0], (y - y0) * 64 + p3[1], z * 64 + p3[2], face | (sk << 3) | (blv << 5), U, V, layer, lt);
          }
          if (s > 0) { B.pushI(vi[1], vi[2], vi[3]); B.pushI(vi[1], vi[3], vi[0]); }
          else { B.pushI(vi[1], vi[3], vi[2]); B.pushI(vi[1], vi[0], vi[3]); }
        }
      }
    }
    return B.done();
  }

  // plantas: dois quads cruzados em X (renderizados sem culling; vento no vertex shader)
  function buildPlants(y0) {
    const B = makeBuf();
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const id = pad[(y * PW + z + 1) * PW + x + 1];
      if (PLANT_LAYER[id] === undefined) continue;
      const layer = PLANT_LAYER[id], ly = y - y0;
      const seed = id === 30 ? 128 : 1 + Math.floor(hash(CX * 16 + x, CZ * 16 + z, 91) * 254);
      const pf = 6 | ((light ? light[(y * LW + (z + LO)) * LW + (x + LO)] : 0) << 5);   // face 6 (planta) + luz de bloco
      const quads = [[x, z, x + 1, z + 1], [x + 1, z, x, z + 1]];
      for (const [ax, az, bx, bz] of quads) {
        const a = B.pushV(ax * 8, ly * 8, az * 8, pf, 0, 0, layer, seed);
        const b = B.pushV(bx * 8, ly * 8, bz * 8, pf, 8, 0, layer, seed);
        const cc = B.pushV(bx * 8, (ly + 1) * 8, bz * 8, pf, 8, 8, layer, seed);
        const d = B.pushV(ax * 8, (ly + 1) * 8, az * 8, pf, 0, 8, layer, seed);
        B.pushI(a, b, cc); B.pushI(a, cc, d);
      }
    }
    return B.done();
  }

  function meshSection(sy) {
    const y0 = sy * 16;
    let any = false, wat = false, pl = false, mod = false;
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const b = pad[(y * PW + z + 1) * PW + x + 1];
      if (b) { any = true; if (b === 10) wat = true; else if (PLANT_LAYER[b] !== undefined) pl = true; else if (BOXES[b]) mod = true; }
    }
    if (!any) return null;
    const a = buildPass(y0, false), b = wat ? buildPass(y0, true) : null, p = pl ? buildPlants(y0) : null, m = mod ? buildModels(y0) : null;
    if (!a && !b && !p && !m) return null;
    return {
      sy,
      vtx: a && a.vtx, idx: a && a.idx, n: a ? a.n : 0,
      wvtx: b && b.vtx, widx: b && b.idx, wn: b ? b.n : 0,
      pvtx: p && p.vtx, pidx: p && p.idx, pn: p ? p.n : 0,
      mvtx: m && m.vtx, midx: m && m.idx, mn: m ? m.n : 0
    };
  }

  self.onmessage = (e) => {
    const m = e.data;
    if (m.t === 'gen') {
      if (m.seed !== undefined && (m.seed | 0) !== SEED) { SEED = m.seed | 0; COLC.clear(); }
      if (m.gv >= 2) {                                                 // mundos novos: gerador de biomas
        const r = gen2(m.cx, m.cz);
        self.postMessage({ t: 'gen', k: m.k, id: m.id, data: r.data.buffer, bio: r.bio.buffer, bid: r.bid.buffer }, [r.data.buffer, r.bio.buffer, r.bid.buffer]);
      } else {
        const data = gen(m.cx, m.cz);
        self.postMessage({ t: 'gen', k: m.k, id: m.id, data: data.buffer }, [data.buffer]);
      }
    } else if (m.t === 'map') {                                        // mapa visto de cima (map.js): cor do bioma + relevo sombreado
      if (m.seed !== undefined && (m.seed | 0) !== SEED) { SEED = m.seed | 0; COLC.clear(); }
      const n = m.n, px = new Uint8ClampedArray(n * n * 4);
      const BC = { 0: [124, 189, 80], 1: [56, 130, 52], 2: [228, 210, 148], 3: [238, 242, 248], 4: [236, 160, 200], 5: [168, 132, 214], 6: [186, 176, 82], 7: [30, 84, 36], 8: [62, 112, 92], 9: [200, 104, 56], 10: [160, 204, 112], 11: [86, 108, 58] };
      let prev = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = m.x0 + i * m.step, z = m.z0 + j * m.step;
        let col, h;
        if (m.gv >= 2) {
          const c = col2(x, z); h = c.h;
          if (h < SEA) { const dp = Math.min(1, (SEA - h) / 14); col = c.ocean ? [40 - dp * 22, 96 - dp * 50, 170 - dp * 50] : c.bio === 11 ? [70, 96, 46] : [56, 118, 196]; }
          else if (c.beach || c.rbank) col = [236, 222, 170];
          else if (c.snow && c.bio !== 3) col = [250, 250, 252];
          else col = BC[c.bio] || [120, 160, 90];
        } else {
          h = heightAt(x, z); const b = biomeAt(x, z);
          col = h < SEA ? [44, 104, 184] : h <= SEA + 1 ? [232, 218, 160] : h > 58 ? [236, 240, 246] : b === 2 ? [228, 210, 148] : b === 3 ? [238, 242, 248] : b === 1 ? [56, 130, 52] : [124, 189, 80];
        }
        const sh = i === 0 ? 0 : Math.max(-0.35, Math.min(0.35, (h - prev) * 0.06)), alt = h >= SEA ? 1 + (h - 30) * 0.006 : 1;
        prev = h;
        const o = (j * n + i) * 4;
        px[o] = col[0] * alt * (1 + sh); px[o + 1] = col[1] * alt * (1 + sh); px[o + 2] = col[2] * alt * (1 + sh); px[o + 3] = 255;
      }
      self.postMessage({ t: 'map', id: m.id, x0: m.x0, z0: m.z0, step: m.step, n, px: px.buffer }, [px.buffer]);
    } else if (m.t === 'mesh') {
      lpad = new Uint16Array(m.pad); CX = m.cx; CZ = m.cz;               // 30x30 (±7 blocos)
      pad = padBuf;                                                    // janela 18x18 usada pelo mesher
      for (let y = 0; y < H; y++) for (let z = 0; z < PW; z++) {
        const so = (y * LW + (z + LO - 1)) * LW + (LO - 1), dO = (y * PW + z) * PW;
        for (let x = 0; x < PW; x++) pad[dO + x] = lpad[so + x];
      }
      computeLight(); computeSky();
      const secs = [], tr = [];
      for (let sy = 0; sy < SECS; sy++) {
        const r = meshSection(sy);
        if (r) { secs.push(r); for (const b of [r.vtx, r.idx, r.wvtx, r.widx, r.pvtx, r.pidx, r.mvtx, r.midx]) if (b) tr.push(b); }
      }
      // volume de luz do chunk para a GPU (x mais rápido, depois y, depois z): R = luz de bloco 0..7, G = luz do céu 0..8, ambos em 0..255.
      // Células sólidas ficam 0/0 (marca "parede"); células abertas têm céu ≥ 1/255. O shader interpola só entre células abertas,
      // assim a luz de fora (céu) não atravessa a parede nas quinas.
      const lo = new Uint8Array(16 * H * 16 * 2);
      const opq = (i) => { const id = lpad[i]; return id !== 0 && TR[id] === 0; };
      for (let z = 0; z < 16; z++) for (let y = 0; y < H; y++) for (let x = 0; x < 16; x++) {
        const bi = (y * LW + (z + LO)) * LW + (x + LO);
        if (opq(bi)) continue;
        const bl = light ? lightBuf[bi] : 0, sk = skyLevel(x, y, z);
        const o = ((z * H + y) * 16 + x) * 2;
        lo[o] = Math.min(255, Math.round(bl * 255 / 7)); lo[o + 1] = Math.max(1, Math.min(255, Math.round(sk * 255 / 8)));
      }
      tr.push(lo.buffer);
      self.postMessage({ t: 'mesh', k: m.k, id: m.id, ver: m.ver, secs, light: lo.buffer }, tr);
    }
  };
}
