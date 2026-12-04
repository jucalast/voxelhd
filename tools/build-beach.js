'use strict';
/* tools/build-beach.js — acrescenta a casa completa (lounge, deck, piscina, cozinha, suíte, banheiro e sala de jogos) da "Casa de Praia" ao mundo "Chalé na Neve" (worlds/chale-na-neve-v7.json; rode depois de build-chalet.js).
   Reprodução das imagens de referência do usuário (casa de praia aconchegante ao pôr do sol):
   - plataforma de arenito 2 blocos acima da areia, com degraus de pedra descendo para a praia; piscina de borda infinita com a lateral de vidro
   - térreo: fachada de vidro com colunas de arenito; lajes de concreto cinza com forro de madeira por baixo e spots; tijolo aparente
   - lounge coberto: sofá branco com almofadas turquesa, tapete de juta, nicho com livros e plantas, pranchas de surfe no tijolo, lanternas em correntes, gato
   - deck de madeira com fogueira de chão e espreguiçadeiras; pergolado com varal de luzes sobre a mesa de jantar externa
   - cozinha escura com LED e ilha; jantar com pendentes; escada de madeira
   - em cima: suíte com cama turquesa e manta estampada, parede de cabeceira com prateleiras de LED, livros, plantas e hera, lanternas nos criados,
     banco aos pés da cama, tapete de juta; banheiro de arenito com pastilha água, banheira de frente para o mar, cuba dupla, toalhas enroladas;
     varanda com guarda-corpo de vidro e terraço sobre o lounge
   - todas as luzes já vêm ligadas a interruptores (um por ambiente) com fiação embutida
   COORDENADAS LOCAIS: u = leste, v = sul (o mar fica ao NORTE, -v), y = 0 no piso da plataforma.  Uso:  node tools/build-beach.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const H = 96, GV = 2;
const FILE = path.join(root, 'worlds', 'chale-na-neve-v7.json');
const world = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const SEED = world.seed;
const SITE = { x: -140, z: -390 };
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

const out = [];
global.self = { postMessage: (d) => out.push(d) };
const modelsSrc = fs.readFileSync(path.join(root, 'js', 'models.js'), 'utf8');
new Function(modelsSrc + fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8') + '\n;workerMain();')();
const MM = new Function(modelsSrc + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (k) => { const d = MM.byKey[k]; if (!d) throw new Error('modelo desconhecido: ' + k); return d; };
const orig = new Map();
function chunk(cx, cz) {
  const k = cx + ',' + cz;
  if (!orig.has(k)) { out.length = 0; self.onmessage({ data: { t: 'gen', cx, cz, k, id: 1, seed: SEED, gv: GV } }); orig.set(k, new Uint16Array(out[0].data)); }
  return orig.get(k);
}
const KS = 0, KE = 1, KN = 2, KW = 3;
const SAND = C.arenito_e, SMOOTH = C.arenito_e, PLANK = 7, DARKW = C.deck, BRICK = C.tijolo_r, CONC = C.cqueim, FORRO = C.forro_c, FLOORW = C.vin_o, DECK = C.deck, PAVE = 24, POOL = C.azulejo, AQUA = C.pastilha_aqua;
const POST = C.tronco_cav, PALM_T = C.tronco_coq, PALM_L = 6;
const STAIR_WOOD_E = 44, STAIR_WOOD_W = 45, STAIR_WOOD_N = 47, STAIR_STONE_S = 58;              // escada de tábuas que sobe para +x · degrau de tijolo de pedra que sobe para +z

const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
const A = (a) => 26 - a;                                  // a (vista da praia, da esquerda para a direita) -> u (mundo)
const VW = 2, AW = 0, RT = 3, LT = 1;                     // frente do móvel: para quem olha (norte), para o fundo (sul), para a direita (oeste), para a esquerda (leste)
function build() {
  const M = new Map();
  const setW = (u, v, y, id) => M.set(K(u, v, y), id);
  const set = (a, b, y, id) => setW(A(a), b, y, id);
  const rg = (p, q) => { const o = []; for (let i = Math.min(p, q); i <= Math.max(p, q); i++) o.push(i); return o; };
  const fill = (a0, a1, b0, b1, y0, y1, id) => { for (const a of rg(a0, a1)) for (const b of rg(b0, b1)) for (const y of rg(y0, y1)) set(a, b, y, id); };
  const put = (a, b, y, k, rot = 0) => { const d = def(k); const r = d.rot ? rot : 0; set(a, b, y, d.ids[r]); if (d.tall) set(a, b, y + 1, d.top[r]); };
  const door = (a, b, y, axis, k) => {
    const d = def(k), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') setW(A(a), b + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else setW(A(a + d.cols - 1) + c, b, y + r, d.ids[r][c][st]); }
  };
  const glassRow = (a0, a1, b, y0, y1) => { for (const a of rg(a0, a1)) for (const y of rg(y0, y1)) put(a, b, y, y === y0 ? 'vidro_b' : y === y1 ? 'vidro_t' : 'vidro_m', KS); };
  const slab = (a0, a1, b0, b1, y, inner) => {
    fill(a0, a1, b0, b1, y, y, FORRO);
    for (const a of rg(a0, a1)) for (const b of rg(b0, b1)) set(a, b, y + 1, (a === a0 || a === a1 || b === b0 || b === b1 || !inner || !inner(a, b)) ? CONC : FLOORW);
  };
  const palm = (a, b, y, th, da, db) => {
    let pa = a, pb = b;
    for (let k = 0; k < th; k++) { if (k >= 2) { pa += da; pb += db; } set(pa, pb, y + k, 5); }
    const ty = y + th; fill(pa - 1, pa + 1, pb - 1, pb + 1, ty, ty, 6); set(pa, pb, ty + 1, 6);
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { set(pa + p * 2, pb + q * 2, ty, 6); set(pa + p * 3, pb + q * 3, ty, 6); set(pa + p * 3, pb + q * 3, ty - 1, 6); set(pa + p * 4, pb + q * 4, ty - 1, 6); set(pa + p * 4, pb + q * 4, ty - 2, 6); }
    for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { set(pa + p * 2, pb + q * 2, ty, 6); set(pa + p * 3, pb + q * 3, ty - 1, 6); }
  };

  /* ---------- plataforma de arenito liso (a -1..27, b 0..15), canteiro de grama, escada de pedra ---------- */
  fill(-1, 27, 0, 15, -5, -1, 4);
  for (const a of rg(-1, 27)) for (const y of [-1, 0]) { set(a, 0, y, SMOOTH); set(a, 15, y, SMOOTH); }
  for (const b of rg(0, 15)) for (const y of [-1, 0]) { set(-1, b, y, SMOOTH); set(27, b, y, SMOOTH); }
  fill(0, 26, 1, 14, 0, 0, SMOOTH);
  fill(-1, 8, -2, -1, -2, -2, 2); fill(-1, 8, -2, -1, -1, -1, 1);
  for (const a of rg(1, 7)) if (a % 2) set(a, -2, 0, 11);
  fill(-1, 0, -2, -1, 0, 1, 6);
  for (const a of [9, 10]) { set(a, -1, -1, STAIR_STONE_S); set(a, -2, -2, STAIR_STONE_S); }
  fill(-1, -1, 0, 1, 1, 2, 6);                                       // moita de folhas no canto (primeiro plano)

  /* ---------- LOUNGE (medido no close da referência): ~7 × 5, piso de madeira escura emoldurado por arenito claro ---------- */
  // à esquerda: torre/parede de arenito com janela vazada, trepadeiras, treliça de madeira na frente e lanterna no topo
  fill(-1, -1, 3, 9, -2, 11, SMOOTH);                                // parede de 1 bloco
  fill(-1, -1, 5, 6, 4, 5, 0);                                       // janela vazada (em cima)
  fill(-1, -1, 5, 5, 1, 2, 0);                                       // porta vazada (embaixo)
  for (const y of [1, 2]) { put(-1, 2, y, 'trelica', VW); put(-2, 2, y, 'trelica', VW); }
  fill(-1, -1, 2, 2, 1, 3, PLANK);
  put(-1, 4, 12, 'lanterna_m');
  for (const y of rg(4, 10)) { put(-2, 2, y, 'trepadeira', VW); put(-1, 2, y, 'trepadeira', VW); }
  for (const y of [2, 3]) put(-1, 7, y, 'trepadeira', LT);
  // piso: madeira escura no meio, arenito em volta
  fill(0, 7, 2, 2, 0, 0, SMOOTH); fill(0, 6, 3, 7, 0, 0, DARKW); fill(7, 7, 3, 8, 0, 0, SMOOTH);
  // fundo: pilar de arenito | nicho fundo com prateleiras de madeira | pilar | parede de tijolo com prateleira, painel de ripas, pranchas e moita | pilar
  for (const y of rg(1, 4)) { set(0, 8, y, SMOOTH); set(3, 8, y, SMOOTH); set(7, 8, y, SMOOTH); for (const a of [1, 2]) set(a, 9, y, SMOOTH); for (const a of [4, 5, 6]) set(a, 8, y, BRICK); }
  for (const a of [1, 2]) for (const y of [1, 2, 3]) put(a, 8, y, 'prat_nicho', VW);
  for (const a of [4, 5, 6]) put(a, 7, 3, 'prat_nicho', VW);
  put(4, 7, 4, 'painel_ripas', VW); put(5, 7, 4, 'painel_ripas', VW);
  put(5, 7, 1, 'prancha_a', VW); put(6, 7, 1, 'prancha_b', VW);
  put(7, 7, 1, 'caixote'); set(7, 7, 2, 6); set(7, 7, 3, 6);                        // moita no caixote
  // sofá em L branco com chaise turquesa + sofá de 2 lugares de frente, tapete de juta 3 × 2 com borda, mesinha, plantas
  put(0, 6, 1, 'sofaP_e', RT); put(0, 5, 1, 'sofaP_d', RT); put(0, 4, 1, 'sofaP_ch', RT);
  put(3, 7, 1, 'sofaP_d', VW); put(4, 7, 1, 'sofaP_e', VW);
  put(3, 4, 1, 'tapete_juta_g');                                    // ocupa a 1..3 e b 4..5: encostado na chaise, em frente ao sofá do fundo
  put(5, 6, 1, 'mesa_cab'); put(1, 7, 1, 'planta'); put(0, 3, 1, 'planta');
  put(6, 4, 1, 'gato', RT);
  // teto: viga escura na beirada, forro de tábuas com spots, lanternas em correntes; lanternas no chão
  for (const a of rg(-1, 7)) set(a, 3, 4, MM.pillar[5][0]);
  for (const a of [0, 1, 2]) put(a, 2, 4, 'trepadeira', VW);
  put(3, 5, 2, 'lanterna_p'); put(3, 5, 4, 'corrente'); put(4, 5, 3, 'lanterna_p'); put(4, 4, 2, 'lanterna_p'); put(4, 4, 4, 'corrente');
  for (const [a, b] of [[1, 5], [6, 6]]) put(a, b, 4, 'spot');
  for (const [a, b] of [[0, 2], [7, 2], [6, 7]]) put(a, b, 1, 'lanterna_m');
  fill(7, 7, 9, 9, 1, 4, POST);
  /* ---------- caminho de arenito e deck da fogueira (a 9..14, b 1..6) ---------- */
  fill(9, 14, 1, 6, 0, 0, C.deck);
  put(11, 3, 1, 'fogo_chao'); put(10, 2, 1, 'toalha_deck', KE);
  put(12, 5, 1, 'espreguicadeira', VW); put(13, 5, 1, 'espreguicadeira', VW);
  for (const [a, b] of [[9, 1], [14, 1]]) put(a, b, 1, 'lanterna_m');

  /* ---------- teto do lounge: forro de tábuas com spots sob laje, balcão de tábuas à direita, pilar de arenito ---------- */
  slab(-1, 8, 3, 9, 5, null);
  fill(8, 12, 3, 7, 5, 6, PLANK);                                    // balcão de tábuas do 2º andar sobre o deck
  for (const y of rg(1, 4)) set(8, 8, y, SMOOTH);
  fill(8, 8, 3, 7, 0, 0, C.conc_esc);                                // trilho de aço entre a areia e o deck

  /* ---------- piscina (a 16..26, b 0..6), avançando com laterais de vidro ---------- */
  fill(16, 27, 0, 6, -3, 0, POOL); fill(17, 26, 1, 5, -2, 0, 10);
  for (const a of rg(17, 26)) for (const y of [-1, 0]) put(a, 0, y, 'vidro_m', KS);
  for (const b of rg(1, 5)) for (const y of [-1, 0]) put(27, b, y, 'vidro_m', KE);
  fill(16, 16, 1, 5, 0, 0, SMOOTH); fill(17, 26, 6, 6, 0, 0, SMOOTH);
  put(16, 6, 1, 'lanterna_m');

  /* ---------- cozinha (a 9..17, b 8..13), recuada atrás do deck, vista pelo vidro ---------- */
  fill(9, 17, 8, 13, 0, 0, FLOORW);
  for (const y of rg(1, 4)) { for (const b of rg(7, 14)) { set(8, b, y, SMOOTH); set(18, b, y, SMOOTH); } for (const a of rg(8, 18)) set(a, 14, y, SMOOTH); }
  glassRow(9, 17, 7, 1, 4); door(11, 7, 1, 'z', 'porta_g');
  put(9, 13, 1, 'torre_p_b', VW); put(9, 13, 2, 'torre_p_forno', VW); put(10, 13, 1, 'pia_p', VW); put(11, 13, 1, 'geladeira', VW);
  put(10, 13, 3, 'armario_sup_n', VW);
  put(10, 10, 1, 'ilha_p_fim', VW); put(11, 10, 1, 'ilha_p_cook', VW); put(12, 10, 1, 'ilha_p', VW); put(13, 10, 1, 'ilha_p_dec', VW);
  for (const a of [11, 12, 13]) put(a, 9, 1, 'banqueta3');
  for (const a of [11, 12]) { put(a, 10, 3, 'pendente_box', KS); put(a, 10, 4, 'cabo'); }
  put(16, 9, 1, 'planta'); put(15, 11, 1, 'cafeteira', VW);
  put(15, 9, 4, 'spot');

  /* ---------- pergolado atrás da piscina (a 19..26, b 8..13) ---------- */
  fill(19, 26, 8, 13, 0, 0, PLANK);
  for (const [a, b] of [[19, 8], [26, 8], [19, 13], [26, 13]]) { set(a, b, 1, 3); fill(a, a, b, b, 2, 4, POST); }
  for (const a of rg(19, 26)) { set(a, 8, 5, POST); set(a, 13, 5, POST); }
  for (const b of rg(8, 13)) for (const a of [19, 26]) set(a, b, 5, POST);
  for (const b of [10, 12]) for (const a of rg(20, 25)) set(a, b, 5, POST);
  for (const a of rg(20, 25)) { put(a, 8, 4, 'varal_luz', KS); put(a, 12, 4, 'varal_luz', KS); }
  for (const a of [21, 22, 23]) { put(a, 10, 1, 'mesa_c_n', KS); put(a, 9, 1, 'cadeira_madeira', AW); put(a, 11, 1, 'cadeira_madeira', VW); }
  fill(19, 26, 14, 14, 1, 2, 6);

  /* ---------- 2º andar (laje y5–6 sobre a -1..19, b 4..15): banheiro (arenito), suíte, varanda com caixa de madeira ---------- */
  slab(-1, 19, 4, 15, 5, (a, b) => a >= 1 && a <= 17 && b >= 8 && b <= 13);
  fill(12, 16, 13, 13, 5, 6, 0);                                    // vão da escada
  for (let i = 0; i < 6; i++) set(12 + i, 13, 1 + i, STAIR_WOOD_W);  // escada para o 2º andar (1 bloco, sobe para a direita); colocada DEPOIS da laje e do vão, que apagavam os 2 últimos degraus
  for (const y of rg(7, 9)) {
    for (const b of rg(7, 14)) { set(0, b, y, SMOOTH); set(18, b, y, SMOOTH); }
    for (const a of rg(0, 18)) set(a, 14, y, SMOOTH);
    for (const a of rg(0, 4)) set(a, 7, y, SMOOTH);
    for (const a of rg(5, 7)) set(a, 7, y, BRICK);
    for (const b of rg(8, 13)) set(6, b, y, b === 9 || b === 10 ? 0 : (b === 8 || b === 11 ? POST : SMOOTH));
  }
  for (const b of [9, 10]) set(6, b, 9, POST);
  glassRow(8, 17, 7, 7, 9); door(12, 7, 7, 'z', 'porta_g');
  fill(4, 8, 4, 4, 7, 7, PLANK); fill(4, 4, 5, 6, 7, 7, PLANK); fill(8, 8, 5, 6, 7, 7, PLANK);   // caixa de madeira
  for (const a of rg(9, 19)) put(a, 4, 7, 'guarda_vidro', KS);
  for (const a of rg(-1, 3)) put(a, 4, 7, 'guarda_vidro', KS);
  for (const b of rg(5, 6)) { put(19, b, 7, 'guarda_vidro', KE); put(-1, b, 7, 'guarda_vidro', KW); }
  put(10, 5, 7, 'planta'); put(17, 5, 7, 'planta'); put(14, 5, 7, 'espreguicadeira', VW); put(1, 5, 7, 'lanterna_m');
  for (const a of [1, 3, 5]) put(a, 3, 6, 'trepadeira', VW);
  for (const a of rg(12, 16)) put(a, 12, 7, 'guarda_vidro', KS);       // guarda-corpo ao lado do vão; a saída é pelo último degrau (a = 17), aberto para o quarto
  // suíte (a 7..17): cama turquesa de frente para o vidro, cabeceira no fundo com prateleiras e hera
  for (const a of [9, 10]) { put(a, 13, 7, 'cama_c_t', VW); put(a, 12, 7, 'cama_p_t', VW); set(a, 11, 7, 42); }
  put(8, 13, 7, 'mesa_cab'); put(11, 13, 7, 'mesa_cab'); put(8, 13, 8, 'lanterna_m'); put(11, 13, 8, 'lanterna_m');
  put(9, 13, 9, 'prat_nicho', VW); put(10, 13, 9, 'prat_nicho', VW);
  for (const a of rg(8, 11)) set(a, 14, 8, C.ripado_o);
  put(8, 13, 9, 'trepadeira', VW); put(11, 13, 9, 'trepadeira', VW);
  for (const a of rg(8, 11)) put(a, 10, 7, 'tapete_juta');
  put(16, 8, 7, 'mesa_cab'); put(16, 8, 8, 'canecas'); put(7, 8, 7, 'planta'); put(13, 10, 7, 'gato', RT); put(15, 10, 7, 'poltrona_cognac', LT);
  for (const a of rg(7, 17)) put(a, 8, 9, 'sanca', KS);
  // banheiro (a 1..5) de arenito com pastilha água
  for (const b of rg(10, 13)) for (const y of rg(8, 9)) set(0, b, y, AQUA);
  put(2, 8, 7, 'banheira_d', KS); put(3, 8, 7, 'banheira_m', KS); put(4, 8, 7, 'banheira_e', KS);
  put(1, 10, 7, 'pia_concreto', RT); put(1, 10, 9, 'espelho_banheiro', RT); put(1, 12, 7, 'pia_concreto', RT); put(1, 12, 9, 'espelho_banheiro', RT);
  put(1, 11, 7, 'mesa_cab'); put(1, 11, 8, 'lanterna_m');
  put(3, 13, 8, 'prat_toalhas', VW); put(5, 13, 7, 'vaso', VW); put(4, 13, 9, 'chuveiro', VW);
  for (const a of rg(2, 4)) put(a, 11, 7, 'tapete_juta');
  for (const [a, b] of [[12, 10], [3, 10]]) put(a, b, 9, 'spot');
  for (const [a, b] of [[11, 5], [16, 5], [2, 5]]) put(a, b, 9, 'spot');

  /* ---------- 3º andar: SALA DE JOGOS — vidro para o mar na frente, TV à esquerda de quem olha o mar, bar à direita ---------- */
  slab(0, 19, 5, 16, 10, (a, b) => a >= 2 && a <= 17 && b >= 8 && b <= 15);
  fill(13, 17, 12, 12, 10, 11, 0);                                   // vão da escada
  for (let i = 0; i < 5; i++) set(17 - i, 12, 7 + i, STAIR_WOOD_E);  // escada do 2º para o 3º andar
  for (const y of rg(12, 14)) {
    for (const b of rg(7, 16)) { set(1, b, y, SMOOTH); set(18, b, y, BRICK); }
    for (const a of rg(1, 18)) set(a, 16, y, BRICK);
  }
  fill(18, 18, 9, 11, 12, 14, CONC);                                  // painel de concreto atrás da TV
  glassRow(2, 17, 7, 12, 14); door(9, 7, 12, 'z', 'porta_g');
  put(17, 10, 13, 'tv_xl', LT); put(17, 9, 12, 'rack2_n', LT); put(17, 11, 12, 'rack2_n', LT); put(17, 10, 12, 'videogame');
  put(17, 8, 12, 'caixa_som', LT); put(17, 12, 12, 'caixa_som', LT);
  put(17, 8, 14, 'prat_livros1', LT); put(17, 12, 14, 'prat_livros2', LT); put(17, 13, 13, 'jogos_tab'); put(17, 13, 12, 'mesa_cab');
  put(17, 14, 12, 'prancha_a', LT); put(17, 15, 12, 'prancha_b', LT); put(17, 15, 14, 'alvo_dardos', LT);
  put(14, 10, 12, 'sofaP_d', RT); put(14, 9, 12, 'sofaP_m', RT); put(14, 11, 12, 'sofaP_e', RT);
  put(8, 11, 12, 'sinuca_a', KS); put(9, 11, 12, 'sinuca_b', KS);
  for (const a of rg(6, 11)) for (const b of rg(9, 14)) if (!(b === 11 && (a === 8 || a === 9))) put(a, b, 12, 'tapete_juta');
  put(9, 11, 14, 'lum_sinuca', KS);
  put(7, 13, 12, 'gato', LT);
  for (const b of rg(9, 13)) { put(2, b, 13, 'prat_garrafas', RT); put(2, b, 14, 'prat_garrafas', RT); }
  for (const b of [10, 12]) put(3, b, 13, 'lanterna_p');
  for (const b of rg(9, 13)) put(2, b, 12, 'trepadeira', RT);
  for (const b of rg(9, 13)) put(4, b, 12, 'balcao_bar', RT);
  for (const b of [9, 11, 13]) put(5, b, 12, 'banqueta3');
  put(4, 10, 13, 'cafeteira', RT); put(4, 12, 13, 'canecas');
  put(2, 15, 12, 'mesa_cab'); put(2, 15, 13, 'lanterna_m'); put(15, 15, 12, 'mesa_cab'); put(15, 15, 13, 'canecas'); put(2, 8, 12, 'planta'); put(16, 15, 12, 'planta');
  for (const a of rg(13, 17)) { put(a, 11, 12, 'guarda_vidro', KS); put(a, 13, 12, 'guarda_vidro', KN); }
  for (const [a, b] of [[4, 9], [7, 9], [11, 9], [15, 9], [4, 14], [11, 14], [15, 14]]) put(a, b, 14, 'spot');
  for (const a of rg(0, 19)) put(a, 5, 12, 'guarda_vidro', KS);
  put(0, 6, 12, 'guarda_vidro', KW); put(19, 6, 12, 'guarda_vidro', KE);
  put(13, 6, 12, 'espreguicadeira', VW); put(14, 6, 12, 'espreguicadeira', VW);
  put(4, 6, 12, 'balcao_bar', VW); put(5, 6, 12, 'balcao_bar', VW); put(3, 6, 12, 'lanterna_m'); put(17, 6, 12, 'lanterna_m');
  slab(0, 19, 4, 17, 15, null);
  for (const a of [1, 5, 9, 13, 17]) put(a, 5, 14, 'varal_luz', KS);
  for (const [a, b] of [[3, 5], [10, 5], [16, 5]]) put(a, b, 14, 'spot');
  for (const [a, b, y, k] of SWITCHES) put(a, b, y, 'interruptor', k);

  /* ---------- coqueiros e praia ---------- */
  palm(-5, -1, -1, 8, -1, 0); palm(30, -4, -1, 9, 1, 0); palm(32, 6, -1, 8, 1, -1); palm(20, -9, -1, 7, 1, -1); palm(-5, 11, -1, 8, -1, 0);
  for (const [a, b, y] of [[6, -4, -1], [7, -5, -1], [7, -4, -1], [7, -4, 0]]) put(a, b, y, 'caixote');
  for (const [a, b] of [[2, -4], [3, -4], [2, -6]]) set(a, b, -1, 3);
  fill(18, 27, -9, -5, -2, -2, 10);
  return M;
}
// interruptores [a, b, y, rotação], um por ambiente (na ordem de ROOMS); o do lounge fica na frente do pilar de arenito
const SWITCHES = [[9, 9, 2, RT], [0, 7, 2, VW], [18, 6, 2, VW], [19, 9, 2, AW], [11, 13, 9, VW], [5, 12, 8, LT], [6, 6, 8, VW], [2, 14, 13, RT]];
const ROOMS = ['Cozinha', 'Lounge', 'Deck e piscina', 'Pergolado', 'Suíte', 'Banheiro', 'Varanda', 'Sala de jogos'];
// ambiente de cada luminária (coordenadas da vista: a, b, y)
function roomOf(a, b, y) {
  if (a <= -1) return 1;                                            // torre (lanterna do topo) vai com o lounge
  if (y >= 12) return 7;
  if (y >= 7) { if (a >= 1 && a <= 5 && b >= 8) return 5; if (a >= 7 && a <= 18 && b >= 8) return 4; return 6; }
  if (a >= 19 && b >= 8) return 3;
  if (a >= 9 && a <= 17 && b >= 8 && b <= 13) return 0;
  if (a <= 7 && b >= 2) return 1;
  return 2;
}
function decode(M) {
  const o = [];
  for (const [k, id] of M) { const y = (k % 64) - 16, t = Math.floor(k / 64), v = (t % 128) - 64, u = Math.floor(t / 128) - 64; o.push([u, v, y, id]); }
  return o;
}

