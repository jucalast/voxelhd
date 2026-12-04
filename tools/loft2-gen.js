'use strict';
/* tools/loft2-gen.js — LOFT INDUSTRIAL (reprodução da imagem de referência): pé-direito duplo de 8 blocos, concreto polido, parede de concreto escuro
   com prateleiras de nogueira e LED, TV grande e rack baixo, janelas altas de esquadria preta, coluna de tijolo cinza com lareira, tijolo vermelho nos
   pilares e peitoris, sofá grafite em L com almofadas e manta, tapete de losangos, mesa de centro de nogueira e aço, lanternas de gaiola em correntes,
   mezanino com guarda-corpo de vidro e escada de aço, cozinha escura com ilha de mármore preto e LED.
   Usado por `node tools/build-mansion-world.js <seed> industrial`.

   COORDENADAS LOCAIS: a = para a direita de quem olha as janelas, b = em direção às janelas, y = altura (0 = laje do piso).
   No mundo: x = b (as janelas ficam a leste, de frente para o sol baixo da manhã), z = a.
   PLANTA (interior a -7..8, b -4..4; paredes em a -8 / 9 e b -5 / 5; pé-direito y 1..7, forro em y 8):
      b=6 (janelas): [tijolo a-7][janela 6 de largura a-6..-1][lareira+coluna de tijolo cinza a0..1][janela 4 de largura a2..5][tijolo a6..7][concreto a8..9]
      parede esquerda (a=-8): rack baixo, TV de 2,4 m, prateleiras de LED do chão ao teto
      sala: tapete a-5..0 × b-4..3, mesa de centro em a-2 (b-1..0), sofá em L (lado longo em a=1, encosto na janela em b=4), pufe na frente
      direita: mezanino (laje em y=4) sobre a 6..9 × b -5..1, escada de aço em a=7 subindo de b=5 a b=2, cozinha escura e ilha sob o mezanino */
const fs = require('fs'), path = require('path');
const MM = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'models.js'), 'utf8') + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (key) => { const d = MM.byKey[key]; if (!d) throw new Error('modelo desconhecido: ' + key); return d; };
// frente do móvel, em termos locais: +b (janela) = +x = 1; -b (câmera) = -x = 3; +a (direita) = +z = 0; -a (esquerda) = -z = 2
const KWIN = 1, KCAM = 3, KR = 0, KL = 2;

