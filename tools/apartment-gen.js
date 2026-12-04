'use strict';
/* tools/apartment-gen.js — projeto do APARTAMENTO moderno (FERRAMENTA de build; NÃO faz parte do jogo). Usado por build-mansion-world.js (`node tools/build-mansion-world.js 2024 apartamento`).
   Coordenadas locais: u = leste(+)/oeste(-), v = profundidade (corredor do prédio = -v, varanda = +v), y = altura (0 = laje do piso do apartamento).
   O apartamento fica num andar elevado (podium de concreto) com corredor de acesso e varanda. Pé-direito de 4 blocos (y 1..4), portas duplas 2×3.

   PLANTA (interior u -8..9, v -5..4; paredes em u=-9/10 e v=-6/5):
      v=-6 ── corredor do prédio ── porta de entrada em u -1..0
      [ QUARTO CASAL  | HALL      | BANHEIRO  | LAVAND. ]   v -5..-1
      [ u -8..-4      | u -2..1   | u 3..6    | u 8..9  ]
      [ ESCRITÓRIO    | SALA (TV, sofá) · JANTAR · COZINHA em linha (u 7..9) ]   v 0..4 (escritório v 1..4)
      v=5 ── vidro piso a teto ── porta da varanda u 0..1 ── VARANDA v 6..9 (guarda-corpo de vidro em v=10) */
const fs = require('fs'), path = require('path');
const MM = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'models.js'), 'utf8') + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (key) => { const d = MM.byKey[key]; if (!d) throw new Error('modelo desconhecido: ' + key); return d; };
const KS = 0, KE = 1, KN = 2, KW = 3;                  // direção da FRENTE do móvel: +v, +u, -v, -u