// ---------- terreno: aplaina a praia (areia), tira coqueiros e capim, aplica a casa ----------
const { x: mx, z: mz } = SITE;
const idx = (x, y, z) => (y * 16 + (z & 15)) * 16 + (x & 15);
const ground = (x, z) => { const d = chunk(x >> 4, z >> 4); for (let y = H - 1; y > 0; y--) { const b = d[idx(x, y, z)]; if (b === 1 || b === 2 || b === 3 || b === 4 || b === 15 || b === 24) return y; } return 0; };
const gy = 25, FL = gy + 2;
console.log('casa de praia em', mx, mz, '· areia', gy, '· plataforma', FL);
const fin = new Map();
function fc(cx, cz) { const k = cx + ',' + cz; if (!fin.has(k)) fin.set(k, new Uint16Array(chunk(cx, cz))); return fin.get(k); }
const LOT = { u0: -10, u1: 36, v0: -14, v1: 24 }, MARGIN = 5;
for (let u = LOT.u0 - MARGIN; u <= LOT.u1 + MARGIN; u++) for (let v = LOT.v0 - MARGIN; v <= LOT.v1 + MARGIN; v++) {
  const x = mx + u, z = mz + v, d = fc(x >> 4, z >> 4), g0 = ground(x, z);
  if (g0 < 24) continue;                                                             // não mexe no mar
  const dd = Math.max(u < LOT.u0 ? LOT.u0 - u : u > LOT.u1 ? u - LOT.u1 : 0, v < LOT.v0 ? LOT.v0 - v : v > LOT.v1 ? v - LOT.v1 : 0);
  const t = Math.min(1, dd / MARGIN), s = t * t * (3 - 2 * t), th = Math.round(gy * (1 - s) + g0 * s);
  for (let y = 1; y <= th; y++) { const i = idx(x, y, z); if (d[i] === 0 || d[i] === 10 || MM.plants[d[i]] !== undefined || (d[i] >= 11 && d[i] <= 14)) d[i] = 4; }
  d[idx(x, th, z)] = 4;
  for (let y = th + 1; y < Math.min(H, th + 18); y++) d[idx(x, y, z)] = 0;
  const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;            // tufos de capim e grama seca na areia
  if (u < -1 || u > 35 || v < -2 || v > 27) { if (r < 0.06) d[idx(x, th + 1, z)] = 11; else if (r < 0.1) d[idx(x, th + 1, z)] = MM.plantK.grama_s; }
}
const BUILT = build();
for (const [u, v, y, id] of decode(BUILT)) {
  const x = mx + u, z = mz + v, Y = FL + y;
  if (Y < 1 || Y >= H) continue;
  fc(x >> 4, z >> 4)[idx(x, Y, z)] = id;
}

