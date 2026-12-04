'use strict';
/* tools/apartment2-gen.js — APARTAMENTO ACONCHEGANTE (estilo japandi: madeira clara e canelada, bouclé, travertino, cortinas, plantas, luz quente).
   FERRAMENTA de build; usado por `node tools/build-mansion-world.js 2024 aconchegante`. Coordenadas: u = leste(+), v = profundidade (corredor = -v, varanda = +v), y = altura (0 = laje do piso).
   Pé-direito de 4 blocos, portas duplas 2×3, andar elevado com corredor de acesso e varanda.

   PLANTA (interior u -8..9, v -5..4):
      v=-6 ── corredor do prédio ── porta de entrada em u -1..0
      [ QUARTO        | HALL     | COZINHA com ilha (u 3..9) + JANTAR              ]   v -5..-1  (a cozinha segue pelo fundo)
      [ BANHEIRO      | SALA (TV canelada, sofá bouclé, tapete) | JANTAR (mesa de 3×2)]   v 0..4
      v=5 ── vidro piso a teto com cortinas ── porta da varanda u 0..1 ── VARANDA v 6..9 */
const fs = require('fs'), path = require('path');
const MM = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'models.js'), 'utf8') + '\nreturn makeModels();')();
const C = MM.cubes;
const def = (key) => { const d = MM.byKey[key]; if (!d) throw new Error('modelo desconhecido: ' + key); return d; };
const KS = 0, KE = 1, KN = 2, KW = 3;                  // direção da FRENTE do móvel: +v, +u, -v, -u

const bounds = { U0: -14, U1: 15, V0: -16, V1: 14, YB: -8, YT: 12 };
const FL = 8;
const W = 98, G = 99, GLASS = 9;

