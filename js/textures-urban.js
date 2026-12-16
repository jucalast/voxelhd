'use strict';
/* textures-urban.js — texturas da CIDADE ABANDONADA: ferrugem, tinta descascada, vidro trincado, pneu, asfalto rachado, reboco caído, placas
   (com letras), pichações, cartazes, rachaduras, teias e manchas. urbanTextures() usa os helpers de textures.js (H2, nz, nzs, det) e é chamada por lá.
   Cada textura é uma função (x, y) -> [r, g, b, a, altura] em 64×64 px; a < 128 é descartado pelo shader (vidro quebrado, adesivos, tela de arame). */
function urbanTextures() {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const O = (fn, nstr, pom) => ({ fn, nstr: nstr === undefined ? 3 : nstr, pom: pom || 0 });
  const rgb = (c, k) => [c[0] + k, c[1] + k, c[2] + k];
  const mod = (a, n) => ((a % n) + n) % n;

  // ---------- kit de ENVELHECIMENTO (estilo "mundo retomado pela natureza"): grão, ruído em camadas, musgo em 4 tons ----------
  const fbm = (x, y, s) => nz(x, y, s, 32) * 0.42 + nz(x, y, s + 1, 16) * 0.3 + nz(x, y, s + 2, 8) * 0.18 + nz(x, y, s + 3, 4) * 0.1;
  // grão: pontinhos claros e escuros em blocos de 2 px (viram 1 px na textura final): a "areia" do reboco e da pedra
  const grain = (x, y, s, a) => (H2(x >> 1, y >> 1, s) - 0.5) * a + (H2(x, y, s + 1) - 0.5) * a * 0.35;
  const MOSS = [[34, 46, 24], [58, 76, 32], [92, 108, 44], [136, 140, 64]];          // sombra, verde-oliva, folha ao sol, seco/amarelado
  const mossCol = (x, y, s) => {
    const t = H2(x >> 1, y >> 1, s) * 0.55 + nz(x, y, s + 1, 6) * 0.45;
    return MOSS[t < 0.32 ? 0 : t < 0.62 ? 1 : t < 0.86 ? 2 : 3];
  };
  const mossH = (x, y, s) => 0.62 + H2(x >> 1, y >> 1, s + 2) * 0.3;                // musgo é fofo: fica acima da superfície
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  // ---------- letras 5×7 (placas e pichações) ----------
  const FONT = {
    A: [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'], C: [' ####', '#    ', '#    ', '#    ', '#    ', '#    ', ' ####'],
    D: ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '], E: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
    F: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '], G: [' ####', '#    ', '#    ', '# ###', '#   #', '#   #', ' ### '],
    I: ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '#####'], J: ['  ###', '   # ', '   # ', '   # ', '   # ', '#  # ', ' ##  '],
    L: ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'], M: ['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'],
    N: ['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'], O: [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
    P: ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '], R: ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
    S: [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '], T: ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
    U: ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '], V: ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
    X: ['#   #', '#   #', ' # # ', '  #  ', ' # # ', '#   #', '#   #'], '-': ['     ', '     ', '     ', ' ### ', '     ', '     ', '     '],
    ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     ']
  };
  // texto centralizado em (cx, cy) com escala s: devolve a função (x, y) -> true se o pixel é da letra
  const textFn = (str, s, cx, cy) => {
    const w = str.length * 6 * s - s, x0 = Math.round(cx - w / 2), y0 = Math.round(cy - 3.5 * s);
    return (x, y) => {
      const lx = x - x0, ly = y - y0; if (lx < 0 || ly < 0 || ly >= 7 * s || lx >= w) return false;
      const ci = Math.floor(lx / (6 * s)), gx = Math.floor((lx - ci * 6 * s) / s); if (gx > 4) return false;
      const g = FONT[str[ci]]; return !!g && g[Math.floor(ly / s)][gx] === '#';
    };
  };

  // ---------- tinta de carro: descascada, riscada e comida pela ferrugem ----------
  const rustTone = (x, y, s) => {                                             // cor da ferrugem em 3 tons, com pontinhos alaranjados
    const t = nz(x, y, s + 5, 8), c = t < 0.38 ? [78, 38, 22] : t < 0.7 ? [102, 52, 28] : [124, 66, 34];
    return H2(x, y, s + 6) > 0.95 ? [150, 86, 42] : c;
  };
  const paintRust = (base, seed, cover) => (x, y) => {
    const n = nz(x, y, seed, 16) * 0.55 + nz(x, y, seed + 1, 8) * 0.3 + nz(x, y, seed + 2, 4) * 0.15;
    const streak = nzs(x, y, seed + 3, 3, 40);                                  // escorrido vertical de sujeira
    const rust = sst(1 - cover, 1 - cover + 0.1, n + (y > 44 ? (y - 44) / 90 : 0));      // mais ferrugem na parte de baixo
    let c = mixc(base, [Math.max(0, base[0] - 46), Math.max(0, base[1] - 46), Math.max(0, base[2] - 46)], sst(0.55, 0.9, streak) * 0.7);
    const k = (nz(x, y, seed + 4, 32) - 0.5) * 18 + (H2(x, y, seed + 7) - 0.5) * 8;
    const gr = (c[0] + c[1] + c[2]) / 3; c = mixc(c, [gr, gr, gr], 0.3);                                   // tinta desbotada pelo sol
    c = [c[0] * 0.86 + k, c[1] * 0.86 + k, c[2] * 0.86 + k];
    if (rust > 0.5) { const r = rustTone(x, y, seed); c = mixc(c, r, rust > 0.8 ? 1 : 0.7); return [c[0], c[1], c[2], 255, 0.28 + rust * 0.1]; }
    const d = mod(x * 3 + y * 2 + Math.floor(H2(Math.floor(x / 16), Math.floor(y / 16), seed + 8) * 64), 64);   // riscos diagonais finos
    if (d < 1 && H2(Math.floor(x / 8), Math.floor(y / 8), seed + 9) > 0.78) c = [c[0] + 40, c[1] + 40, c[2] + 40];
    return [c[0], c[1], c[2], 255, 0.55];
  };
  const burnt = (x, y) => {
    const n = nz(x, y, 600, 16) * 0.6 + nz(x, y, 601, 8) * 0.4, k = (nz(x, y, 602, 32) - 0.5) * 16 + (H2(x, y, 603) - 0.5) * 10;
    if (n > 0.66) { const r = rustTone(x, y, 600); return [r[0] * 0.9, r[1] * 0.8, r[2] * 0.7, 255, 0.35]; }       // ferrugem queimada
    const a = sst(0.2, 0.55, nzs(x, y, 604, 4, 32)) * 14;
    return [34 + k + a, 31 + k + a, 30 + k + a, 255, 0.4];
  };
  const ferrugem = (x, y) => {
    const n = nz(x, y, 610, 8) * 0.6 + nz(x, y, 611, 4) * 0.4, r = rustTone(x, y, 610);
    const k = (n - 0.5) * 50, pit = H2(x >> 1, y >> 1, 612) > 0.9 ? -34 : 0;
    return [r[0] + k + pit, r[1] + k * 0.7 + pit, r[2] + k * 0.4 + pit, 255, 0.2 + n * 0.2];
  };
  const pneu = (x, y) => {                                                     // borracha gasta com sulcos de banda de rodagem
    const g = mod(x, 8) < 2 ? -16 : 0, k = (H2(x, y, 620) - 0.5) * 12 + (nz(x, y, 621, 16) - 0.5) * 8 + g;
    const dust = sst(0.6, 0.9, nz(x, y, 622, 8)) * 16;                          // poeira cinza
    return [30 + k + dust, 30 + k + dust, 32 + k + dust, 255, g ? 0.1 : 0.5];
  };
  const lanterna = (x, y) => {                                                 // lente de plástico vermelho rachada
    const edge = x < 3 || y < 3 || x > 60 || y > 60, k = (nz(x, y, 630, 8) - 0.5) * 30;
    const crack = Math.abs(((x * 3 + y * 5) % 37) - 18) < 1 && H2(x >> 3, y >> 3, 631) > 0.5;
    if (edge || crack) return [40, 14, 14, 255, 0.1];
    return [146 + k, 34 + k * 0.3, 30 + k * 0.3, 255, 0.6];
  };
  // vidro trincado: quase todo furado (alfa 0), com rachaduras em teia saindo de um ponto de impacto e sujeira na base
  const vidroTrinc = (x, y) => {
    const cx = 18 + H2(1, 2, 640) * 28, cy = 16 + H2(3, 4, 640) * 28;
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const spokes = 9, sp = ang * spokes / (Math.PI * 2), fr = Math.abs(sp - Math.round(sp)) * (Math.PI * 2 / spokes) * r;
    const ring = Math.abs(((r + nz(x, y, 641, 8) * 4) % 11) - 5.5) < 0.6 && r > 5 && r < 28;
    const crack = (fr < 0.75 && r < 38 && H2(Math.round(sp) + 9, 7, 642) > 0.25) || ring;
    const edge = x < 2 || y < 2 || x > 61 || y > 61, dirt = y > 53 + nz(x, y, 643, 8) * 6;
    const shard = (x + y < 11 && x + y > 5) || (x - y > 50 && x - y < 55);
    if (edge || dirt || shard) return [62, 70, 66, 255, 0.5];
    if (crack) return [176, 198, 208, 255, 0.45];
    return [176, 198, 208, 0, 0.3];
  };
  const metalPoste = (x, y) => {                                               // aço galvanizado manchado de ferrugem
    const k = (nz(x, y, 650, 16) - 0.5) * 20 + (H2(x, y, 651) - 0.5) * 6;
    const rust = sst(0.5, 0.72, nzs(x, y, 652, 6, 32) * 0.6 + nz(x, y, 653, 8) * 0.4);
    const c = mixc([96 + k, 100 + k, 98 + k], rustTone(x, y, 650), rust * 0.9);
    return [c[0], c[1], c[2], 255, 0.45];
  };
  const lixeiraVerde = (x, y) => {
    const base = [44, 92, 58], n = nz(x, y, 660, 8), k = (nz(x, y, 661, 16) - 0.5) * 22 + (H2(x, y, 662) - 0.5) * 8;
    const rust = sst(0.64, 0.8, nz(x, y, 663, 16) * 0.6 + nz(x, y, 664, 6) * 0.4 + (y > 50 ? 0.12 : 0));
    const rib = (y % 16) < 2 ? -22 : 0, c = mixc([base[0] + k + rib, base[1] + k + rib, base[2] + k + rib], rustTone(x, y, 660), rust);
    return [c[0], c[1], c[2], 255, 0.5 - (n > 0.8 ? 0.2 : 0)];
  };
  const madeiraPodre = (x, y) => {                                             // madeira escura e úmida: tábuas rachadas, cinza onde secou, musgo
    const row = y >> 4, ly = y & 15, id = H2(row, 0, 670), v = nzs(x, y, 671, 40, 3);
    if (ly < 1) return [18, 14, 12, 255, 0.0];
    const crack = Math.abs(((x * 7 + Math.floor(nz(x, y, 672, 16) * 10)) % 23) - 11) < 0.7 && H2(x >> 4, row, 673) > 0.4;
    if (crack) return [22, 18, 14, 255, 0.05];
    const k = (v - 0.5) * 30 + (id - 0.5) * 26 + grain(x, y, 675, 14);
    let c = [78 + k, 58 + k * 0.85, 42 + k * 0.7];
    c = mixc(c, [108, 102, 92], sst(0.55, 0.85, fbm(x, y, 676)) * 0.45);
    if (fbm(x, y, 674) + (y / 63) * 0.3 > 0.78) { const m = mossCol(x, y, 677); return [m[0], m[1], m[2], 255, 0.6]; }
    return [c[0], c[1], c[2], 255, 0.5 + (ly < 2 || ly > 14 ? -0.15 : 0)];
  };
  const tapume = (x, y) => {                                                   // compensado fixado com pregos, desbotado e sujo
    const row = y >> 5, k = (nz(x, y, 680, 16) - 0.5) * 26 + (H2(row, x >> 4, 681) - 0.5) * 12;
    const seam = (y & 31) < 1 || x < 1 || x > 62, nail = (x === 4 || x === 59 || x === 31) && ((y & 31) === 5 || (y & 31) === 26);
    const grime = sst(0.62, 0.9, nz(x, y, 682, 8)) * 40, grain = Math.sin(y * 0.9 + nz(x, y, 683, 12) * 6) * 5;
    if (seam) return [48, 38, 28, 255, 0.1];
    if (nail) return [60, 56, 54, 255, 0.8];
    return [150 + k - grime + grain, 118 + k - grime + grain, 80 + k - grime * 0.8 + grain, 255, 0.55];
  };

  // ---------- placas (com letras) ----------
  const signWear = (x, y, seed) => {                                           // sujeira e ferrugem nas bordas da placa
    const edge = Math.min(x, y, 63 - x, 63 - y), n = nz(x, y, seed, 8);
    return { dirt: sst(0.55, 0.9, n) * 0.5 + (edge < 3 ? 0.2 : 0), rust: sst(0.74, 0.86, nz(x, y, seed + 1, 8)) };
  };
  const placaPare = (x, y) => {
    const dx = Math.abs(x - 31.5), dy = Math.abs(y - 31.5);
    if (dx + dy > 46 || dx > 31.4 || dy > 31.4) return [200, 40, 40, 0, 0.3];       // octógono
    const w = signWear(x, y, 690), border = dx + dy > 41 || dx > 28 || dy > 28;
    const t = textFn('PARE', 2, 32, 32)(x, y);
    let c = border || t ? [230, 226, 214] : [186, 34, 34];
    c = mixc(c, [74, 58, 44], w.dirt); if (w.rust > 0.5) c = mixc(c, rustTone(x, y, 690), 0.8);
    return [c[0], c[1], c[2], 255, t ? 0.7 : 0.5];
  };
  const placaRua = (x, y) => {
    const w = signWear(x, y, 700), border = x < 3 || y < 3 || x > 60 || y > 60, t = textFn('RUA', 3, 32, 32)(x, y);
    let c = border || t ? [226, 226, 214] : [30, 104, 70];
    c = mixc(c, [60, 56, 44], w.dirt); if (w.rust > 0.5) c = mixc(c, rustTone(x, y, 700), 0.8);
    return [c[0], c[1], c[2], 255, 0.5];
  };
  const placaPerigo = (x, y) => {
    const w = signWear(x, y, 710), border = x < 4 || y < 4 || x > 59 || y > 59, t = textFn('RISCO', 2, 32, 32)(x, y);
    const stripe = mod(x + y, 16) < 8 && (y < 10 || y > 53);
    let c = border || t || stripe ? [24, 22, 20] : [226, 182, 32];
    c = mixc(c, [74, 60, 40], w.dirt * 0.8); if (w.rust > 0.5) c = mixc(c, rustTone(x, y, 710), 0.8);
    return [c[0], c[1], c[2], 255, 0.5];
  };
  const placaVende = (x, y) => {
    const w = signWear(x, y, 720), t1 = textFn('VENDE', 2, 32, 20)(x, y), t2 = textFn('-SE', 2, 32, 42)(x, y), border = x < 3 || y < 3 || x > 60 || y > 60;
    let c = border ? [160, 30, 30] : t1 || t2 ? [176, 30, 30] : [222, 216, 198];
    c = mixc(c, [92, 80, 60], w.dirt * 0.9); if (w.rust > 0.55) c = mixc(c, rustTone(x, y, 720), 0.7);
    return [c[0], c[1], c[2], 255, 0.5];
  };

  // ---------- chão e paredes ----------
  const asfaltoRach = (x, y) => {                                              // asfalto desgastado com trincas de couro de jacaré, remendos e cascalho
    const base = 80 + (nz(x, y, 730, 16) - 0.5) * 14 + (H2(x, y, 731) - 0.5) * 12;
    let k = base;
    const w = worley(x, y, 22, 732), crack = w[1] - w[0] < 1.7, patch = nz(x, y, 733, 32) > 0.72;
    if (patch) k += 12;
    if (crack) return [40, 40, 40, 255, 0.1];
    const stone = H2(x >> 1, y >> 1, 734) > 0.94 ? 38 : 0;
    const moss = crack ? 0 : (w[1] - w[0] < 3 && nz(x, y, 735, 8) > 0.7 ? 1 : 0);
    if (moss) return [56, 74, 40, 255, 0.4];
    return [k + stone, k + stone, k + 2 + stone, 255, 0.5 + stone / 200];
  };
  const calcadaQ = (x, y) => {                                                 // calçada de placas rachadas e afundadas, mato e musgo tomando as juntas
    const lx = x & 31, ly = y & 31, e = Math.min(lx, ly, 31 - lx, 31 - ly), id = H2(x >> 5, y >> 5, 740);
    const green = fbm(x, y, 743);
    const w = worley(x, y, 28, 741), crack = w[1] - w[0] < 1.3;
    if (e < 1.5 || crack) {
      if (green > 0.62 || (crack && green > 0.58)) { const m = mossCol(x, y, 744); return [m[0], m[1], m[2], 255, mossH(x, y, 744) * 0.7]; }
      return [56, 52, 46, 255, 0.05];
    }
    const k = (id - 0.5) * 20 + (fbm(x, y, 745) - 0.5) * 26 + grain(x, y, 742, 22);
    let c = [150 + k, 146 + k, 136 + k * 0.95];
    c = mixc(c, [96, 86, 70], sst(0.58, 0.85, fbm(x, y, 746)) * 0.5);                            // terra e folhas podres
    if (e < 4 && green > 0.66 && H2(x >> 1, y >> 1, 748) > 0.3) c = mixc(c, mossCol(x, y, 747), 0.8);
    return [c[0], c[1], c[2], 255, 0.5 + (id - 0.5) * 0.2 - (e < 3 ? 0.1 : 0)];
  };
  const rebocoCaido = (x, y) => {                                              // reboco creme caindo em placas e mostrando o tijolo (com sombra na borda)
    const n = fbm(x, y, 750) * 0.8 + nz(x, y, 751, 6) * 0.2;
    if (n > 0.52) return tijoloSujo(x, y);
    if (n > 0.49) { const c = shade(plaster(x, y, 752, [180, 166, 140]), 0.66); return [c[0], c[1], c[2], 255, 0.95]; }   // espessura do reboco
    const c = wallGrime(plaster(x, y, 753, [194, 180, 152]), x, y, 754, 0.9);
    return [c[0], c[1], c[2], 255, 0.7];
  };
  const mofo = (x, y) => {                                                     // parede encharcada: bolor preto em nuvens, verde nas bordas, escorridos
    let c = wallGrime(plaster(x, y, 760, [176, 170, 150]), x, y, 761, 1.1);
    const m = fbm(x, y, 762) * 0.7 + nz(x, y, 763, 4) * 0.3 + (y / 63) * 0.3;
    const dots = H2(x >> 1, y >> 1, 765) > 0.4;
    if (m > 0.84) c = mixc(c, [26, 30, 24], dots ? 0.9 : 0.6);
    else if (m > 0.75) c = mixc(c, mossCol(x, y, 766), dots ? 0.7 : 0.35);
    else if (m > 0.69 && dots && H2(x, y, 767) > 0.6) c = mixc(c, [40, 44, 34], 0.6);
    return [c[0], c[1], c[2], 255, m > 0.75 ? 0.4 : 0.55];
  };
  const entulho = (x, y) => {                                                  // pedaços de concreto, tijolo e reboco soltos
    const w = worley(x, y, 12, 770), id = Math.floor(H2(Math.floor(x / 12), Math.floor(y / 12), 771) * 4);
    if (w[1] - w[0] < 1.1) return [22, 20, 20, 255, 0.1];
    const t = (H2(x >> 1, y >> 1, 772) - 0.5) * 18;
    const c = [[150, 148, 142], [156, 84, 62], [112, 110, 106], [186, 176, 154]][id];
    return [c[0] + t, c[1] + t, c[2] + t, 255, 0.3 + w[0] / 40];
  };
  const zebrada = (x, y) => {                                                  // fita de isolamento amarela e preta
    const s = mod(x + y, 32) < 16, k = (H2(x, y, 780) - 0.5) * 12 + (nz(x, y, 781, 16) - 0.5) * 12;
    const c = s ? [222, 186, 30] : [28, 26, 24];
    return [c[0] + k, c[1] + k, c[2] + k * 0.5, 255, 0.5];
  };
  const cone = (x, y) => {                                                     // cone de trânsito desbotado
    const band = y > 22 && y < 36, k = (nz(x, y, 790, 12) - 0.5) * 22 + (H2(x, y, 791) - 0.5) * 8;
    const c = band ? [214, 210, 196] : [210, 88, 24];
    const dirt = sst(0.6, 0.85, nz(x, y, 792, 8)) * 50;
    return [c[0] + k - dirt, c[1] + k - dirt, c[2] + k - dirt, 255, 0.5];
  };
  const telaArame = (x, y) => {                                                // alambrado: losangos de arame, o resto é vazado
    const a = mod(x + y, 12), b = mod(x - y, 12);
    if (a < 1.5 || b < 1.5) return [124, 126, 124, 255, 0.6];
    return [124, 126, 124, 0, 0.3];
  };
  const outdoorRasgado = (x, y) => {                                           // cartazes colados uns sobre os outros, rasgados e desbotados
    const cx = Math.floor(x / 22), cy = Math.floor(y / 22), id = H2(cx, cy, 800), n = nz(x, y, 801, 8);
    const tear = nz(x, y, 802, 10) > 0.74 + id * 0.06;
    if (tear) return [64 + n * 20, 56 + n * 20, 46 + n * 14, 255, 0.2];     // tábua nua aparecendo
    const pal = [[150, 70, 60], [70, 100, 130], [180, 160, 90], [90, 120, 84], [190, 190, 180], [120, 84, 110]][Math.floor(id * 6) % 6];
    const k = (nz(x, y, 803, 16) - 0.5) * 20 + (H2(x, y, 804) - 0.5) * 8, fade = sst(0.5, 0.9, nz(x, y, 805, 16)) * 40;
    return [pal[0] + k + fade, pal[1] + k + fade, pal[2] + k + fade, 255, 0.45];
  };

  // ---------- adesivos de parede e de chão (alfa: só a tinta aparece) ----------
  const sprayChars = (str, s, cx, cy, col, seed, drips) => (x, y) => {
    const j = Math.round((nz(x, y, seed, 6) - 0.5) * 2);                      // tremida da lata
    if (textFn(str, s, cx, cy)(x + j, y) || textFn(str, s, cx, cy)(x, y + j)) return [col[0], col[1], col[2], 255, 0.6];
    if (drips) { const gx = Math.floor((x - (cx - (str.length * 6 * s - s) / 2)) / (6 * s)); const dd = H2(gx, 3, seed + 2); if (dd > 0.45 && y > cy + 3.5 * s - 1 && y < cy + 3.5 * s + 4 + dd * 14 && ((x * 7) % (6 * s)) === Math.floor(2 * s + dd * s)) return [col[0], col[1], col[2], 255, 0.55]; }
    return [col[0], col[1], col[2], 0, 0.3];
  };
  const grafA = sprayChars('FUJA', 2, 32, 30, [210, 34, 30], 810, true);
  const grafB = (x, y) => {
    const t = sprayChars('SOS', 3, 32, 26, [240, 236, 220], 820, true)(x, y);
    if (t[3]) return t;
    const ring = Math.abs(Math.hypot(x - 32, y - 28) - 27) < 1.6 && ((x + y) % 5 !== 0);
    return ring ? [240, 236, 220, 255, 0.6] : [240, 236, 220, 0, 0.3];
  };
  const grafX = (x, y) => {                                                    // X vermelho dentro de um círculo (marca de casa visitada)
    const d = Math.hypot(x - 31.5, y - 31.5), dx = Math.abs(x - y), dy = Math.abs(x + y - 63);
    const ring = Math.abs(d - 27) < 2.2, cross = (dx < 3 || dy < 3) && d < 26;
    const j = (nz(x, y, 830, 6) - 0.5) * 2;
    if (ring || cross) return j > -0.7 ? [206, 32, 30, 255, 0.6] : [206, 32, 30, 0, 0.3];
    return [206, 32, 30, 0, 0.3];
  };
  const cartaz = (x, y) => {                                                   // cartaz de "procura-se" velho e rasgado
    const tx = x < 6 || x > 57 || y < 4 || y > 59;
    const torn = nz(x, y, 840, 10) > 0.72 || (y > 52 && nz(x, y, 841, 6) > 0.5) || (x > 52 && nz(x, y, 842, 6) > 0.55);
    if (tx || torn) return [200, 192, 168, 0, 0.3];
    const t = textFn('PROCURA-SE', 1, 32, 11)(x, y), photo = x > 18 && x < 46 && y > 18 && y < 42;
    const lines = y > 46 && y < 56 && (y % 4) < 2 && x > 10 && x < 54;
    const k = (nz(x, y, 843, 8) - 0.5) * 24;
    if (t) return [40, 36, 32, 255, 0.6];
    if (photo) return [110 + k, 104 + k, 96 + k, 255, 0.5];
    if (lines) return [90 + k, 84 + k, 76 + k, 255, 0.5];
    return [206 + k, 198 + k, 172 + k, 255, 0.5];
  };
  const rachadura = (x, y) => {                                                // rachadura ramificada na parede
    const path = (t) => 31.5 + Math.sin(t * 0.11) * 11 + (nz(t, 0, 850, 8) - 0.5) * 14;
    const d0 = Math.abs(x - path(y)), main = d0 < 1.6 && y > 2 && y < 61;
    const bx = (y - 20) > 0 && Math.abs(x - (path(20) + (y - 20) * 0.7) - (nz(y, 1, 851, 6) - 0.5) * 5) < 1 && y < 44;
    const by = (y - 40) > 0 && Math.abs(x - (path(40) - (y - 40) * 0.6) - (nz(y, 2, 852, 6) - 0.5) * 5) < 1 && y < 58;
    if (main || bx || by) return [26, 24, 22, 255, 0.05];
    return [26, 24, 22, 0, 0.3];
  };
  const umidade = (x, y) => {                                                  // mancha de infiltração: pontilhado escuro, mais denso no alto
    const n = nz(x, y, 860, 16) * 0.7 + nz(x, y, 861, 6) * 0.3 + (1 - y / 63) * 0.35;
    const dith = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y & 3][x & 3] / 16;
    return n - 0.62 > dith * 0.3 ? [72, 66, 50, 255, 0.4] : [72, 66, 50, 0, 0.3];
  };
  const teia = (x, y) => {                                                     // teia de aranha no canto (origem em 0,0)
    const r = Math.hypot(x, y), ang = Math.atan2(y, x), spokes = 6, sp = ang / (Math.PI / 2) * spokes;
    const radial = Math.abs(sp - Math.round(sp)) * r * (Math.PI / 2 / spokes) < 0.7 && r < 62;
    const ring = ((r % 9) < 1.1 && r > 8 && r < 60) && Math.abs(sp - Math.round(sp)) < 0.5 + (r % 9 === 0 ? 0 : 0.3);
    const sag = ((r % 9) < 1.1 && r > 8 && r < 60);
    return radial || sag ? [230, 230, 224, 255, 0.4] : [230, 230, 224, 0, 0.3];
  };
  const oleo = (x, y) => {                                                     // mancha de óleo no chão: pontilhado escuro
    const d = Math.hypot(x - 32, y - 32) / 30 + (nz(x, y, 870, 12) - 0.5) * 0.7, dith = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y & 3][x & 3] / 16;
    return 1 - d > dith * 0.9 + 0.05 ? [22, 20, 24, 255, 0.2] : [22, 20, 24, 0, 0.3];
  };


  // ---------- paredes ENVELHECIDAS (cubos): sujeira escorrida, algas, fuligem, tinta descascada ----------
  const streakV = (x, y, seed) => sst(0.58, 0.9, nzs(x, y, seed, 3, 56));               // escorrido vertical de água suja
  // sujeira de parede: escorridos que descem do alto, barra encardida embaixo (respingo de chuva) e manchas de umidade
  const wallGrime = (c, x, y, s, amt) => {
    const st = streakV(x, y, s) * 0.55 + sst(0.6, 0.95, nzs(x, y, s + 1, 2, 24)) * 0.25;
    const foot = sst(38, 63, y + (nz(x, y, s + 2, 8) - 0.5) * 14) * 0.45;                       // pé da parede mais sujo
    const damp = sst(0.6, 0.78, fbm(x, y, s + 3)) * 0.4;
    return mixc(c, [72, 64, 50], Math.min(1, (st + foot + damp) * amt));
  };
  // reboco/gesso creme "arenoso": base de quase todas as paredes velhas (é o reboco claro da referência, cheio de pintinhas)
  const plaster = (x, y, s, base) => {
    const k = (fbm(x, y, s) - 0.5) * 26 + grain(x, y, s + 4, 13);
    let c = [base[0] + k, base[1] + k * 0.95, base[2] + k * 0.85];
    const sp = H2(x >> 1, y >> 1, s + 5);
    if (sp > 0.965) c = shade(c, 0.8); else if (sp < 0.02) c = [c[0] + 14, c[1] + 13, c[2] + 10];   // pintas escuras (poros) e claras (cal)
    return c;
  };
  const concSujo = (x, y) => {                                               // concreto cinza-quente: forma de madeira, furos de amarração, escorridos, salitre
    let c = plaster(x, y, 900, [132, 127, 116]);
    c = mixc(c, [146, 140, 126], sst(0.55, 0.8, nzs(x, y, 907, 24, 6)) * 0.35);                  // marcas das tábuas da forma
    c = wallGrime(c, x, y, 903, 1);
    const salt = sst(0.72, 0.85, fbm(x, y, 908)) * sst(30, 60, y);                                // salitre esbranquiçado subindo do chão
    c = mixc(c, [196, 192, 178], salt * 0.55);
    if (y === 31 || y === 32) c = shade(c, 0.8);                                                  // junta da forma no meio do bloco
    const hole = Math.hypot(mod(x, 32) - 16, y - 47) < 2.2 || Math.hypot(mod(x, 32) - 16, y - 15) < 2.2;  // furos de amarração
    if (hole) return [44, 40, 36, 255, 0.05];
    const w = worley(x, y, 26, 905), crack = w[1] - w[0] < 0.6 && nz(x, y, 909, 16) > 0.45;
    if (crack) return [40, 37, 34, 255, 0.08];
    return [c[0], c[1], c[2], 255, 0.5 + (fbm(x, y, 900) - 0.5) * 0.6 + grain(x, y, 906, 0.04)];
  };
  // musgo crescendo de baixo para cima (mais grosso no pé, em línguas irregulares), com franja úmida escura na borda
  const mossOver = (base, x, y, s, rise) => {
    const g = fbm(x, y, s) * 0.75 + nz(x, y, s + 4, 4) * 0.25 + (y / 63) * rise;
    if (g > 0.72) { const m = mossCol(x, y, s + 5); return [m[0], m[1], m[2], 255, mossH(x, y, s)]; }
    if (g > 0.67) { const c = mixc([base[0], base[1], base[2]], [44, 50, 32], 0.55); return [c[0], c[1], c[2], 255, base[4] * 0.8]; }
    return base;
  };
  const concMusgo = (x, y) => mossOver(concSujo(x, y), x, y, 910, 0.42);
  const gessoSujo = (x, y) => {                                              // reboco creme manchado, descascando e mostrando o concreto
    let c = plaster(x, y, 920, [196, 182, 154]);
    const tide = fbm(x, y, 922) + (y / 63) * 0.28, edge = Math.abs(tide - 0.7) < 0.022;
    if (tide > 0.7) c = mixc(c, [138, 116, 84], 0.55);                                            // infiltração com borda escura
    if (edge) c = shade(c, 0.6);
    c = wallGrime(c, x, y, 923, 0.9);
    const peel = fbm(x, y, 924) + nz(x, y, 925, 6) * 0.25;
    if (peel > 0.8) { const p = plaster(x, y, 926, [122, 118, 110]); return [p[0], p[1], p[2], 255, 0.15]; }   // reboco caído: concreto cinza
    if (peel > 0.78) { const e = shade(c, 0.72); return [e[0], e[1], e[2], 255, 0.8]; }                  // borda levantada da casca
    const mold = sst(0.8, 0.9, nz(x, y, 927, 6) * 0.6 + (y / 63) * 0.5) * (H2(x >> 1, y >> 1, 928) > 0.45 ? 1 : 0);
    if (mold > 0.5) { const m = mixc(c, [40, 48, 30], 0.75); return [m[0], m[1], m[2], 255, 0.55]; }      // pintas de bolor perto do chão
    return [c[0], c[1], c[2], 255, 0.55 + (fbm(x, y, 920) - 0.5) * 0.5 + grain(x, y, 929, 0.04)];
  };
  const tijoloSujo = (x, y) => {                                             // tijolo: arestas comidas, argamassa funda, fuligem, salitre e musgo nas juntas
    const row = y >> 3, off = (row & 1) * 8, lx = (x + off) & 15, ly = y & 7, bxn = Math.floor((x + off) / 16) & 3;
    if (H2(bxn, row, 930) > 0.94) { const g = H2(x >> 1, y >> 1, 939) * 10; return [30 + g, 26 + g, 24 + g, 255, 0.02]; }   // tijolo faltando
    const chip = (lx === 1 || lx === 15 || ly === 1 || ly === 7) && H2(x, y, 936) > 0.55;           // quinas lascadas
    const joint = ly < 1 || lx < 1 || chip;
    const lowMoss = fbm(x, y, 937) + (y / 63) * 0.45;
    if (joint) {
      if (lowMoss > 0.78 && H2(x >> 1, y >> 1, 938) > 0.35) { const m = mossCol(x, y, 938); return [m[0], m[1], m[2], 255, 0.4]; }
      const g = grain(x, y, 935, 20); return [104 + g, 98 + g, 86 + g, 255, 0.1];
    }
    const t = H2(bxn, row, 931), pal = [[122, 62, 46], [138, 74, 52], [108, 56, 44], [146, 88, 60], [96, 52, 42]];
    const b = pal[Math.floor(t * pal.length)], k = grain(x, y, 934, 26) + (fbm(x, y, 940) - 0.5) * 20;
    let c = [b[0] + k, b[1] + k * 0.7, b[2] + k * 0.6];
    c = mixc(c, [32, 28, 26], sst(0.42, 0.8, fbm(x, y, 932) * 0.6 + streakV(x, y, 933) * 0.5) * 0.75);   // fuligem
    c = mixc(c, [188, 180, 164], sst(0.74, 0.86, fbm(x, y, 941)) * 0.6);                          // salitre
    if (lowMoss > 0.92) { const m = mossCol(x, y, 942); c = mixc(c, m, 0.85); }
    return [c[0], c[1], c[2], 255, 0.5 + (t - 0.5) * 0.2];
  };
  // parede pintada: a tinta envelhece em placas que descascam e mostram o reboco creme por baixo (como a barra vermelha da referência)
  const tintaVelha = (base, seed) => (x, y) => {
    const gr = (base[0] + base[1] + base[2]) / 3;
    let c = mixc(base, [gr, gr, gr], 0.25);
    const k = (fbm(x, y, seed) - 0.5) * 24 + grain(x, y, seed + 1, 22);
    c = [c[0] * 0.84 + k, c[1] * 0.84 + k, c[2] * 0.84 + k];
    c = mixc(c, [gr * 1.25, gr * 1.2, gr * 1.1], sst(0.55, 0.85, fbm(x, y, seed + 6)) * 0.3);    // desbotado pelo sol
    c = wallGrime(c, x, y, seed + 2, 0.9);
    const peel = fbm(x, y, seed + 3) * 0.75 + nz(x, y, seed + 4, 5) * 0.25;
    if (peel > 0.6) {                                                                            // tinta caída: reboco (e às vezes ferrugem/tijolo)
      if (nz(x, y, seed + 5, 8) > 0.78) { const r = rustTone(x, y, seed); return [r[0], r[1], r[2], 255, 0.2]; }
      const p = wallGrime(plaster(x, y, seed + 7, [184, 170, 142]), x, y, seed + 2, 0.7); return [p[0], p[1], p[2], 255, 0.2];
    }
    if (peel > 0.585) { const e = shade(c, 0.7); return [e[0], e[1], e[2], 255, 0.85]; }       // lasca de tinta levantada
    return [c[0], c[1], c[2], 255, 0.55];
  };
  const queimado = (x, y) => {
    const n = nz(x, y, 940, 16) * 0.6 + nz(x, y, 941, 6) * 0.4, k = (H2(x, y, 942) - 0.5) * 12;
    let c = [30 + k, 28 + k, 27 + k];
    if (n > 0.62) c = [66 + k, 62 + k, 58 + k];                                                    // cinza de reboco calcinado
    if (n < 0.28) c = [20 + k, 18 + k, 18 + k];
    const w = worley(x, y, 18, 943); if (w[1] - w[0] < 1.4) c = [12, 10, 10];                      // rachaduras de calor
    if (streakV(x, y, 944) > 0.5 && H2(x >> 2, y >> 2, 945) > 0.6) c = [92 + k, 60 + k, 38 + k];  // escorrido marrom de fuligem úmida
    return [c[0], c[1], c[2], 255, 0.4];
  };
  const azulejoSujo = (x, y) => {
    const joint = (x & 15) < 1 || (y & 15) < 1, tx = x >> 4, ty = y >> 4, id = H2(tx, ty, 950);
    const green = sst(0.62, 0.8, fbm(x, y, 953) + (y / 63) * 0.15);
    if (joint) { if (green > 0.4) { const m = mossCol(x, y, 954); return [m[0], m[1], m[2], 255, 0.35]; } return [62, 58, 50, 255, 0.1]; }
    if (id > 0.9) { const p = plaster(x, y, 955, [112, 106, 96]); return [p[0], p[1], p[2], 255, 0.05]; }   // azulejo caído: emboço cinza
    const k = (nz(x, y, 951, 8) - 0.5) * 18 + grain(x, y, 952, 10);
    let c = [192 + k, 194 + k, 186 + k]; c = mixc(c, [150, 132, 92], sst(0.45, 0.85, id) * 0.55);  // esmalte amarelado
    c = wallGrime(c, x, y, 956, 0.8);
    c = mixc(c, [62, 74, 46], green * 0.7);
    if ((x + y * 3 + tx * 7) % 41 === 0) c = [46, 44, 42];                                         // trincas
    const gloss = (mod(x, 16) + mod(y, 16)) < 6 ? 14 : 0;                                          // brilho do esmalte no canto
    return [c[0] + gloss, c[1] + gloss, c[2] + gloss, 255, 0.6];
  };
  // ---------- PISOS RETOMADOS PELA NATUREZA ----------
  // pedra em placas grandes (2×2 por bloco): rachadas, encardidas, com musgo e capim nas juntas e cantos quebrados mostrando terra
  const pisoRuina = (x, y) => {
    const tx = x >> 5, ty = y >> 5, lx = x & 31, ly = y & 31, id = H2(tx, ty, 960), e = Math.min(lx, ly, 31 - lx, 31 - ly);
    const jw = 1 + nz(x, y, 961, 8) * 1.3;                                                       // junta larga e irregular
    const green = fbm(x, y, 962) + (H2(tx, ty, 963) - 0.5) * 0.25;
    if (e < jw) {
      if (green > 0.62) { const m = mossCol(x, y, 964); return [m[0], m[1], m[2], 255, mossH(x, y, 964) * 0.8]; }
      const g = grain(x, y, 965, 16); return [58 + g, 50 + g, 40 + g, 255, 0.05];                 // terra escura na junta
    }
    const brk = id > 0.82 && (lx + ly < 13 + nz(x, y, 966, 6) * 8);                                // canto quebrado
    if (brk) { const g = grain(x, y, 967, 22); return green > 0.6 ? [...mossCol(x, y, 968), 255, 0.45] : [74 + g, 60 + g, 44 + g, 255, 0.02]; }
    const tone = (id - 0.5) * 26, k = tone + (fbm(x, y, 969) - 0.5) * 34 + grain(x, y, 970, 26);
    let c = [134 + k, 126 + k, 112 + k * 0.9];
    c = mixc(c, [78, 68, 54], sst(0.5, 0.75, fbm(x, y, 971)) * 0.6);                             // terra pisada / barro seco
    c = mixc(c, [64, 62, 58], sst(0.62, 0.8, fbm(x, y, 976)) * 0.45);                            // terra pisada / barro seco
    c = mixc(c, [168, 160, 144], sst(0.7, 0.9, fbm(x, y, 975)) * 0.35);                           // pó claro
    if (e < jw + 3 && green > 0.64 && H2(x >> 1, y >> 1, 977) > 0.3) c = mixc(c, mossCol(x, y, 972), 0.85);        // musgo invadindo a borda da placa
    const w = worley(x, y, 21, 973), crack = w[1] - w[0] < 0.8 && H2(tx, ty, 974) > 0.35;
    if (crack) return [40, 36, 30, 255, 0.04];
    return [c[0], c[1], c[2], 255, 0.55 + (id - 0.5) * 0.15];
  };
  // assoalho velho: tábuas acinzentadas pelo tempo, frestas largas, pó, tábua podre/afundada e verde nas frestas
  const tacoVelho = (x, y) => {
    const row = y >> 4, ly = y & 15, cut = mod(x + Math.floor(H2(row, 0, 980) * 64), 64), id = H2(row, cut < 40 ? 0 : 1, 981);
    if (ly < 1.5 || cut < 1) { if (fbm(x, y, 982) > 0.62) { const m = mossCol(x, y, 983); return [m[0], m[1], m[2], 255, 0.3]; } return [22, 18, 14, 255, 0.0]; }
    if (id > 0.86 && ly > 2 && ly < 14 && fbm(x, y, 984) > 0.6) { const g = grain(x, y, 985, 14); return [34 + g, 26 + g, 20 + g, 255, 0.02]; }   // tábua quebrada: buraco escuro
    const gr = Math.sin(x * 0.42 + nzs(x, y, 986, 24, 3) * 9 + row * 3) * 0.5 + 0.5;               // veio da madeira
    const k = (id - 0.5) * 30 + (gr - 0.5) * 22 + grain(x, y, 987, 14);
    let c = [100 + k, 80 + k * 0.85, 60 + k * 0.7];
    c = mixc(c, [118, 112, 100], sst(0.45, 0.8, fbm(x, y, 988)) * 0.5);                           // acinzentado pelo tempo
    c = mixc(c, [150, 142, 124], sst(0.68, 0.9, fbm(x, y, 989)) * 0.4);                           // pó
    if (ly < 3 || ly > 14) c = shade(c, 0.78);                                                     // borda da tábua gasta e funda
    if (gr > 0.93) c = shade(c, 0.75);
    return [c[0], c[1], c[2], 255, 0.5 + (id - 0.5) * 0.25 - (ly < 3 || ly > 14 ? 0.15 : 0)];
  };
  // hera: folhinhas sobrepostas em camadas (as de trás mais escuras), verde-oliva com pontas amareladas pelo sol, galhos à mostra nos vãos
  const heraV = (x, y) => {
    const CELL = 8, N = 64 / CELL, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    let best = -1, out = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let j = 0; j < 3; j++) {
      const gx = mod(cx + dx, N), gy = mod(cy + dy, N), s = 990 + j * 7;
      if (j > 0 && H2(gx, gy, s + 6) < 0.5) continue;                                               // 2ª e 3ª folhas da célula, às vezes
      const depth = H2(gx, gy, s);
      if (depth <= best) continue;
      const px = (cx + dx) * CELL + H2(gx, gy, s + 1) * CELL, py = (cy + dy) * CELL + H2(gx, gy, s + 2) * CELL;
      const ang = Math.PI * 0.5 + (H2(gx, gy, s + 3) - 0.5) * 2.2, R = 5.6 + H2(gx, gy, s + 4) * 3.6;   // folhas pendem para baixo
      const ux = x - px, uy = y - py, a = (ux * Math.cos(ang) + uy * Math.sin(ang)) / R, b = (-ux * Math.sin(ang) + uy * Math.cos(ang)) / R;
      if (a < -0.85 || a > 1) continue;
      const half = (a < 0 ? Math.sqrt(Math.max(0, 1 - (a / 0.85) ** 2)) : 1 - a * a) * (0.8 + 0.2 * Math.cos(Math.atan2(b, a) * 3));   // coração com ponta
      if (Math.abs(b) > half * 0.85) continue;
      best = depth;
      const sun = H2(gx, gy, s + 5), base = sun > 0.86 ? MOSS[3] : sun > 0.5 ? MOSS[2] : sun > 0.06 ? MOSS[1] : [92, 84, 42];   // poucas folhas secas
      const lit = 0.62 + depth * 0.4 + a * 0.14 + (b < 0 ? 0.06 : -0.04), vein = Math.abs(b) < 0.08 && a > -0.5;
      const v = (H2(x, y, s + 8) - 0.5) * 10;
      out = vein ? [base[0] * lit * 0.78 + v, base[1] * lit * 0.78 + v, base[2] * lit * 0.7, 255, 0.35 + depth * 0.5]
        : [base[0] * lit + v, base[1] * lit + v, base[2] * lit + v * 0.5, 255, 0.45 + depth * 0.55 - Math.abs(b) * 0.2];
    }
    if (out) return out;
    for (let i = 0; i < 3; i++) {                                                                  // galhos marrons serpenteando
      const sx = 10 + i * 21 + Math.sin(y * Math.PI / 16 + i * 2.1) * 5;
      if (Math.abs(x - sx) < 1.1) return [66, 52, 36, 255, 0.3];
    }
    return [60, 70, 34, 0, 0.3];
  };
  const T0 = {};
  T0.ferrugem = O(ferrugem, 4, 0.04);
  T0.car_verm = O(paintRust([158, 36, 32], 500, 0.27), 2, 0.02);
  T0.car_azul = O(paintRust([40, 78, 140], 510, 0.25), 2, 0.02);
  T0.car_branco = O(paintRust([200, 198, 188], 520, 0.3), 2, 0.02);
  T0.car_amarelo = O(paintRust([214, 170, 30], 530, 0.27), 2, 0.02);
  T0.car_verde = O(paintRust([70, 86, 58], 540, 0.24), 2, 0.02);
  T0.car_queimado = O(burnt, 3, 0.03);
  T0.pneu = O(pneu, 4, 0.04);
  T0.vidro_trinc = O(vidroTrinc, 1.5, 0.0);
  T0.lanterna = O(lanterna, 2, 0.0);
  T0.metal_poste = O(metalPoste, 2, 0.02);
  T0.lixeira_verde = O(lixeiraVerde, 3, 0.03);
  T0.madeira_podre = O(madeiraPodre, 4, 0.04);
  T0.tapume = O(tapume, 3, 0.03);
  T0.placa_pare = O(placaPare, 1.5, 0.0);
  T0.placa_rua = O(placaRua, 1.5, 0.0);
  T0.placa_perigo = O(placaPerigo, 1.5, 0.0);
  T0.placa_vende = O(placaVende, 1.5, 0.0);
  T0.asfalto_rach = O(asfaltoRach, 4, 0.06);
  T0.calcada_q = O(calcadaQ, 4, 0.05);
  T0.reboco_caido = O(rebocoCaido, 5, 0.07);
  T0.mofo = O(mofo, 3, 0.03);
  T0.entulho = O(entulho, 5, 0.07);
  T0.zebrada = O(zebrada, 1.5, 0.0);
  T0.cone = O(cone, 2, 0.0);
  T0.tela_arame = O(telaArame, 2, 0.0);
  T0.outdoor_rasgado = O(outdoorRasgado, 2, 0.02);
  T0.graf_a = O(grafA, 1, 0.0);
  T0.graf_b = O(grafB, 1, 0.0);
  T0.graf_x = O(grafX, 1, 0.0);
  T0.cartaz = O(cartaz, 1.5, 0.0);
  T0.rachadura = O(rachadura, 1, 0.0);
  T0.umidade = O(umidade, 1, 0.0);
  T0.teia = O(teia, 1, 0.0);
  T0.oleo = O(oleo, 1, 0.0);
  T0.conc_sujo = O(concSujo, 4, 0.05);
  T0.conc_musgo = O(concMusgo, 4, 0.05);
  T0.gesso_sujo = O(gessoSujo, 3, 0.03);
  T0.tijolo_sujo = O(tijoloSujo, 4, 0.06);
  T0.tinta_verm_v = O(tintaVelha([160, 52, 44], 960), 3, 0.03);
  T0.tinta_amar_v = O(tintaVelha([214, 176, 64], 970), 3, 0.03);
  T0.tinta_azul_v = O(tintaVelha([58, 96, 128], 980), 3, 0.03);
  T0.queimado = O(queimado, 3, 0.04);
  T0.azulejo_sujo = O(azulejoSujo, 4, 0.05);
  T0.piso_ruina = O(pisoRuina, 5, 0.06);
  T0.taco_velho = O(tacoVelho, 4.5, 0.05);
  T0.hera_v = O(heraV, 3.5, 0.0);
  return T0;
}