// ---------- fiação: todas as luminárias, agrupadas por ambiente, ligadas ao interruptor do ambiente ----------
const isLamp = (id) => MM.lampLike[id] || (MM.usage[id] && MM.usage[id].t === 'lamp');
const circuits = ROOMS.map((name, i) => ({ name, sw: [A(SWITCHES[i][0]), SWITCHES[i][1], SWITCHES[i][2]], lamps: [] }));
for (const [u, v, y, id] of decode(BUILT)) {
  if (!isLamp(id)) continue;
  const pr = MM.pair[id]; if (pr && pr.dy === -1) continue;                         // parte de cima de luminária alta: vai junto com a de baixo
  const cells = pr && pr.dy === 1 ? [[u, v, y], [u, v, y + 1]] : [[u, v, y]];
  circuits[roomOf(A(u), v, y)].lamps.push(cells);
}
const wiring = require('./wiring.js').routeCircuits((u, v, y) => BUILT.get(K(u, v, y)) || 0, circuits);
wiring.report.forEach((r) => console.log('  ' + r));

// ---------- junta ao mundo ----------
const edMap = new Map(world.edits.map(([k, pairs]) => [k, new Map(pairs)]));
let nEd = 0;
for (const [k, d] of fin) {
  const o = orig.get(k), [cx, cz] = k.split(',').map(Number), m = new Map();
  for (let i = 0; i < d.length; i++) if (d[i] !== o[i]) { m.set(i, d[i]); nEd++; }
  if (m.size) edMap.set(key(cx, cz), m); else edMap.delete(key(cx, cz));
}
world.edits = [...edMap].map(([k, m]) => [k, [...m]]);
world.wires = (world.wires || []).filter((w) => !String(w[1]).startsWith('praia:')).concat(wiring.cells.map(([u, v, y, c]) => [(mx + u) + ',' + (FL + y) + ',' + (mz + v), 'praia:' + c]));
world.name = 'Chalé na Neve + Praia';
world.marks = [
  { n: 'Chalé na Neve', x: -1310.5, y: 40.01, z: -395.5 },
  { n: 'Casa de Praia', x: mx + A(3) + 0.5, y: FL + 1, z: mz + 1.5 }
];
fs.writeFileSync(FILE, JSON.stringify(world));
console.log('casa de praia: edições', nEd, '· mundo com', world.edits.length, 'chunks editados ·', world.wires.length, 'células de fio ·', (fs.statSync(FILE).size / 1024).toFixed(0), 'KB');