function build() {
  const M = new Map();
  const K = (u, v, y) => ((u + 64) * 128 + (v + 64)) * 64 + (y + 16);
  const set = (u, v, y, id) => { M.set(K(u, v, y + FL), id); };
  const rg = (a, b) => { const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(i); return o; };
  const fill = (u0, u1, v0, v1, y0, y1, id) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) for (const y of rg(y0, y1)) set(u, v, y, id); };
  const put = (u, v, y, key, k = 0) => { const d = def(key); set(u, v, y, d.ids[k]); if (d.tall) set(u, v, y + 1, d.top[k]); };
  const putRow = (u0, u1, v0, v1, y, key, k = 0) => { for (const u of rg(u0, u1)) for (const v of rg(v0, v1)) put(u, v, y, key, k); };
  const door = (u, v, y, axis, key) => {
    const d = def(key), st = axis === 'x' ? 2 : 0;
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { if (axis === 'x') set(u, v + (d.cols - 1 - c), y + r, d.ids[r][c][st]); else set(u + c, v, y + r, d.ids[r][c][st]); }
  };

  /* ============================ PRÉDIO ============================ */
  fill(-10, 11, -12, 11, -FL + 1, -1, G);
  fill(-10, 11, -12, 11, -2, -2, C.cqueim_d);
  fill(-10, 11, -12, 11, 0, 0, G);
  fill(-9, 10, -6, 10, 5, 5, W);                                   // teto do apartamento e da varanda
  fill(-10, 11, -12, -7, 5, 5, W);                                 // cobertura do corredor
  fill(-8, 9, -5, 4, 5, 5, C.g_branco);                            // forro de gesso
  // pisos: carvalho nos ambientes de estar, terrazzo na cozinha, travertino no hall e banheiro
  fill(-8, -4, -5, -1, 0, 0, C.vin_o);                             // quarto
  fill(-8, -4, 1, 4, 0, 0, C.travertino);                          // banheiro
  fill(-2, 1, -5, -2, 0, 0, C.travertino);                         // hall
  fill(-2, 9, -1, 4, 0, 0, C.vin_o);                               // sala e jantar
  fill(2, 9, -5, -2, 0, 0, C.terrazzo);                            // cozinha
  fill(-9, 10, 6, 10, 0, 0, C.deck);                               // varanda
  fill(-10, 11, -12, -7, 0, 0, C.cqueim);                          // corredor

  /* ============================ PAREDES ============================ */
  for (const y of rg(1, 4)) {
    for (const u of rg(-9, 10)) set(u, -6, y, W);                                                       // fundos (lado do corredor)
    for (const v of rg(-6, 5)) { set(-9, v, y, W); set(10, v, y, W); }                                  // laterais
    for (const v of rg(6, 9)) { set(-9, v, y, W); set(10, v, y, W); }                                   // laterais da varanda
    for (const u of rg(-9, 10)) set(u, 5, y, [-9, -3, 4, 10].includes(u) ? G : (u >= -8 && u <= -4 ? C.g_areia : GLASS));   // fachada de vidro; banheiro fechado (privacidade)
    for (const v of rg(-5, 4)) set(-3, v, y, v >= 0 ? C.canelado_o : C.g_branco);                        // parede da TV canelada / quarto
    for (const u of rg(-8, -4)) set(u, 0, y, C.g_areia);                                                // quarto | banheiro
  }
  for (const y of rg(2, 3)) { set(-9, -1, y, GLASS); for (const v of rg(1, 2)) set(-9, v, y, GLASS); }    // janelas: quarto e banheiro (sobre a banheira)
  for (const v of rg(1, 3)) for (const y of rg(2, 3)) set(10, v, y, GLASS);                              // janela do jantar
  // revestimento atrás da bancada: travertino do piso ao nível dos armários
  for (const u of rg(3, 9)) { set(u, -6, 1, C.travertino); set(u, -6, 2, C.travertino); }
  // interior do quarto: parede da cabeceira em areia
  for (const v of rg(-5, -1)) for (const y of rg(1, 4)) if (!(v === -1 && (y === 2 || y === 3))) set(-9, v, y, C.g_areia);

  /* ============================ PORTAS ============================ */
  door(-1, -6, 1, 'z', 'porta_c');                                 // entrada (carvalho)
  door(-3, -3, 1, 'x', 'porta_c');                                 // quarto
  door(-3, 2, 1, 'x', 'porta_w');                                  // banheiro
  door(0, 5, 1, 'z', 'porta_g');                                   // varanda

  /* ============================ QUARTO (u -8..-4, v -5..-1) ============================ */
  putRow(-8, -8, -4, -3, 1, 'cama_c_b', KE); putRow(-7, -7, -4, -3, 1, 'cama_p_b', KE);   // cama king, cabeceira na parede oeste
  put(-8, -5, 1, 'criado_c', KE); put(-8, -2, 1, 'criado_c', KE);
  put(-8, -5, 3, 'arandela', KE); put(-8, -2, 3, 'arandela', KE);
  put(-8, -4, 3, 'quadro1', KE); put(-8, -3, 3, 'quadro2', KE);
  putRow(-6, -4, -1, -1, 1, 'guarda_c', KN);                       // guarda-roupa de 3 módulos na parede do banheiro
  put(-6, -4, 1, 'banco', KE); put(-6, -3, 1, 'banco', KE);        // banco aos pés da cama
  put(-4, -5, 1, 'poltrona_boucle', KS); put(-5, -5, 1, 'planta');
  for (const v of [-4, -3]) for (const u of [-5, -4]) put(u, v, 1, 'tapete1');
  put(-8, -1, 1, 'cortina', KE);                                   // cortina de linho na janela
  put(-6, -3, 4, 'plafon');

  /* ============================ BANHEIRO (u -8..-4, v 1..4) ============================ */
  put(-8, 1, 1, 'banheira_e', KS); put(-7, 1, 1, 'banheira_d', KS);          // banheira de 2 m sob a janela
  put(-8, 1, 3, 'chuveiro', KS);
  put(-4, 1, 1, 'vaso', KS);
  put(-7, 4, 1, 'pia_c', KN); put(-6, 4, 1, 'pia_c', KN); put(-7, 4, 2, 'torneira', KN); put(-6, 4, 2, 'torneira', KN);
  put(-7, 4, 3, 'espelho_banheiro', KN); put(-6, 4, 3, 'espelho_banheiro', KN);
  put(-8, 3, 1, 'planta'); put(-5, 4, 1, 'vaso_decor'); put(-6, 2, 1, 'tapete1'); put(-5, 2, 1, 'tapete1');
  put(-8, 2, 1, 'cortina', KE);
  put(-6, 2, 4, 'spot'); put(-5, 3, 4, 'spot');

  /* ============================ HALL (u -2..1, v -5..-2) ============================ */
  putRow(-2, -2, -5, -4, 1, 'aparador', KE);                       // aparador canelado
  put(-2, -5, 2, 'espelho', KE); put(-2, -4, 2, 'quadro3', KE);
  put(1, -5, 1, 'planta'); put(1, -2, 1, 'vaso_decor'); put(-1, -5, 4, 'plafon');
  put(0, -3, 1, 'tapete2'); put(-1, -3, 1, 'tapete2'); put(-1, -2, 1, 'tapete2'); put(0, -2, 1, 'tapete2');

  /* ============================ SALA (u -2..3, v 0..4) ============================ */
  putRow(-2, -2, 1, 3, 1, 'rack_c', KE);                           // rack baixo sob a TV
  put(-2, 2, 2, 'tvw_l', KE);                                      // TV de parede ligada
  put(-2, 1, 3, 'prateleira', KE); put(-2, 3, 3, 'prateleira', KE); put(-2, 4, 1, 'planta'); put(-2, 0, 1, 'vaso_decor');
  put(1, 0, 1, 'sofa_d_boucle', KW); put(1, 1, 1, 'sofa_m_boucle', KW); put(1, 2, 1, 'sofa_m_boucle', KW); put(1, 3, 1, 'sofa_e_boucle', KW);   // sofá bouclé de 4 módulos
  put(0, 2, 1, 'centro_c_t');
  for (const [u, v] of [[-1, 0], [-1, 1], [-1, 2], [-1, 3], [0, 0], [0, 1], [0, 3]]) put(u, v, 1, 'tapete2');
  put(2, 3, 1, 'mesa_lateral'); put(2, 0, 1, 'lum_piso'); put(0, 4, 1, 'pufe'); put(-1, 4, 1, 'poltrona_cognac', KN);
  put(2, 4, 1, 'planta');
  for (const u of [-2, -1, 2, 3]) put(u, 4, 1, 'cortina', KN);     // cortinas de linho ladeando a porta da varanda
  put(-1, 2, 4, 'spot'); put(0, 4, 4, 'spot');

  /* ============================ COZINHA (balcão no fundo, v=-5; ilha verde-sálvia em v=-3) ============================ */
  put(3, -5, 1, 'geladeira', KS); put(4, -5, 1, 'baixo_f', KS); put(5, -5, 1, 'fogao', KS); put(6, -5, 1, 'baixo_f', KS); put(7, -5, 1, 'pia_f', KS); put(8, -5, 1, 'gaveta_f', KS); put(9, -5, 1, 'baixo_f', KS);
  put(7, -5, 2, 'torneira', KS); put(9, -5, 2, 'microondas', KS);
  put(5, -5, 2, 'coifa', KS); put(5, -5, 3, 'duto'); put(5, -5, 4, 'duto');
  for (const u of [4, 6, 7, 8, 9]) { put(u, -5, 2, 'aereo_f', KS); put(u, -5, 3, 'aereot_f', KS); }
  put(3, -5, 3, 'aereot_f', KS);
  for (const u of [5, 6, 7]) put(u, -3, 1, 'baixo_v', KS);          // ilha com 3 m de tampo de quartzo
  put(5, -2, 1, 'banqueta'); put(7, -2, 1, 'banqueta');
  put(6, -3, 3, 'pendente'); put(5, -3, 4, 'spot');
  put(9, -2, 1, 'lavaloucas', KW); put(9, -3, 1, 'planta');

  /* ============================ JANTAR (u 4..8, v 0..4) ============================ */
  put(5, 1, 1, 'mesa_c_n', 0); put(5, 2, 1, 'mesa_c_n', 1); put(7, 2, 1, 'mesa_c_n', 2); put(7, 1, 1, 'mesa_c_n', 3);
  put(6, 1, 1, 'mesa_m_n'); put(6, 2, 1, 'mesa_m_n');
  put(5, 0, 1, 'cadeira_palha', KS); put(7, 0, 1, 'cadeira_palha', KS); put(5, 3, 1, 'cadeira_palha', KN); put(7, 3, 1, 'cadeira_palha', KN);
  put(4, 1, 1, 'cadeira_palha', KE); put(8, 2, 1, 'cadeira_palha', KW);
  put(6, 1, 3, 'pendente'); put(6, 2, 3, 'pendente');
  put(4, 3, 1, 'tapete2'); put(8, 3, 1, 'planta'); put(9, 1, 1, 'aparador', KW); put(9, 2, 1, 'aparador', KW);
  put(9, 1, 3, 'quadro1', KW); put(9, 2, 3, 'quadro2', KW);

  /* ============================ VARANDA (v 6..9) ============================ */
  for (const u of rg(-9, 10)) set(u, 10, 1, GLASS);
  put(-6, 8, 1, 'poltrona_cognac', KE); put(-4, 8, 1, 'poltrona_cognac', KW); put(-5, 8, 1, 'mesa_lateral'); put(-5, 9, 1, 'pufe');
  put(3, 8, 1, 'banco', KS); put(5, 8, 1, 'mesa_lateral'); put(4, 8, 1, 'mesa_lateral');
  for (const u of [-8, -2, 0, 2, 6, 8]) put(u, 9, 1, 'planta');
  put(-8, 7, 1, 'vaso_decor'); put(9, 7, 1, 'vaso_decor'); put(-5, 7, 1, 'lum_piso'); put(7, 7, 1, 'lum_piso');
  put(-5, 8, 4, 'plafon'); put(4, 8, 4, 'plafon');

  /* ============================ CORREDOR DO PRÉDIO ============================ */
  for (const u of rg(-10, 11)) set(u, -12, 1, GLASS);
  for (const u of [-8, -3, 2, 7]) put(u, -11, 1, 'planta');
  for (const u of [-6, 0, 6]) put(u, -9, 4, 'spot');
  put(-1, -8, 1, 'banco', KN); put(1, -8, 1, 'banco', KN);

  // ---- sancas de LED (luz indireta) no alto das paredes: sala, quarto, hall, banheiro e jantar ----
  for (const v of rg(0, 4)) put(-2, v, 4, 'sanca', KE);
  for (const v of rg(-5, -1)) put(-8, v, 4, 'sanca', KE);
  for (const v of rg(-5, -2)) put(-2, v, 4, 'sanca', KE);
  for (const v of rg(1, 4)) put(-8, v, 4, 'sanca', KE);
  for (const v of rg(0, 4)) put(9, v, 4, 'sanca', KW);
  for (const u of rg(2, 9)) put(u, 4, 4, 'sanca', KN);

  // ---- só luz INDIRETA ligada: spots, plafons e pendentes (luz direta) ficam apagados; sancas, abajures, arandelas e luminárias de piso acesas ----
  const offOf = new Map();
  for (const key of ['spot', 'plafon', 'pendente']) {
    const on = def(key), off = def(key + '_off');
    for (let k = 0; k < on.ids.length; k++) { offOf.set(on.ids[k], off.ids[k]); if (on.tall) offOf.set(on.top[k], off.top[k]); }
  }
  for (const [k, id] of M) if (offOf.has(id)) M.set(k, offOf.get(id));

  // ---- vidros viram painéis finos com esquadria ----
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
const spawn = { du: 0, dv: -9.5, dy: FL + 1.01, yaw: Math.PI, pitch: -0.05 };
const kit = [[125, 1, 180], [112, 1, 180], [127, 1], [128, 1], [129, 1],
  ['c:vin_o', 64], ['c:travertino', 64], ['c:terrazzo', 64], ['c:g_branco', 64], ['c:g_areia', 64], ['c:canelado_o', 64], ['c:canelado_n', 64], ['c:concreto_ap', 64], ['c:porc_c', 64],
  ['baixo_f', 8], ['aereo_f', 8], ['pia_f', 2], ['fogao', 2], ['geladeira', 2], ['sofa_m_boucle', 8], ['poltrona_cognac', 4], ['mesa_c_n', 8], ['cadeira_palha', 8], ['cama_c_b', 4],
  ['guarda_c', 4], ['cortina', 8], ['pufe', 4], ['mesa_lateral', 4], ['aparador', 2], ['vaso_decor', 8], ['planta', 8], ['pendente', 4], ['abajur', 4], ['lum_piso', 4]];
module.exports = { build, decode, bounds, MM, spawn, kit, name: 'Apartamento Aconchegante', id: 'w_apartamento_aconchegante_v2', file: 'apartamento-aconchegante-v2.json' };
