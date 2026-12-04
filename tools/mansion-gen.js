'use strict';
/* tools/mansion-gen.js — projeto da mansão MODERNA (FERRAMENTA de build; NÃO faz parte do jogo).
   Usado por build-mansion-world.js, que grava o resultado como um mundo salvo (worlds/mansao.json).
   Coordenadas locais: u = leste(+)/oeste(-), v = profundidade (frente/portão = +v), y = altura (0 = chão do terreno).
   Tudo é desenhado num mapa esparso {u,v,y -> id}; id 0 = ar explícito (escavações do porão).
   Volumes: térreo 45×23 (sala, jantar, cozinha, escritório, banheiro, despensa, hall), andar de cima em balanço sobre o terraço
   (2 quartos, corredor, biblioteca/lounge), porão (cinema, adega, COFRE), terraço com deck, piscina nos fundos, jardim com muro e portão. */

const fs = require('fs'), path = require('path');
const MM = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'models.js'), 'utf8') + '\nreturn makeModels();')();   // blocos 3D do jogo (js/models.js)
const C = MM.cubes;                                   // revestimentos: C.porc_b, C.vin_o, C.cqueim, C.g_branco...
const def = (key) => { const d = MM.byKey[key]; if (!d) throw new Error('modelo desconhecido: ' + key); return d; };
// rotação k = direção da FRENTE do móvel: 0 = +v (fundos->frente), 1 = +u (leste), 2 = -v, 3 = -u (oeste)
const KS = 0, KE = 1, KN = 2, KW = 3;

const bounds = { U0: -34, U1: 34, V0: -28, V1: 30, YB: -8, YT: 12 };