const bounds = { U0: -14, U1: 14, V0: -16, V1: 14, YB: -8, YT: 12 };
const FL = 8;                                          // a laje do piso fica 8 blocos acima do terreno (podium do prédio)
const W = 98, G = 99, GLASS = 9;

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const set = (u, v, y, id) => { M.set(K(u, v, y + FL), id); };
  const rg = (a, b) => { const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(i); return o; };
  const fill = (u0, u1, v0, v1, y0, y1, id) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) for (const y of rg(y0, y1)) set(u, v, y, id); };
  const put = (u, v, y, key, k = 0) => { const d = def(key); set(u, v, y, d.ids[k]); if (d.tall) set(u, v, y + 1, d.top[k]); };
  const putRow = (u0, u1, v0, v1, y, key, k = 0) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) put(u, v, y, key, k); };
  const door = (u, v, y, axis, key) => {                // porta dupla 2×3: eixo 'z' corre ao longo de u, 'x' ao longo de v
    const d = def(key), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') set(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else set(u + c, v, y + r, d.ids[r][c][st]); }
  };

  /* ============================ PRÉDIO: podium, laje e teto ============================ */
  fill(-10, 11, -12, 11, -FL + 1, -1, G);                          // corpo do prédio (do terreno até o piso)
  fill(-10, 11, -12, 11, -2, -2, C.cqueim_d);                      // faixa de cimento queimado no pé do andar
  fill(-10, 11, -12, 11, 0, 0, G);                                 // laje (grafite por baixo)
  fill(-9, 10, -6, 10, 5, 5, W);                                   // teto do apartamento e da varanda
  fill(-10, 11, -12, -7, 5, 5, W);                                 // cobertura do corredor
  // pisos por ambiente
  fill(-8, -4, -5, -1, 0, 0, C.vin_n);                             // quarto casal
  fill(-8, -4, 1, 4, 0, 0, C.vin_c);                               // escritório
  fill(-2, 1, -5, -2, 0, 0, C.porc_c);                             // hall (Carrara)
  fill(-2, 6, -1, 4, 0, 0, C.vin_o);                               // sala e jantar
  fill(7, 9, 0, 4, 0, 0, C.porc_g);                                // cozinha
  fill(3, 6, -5, -2, 0, 0, C.porc_m);                              // banheiro
  fill(8, 9, -5, -1, 0, 0, C.porc_g);                              // lavanderia
  fill(7, 7, -5, -1, 0, 0, C.porc_g);
  fill(-9, 10, 6, 10, 0, 0, C.deck);                               // varanda: deck
  fill(-10, 11, -12, -7, 0, 0, C.cqueim);                          // corredor do prédio
  // forro de gesso por dentro
  fill(-8, 9, -5, 4, 5, 5, C.g_branco);

  /* ============================ PAREDES ============================ */
  for (const y of rg(1, 4)) {
    for (const u of rg(-9, 10)) { set(u, -6, y, W); }              // fundos (corredor)
    for (const v of rg(-6, 5)) { set(-9, v, y, v >= -5 && v <= -1 ? C.g_petro : W); set(10, v, y, W); }   // laterais (acento azul-petróleo no quarto casal)
    for (const v of rg(6, 9)) { set(-9, v, y, W); set(10, v, y, W); }                                     // laterais da varanda
    for (const u of rg(-9, 10)) set(u, 5, y, [-9, -3, 2, 7, 10].includes(u) ? G : GLASS);                 // fachada de vidro piso a teto com pilares
    for (const v of rg(-5, 4)) set(-3, v, y, v >= 1 ? C.ripado_n : C.g_branco);                           // parede da TV (ripado nogueira) / quarto casal
    for (const u of rg(-8, -4)) set(u, 0, y, C.g_branco);                                                 // entre quarto casal e escritório
    for (const v of rg(-5, -1)) { set(2, v, y, C.porc_c); set(7, v, y, C.porc_c); }                       // banheiro
    for (const u of rg(3, 6)) set(u, -1, y, C.porc_c);
    for (const u of rg(8, 9)) set(u, -1, y, C.g_branco);                                                  // lavanderia
    set(2, -1, y, C.porc_c); set(7, -1, y, C.porc_c);
  }
  // janelas (viram painéis finos com esquadria no pós-processamento)
  for (const v of rg(-5, -2)) for (const y of rg(2, 3)) set(-9, v, y, GLASS);   // quarto casal
  for (const v of rg(2, 3)) for (const y of rg(2, 3)) set(-9, v, y, GLASS);     // escritório
  // fundo da cozinha: faixa de porcelanato atrás da bancada
  for (const v of rg(0, 4)) { set(10, v, 1, W); set(10, v, 2, C.porc_c); set(10, v, 3, C.g_branco); set(10, v, 4, C.g_branco); }

  /* ============================ PORTAS (duplas 2×3) ============================ */
  door(-1, -6, 1, 'z', 'porta_c');                                 // entrada
  door(-3, -3, 1, 'x', 'porta_c');                                 // quarto casal
  door(-3, 3, 1, 'x', 'porta_c');                                  // escritório
  door(2, -4, 1, 'x', 'porta_w');                                  // banheiro
  door(8, -1, 1, 'z', 'porta_w');                                  // lavanderia
  door(0, 5, 1, 'z', 'porta_g');                                   // varanda

  /* ============================ QUARTO CASAL (u -8..-4, v -5..-1) ============================ */
  putRow(-6, -5, -1, -1, 1, 'cama_c_b', KN); putRow(-6, -5, -2, -2, 1, 'cama_p_b', KN);   // cama com a cabeceira na parede
  put(-7, -1, 1, 'criado_c', KN); put(-4, -1, 1, 'criado_c', KN);
  put(-7, -1, 3, 'arandela', KN); put(-4, -1, 3, 'arandela', KN);
  put(-6, -1, 3, 'quadro1', KN); put(-5, -1, 3, 'quadro2', KN);
  putRow(-7, -5, -5, -5, 1, 'guarda_c', KS);                       // guarda-roupa de 3 módulos na parede dos fundos
  put(-8, -3, 1, 'poltrona_cinza', KE); put(-8, -1, 1, 'planta');
  for (const u of [-6, -5]) for (const v of [-4, -3]) put(u, v, 1, 'tapete1');
  put(-6, -3, 4, 'spot'); put(-5, -3, 4, 'spot'); put(-6, -1, 4, 'spot');

  /* ============================ ESCRITÓRIO (u -8..-4, v 1..4) ============================ */
  put(-8, 2, 1, 'mesa_u_n'); put(-8, 3, 1, 'mesa_u_n'); put(-7, 2, 1, 'cadeira_cinza', KW);
  putRow(-6, -4, 1, 1, 1, 'estante', KS); putRow(-6, -4, 1, 1, 2, 'estante', KS);
  put(-5, 4, 1, 'poltrona_azul', KN); put(-8, 4, 1, 'planta'); put(-8, 1, 1, 'abajur');
  put(-6, 3, 4, 'spot'); put(-5, 2, 4, 'spot');

  /* ============================ HALL (u -2..1, v -5..-2) ============================ */
  putRow(-2, -2, -5, -4, 1, 'rack_c', KE); put(-2, -5, 2, 'espelho', KE); put(-2, -4, 2, 'espelho', KE);   // aparador com espelhos
  put(-2, -5, 3, 'quadro3', KE); put(1, -5, 1, 'planta'); put(1, -2, 1, 'planta');
  put(-1, -4, 4, 'plafon'); put(0, -3, 4, 'spot');

  /* ============================ SALA (u -2..2, v -1..4) ============================ */
  putRow(-2, -2, 1, 2, 1, 'rack_n', KE);                           // rack sob a TV
  put(-2, 1, 2, 'tvw_l', KE); put(-2, 2, 2, 'tvw_l', KE);          // TV grande de parede (ligada)
  put(-2, 1, 3, 'prateleira', KE); put(-2, 2, 3, 'prateleira', KE); put(-2, 4, 1, 'planta');
  put(1, 0, 1, 'sofa_d_cinza', KW); put(1, 1, 1, 'sofa_m_cinza', KW); put(1, 2, 1, 'sofa_e_cinza', KW);   // sofá de 3 lugares de frente para a TV
  put(0, 1, 1, 'centro_m_t');
  for (const [u, v] of [[-1, 0], [-1, 1], [-1, 2], [0, 0], [0, 2]]) put(u, v, 1, 'tapete2');
  put(0, 3, 1, 'poltrona_azul', KN); put(2, 3, 1, 'lum_piso'); put(2, -1, 1, 'planta');
  put(-1, 1, 4, 'spot'); put(-1, 3, 4, 'spot'); put(1, 3, 4, 'spot');

  /* ============================ JANTAR (u 3..6, v 0..4) ============================ */
  put(4, 1, 1, 'mesa_c_c', 0); put(4, 3, 1, 'mesa_c_c', 1); put(5, 3, 1, 'mesa_c_c', 2); put(5, 1, 1, 'mesa_c_c', 3);
  put(4, 2, 1, 'mesa_m_c'); put(5, 2, 1, 'mesa_m_c');
  put(3, 2, 1, 'cadeira_cinza', KE); put(6, 2, 1, 'cadeira_cinza', KW);
  put(4, 0, 1, 'cadeira_cinza', KS); put(5, 0, 1, 'cadeira_cinza', KS); put(4, 4, 1, 'cadeira_cinza', KN); put(5, 4, 1, 'cadeira_cinza', KN);
  put(4, 2, 3, 'pendente'); put(5, 2, 3, 'pendente');             // pendentes sobre a mesa (2 blocos)

  /* ============================ COZINHA (balcões em linha na parede leste, u=9) ============================ */
  put(9, 0, 1, 'geladeira', KW); put(9, 1, 1, 'baixo_c', KW); put(9, 2, 1, 'fogao', KW); put(9, 3, 1, 'pia_c', KW); put(9, 4, 1, 'baixo_c', KW);
  put(9, 3, 2, 'torneira', KW); put(9, 4, 2, 'microondas', KW);
  put(9, 2, 2, 'coifa', KW); put(9, 2, 3, 'duto'); put(9, 2, 4, 'duto');
  for (const v of [1, 3, 4]) { put(9, v, 2, 'aereo_c', KW); put(9, v, 3, 'aereot_c', KW); }   // suspensos a 1,5 m, em duas faixas
  put(9, 0, 3, 'aereot_c', KW);                                                                   // sobre a geladeira
  put(7, 0, 1, 'banqueta'); put(7, 1, 1, 'banqueta');              // bancada de apoio com banquetas
  put(8, 1, 4, 'plafon'); put(8, 3, 4, 'plafon');

  /* ============================ BANHEIRO (u 3..6, v -5..-2) ============================ */
  put(3, -5, 1, 'vaso', KS);
  put(4, -2, 1, 'pia_b', KN); put(5, -2, 1, 'pia_b', KN); put(4, -2, 2, 'torneira', KN); put(5, -2, 2, 'torneira', KN); put(4, -2, 3, 'espelho_banheiro', KN); put(5, -2, 3, 'espelho_banheiro', KN);
  for (const y of rg(1, 3)) { set(5, -5, y, GLASS); set(5, -4, y, GLASS); }          // box de vidro
  put(6, -5, 3, 'chuveiro', KW); put(3, -3, 1, 'planta');
  put(4, -4, 4, 'plafon'); put(6, -3, 4, 'spot');

  /* ============================ LAVANDERIA (u 8..9, v -5..-1) ============================ */
  put(9, -5, 1, 'lavadora', KW); put(9, -4, 1, 'baixo_b', KW); put(9, -3, 1, 'pia_b', KW); put(9, -3, 2, 'torneira', KW);
  for (const v of [-5, -4, -3]) { put(9, v, 2, 'aereo_b', KW); put(9, v, 3, 'aereot_b', KW); }
  put(8, -3, 4, 'plafon');

  /* ============================ VARANDA (v 6..9) ============================ */
  for (const u of rg(-9, 10)) set(u, 10, 1, GLASS);                // guarda-corpo de vidro
  put(-6, 7, 1, 'sofa_d_bege', KS); put(-5, 7, 1, 'sofa_m_bege', KS); put(-4, 7, 1, 'sofa_e_bege', KS);
  put(-5, 9, 1, 'centro_c_t'); put(-8, 9, 1, 'planta'); put(-8, 7, 1, 'lum_piso'); put(-2, 7, 1, 'poltrona_bege', KS);
  put(4, 8, 1, 'mesa_u_c'); put(3, 8, 1, 'cadeira_madeira', KE); put(5, 8, 1, 'cadeira_madeira', KW);
  for (const u of [-3, 1, 7, 9]) put(u, 9, 1, 'planta');
  put(-5, 8, 4, 'plafon'); put(4, 8, 4, 'plafon'); put(0, 7, 4, 'spot');

  /* ============================ CORREDOR DO PRÉDIO (v -11..-7) ============================ */
  for (const u of rg(-10, 11)) set(u, -12, 1, GLASS);              // guarda-corpo
  for (const u of [-8, -3, 2, 7]) put(u, -11, 1, 'planta');
  for (const u of [-6, 0, 6]) put(u, -9, 4, 'spot');
  put(-1, -8, 1, 'banqueta'); put(1, -8, 1, 'banqueta');

  // ---- pós-processamento: vidros viram painéis finos com esquadria ----
  const dec = (k) => { const y = (k % 64) - 16, t = (k - (k % 64)) / 64, v = (t % 128) - 64, u = (t - (t % 128)) / 128 - 64; return [u, v, y]; };
  const solidAt = (u, v, y) => { const q = M.get(K(u, v, y)); return q !== undefined && q !== 0; };
  const glassAt = (u, v, y) => M.get(K(u, v, y)) === GLASS;
  const todo = [];
  for (const [k, id] of M) {
    if (id !== GLASS) continue;
    const [u, v, y] = dec(k);
    const nu = solidAt(u - 1, v, y) + solidAt(u + 1, v, y), nv = solidAt(u, v - 1, y) + solidAt(u, v + 1, y);
    const below = glassAt(u, v, y - 1), above = glassAt(u, v, y + 1);
    const key = !below && !above ? 'vidro_faixa' : !below ? 'vidro_b' : above ? 'vidro_m' : 'vidro_t';
    todo.push([u, v, y, def(key).ids[nv > nu ? 1 : 0]]);
  }
  for (const [u, v, y, id] of todo) M.set(K(u, v, y), id);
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
// onde o jogador nasce (deslocamentos em relação ao centro do lote) e o que leva na mochila
const spawn = { du: 0, dv: -9.5, dy: FL + 1.01, yaw: Math.PI, pitch: -0.05 };
const kit = [[125, 1, 180], [112, 1, 180], [127, 1], [128, 1], [129, 1],
  ['c:porc_b', 64], ['c:porc_c', 64], ['c:vin_o', 64], ['c:cqueim', 64], ['c:g_branco', 64], ['c:tijolo_b', 64], ['c:ripado_o', 64], ['c:g3d', 64], ['c:cobogo', 32],
  ['baixo_c', 8], ['aereo_c', 8], ['pia_c', 2], ['fogao', 2], ['geladeira', 2], ['sofa_m_cinza', 8], ['poltrona_azul', 4], ['mesa_u_c', 4], ['cadeira_cinza', 8], ['cama_c_b', 4], ['guarda_c', 4],
  ['vaso', 2], ['espelho', 4], ['quadro1', 4], ['planta', 8], ['porta_c', 4], ['porta_g', 4], ['plafon', 8], ['spot', 32], ['pendente', 4]];
module.exports = { build, decode, bounds, MM, spawn, kit, name: 'Apartamento Moderno', id: 'w_apartamento_moderno_v2', file: 'apartamento-moderno-v2.json' };
