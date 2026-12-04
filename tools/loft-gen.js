'use strict';
/* tools/loft-gen.js — LOFT DE TIJOLOS: tijolo aparente, forro e vigas de madeira, lanternas penduradas, tapete persa, sofá e cama de veludo verde,
   gato, estantes com plantas e a cidade ao pôr do sol pelas janelas. FERRAMENTA de build; usado por `node tools/build-mansion-world.js 2024 loft`.
   Coordenadas: u = leste(+), v = profundidade (janelas em +v, corredor em -v), y = altura (0 = laje do piso).

   PLANTA (interior u -8..11, v -4..4; paredes em u -9 / 12 e v -5 / 5):
      v=-5 ── porta de entrada (u -1..0) ── corredor do prédio
      [ QUARTO (u -8..-3)  | HALL (u -1..3, v -4..-2)  | COZINHA (u 7..11, v -4..-1) com ilha          ]
      [   cama, mesa de PC | BANHEIRO (u -1..3, v 0..4)| SALA (TV + estantes, tapete, sofá verde)     ]
      v=5 ── janelas altas: quarto (u -7..-4), banheiro (u 0..2), sala (u 5..7 e 9..11) */
const fs = require('fs'), path = require('path');
const MM = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'models.js'), 'utf8') + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (key) => { const d = MM.byKey[key]; if (!d) throw new Error('modelo desconhecido: ' + key); return d; };
const KS = 0, KE = 1, KN = 2, KW = 3;                  // direção da FRENTE do móvel: +v, +u, -v, -u

