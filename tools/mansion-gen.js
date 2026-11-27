'use strict';
/* tools/mansion-gen.js — projeto da mansão MODERNA (FERRAMENTA de build; NÃO faz parte do jogo).
   Usado por build-mansion-world.js, que grava o resultado como um mundo salvo (worlds/mansao.json).
   Coordenadas locais: u = leste(+)/oeste(-), v = profundidade (frente/portão = +v), y = altura (0 = chão do terreno).
   Tudo é desenhado num mapa esparso {u,v,y -> id}; id 0 = ar explícito (escavações do porão).
   Volumes: térreo 45×23 (sala, jantar, cozinha, escritório, banheiro, despensa, hall), andar de cima em balanço sobre o terraço
   (2 quartos, corredor, biblioteca/lounge), porão (cinema, adega, COFRE), terraço com deck, piscina nos fundos, jardim com muro e portão. */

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
  const door = (u, v, y, axis) => { const k = axis === 'x' ? 2 : 0; set(u, v, y, 90 + k); set(u, v, y + 1, 94 + k); };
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
  for (const v of rg(3, 8)) { set(-14, v, -5, SOFA(0)); set(-11, v, -5, W); set(-12, v, -5, W); set(-10, v, -5, W); set(-11, v, -4, SOFA(0)); }
  fill(-4, -3, 2, 9, -5, -5, WOOD); fill(-4, -3, 2, 9, -4, -4, MSLAB);   // bar
  for (const v of [3, 5, 7]) set(-2, v, -5, CHAIR(0));          // bancos do bar
  for (const [u, v] of [[-16, 2], [-16, 10], [-8, 2], [-8, 10]]) set(u, v, -1, LANTERN);
  // adega (oeste/fundos)
  fill(-21, -12, -9, -9, -5, -3, SHELF); fill(-21, -21, -8, -3, -5, -3, SHELF);
  fill(-17, -15, -6, -5, -5, -5, WOOD); fill(-17, -15, -6, -5, -4, -4, WSLAB);   // mesa de degustação
  set(-12, -3, -5, CHAIR(1)); set(-18, -4, -5, CHAIR(0)); set(-18, -7, -5, CHAIR(0));
  fill(-12, -12, -9, -2, -5, -1, W);                            // parede da adega
  door(-12, -3, -5, 'x');
  for (const [u, v] of [[-18, -3], [-14, -7]]) set(u, v, -1, LANTERN);
  // sala de jogos (centro/fundos): mesa e puffs
  fill(-8, -4, -6, -5, -5, -5, MARBLE); fill(-8, -4, -6, -5, -4, -4, MSLAB);
  for (const u of [-7, -5]) { set(u, -8, -5, SOFA(3)); set(u, -3, -5, SOFA(2)); }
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
  door(17, 2, -5, 'z'); set(16, 2, -5, G); set(18, 2, -5, G); set(16, 2, -4, G); set(18, 2, -4, G);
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
  fill(-21, 21, 0, 11, 0, 0, PLANKS);                            // sala/jantar: madeira
  fill(12, 21, 0, 11, 0, 0, MARBLE);                             // cozinha: mármore
  fill(-1, 1, 0, 11, 0, 0, MARBLE);                              // faixa de entrada
  fill(-21, 21, -9, -2, 0, 0, MARBLE);                           // zona dos fundos
  fill(-21, -12, -9, -2, 0, 0, PLANKS);                          // escritório
  fill(-22, 22, -10, 12, 5, 5, W);                               // teto (e piso do andar de cima)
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
  for (const u0 of [-22, 22]) for (const v of rg(-3, 1)) for (const y of rg(1, 4)) set(u0, v, y, WOOD);                          // painel de madeira
  // entrada principal e porta dos fundos (par de portas + bandeira de vidro)
  for (const vv of [12, -10]) { for (const y of rg(1, 4)) { set(-1, vv, y, G); set(2, vv, y, G); } door(0, vv, 1, 'z'); door(1, vv, 1, 'z'); for (const u of [0, 1]) { set(u, vv, 3, GLASS); set(u, vv, 4, GLASS); } }
  // divisórias internas
  for (const u of rg(-21, 21)) for (const y of rg(1, 4)) set(u, -1, y, W);
  for (const u of [-17, -7, 14]) { door(u, -1, 1, 'z'); }
  for (const y of rg(1, 4)) for (const u of rg(0, 8)) set(u, -1, y, 0);                   // arco do hall
  for (const y of rg(3, 4)) for (const u of rg(0, 8)) set(u, -1, y, W);                   // verga do arco
  for (const v of rg(-9, -2)) for (const y of rg(1, 4)) { set(-11, v, y, W); set(-3, v, y, W); set(10, v, y, W); }
  for (const u of [-11, -3, 10]) { /* sem portas: acesso pelo v=-1 */ }

  // ---- sala de estar ----
  fill(-17, -8, 2, 9, 0, 0, CARPET);
  fill(-21, -21, 3, 8, 1, 1, WOOD); fill(-21, -21, 4, 7, 2, 3, G); set(-21, 3, 2, WOOD); set(-21, 8, 2, WOOD);   // móvel de TV e tela
  for (const v of rg(3, 8)) set(-7, v, 1, SOFA(0));              // sofá virado para a TV
  set(-7, 2, 1, SOFA(0)); set(-7, 9, 1, SOFA(0));
  fill(-11, -10, 4, 7, 1, 1, WSLAB);                             // mesa de centro
  set(-11, 2, 1, SOFA(3)); set(-11, 9, 1, SOFA(2)); set(-10, 2, 1, SOFA(3)); set(-10, 9, 1, SOFA(2));   // poltronas
  fill(-21, -18, 0, 0, 1, 3, SHELF);                             // estante
  set(-21, 10, 1, ROSE); set(-21, 11, 1, DAND); set(-2, 11, 1, ROSE); set(-2, 0, 1, DAND);
  set(-21, 10, 2, 0);
  for (const [u, v] of [[-16, 3], [-16, 9], [-8, 3], [-8, 9], [-3, 6]]) set(u, v, 4, LANTERN);
  // ---- jantar ----
  fill(4, 9, 5, 7, 1, 1, WSLAB);
  for (const u of [5, 7, 9]) { set(u, 4, 1, CHAIR(3)); set(u, 8, 1, CHAIR(2)); }
  set(3, 6, 1, CHAIR(1)); set(10, 6, 1, CHAIR(0));
  for (const u of [5, 8]) set(u, 6, 4, LANTERN);
  fill(2, 11, 0, 0, 1, 2, WOOD); fill(2, 11, 0, 0, 3, 3, MSLAB);   // aparador
  // ---- cozinha ----
  fill(21, 21, 1, 9, 1, 1, WOOD); fill(21, 21, 1, 9, 2, 2, MSLAB); fill(21, 21, 1, 9, 3, 4, WOOD);   // balcão e armários altos
  set(21, 3, 1, FURN); set(21, 7, 1, BENCH);                      // fogão e pia
  fill(21, 21, 10, 11, 1, 3, IRON);                               // geladeira
  fill(15, 17, 4, 8, 1, 1, WOOD); fill(15, 17, 4, 8, 2, 2, MSLAB);   // ilha
  for (const v of [4, 6, 8]) set(18, v, 1, CHAIR(0));
  for (const v of [5, 7]) set(16, v, 4, LANTERN);
  fill(12, 12, 1, 3, 1, 3, SHELF);                                 // despensa aberta
  // ---- escritório ----
  fill(-20, -16, -8, -8, 1, 1, WSLAB); set(-18, -7, 1, CHAIR(2));
  fill(-21, -21, -8, -3, 1, 3, SHELF);
  for (const [u, v] of [[-18, -4], [-14, -6]]) set(u, v, 4, LANTERN);
  // ---- banheiro ----
  fill(-10, -7, -9, -7, 1, 1, MARBLE); fill(-9, -8, -8, -8, 1, 1, WATER);            // banheira (água dentro)
  set(-5, -9, 1, MST(3)); fill(-5, -4, -3, -3, 1, 1, MARBLE); fill(-5, -5, -3, -3, 2, 3, GLASS);   // vaso e pia com espelho
  for (const [u, v] of [[-7, -5], [-5, -5]]) set(u, v, 4, LANTERN);
  // ---- hall e despensa ----
  for (const u of rg(-2, 9)) set(u, -9, 1, u % 3 === 0 ? ROSE : 0);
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
  fill(3, 6, -7, -5, 5, 5, 0);
  fill(-13, -3, 0, 15, 5, 5, PLANKS); fill(5, 21, 0, 15, 5, 5, PLANKS);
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
  for (const u of rg(-14, 22)) for (const y of rg(6, 9)) set(u, -1, y, W);
  for (const y of rg(6, 9)) for (const u of rg(-1, 3)) set(u, -1, y, 0);
  for (const y of rg(8, 9)) for (const u of rg(-1, 3)) set(u, -1, y, W);
  for (const v of rg(0, 15)) for (const y of rg(6, 9)) { set(-2, v, y, W); set(4, v, y, W); }
  door(-2, 8, 6, 'x'); door(4, 8, 6, 'x'); for (const y of rg(8, 9)) { set(-2, 8, y, W); set(4, 8, y, W); }
  // dormitório principal
  fill(12, 13, 1, 1, 6, 6, WOOL_W); fill(12, 13, 2, 3, 6, 6, WOOL_R); fill(11, 14, 0, 0, 6, 7, WOOD);   // cama (travesseiros, manta) e cabeceira
  set(10, 1, 6, WOOD); set(15, 1, 6, WOOD); set(10, 1, 7, LANTERN); set(15, 1, 7, LANTERN);
  fill(21, 21, 4, 12, 6, 8, WOOD);                                // guarda-roupa embutido
  fill(17, 19, 13, 13, 6, 6, WSLAB); set(18, 12, 6, CHAIR(3));    // escrivaninha na janela
  set(5, 14, 6, SOFA(1)); set(5, 13, 6, SOFA(1));
  set(6, 15, 6, ROSE);
  for (const [u, v] of [[9, 4], [16, 4], [9, 11], [16, 11]]) set(u, v, 9, LANTERN);
  // dormitório 2
  fill(-9, -8, 1, 1, 6, 6, WOOL_W); fill(-9, -8, 2, 3, 6, 6, WOOL_Y); fill(-10, -7, 0, 0, 6, 7, WOOD);
  set(-11, 1, 6, WOOD); set(-6, 1, 6, WOOD); set(-11, 1, 7, LANTERN); set(-6, 1, 7, LANTERN);
  fill(-13, -13, 5, 11, 6, 8, WOOD);
  fill(-9, -6, 14, 14, 6, 6, WSLAB); set(-8, 13, 6, CHAIR(3));
  for (const [u, v] of [[-8, 5], [-8, 11]]) set(u, v, 9, LANTERN);
  // biblioteca / lounge (fundos do andar de cima)
  fill(-13, 2, -8, -8, 6, 8, SHELF); fill(11, 21, -8, -8, 6, 8, SHELF);
  for (const u of [-11, -9, -7]) { set(u, -3, 6, SOFA(2)); }
  fill(-11, -7, -5, -5, 6, 6, WSLAB);
  set(-12, -5, 6, SOFA(1)); set(-6, -5, 6, SOFA(0));
  for (const [u, v] of [[-10, -5], [0, -5], [14, -5], [18, -5]]) set(u, v, 9, LANTERN);
  for (const v of rg(-8, -4)) set(2, v, 6, GLASS);               // guarda-corpo da escada
  for (const u of rg(3, 7)) { set(u, -8, 6, GLASS); set(u, -4, 6, GLASS); }
  // escada sobe até y=5: último degrau no nível do piso do andar de cima (u=7)
  for (const v of rg(-7, -5)) { set(7, v, 5, MST(0)); set(7, v, 6, 0); set(7, v, 7, 0); for (let y = 1; y < 5; y++) set(7, v, y, MARBLE); }
  for (const y of rg(7, 8)) set(-14, 0, y, W);

  /* ============================ EXTERIOR ============================ */
  fill(-22, 22, 13, 22, 0, 0, PLANKS);                           // terraço coberto + deck
  fill(-2, 3, 13, 29, 0, 0, G);                                  // garagem / acesso
  fill(-30, -4, 14, 26, 0, 0, G);                                // estacionamento
  for (const u of [-30, -4]) fill(u, u, 14, 26, 0, 0, W);
  fill(-30, -4, 14, 14, 0, 0, W); fill(-30, -4, 26, 26, 0, 0, W);
  for (const v of [16, 20, 24]) { fill(-28, -6, v, v, 0, 0, 98); }
  // carro (decoração): corpo grafite com vidros
  fill(-26, -22, 18, 19, 1, 1, G); fill(-25, -23, 18, 19, 2, 2, GLASS); fill(-26, -22, 18, 19, 3, 3, G);
  // mobília do terraço: sofás, mesa e braseiro
  for (const u of [10, 11, 12]) set(u, 20, 1, SOFA(3)); for (const u of [10, 11, 12]) set(u, 24, 1, SOFA(2)); set(9, 22, 1, SOFA(1));
  fill(10, 12, 22, 22, 1, 1, WSLAB);
  set(16, 22, 1, CAMP); for (const [u, v] of [[14, 22], [18, 22], [16, 20], [16, 24]]) set(u, v, 1, CHAIR((u > 16) ? 0 : (u < 16) ? 1 : (v > 22 ? 2 : 3)));
  for (const u of [-18, -14, -10]) { set(u, 14, 1, LANTERN); }
  // piscina (nos fundos): deck de madeira, borda de mármore, água até o nível do deck
  fill(-18, 18, -24, -11, 0, 0, PLANKS);
  fill(-11, 11, -21, -13, 0, 0, MARBLE);
  fill(-10, 10, -20, -14, -3, -3, MARBLE); fill(-10, 10, -20, -14, -2, 0, WATER);
  for (const u of [-16, -14, -12]) { fill(u, u, -23, -22, 1, 1, WSLAB); set(u, -21, 1, CHAIR(3)); }       // espreguiçadeiras
  for (const u of [13, 15, 17]) { fill(u, u, -23, -22, 1, 1, WSLAB); set(u, -21, 1, CHAIR(3)); }
  fill(-3, 3, -26, -26, 1, 2, SHELF);
  // muro com pilares, painéis de madeira, lanternas e portão
  const wallCell = (u, v, i) => {
    const post = i % 8 === 0;
    for (const y of rg(1, 3)) set(u, v, y, post ? G : (Math.floor(i / 4) % 2 ? WOOD : W));
    if (post) set(u, v, 4, LANTERN);
  };
  for (let u = -33; u <= 33; u++) { if (u >= 0 && u <= 1) continue; wallCell(u, 29, u + 33); wallCell(u, -27, u + 33); }
  for (let v = -26; v <= 28; v++) { wallCell(-33, v, v + 33); wallCell(33, v, v + 33); }
  for (const y of rg(1, 4)) { set(-1, 29, y, G); set(2, 29, y, G); }
  set(-1, 29, 5, LANTERN); set(2, 29, 5, LANTERN);
  door(0, 29, 1, 'z'); door(1, 29, 1, 'z');                       // portão
  // jardim: árvores, sebes e canteiros
  for (const [u, v, h] of [[-29, 20, 4], [27, 24, 5], [-29, -18, 5], [28, -20, 4], [31, 2, 5], [-31, 4, 4], [24, 14, 4]]) tree(u, v, h);
  for (const u of rg(5, 30)) if (u % 2 === 0) { set(u, 27, 1, LEAVES); set(u, 27, 2, LEAVES); }
  for (const u of rg(-30, -6)) if (u % 2 === 0) { set(u, 27, 1, LEAVES); }
  for (const [u, v] of [[6, 16], [8, 16], [10, 16], [22, 18], [24, 16], [26, 18]]) set(u, v, 1, [ROSE, DAND][(u + v) % 2]);
  for (const v of rg(14, 27)) if (v % 4 === 1) { set(-3, v, 1, COLUMN); set(-3, v, 2, LANTERN); set(4, v, 1, COLUMN); set(4, v, 2, LANTERN); }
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
module.exports = { build, decode, bounds };