// ids do jogo
const W = 98, G = 99, WOOD = 40, GLASS = 9, PLANKS = 7, MARBLE = 33, LANTERN = 29, SHELF = 17, CARPET = 36, WOOL_R = 26, WOOL_Y = 27, WOOL_W = 28;
const FURN = 19, BENCH = 18, IRON = 38, GOLD = 37, DIAM = 39, WATER = 10, LEAVES = 6, LOG = 5, COLUMN = 34, CAMP = 30, ROSE = 12, DAND = 13, GRASS_T = 11;
const MST = (f) => 62 + f, MSLAB = 60;             // mármore: escada (f: 0 +x, 1 -x, 2 +z, 3 -z = lado alto) e laje
const CHAIR = (f) => 68 + f, WSLAB = 66, WSLAB_T = 67;   // mogno
const SOFA = (f) => 80 + f;                         // ardósia (tecido azul-acinzentado)
const PSLAB = 42;                                   // laje de tábuas

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const set = (u, v, y, id) => { M.set(K(u, v, y), id); };
  const rg = (a, b) => { const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(i); return o; };
  const fill = (u0, u1, v0, v1, y0, y1, id) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) for (const y of rg(y0, y1)) set(u, v, y, id); };
  // porta de 2 blocos: eixo 'z' = parede com normal z (frente/fundos), 'x' = parede com normal x
  const put = (u, v, y, key, k = 0) => { const d = def(key); set(u, v, y, d.ids[k]); if (d.tall) set(u, v, y + 1, d.top[k]); };   // móvel (alto = 2 blocos)
  const putRow = (u0, u1, v0, v1, y, key, k = 0) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) put(u, v, y, key, k); };
  const door = (u, v, y, axis, key) => {                                  // porta dupla 2×3
    const d = def(key || 'porta_w'), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') set(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else set(u + c, v, y + r, d.ids[r][c][st]); }
  };
  const tree = (u, v, h) => {
    for (let y = 1; y <= h; y++) set(u, v, y, LOG);
    for (let y = h - 1; y <= h + 2; y++) { const r = y >= h + 2 ? 1 : 2; for (let du = -r; du <= r; du++) for (let dv = -r; dv <= r; dv++) { if (Math.abs(du) === r && Math.abs(dv) === r && y !== h) continue; if (!(du === 0 && dv === 0 && y < h + 1)) set(u + du, v + dv, y, LEAVES); } }
  };

  /* ============================ PORÃO (y -6..-1) ============================ */
  fill(-22, 22, -10, 12, -6, 0, G);                              // casca (o teto do porão é o piso do térreo, y = 0)
  fill(-21, 21, -9, 11, -5, -1, 0);                             // escava o interior
  fill(-21, 21, -9, 11, -6, -6, G);                             // piso
  // cinema (oeste/frente): tela, carpete, poltronas em dois níveis, bar
  fill(-20, -3, 1, 10, -6, -6, CARPET);
  fill(-21, -21, 3, 8, -5, -2, G);                              // tela
  fill(-21, -21, 4, 7, -4, -3, 35);                             // (painel escuro em ardósia dentro da tela)
  for (const v of rg(4, 7)) put(-20, v, -4, 'tvw_l', KE);       // telão ligado (emissivo)
  for (const v of rg(3, 8)) { put(-14, v, -5, 'poltrona_preto', KW); set(-11, v, -5, W); set(-12, v, -5, W); set(-10, v, -5, W); put(-11, v, -4, 'poltrona_preto', KW); }
  fill(-3, -3, 2, 9, -5, -5, G); putRow(-4, -4, 2, 9, -5, 'baixo_g', KE);   // bar (balcão grafite com tampo de granito)
  for (const v of [3, 5, 7]) put(-2, v, -5, 'banqueta');          // bancos do bar
  for (const [u, v] of [[-16, 2], [-16, 10], [-8, 2], [-8, 10]]) set(u, v, -1, LANTERN);
  // adega (oeste/fundos)
  fill(-21, -12, -9, -9, -5, -3, SHELF); fill(-21, -21, -8, -3, -5, -3, SHELF);
  putRow(-17, -15, -6, -5, -5, 'mesa_m_n');   // mesa de degustação
  put(-14, -5, -5, 'cadeira_madeira', KE); put(-18, -4, -5, 'cadeira_madeira', KS); put(-18, -7, -5, 'cadeira_madeira', KS);
  fill(-12, -12, -9, -2, -5, -1, W);                            // parede da adega
  door(-12, -3, -5, 'x', 'porta_c');
  for (const [u, v] of [[-18, -3], [-14, -7]]) set(u, v, -1, LANTERN);
  // sala de jogos (centro/fundos): mesa e puffs
  fill(-8, -4, -6, -5, -5, -5, MARBLE); fill(-8, -4, -6, -5, -4, -4, MSLAB);
  for (const u of [-7, -5]) { put(u, -8, -5, 'poltrona_cinza', KS); put(u, -3, -5, 'poltrona_cinza', KN); }
  fill(-10, 4, -9, -9, -5, -2, G);                               // painel de fundo
  for (const u of [-6, 0, 6]) set(u, -3, -1, LANTERN);
  fill(-10, -10, -9, -2, -5, -1, W);                            // divisória da sala de jogos / adega
  set(-10, -4, -5, 0); set(-10, -4, -4, 0); set(-10, -3, -5, 0); set(-10, -3, -4, 0);
  // escada para o porão (despensa): desce para +u
  fill(12, 17, -7, -5, 0, 0, 0);
  for (let i = 0; i <= 5; i++) { const u = 12 + i; for (const v of rg(-7, -5)) { set(u, v, -i, MST(1)); for (let y = -5; y < -i; y++) set(u, v, y, MARBLE); } }
  // COFRE (leste/frente): casca de blocos de ferro, porta de madeira reforçada, ouro e diamantes
  fill(13, 22, 2, 11, -6, -1, IRON); fill(14, 21, 3, 10, -5, -1, 0);
  fill(14, 21, 3, 10, -6, -6, G); fill(15, 20, 4, 9, -6, -6, CARPET);
  door(17, 2, -5, 'z', 'porta_c'); set(16, 2, -5, G); set(19, 2, -5, G); set(16, 2, -4, G); set(19, 2, -4, G); set(16, 2, -3, G); set(19, 2, -3, G);
  for (const u of rg(15, 20)) { set(u, 10, -5, [GOLD, DIAM, IRON][u % 3]); set(u, 10, -4, [DIAM, GOLD, GOLD][u % 3]); }
  fill(15, 20, 10, 10, -3, -3, 0);
  set(14, 10, -5, GOLD); set(21, 10, -5, GOLD); set(14, 9, -5, DIAM); set(21, 9, -5, DIAM);
  fill(17, 18, 6, 7, -5, -5, MSLAB);                             // pedestal central
  set(17, 6, -4, LANTERN); set(18, 7, -4, LANTERN);
  for (const [u, v] of [[15, 4], [20, 4], [15, 8], [20, 8]]) set(u, v, -1, LANTERN);
  // corredor ligando a escada ao cofre e ao cinema
  fill(-1, 10, 2, 2, -5, -1, 0);

  /* ============================ TÉRREO (y 0..5) ============================ */
  fill(-22, 22, -10, 12, 0, 0, G);                               // laje do piso (grafite por baixo)
  fill(-21, 21, 0, 11, 0, 0, C.vin_o);                          // sala/jantar: piso vinílico carvalho
  fill(12, 21, 0, 11, 0, 0, C.porc_g);                          // cozinha: porcelanato cinza
  fill(-1, 1, 0, 11, 0, 0, C.porc_c);                           // faixa de entrada: Carrara
  fill(-21, 21, -9, -2, 0, 0, C.porc_b);                          // zona dos fundos: porcelanato branco
  fill(-21, -12, -9, -2, 0, 0, C.vin_n);                         // escritório: vinílico nogueira
  fill(-10, -4, -9, -2, 0, 0, C.porc_m);                         // banheiro: Marquina
  fill(-22, 22, -10, 12, 5, 5, W);                               // teto (e piso do andar de cima)
  fill(-21, 21, -9, 11, 5, 5, C.g_branco);                       // forro de gesso liso
  // paredes externas
  for (const u of rg(-22, 22)) for (const y of rg(1, 4)) { set(u, 12, y, W); set(u, -10, y, W); }
  for (const v of rg(-10, 12)) for (const y of rg(1, 4)) { set(-22, v, y, W); set(22, v, y, W); }
  const PIL = [-22, -14, -7, 7, 14, 22];
  for (const u of rg(-21, 21)) for (const y of rg(1, 4)) {       // fachada e fundos: vidro de piso a teto
    if (PIL.includes(u)) continue;
    set(u, 12, y, GLASS); set(u, -10, y, GLASS);
  }
  for (const u of PIL) for (const y of rg(1, 4)) { set(u, 12, y, G); set(u, -10, y, G); }
  for (const v of rg(-10, 12)) for (const y of rg(1, 4)) { if (v === -10 || v === 12) { set(-22, v, y, G); set(22, v, y, G); } }
  for (const [u0, u1] of [[-22, -22], [22, 22]]) for (const v of rg(3, 9)) for (const y of rg(2, 4)) set(u0, v, y, GLASS);   // janelas laterais da sala/cozinha
  for (const [u0] of [[-22], [22]]) for (const v of rg(-7, -4)) for (const y of rg(2, 3)) set(u0, v, y, GLASS);
  for (const u0 of [-22, 22]) for (const v of rg(-3, 1)) for (const y of rg(1, 4)) set(u0, v, y, C.ripado_o);                     // painel ripado
  for (const v of rg(3, 8)) for (const y of rg(1, 4)) set(-22, v, y, C.ripado_n);                                                    // parede da TV: ripado nogueira
  for (const v of rg(1, 9)) { set(22, v, 1, C.porc_c); set(22, v, 2, C.porc_c); set(22, v, 3, C.g_branco); set(22, v, 4, C.g_branco); }   // fundo da cozinha: porcelanato atrás da bancada
  // entrada principal e porta dos fundos (par de portas + bandeira de vidro)
  for (const vv of [12, -10]) { for (const y of rg(1, 4)) { set(-1, vv, y, G); set(2, vv, y, G); } for (const u of [0, 1]) set(u, vv, 4, GLASS); door(0, vv, 1, 'z', 'porta_g'); }
  // divisórias internas
  for (const u of rg(-21, 21)) for (const y of rg(1, 4)) set(u, -1, y, u <= -12 ? C.cqueim : u >= 10 ? C.tijolo_b : C.g_branco);
  door(-17, -1, 1, 'z', 'porta_c'); door(-7, -1, 1, 'z', 'porta_w'); door(14, -1, 1, 'z', 'porta_w');
  for (const y of rg(1, 4)) for (const u of rg(0, 8)) set(u, -1, y, 0);                   // arco do hall
  for (const y of rg(3, 4)) for (const u of rg(0, 8)) set(u, -1, y, C.g_branco);              // verga do arco
  for (const v of rg(-9, -2)) for (const y of rg(1, 4)) { set(-11, v, y, C.porc_c); set(-3, v, y, C.porc_c); set(10, v, y, C.g_branco); }
  for (const u of [-11, -3, 10]) { /* sem portas: acesso pelo v=-1 */ }

  // ---- sala de estar ----
  putRow(-21, -21, 3, 8, 1, 'rack_n', KE);                                  // rack baixo sob a TV
  for (const v of [5, 6]) put(-21, v, 2, 'tvw_l', KE);                      // tela grande na parede ripada
  put(-21, 3, 3, 'prateleira', KE); put(-21, 8, 3, 'prateleira', KE); put(-21, 2, 1, 'planta'); put(-21, 9, 1, 'planta');
  put(-7, 3, 1, 'sofa_d_cinza', KW); putRow(-7, -7, 4, 7, 1, 'sofa_m_cinza', KW); put(-7, 8, 1, 'sofa_e_cinza', KW);   // sofá de frente para a TV
  put(-11, 2, 1, 'poltrona_azul', KS); put(-11, 9, 1, 'poltrona_azul', KN);
  put(-10, 5, 1, 'centro_m_t'); put(-10, 6, 1, 'centro_m_t');
  for (const u of rg(-12, -9)) for (const v of rg(3, 8)) if (!(u === -10 && (v === 5 || v === 6))) put(u, v, 1, 'tapete2');
  put(-6, 2, 1, 'lum_piso'); put(-6, 9, 1, 'lum_piso');
  putRow(-21, -18, 0, 0, 1, 'estante', KS); putRow(-21, -18, 0, 0, 2, 'estante', KS);
  set(-21, 10, 1, ROSE); set(-21, 11, 1, DAND); set(-2, 11, 1, ROSE); set(-2, 0, 1, DAND);
  for (const [u, v] of [[-16, 3], [-16, 9], [-8, 3], [-8, 9], [-3, 6]]) set(u, v, 4, LANTERN);
  // ---- jantar ----
  for (const u of rg(4, 9)) for (const v of rg(5, 7)) put(u, v, 1, 'mesa_m_c');
  put(4, 5, 1, 'mesa_c_c', 0); put(4, 7, 1, 'mesa_c_c', 1); put(9, 7, 1, 'mesa_c_c', 2); put(9, 5, 1, 'mesa_c_c', 3);          // pés só nos cantos
  for (const u of [5, 7, 9]) { put(u, 4, 1, 'cadeira_cinza', KS); put(u, 8, 1, 'cadeira_cinza', KN); }
  put(3, 6, 1, 'cadeira_cinza', KE); put(10, 6, 1, 'cadeira_cinza', KW);
  for (const u of [5, 8]) put(u, 6, 3, 'pendente');                                          // pendentes sobre a mesa (2 blocos)
  putRow(2, 11, 0, 0, 1, 'rack_c', KS);                                                      // aparador
  put(4, 0, 2, 'quadro2', KS); put(6, 0, 2, 'espelho', KS); put(7, 0, 2, 'espelho', KS); put(9, 0, 2, 'quadro3', KS);
  // ---- cozinha (bancadas na parede leste, frente para o oeste) ----
  const KB = ['baixo_c', 'baixo_c', 'fogao', 'baixo_c', 'baixo_c', 'pia_c', 'baixo_c', 'gaveta_c', 'baixo_c'];
  KB.forEach((key, i) => put(21, 1 + i, 1, key, KW));
  put(21, 6, 2, 'torneira', KW); put(21, 8, 2, 'microondas', KW);
  put(21, 3, 2, 'coifa', KW); put(21, 3, 3, 'duto'); put(21, 3, 4, 'duto');
  for (const v of [1, 2, 4, 5, 6, 7, 8, 9]) { put(21, v, 2, 'aereo_c', KW); put(21, v, 3, 'aereot_c', KW); }   // armários suspensos a 1,5 m (duas faixas, 80 cm no total)
  put(21, 10, 1, 'geladeira', KW); put(21, 11, 1, 'torre_g', KW); put(21, 10, 3, 'aereot_g', KW);
  for (const v of rg(5, 8)) { put(15, v, 1, 'baixo_b', KW); put(16, v, 1, 'baixo_b', KE); }   // ilha gourmet (portas dos dois lados)
  for (const v of [5, 7]) put(17, v, 1, 'banqueta');
  for (const v of [5, 7]) put(16, v, 3, 'pendente');
  fill(12, 12, 1, 3, 1, 3, SHELF);                                 // despensa aberta
  // ---- escritório ----
  put(-20, -8, 1, 'mesa_u_n'); putRow(-19, -17, -8, -8, 1, 'mesa_m_n'); put(-16, -8, 1, 'mesa_u_n');
  put(-18, -7, 1, 'cadeira_couro', KN); put(-14, -3, 1, 'poltrona_preto', KS); put(-13, -8, 1, 'planta');
  fill(-21, -21, -8, -3, 1, 3, SHELF);
  for (const [u, v] of [[-18, -4], [-14, -6]]) set(u, v, 4, LANTERN);
  // ---- banheiro ----
  put(-10, -8, 1, 'banheira_e', KS); put(-9, -8, 1, 'banheira_m', KS); put(-8, -8, 1, 'banheira_d', KS);   // banheira de cerâmica
  put(-5, -9, 1, 'vaso', KS); put(-6, -9, 3, 'chuveiro', KS);
  put(-5, -2, 1, 'pia_b', KN); put(-4, -2, 1, 'pia_b', KN); put(-5, -2, 2, 'torneira', KN); put(-4, -2, 2, 'torneira', KN);
  put(-5, -2, 3, 'espelho_banheiro', KN); put(-4, -2, 3, 'espelho_banheiro', KN); put(-5, -3, 1, 'planta');
  for (const [u, v] of [[-7, -5], [-5, -5]]) set(u, v, 4, LANTERN);
  // ---- hall e despensa ----
  for (const u of rg(-2, 9)) { if (u % 3 === 0) put(u, -9, 1, 'planta'); else set(u, -9, 1, 0); }
  for (const [u, v] of [[0, -6], [6, -3]]) set(u, v, 4, LANTERN);
  fill(21, 21, -9, -2, 1, 3, SHELF); fill(12, 20, -9, -9, 1, 3, SHELF);                // despensa
  fill(12, 17, -7, -5, 0, 0, 0);                                                      // abertura do piso para a escada do porão
  for (const v of rg(-8, -4)) set(18, v, 1, v === -8 || v === -4 ? GLASS : 0);        // guarda-corpo da escada do porão
  fill(12, 17, -8, -8, 1, 1, GLASS); fill(12, 17, -4, -4, 1, 1, GLASS);
  // escada para o andar de cima: sobe para +u (u 3..7), largura v -7..-5
  for (let i = 0; i < 5; i++) { const u = 3 + i; for (const v of rg(-7, -5)) { for (let y = 1; y < 1 + i; y++) set(u, v, y, MARBLE); set(u, v, 1 + i, MST(0)); } }
  fill(3, 6, -7, -5, 5, 5, 0);

  /* ============================ ANDAR DE CIMA (y 5..10) ============================ */
  fill(-14, 22, -9, 16, 5, 5, W);                                // laje (balanço de 4 blocos sobre o terraço)
  fill(-13, 21, -8, -2, 5, 5, C.cqueim);                         // lounge: cimento queimado
  fill(3, 6, -7, -5, 5, 5, 0);
  fill(-13, -3, 0, 15, 5, 5, C.vin_c); fill(5, 21, 0, 15, 5, 5, C.vin_o); fill(-1, 3, 0, 15, 5, 5, C.porc_g);   // dormitórios em vinílico, corredor em porcelanato
  for (const u of rg(-14, 22)) for (const y of rg(6, 9)) { set(u, 16, y, GLASS); set(u, -9, y, W); }
  for (const v of rg(-9, 16)) for (const y of rg(6, 9)) { set(-14, v, y, W); set(22, v, y, W); }
  for (const u of [-14, -7, 0, 7, 14, 22]) for (const y of rg(6, 9)) set(u, 16, y, G);
  for (const y of rg(1, 4)) for (const u of [-14, -7, 0, 7, 14, 22]) set(u, 16, y, G);   // pilares do balanço
  for (const u of rg(-13, 21)) if (u % 3 !== 0) for (const y of rg(7, 8)) set(u, -9, y, GLASS);   // janelas altas dos fundos
  for (const x of [-14, 22]) for (const v of [2, 3, 4, 5, 9, 10, 11, 12, 13]) for (const y of rg(7, 8)) set(x, v, y, GLASS);
  fill(-15, 23, -10, 17, 10, 10, W);                             // laje de cobertura com beiral
  for (const u of rg(-15, 23)) for (const v of [-10, 17]) set(u, v, 11, G);               // platibanda grafite
  for (const v of rg(-10, 17)) for (const u of [-15, 23]) set(u, v, 11, G);
  // divisórias: v=-1 (portas), u=-2 e u=4 (portas), arco do corredor
  for (const u of rg(-14, 22)) for (const y of rg(6, 9)) set(u, -1, y, u >= 5 ? C.g_petro : u <= -3 ? C.g_sage : C.g_branco);   // paredes de acento nos quartos
  for (const y of rg(6, 9)) for (const u of rg(-1, 3)) set(u, -1, y, 0);
  for (const y of rg(8, 9)) for (const u of rg(-1, 3)) set(u, -1, y, C.g_branco);
  for (const v of rg(0, 15)) for (const y of rg(6, 9)) { set(-2, v, y, C.g_branco); set(4, v, y, C.g_branco); }
  for (const v of [8, 9]) { set(-2, v, 9, C.g_branco); set(4, v, 9, C.g_branco); } door(-2, 8, 6, 'x', 'porta_c'); door(4, 8, 6, 'x', 'porta_c');
  // dormitório principal (cama king de frente para o quarto: cabeceira na parede)
  putRow(12, 13, 0, 0, 6, 'cama_c_b', KS); putRow(12, 13, 1, 1, 6, 'cama_p_b', KS);
  put(11, 0, 6, 'criado_c', KS); put(14, 0, 6, 'criado_c', KS); put(11, 0, 8, 'arandela', KS); put(14, 0, 8, 'arandela', KS);
  putRow(21, 21, 4, 12, 6, 'guarda_c', KW);                       // guarda-roupa embutido
  put(17, 13, 6, 'mesa_u_n'); put(18, 13, 6, 'mesa_m_n'); put(19, 13, 6, 'mesa_u_n'); put(18, 12, 6, 'cadeira_couro', KS);   // escrivaninha na janela
  put(5, 13, 6, 'poltrona_bege', KE); put(5, 15, 6, 'planta');
  for (const u of rg(11, 14)) for (const v of rg(2, 4)) put(u, v, 6, 'tapete1');
  set(6, 15, 6, ROSE);
  for (const [u, v] of [[9, 4], [16, 4], [9, 11], [16, 11]]) set(u, v, 9, LANTERN);
  // dormitório 2
  putRow(-9, -8, 0, 0, 6, 'cama_c_a', KS); putRow(-9, -8, 1, 1, 6, 'cama_p_a', KS);
  put(-10, 0, 6, 'criado_n', KS); put(-7, 0, 6, 'criado_n', KS); put(-10, 0, 8, 'arandela', KS); put(-7, 0, 8, 'arandela', KS);
  putRow(-13, -13, 5, 11, 6, 'guarda_b', KE);
  put(-9, 14, 6, 'mesa_u_n'); put(-8, 14, 6, 'mesa_m_n'); put(-7, 14, 6, 'mesa_m_n'); put(-6, 14, 6, 'mesa_u_n'); put(-8, 13, 6, 'cadeira_cinza', KS);
  for (const u of rg(-10, -7)) for (const v of rg(3, 5)) put(u, v, 6, 'tapete1');
  for (const [u, v] of [[-8, 5], [-8, 11]]) set(u, v, 9, LANTERN);
  // biblioteca / lounge (fundos do andar de cima)
  fill(-13, 2, -8, -8, 6, 8, SHELF); fill(11, 21, -8, -8, 6, 8, SHELF);
  put(-11, -3, 6, 'sofa_e_bege', KN); putRow(-10, -8, -3, -3, 6, 'sofa_m_bege', KN); put(-7, -3, 6, 'sofa_d_bege', KN);
  put(-10, -5, 6, 'centro_c'); put(-8, -5, 6, 'centro_c'); put(-12, -5, 6, 'poltrona_preto', KE); put(-6, -5, 6, 'poltrona_preto', KW);
  put(-13, -3, 6, 'planta'); put(0, -6, 6, 'lum_piso'); for (const u of [12, 14, 16]) put(u, -7, 6, 'quadro1', KS);
  for (const [u, v] of [[-10, -5], [0, -5], [14, -5], [18, -5]]) set(u, v, 9, LANTERN);
  for (const v of rg(-8, -4)) set(2, v, 6, GLASS);               // guarda-corpo da escada
  for (const u of rg(3, 7)) { set(u, -8, 6, GLASS); set(u, -4, 6, GLASS); }
  // escada sobe até y=5: último degrau no nível do piso do andar de cima (u=7)
  for (const v of rg(-7, -5)) { set(7, v, 5, MST(0)); set(7, v, 6, 0); set(7, v, 7, 0); for (let y = 1; y < 5; y++) set(7, v, y, MARBLE); }
  for (const y of rg(7, 8)) set(-14, 0, y, W);

  /* ============================ EXTERIOR ============================ */
  fill(-22, 22, 13, 22, 0, 0, C.deck);                           // terraço coberto + deck de ipê
  fill(-2, 3, 13, 29, 0, 0, C.cqueim_d);                           // garagem / acesso: cimento queimado
  fill(-30, -4, 14, 26, 0, 0, C.cqueim_d);                        // estacionamento
  for (const u of [-30, -4]) fill(u, u, 14, 26, 0, 0, W);
  fill(-30, -4, 14, 14, 0, 0, W); fill(-30, -4, 26, 26, 0, 0, W);
  for (const v of [16, 20, 24]) { fill(-28, -6, v, v, 0, 0, 98); }
  // carro (decoração): corpo grafite com vidros
  fill(-26, -22, 18, 19, 1, 1, G); fill(-25, -23, 18, 19, 2, 2, GLASS); fill(-26, -22, 18, 19, 3, 3, G);
  // mobília do terraço: sofás, mesa e braseiro
  put(10, 20, 1, 'sofa_d_bege', KS); put(11, 20, 1, 'sofa_m_bege', KS); put(12, 20, 1, 'sofa_e_bege', KS);
  put(12, 24, 1, 'sofa_d_bege', KN); put(11, 24, 1, 'sofa_m_bege', KN); put(10, 24, 1, 'sofa_e_bege', KN); put(9, 22, 1, 'poltrona_bege', KE);
  for (const u of [10, 11, 12]) put(u, 22, 1, 'centro_c');
  set(16, 22, 1, CAMP); put(14, 22, 1, 'cadeira_madeira', KE); put(18, 22, 1, 'cadeira_madeira', KW); put(16, 20, 1, 'cadeira_madeira', KS); put(16, 24, 1, 'cadeira_madeira', KN);
  for (const u of [-18, -14, -10]) { set(u, 14, 1, LANTERN); }
  // piscina (nos fundos): deck de madeira, borda de mármore, água até o nível do deck
  fill(-18, 18, -24, -11, 0, 0, C.deck);
  fill(-11, 11, -21, -13, 0, 0, C.porc_c);
  fill(-10, 10, -20, -14, -3, -3, MARBLE); fill(-10, 10, -20, -14, -2, 0, WATER);
  for (const u of [-16, -14, -12]) { put(u, -23, 1, 'cama_c_c', KS); put(u, -22, 1, 'cama_p_c', KS); }       // espreguiçadeiras
  for (const u of [13, 15, 17]) { put(u, -23, 1, 'cama_c_c', KS); put(u, -22, 1, 'cama_p_c', KS); }
  fill(-3, 3, -26, -26, 1, 2, SHELF);
  // muro com pilares, painéis de madeira, lanternas e portão
  const wallCell = (u, v, i) => {
    const post = i % 8 === 0;
    for (const y of rg(1, 3)) set(u, v, y, post ? G : (Math.floor(i / 4) % 2 ? C.ripado_o : W));
    if (post) set(u, v, 4, LANTERN);
  };
  for (let u = -33; u <= 33; u++) { if (u >= 0 && u <= 1) continue; wallCell(u, 29, u + 33); wallCell(u, -27, u + 33); }
  for (let v = -26; v <= 28; v++) { wallCell(-33, v, v + 33); wallCell(33, v, v + 33); }
  for (const y of rg(1, 4)) { set(-1, 29, y, G); set(2, 29, y, G); }
  set(-1, 29, 5, LANTERN); set(2, 29, 5, LANTERN);
  door(0, 29, 1, 'z', 'porta_g');   // portão duplo
  // jardim: árvores, sebes e canteiros
  for (const [u, v, h] of [[-29, 20, 4], [27, 24, 5], [-29, -18, 5], [28, -20, 4], [31, 2, 5], [-31, 4, 4], [24, 14, 4]]) tree(u, v, h);
  for (const u of rg(5, 30)) if (u % 2 === 0) { set(u, 27, 1, LEAVES); set(u, 27, 2, LEAVES); }
  for (const u of rg(-30, -6)) if (u % 2 === 0) { set(u, 27, 1, LEAVES); }
  for (const [u, v] of [[6, 16], [8, 16], [10, 16], [22, 18], [24, 16], [26, 18]]) set(u, v, 1, [ROSE, DAND][(u + v) % 2]);
  for (const v of rg(14, 27)) if (v % 4 === 1) { set(-3, v, 1, COLUMN); set(-3, v, 2, LANTERN); set(4, v, 1, COLUMN); set(4, v, 2, LANTERN); }
  // ---- pós-processamento: vidros viram painéis finos com esquadria; lanternas do forro viram spots embutidos ----
  const dec = (k) => { const y = (k % 64) - 16, t = (k - (k % 64)) / 64, v = (t % 128) - 64, u = (t - (t % 128)) / 128 - 64; return [u, v, y]; };
  const solidAt = (u, v, y) => { const q = M.get(K(u, v, y)); return q !== undefined && q !== 0; };
  const glassAt = (u, v, y) => M.get(K(u, v, y)) === GLASS;
  const todo = [];
  for (const [k, id] of M) {
    const [u, v, y] = dec(k);
    if (id === GLASS) {
      const nu = solidAt(u - 1, v, y) + solidAt(u + 1, v, y), nv = solidAt(u, v - 1, y) + solidAt(u, v + 1, y);
      const below = glassAt(u, v, y - 1), above = glassAt(u, v, y + 1);
      const key = !below && !above ? 'vidro_faixa' : !below ? 'vidro_b' : above ? 'vidro_m' : 'vidro_t';
      todo.push([u, v, y, def(key).ids[nv > nu ? 1 : 0]]);
    } else if (id === LANTERN && (y === -1 || y === 4 || y === 9) && u >= -22 && u <= 22 && v >= -10 && v <= 16) {
      todo.push([u, v, y, def('spot').ids[0]]);
    }
  }
  for (const [u, v, y, id] of todo) set(u, v, y, id);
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
module.exports = { build, decode, bounds, MM, id: 'w_mansao_moderna_v3', name: 'Mansão Moderna', file: 'mansao-moderna-v3.json' };