const bounds = { U0: -14, U1: 62, V0: -50, V1: 50, YB: -12, YT: 46 };
const FL = 12;
const G = 99, GLASS = 9;

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const setW = (u, v, y, id) => { M.set(K(u, v, y + FL), id); };               // coordenadas do mundo (u = x, v = z)
  const set = (a, b, y, id) => setW(b, a, y, id);                               // coordenadas locais
  const rg = (p, q) => { const o = []; for (let i = Math.min(p, q); i <= Math.max(p, q); i++) o.push(i); return o; };
  const fill = (a0, a1, b0, b1, y0, y1, id) => { for (const a of rg(a0, a1)) for (const b of rg(b0, b1)) for (const y of rg(y0, y1)) set(a, b, y, id); };
  const put = (a, b, y, key, k = 0) => { const d = def(key); if (!d.rot) k = 0; /* peça sem rotação só tem a posição 0 */ set(a, b, y, d.ids[k]); if (d.tall) set(a, b, y + 1, d.top[k]); };
  const doorW = (u, v, y, axis, key) => {
    const d = def(key), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') setW(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else setW(u + c, v, y + r, d.ids[r][c][st]); }
  };
  const BR = C.tijolo_r, BG = C.tijolo_g, CE = C.conc_esc;

  /* ============================ PRÉDIO, PISO, FORRO ============================ */
  // sala: a -7..8 (16), b -4..4 (9), pé-direito y 1..7 (7), forro em y 8; paredes em a -8 / 9 e b -5 / 5
  fill(-8, 9, -11, 5, -FL + 1, -2, G);
  fill(-8, 9, -11, 5, -1, -1, C.cqueim_d);
  fill(-8, 9, -11, 5, 0, 0, G);
  fill(-7, 8, -4, 4, 0, 0, C.conc_pol);                                        // concreto polido
  fill(-8, 9, -5, 5, 8, 8, C.forro_l);                                         // forro de tábuas longas escuras
  for (const a of [-5, 3]) fill(a, a, -4, 4, 7, 7, C.forro_n);                  // vigas grossas de madeira escura (de frente para trás)
  fill(-7, 8, 4, 4, 7, 7, C.forro_n);                                          // viga junto das janelas

  /* ============================ PAREDES ============================ */
  for (const y of rg(1, 7)) {
    for (const b of rg(-5, 5)) { set(-8, b, y, CE); set(9, b, y, CE); }         // esquerda (concreto escuro) e direita
    for (const a of rg(-8, 9)) set(a, -5, y, CE);                               // frente (atrás da câmera)
  }
  // parede das janelas (b = 5)
  for (const y of rg(1, 7)) { set(-7, 5, y, BR); set(6, 5, y, BR); set(7, 5, y, CE); set(8, 5, y, CE); }   // (acima da laje vira tijolo, ver mezanino)   // tijolo atrás da escada, concreto atrás da cozinha
  for (const y of rg(3, 7)) { set(0, 5, y, BG); set(1, 5, y, BG); }             // coluna de tijolo cinza da lareira, até o forro
  set(0, 5, 1, BR); set(1, 5, 1, BR);                                           // base de tijolo vermelho
  put(0, 5, 2, 'lareira_e', KCAM); put(1, 5, 2, 'lareira_d', KCAM);             // boca da lareira elevada
  const win = (a, side) => {                                                   // janela de 5 blocos de altura sobre peitoril de tijolo
    set(a, 5, 1, BR);
    put(a, 5, 2, 'jl_b' + side, 3);
    for (const y of rg(3, 5)) put(a, 5, y, 'jl_m' + side, 3);
    put(a, 5, 6, 'jl_t' + side, 3);
    set(a, 5, 7, CE);                                                          // verga
  };
  [-5, -3, 3].forEach((a) => win(a, ''));
  [-6, -4, -2, 2, 4].forEach((a) => win(a, 'L'));
  win(-1, 'R'); win(5, 'R');

  /* ============================ PORTA DE ENTRADA E CORREDOR ============================ */
  doorW(-5, -1, 1, 'x', 'porta_c');
  fill(-8, 9, -11, -6, 0, 0, C.cqueim_d);
  fill(-8, 9, -11, -6, 5, 5, CE);
  for (const b of rg(-11, -6)) { set(-8, b, 1, GLASS); set(9, b, 1, GLASS); }
  for (const a of rg(-8, 9)) set(a, -11, 1, GLASS);

  /* ============================ PAREDE DA TV (a = -7, frente para +a) ============================ */
  // rack baixo; TV de 2,6 × 1,5 m (0,75 a 2,25 m do chão) centrada em b = 0,5;
  // prateleiras grossas de nogueira com LED: dos lados da TV a 1,3 m e quatro faixas contínuas acima (2,3 / 3,3 / 4,3 / 5,3 m)
  ['rack2_f', 'rack2_n', 'rack2_f', 'rack2_f', 'rack2_f', 'rack2_n', 'rack2_f'].forEach((k, i) => put(-7, -3 + i, 1, k, KR));
  put(-7, 0, 2, 'tv_xl', KR);
  put(-7, -4, 1, 'planta'); put(-7, 4, 1, 'vaso_decor');
  const SIDE = { '-4': 'prat_vaso', '-3': 'prat_livros1', '-2': 'prat_planta', '2': 'prat_planta', '3': 'prat_livros1', '4': 'prat_vaso' };
  for (const b in SIDE) put(-7, +b, 2, SIDE[b], KR);
  const ROW = {
    3: ['prat_livros1', 'prat_livros2', 'prat_led', 'prat_livros1', 'prat_planta', 'prat_livros2', 'prat_livros1', 'prat_vaso', 'prat_livros2'],
    4: ['prat_planta', 'prat_hera', 'prat_livros2', 'prat_led', 'prat_livros1', 'prat_vaso', 'prat_hera', 'prat_livros2', 'prat_planta'],
    5: ['prat_hera', 'prat_livros1', 'prat_vaso', 'prat_livros2', 'prat_hera', 'prat_led', 'prat_livros1', 'prat_planta', 'prat_hera'],
    6: ['prat_planta', 'prat_hera', 'prat_led', 'prat_planta', 'prat_hera', 'prat_vaso', 'prat_planta', 'prat_hera', 'prat_planta']
  };
  for (const y in ROW) ROW[y].forEach((k, i) => put(-7, -4 + i, +y, k, KR));

  /* ============================ SALA ============================ */
  // tapete (a -4..0, b -3..2); peças que ficam em cima dele já trazem o tapete embaixo
  const onRug = new Set(['-2,-1', '-2,0', '-4,-3', '-1,-3', '0,-3']);
  for (const a of rg(-4, 0)) for (const b of rg(-3, 2)) if (!onRug.has(a + ',' + b)) put(a, b, 1, 'tapete_losango');
  put(-2, -1, 1, 'mesa2_a', KR); put(-2, 0, 1, 'mesa2_b', KR);                   // mesa de centro (200 cm ao longo de b)
  put(-4, -3, 1, 'gato_t', KWIN);
  put(-1, -3, 1, 'pufe2_manta_t', KR); put(0, -3, 1, 'pufe2_t', KR);            // pufe na frente
  // sofá em L: lado longo em a = 1 (olhando para a TV), canto junto da janela, encosto de costas para a janela em b = 3
  put(1, 3, 1, 'sofa2_c_a', KL);
  ['sofa2_m', 'sofa2_m', 'sofa2_m_manta', 'sofa2_m', 'sofa2_m_b'].forEach((k, i) => put(1, 2 - i, 1, k, KL));
  put(1, -3, 1, 'sofa2_e', KL);
  put(-3, 3, 1, 'sofa2_d', KCAM); put(-2, 3, 1, 'sofa2_m_b', KCAM); put(-1, 3, 1, 'sofa2_m_a', KCAM); put(0, 3, 1, 'sofa2_m', KCAM);
  put(2, -4, 1, 'mesa_lat2');                                                   // mesa lateral na ponta do sofá
  put(-4, 4, 1, 'planta'); put(2, 4, 1, 'vaso_decor');
  // lanternas de gaiola em correntes longas, na frente da janela esquerda
  put(-3, 2, 4, 'lanterna_g'); for (const y of [5, 6, 7]) put(-3, 2, y, 'corrente');
  put(-1, 1, 5, 'lanterna_g'); for (const y of [6, 7]) put(-1, 1, y, 'corrente');
  for (const [a, b] of [[-6, -2], [-6, 1], [-1, -2], [1, 1], [2, -2], [2, -1], [5, 2]]) put(a, b, 7, 'spot');   // spots embutidos entre as vigas

  /* ============================ MEZANINO, ESCADA E COZINHA ============================ */
  // laje de 40 cm (alto do bloco y=4: embaixo ficam 3,6 m) sobre a 5..8 × b -4..4, cobrindo a ilha; borda da frente com fita de LED embaixo
  for (const a of rg(5, 8)) for (const b of rg(-4, 4)) if (!(a === 5 && b === 4)) put(a, b, 4, a === 5 ? 'laje_mez_led' : 'laje_mez', KL);
  for (const b of rg(-4, 3)) put(5, b, 5, 'guarda_vidro2', KR);                  // guarda-corpo na borda, um montante por bloco
  // escada maciça cinza junto da parede das janelas, subindo da esquerda para a direita (a 2 → 5) até a borda do mezanino
  put(2, 4, 1, 'degrau_s', KL); put(3, 4, 2, 'degrau_z', KL); put(4, 4, 3, 'degrau_z', KL); put(5, 4, 4, 'degrau_z', KL);
  // parede de tijolo vermelho atrás do mezanino (lado direito e fundo, acima da laje)
  for (const y of rg(5, 7)) { for (const b of rg(-4, 5)) set(9, b, y, BR); set(6, 5, y, BR); set(7, 5, y, BR); set(8, 5, y, BR); }
  // cozinha na parede direita (a = 8, frente para -a): coluna de tijolo junto da escada, torre com forno, bancadas pretas, armários altos de nogueira com LED
  for (const y of rg(1, 3)) set(8, 4, y, BR);
  put(8, 3, 1, 'torre_p_b', KL); put(8, 3, 2, 'torre_p_forno', KL);
  put(8, 2, 1, 'baixo_p', KL); put(8, 2, 2, 'cafeteira', KL);
  put(8, 1, 1, 'baixo_p_dec', KL); put(8, 0, 1, 'pia_p', KL); put(8, -1, 1, 'baixo_p', KL); put(8, -2, 1, 'baixo_p', KL);
  put(8, -3, 1, 'geladeira', KL); put(8, -4, 1, 'torre_g', KL);
  for (const b of rg(-2, 2)) put(8, b, 3, 'armario_sup_n', KL);
  put(7, 0, 1, 'tapete2');                                                     // tapetinho da pia
  // ilha de mármore preto sob o mezanino (b -2..1), ponta em cascata do lado da sala, cooktop e tábua de pão; 3 banquetas de nogueira do lado da sala
  put(6, -2, 1, 'ilha_p_fim', KL); put(6, -1, 1, 'ilha_p', KL); put(6, 0, 1, 'ilha_p_cook', KL); put(6, 1, 1, 'ilha_p_dec', KL);
  for (const b of [-2, -1, 0]) put(5, b, 1, 'banqueta3');
  put(6, 0, 3, 'pendente_box', KR); put(6, 1, 3, 'pendente_box', KR);           // pendente retangular pendurado da laje
  // quarto no mezanino: cama escura encostada no tijolo, cômoda de madeira, abajur e planta
  for (const b of [-1, 0]) { put(8, b, 5, 'cama_c_c', KL); put(7, b, 5, 'cama_p_c', KL); }
  put(8, -2, 5, 'criado_n', KL); put(8, -2, 6, 'abajur'); put(8, 1, 5, 'criado_n', KL);
  put(8, -4, 5, 'aparador', KL); put(8, 3, 5, 'planta');

  /* ============================ ENERGIA: 4 INTERRUPTORES E FIAÇÃO EMBUTIDA ============================ */
  // os conduítes têm a mesma aparência dos blocos que substituem; tudo começa ligado (interruptores para cima)
  // 1) SALA (spots e lanternas): forro com conduíte sobre a sala, descendo pela parede da frente até o interruptor ao lado da porta
  for (const a of rg(-7, 4)) for (const b of rg(-5, 4)) set(a, b, 8, C.cond_forro);
  set(5, 2, 8, C.cond_forro);                                                   // spot sobre a borda do mezanino
  for (const y of rg(2, 7)) set(-2, -5, y, C.cond_conc);
  put(-2, -4, 2, 'interruptor', KWIN);
  // 2) PRATELEIRAS (LED da estante e do rack): parede esquerda com conduíte atrás das prateleiras, ligada ao interruptor da parede da frente
  for (const b of rg(-5, 4)) for (const y of rg(1, 6)) set(-8, b, y, C.cond_conc);
  set(-7, -5, 2, C.cond_conc); set(-6, -5, 2, C.cond_conc);
  put(-6, -4, 2, 'interruptor', KWIN);
  // 3) COZINHA (pendente, armários, ilha e LED da borda do mezanino): a borda com LED conduz entre si; laje com conduíte só sobre o pendente até a parede;
  //    armários pela parede direita; ilha pelo piso; interruptor sobre a bancada. Peças em cima do mezanino ficam fora desta rede.
  for (const b of rg(-2, 1)) set(6, b, 0, C.cond_piso);
  set(7, -2, 0, C.cond_piso); set(8, -2, 0, C.cond_piso); set(9, -2, 0, C.cond_conc);
  for (const y of rg(1, 3)) set(9, -2, y, C.cond_conc);
  for (const b of rg(-2, 2)) set(9, b, 3, C.cond_conc);
  for (const [a, b] of [[6, 0], [6, 1], [7, 1], [8, 1]]) put(a, b, 4, 'laje_mez_c');
  set(9, 1, 4, C.cond_conc);
  put(8, -2, 2, 'interruptor', KL);
  // 4) MEZANINO (abajur, arandela e luminária de piso): fiada de tijolo com conduíte na parede do quarto
  for (const b of rg(-2, 3)) set(9, b, 6, C.cond_tijolo);
  set(9, 2, 5, C.cond_tijolo);
  put(8, 1, 6, 'arandela', KL); put(8, 2, 5, 'lum_piso'); put(8, 3, 6, 'interruptor', KL);

  /* ============================ CIDADE (vista pelas janelas, a leste) ============================ */
  const WALLS = [C.g_cinza, C.g_branco, C.g_areia, C.concreto_ap], WINS = [C.g_petro, C.porc_m, C.g_grafite];
  const tower = (u0, u1, v0, v1, h, wi, ni) => {                              // coordenadas do mundo (u = x, v = z)
    const wall = WALLS[wi % WALLS.length], wn = WINS[ni % WINS.length];
    for (const rel of rg(1, h)) for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) {
      if (u !== u0 && u !== u1 && v !== v0 && v !== v1) continue;
      const isWin = rel > 2 && rel % 3 !== 0 && ((u + v) & 1) === 0 && !((u === u0 || u === u1) && (v === v0 || v === v1));
      setW(u, v, -FL + rel, isWin ? wn : wall);
    }
    for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) setW(u, v, -FL + h + 1, C.cqueim_d);
    if (h > 14) {
      const cu = (u0 + u1) >> 1, cv = (v0 + v1) >> 1;
      for (const u of rg(cu - 1, cu + 1)) for (const v of rg(cv - 1, cv + 1)) for (const y of [h + 2, h + 3]) setW(u, v, -FL + y, wall);
      for (const y of rg(h + 4, h + 4 + Math.min(6, h >> 2))) setW(cu, cv, -FL + y, C.g_grafite);
    }
  };
  let s = 11; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let ti = 0;
  for (const [u0r, hmin, hmax] of [[16, 8, 18], [31, 16, 28], [46, 22, 30]]) {
    let v = -48 + Math.floor(rnd() * 5);
    while (v < 44) {
      const w = 9 + Math.floor(rnd() * 6), d = 9 + Math.floor(rnd() * 5), h = hmin + Math.floor(rnd() * (hmax - hmin + 1));
      // o sol baixo da manhã vem de x+ e um pouco de z+ (v ≈ 0,32·u): prédios nessa faixa ficam baixos para a luz entrar pelas janelas
      const sunV0 = 0.32 * u0r - 9, sunV1 = 0.32 * (u0r + d) + 9, inSun = v + w - 1 >= sunV0 && v <= sunV1;
      const hh = inSun ? Math.min(h, 6) : h;
      if (!(u0r < 20 && v + w > -4 && v < 6)) tower(u0r, Math.min(61, u0r + d - 1), v, v + w - 1, hh, ti++, Math.floor(rnd() * 3));   // eixo da vista livre na 1ª fileira
      v += w + 4 + Math.floor(rnd() * 5);
    }
  }
  for (const [u0, u1] of [[8, 11], [27, 29], [42, 44]]) for (const u of rg(u0, u1)) for (const v of rg(-50, 50)) setW(u, v, -FL, C.cqueim_d);   // ruas
  return M;
}