const bounds = { U0: -56, U1: 56, V0: -18, V1: 60, YB: -12, YT: 40 };
const FL = 12;                                         // piso do apartamento 12 blocos acima do chão: vista por cima da cidade
const W = 98, G = 99, GLASS = 9;

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const set = (u, v, y, id) => { M.set(K(u, v, y + FL), id); };
  const rg = (a, b) => { const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(i); return o; };
  const fill = (u0, u1, v0, v1, y0, y1, id) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) for (const y of rg(y0, y1)) set(u, v, y, id); };
  const put = (u, v, y, key, k = 0) => { const d = def(key); if (!d.rot) k = 0; /* peça sem rotação só tem a posição 0 */ set(u, v, y, d.ids[k]); if (d.tall) set(u, v, y + 1, d.top[k]); };
  const door = (u, v, y, axis, key) => {
    const d = def(key), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') set(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else set(u + c, v, y + r, d.ids[r][c][st]); }
  };
  const BR = C.tijolo_r, WOOD = C.piso_t;

  /* ============================ PRÉDIO ============================ */
  fill(-9, 12, -12, 5, -FL + 1, -2, G);
  fill(-9, 12, -12, 5, -1, -1, C.cqueim_d);
  fill(-9, 12, -12, 5, 0, 0, G);
  // forro de madeira clara com vigas escuras a cada 4 colunas; cobertura do corredor
  for (const u of rg(-9, 12)) for (const v of rg(-12, 5)) set(u, v, 5, u % 4 === 0 ? C.forro_n : C.forro_c);

  /* ============================ PISOS ============================ */
  fill(-8, -3, -4, 4, 0, 0, WOOD);                                 // quarto
  fill(-1, 3, -4, -2, 0, 0, C.travertino);                         // hall
  fill(-1, 3, 0, 4, 0, 0, C.porc_g);                               // banheiro
  fill(5, 11, -4, 4, 0, 0, WOOD);                                  // sala e cozinha
  fill(-9, 12, -12, -6, 0, 0, C.cqueim_d);                         // corredor do prédio
  fill(-8, -3, -4, -4, 0, 0, WOOD);

  /* ============================ PAREDES (tijolo aparente) ============================ */
  for (const y of rg(1, 4)) {
    for (const u of rg(-9, 12)) { set(u, -5, y, BR); set(u, 5, y, BR); }                  // fundos e fachada
    for (const v of rg(-5, 5)) { set(-9, v, y, BR); set(12, v, y, BR); }                  // laterais
    for (const v of rg(-5, 5)) set(-2, v, y, C.g_areia);                                  // quarto | hall e banheiro (reboco bege, como na foto)
    for (const u of rg(-1, 3)) set(u, -1, y, C.azulejo);                                  // banheiro | hall
    for (const v of rg(-1, 5)) set(4, v, y, BR);                                          // banheiro | sala (parede da TV)
  }
  // revestimento azul do banheiro (por dentro das paredes), com passagem livre junto da porta
  for (const y of rg(1, 4)) {
    for (const v of rg(0, 4)) set(3, v, y, C.azulejo);
    for (const v of [0, 3, 4]) set(-1, v, y, C.azulejo);
  }
  for (const v of [1, 2]) set(-1, v, 4, C.azulejo);

  /* ============================ JANELAS (esquadria escura, vão fundo no tijolo) ============================ */
  const win = (u, v, y, k) => set(u, v, y, def('janela').ids[k]);
  for (const u of rg(-7, -4)) for (const y of rg(2, 4)) win(u, 5, y, 0);                  // quarto
  for (const u of rg(0, 2)) for (const y of rg(2, 3)) win(u, 5, y, 0);                    // banheiro (sobre a banheira)
  for (const u of [5, 6, 7, 9, 10, 11]) for (const y of rg(2, 4)) win(u, 5, y, 0);        // sala: duas janelas com pilar de tijolo no meio
  for (const v of rg(-3, -2)) for (const y of rg(2, 4)) win(-9, v, y, 1);                 // quarto: janela a oeste (entra o sol baixo)

  /* ============================ PORTAS ============================ */
  door(-1, -5, 1, 'z', 'porta_c');                                 // entrada
  door(-2, -3, 1, 'x', 'porta_c');                                 // quarto -> hall
  door(-2, 1, 1, 'x', 'porta_c');                                  // quarto -> banheiro (aberta na foto)
  for (const v of rg(-4, -2)) for (const y of rg(1, 4)) set(4, v, y, 0);   // hall abre para a sala (sem parede)
  set(4, -4, 4, BR); set(4, -3, 4, BR); set(4, -2, 4, BR);

  /* ============================ QUARTO (u -8..-3, v -4..4) ============================ */
  for (const v of [0, 1]) { put(-8, v, 1, 'cama_c_v', KE); put(-7, v, 1, 'cama_p_v', KE); }   // cama king verde, cabeceira no tijolo
  put(-8, -1, 1, 'criado_n', KE); put(-8, 2, 1, 'criado_n', KE);
  put(-8, 2, 2, 'lanterna_c');                                     // lanterna acesa no criado-mudo
  put(-8, 0, 3, 'prateleira', KE); put(-8, 1, 3, 'prateleira', KE);
  for (const y of rg(1, 3)) { put(-8, 3, y, 'estante', KE); put(-8, 4, y, 'estante', KE); }   // estante de 3 m com livros
  put(-8, 3, 4, 'hera'); put(-8, 4, 4, 'planta');
  put(-3, 3, 1, 'mesa_u_n'); put(-3, 4, 1, 'mesa_u_n'); put(-3, 4, 2, 'computador', KW);       // mesa com computador
  put(-4, 4, 1, 'cadeira_madeira', KE);
  put(-3, -4, 1, 'planta'); put(-8, -4, 1, 'vaso_decor');
  put(-6, -4, 2, 'quadro1', KS);
  for (const j of rg(0, 2)) for (const i of rg(0, 2)) put(-6 + i, 0 + j, 1, 'tapete_p' + i + j);   // tapete persa 3×3 (centro em -5,1)
  put(-4, 3, 1, 'gato', KE);                                       // gato na beira do tapete
  put(-6, 4, 3, 'lanterna_p'); put(-4, 4, 3, 'lanterna_p'); put(-5, -2, 3, 'lanterna_p');

  /* ============================ HALL (u -1..3, v -4..-2) ============================ */
  put(2, -4, 1, 'aparador', KS); put(3, -4, 1, 'aparador', KS);
  put(2, -4, 3, 'quadro3', KS); put(3, -4, 3, 'espelho', KS);
  put(1, -4, 1, 'planta'); put(3, -2, 1, 'vaso_decor');
  put(1, -3, 3, 'lanterna_p');

  /* ============================ BANHEIRO (u 0..2, v 0..4 livres) ============================ */
  put(0, 4, 1, 'banheira_e', KS); put(1, 4, 1, 'banheira_d', KS);
  put(2, 2, 1, 'vaso', KW);
  put(1, 0, 1, 'pia_c', KS); put(1, 0, 2, 'torneira', KS); put(1, 0, 3, 'espelho_banheiro', KS);
  put(0, 0, 1, 'planta'); put(2, 4, 1, 'vaso_decor'); put(1, 2, 1, 'tapete1');
  put(2, 3, 3, 'prateleira', KW); put(2, 1, 3, 'prateleira', KW);
  put(1, 2, 3, 'lanterna_p');

  /* ============================ SALA (u 5..11, v 0..4) ============================ */
  for (const y of rg(1, 3)) { put(5, 0, y, 'estante', KE); put(5, 4, y, 'estante', KE); }      // estantes de 3 m dos dois lados da TV
  for (const v of [1, 2, 3]) put(5, v, 1, 'rack_n', KE);
  put(5, 2, 2, 'tvw_l', KE); put(5, 1, 3, 'prateleira', KE); put(5, 3, 3, 'prateleira', KE);
  put(5, 0, 4, 'hera'); put(5, 4, 4, 'hera');
  put(11, 1, 1, 'sofa_d_verde', KW); put(11, 2, 1, 'sofa_m_verde', KW); put(11, 3, 1, 'sofa_m_verde', KW); put(11, 4, 1, 'sofa_e_verde', KW);   // sofá verde de 4 módulos
  put(8, 2, 1, 'centro_m_t');
  for (const j of rg(0, 2)) for (const i of rg(0, 2)) if (!(i === 1 && j === 1)) put(7 + i, 1 + j, 1, 'tapete_p' + i + j);   // tapete persa 3×3 com a mesa no centro
  put(6, 3, 1, 'gato', KE);
  put(11, 0, 1, 'mesa_lateral'); put(7, 4, 1, 'planta'); put(10, 4, 1, 'planta'); put(9, 4, 1, 'vaso_decor'); put(6, 4, 1, 'vaso_decor');
  put(6, 3, 3, 'lanterna_p'); put(9, 3, 3, 'lanterna_p'); put(11, 4, 3, 'lanterna_p');
  put(11, 2, 3, 'quadro2', KW);

  /* ============================ COZINHA (balcão no fundo, v=-4; ilha em v=-2) ============================ */
  put(11, -4, 1, 'geladeira', KS); put(10, -4, 1, 'baixo_c', KS); put(9, -4, 1, 'fogao', KS); put(8, -4, 1, 'pia_c', KS); put(7, -4, 1, 'gaveta_c', KS);
  put(8, -4, 2, 'torneira', KS); put(9, -4, 2, 'coifa', KS); put(9, -4, 3, 'duto'); put(9, -4, 4, 'duto');
  for (const u of [7, 8, 10]) { put(u, -4, 2, 'aereo_c', KS); put(u, -4, 3, 'aereot_c', KS); }
  for (const u of [8, 9, 10]) put(u, -2, 1, 'baixo_c', KS);       // ilha de madeira
  put(8, -1, 1, 'banqueta'); put(10, -1, 1, 'banqueta');
  put(9, -2, 3, 'lanterna_p');

  /* ============================ CORREDOR DO PRÉDIO ============================ */
  for (const v of rg(-12, -6)) { set(-9, v, 1, GLASS); set(12, v, 1, GLASS); }
  for (const u of rg(-9, 12)) set(u, -12, 1, GLASS);
  put(-1, -7, 1, 'planta'); put(2, -7, 1, 'vaso_decor');

  /* ============================ CIDADE (prédios claros com janelas, vistos pelas janelas) ============================ */
  const WALLS = [C.g_cinza, C.g_branco, C.g_areia, C.concreto_ap], WINS = [C.g_petro, C.porc_m, C.g_grafite];
  const tower = (u0, u1, v0, v1, h, wi, ni) => {
    const wall = WALLS[wi % WALLS.length], wn = WINS[ni % WINS.length];
    for (const rel of rg(1, h)) for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) {
      if (u !== u0 && u !== u1 && v !== v0 && v !== v1) continue;                 // só a casca: o interior nunca é visto
      const isWin = rel > 2 && rel % 3 !== 0 && ((u + v) & 1) === 0 && !((u === u0 || u === u1) && (v === v0 || v === v1));
      set(u, v, -FL + rel, isWin ? wn : wall);
    }
    fill(u0, u1, v0, v1, -FL + h + 1, -FL + h + 1, C.cqueim_d);                   // laje do teto
    if (h > 14) {                                                                  // casa de máquinas e antena
      const cu = (u0 + u1) >> 1, cv = (v0 + v1) >> 1;
      fill(cu - 1, cu + 1, cv - 1, cv + 1, -FL + h + 2, -FL + h + 3, wall);
      for (const y of rg(h + 4, h + 4 + Math.min(6, (h >> 2)))) set(cu, cv, -FL + y, C.g_grafite);
    }
  };
  let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const rowDef = [[16, 8, 17], [30, 18, 30], [48, 22, 32]];                       // [v inicial, altura mínima, máxima]
  let ti = 0;
  for (const [v0r, hmin, hmax] of rowDef) {
    let u = -52 + Math.floor(rnd() * 5);
    while (u < 50) {
      const w = 9 + Math.floor(rnd() * 6), d = 9 + Math.floor(rnd() * 5), h = hmin + Math.floor(rnd() * (hmax - hmin + 1));
      if (!(Math.abs(u + w / 2) < 5 && v0r < 20)) tower(u, u + w - 1, v0r, v0r + d - 1, h, ti++, Math.floor(rnd() * 3));   // deixa livre o eixo da vista na 1ª fileira
      u += w + 4 + Math.floor(rnd() * 5);
    }
  }
  // ruas entre as fileiras
  fill(-56, 56, 25, 28, -FL, -FL, C.cqueim_d); fill(-56, 56, 43, 46, -FL, -FL, C.cqueim_d); fill(-56, 56, 6, 9, -FL, -FL, C.cqueim_d);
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
const spawn = { du: 7, dv: 0.5, dy: FL + 1.01, yaw: Math.PI, pitch: 0.04 };
const kit = [['lanterna_p', 8], ['lanterna_c', 4], ['lanterna_m', 4], ['c:tijolo_r', 64], ['c:forro_c', 64], ['c:forro_n', 32], ['c:azulejo', 64], ['c:piso_t', 64], ['c:g_areia', 64],
  ['tapete_p00', 2], ['tapete_p10', 2], ['tapete_p20', 2], ['tapete_p01', 2], ['tapete_p11', 2], ['tapete_p21', 2], ['tapete_p02', 2], ['tapete_p12', 2], ['tapete_p22', 2],
  ['gato', 2], ['computador', 2], ['hera', 8], ['planta', 8], ['estante', 8], ['cama_c_v', 2], ['cama_p_v', 2], ['sofa_m_verde', 8], ['criado_n', 4], ['mesa_u_n', 4],
  ['cadeira_madeira', 4], ['prateleira', 8], ['janela', 16], ['vaso_decor', 4], ['quadro1', 4], ['rack_n', 4], ['tvw_l', 2]];
module.exports = { build, decode, bounds, MM, spawn, kit, timeA: 3.01, name: 'Loft de Tijolos', id: 'w_loft_tijolos_v2', file: 'loft-de-tijolos-v2.json' };