function decode(M) {
  const out = [];
  for (const [k, id] of M) {
    const y = (k % 64) - 16, t = (k - (k % 64)) / 64, v = (t % 128) - 64, u = (t - (t % 128)) / 128 - 64;
    out.push([u, v, y, id]);
  }
  return out;
}
// câmera da imagem: na frente da sala, um pouco à esquerda do centro, olhando para as janelas (+x)
const spawn = { du: -3.5, dv: -3.4, dy: FL + 1.01, yaw: -Math.PI / 2 - 0.38, pitch: 0.02 };
const kit = [['lanterna_g', 8], ['corrente', 32], ['prat_livros1', 16], ['prat_led', 16], ['prat_hera', 8], ['c:conc_pol', 64], ['c:conc_esc', 64], ['c:tijolo_g', 64], ['c:tijolo_r', 64],
  ['jl_mL', 16], ['jl_m', 16], ['sofa2_m', 8], ['sofa2_c', 2], ['sofa2_e', 2], ['tapete_losango', 32], ['mesa2_a', 2], ['mesa2_b', 2], ['tv_xl', 2], ['rack2_f', 8], ['lareira_e', 2], ['lareira_d', 2],
  ['degrau_aco', 16], ['cabo', 16], ['guarda_vidro', 16], ['ilha_p', 8], ['banqueta3', 8], ['pendente_box', 4], ['laje_mez', 32], ['guarda_vidro2', 16], ['degrau_z', 8], ['armario_sup_n', 8], ['baixo_p', 8], ['cafeteira', 2], ['interruptor', 8], ['fio', 64], ['bateria', 2], ['c:cond_conc', 32], ['gato_t', 2], ['mesa_lat2', 2], ['spot', 16], ['c:forro_c', 64], ['c:forro_n', 32]];
module.exports = { build, decode, bounds, MM, spawn, kit, timeA: 0.131, name: 'Loft Industrial', id: 'w_loft_industrial_v6', file: 'loft-industrial-v6.json' };
