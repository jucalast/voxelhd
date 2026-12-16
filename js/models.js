'use strict';
/* models.js — blocos 3D compostos por caixas: móveis, eletros, portas com batente, janelas, luminárias, revestimentos.
   makeModels() é PURO (sem globais): roda na página (config.js) e dentro do Web Worker (o código-fonte da função vai no Blob).
   Medidas em CENTÍMETROS reais (1 bloco = 100 cm), resolução interna de 1/64 de bloco (≈1,6 cm). Cada caixa: bx(x0,y0,z0, x1,y1,z1, material).
   Pode sair do bloco (y negativo = afundado no balcão/tapete abaixo; y > 100 = sobe para o bloco de cima): o desenho usa viés de posição.
   Faces de cada caixa, nesta ordem: +x, -x, +y, -y, +z (frente), -z (fundo). A "frente" do móvel é +z (rotação 0); as rotações 1,2,3 apontam a frente para +x, -z, -x.
   Medidas de referência (pesquisa): bancada 90 cm × 60 cm de profundidade, armário aéreo 33 cm de profundidade, geladeira ~90×70×180, cooktop 60 cm,
   forno 60 cm, sofá de 3 lugares ~90 cm de profundidade com assento a 43 cm, mesa de jantar 75 cm de altura, cadeira com assento a 45 cm,
   colchão ~25 cm sobre estrado ~35 cm, vaso sanitário ~38×70 com assento a 41 cm, bancada de banheiro ~85 cm, banheira ~170×75×55, TV 43" ~96×54 cm. */
function makeModels() {
  const TEXN = [
    'porc_b', 'porc_g', 'porc_c', 'porc_m', 'vin_o', 'vin_n', 'vin_c', 'cqueim', 'cqueim_d', 'deck',
    'g_branco', 'g_cinza', 'g_areia', 'g_sage', 'g_petro', 'g_terra', 'g_grafite', 'tijolo_b', 'ripado_o', 'ripado_n', 'g3d', 'cobogo',
    'quartz_b', 'granito_p',
    'laca_b', 'carv', 'nogueira', 'laca_g',
    'inox', 'preto', 'cromo', 'latao', 'ceram', 'vidro_p',
    'tec_cinza', 'tec_bege', 'couro_p', 'tec_azul', 'tec_branco',
    'cook_top', 'oven_front', 'micro_front', 'fridge_b', 'fridge_t', 'washer_front', 'tv_off',
    'mirror', 'art1', 'art2', 'art3', 'rug1', 'rug2',
    'door_c_b', 'door_c_t', 'door_w_b', 'door_w_t', 'door_g_b', 'door_g_t',
    'glass_pane', 'leaf',
    'canelado_o', 'canelado_n', 'travertino', 'terrazzo', 'concreto_ap', 'boucle', 'couro_c', 'veludo_v', 'laca_sage', 'laca_areia', 'palhinha',
    'tijolo_r', 'azulejo', 'rg00', 'rg10', 'rg20', 'rg01', 'rg11', 'rg21', 'rg02', 'rg12', 'rg22', 'forro_t', 'piso_t', 'viga_t', 'conc_pol', 'conc_esc', 'tijolo_g', 'tec_grafite', 'manta', 'almof_p', 'rug_l', 'forro_l', 'marm_n', 'pedra_p', 'nog_v', 'mad_lisa', 'aco_esc',
    'tronco_h', 'coluna_h',
    'barro', 'argila_v', 'lama', 'terra_b', 'areia_v', 'arenito_v', 'calcario', 'granito', 'diorito', 'andesito', 'basalto', 'obsidiana', 'gelo', 'feno', 'musgo', 'bet_cs', 'bet_an', 'bet_tb', 'bet_fl', 'pin_cs', 'pin_an', 'pin_tb', 'pin_fl', 'aca_cs', 'aca_an', 'aca_tb', 'aca_fl', 'cer_cs', 'cer_an', 'cer_tb', 'cer_fl', 'cav_cs', 'cav_an', 'cav_tb', 'cav_fl', 'tulipa_v', 'tulipa_r', 'margarida', 'lavanda', 'centaurea', 'orquidea', 'moita', 'cogu_v', 'cogu_m', 'grama_s', 'lentilha', 'vitoria', 'taboa', 'barba', 'tronco_coq', 'folha_coq', 'tec_listra', 'tec_turq', 'tec_padrao', 'juta', 'toalha', 'arenito_e', 'pastilha_aqua',                                   // tronco/coluna deitados (veios na horizontal)
    'asfalto_rach', 'calcada_q', 'reboco_caido', 'mofo', 'entulho', 'tapume', 'conc_sujo', 'conc_musgo', 'gesso_sujo', 'tijolo_sujo', 'tinta_verm_v', 'tinta_amar_v', 'tinta_azul_v', 'queimado', 'azulejo_sujo', 'piso_ruina', 'taco_velho',   // cidade abandonada: CUBOS (camada < 256)
    'led', 'ledg', 'ambar', 'lant', 'shade', 'tv_on', 'cook_on',            // emissivas (grupo contíguo: o shader testa o intervalo led..cook_on)
    // texturas SÓ de modelos (a camada de modelo tem 16 bits; a de cubo tem 8, por isso os cubos ficam antes): cidade abandonada (textures-urban.js)
    'ferrugem', 'car_verm', 'car_azul', 'car_branco', 'car_amarelo', 'car_verde', 'car_queimado', 'pneu', 'vidro_trinc', 'lanterna', 'metal_poste', 'lixeira_verde', 'madeira_podre',
    'placa_pare', 'placa_rua', 'placa_perigo', 'placa_vende', 'zebrada', 'cone', 'tela_arame', 'outdoor_rasgado', 'graf_a', 'graf_b', 'graf_x', 'cartaz', 'rachadura', 'umidade', 'teia', 'oleo',
    'hera_v'                                                              // hera das trepadeiras (folhinhas em camadas)
  ];
  const LAY0 = 51, L = {};
  TEXN.forEach((n, i) => { L[n] = LAY0 + i; });
  const LEG = { mogno: 45, mogno_b: 47, mogno_t: 48, dirt: 2 };    // camadas antigas
  const lay = (n) => { const v = typeof n === 'number' ? n : (n in L ? L[n] : LEG[n]); if (v === undefined) throw new Error('camada desconhecida: ' + n); return v; };
  const FI = { e: 0, w: 1, t: 2, b: 3, s: 4, n: 5 };
  const pk = (a, b) => (a !== undefined ? a : b);

  const U = 64;                                                   // unidades por bloco
  const cm = (v) => Math.round(v * 0.64);                         // cm -> 64avos de bloco
  // caixa em centímetros: bx(x0,y0,z0,x1,y1,z1, material | {all,side,e,w,t,b,s,n,fit:'st',nc})  — fit = a textura cobre a face inteira (arte de eletro, quadro)
  function bx(x0, y0, z0, x1, y1, z1, sp) {
    const o = typeof sp === 'string' ? { all: sp } : sp;
    const side = pk(o.side, o.all);
    const l = [pk(o.e, side), pk(o.w, side), pk(o.t, o.all), pk(o.b, o.all), pk(o.s, side), pk(o.n, side)].map(lay);
    let fit = 0; if (o.fit) for (const c of o.fit) fit |= 1 << FI[c];
    const a = [cm(x0), cm(y0), cm(z0), cm(x1), cm(y1), cm(z1)];
    for (let i = 0; i < 3; i++) if (a[i + 3] <= a[i]) a[i + 3] = a[i] + 1;
    return { b: a, l, fit, k: 0, nc: !!o.nc };
  }
  const FMAP = [null, { 0: 5, 1: 4, 4: 0, 5: 1 }, { 0: 1, 1: 0, 4: 5, 5: 4 }, { 0: 4, 1: 5, 4: 1, 5: 0 }];
  function rot(bo, k) {
    if (k === 0) return bo;
    const [x0, y0, z0, x1, y1, z1] = bo.b;
    const nb = k === 1 ? [z0, y0, U - x1, z1, y1, U - x0] : k === 2 ? [U - x1, y0, U - z1, U - x0, y1, U - z0] : [U - z1, y0, x0, U - z0, y1, x1];
    const nl = bo.l.slice(), m = FMAP[k]; let nf = bo.fit & 12;
    for (let i = 0; i < 6; i++) if (m[i] !== undefined) { nl[m[i]] = bo.l[i]; if (bo.fit & (1 << i)) nf |= 1 << m[i]; }
    return { b: nb, l: nl, fit: nf, k, nc: bo.nc };
  }

  const box = {}, nm = {}, canon = {}, emit = {}, hard = {}, tool = {}, pair = {}, toggle = {}, item = {}, items = [], cubes = {}, blk = {}, trans = {}, byKey = {};
  const usage = {}, alt = {}, doorOf = {}, station = {};   // usage[id] = {t: tipo de uso, k: rotação, h: altura do assento} · alt = variante ligada/desligada · doorOf = peça de porta · station = bancada(18)/fogão(19)

  // ids ESTÁVEIS: cada definição guarda o id base em FROZEN (nunca muda); definições novas ganham ids a partir de `fresh`. Assim mundos salvos
  // continuam válidos quando móveis são redesenhados ou novos são adicionados (nunca reordene nem apague chaves de FROZEN).
  const FROZEN = {"c:porc_b":200,"c:porc_g":201,"c:porc_c":202,"c:porc_m":203,"c:vin_o":204,"c:vin_n":205,"c:vin_c":206,"c:cqueim":207,"c:cqueim_d":208,"c:deck":209,"c:g_branco":210,"c:g_cinza":211,"c:g_areia":212,"c:g_sage":213,"c:g_petro":214,"c:g_terra":215,"c:g_grafite":216,"c:tijolo_b":217,"c:ripado_o":218,"c:ripado_n":219,"c:g3d":220,"c:cobogo":221,"baixo_b":222,"gaveta_b":226,"aereo_b":230,"torre_b":234,"torre_b^":238,"pia_b":242,"baixo_c":246,"gaveta_c":250,"aereo_c":254,"torre_c":258,"torre_c^":262,"pia_c":266,"baixo_g":270,"gaveta_g":274,"aereo_g":278,"torre_g":282,"torre_g^":286,"pia_g":290,"tampo_q":294,"tampo_g":295,"tampo_c":296,"cooktop":297,"fogao":298,"cooktop_on":302,"fogao_on":303,"forno_torre":307,"forno_torre^":311,"geladeira":315,"geladeira^":319,"lavadora":323,"microondas":327,"coifa":331,"duto":335,"torneira":336,"sofa_m_cinza":340,"sofa_e_cinza":344,"sofa_d_cinza":348,"sofa_ce_cinza":352,"sofa_cd_cinza":356,"sofa_m_bege":360,"sofa_e_bege":364,"sofa_d_bege":368,"sofa_ce_bege":372,"sofa_cd_bege":376,"sofa_m_preto":380,"sofa_e_preto":384,"sofa_d_preto":388,"sofa_ce_preto":392,"sofa_cd_preto":396,"poltrona_cinza":400,"poltrona_bege":404,"poltrona_preto":408,"poltrona_azul":412,"cadeira_madeira":416,"cadeira_cinza":420,"cadeira_branca":424,"cadeira_couro":428,"banqueta":432,"mesa_u_c":433,"mesa_c_c":434,"mesa_m_c":438,"mesa_u_n":439,"mesa_c_n":440,"mesa_m_n":444,"mesa_u_b":445,"mesa_c_b":446,"mesa_m_b":450,"centro_m":451,"centro_c":452,"centro_m_t":453,"centro_c_t":454,"rack_c":455,"rack_n":459,"rack_b":463,"tv":467,"tv_l":471,"tvw":475,"tvw_l":479,"estante":483,"prateleira":487,"tapete1":491,"tapete2":492,"espelho":493,"quadro1":497,"quadro2":501,"quadro3":505,"planta":509,"cama_c_b":510,"cama_p_b":514,"cama_c_c":518,"cama_p_c":522,"cama_c_a":526,"cama_p_a":530,"criado_c":534,"criado_n":538,"criado_b":542,"guarda_c":546,"guarda_c^":550,"guarda_b":554,"guarda_b^":558,"guarda_e":562,"guarda_e^":566,"vaso":570,"cuba":574,"chuveiro":578,"banheira_e":582,"banheira_d":586,"banheira_m":590,"spot":594,"spot_off":595,"plafon":596,"plafon_off":597,"pendente":598,"pendente^":599,"pendente_off":600,"pendente_off^":601,"abajur":602,"abajur_off":603,"arandela":604,"arandela_off":608,"lum_piso":612,"lum_piso_off":613,"janela":614,"vidro_faixa":618,"vidro_b":622,"vidro_m":626,"vidro_t":630,"vidro_pilar":634,"porta_c":638,"porta_w":662,"porta_g":686};
  let fresh = 710;
  const alloc = (key, n) => { if (FROZEN[key] !== undefined) return FROZEN[key]; const b = fresh; fresh += n; return b; };

  // slabs/escadas antigos (ids 42..89) entram no mesmo sistema (caixas em 64avos)
  {
    const MATS = [[8, 8, 8], [9, 9, 9], [28, 28, 28], [37, 37, 37], [45, 45, 45], [17, 17, 17], [40, 40, 40], [27, 27, 27]];
    const UP = [[32, 32, 0, 64, 64, 64], [0, 32, 0, 32, 64, 64], [0, 32, 32, 64, 64, 64], [0, 32, 0, 64, 64, 32]];
    const mk = (b, m) => ({ b, l: [m[2], m[2], m[0], m[1], m[2], m[2]], fit: 0, k: 0, nc: false });
    for (let m = 0; m < MATS.length; m++) for (let k = 0; k < 6; k++) {
      const id = 42 + m * 6 + k, mt = MATS[m];
      box[id] = k === 0 ? [mk([0, 0, 0, 64, 32, 64], mt)] : k === 1 ? [mk([0, 32, 0, 64, 64, 64], mt)] : [mk([0, 0, 0, 64, 32, 64], mt), mk(UP[k - 2], mt)];
    }
  }

  function reg(key, name, cat, bl, o) {
    o = o || {};
    const n = o.rot ? 4 : 1, ids = [], base = alloc(key, n);
    for (let k = 0; k < n; k++) {
      const id = base + k; ids.push(id);
      box[id] = bl.map((b) => rot(b, k)); nm[id] = name; canon[id] = ids[0];
      if (o.emit) emit[id] = o.emit; hard[id] = pk(o.hard, 1.0); tool[id] = o.tool || 'axe';
      if (o.use) usage[id] = { t: o.use, k, h: o.h || 0, kind: o.kind };
      if (o.st) station[id] = o.st;
    }
    const d = { key, name, cat, ids, rot: !!o.rot, wall: !!o.wall, tall: false, door: false };
    item[ids[0]] = d; items.push({ id: ids[0], name, cat }); byKey[key] = d;
    return d;
  }
  function regTall(key, name, cat, bl, tl, o) {
    o = o || {};
    const d = reg(key, name, cat, bl, o), top = [], tb = alloc(key + '^', d.ids.length);
    for (let k = 0; k < d.ids.length; k++) {
      const id = tb + k; top.push(id);
      box[id] = tl.map((b) => rot(b, k)); nm[id] = name; canon[id] = d.ids[0];
      if (o.emit) emit[id] = o.emit; hard[id] = pk(o.hard, 1.0); tool[id] = o.tool || 'axe';
      if (o.use) usage[id] = { t: o.use, k, h: o.h || 0, kind: o.kind };
      if (o.st) station[id] = o.st;
      pair[d.ids[k]] = { dy: 1 }; pair[id] = { dy: -1 };
    }
    d.tall = true; d.top = top; return d;
  }
  // liga duas definições (ligada/desligada): alt[id] aponta para o par; a variante `b` some da paleta e solta o item de `a`
  function link(a, b, hide) {
    for (let k = 0; k < a.ids.length; k++) {
      alt[a.ids[k]] = b.ids[k]; alt[b.ids[k]] = a.ids[k];
      if (a.tall) { alt[a.top[k]] = b.top[k]; alt[b.top[k]] = a.top[k]; }
    }
    if (hide) {
      for (let k = 0; k < b.ids.length; k++) { canon[b.ids[k]] = a.ids[0]; if (b.tall) canon[b.top[k]] = a.ids[0]; }
      delete item[b.ids[0]];
      const i = items.findIndex((x) => x.id === b.ids[0]); if (i >= 0) items.splice(i, 1);
    }
  }
  function cube(key, name, cat, tex, o) {
    o = o || {};
    const id = alloc('c:' + key, 1), l = lay(tex);
    blk[id] = [o.top ? lay(o.top) : l, o.bottom ? lay(o.bottom) : l, l]; nm[id] = name; canon[id] = id; hard[id] = pk(o.hard, 2.5); tool[id] = o.tool || 'pick';
    if (o.trans) trans[id] = 1;
    items.push({ id, name, cat }); cubes[key] = id;
    return id;
  }

  /* ============================ REVESTIMENTOS (cubos) ============================ */
  const FLOORS = [['porc_b', 'Porcelanato branco polido'], ['porc_g', 'Porcelanato cinza concreto'], ['porc_c', 'Porcelanato Carrara'], ['porc_m', 'Porcelanato preto Marquina'],
    ['vin_o', 'Piso vinílico carvalho'], ['vin_n', 'Piso vinílico nogueira'], ['vin_c', 'Piso vinílico cinza'], ['cqueim', 'Cimento queimado'], ['cqueim_d', 'Cimento queimado escuro'], ['deck', 'Deck de madeira ipê']];
  for (const [t, n] of FLOORS) cube(t, n, 'Pisos', t, { tool: t.startsWith('vin') || t === 'deck' ? 'axe' : 'pick', hard: 2, bottom: 'g_branco' });   // forro branco embaixo
  const WALLS = [['g_branco', 'Parede lisa branca (gesso)'], ['g_cinza', 'Parede lisa cinza'], ['g_areia', 'Parede lisa areia'], ['g_sage', 'Parede lisa verde sálvia'], ['g_petro', 'Parede lisa azul petróleo'],
    ['g_terra', 'Parede lisa terracota'], ['g_grafite', 'Parede lisa grafite'], ['tijolo_b', 'Tijolinho branco'], ['ripado_o', 'Painel ripado carvalho'], ['ripado_n', 'Painel ripado nogueira'], ['g3d', 'Revestimento 3D de gesso']];
  for (const [t, n] of WALLS) cube(t, n, 'Paredes', t, { tool: t.startsWith('ripado') ? 'axe' : 'pick', hard: 1.8 });
  cube('cobogo', 'Cobogó vazado', 'Paredes', 'cobogo', { trans: true, hard: 1.5 });

  /* ============================ COZINHA ============================ */
  // bancada 90 cm × 60 cm de profundidade encostada no fundo do bloco; frentes sem puxador (perfil "gola": fresta escura no alto), rodapé recuado
  const KICK = bx(0, 0, 0, 100, 10, 52, 'preto');
  const FIN = [['b', 'branco', 'laca_b', 'quartz_b'], ['c', 'carvalho', 'carv', 'quartz_b'], ['g', 'grafite', 'laca_g', 'granito_p']];
  const FIN2 = [['f', 'canelado (carvalho)', 'canelado_o', 'quartz_b'], ['v', 'verde sálvia', 'laca_sage', 'quartz_b']];   // acabamentos novos
  const CAB = (F) => ({ all: F, s: 'preto' });                      // caixa: lados na cor, frente escura (aparece nas frestas entre portas)
  const cabinets = (list) => {
    for (const [f, fn, F, TP] of list) {
      reg('baixo_' + f, 'Armário baixo ' + fn, 'Cozinha', [
        KICK, bx(0, 10, 0, 100, 87, 56, CAB(F)),
        bx(0, 10, 56, 49.2, 84, 58.8, F), bx(50.8, 10, 56, 100, 84, 58.8, F),
        bx(0, 87, 0, 100, 90, 62, TP)                                                  // tampo de 3 cm com beiral
      ], { rot: true, use: 'storage', st: 18 });
      reg('gaveta_' + f, 'Gaveteiro ' + fn, 'Cozinha', [
        KICK, bx(0, 10, 0, 100, 87, 56, CAB(F)),
        bx(0, 10, 56, 100, 35.5, 58.8, F), bx(0, 37.1, 56, 100, 61.4, 58.8, F), bx(0, 63, 56, 100, 84, 58.8, F),
        bx(0, 87, 0, 100, 90, 62, TP)
      ], { rot: true, use: 'storage', st: 18 });
      reg('aereo_' + f, 'Armário aéreo ' + fn, 'Cozinha', [                             // faixa de baixo do armário suspenso (33 cm de profundidade): 1,5 m a 2,0 m
        bx(0, 50, 0, 100, 100, 32, CAB(F)), bx(0, 52, 32, 49.2, 100, 34.6, F), bx(50.8, 52, 32, 100, 100, 34.6, F)
      ], { rot: true, use: 'storage' });
      regTall('torre_' + f, 'Armário torre ' + fn, 'Cozinha', [                         // despenseiro de 2,2 m, 58 cm de profundidade
        bx(0, 10, 0, 100, 100, 58, CAB(F)), bx(0, 10, 58, 49.2, 100, 60.8, F), bx(50.8, 10, 58, 100, 100, 60.8, F), KICK
      ], [
        bx(0, 0, 0, 100, 120, 58, CAB(F)), bx(0, 0, 58, 49.2, 118, 60.8, F), bx(50.8, 0, 58, 100, 118, 60.8, F)
      ], { rot: true, use: 'storage' });
      // bancada com pia: cuba de inox 60×44 e 20 cm de fundo escavada no tampo
      reg('pia_' + f, 'Bancada com pia ' + fn, 'Cozinha', [
        KICK, bx(0, 10, 0, 100, 66, 56, CAB(F)), bx(0, 66, 0, 20, 87, 56, CAB(F)), bx(80, 66, 0, 100, 87, 56, CAB(F)), bx(20, 66, 0, 80, 87, 8, CAB(F)),
        bx(0, 10, 56, 49.2, 84, 58.8, F), bx(50.8, 10, 56, 100, 84, 58.8, F),
        bx(0, 87, 0, 100, 90, 8, TP), bx(0, 87, 52, 100, 90, 62, TP), bx(0, 87, 8, 20, 90, 52, TP), bx(80, 87, 8, 100, 90, 52, TP),
        bx(20, 69.6, 8, 21.6, 90, 52, 'inox'), bx(78.4, 69.6, 8, 80, 90, 52, 'inox'), bx(21.6, 69.6, 8, 78.4, 90, 9.6, 'inox'), bx(21.6, 69.6, 50.4, 78.4, 90, 52, 'inox'), bx(21.6, 68, 9.6, 78.4, 69.6, 50.4, 'inox')
      ], { rot: true, use: 'storage', st: 18 });
    }
  };
  cabinets(FIN);
  reg('tampo_q', 'Tampo de quartzo', 'Cozinha', [bx(0, 87, 0, 100, 90, 62, 'quartz_b')], { tool: 'pick', st: 18 });
  reg('tampo_g', 'Tampo de granito preto', 'Cozinha', [bx(0, 87, 0, 100, 90, 62, 'granito_p')], { tool: 'pick', st: 18 });
  reg('tampo_c', 'Tampo de carvalho', 'Cozinha', [bx(0, 87, 0, 100, 90, 62, 'carv')], { st: 18 });
  // cooktop de indução 60×56 cm e 3 cm de espessura, apoiado no tampo (o bloco de cima começa 10 cm acima do tampo de 90 cm: y -10)
  const cookTopTex = (on) => ({ all: 'vidro_p', t: on ? 'cook_on' : 'cook_top', fit: 't' });
  for (const on of [false, true]) {
    const sfx = on ? '_on' : '';
    reg('cooktop' + sfx, 'Cooktop de indução', 'Cozinha', [bx(20, -10, 4, 80, -6.8, 60, cookTopTex(on))], { tool: 'pick', hard: 1.5, use: 'stove', st: 19, emit: on ? 4 : 0 });
    reg('fogao' + sfx, 'Fogão com forno embutido', 'Cozinha', [                         // forno 60×60 sob cooktop de 60 cm; botões cromados
      bx(0, 0, 0, 100, 87, 58, 'laca_g'), bx(20, 12, 58, 80, 72, 60.5, { all: 'inox', s: 'oven_front', fit: 's' }), bx(25, 66, 60.5, 75, 68.4, 63, 'cromo'),
      bx(20, 74, 58, 80, 85, 60.5, 'preto'), bx(26, 77, 60.5, 29, 81, 62.6, 'cromo'), bx(38, 77, 60.5, 41, 81, 62.6, 'cromo'), bx(50, 77, 60.5, 53, 81, 62.6, 'cromo'), bx(62, 77, 60.5, 65, 81, 62.6, 'cromo'), bx(74, 77, 60.5, 77, 81, 62.6, 'cromo'),
      bx(0, 87, 0, 100, 90, 62, 'quartz_b'), bx(20, 90, 4, 80, 93.2, 60, cookTopTex(on))
    ], { rot: true, tool: 'pick', hard: 2.5, use: 'stove', st: 19, emit: on ? 4 : 0 });
  }
  link(byKey.cooktop, byKey.cooktop_on, true); link(byKey.fogao, byKey.fogao_on, true);
  regTall('forno_torre', 'Torre de forno e micro-ondas', 'Cozinha', [
    bx(0, 0, 0, 100, 100, 58, 'laca_g'), bx(0, 0, 58, 100, 38, 60.8, 'laca_g'), bx(20, 40, 58, 80, 100, 60.5, { all: 'inox', s: 'oven_front', fit: 's' }),
    bx(0, 40, 58, 20, 100, 60.8, 'laca_g'), bx(80, 40, 58, 100, 100, 60.8, 'laca_g'), bx(25, 92, 60.5, 75, 94.4, 63, 'cromo')
  ], [
    bx(0, 0, 0, 100, 110, 58, 'laca_g'), bx(25, 0, 58, 75, 32, 60.5, { all: 'preto', s: 'micro_front', fit: 's' }), bx(0, 0, 58, 25, 32, 60.8, 'laca_g'), bx(75, 0, 58, 100, 32, 60.8, 'laca_g'),
    bx(0, 33.6, 58, 100, 110, 60.8, 'laca_g')
  ], { rot: true, tool: 'pick', hard: 2.5, use: 'oven', st: 19 });
  regTall('geladeira', 'Geladeira inox duplex', 'Cozinha', [                         // 90 × 180 × 70 cm: freezer em baixo, duas portas em cima
    bx(5, 0, 0, 95, 100, 68, 'inox'), bx(5.5, 2, 68, 94.5, 56, 70.5, { all: 'inox', s: 'fridge_b', fit: 's' }), bx(5.5, 57.6, 68, 94.5, 100, 70.5, 'inox'),
    bx(49.2, 57.6, 70, 50.8, 100, 70.8, 'preto'), bx(30, 49, 70.5, 70, 51.6, 73.5, 'cromo'), bx(43, 62, 70.5, 45, 100, 73.5, 'cromo'), bx(55, 62, 70.5, 57, 100, 73.5, 'cromo')
  ], [
    bx(5, 0, 0, 95, 80, 68, 'inox'), bx(5.5, 0, 68, 94.5, 80, 70.5, { all: 'inox', s: 'fridge_t', fit: 's' }), bx(43, 0, 70.5, 45, 70, 73.5, 'cromo'), bx(55, 0, 70.5, 57, 70, 73.5, 'cromo')
  ], { rot: true, tool: 'pick', hard: 2.5, use: 'storage' });
  reg('lavadora', 'Máquina de lavar', 'Cozinha', [bx(20, 0, 0, 80, 70, 58, 'laca_b'), bx(20, 0, 58, 80, 70, 60, { all: 'laca_b', s: 'washer_front', fit: 's' })], { rot: true, tool: 'pick', hard: 2, use: 'washer' });
  reg('microondas', 'Micro-ondas', 'Cozinha', [bx(25, -10, 8, 75, 18, 48, { all: 'preto', s: 'micro_front', fit: 's' })], { rot: true, tool: 'pick', use: 'oven', st: 19 });   // 50×28×40 cm sobre o tampo
  reg('coifa', 'Coifa de inox', 'Cozinha', [bx(20, 60, 4, 80, 70, 56, 'inox'), bx(25, 70, 8, 75, 76, 48, 'inox'), bx(40, 76, 4, 60, 100, 24, 'inox')], { rot: true, tool: 'pick' });
  reg('duto', 'Duto da coifa', 'Cozinha', [bx(40, 0, 4, 60, 100, 24, 'inox')], { tool: 'pick' });
  reg('torneira', 'Torneira gourmet', 'Cozinha', [bx(48.4, -10, 9.4, 51.6, 12, 12.5, 'cromo'), bx(48.4, 9.4, 9.4, 51.6, 12.5, 32, 'cromo'), bx(48.4, 3, 29, 51.6, 12.5, 32, 'cromo')], { rot: true, tool: 'pick', use: 'tap' });   // 22 cm de altura sobre o tampo

  /* ============================ SALA ============================ */
  const FAB = [['cinza', 'cinza', 'tec_cinza'], ['bege', 'bege', 'tec_bege'], ['preto', 'couro preto', 'couro_p']];
  const FEET = [bx(6, 0, 6, 11, 8, 11, 'preto'), bx(89, 0, 6, 94, 8, 11, 'preto'), bx(6, 0, 85, 11, 8, 90, 'preto'), bx(89, 0, 85, 94, 8, 90, 'preto')];
  const SEAT = { use: 'seat', h: 0.45 };
  // sofá de 3 lugares: assento a 43 cm, braço a 62 cm, encosto a 86 cm, 90 cm de profundidade
  const sofas = (list) => {
    for (const [f, fn, c] of list) {
      const base = [...FEET, bx(0, 8, 4, 100, 30, 92, c)];
      const back = [bx(0, 30, 4, 100, 86, 28, c), bx(5, 38, 24, 47, 78, 36, c), bx(53, 38, 24, 95, 78, 36, c)];
      reg('sofa_m_' + f, 'Sofá módulo ' + fn, 'Sala', [...base, bx(1, 30, 32, 99, 44, 92, c), ...back], { rot: true, ...SEAT });
      reg('sofa_e_' + f, 'Sofá ponta esquerda ' + fn, 'Sala', [...base, bx(1, 30, 32, 84, 44, 92, c), ...back, bx(84, 30, 4, 100, 62, 92, c)], { rot: true, ...SEAT });
      reg('sofa_d_' + f, 'Sofá ponta direita ' + fn, 'Sala', [...base, bx(16, 30, 32, 99, 44, 92, c), ...back, bx(0, 30, 4, 16, 62, 92, c)], { rot: true, ...SEAT });
      reg('sofa_ce_' + f, 'Sofá canto esquerdo ' + fn, 'Sala', [...base, bx(1, 30, 32, 80, 44, 92, c), ...back, bx(80, 30, 4, 100, 86, 92, c)], { rot: true, ...SEAT });
      reg('sofa_cd_' + f, 'Sofá canto direito ' + fn, 'Sala', [...base, bx(20, 30, 32, 99, 44, 92, c), ...back, bx(0, 30, 4, 20, 86, 92, c)], { rot: true, ...SEAT });
    }
  };
  sofas(FAB);
  const chairs = (list) => {
    for (const [f, fn, c] of list) {
      reg('poltrona_' + f, 'Poltrona ' + fn, 'Sala', [bx(10, 0, 10, 14, 8, 14, 'preto'), bx(86, 0, 10, 90, 8, 14, 'preto'), bx(10, 0, 82, 14, 8, 86, 'preto'), bx(86, 0, 82, 90, 8, 86, 'preto'),
        bx(8, 8, 8, 92, 28, 88, c), bx(24, 28, 30, 76, 42, 88, c), bx(8, 28, 8, 92, 84, 30, c), bx(8, 28, 8, 24, 60, 88, c), bx(76, 28, 8, 92, 60, 88, c)], { rot: true, ...SEAT });
    }
  };
  chairs([...FAB, ['azul', 'azul', 'tec_azul']]);
  // cadeira: assento 46×46 a 45 cm, encosto até 88 cm, pernas finas
  const CH = (n, key, L2, S) => reg('cadeira_' + key, 'Cadeira ' + n, 'Sala', [
    bx(27, 0, 22, 30, 45, 25, L2), bx(70, 0, 22, 73, 45, 25, L2), bx(27, 0, 65, 30, 45, 68, L2), bx(70, 0, 65, 73, 45, 68, L2),
    bx(27, 45, 22, 73, 49, 68, S), bx(27, 49, 22, 73, 88, 25.5, S)], { rot: true, use: 'seat', h: 0.47 });
  CH('de madeira', 'madeira', 'carv', 'carv'); CH('estofada cinza', 'cinza', 'preto', 'tec_cinza'); CH('branca', 'branca', 'laca_b', 'laca_b'); CH('de couro', 'couro', 'preto', 'couro_p');
  reg('banqueta', 'Banqueta alta', 'Sala', [bx(33, 0, 33, 36, 62, 36, 'preto'), bx(64, 0, 33, 67, 62, 36, 'preto'), bx(33, 0, 64, 36, 62, 67, 'preto'), bx(64, 0, 64, 67, 62, 67, 'preto'),
    bx(33, 22, 33, 67, 24, 35, 'preto'), bx(33, 22, 65, 67, 24, 67, 'preto'), bx(32, 62, 32, 68, 66, 68, 'tec_cinza')], { use: 'seat', h: 0.66 });
  for (const [f, fn, W] of [['c', 'de carvalho', 'carv'], ['n', 'de nogueira', 'nogueira'], ['b', 'branca', 'laca_b']]) {
    const LG = (x0, z0) => bx(x0, 0, z0, x0 + 6, 71, z0 + 6, 'preto'), TOP = bx(0, 71, 0, 100, 75, 100, W);   // tampo de 4 cm a 75 cm do chão
    reg('mesa_u_' + f, 'Mesa ' + fn + ' (inteira)', 'Sala', [TOP, LG(5, 5), LG(89, 5), LG(5, 89), LG(89, 89)], { st: 18 });
    reg('mesa_c_' + f, 'Mesa ' + fn + ' (canto)', 'Sala', [TOP, LG(5, 5)], { rot: true, st: 18 });
    reg('mesa_m_' + f, 'Mesa ' + fn + ' (meio)', 'Sala', [TOP], { st: 18 });
  }
  const RUGB = bx(0, 0, 0, 100, 1.6, 100, { all: 'tec_bege', t: 'rug2' });
  const CENTRO = (top, leg, y0) => [bx(15, y0 + 36, 15, 85, y0 + 40, 85, top), bx(18, y0, 18, 21, y0 + 36, 21, leg), bx(79, y0, 18, 82, y0 + 36, 21, leg), bx(18, y0, 79, 21, y0 + 36, 82, leg), bx(79, y0, 79, 82, y0 + 36, 82, leg)];
  reg('centro_m', 'Mesa de centro mármore e latão', 'Sala', CENTRO('porc_c', 'latao', 0));
  reg('centro_c', 'Mesa de centro carvalho', 'Sala', CENTRO('carv', 'preto', 0));
  for (const [f, fn, F] of [['c', 'carvalho', 'carv'], ['n', 'nogueira', 'nogueira'], ['b', 'branco', 'laca_b']]) {
    reg('rack_' + f, 'Rack ' + fn, 'Sala', [                                      // aparador/rack flutuante: 100×40×45 cm com pés
      bx(6, 0, 4, 10, 12, 8, 'preto'), bx(90, 0, 4, 94, 12, 8, 'preto'), bx(6, 0, 32, 10, 12, 36, 'preto'), bx(90, 0, 32, 94, 12, 36, 'preto'),
      bx(0, 12, 0, 100, 42, 38, CAB(F)), bx(0, 13, 38, 49.2, 42, 40.4, F), bx(50.8, 13, 38, 100, 42, 40.4, F), bx(0, 42, 0, 100, 45, 41, F)], { rot: true, use: 'storage' });
  }
  const TVB = (on, wallm) => wallm
    ? [bx(2, 8, 0, 98, 62, 3.5, { all: 'preto', s: on ? 'tv_on' : 'tv_off', fit: 's' }), bx(40, 20, 3.5, 60, 44, 5, 'preto')]
    : [bx(36, 0, 30, 64, 2, 52, 'preto'), bx(46, 2, 36, 54, 56, 40, 'preto'), bx(2, 54, 30, 98, 108, 33.5, { all: 'preto', s: on ? 'tv_on' : 'tv_off', fit: 's' })];
  reg('tv', 'TV 43"', 'Sala', TVB(false, false), { rot: true, tool: 'pick', use: 'tv' });
  reg('tv_l', 'TV 43" (ligada)', 'Sala', TVB(true, false), { rot: true, tool: 'pick', emit: 5, use: 'tv' });
  reg('tvw', 'TV de parede', 'Sala', TVB(false, true), { rot: true, wall: true, tool: 'pick', use: 'tv' });
  reg('tvw_l', 'TV de parede (ligada)', 'Sala', TVB(true, true), { rot: true, wall: true, tool: 'pick', emit: 5, use: 'tv' });
  link(byKey.tv, byKey.tv_l, true); link(byKey.tvw, byKey.tvw_l, true);
  // estante modular 100×36×100: montantes e prateleiras de 2 cm, livros e objetos
  reg('estante', 'Estante modular com livros', 'Sala', [
    bx(0, 0, 0, 2, 100, 36, 'nogueira'), bx(98, 0, 0, 100, 100, 36, 'nogueira'), bx(2, 0, 0, 98, 100, 1.6, 'nogueira'),
    bx(2, 0, 1.6, 98, 2, 36, 'nogueira'), bx(2, 32, 1.6, 98, 34, 36, 'nogueira'), bx(2, 65, 1.6, 98, 67, 36, 'nogueira'), bx(2, 98, 1.6, 98, 100, 36, 'nogueira'),
    bx(5, 2, 6, 8.5, 29, 28, 'tec_azul'), bx(8.5, 2, 6, 12, 27, 28, 'tec_bege'), bx(12, 2, 6, 16.5, 30, 28, 'tec_cinza'), bx(16.5, 2, 6, 20, 26, 28, 'couro_p'), bx(20, 2, 6, 23, 28, 28, 'tec_branco'),
    bx(60, 2, 8, 80, 22, 24, 'ceram'), bx(6, 34, 6, 9.5, 62, 28, 'tec_cinza'), bx(9.5, 34, 6, 13, 60, 28, 'tec_azul'), bx(13, 34, 6, 16.5, 63, 28, 'tec_bege'),
    bx(55, 34, 8, 75, 36, 26, 'latao'), bx(40, 67, 8, 62, 92, 30, 'leaf')], { rot: true, use: 'storage' });
  reg('prateleira', 'Prateleira flutuante', 'Decoração', [bx(0, 50, 0, 100, 53.2, 24, 'carv')], { rot: true, wall: true });
  reg('tapete1', 'Tapete de feltro cinza', 'Decoração', [bx(0, 0, 0, 100, 1.6, 100, { all: 'tec_cinza', t: 'rug1' })], { hard: 0.5 });
  reg('tapete2', 'Tapete geométrico', 'Decoração', [bx(0, 0, 0, 100, 1.6, 100, { all: 'tec_bege', t: 'rug2' })], { hard: 0.5 });
  reg('espelho', 'Espelho de parede', 'Decoração', [bx(24, 0, 0, 76, 100, 2.5, 'preto'), bx(26, 2, 2.5, 74, 98, 3.4, { all: 'preto', s: 'mirror', fit: 's' })], { rot: true, wall: true, tool: 'pick' });
  for (const [n, a] of [[1, 'art1'], [2, 'art2'], [3, 'art3']]) {
    reg('quadro' + n, 'Quadro abstrato ' + n, 'Decoração', [bx(12, 12, 0, 88, 88, 3.2, 'preto'), bx(14.5, 14.5, 3.2, 85.5, 85.5, 4, { all: 'preto', s: a, fit: 's' })], { rot: true, wall: true });
  }
  reg('planta', 'Planta em vaso', 'Decoração', [bx(35, 0, 35, 65, 30, 65, 'cqueim_d'), bx(18, 28, 38, 82, 95, 62, 'leaf'), bx(38, 28, 18, 62, 95, 82, 'leaf'), bx(26, 45, 26, 74, 105, 74, 'leaf')], { hard: 0.4 });

  /* ============================ QUARTO ============================ */
  // cama king (2 m × 2 m montada com 2×2 módulos): estrado 35 cm, colchão 25 cm, edredom 5 cm, cabeceira de 105 cm
  for (const [f, fn, c, H] of [['b', 'branca', 'tec_branco', 'carv'], ['c', 'cinza', 'tec_cinza', 'tec_cinza'], ['a', 'azul', 'tec_azul', 'tec_azul']]) {
    const BASE = [bx(4, 0, 6, 10, 10, 12, 'preto'), bx(90, 0, 6, 96, 10, 12, 'preto'), bx(4, 0, 90, 10, 10, 96, 'preto'), bx(90, 0, 90, 96, 10, 96, 'preto'), bx(2, 10, 2, 98, 36, 100, 'nogueira')];
    reg('cama_c_' + f, 'Cama ' + fn + ' (cabeceira)', 'Quarto', [...BASE, bx(0, 36, 9, 100, 61, 100, 'tec_branco'), bx(0, 58, 42, 100, 63, 100, c), bx(0, 12, 0, 100, 105, 9, H),
      bx(8, 61, 12, 46, 75, 42, 'tec_branco'), bx(54, 61, 12, 92, 75, 42, 'tec_branco')], { rot: true, use: 'bed' });
    reg('cama_p_' + f, 'Cama ' + fn + ' (pé)', 'Quarto', [...BASE, bx(0, 36, 0, 100, 61, 98, 'tec_branco'), bx(0, 58, 0, 100, 63, 98, c), bx(2, 36, 98, 98, 44, 100, 'nogueira')], { rot: true, use: 'bed' });
  }
  for (const [f, fn, F] of [['c', 'carvalho', 'carv'], ['n', 'nogueira', 'nogueira'], ['b', 'branco', 'laca_b']]) {
    reg('criado_' + f, 'Criado-mudo ' + fn, 'Quarto', [                           // 50×40×50 cm, suspenso
      bx(25, 25, 0, 75, 48, 40, CAB(F)), bx(25, 26, 40, 75, 47, 42.4, F), bx(45, 38, 42.4, 55, 40, 44, 'latao'), bx(24, 48, 0, 76, 50, 42.4, F)], { rot: true, use: 'storage' });
  }
  const WARD = (F, mirror) => {                                                   // guarda-roupa de 2,2 m com portas de correr (dois trilhos)
    const bot = [bx(0, 0, 0, 100, 100, 58, CAB(F)), bx(0, 0, 58, 52.5, 100, 60.5, F), bx(47.5, 0, 60.5, 100, 100, 63, mirror ? { all: 'preto', s: 'mirror', fit: 's' } : F), bx(44, 30, 60.5, 46, 100, 62.5, 'preto')];
    const top = [bx(0, 0, 0, 100, 120, 58, CAB(F)), bx(0, 0, 58, 52.5, 120, 60.5, F), bx(47.5, 0, 60.5, 100, 120, 63, mirror ? { all: 'preto', s: 'mirror', fit: 's' } : F), bx(44, 0, 60.5, 46, 40, 62.5, 'preto')];
    return [bot, top];
  };
  for (const [f, fn, F] of [['c', 'carvalho', 'carv'], ['b', 'branco', 'laca_b']]) { const [b, t] = WARD(F, false); regTall('guarda_' + f, 'Guarda-roupa ' + fn, 'Quarto', b, t, { rot: true, use: 'storage' }); }
  { const [b, t] = WARD('laca_b', true); regTall('guarda_e', 'Guarda-roupa espelhado', 'Quarto', b, t, { rot: true, use: 'storage' }); }

  /* ============================ BANHEIRO ============================ */
  // vaso com caixa acoplada: 38 de largura, 66 de profundidade, assento a 41 cm, caixa a 80 cm
  reg('vaso', 'Vaso sanitário com caixa acoplada', 'Banheiro', [
    bx(34, 0, 14, 66, 28, 58, 'ceram'), bx(31, 28, 10, 69, 41, 66, 'ceram'), bx(31, 41, 12, 69, 43.5, 68, 'ceram'), bx(32, 43.5, 14, 68, 45, 66, 'ceram'),
    bx(32, 44, 0, 68, 80, 18, 'ceram'), bx(31, 80, 0, 69, 82, 19, 'ceram'), bx(46, 82, 6, 54, 83.5, 12, 'cromo')], { rot: true, tool: 'pick', use: 'toilet' });
  reg('cuba', 'Cuba de apoio', 'Banheiro', [                                       // cuba de bancada 44×38 cm e 14 cm de altura, apoiada no tampo
    bx(28, -10, 18, 72, -8.4, 56, 'ceram'), bx(28, -10, 18, 72, 4, 19.6, 'ceram'), bx(28, -10, 54.4, 72, 4, 56, 'ceram'), bx(28, -10, 19.6, 29.6, 4, 54.4, 'ceram'), bx(70.4, -10, 19.6, 72, 4, 54.4, 'ceram')], { rot: true, tool: 'pick', use: 'tap' });
  reg('chuveiro', 'Chuveiro de parede', 'Banheiro', [bx(48.4, 0, 0, 51.6, 12, 3.2, 'cromo'), bx(48.4, 9, 0, 51.6, 12, 28, 'cromo'), bx(37, 6, 18, 63, 9, 44, 'cromo')], { rot: true, wall: true, tool: 'pick', use: 'tap' });
  // banheira 75 × 55 cm de altura (módulos de 1 m), paredes de 4 cm
  reg('banheira_e', 'Banheira (ponta esquerda)', 'Banheiro', [bx(0, 6, 0, 100, 14, 75, 'ceram'), bx(0, 0, 0, 100, 55, 4, 'ceram'), bx(0, 0, 71, 100, 55, 75, 'ceram'), bx(0, 0, 4, 4, 55, 71, 'ceram')], { rot: true, tool: 'pick' });
  reg('banheira_d', 'Banheira (ponta direita)', 'Banheiro', [bx(0, 6, 0, 100, 14, 75, 'ceram'), bx(0, 0, 0, 100, 55, 4, 'ceram'), bx(0, 0, 71, 100, 55, 75, 'ceram'), bx(96, 0, 4, 100, 55, 71, 'ceram')], { rot: true, tool: 'pick' });
  reg('banheira_m', 'Banheira (meio)', 'Banheiro', [bx(0, 6, 0, 100, 14, 75, 'ceram'), bx(0, 0, 0, 100, 55, 4, 'ceram'), bx(0, 0, 71, 100, 55, 75, 'ceram')], { rot: true, tool: 'pick' });

  /* ============================ LUZ ============================ */
  // lâmpadas: cada uma tem versão ligada (emite luz, é a do item) e desligada (clique alterna)
  const lamp = (key, name, mk, o) => {
    const on = mk(true), off = mk(false), t = !!o.tall;
    const d1 = t ? regTall(key, name, 'Luz', on[0], on[1], Object.assign({}, o, { use: 'lamp' })) : reg(key, name, 'Luz', on, Object.assign({}, o, { use: 'lamp' }));
    const o0 = Object.assign({}, o, { use: 'lamp' }); delete o0.emit;
    const d0 = t ? regTall(key + '_off', name, 'Luz', off[0], off[1], o0) : reg(key + '_off', name, 'Luz', off, o0);
    link(d1, d0, true);
  };
  lamp('spot', 'Spot embutido LED', (on) => [bx(44, 98, 44, 56, 100, 56, 'laca_b'), bx(46.5, 97, 46.5, 53.5, 98, 53.5, { all: 'preto', b: on ? 'led' : 'preto' })], { emit: 7, tool: 'pick', kind: 'direct' });   // 12 cm
  lamp('plafon', 'Plafon LED quadrado', (on) => [bx(35, 96, 35, 65, 100, 65, { all: 'laca_b', b: on ? 'led' : 'laca_b' })], { emit: 7, tool: 'pick', kind: 'direct' });   // 30×30×4 cm
  lamp('pendente', 'Pendente moderno', (on) => [[bx(49, -20, 49, 51, 100, 51, 'preto'), bx(33, -40, 33, 67, -20, 67, 'latao'), bx(40, -42.4, 40, 60, -40, 60, { all: on ? 'led' : 'preto' })],
    [bx(49, 0, 49, 51, 94, 51, 'preto'), bx(42, 94, 42, 58, 100, 58, 'preto')]], { emit: 7, tool: 'pick', tall: true, kind: 'direct' });
  lamp('abajur', 'Abajur', (on) => [bx(40, 0, 40, 60, 2.4, 60, 'preto'), bx(49, 2.4, 49, 51, 26, 51, 'preto'), bx(33, 24, 33, 67, 46, 67, on ? 'shade' : 'tec_branco')], { emit: 6, kind: 'indirect' });
  lamp('arandela', 'Arandela de parede', (on) => [bx(44, 38, 0, 56, 62, 1.8, 'preto'), bx(44, 40, 1.8, 56, 60, 9, { all: 'preto', t: on ? 'led' : 'preto', b: on ? 'led' : 'preto' })], { rot: true, wall: true, emit: 6, tool: 'pick', kind: 'indirect' });
  lamp('lum_piso', 'Luminária de piso', (on) => [bx(38, 0, 38, 62, 2.4, 62, 'preto'), bx(49, 2.4, 49, 51, 130, 51, 'preto'), bx(33, 112, 33, 67, 150, 67, on ? 'shade' : 'tec_branco')], { emit: 7, kind: 'indirect' });   // 1,5 m de altura

  /* ============================ JANELAS E PORTAS ============================ */
  // esquadria fina de alumínio (3 cm × 10 cm) e vidro de 1 cm no meio da parede
  const FR = (full, top, bottom) => {
    const o = [bx(0, 0, 49.2, 100, 100, 50.8, 'glass_pane')];
    if (full) { o.push(bx(0, 0, 45, 3.2, 100, 55, 'preto'), bx(96.8, 0, 45, 100, 100, 55, 'preto')); }
    if (top) o.push(bx(0, 96.8, 45, 100, 100, 55, 'preto'));
    if (bottom) o.push(bx(0, 0, 45, 100, 3.2, 55, 'preto'));
    return o;
  };
  const GL = { rot: true, tool: 'pick', hard: 0.8 };
  reg('janela', 'Janela moderna de alumínio', 'Portas', FR(true, true, true), GL);
  reg('vidro_faixa', 'Vidro fixo (faixa)', 'Portas', FR(false, true, true), GL);
  reg('vidro_b', 'Vidro fixo (base)', 'Portas', FR(false, false, true), GL);
  reg('vidro_m', 'Vidro fixo (meio)', 'Portas', FR(false, false, false), GL);
  reg('vidro_t', 'Vidro fixo (topo)', 'Portas', FR(false, true, false), GL);
  reg('vidro_pilar', 'Vidro fixo com montante', 'Portas', [...FR(false, true, true), bx(46, 0, 42, 54, 100, 58, 'preto')], GL);

  // porta: cols × rows blocos (nova: 2 de largura × 3 de altura, porta dupla). Batente de 4 cm nas bordas, folha de 4 cm recuada no meio da parede,
  // maçanetas de alavanca nos dois lados. Estados por peça: 0 fechada (parede normal z) · 1 aberta · 2 fechada (parede normal x) · 3 aberta (toggle = estado ^ 1)
  function regDoor(key, name, M, o) {
    const C = o.cols, R = o.rows, fixed = o.fixed;
    const piece = (c, r, open) => {
      const first = c === 0, last = c === C - 1, top = r === R - 1, tex = r === 0 ? M.b : M.t, h = top ? 96 : 100, out = [];
      if (first) out.push(bx(0, 0, 0, 4, 100, 100, M.frame));
      if (last) out.push(bx(96, 0, 0, 100, 100, 100, M.frame));
      if (top) out.push(bx(0, 96, 0, 100, 100, 100, M.frame));
      if (!open) {
        out.push(bx(first ? 4 : 0, 0, 48, last ? 96 : 100, h, 52, { all: M.edge, s: tex, n: tex, fit: 'sn' }));
        if (r === 0) {                                                            // alavanca a 92 cm do piso
          const hx = C === 1 ? [62, 80] : first ? [78, 94] : last ? [6, 22] : null;
          if (hx) out.push(bx(hx[0], 91, 52, hx[1], 93.4, 54.4, M.handle), bx(hx[0], 91, 45.6, hx[1], 93.4, 48, M.handle),
            bx(hx[C === 1 || first ? 1 : 0] - 3, 88, 52, hx[C === 1 || first ? 1 : 0], 98, 52.8, M.handle), bx(hx[C === 1 || first ? 1 : 0] - 3, 88, 47.2, hx[C === 1 || first ? 1 : 0], 98, 48, M.handle));
        }
      } else {
        if (first) out.push(bx(4, 0, 4, 8, h, 96, { all: M.edge, e: tex, w: tex, fit: 'ew', nc: true }));
        else if (last) out.push(bx(92, 0, 4, 96, h, 96, { all: M.edge, e: tex, w: tex, fit: 'ew', nc: true }));
        if (r === 0) { if (first) out.push(bx(8, 91, 70, 10.4, 93.4, 88, M.handle)); else if (last) out.push(bx(89.6, 91, 70, 92, 93.4, 88, M.handle)); }
      }
      return out;
    };
    const d = { key, name, cat: 'Portas', ids: [], cols: C, rows: R, rot: false, wall: false, tall: false, door: true };
    const base = fixed ? 0 : alloc(key, R * C * 4);
    let n = 0;
    for (let r = 0; r < R; r++) {
      d.ids.push([]);
      for (let c = 0; c < C; c++) {
        d.ids[r].push([]);
        for (let st = 0; st < 4; st++) {
          const id = fixed ? fixed[r][c][st] : base + n++;
          box[id] = piece(c, r, st & 1).map((b) => rot(b, st & 2 ? 1 : 0)); nm[id] = name; hard[id] = 1.5; tool[id] = 'axe';
          doorOf[id] = { key, c, r, s: st }; d.ids[r][c].push(id);
        }
      }
    }
    const c0 = fixed ? 131 : d.ids[0][0][0];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (let st = 0; st < 4; st++) { const id = d.ids[r][c][st]; toggle[id] = d.ids[r][c][st ^ 1]; canon[id] = c0; }
    d.itemId = c0; item[c0] = d; byKey[key] = d;
    if (!fixed) items.push({ id: c0, name, cat: 'Portas' });
    return d;
  }
  regDoor('porta_mogno', 'Porta', { frame: 'mogno', edge: 'mogno', b: 'mogno_b', t: 'mogno_t', handle: 'latao' }, { cols: 1, rows: 2, fixed: [[[90, 91, 92, 93]], [[94, 95, 96, 97]]] });
  regDoor('porta_c', 'Porta dupla de carvalho', { frame: 'laca_b', edge: 'carv', b: 'door_c_b', t: 'door_c_t', handle: 'inox' }, { cols: 2, rows: 3 });
  regDoor('porta_w', 'Porta dupla branca', { frame: 'laca_b', edge: 'laca_b', b: 'door_w_b', t: 'door_w_t', handle: 'cromo' }, { cols: 2, rows: 3 });
  regDoor('porta_g', 'Porta dupla de vidro (esquadria preta)', { frame: 'preto', edge: 'preto', b: 'door_g_b', t: 'door_g_t', handle: 'inox' }, { cols: 2, rows: 3 });

  /* ============================ NOVOS ITENS (ids novos, sempre no fim) ============================ */
  reg('centro_m_t', 'Mesa de centro mármore (sobre tapete)', 'Sala', [RUGB, ...CENTRO('porc_c', 'latao', 1.6)]);
  reg('centro_c_t', 'Mesa de centro carvalho (sobre tapete)', 'Sala', [RUGB, ...CENTRO('carv', 'preto', 1.6)]);
  cabinets(FIN2);
  for (const [f, fn, F] of FIN) reg('aereot_' + f, 'Armário aéreo ' + fn + ' (faixa de cima)', 'Cozinha', [bx(0, 0, 0, 100, 30, 32, CAB(F)), bx(0, 0, 32, 49.2, 30, 34.6, F), bx(50.8, 0, 32, 100, 30, 34.6, F)], { rot: true, use: 'storage' });
  for (const [f, fn, F] of FIN2) reg('aereot_' + f, 'Armário aéreo ' + fn + ' (faixa de cima)', 'Cozinha', [bx(0, 0, 0, 100, 30, 32, CAB(F)), bx(0, 0, 32, 49.2, 30, 34.6, F), bx(50.8, 0, 32, 100, 30, 34.6, F)], { rot: true, use: 'storage' });
  sofas([['boucle', 'bouclé', 'boucle'], ['verde', 'veludo verde', 'veludo_v']]);
  chairs([['boucle', 'bouclé', 'boucle'], ['cognac', 'couro cognac', 'couro_c']]);
  reg('cadeira_palha', 'Cadeira encosto palhinha', 'Sala', [
    bx(27, 0, 22, 30, 45, 25, 'carv'), bx(70, 0, 22, 73, 45, 25, 'carv'), bx(27, 0, 65, 30, 45, 68, 'carv'), bx(70, 0, 65, 73, 45, 68, 'carv'),
    bx(27, 45, 22, 73, 49, 68, 'tec_bege'), bx(27, 49, 22, 73, 88, 25, { all: 'carv', s: 'palhinha', n: 'palhinha' })], { rot: true, use: 'seat', h: 0.47 });
  reg('ar_cond', 'Ar-condicionado split', 'Decoração', [bx(5, 55, 0, 95, 88, 21, 'laca_b'), bx(5, 55, 0, 95, 60, 22, 'laca_b'), bx(8, 56, 19, 92, 61, 22.5, 'preto'), bx(8, 80, 21, 92, 82, 21.5, 'inox')], { rot: true, wall: true, tool: 'pick' });
  reg('lavaloucas', 'Lava-louças embutida', 'Cozinha', [
    KICK, bx(0, 10, 0, 100, 87, 56, CAB('laca_g')), bx(20, 10, 56, 80, 84, 59.5, 'inox'), bx(20, 74, 59.5, 80, 84, 60.5, 'preto'), bx(28, 70, 59.5, 72, 72.4, 62.5, 'cromo'),
    bx(0, 10, 56, 20, 84, 58.8, 'laca_g'), bx(80, 10, 56, 100, 84, 58.8, 'laca_g'), bx(0, 87, 0, 100, 90, 62, 'quartz_b')], { rot: true, tool: 'pick', use: 'washer', st: 18 });
  reg('pufe', 'Pufe bouclé', 'Sala', [bx(26, 0, 26, 74, 40, 74, 'boucle')], { use: 'seat', h: 0.4 });
  reg('mesa_lateral', 'Mesa lateral redonda', 'Sala', [bx(31, 45, 31, 69, 48, 69, 'latao'), bx(48, 2, 48, 52, 45, 52, 'latao'), bx(34, 0, 34, 66, 2, 66, 'latao')]);
  reg('aparador', 'Aparador canelado', 'Sala', [
    bx(6, 0, 4, 10, 12, 8, 'preto'), bx(90, 0, 4, 94, 12, 8, 'preto'), bx(6, 0, 36, 10, 12, 40, 'preto'), bx(90, 0, 36, 94, 12, 40, 'preto'),
    bx(0, 12, 0, 100, 76, 40, CAB('carv')), bx(0, 13, 40, 33, 75, 42.6, 'canelado_o'), bx(33.8, 13, 40, 66.2, 75, 42.6, 'canelado_o'), bx(67, 13, 40, 100, 75, 42.6, 'canelado_o'), bx(0, 76, 0, 100, 78, 42.6, 'carv')], { rot: true, use: 'storage' });
  reg('banco', 'Banco de madeira', 'Sala', [bx(0, 40, 14, 100, 45, 50, 'carv'), bx(8, 0, 18, 14, 40, 46, 'preto'), bx(86, 0, 18, 92, 40, 46, 'preto')], { rot: true, use: 'seat', h: 0.45 });
  reg('vaso_decor', 'Vaso de cerâmica com galhos', 'Decoração', [bx(38, 0, 38, 62, 34, 62, 'ceram'), bx(46, 34, 46, 54, 38, 54, 'ceram'), bx(48.4, 38, 48.4, 51.6, 100, 51.6, 'carv'), bx(34, 66, 44, 66, 104, 56, 'leaf'), bx(44, 78, 34, 56, 116, 66, 'leaf')], { hard: 0.4 });
  regTall('cortina', 'Cortina de linho', 'Decoração', [bx(0, 0, 2, 100, 100, 8, 'tec_bege'), bx(0, 0, 8, 100, 100, 9.6, 'tec_branco')], [bx(0, 0, 2, 100, 170, 8, 'tec_bege'), bx(0, 0, 8, 100, 170, 9.6, 'tec_branco'), bx(0, 168, 0.5, 100, 172, 5, 'preto')], { rot: true, wall: true });
  reg('espelho_banheiro', 'Espelho de banheiro', 'Banheiro', [bx(6, -92, 0, 94, 12, 2.5, 'preto'), bx(8.5, -89.5, 2.5, 91.5, 9.5, 3.4, { all: 'preto', s: 'mirror', fit: 's' })], { rot: true, wall: true, tool: 'pick' });
  // sanca de gesso com fita de LED escondida (luz indireta): rebaixo de 22 cm no alto da parede, a fita ilumina o teto
  lamp('sanca', 'Sanca de LED (luz indireta)', (on) => [bx(0, 90, 0, 100, 94, 22, 'g_branco'), bx(0, 94, 19, 100, 100, 22, 'g_branco'), bx(2, 94, 3, 98, 95.6, 16, { all: 'laca_b', t: on ? 'led' : 'laca_b' })],
    { rot: true, wall: true, emit: 6, tool: 'pick', kind: 'indirect' });
  cube('travertino', 'Travertino bege', 'Pisos', 'travertino', { hard: 2, bottom: 'g_branco' });
  cube('terrazzo', 'Terrazzo claro', 'Pisos', 'terrazzo', { hard: 2, bottom: 'g_branco' });
  cube('concreto_ap', 'Concreto aparente', 'Paredes', 'concreto_ap', { hard: 2.2 });
  cube('canelado_o', 'Painel canelado carvalho', 'Paredes', 'canelado_o', { tool: 'axe', hard: 1.8 });
  cube('canelado_n', 'Painel canelado nogueira', 'Paredes', 'canelado_n', { tool: 'axe', hard: 1.8 });

  /* ============ colocação por face (como no Minecraft) ============
     pillar[item] = [id deitado ao longo de x, id deitado ao longo de z]: tronco (5) e coluna de mármore (34) seguem o eixo da face clicada
     (topo/base = em pé, lado = deitado). stairInv[escada] = a mesma escada de cabeça para baixo (metade de cima do bloco). Ids novos no FIM (ids estáveis). */
  const pillar = {}, stairInv = {};
  for (const [src, nmP, side, top, hd, tl, hl] of [[5, 'Tronco', 5, 6, 2.2, 'axe', 'tronco_h'], [34, 'Coluna de mármore', 39, 38, 3, 'pick', 'coluna_h']]) {
    const ex = alloc('pil' + src + 'x', 1), ez = alloc('pil' + src + 'z', 1);
    box[ex] = [bx(0, 0, 0, 100, 100, 100, { all: hl, e: top, w: top })];
    box[ez] = [bx(0, 0, 0, 100, 100, 100, { all: hl, t: side, b: side, s: top, n: top })];
    for (const id of [ex, ez]) { nm[id] = nmP; canon[id] = src; hard[id] = hd; tool[id] = tl; }
    pillar[src] = [ex, ez];
  }
  {
    const MATS = [[8, 8, 8], [9, 9, 9], [28, 28, 28], [37, 37, 37], [45, 45, 45], [17, 17, 17], [40, 40, 40], [27, 27, 27]];
    const HARDS = [1.6, 4, 4.5, 3, 2, 4, 2.5, 1.2], AXE = [1, 0, 0, 0, 1, 0, 0, 0];
    const UP = [[32, 32, 0, 64, 64, 64], [0, 32, 0, 32, 64, 64], [0, 32, 32, 64, 64, 64], [0, 32, 0, 64, 64, 32]];
    for (let m = 0; m < MATS.length; m++) for (let k = 0; k < 4; k++) {
      const mt = MATS[m], mk = (b) => ({ b, l: [mt[2], mt[2], mt[0], mt[1], mt[2], mt[2]], fit: 0, k: 0, nc: false });
      const id = alloc('ei:' + m + ':' + k, 1), u = UP[k];
      box[id] = [mk([0, 32, 0, 64, 64, 64]), mk([u[0], 0, u[2], u[3], 32, u[5]])];   // laje em cima + degrau embaixo
      nm[id] = 'Escada invertida'; canon[id] = 42 + m * 6 + 2; hard[id] = HARDS[m] * 0.75; tool[id] = AXE[m] ? 'axe' : 'pick';
      stairInv[42 + m * 6 + 2 + k] = id;
    }
  }

  /* ====== matérias-primas: natureza, madeiras e vegetação (ids novos no FIM; ids estáveis) ====== */
  const plants = {}, rawNeed = {}, plantK = {};
  const rawCube = (key, name, cat, tex, o, need, n) => { const id = cube(key, name, cat, tex, o); rawNeed[id] = { need, n: n || 2 }; return id; };
  const plant = (key, name, tex, need) => { const id = alloc('p:' + key, 1), l = lay(tex); blk[id] = [l, l, l]; nm[id] = name; canon[id] = id; hard[id] = 0; tool[id] = 'axe'; plants[id] = l; items.push({ id, name, cat: 'Vegetação' }); rawNeed[id] = { need, n: 2 }; plantK[key] = id; };
  rawCube('barro', 'Barro (argila)', 'Natureza', 'barro', { hard: 0.6, tool: 'shovel' }, { 2: 1, 4: 1 });
  rawCube('argila_v', 'Argila vermelha', 'Natureza', 'argila_v', { hard: 0.6, tool: 'shovel' }, { 2: 1, 4: 1, 101: 1 });
  rawCube('lama', 'Lama', 'Natureza', 'lama', { hard: 0.5, tool: 'shovel' }, { 2: 2 });
  rawCube('terra_b', 'Terra batida', 'Natureza', 'terra_b', { hard: 0.7, tool: 'shovel' }, { 2: 1, 8: 1 });
  rawCube('areia_v', 'Areia vermelha', 'Natureza', 'areia_v', { hard: 0.5, tool: 'shovel' }, { 4: 1, 16: 1 });
  rawCube('arenito_v', 'Arenito vermelho', 'Natureza', 'arenito_v', { hard: 1.2, tool: 'pick' }, { 24: 1, 16: 1 });
  rawCube('calcario', 'Calcário', 'Natureza', 'calcario', { hard: 2.0, tool: 'pick' }, { 3: 1, 4: 1 });
  rawCube('granito', 'Granito', 'Natureza', 'granito', { hard: 3.0, tool: 'pick' }, { 3: 1, 16: 1 });
  rawCube('diorito', 'Diorito', 'Natureza', 'diorito', { hard: 3.0, tool: 'pick' }, { 3: 1, 4: 2 });
  rawCube('andesito', 'Andesito', 'Natureza', 'andesito', { hard: 3.0, tool: 'pick' }, { 3: 1, 2: 1 });
  rawCube('basalto', 'Basalto', 'Natureza', 'basalto', { hard: 4.0, tool: 'pick' }, { 3: 2, 101: 1 });
  rawCube('obsidiana', 'Obsidiana', 'Natureza', 'obsidiana', { hard: 8.0, tool: 'pick' }, { 3: 2, 104: 1 });
  rawCube('gelo', 'Gelo', 'Natureza', 'gelo', { hard: 0.5, tool: 'pick' }, { 31: 2 });
  rawCube('feno', 'Fardo de feno', 'Natureza', 'feno', { hard: 0.5, tool: 'axe' }, { 105: 4 });
  rawCube('musgo', 'Bloco de musgo', 'Natureza', 'musgo', { hard: 0.3, tool: 'axe' }, { 105: 2, 2: 1 });
  for (const [s, nome] of [['bet', 'Bétula'], ['pin', 'Pinheiro'], ['aca', 'Acácia'], ['cer', 'Cerejeira'], ['cav', 'Carvalho-escuro']]) {
    rawCube('tronco_' + s, 'Tronco de ' + nome, 'Madeira', s + '_cs', { top: s + '_an', bottom: s + '_an', tool: 'axe', hard: 2.2 }, { 5: 1, 105: 1 });
    rawCube('tabuas_' + s, 'Tábuas de ' + nome, 'Madeira', s + '_tb', { tool: 'axe', hard: 1.6 }, { 7: 1, 105: 1 });
    rawCube('folhas_' + s, 'Folhas de ' + nome, 'Madeira', s + '_fl', { tool: 'axe', hard: 0.25, trans: true }, { 6: 1, 105: 1 });
  }
  plant('tulipa_v', 'Tulipa vermelha', 'tulipa_v', { 105: 1 });
  plant('tulipa_r', 'Tulipa rosa', 'tulipa_r', { 105: 1 });
  plant('margarida', 'Margarida', 'margarida', { 105: 1 });
  plant('lavanda', 'Lavanda', 'lavanda', { 105: 1 });
  plant('centaurea', 'Centáurea', 'centaurea', { 105: 1 });
  plant('orquidea', 'Orquídea', 'orquidea', { 105: 2 });
  plant('moita', 'Moita com frutinhas', 'moita', { 105: 2 });
  plant('cogu_v', 'Cogumelo vermelho', 'cogu_v', { 105: 2, 2: 1 });
  plant('cogu_m', 'Cogumelo marrom', 'cogu_m', { 105: 2, 2: 1 });
  plant('grama_s', 'Grama seca', 'grama_s', { 105: 1 });

  /* ====== LOFT DE TIJOLOS (estilo aconchegante de tijolo, madeira e lanternas): ids novos no FIM ====== */
  cube('tijolo_r', 'Tijolo aparente vermelho', 'Paredes', 'tijolo_r', { hard: 2.2 });
  cube('azulejo', 'Azulejo azul (mosaico)', 'Paredes', 'azulejo', { hard: 1.8 });
  cube('forro_c', 'Forro de madeira (tábuas)', 'Paredes', 'forro_t', { tool: 'axe', hard: 1.6 });
  cube('forro_n', 'Viga de madeira escura', 'Paredes', 'viga_t', { tool: 'axe', hard: 1.8 });
  cube('piso_t', 'Piso de tábuas escuras', 'Pisos', 'piso_t', { tool: 'axe', hard: 2, bottom: 'g_branco' });
  // lanterna pendurada por corrente (2 blocos: corrente em cima, lanterna embaixo) e lanterna de mesa
  lamp('lanterna_p', 'Lanterna pendurada', (on) => [[bx(48.4, 66, 48.4, 51.6, 100, 51.6, 'preto'), bx(40, 62, 40, 60, 68, 60, 'preto'), bx(36, 30, 36, 64, 62, 64, { all: on ? 'lant' : 'vidro_p' }), bx(38, 26, 38, 62, 30, 62, 'preto')],
    [bx(48.4, 0, 48.4, 51.6, 100, 51.6, 'preto'), bx(40, 96, 40, 60, 100, 60, 'preto')]], { emit: 5, tool: 'pick', tall: true, kind: 'indirect' });
  lamp('lanterna_m', 'Lanterna de mesa', (on) => [bx(34, 0, 34, 66, 3, 66, 'preto'), bx(38, 3, 38, 62, 33, 62, { all: on ? 'lant' : 'vidro_p' }), bx(34, 33, 34, 66, 37, 66, 'preto'), bx(45, 37, 48, 55, 46, 52, 'preto')], { emit: 5, kind: 'indirect' });
  lamp('lanterna_c', 'Lanterna sobre criado-mudo', (on) => [bx(34, -50, 34, 66, -47, 66, 'preto'), bx(38, -47, 38, 62, -17, 62, { all: on ? 'lant' : 'vidro_p' }), bx(34, -17, 34, 66, -13, 66, 'preto'), bx(45, -13, 48, 55, -4, 52, 'preto')], { emit: 5, kind: 'indirect' });
  // cama king verde (veludo) com travesseiros e manta estampada nos pés
  {
    const BASE = [bx(4, 0, 6, 10, 10, 12, 'preto'), bx(90, 0, 6, 96, 10, 12, 'preto'), bx(4, 0, 90, 10, 10, 96, 'preto'), bx(90, 0, 90, 96, 10, 96, 'preto'), bx(2, 10, 2, 98, 36, 100, 'nogueira')];
    reg('cama_c_v', 'Cama verde (cabeceira)', 'Quarto', [...BASE, bx(0, 36, 9, 100, 61, 100, 'tec_branco'), bx(0, 58, 42, 100, 63, 100, 'veludo_v'), bx(0, 12, 0, 100, 105, 9, 'carv'),
      bx(8, 61, 12, 46, 75, 42, 'veludo_v'), bx(54, 61, 12, 92, 75, 42, 'tec_bege'), bx(28, 61, 34, 72, 71, 52, 'laca_areia')], { rot: true, use: 'bed' });
    reg('cama_p_v', 'Cama verde (pé)', 'Quarto', [...BASE, bx(0, 36, 0, 100, 61, 98, 'tec_branco'), bx(0, 58, 0, 100, 63, 98, 'veludo_v'), bx(2, 36, 98, 98, 44, 100, 'nogueira'), bx(0, 62.5, 0, 100, 64.2, 70, { all: 'tec_bege', t: 'rug2' })], { rot: true, use: 'bed' });
  }
  // tapete persa 3×3 (cada bloco mostra uma fatia do desenho): tapete_pIJ, I = coluna (leste), J = fileira (sul)
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) reg('tapete_p' + i + j, 'Tapete persa (' + i + ',' + j + ')', 'Decoração', [bx(0, 0, 0, 100, 1.6, 100, { all: 'tec_bege', t: 'rg' + i + j })], { hard: 0.5 });
  // gato deitado (pelagem marrom, peito e patas claras)
  reg('gato', 'Gato deitado', 'Decoração', [bx(22, 0, 30, 76, 16, 54, 'nogueira'), bx(72, 2, 28, 94, 20, 48, 'nogueira'), bx(74, 18, 28, 80, 26, 34, 'nogueira'), bx(86, 18, 28, 92, 26, 34, 'nogueira'),
    bx(90, 6, 36, 96, 11, 40, 'preto'), bx(4, 2, 40, 24, 8, 47, 'carv'), bx(0, 0, 44, 8, 6, 52, 'tec_bege'), bx(28, 0, 48, 52, 5, 56, 'tec_bege'), bx(62, 0, 28, 82, 12, 36, 'tec_bege')], { rot: true, hard: 0.3 });
  // computador antigo sobre mesa de 75 cm (y negativo = apoiado no tampo): torre, monitor e teclado
  reg('computador', 'Computador antigo', 'Decoração', [bx(6, -25, 20, 32, 11, 62, 'laca_b'), bx(8, -10, 62, 30, -8, 63, 'preto'), bx(44, -25, 36, 76, -22, 62, 'preto'), bx(54, -22, 44, 66, -16, 54, 'preto'),
    bx(36, -16, 30, 84, 16, 58, 'laca_b'), bx(40, -12, 58, 80, 12, 59.5, { all: 'preto', s: 'tv_off', fit: 's' }), bx(36, -25, 66, 84, -22.5, 86, 'laca_b')], { rot: true, hard: 0.6 });
  // hera caindo da estante (galhos de folhas penduradas)
  reg('hera', 'Hera pendurada', 'Decoração', [bx(34, 10, 34, 66, 28, 66, 'ceram'), bx(8, -60, 8, 42, 26, 38, 'leaf'), bx(46, -30, 12, 84, 30, 44, 'leaf'), bx(20, -78, 46, 54, 28, 74, 'leaf'), bx(58, -52, 52, 90, 26, 80, 'leaf')], { hard: 0.3 });

  /* ====== LOFT INDUSTRIAL (pé-direito duplo, concreto, tijolo, aço preto, nogueira e LED): ids novos no FIM ====== */
  cube('conc_pol', 'Concreto polido', 'Pisos', 'conc_pol', { hard: 2.2, bottom: 'g_branco' });
  cube('conc_esc', 'Concreto cinza-escuro', 'Paredes', 'conc_esc', { hard: 2.2 });
  cube('tijolo_g', 'Tijolo cinza-escuro', 'Paredes', 'tijolo_g', { hard: 2.2 });
  // janela de loft: vidro de 1 cm no meio da parede, montantes pretos de 4 cm só onde há divisão (L/R), peitoril (b), meio (m) e topo com bandeira (t)
  const JL = (pos, L, R) => {
    const o = [bx(0, 0, 49.2, 100, 100, 50.8, 'glass_pane')];
    if (L) o.push(bx(0, 0, 45, 4, 100, 55, 'preto'));
    if (R) o.push(bx(96, 0, 45, 100, 100, 55, 'preto'));
    if (pos === 'b') o.push(bx(0, 0, 45, 100, 5, 55, 'preto'));
    if (pos === 't') o.push(bx(0, 95, 45, 100, 100, 55, 'preto'), bx(0, 0, 45, 100, 4, 55, 'preto'));
    return o;
  };
  for (const pos of ['b', 'm', 't']) for (const sd of ['', 'L', 'R', 'LR']) reg('jl_' + pos + sd, 'Janela de loft (' + pos + (sd || '-') + ')', 'Portas', JL(pos, sd.includes('L'), sd.includes('R')), { rot: true, tool: 'pick', hard: 0.8 });
  // lareira (2 metades): boca com moldura de tijolo vermelho, verga e fundo de tijolo escuro, lenha e chamas animadas (camada da fogueira)
  const LAR = (left) => {
    const sx = left ? [0, 18] : [82, 100];
    return [bx(sx[0], 0, 0, sx[1], 72, 100, 'tijolo_r'), bx(0, 72, 0, 100, 100, 100, 'tijolo_g'), bx(0, 0, 0, 100, 72, 24, 'tijolo_g'),
      bx(0, 0, 24, 100, 8, 100, 'cqueim_d'), bx(left ? 30 : 0, 8, 40, left ? 100 : 70, 16, 54, 'nogueira'), bx(left ? 40 : 0, 8, 58, left ? 100 : 60, 15, 70, 'carv'),
      bx(left ? 26 : 0, 14, 38, left ? 100 : 74, 58, 72, { all: 33 })];
  };
  reg('lareira_e', 'Lareira (metade esquerda)', 'Sala', LAR(true), { rot: true, tool: 'pick', emit: 7, hard: 2.5, use: 'fire' });
  reg('lareira_d', 'Lareira (metade direita)', 'Sala', LAR(false), { rot: true, tool: 'pick', emit: 7, hard: 2.5, use: 'fire' });
  // prateleira flutuante de nogueira (100×34 cm, 8 cm de espessura) com fita de LED embaixo da borda e luz lavando a parede; variantes com livros, planta, vaso e hera
  const PCOL = ['g_terra', 'tec_azul', 'veludo_v', 'tec_bege', 'couro_p', 'laca_sage', 'tec_branco', 'preto', 'g_petro'];
  const BOOKS = (x0, x1, seed) => {
    const o = []; let x = x0, i = 0;
    while (x < x1 - 3) { const w = 4 + ((seed * 7 + i * 3) % 3), h = 18 + ((seed * 5 + i * 7) % 9); o.push(bx(x, 34, 4, Math.min(x + w, x1), 34 + h, 24, PCOL[(seed + i * 4) % PCOL.length])); x += w + 0.4; i++; }
    return o;
  };
  const WASH = (y0, y1, z) => bx(0, y0, z, 100, y1, z + 0.8, { all: 'ledg', fit: 's', nc: true });   // luz da fita lavando a superfície atrás (forte em cima, some para baixo)
  const SHELF = [bx(0, 26, 0, 100, 34, 34, 'nogueira'), bx(1, 24.4, 26, 99, 26, 33, 'led')];   // a parede é iluminada pela luz da fita (emissão suave), não por desenho
  const PLANTA_P = (x, z) => [bx(x, 34, z, x + 16, 48, z + 16, 'g_terra'), bx(x + 2, 48, z + 2, x + 14, 62, z + 14, 'leaf'), bx(x - 2, 54, z + 5, x + 18, 58, z + 11, 'leaf')];
  const SH = { rot: true, wall: true, tool: 'axe', emit: 6, kind: 'indirect' };
  reg('prat_led', 'Prateleira flutuante com LED', 'Sala', SHELF, SH);
  reg('prat_livros1', 'Prateleira com livros (1)', 'Sala', [...SHELF, ...BOOKS(6, 52, 1), bx(62, 34, 6, 90, 39, 24, 'g_terra'), bx(64, 39, 7, 88, 43, 23, 'tec_azul'), bx(66, 43, 8, 86, 46, 22, 'tec_bege')], SH);
  reg('prat_livros2', 'Prateleira com livros (2)', 'Sala', [...SHELF, ...BOOKS(40, 96, 2), bx(10, 34, 8, 26, 52, 22, 'ceram')], SH);
  reg('prat_planta', 'Prateleira com planta', 'Sala', [...SHELF, ...PLANTA_P(40, 8), ...BOOKS(70, 92, 3)], SH);
  reg('prat_vaso', 'Prateleira com vaso e moldura', 'Sala', [...SHELF, bx(20, 34, 10, 34, 58, 22, 'ceram'), bx(24, 58, 14, 30, 62, 18, 'ceram'), bx(55, 34, 2, 85, 64, 6, { all: 'nogueira', s: 'art1', fit: 's' }), bx(58, 34, 6, 82, 36, 14, 'nogueira')], SH);
  reg('prat_hera', 'Prateleira com hera', 'Sala', [...SHELF, bx(30, 34, 6, 50, 50, 24, 'g_terra'), bx(26, 48, 6, 56, 60, 26, 'leaf'),
    bx(14, -50, 22, 22, 46, 28, 'leaf'), bx(24, -20, 24, 31, 44, 30, 'leaf'), bx(36, -70, 22, 43, 44, 28, 'leaf'), bx(48, -36, 24, 55, 44, 30, 'leaf'), bx(60, -58, 22, 67, 42, 28, 'leaf'), bx(10, -10, 20, 18, 4, 30, 'leaf'), bx(40, -88, 20, 48, -66, 28, 'leaf')], SH);
  // TV de 2,4 m × 1,35 m (sobra para os lados do bloco; sem colisão) e rack baixo escuro com nichos de nogueira e LED embaixo
  reg('tv_xl', 'TV grande de parede', 'Sala', [bx(-80, -25, 0, 180, 125, 6, { all: 'preto', s: 'tv_off', fit: 's', nc: true })], { rot: true, wall: true, tool: 'pick' });
  reg('rack2_f', 'Rack escuro (fechado)', 'Sala', [bx(0, 8, 0, 100, 46, 42, CAB('laca_g')), bx(1, 7, 34, 99, 8, 40, 'led')], { rot: true, use: 'storage', emit: 3, kind: 'indirect' });
  reg('rack2_n', 'Rack escuro (nicho)', 'Sala', [bx(0, 8, 0, 100, 12, 42, 'laca_g'), bx(0, 42, 0, 100, 46, 42, 'laca_g'), bx(0, 12, 0, 3, 42, 42, 'laca_g'), bx(97, 12, 0, 100, 42, 42, 'laca_g'),
    bx(3, 12, 0, 97, 42, 3, 'nogueira'), bx(3, 12, 3, 97, 13, 40, 'nogueira'), bx(10, 13, 8, 58, 19, 34, 'preto'), ...BOOKS(66, 94, 5).map((b) => { b.b[1] -= 14; b.b[4] -= 14; return b; }), bx(1, 7, 34, 99, 8, 40, 'led')], { rot: true, emit: 3, kind: 'indirect' });
  // sofá grafite modular (assento a 42 cm, encosto até 78 cm, braços de 20 cm), almofadas, manta e pufe; variantes "_t" sobre o tapete
  const SF = 'tec_grafite', RUG = bx(0, 0, 0, 100, 1.6, 100, { all: 'tec_bege', t: 'rug_l' });
  const SBASE = [bx(4, 0, 4, 96, 6, 96, 'preto'), bx(0, 6, 0, 100, 24, 100, SF)];
  const SBACK = [bx(0, 24, 0, 100, 70, 16, SF), bx(1, 42, 16, 99, 78, 32, SF)];
  const SOFA = (kind) => {
    if (kind === 'm') return [...SBASE, ...SBACK, bx(1, 24, 32, 99, 42, 99, SF)];
    if (kind === 'c') return [...SBASE, ...SBACK, bx(0, 24, 16, 16, 70, 100, SF), bx(16, 42, 32, 32, 78, 99, SF), bx(32, 24, 32, 99, 42, 99, SF)];
    if (kind === 'e') return [...SBASE, ...SBACK, bx(80, 6, 0, 100, 60, 100, SF), bx(1, 24, 32, 79, 42, 99, SF)];
    return [...SBASE, ...SBACK, bx(0, 6, 0, 20, 60, 100, SF), bx(21, 24, 32, 99, 42, 99, SF)];   // 'd': braço do outro lado
  };
  const ALM = (x, mat) => [bx(x, 42, 30, x + 40, 76, 46, mat)];
  const MANTA = [bx(30, 42, 32, 72, 43.6, 100, 'manta'), bx(30, 14, 99, 72, 43.6, 100.8, 'manta')];
  const SO = { rot: true, use: 'seat', h: 0.42 };
  reg('sofa2_m', 'Sofá grafite (módulo)', 'Sala', SOFA('m'), SO);
  reg('sofa2_c', 'Sofá grafite (canto)', 'Sala', SOFA('c'), SO);
  reg('sofa2_e', 'Sofá grafite (ponta, braço à direita)', 'Sala', SOFA('e'), SO);
  reg('sofa2_d', 'Sofá grafite (ponta, braço à esquerda)', 'Sala', SOFA('d'), SO);
  reg('sofa2_m_a', 'Sofá grafite com almofada clara', 'Sala', [...SOFA('m'), ...ALM(30, 'tec_branco')], SO);
  reg('sofa2_m_b', 'Sofá grafite com almofadas estampadas', 'Sala', [...SOFA('m'), ...ALM(8, 'almof_p'), ...ALM(52, 'almof_p')], SO);
  reg('sofa2_c_a', 'Sofá grafite (canto) com almofadas', 'Sala', [...SOFA('c'), bx(36, 42, 30, 74, 76, 46, 'tec_bege'), bx(18, 42, 50, 34, 76, 88, 'almof_p')], SO);
  reg('sofa2_m_manta', 'Sofá grafite com manta', 'Sala', [...SOFA('m'), ...MANTA], SO);
  const PUFE = [bx(4, 0, 4, 96, 6, 96, 'preto'), bx(0, 6, 0, 100, 38, 100, SF), bx(1, 38, 1, 99, 44, 99, SF)];
  reg('pufe2_t', 'Pufe grafite sobre tapete', 'Sala', [RUG, ...PUFE], { rot: true, use: 'seat', h: 0.44 });
  reg('pufe2_manta_t', 'Pufe grafite com manta sobre tapete', 'Sala', [RUG, ...PUFE, bx(30, 44, 0, 74, 45.6, 100, 'almof_p'), bx(30, 10, -0.8, 74, 45.6, 0, 'almof_p')], { rot: true, use: 'seat', h: 0.44 });
  reg('tapete_losango', 'Tapete creme com losangos', 'Decoração', [RUG], { hard: 0.5 });
  // mesa de centro de nogueira com estrutura de aço preto e prateleira (2 blocos: 200×92×46 cm), já sobre o tapete
  const MESA2 = (end) => {
    const x0 = end ? 2 : 0, x1 = end ? 100 : 98, lx = end ? 2 : 94;
    return [RUG, bx(x0, 40, 4, x1, 46, 96, 'nogueira'), bx(x0, 36, 4, x1, 40, 6, 'preto'), bx(x0, 36, 94, x1, 40, 96, 'preto'), bx(lx, 36, 4, lx + 4, 40, 96, 'preto'),
      bx(lx, 1.6, 4, lx + 4, 36, 8, 'preto'), bx(lx, 1.6, 92, lx + 4, 36, 96, 'preto'), bx(x0 + 4, 9, 8, x1 - 4, 12, 92, 'nogueira')];
  };
  reg('mesa2_a', 'Mesa de centro industrial (ponta A)', 'Sala', [...MESA2(true), bx(34, 46, 40, 42, 56, 48, 'ceram'), bx(42, 48, 42, 44, 54, 46, 'ceram'), bx(62, 46, 22, 70, 54, 30, 'vidro_p'), bx(63, 46, 23, 69, 51, 29, 'tec_bege'),
    bx(52, 46, 56, 82, 49, 76, 'veludo_v'), bx(53, 49, 57, 81, 51, 75, 'tec_branco')], { rot: true, st: 18 });
  reg('mesa2_b', 'Mesa de centro industrial (ponta B)', 'Sala', [...MESA2(false), bx(40, 46, 32, 58, 60, 50, 'g_terra'), bx(42, 60, 34, 56, 76, 48, 'leaf'), bx(36, 66, 38, 62, 70, 44, 'leaf'), bx(46, 74, 40, 52, 84, 42, 'leaf')], { rot: true, st: 18 });
  // mesa lateral de nogueira com xícaras e vaso de suculenta
  reg('mesa_lat2', 'Mesa lateral industrial', 'Sala', [bx(5, 52, 5, 95, 56, 95, 'nogueira'), bx(8, 10, 8, 92, 13, 92, 'nogueira'), bx(5, 0, 5, 9, 52, 9, 'preto'), bx(91, 0, 5, 95, 52, 9, 'preto'), bx(5, 0, 91, 9, 52, 95, 'preto'), bx(91, 0, 91, 95, 52, 95, 'preto'),
    bx(55, 56, 52, 85, 74, 82, 'g_terra'), bx(58, 74, 55, 82, 90, 79, 'leaf'), bx(64, 86, 62, 76, 100, 72, 'leaf'), bx(15, 56, 18, 25, 66, 28, 'ceram'), bx(25, 58, 21, 27, 64, 25, 'ceram'), bx(30, 56, 32, 40, 64, 42, 'tec_branco'), bx(12, 56, 46, 40, 57, 72, 'carv')], { st: 18 });
  // gato deitado sobre o tapete
  reg('gato_t', 'Gato deitado (no tapete)', 'Decoração', [RUG, bx(22, 1.6, 30, 76, 17, 54, 'nogueira'), bx(72, 3, 28, 94, 21, 48, 'nogueira'), bx(74, 19, 28, 80, 27, 34, 'nogueira'), bx(86, 19, 28, 92, 27, 34, 'nogueira'),
    bx(90, 7, 36, 96, 12, 40, 'preto'), bx(4, 3, 40, 24, 9, 47, 'carv'), bx(0, 1.6, 44, 8, 7, 52, 'tec_bege'), bx(28, 1.6, 48, 52, 6, 56, 'tec_bege'), bx(62, 1.6, 28, 82, 13, 36, 'tec_bege'),
    bx(34, 17, 32, 38, 17.5, 52, 'preto'), bx(46, 17, 32, 50, 17.5, 52, 'preto'), bx(58, 17, 32, 62, 17.5, 52, 'preto')], { rot: true, hard: 0.3 });
  // lanterna de gaiola (aço preto, vidro e luz âmbar) e corrente (pendurada em vários blocos)
  lamp('lanterna_g', 'Lanterna de gaiola', (on) => [bx(32, 16, 32, 68, 20, 68, 'preto'), bx(31, 76, 31, 69, 80, 69, 'preto'), bx(37, 80, 37, 63, 86, 63, 'preto'), bx(46, 86, 48, 54, 100, 52, 'preto'),
    bx(32, 20, 32, 35, 76, 35, 'preto'), bx(65, 20, 32, 68, 76, 35, 'preto'), bx(32, 20, 65, 35, 76, 68, 'preto'), bx(65, 20, 65, 68, 76, 68, 'preto'),
    bx(35, 20, 35, 65, 76, 65, { all: on ? 'lant' : 'vidro_p' })], { emit: 5, tool: 'pick', kind: 'indirect' });
  reg('corrente', 'Corrente', 'Luz', [0, 1, 2, 3, 4].map((i) => (i & 1) ? bx(48.4, i * 20, 45, 51.6, i * 20 + 16, 55, { all: 'preto', nc: true }) : bx(45, i * 20, 48.4, 55, i * 20 + 16, 51.6, { all: 'preto', nc: true })), { tool: 'pick', hard: 0.4 });
  // escada de aço escuro (2 degraus de 50 cm por bloco; a frente é o lado baixo) e guarda-corpo de vidro com perfil preto
  reg('degrau_aco', 'Escada flutuante de aço', 'Sala', [bx(0, 42, 50, 92, 50, 100, 'laca_g'), bx(0, 92, 0, 92, 100, 50, 'laca_g'), bx(92, 0, 50, 100, 50, 100, 'preto'), bx(92, 0, 0, 100, 100, 50, 'preto')], { rot: true, tool: 'pick', hard: 2 });
  reg('guarda_vidro', 'Guarda-corpo de vidro', 'Portas', [bx(0, 0, 0, 4, 100, 6, 'preto'), bx(96, 0, 0, 100, 100, 6, 'preto'), bx(0, 96, 0, 100, 100, 6, 'preto'), bx(0, 0, 0, 100, 4, 6, 'preto'), bx(4, 4, 2.4, 96, 96, 3.6, 'glass_pane')], { rot: true, tool: 'pick', hard: 0.8 });
  // ilha de mármore preto com tampo em balanço, frente de nogueira e LED embaixo do balanço; banqueta alta; pendente linear; cafeteira
  reg('ilha_m', 'Ilha de mármore preto com LED', 'Cozinha', [bx(0, 6, 0, 100, 88, 68, 'porc_m'), bx(2, 0, 2, 98, 6, 66, 'preto'), bx(0, 6, 68, 100, 86, 71, 'canelado_n'), bx(0, 88, 0, 100, 94, 100, 'porc_m'), bx(1, 86.4, 88, 99, 88, 96, 'led')],
    { rot: true, tool: 'pick', st: 18, emit: 5, kind: 'indirect' });
  reg('banqueta2', 'Banqueta alta de madeira', 'Cozinha', [bx(26, 68, 26, 74, 74, 74, 'nogueira'), bx(28, 0, 28, 32, 68, 32, 'preto'), bx(68, 0, 28, 72, 68, 32, 'preto'), bx(28, 0, 68, 32, 68, 72, 'preto'), bx(68, 0, 68, 72, 68, 72, 'preto'),
    bx(28, 24, 32, 32, 27, 68, 'preto'), bx(68, 24, 32, 72, 27, 68, 'preto')], { use: 'seat', h: 0.74 });
  lamp('pendente_lin', 'Pendente linear', (on) => [bx(0, 30, 40, 100, 38, 60, 'preto'), bx(2, 29, 42, 98, 30, 58, { all: on ? 'led' : 'preto' }), bx(10, 38, 49, 12, 100, 51, 'preto'), bx(88, 38, 49, 90, 100, 51, 'preto')],
    { emit: 7, tool: 'pick', kind: 'direct' });
  reg('cafeteira', 'Cafeteira expresso', 'Cozinha', [bx(28, -10, 22, 72, 30, 58, 'preto'), bx(30, 30, 24, 70, 36, 56, 'inox'), bx(40, -10, 58, 60, -8, 70, 'inox'), bx(44, -8, 60, 52, -1, 66, 'ceram'), bx(36, 18, 58, 64, 24, 64, 'inox')], { rot: true, tool: 'pick' });
  reg('cabo', 'Cabo de pendente', 'Luz', [bx(10, 0, 49, 11.6, 100, 51, { all: 'preto', nc: true }), bx(88.4, 0, 49, 90, 100, 51, { all: 'preto', nc: true })], { tool: 'pick', hard: 0.3 });
  cube('forro_l', 'Forro de tábuas longas escuras', 'Paredes', 'forro_l', { tool: 'axe', hard: 1.6 });
  /* ====== MEZANINO E COZINHA DO LOFT INDUSTRIAL (detalhes da referência): ids novos no FIM ====== */
  // laje do mezanino: 40 cm de concreto escuro no alto do bloco (a cozinha embaixo tem 3,6 m); variante de borda com fita de LED quente embaixo, junto da frente
  reg('laje_mez', 'Laje do mezanino', 'Paredes', [bx(0, 60, 0, 100, 100, 100, 'aco_esc')], { tool: 'pick', hard: 2.5 });
  reg('laje_mez_led', 'Laje do mezanino (borda com LED)', 'Paredes', [bx(0, 60, 0, 100, 100, 100, 'aco_esc'), bx(0, 58.4, 88, 100, 60, 95, 'led')], { rot: true, tool: 'pick', hard: 2.5, emit: 5, kind: 'indirect' });
  // guarda-corpo do mezanino: um montante preto fino por bloco, corrimão contínuo e vidro (1,05 m)
  reg('guarda_vidro2', 'Guarda-corpo de vidro (montante por bloco)', 'Portas', [bx(0, 0, 0, 3.2, 106, 5, 'preto'), bx(0, 102, 0, 100, 106, 5, 'preto'), bx(3.2, 2, 2, 100, 102, 3.2, 'glass_pane')], { rot: true, tool: 'pick', hard: 0.8 });
  // escada maciça cinza-escura: degraus de 50 cm com a massa em ziguezague por baixo (a de baixo é cheia)
  reg('degrau_z', 'Escada maciça (ziguezague)', 'Sala', [bx(0, 0, 50, 100, 50, 100, 'aco_esc'), bx(0, 50, 0, 100, 100, 50, 'aco_esc'), bx(0, 0, 40, 100, 100, 56, 'aco_esc')], { rot: true, tool: 'pick', hard: 2 });
  reg('degrau_s', 'Escada maciça (primeiro lance)', 'Sala', [bx(0, 0, 50, 100, 50, 100, 'aco_esc'), bx(0, 0, 0, 100, 100, 50, 'aco_esc')], { rot: true, tool: 'pick', hard: 2 });
  // armário alto de nogueira sem puxador (do 3º bloco até a laje), com fita de LED embaixo lavando o fundo escuro
  reg('armario_sup_n', 'Armário alto de nogueira com LED', 'Cozinha', [bx(0, 12, 0, 100, 160, 34, 'nog_v'), bx(0.6, 12, 34, 49.6, 160, 36, 'nog_v'), bx(50.4, 12, 34, 99.4, 160, 36, 'nog_v'),
    bx(2, 10.4, 22, 98, 12, 30, 'led')], { rot: true, wall: true, use: 'storage', emit: 5, kind: 'indirect' });
  // bancada escura: corpo grafite com portas lisas, tampo de pedra preta de 5 cm; variantes com faqueiro e com pia
  const BP = [bx(2, 0, 2, 98, 10, 54, 'preto'), bx(0, 10, 0, 100, 87, 58, 'laca_g'), bx(0.6, 12, 58, 49.6, 86, 59.6, 'laca_g'), bx(50.4, 12, 58, 99.4, 86, 59.6, 'laca_g')];
  reg('baixo_p', 'Bancada escura', 'Cozinha', [...BP, bx(0, 87, 0, 100, 92, 62, 'pedra_p')], { rot: true, use: 'storage', st: 18 });
  reg('baixo_p_dec', 'Bancada escura com faqueiro', 'Cozinha', [...BP, bx(0, 87, 0, 100, 92, 62, 'pedra_p'), bx(14, 92, 16, 26, 112, 30, 'carv'), bx(16, 112, 20, 18, 120, 24, 'preto'), bx(20, 112, 20, 22, 118, 24, 'preto'),
    bx(32, 92, 18, 38, 116, 24, 'vidro_p')], { rot: true, use: 'storage', st: 18 });
  reg('pia_p', 'Bancada escura com pia', 'Cozinha', [...BP, bx(0, 87, 0, 100, 92, 8, 'pedra_p'), bx(0, 87, 50, 100, 92, 62, 'pedra_p'), bx(0, 87, 8, 14, 92, 50, 'pedra_p'), bx(86, 87, 8, 100, 92, 50, 'pedra_p'),
    bx(14, 70, 8, 86, 72, 50, 'inox'), bx(14, 72, 8, 16, 92, 50, 'inox'), bx(84, 72, 8, 86, 92, 50, 'inox'), bx(46, 92, 2, 52, 124, 8, 'preto'), bx(46, 118, 8, 52, 124, 26, 'preto')], { rot: true, use: 'tap', st: 18 });
  // torre escura com forno embutido na altura dos olhos (base + parte do forno, que sobe até a laje)
  reg('torre_p_b', 'Torre escura (base)', 'Cozinha', [bx(2, 0, 2, 98, 10, 54, 'preto'), bx(0, 10, 0, 100, 100, 60, 'laca_g'), bx(0.6, 12, 60, 99.4, 98, 61.6, 'laca_g')], { rot: true, use: 'storage' });
  reg('torre_p_forno', 'Torre escura com forno', 'Cozinha', [bx(0, 0, 0, 100, 160, 60, 'laca_g'), bx(8, 14, 60, 92, 76, 62, 'inox'), bx(16, 22, 62, 84, 60, 62.8, 'preto'), bx(16, 66, 62, 84, 69, 65, 'inox'),
    bx(42, 71, 62, 58, 74, 62.6, 'led'), bx(0.6, 84, 60, 99.4, 158, 61.6, 'laca_g')], { rot: true, st: 19 });
  // ilha de mármore preto (tampo em balanço de 30 cm, frente de nogueira lavada por LED); ponta com cascata de mármore; módulo com cooktop; módulo com xícara e tábua de pão
  const IL = [bx(0, 6, 0, 100, 88, 68, 'marm_n'), bx(2, 0, 2, 98, 6, 66, 'preto'), bx(0, 6, 68, 100, 86, 71, 'nog_v'), bx(0, 88, 0, 100, 94, 100, 'pedra_p'), bx(1, 86.4, 90, 99, 88, 97, 'led')];
  const ILO = { rot: true, tool: 'pick', st: 18, emit: 5, kind: 'indirect' };
  reg('ilha_p', 'Ilha preta com LED', 'Cozinha', IL, ILO);
  reg('ilha_p_fim', 'Ilha preta (ponta em cascata)', 'Cozinha', [...IL, bx(94, 0, 0, 100, 94, 100, 'marm_n')], ILO);
  reg('ilha_p_cook', 'Ilha preta com cooktop', 'Cozinha', [...IL, bx(12, 94, 14, 70, 95, 56, { all: 'preto', t: 'cook_top', fit: 't' }), bx(74, 94, 56, 84, 104, 66, 'ceram'), bx(84, 96, 59, 86, 102, 63, 'ceram')], { rot: true, tool: 'pick', st: 19, emit: 5, kind: 'indirect' });
  reg('ilha_p_dec', 'Ilha preta com tábua de pão', 'Cozinha', [...IL, bx(20, 94, 16, 70, 96, 50, 'carv'), bx(26, 96, 22, 44, 104, 44, 'tec_bege'), bx(46, 96, 24, 62, 102, 42, 'terra_b')], ILO);
  // banqueta alta toda de nogueira: assento grosso, pés de madeira e travessas
  reg('banqueta3', 'Banqueta alta de nogueira', 'Cozinha', [bx(24, 64, 24, 76, 74, 76, 'mad_lisa'), bx(27, 0, 27, 32, 64, 32, 'mad_lisa'), bx(68, 0, 27, 73, 64, 32, 'mad_lisa'), bx(27, 0, 68, 32, 64, 73, 'mad_lisa'), bx(68, 0, 68, 73, 64, 73, 'mad_lisa'),
    bx(32, 22, 28, 68, 26, 31, 'mad_lisa'), bx(32, 22, 69, 68, 26, 72, 'mad_lisa'), bx(28, 22, 32, 31, 26, 68, 'mad_lisa'), bx(69, 22, 32, 72, 26, 68, 'mad_lisa')], { use: 'seat', h: 0.74 });
  // pendente retangular: moldura preta com divisões e painel âmbar, pendurado da laje por duas hastes (1 módulo = 100 cm)
  lamp('pendente_box', 'Pendente retangular âmbar', (on) => [bx(0, 26, 36, 100, 30, 64, 'preto'), bx(0, 0, 36, 100, 4, 64, 'preto'), bx(0, 4, 36, 4, 26, 64, 'preto'), bx(96, 4, 36, 100, 26, 64, 'preto'), bx(48, 4, 36, 52, 26, 64, 'preto'),
    bx(4, 4, 38, 96, 26, 62, { all: on ? 'ambar' : 'vidro_p' }), bx(20, 30, 49, 21.6, 160, 51, 'preto'), bx(78.4, 30, 49, 80, 160, 51, 'preto')], { emit: 7, tool: 'pick', kind: 'direct' });
  /* ====== ENERGIA (estilo redstone): fio, interruptor, bateria, conduítes embutidos; versões apagadas das peças com LED. ids novos no FIM ====== */
  const cond = {}, lampLike = {}, powerSrc = {}, switchOn = {}, switchOff = {}, wire = {}, wireOn = {};
  const markAll = (obj, d) => { for (const id of d.ids) obj[id] = 1; if (d.tall) for (const id of d.top) obj[id] = 1; };
  // fio no chão (cruz fina): apagado vermelho-escuro; energizado brilha (a variante acesa some da paleta)
  const FIO = (mat) => [bx(42, 0, 0, 58, 1.4, 100, { all: mat, nc: true }), bx(0, 0, 42, 100, 1.4, 58, { all: mat, nc: true }), bx(44, 0, 44, 56, 2.6, 56, { all: mat, nc: true })];
  const dFio = reg('fio', 'Fio de energia', 'Energia', FIO('g_terra'), { tool: 'pick', hard: 0.1 });
  const dFioOn = reg('fio_on', 'Fio de energia', 'Energia', FIO('cook_on'), { tool: 'pick', hard: 0.1 });
  link(dFio, dFioOn, true); markAll(cond, dFio); markAll(cond, dFioOn); markAll(wire, dFio); markAll(wire, dFioOn); markAll(wireOn, dFioOn);
  // interruptor de parede (tecla basculante + luz piloto quando ligado)
  const PLACA = bx(40, 36, 0, 60, 64, 1.6, 'laca_b');
  const dSw = reg('interruptor', 'Interruptor', 'Energia', [PLACA, bx(44, 51, 1.6, 56, 60, 3.6, 'laca_b'), bx(44, 42, 1.6, 56, 51, 2.4, 'laca_b'), bx(48, 61, 1.6, 52, 62.4, 2, 'led')], { rot: true, wall: true, use: 'switch', tool: 'pick', hard: 0.4 });
  const dSwOff = reg('interruptor_off', 'Interruptor', 'Energia', [PLACA, bx(44, 42, 1.6, 56, 51, 3.6, 'laca_b'), bx(44, 51, 1.6, 56, 60, 2.4, 'laca_b')], { rot: true, wall: true, use: 'switch', tool: 'pick', hard: 0.4 });
  link(dSw, dSwOff, true); markAll(cond, dSw); markAll(cond, dSwOff); markAll(switchOn, dSw); markAll(switchOff, dSwOff);
  // bateria: fonte sempre ligada
  const dBat = reg('bateria', 'Bateria (fonte de energia)', 'Energia', [bx(10, 0, 10, 90, 70, 90, 'preto'), bx(16, 70, 16, 84, 74, 84, 'cook_on'), bx(30, 74, 40, 40, 82, 60, 'inox'), bx(60, 74, 40, 70, 82, 60, 'inox')], { tool: 'pick' });
  markAll(cond, dBat); markAll(powerSrc, dBat);
  // conduítes embutidos: iguais aos blocos normais, mas conduzem (fiação escondida em paredes, forro e piso)
  for (const [key, nome, tex, o] of [['cond_conc', 'Concreto com conduíte', 'conc_esc', { hard: 2.2 }], ['cond_forro', 'Forro com conduíte', 'forro_l', { tool: 'axe', hard: 1.6 }],
    ['cond_piso', 'Piso de concreto com conduíte', 'conc_pol', { hard: 2.2, bottom: 'g_branco' }], ['cond_tijolo', 'Tijolo com conduíte', 'tijolo_r', { hard: 2.2 }]]) cond[cube(key, nome, 'Energia', tex, o)] = 1;
  // condutores que já existiam: corrente das lanternas, cabo do pendente e a laje do mezanino
  for (const k of ['corrente', 'cabo', 'laje_mez_led']) markAll(cond, byKey[k]);
  markAll(cond, reg('laje_mez_c', 'Laje do mezanino com conduíte', 'Energia', [bx(0, 60, 0, 100, 100, 100, 'aco_esc')], { tool: 'pick', hard: 2.5 }));   // igual à laje, mas conduz
  // peças com fita de LED ganham versão apagada (o interruptor controla); a acesa continua sendo a da paleta
  const ledOff = (key) => {
    const d = byKey[key], id0 = d.ids[0], LED = L.led, P = L.preto;
    const bl = box[id0].map((b) => ({ b: b.b.slice(), l: b.l.map((v) => (v === LED ? P : v)), fit: b.fit, k: 0, nc: b.nc }));
    const o = { rot: d.rot, wall: d.wall, tool: tool[id0], hard: hard[id0] }, u0 = usage[id0];
    if (u0) { o.use = u0.t; o.h = u0.h; o.kind = u0.kind; }
    if (station[id0]) o.st = station[id0];
    const d0 = reg(key + '_off', d.name, d.cat, bl, o);
    link(d, d0, true); markAll(lampLike, d); markAll(lampLike, d0);
    if (cond[id0]) markAll(cond, d0);
  };
  ['prat_led', 'prat_livros1', 'prat_livros2', 'prat_planta', 'prat_vaso', 'prat_hera', 'rack2_f', 'rack2_n', 'armario_sup_n', 'ilha_p', 'ilha_p_fim', 'ilha_p_cook', 'ilha_p_dec', 'laje_mez_led', 'ilha_m'].forEach(ledOff);
  // lareira apagada (clique direito acende/apaga): sem as chamas, só a lenha e o carvão; não emite luz
  for (const key of ['lareira_e', 'lareira_d']) {
    const d = byKey[key], id0 = d.ids[0];
    const bl = box[id0].filter((b) => !b.l.includes(33)).map((b) => ({ b: b.b.slice(), l: b.l.slice(), fit: b.fit, k: 0, nc: b.nc }));
    link(d, reg(key + '_off', d.name, d.cat, bl, { rot: true, tool: 'pick', hard: 2.5, use: 'fire' }), true);
  }

  // camada de neve (8 alturas de 1/8 de bloco, como um tapete que engrossa enquanto neva); só a 1ª aparece na paleta, as outras viram ela ao quebrar
  const snowL = [], snowK = {};
  for (let k = 1; k <= 8; k++) {
    const d = reg('neve_c' + k, 'Camada de neve', 'Decoração', [bx(0, 0, 0, 100, k * 12.5, 100, { all: 34, nc: k < 8 })], { tool: 'shovel', hard: 0.1 });
    snowL.push(d.ids[0]); snowK[d.ids[0]] = k;
    if (k > 1) { canon[d.ids[0]] = snowL[0]; delete item[d.ids[0]]; const i = items.findIndex((x) => x.id === d.ids[0]); if (i >= 0) items.splice(i, 1); }
  }
  // pântano: plantas (taboa na margem, barba-de-velho pendurada nas copas) e tapetes que boiam na água (a face de cima da água continua visível)
  plant('taboa', 'Taboa', 'taboa', { 105: 1 });
  plant('barba', 'Barba-de-velho', 'barba', { 105: 1 });
  const floaty = {};
  for (const [k, n, t] of [['lentilha', "Lentilha-d'água", 'lentilha'], ['vitoria', 'Vitória-régia', 'vitoria']]) {
    const d = reg(k, n, 'Decoração', [bx(0, 0, 0, 100, 0.8, 100, { all: t, nc: true })], { tool: 'axe', hard: 0.05 });
    for (const id of d.ids) floaty[id] = 1;
  }
  // forro de madeira lisa: a mesma madeira do piso vinílico de carvalho, mas igual dos dois lados (o piso tem gesso branco embaixo)
  cube('forro_liso', 'Forro de madeira lisa', 'Paredes', 'vin_o', { tool: 'axe', hard: 1.6 });
  // fogueira apagada (a chuva apaga a fogueira exposta; reacende com o acendedor). A fogueira acesa (id 30) é uma planta em X.
  {
    const d = reg('fogueira_off', 'Fogueira apagada', 'Decoração', [bx(8, 0, 38, 92, 13, 62, 'pin_cs'), bx(38, 0, 8, 62, 13, 92, 'pin_cs'), bx(26, 0, 26, 74, 3, 74, 'preto'), bx(40, 13, 40, 60, 16, 60, 'carv')], { use: 'fire', tool: 'axe', hard: 0.3 });
    const id = d.ids[0]; alt[30] = id; alt[id] = 30; canon[id] = 30; usage[30] = { t: 'fire', k: 0, h: 0 };
    delete item[id]; const i = items.findIndex((x) => x.id === id); if (i >= 0) items.splice(i, 1);
  }
  // praia: coqueiro (tronco anelado + folhas vazadas), guarda-sol listrado, espreguiçadeira, brise de madeira, ducha externa
  rawCube('tronco_coq', 'Tronco de coqueiro', 'Madeira', 'tronco_coq', { tool: 'axe', hard: 2.0 }, { 5: 1 });
  rawCube('folhas_coq', 'Folhas de coqueiro', 'Madeira', 'folha_coq', { tool: 'axe', hard: 0.2, trans: true }, { 6: 1 });
  reg('guarda_sol', 'Guarda-sol', 'Decoração', [bx(42, 0, 42, 58, 4, 58, 'preto'), bx(48, 0, 48, 52, 236, 52, 'inox'),
    bx(-110, 212, -110, 210, 220, 210, { all: 'tec_listra', nc: true }), bx(-60, 220, -60, 160, 228, 160, { all: 'tec_listra', nc: true }), bx(10, 228, 10, 90, 234, 90, { all: 'tec_listra', nc: true })], { tool: 'axe', hard: 0.3 });
  reg('espreguicadeira', 'Espreguiçadeira', 'Decoração', [bx(8, 0, 4, 14, 20, 10, 'carv'), bx(86, 0, 4, 92, 20, 10, 'carv'), bx(8, 0, 140, 14, 20, 146, 'carv'), bx(86, 0, 140, 92, 20, 146, 'carv'),
    bx(6, 18, 0, 94, 24, 150, { all: 'carv', nc: true }), bx(10, 24, 30, 90, 31, 148, { all: 'tec_branco', nc: true }), bx(10, 24, 0, 90, 50, 30, { all: 'tec_branco', nc: true }), bx(10, 50, 0, 90, 66, 12, { all: 'tec_branco', nc: true })], { rot: true, tool: 'axe', hard: 0.4 });
  reg('brise', 'Brise de madeira (ripado vazado)', 'Paredes', [0, 1, 2, 3, 4].map((i) => bx(3 + i * 20, 0, 42, 15 + i * 20, 100, 58, 'carv')), { rot: true, tool: 'axe', hard: 1.0 });
  reg('ducha_ext', 'Ducha externa', 'Banheiro', [bx(20, 0, 20, 80, 4, 80, 'deck'), bx(46, 4, 46, 54, 215, 54, 'inox'), bx(54, 200, 46, 110, 206, 54, 'inox'), bx(85, 192, 30, 115, 200, 70, 'inox')], { tool: 'pick', hard: 0.6 });
  /* ====== CASA DE PRAIA 2 (referências do usuário): ids novos no FIM ====== */
  cube('arenito_e', 'Arenito esculpido', 'Paredes', 'arenito_e', { hard: 1.6 });
  cube('pastilha_aqua', 'Pastilha de vidro água', 'Paredes', 'pastilha_aqua', { hard: 1.5 });
  // sofá praiano: branco com assento turquesa e almofadas estampadas (módulo, pontas e cantos)
  {
    const W = 'tec_branco', T = 'tec_turq', PD = 'tec_padrao';
    const base = [...FEET, bx(0, 8, 4, 100, 30, 92, W)], back = [bx(0, 30, 4, 100, 86, 28, W)];
    const pil = [bx(8, 38, 24, 44, 74, 36, PD), bx(56, 38, 24, 92, 74, 36, T)];
    reg('sofaP_m', 'Sofá praiano (módulo)', 'Sala', [...base, bx(1, 30, 32, 99, 44, 92, T), ...back, ...pil], { rot: true, ...SEAT });
    reg('sofaP_e', 'Sofá praiano (ponta esquerda)', 'Sala', [...base, bx(1, 30, 32, 84, 44, 92, T), ...back, bx(84, 30, 4, 100, 62, 92, W), bx(10, 38, 24, 46, 74, 36, PD)], { rot: true, ...SEAT });
    reg('sofaP_d', 'Sofá praiano (ponta direita)', 'Sala', [...base, bx(16, 30, 32, 99, 44, 92, T), ...back, bx(0, 30, 4, 16, 62, 92, W), bx(54, 38, 24, 90, 74, 36, T)], { rot: true, ...SEAT });
  }
  // cama turquesa com manta estampada nos pés
  {
    const BASE = [bx(4, 0, 6, 10, 10, 12, 'preto'), bx(90, 0, 6, 96, 10, 12, 'preto'), bx(4, 0, 90, 10, 10, 96, 'preto'), bx(90, 0, 90, 96, 10, 96, 'preto'), bx(2, 10, 2, 98, 36, 100, 'carv')];
    reg('cama_c_t', 'Cama turquesa (cabeceira)', 'Quarto', [...BASE, bx(0, 36, 9, 100, 61, 100, 'tec_branco'), bx(0, 58, 42, 100, 63, 100, 'tec_turq'), bx(0, 12, 0, 100, 105, 9, 'carv'),
      bx(6, 61, 12, 32, 77, 40, 'tec_branco'), bx(36, 61, 12, 64, 77, 40, 'tec_turq'), bx(68, 61, 12, 94, 77, 40, 'tec_branco'), bx(38, 61, 40, 62, 72, 50, 'tec_padrao')], { rot: true, use: 'bed' });
    reg('cama_p_t', 'Cama turquesa (pé)', 'Quarto', [...BASE, bx(0, 36, 0, 100, 61, 98, 'tec_branco'), bx(0, 58, 0, 100, 63, 98, 'tec_turq'), bx(18, 62.5, 0, 72, 64.2, 98, 'tec_padrao'), bx(18, 28, 98, 72, 64.2, 100, 'tec_padrao')], { rot: true, use: 'bed' });
  }
  // fogueira de chão (anel de pedra com lenha); a chuva apaga quando exposta; acende/apaga no clique
  {
    const RING = [bx(10, 0, 10, 90, 14, 22, 'andesito'), bx(10, 0, 78, 90, 14, 90, 'andesito'), bx(10, 0, 22, 22, 14, 78, 'andesito'), bx(78, 0, 22, 90, 14, 78, 'andesito'), bx(22, 0, 22, 78, 4, 78, 'preto'),
      bx(26, 4, 42, 74, 12, 54, 'pin_cs'), bx(42, 4, 26, 54, 12, 74, 'pin_cs')];
    const on = reg('fogo_chao', 'Fogueira de chão', 'Decoração', [...RING, bx(24, 6, 24, 76, 62, 76, { all: 33 })], { tool: 'pick', emit: 7, hard: 1.2, use: 'fire' });
    const off = reg('fogo_chao_off', 'Fogueira de chão', 'Decoração', [...RING, bx(30, 4, 30, 70, 8, 70, 'carv')], { tool: 'pick', hard: 1.2, use: 'fire' });
    link(on, off, true);
  }
  // varal de luzes (lâmpadas penduradas num fio): acende e apaga no interruptor
  lamp('varal_luz', 'Varal de luzes', (on) => [bx(0, 92, 49, 100, 93.5, 51, 'preto'), ...[12.5, 37.5, 62.5, 87.5].map((c, i) => bx(c - 0.8, 84 - (i % 2) * 6, 49.2, c + 0.8, 92, 50.8, 'preto')),
    ...[12.5, 37.5, 62.5, 87.5].map((c, i) => bx(c - 4, 76 - (i % 2) * 6, 46, c + 4, 84 - (i % 2) * 6, 54, { all: on ? 'lant' : 'vidro_p' }))], { rot: true, emit: 5, kind: 'indirect', tool: 'pick' });
  // pranchas de surfe encostadas na parede (2 blocos de altura)
  for (const [k, n, body, stripe] of [['prancha_a', 'Prancha de surfe creme e amarela', 'laca_b', 'laca_areia'], ['prancha_b', 'Prancha de surfe turquesa', 'tec_turq', 'tec_branco']])
    reg(k, n, 'Decoração', [bx(30, 0, 8, 70, 170, 14, { all: body, nc: true }), bx(36, 170, 8, 64, 186, 14, { all: body, nc: true }), bx(43, 186, 8, 57, 192, 14, { all: body, nc: true }), bx(46, 6, 7, 54, 184, 15, { all: stripe, nc: true }), bx(47, 0, 14, 53, 10, 22, { all: 'preto', nc: true })], { rot: true, wall: true, tool: 'axe', hard: 0.5 });
  // prateleira com toalhas enroladas (banheiro)
  reg('prat_toalhas', 'Prateleira com toalhas', 'Banheiro', [bx(0, 8, 0, 100, 11, 38, 'carv'), bx(0, 52, 0, 100, 55, 38, 'carv'),
    ...[0, 1, 2].map((i) => bx(6 + i * 31, 11, 6, 32 + i * 31, 30, 34, 'toalha')), ...[0, 1].map((i) => bx(10 + i * 44, 55, 6, 46 + i * 44, 74, 34, 'toalha'))], { rot: true, wall: true, tool: 'axe', hard: 0.6 });
  // tapete de juta (cada bloco é um pedaço; emenda sem borda)
  reg('tapete_juta', 'Tapete de juta', 'Decoração', [bx(0, 0, 0, 100, 1.6, 100, 'juta')], { hard: 0.5 });
  /* ====== CASA DE PRAIA 3 (detalhes das referências): ids novos no FIM ====== */
  reg('trepadeira', 'Trepadeira (hera na parede)', 'Decoração', [bx(0, 0, 0, 100, 100, 2.5, { all: 'hera_v', nc: true }), bx(8, -38, 0, 34, 0, 3, { all: 'hera_v', nc: true }), bx(58, -55, 0, 84, 0, 3, { all: 'hera_v', nc: true })], { rot: true, wall: true, tool: 'axe', hard: 0.1 });
  reg('prat_nicho', 'Prateleira de nicho com livros e vaso', 'Decoração', [bx(0, 0, 0, 100, 6, 42, 'carv'), bx(6, 6, 6, 14, 38, 34, 'tec_azul'), bx(15, 6, 6, 22, 33, 34, 'veludo_v'), bx(23, 6, 6, 31, 40, 34, 'laca_areia'),
    bx(32, 6, 6, 38, 31, 34, 'g_terra'), bx(39, 6, 9, 48, 35, 31, 'tec_branco'), bx(64, 6, 12, 86, 26, 34, 'g_terra'), bx(58, 26, 8, 92, 62, 38, { all: 'leaf' })], { rot: true, wall: true, tool: 'axe', hard: 0.4 });
  reg('canecas', 'Canecas e livros', 'Decoração', [bx(10, 0, 20, 34, 22, 44, 'laca_b'), bx(34, 6, 28, 40, 16, 36, 'laca_b'), bx(55, 0, 52, 79, 22, 76, 'laca_b'), bx(79, 6, 60, 85, 16, 68, 'laca_b'),
    bx(16, 0, 58, 54, 5, 94, 'tec_azul'), bx(18, 5, 60, 52, 9, 92, 'laca_areia')], { tool: 'axe', hard: 0.1 });
  reg('pia_concreto', 'Bancada de concreto com cuba de pedra', 'Banheiro', [bx(0, 58, 0, 100, 70, 62, 'concreto_ap'), bx(0, 0, 0, 7, 58, 62, 'concreto_ap'), bx(93, 0, 0, 100, 58, 62, 'concreto_ap'),
    bx(7, 14, 0, 93, 18, 62, 'carv'), bx(12, 18, 10, 38, 36, 52, 'toalha'), bx(40, 18, 10, 64, 36, 52, 'toalha'), bx(66, 18, 10, 90, 36, 52, 'toalha'),
    bx(18, 70, 14, 82, 88, 54, 'pedra_p'), bx(24, 80, 20, 76, 88.5, 48, { all: 'pedra_p', t: 'vidro_p' }), bx(46, 88, 4, 54, 104, 12, 'cromo'), bx(46, 100, 12, 54, 104, 24, 'cromo')], { rot: true, wall: true, tool: 'pick', hard: 1.0, use: 'tap' });
  reg('toalha_deck', 'Toalha de praia', 'Decoração', [bx(14, 0, 4, 86, 1.2, 96, 'tec_listra')], { rot: true, hard: 0.1 });
  reg('caixote', 'Caixote de madeira', 'Decoração', [bx(4, 0, 4, 96, 70, 96, 'carv'), bx(0, 0, 0, 100, 8, 100, 'nogueira'), bx(0, 62, 0, 100, 70, 100, 'nogueira'), bx(0, 8, 0, 8, 62, 100, 'nogueira'), bx(92, 8, 0, 100, 62, 100, 'nogueira')], { tool: 'axe', hard: 0.6 });
  reg('mesa_cab', 'Criado de madeira com estrutura preta e livros', 'Quarto', [bx(6, 88, 6, 94, 100, 94, 'carv'), bx(6, 0, 6, 12, 88, 12, 'preto'), bx(88, 0, 6, 94, 88, 12, 'preto'), bx(6, 0, 88, 12, 88, 94, 'preto'), bx(88, 0, 88, 94, 88, 94, 'preto'),
    bx(10, 20, 10, 90, 24, 90, 'carv'), bx(18, 24, 18, 80, 32, 80, 'tec_azul'), bx(20, 32, 20, 78, 38, 78, 'veludo_v'), bx(24, 38, 22, 74, 42, 76, 'laca_areia')], { tool: 'axe', hard: 0.5 });
  /* ====== SALA DE JOGOS (referência do usuário): ids novos no FIM ====== */
  {
    const N = 'nogueira', F = 'veludo_v';
    const frame = [bx(0, 60, -15, 100, 78, 115, N), bx(0, 78, -5, 100, 80, 105, F), bx(0, 78, -15, 100, 87, -5, N), bx(0, 78, 105, 100, 87, 115, N), bx(46, 80, -13, 54, 81, -7, 'preto'), bx(46, 80, 107, 54, 81, 113, 'preto')];
    reg('sinuca_a', 'Mesa de sinuca (metade com o taco)', 'Sala', [...frame, bx(8, 0, -8, 30, 60, 12, N), bx(8, 0, 88, 30, 60, 108, N), bx(0, 78, -15, 10, 87, 115, N), bx(2, 80, -13, 8, 81, -7, 'preto'), bx(2, 80, 107, 8, 81, 113, 'preto'),
      bx(20, 80, 20, 100, 82, 23, 'carv'), bx(30, 80, 70, 100, 82, 73, 'carv'), bx(40, 80, 45, 46, 86, 51, 'laca_b')], { rot: true, tool: 'axe', hard: 1.2 });
    reg('sinuca_b', 'Mesa de sinuca (metade com as bolas)', 'Sala', [...frame, bx(70, 0, -8, 92, 60, 12, N), bx(70, 0, 88, 92, 60, 108, N), bx(90, 78, -15, 100, 87, 115, N), bx(92, 80, -13, 98, 81, -7, 'preto'), bx(92, 80, 107, 98, 81, 113, 'preto'), bx(0, 80, 20, 40, 82, 23, 'carv'), bx(0, 80, 70, 30, 82, 73, 'carv'),
      ...[[60, 47], [66, 43], [66, 51], [72, 39], [72, 47], [72, 55], [78, 35], [78, 43], [78, 51], [78, 59]].map(([x, z], i) => bx(x, 80, z, x + 5, 85, z + 5, ['g_terra', 'tec_azul', 'laca_areia', 'preto', 'veludo_v', 'tec_turq', 'g_petro', 'laca_b', 'g_terra', 'tec_azul'][i]))], { rot: true, tool: 'axe', hard: 1.2 });
  }
  lamp('lum_sinuca', 'Luminária de sinuca (2 blocos)', (on) => [bx(0, 40, 25, 200, 54, 75, 'nogueira'), bx(4, 36, 30, 196, 40, 70, { all: on ? 'led' : 'preto' }), bx(18, 54, 48, 22, 100, 52, 'preto'), bx(178, 54, 48, 182, 100, 52, 'preto')], { rot: true, emit: 6, kind: 'direct', tool: 'axe' });
  reg('caixa_som', 'Caixa de som de madeira', 'Sala', [bx(15, 0, 15, 85, 92, 85, 'nogueira'), bx(28, 42, 85, 72, 82, 87, 'preto'), bx(38, 14, 85, 62, 34, 87, 'preto')], { rot: true, tool: 'axe', hard: 0.5 });
  reg('videogame', 'Videogame e controle', 'Sala', [bx(18, 0, 28, 82, 12, 72, 'preto'), bx(22, 12, 30, 58, 16, 48, 'tec_cinza'), bx(62, 12, 40, 78, 15, 58, 'tec_azul')], { tool: 'pick', hard: 0.3 });
  reg('jogos_tab', 'Jogos de tabuleiro', 'Decoração', [bx(8, 0, 10, 92, 12, 74, 'tec_azul'), bx(12, 12, 14, 88, 24, 70, 'g_terra'), bx(6, 24, 8, 94, 34, 76, 'laca_areia'), bx(14, 34, 16, 86, 42, 66, 'veludo_v')], { tool: 'axe', hard: 0.2 });
  reg('alvo_dardos', 'Alvo de dardos', 'Decoração', [bx(22, 22, 0, 78, 78, 4, 'preto'), bx(28, 28, 4, 72, 72, 5, 'laca_areia'), bx(36, 36, 5, 64, 64, 6, 'g_terra'), bx(44, 44, 6, 56, 56, 7, 'veludo_v'), bx(48, 48, 7, 52, 52, 8, 'g_terra')], { rot: true, wall: true, tool: 'axe', hard: 0.3 });
  reg('prat_garrafas', 'Prateleira de bar com garrafas e LED', 'Cozinha', [bx(0, 0, 0, 100, 5, 42, 'carv'), bx(0, -1.5, 0, 100, 0, 6, 'led'),
    ...[['vidro_p', 0], ['veludo_v', 1], ['g_terra', 2], ['laca_areia', 3]].map(([m, i]) => bx(8 + i * 23, 5, 12, 20 + i * 23, 38, 28, m)), ...[0, 1, 2, 3].map((i) => bx(12 + i * 23, 38, 17, 16 + i * 23, 50, 23, 'preto'))], { rot: true, wall: true, tool: 'axe', hard: 0.5 });
  reg('balcao_bar', 'Balcão de bar de madeira com LED', 'Cozinha', [bx(0, 0, 0, 100, 94, 70, 'nogueira'), bx(0, 94, -6, 100, 102, 82, 'carv'), bx(0, 90, 70, 100, 93, 74, 'led')], { rot: true, tool: 'axe', hard: 1.0 });
  /* ====== LOUNGE DA CASA DE PRAIA (close da referência): ids novos no FIM ====== */
  reg('sofaP_ch', 'Sofá praiano (chaise turquesa)', 'Sala', [...FEET, bx(0, 8, 4, 100, 30, 150, 'tec_branco'), bx(1, 30, 4, 99, 44, 150, 'tec_turq'), bx(0, 30, 4, 100, 86, 28, 'tec_branco'), bx(84, 30, 28, 100, 60, 150, 'tec_branco'),
    bx(10, 38, 24, 44, 74, 36, 'tec_padrao'), bx(52, 44, 30, 82, 64, 44, 'tec_branco')], { rot: true, use: 'seat', h: 0.45 });
  reg('tapete_juta_g', 'Tapete de juta grande (3 × 2) com borda turquesa', 'Decoração', [bx(0, 0, 0, 300, 1.4, 200, 'juta'), bx(10, 1.4, 10, 290, 1.7, 16, 'tec_turq'), bx(10, 1.4, 184, 290, 1.7, 190, 'tec_turq'),
    bx(10, 1.4, 16, 16, 1.7, 184, 'tec_turq'), bx(284, 1.4, 16, 290, 1.7, 184, 'tec_turq'), bx(40, 1.4, 40, 260, 1.6, 44, 'carv'), bx(40, 1.4, 156, 260, 1.6, 160, 'carv')], { hard: 0.5 });
  reg('trelica', 'Treliça de madeira', 'Decoração', [bx(0, 0, 44, 8, 100, 56, 'carv'), bx(92, 0, 44, 100, 100, 56, 'carv'), bx(0, 92, 44, 100, 100, 56, 'carv'), bx(0, 0, 44, 100, 8, 56, 'carv'),
    bx(46, 0, 45, 54, 100, 55, 'carv'), bx(0, 46, 45, 100, 54, 55, 'carv'), bx(0, 22, 46, 100, 28, 54, 'carv'), bx(0, 70, 46, 100, 76, 54, 'carv'), bx(22, 0, 46, 28, 100, 54, 'carv'), bx(70, 0, 46, 76, 100, 54, 'carv')], { rot: true, tool: 'axe', hard: 0.6 });
  reg('painel_ripas', 'Painel de ripas horizontais', 'Decoração', [0, 1, 2, 3].map((i) => bx(2, 8 + i * 22, 0, 98, 26 + i * 22, 6, 'carv')), { rot: true, wall: true, tool: 'axe', hard: 0.5 });
  /* ====== CIDADE ABANDONADA: objetos urbanos de VÁRIOS BLOCOS (carros, ônibus, postes, semáforo...), adesivos e revestimentos. ids novos no FIM ======
     prop(): descreve o objeto inteiro em centímetros (x leste, y cima, z sul; a frente é +z; a célula 0,0,0 é a âncora onde se clica) e o corta
     em peças de 1 bloco (uma por célula ocupada, em cada uma das 4 rotações). Um clique coloca todas as peças; quebrar qualquer uma remove o conjunto
     e solta 1 item. Cada peça é um modelo comum (caixas), então a colisão, a mira e o desenho funcionam célula a célula. */
  const propOf = {};                                              // id de peça -> { d, k, dx, dy, dz }
  function prop(key, name, cat, bl, o) {
    o = o || {};
    const rots = o.rot === false ? 1 : 4, perK = [];
    for (let k = 0; k < rots; k++) {
      const cells = new Map();
      for (const b0 of bl) {
        const b = rot(b0, k), [x0, y0, z0, x1, y1, z1] = b.b;
        for (let ci = Math.floor(x0 / U); ci * U < x1; ci++) for (let cj = Math.floor(y0 / U); cj * U < y1; cj++) for (let cl = Math.floor(z0 / U); cl * U < z1; cl++) {
          const a = [Math.max(x0, ci * U) - ci * U, Math.max(y0, cj * U) - cj * U, Math.max(z0, cl * U) - cl * U, Math.min(x1, ci * U + U) - ci * U, Math.min(y1, cj * U + U) - cj * U, Math.min(z1, cl * U + U) - cl * U];
          if (a[3] <= a[0] || a[4] <= a[1] || a[5] <= a[2]) continue;
          const whole = x0 >= ci * U && x1 <= ci * U + U && y0 >= cj * U && y1 <= cj * U + U && z0 >= cl * U && z1 <= cl * U + U;   // caixa inteira numa célula: mantém a arte "fit"
          const ck = ci + ',' + cj + ',' + cl; if (!cells.has(ck)) cells.set(ck, { dx: ci, dy: cj, dz: cl, boxes: [] });
          cells.get(ck).boxes.push({ b: a, l: b.l, fit: whole ? b.fit : 0, k, nc: b.nc });
        }
      }
      const list = [...cells.values()].sort((p, q) => (p.dx === 0 && p.dy === 0 && p.dz === 0 ? -1 : q.dx === 0 && q.dy === 0 && q.dz === 0 ? 1 : p.dy - q.dy || p.dz - q.dz || p.dx - q.dx));
      if (!list.length || list[0].dx || list[0].dy || list[0].dz) throw new Error('objeto sem peça na âncora: ' + key);
      perK.push(list);
    }
    const base = alloc(key, rots), ids = [], pieces = [];
    const d = { key, name, cat, ids, rot: rots > 1, wall: false, tall: false, door: false, prop: true, pieces, size: [0, 0, 0] };
    for (let k = 0; k < rots; k++) {
      const list = perK[k], arr = [];
      list.forEach((c, i) => {
        const id = i === 0 ? base + k : alloc(key + '@' + k + ':' + i, 1);
        box[id] = c.boxes; nm[id] = name; canon[id] = base; hard[id] = pk(o.hard, 2.0); tool[id] = o.tool || 'pick';
        propOf[id] = { d, k, dx: c.dx, dy: c.dy, dz: c.dz }; arr.push({ dx: c.dx, dy: c.dy, dz: c.dz, id });
        if (k === 0) { d.size[0] = Math.max(d.size[0], c.dx + 1); d.size[1] = Math.max(d.size[1], c.dy + 1); d.size[2] = Math.max(d.size[2], c.dz + 1); }
      });
      ids.push(base + k); pieces.push(arr);
    }
    item[base] = d; items.push({ id: base, name, cat }); byKey[key] = d;
    return d;
  }

  /* ---- veículos: frente em +z, comprimento no eixo z, largura 200 (2 blocos) ---- */
  function veiculo(o) {
    const P = o.paint, L = [], add = (...a) => L.push(bx(...a)), sym = (...a) => { add(...a); add(200 - a[3], a[1], a[2], 200 - a[0], a[4], a[5], a[6]); };
    const G = o.queimado ? null : 'vidro_trinc', WR = o.murcho ? 24 : 32, kind = o.kind || 'sedan';
    const wheelZ = kind === 'van' ? [112, 392] : [112, 392];
    // chassi, escapamento e para-choques
    add(20, 18, 30, 180, 32, 470, 'preto'); add(150, 18, 2, 162, 28, 32, 'ferrugem');
    add(14, 24, 8, 186, 44, 22, 'ferrugem'); add(14, 24, 478, 186, 44, 492, 'ferrugem');
    add(76, 30, 6, 124, 40, 8, 'g_branco'); add(76, 34, 492, 124, 44, 494, 'g_branco');
    // rodas (cilindro aproximado por duas caixas cruzadas) ou blocos de concreto no lugar delas
    for (const zc of wheelZ) {
      if (o.semRodas) { sym(18, 0, zc - 12, 42, 18, zc + 12, 'tijolo_g'); sym(14, 20, zc - 16, 18, 44, zc + 16, 'ferrugem'); continue; }
      sym(10, 0, zc - WR * 0.75, 34, WR * 2, zc + WR * 0.75, 'pneu'); sym(10, WR * 0.25, zc - WR, 34, WR * 1.75, zc + WR, 'pneu'); sym(8, WR * 0.6, zc - WR * 0.4, 10, WR * 1.4, zc + WR * 0.4, 'ferrugem');
    }
    const wells = (za, zb, y0, y1, xa, xb) => { for (const [a, b] of [[za, wheelZ[0] - 32], [wheelZ[0] + 32, wheelZ[1] - 32], [wheelZ[1] + 32, zb]]) sym(xa, y0, a, xb, y1, b, P); };
    if (kind === 'sedan') {
      wells(22, 478, 32, 62, 12, 28); sym(12, 62, 22, 28, 78, 478, P);
      add(28, 32, 336, 172, 78, 478, P); add(28, 32, 22, 172, 78, 150, P);
      add(24, 78, 26, 176, 83, 146, P);
      if (o.capo) { add(24, 78, 334, 176, 130, 340, P); add(50, 78, 376, 150, 104, 450, 'ferrugem'); add(60, 104, 390, 140, 114, 430, 'preto'); add(32, 78, 340, 168, 80, 472, 'preto'); }
      else add(24, 78, 340, 176, 83, 476, P);
      sym(26, 78, 140, 40, 120, 172, P); sym(26, 78, 232, 36, 120, 246, P); sym(26, 78, 300, 38, 120, 314, P);       // colunas C, B e A
      add(26, 120, 140, 174, 128, 316, { all: P, b: 'tec_cinza' });                                                  // teto
      for (let i = 0; i < 4; i++) { if (G) { add(30, 84 + 11 * i, 335 - 6 * i, 170, 95 + 11 * i, 340 - 6 * i, G); add(30, 84 + 11 * i, 146 + 6 * i, 170, 95 + 11 * i, 152 + 6 * i, G); } else { sym(30, 84 + 11 * i, 335 - 6 * i, 40, 95 + 11 * i, 340 - 6 * i, P); } }
      if (G) { sym(26, 90, 176, 28, 120, 230, G); sym(26, 90, 248, 28, 120, 298, G); }
      add(28, 32, 150, 172, 36, 336, o.queimado ? 'car_queimado' : 'tec_grafite');                                  // assoalho do habitáculo
      const S = o.queimado ? 'car_queimado' : 'tec_cinza';
      sym(40, 36, 256, 92, 56, 298, S); sym(40, 56, 246, 92, 96, 258, S); sym(56, 96, 248, 76, 108, 256, S);        // bancos da frente
      add(36, 36, 172, 164, 52, 214, S); add(36, 52, 160, 164, 92, 172, S);                                          // banco de trás
      add(28, 60, 318, 172, 84, 336, 'preto'); add(48, 78, 298, 88, 82, 302, 'preto'); add(64, 66, 300, 72, 78, 318, 'preto');   // painel e volante
      sym(10.5, 34, 168, 12, 78, 170, 'preto'); sym(10.5, 34, 238, 12, 78, 240, 'preto'); sym(10.5, 34, 334, 12, 78, 336, 'preto');
      sym(10.5, 68, 252, 12, 72, 268, 'ferrugem'); sym(10.5, 68, 182, 12, 72, 198, 'ferrugem'); sym(4, 96, 290, 14, 106, 302, 'preto');
      if (o.taxi) { add(78, 128, 222, 122, 140, 252, 'g_branco'); add(78, 128, 222, 122, 132, 252, 'preto'); }
    } else if (kind === 'van') {
      wells(22, 478, 32, 62, 12, 28); sym(12, 62, 22, 28, 90, 478, P);
      add(28, 32, 22, 172, 176, 268, P); add(28, 32, 268, 172, 100, 400, P); add(20, 32, 400, 180, 96, 478, P);          // carga, cabine e capô
      add(12, 90, 22, 188, 176, 268, P);                                                                              // laterais altas da carga
      add(12, 162, 268, 188, 174, 400, P); sym(12, 100, 268, 24, 162, 284, P); sym(12, 100, 384, 24, 162, 400, P); sym(12, 100, 330, 24, 162, 342, P);
      add(24, 100, 284, 176, 162, 384, 'preto');                                                                       // cabine escura por dentro
      if (G) { sym(10, 104, 286, 12, 156, 328, G); sym(10, 104, 344, 12, 156, 382, G); add(30, 104, 398, 170, 156, 402, G); add(50, 104, 20, 150, 156, 22, G); }
      add(98, 40, 20, 102, 176, 22, 'preto'); sym(10.5, 34, 266, 12, 178, 268, 'preto'); sym(14, 70, 18, 30, 110, 22, 'lanterna');
      if (o.amb) { sym(10.5, 104, 24, 12, 124, 400, 'car_verm'); add(70, 176, 140, 130, 186, 170, 'car_verm'); add(70, 186, 146, 130, 190, 164, 'lanterna'); }   // ambulância: faixa vermelha e giroflex
      else { for (const z of [40, 130, 220]) add(16, 176, z, 184, 181, z + 5, 'ferrugem'); sym(16, 176, 40, 20, 181, 225, 'ferrugem'); }   // bagageiro
    } else if (kind === 'picape') {
      wells(22, 478, 32, 62, 12, 28); sym(12, 62, 22, 28, 100, 210, P); sym(12, 62, 210, 28, 96, 478, P);
      add(28, 32, 336, 172, 92, 478, P); add(28, 32, 210, 172, 96, 336, P);
      add(16, 52, 22, 184, 60, 210, 'ferrugem');                                                                      // caçamba
      add(26, 52, 196, 174, 108, 210, P); sym(12, 52, 22, 26, 100, 210, P);
      add(14, 50, -34, 186, 56, 24, P); add(14, 56, 22, 186, 100, 28, 'ferrugem');                                     // tampa traseira aberta
      sym(12, 96, 210, 26, 150, 228, P); sym(12, 96, 322, 26, 150, 346, P); add(20, 150, 206, 180, 158, 350, { all: P, b: 'tec_cinza' });
      add(26, 96, 228, 174, 150, 322, 'preto'); sym(40, 96, 240, 92, 112, 266, o.queimado ? 'car_queimado' : 'tec_cinza');
      if (G) { add(24, 100, 344, 176, 148, 348, G); add(40, 100, 206, 160, 146, 210, G); sym(10, 100, 232, 12, 146, 320, G); }
      add(40, 60, 60, 100, 92, 110, 'madeira_podre'); add(112, 60, 120, 160, 78, 180, 'entulho'); add(28, 60, 140, 66, 78, 176, 'pneu');
      sym(10.5, 34, 336, 12, 96, 338, 'preto');
    }
    // frente: grade, faróis, lanternas e retrovisores
    add(70, 44, 477, 130, 64, 480, 'preto'); if (!o.queimado) { sym(18, 54, 476, 56, 70, 480, 'cromo'); sym(16, 60, 18, 50, 72, 23, 'lanterna'); }
    return L;
  }
  const PAINTS = [['verm', 'vermelho', 'car_verm'], ['azul', 'azul', 'car_azul'], ['branco', 'branco', 'car_branco'], ['amarelo', 'amarelo', 'car_amarelo'], ['verde', 'verde', 'car_verde']];
  for (const [k, n, t] of PAINTS) prop('carro_' + k, 'Carro abandonado ' + n, 'Cidade', veiculo({ paint: t, murcho: k !== 'azul' }), { hard: 4 });
  prop('carro_queimado', 'Carro queimado', 'Cidade', veiculo({ paint: 'car_queimado', queimado: true, murcho: true }), { hard: 4 });
  prop('carro_sem_rodas', 'Carro depenado (sem rodas)', 'Cidade', veiculo({ paint: 'car_azul', semRodas: true }), { hard: 4 });
  prop('carro_capo_aberto', 'Carro de capô aberto', 'Cidade', veiculo({ paint: 'car_branco', capo: true, murcho: true }), { hard: 4 });
  prop('taxi_abandonado', 'Táxi abandonado', 'Cidade', veiculo({ paint: 'car_amarelo', taxi: true, murcho: true }), { hard: 4 });
  prop('van_branca', 'Van abandonada', 'Cidade', veiculo({ paint: 'car_branco', kind: 'van', murcho: true }), { hard: 4 });
  prop('ambulancia', 'Ambulância abandonada', 'Cidade', veiculo({ paint: 'car_branco', kind: 'van', amb: true, murcho: true }), { hard: 4 });
  prop('van_azul', 'Van azul abandonada', 'Cidade', veiculo({ paint: 'car_azul', kind: 'van' }), { hard: 4 });
  prop('picape_abandonada', 'Picape abandonada', 'Cidade', veiculo({ paint: 'car_verde', kind: 'picape', murcho: true }), { hard: 4 });

  // ônibus: 11 blocos de comprimento, 3 de largura (250 cm), 4 de altura
  prop('onibus', 'Ônibus largado', 'Cidade', (() => {
    const P = 'car_amarelo', G = 'vidro_trinc', L = [], add = (...a) => L.push(bx(...a)), sym = (x0, y0, z0, x1, y1, z1, m) => { add(x0, y0, z0, x1, y1, z1, m); add(250 - x1, y0, z0, 250 - x0, y1, z1, m); };
    const wz = [260, 940];
    add(30, 20, 40, 220, 44, 1060, 'preto');
    for (const zc of wz) { sym(8, 0, zc - 40, 40, 104, zc + 40, 'pneu'); sym(8, 12, zc - 52, 40, 92, zc + 52, 'pneu'); sym(6, 34, zc - 24, 8, 70, zc + 24, 'ferrugem'); }
    for (const [a, b] of [[20, wz[0] - 52], [wz[0] + 52, wz[1] - 52], [wz[1] + 52, 1080]]) sym(10, 44, a, 26, 100, b, a === wz[1] + 52 ? 'car_amarelo' : P);
    sym(10, 100, 20, 26, 112, 1080, P);
    for (let z = 20; z < 1080; z += 100) { sym(10, 112, z, 26, 212, z + 12, P); sym(10, 118, z + 12, 12, 206, Math.min(1080, z + 100), G); }
    add(26, 44, 30, 224, 54, 1070, 'tec_grafite'); add(10, 212, 20, 240, 224, 1080, { all: P, b: 'tec_cinza' }); add(100, 224, 300, 150, 236, 420, 'metal_poste');
    add(10, 44, 1060, 240, 112, 1084, P); add(30, 112, 1076, 220, 212, 1080, G); add(60, 214, 1072, 190, 224, 1084, 'preto');
    add(10, 44, 10, 240, 112, 24, P); sym(10, 112, 12, 26, 212, 24, P); add(30, 120, 12, 220, 206, 14, G);
    sym(20, 50, 1082, 52, 80, 1086, 'cromo'); add(90, 50, 1082, 160, 90, 1086, 'preto'); sym(20, 56, 8, 44, 84, 12, 'lanterna');
    for (let z = 90; z < 860; z += 95) { sym(30, 54, z, 100, 74, z + 44, 'tec_azul'); sym(30, 74, z, 100, 118, z + 8, 'tec_azul'); }
    add(236, 112, 1000, 240, 212, 1058, G); add(26, 54, 1000, 80, 62, 1060, 'ferrugem');
    return L;
  })(), { hard: 5 });

  // caminhão militar: 8 blocos de comprimento, 4 de altura
  prop('caminhao_militar', 'Caminhão militar abandonado', 'Cidade', (() => {
    const V = 'car_verde', G = 'vidro_trinc', L = [], add = (...a) => L.push(bx(...a)), sym = (x0, y0, z0, x1, y1, z1, m) => { add(x0, y0, z0, x1, y1, z1, m); add(240 - x1, y0, z0, 240 - x0, y1, z1, m); };
    for (const zc of [150, 290, 650]) { sym(6, 0, zc - 36, 44, 96, zc + 36, 'pneu'); sym(6, 12, zc - 48, 44, 84, zc + 48, 'pneu'); sym(4, 30, zc - 20, 6, 66, zc + 20, 'ferrugem'); }
    add(40, 56, 30, 200, 100, 780, 'preto'); add(12, 100, 30, 228, 110, 550, V);
    sym(12, 110, 30, 24, 170, 550, V); add(24, 110, 540, 216, 170, 552, V); add(24, 106, 30, 216, 112, 42, V);
    for (const z of [70, 210, 350, 490]) sym(12, 170, z, 22, 262, z + 6, 'metal_poste');
    add(12, 256, 70, 228, 264, 496, 'metal_poste'); sym(10, 170, 200, 14, 258, 360, 'car_verde'); add(30, 262, 70, 200, 266, 200, 'car_verde');
    add(40, 110, 80, 110, 160, 160, 'madeira_podre'); add(120, 110, 200, 190, 150, 270, 'madeira_podre'); add(60, 110, 300, 100, 130, 360, 'ferrugem');
    add(12, 100, 560, 228, 170, 740, V); add(20, 100, 740, 220, 170, 798, V);
    sym(12, 170, 560, 26, 250, 580, V); sym(12, 170, 716, 26, 250, 740, V); sym(12, 170, 644, 24, 250, 656, V); add(16, 250, 560, 224, 262, 740, { all: V, b: 'tec_grafite' });
    add(26, 170, 580, 214, 250, 716, 'preto'); add(40, 110, 600, 100, 130, 660, 'tec_cinza'); add(40, 130, 596, 100, 190, 606, 'tec_cinza');
    sym(10, 176, 582, 12, 246, 640, G); sym(10, 176, 660, 12, 246, 714, G); add(30, 176, 736, 210, 246, 740, G);
    add(10, 100, 794, 230, 130, 806, 'ferrugem'); add(50, 120, 798, 190, 160, 802, 'preto'); sym(20, 126, 796, 50, 142, 802, 'cromo');
    return L;
  })(), { hard: 5 });

  /* ---- mobiliário urbano ---- */
  const A1 = (...a) => bx(...a);
  prop('poste_luz', 'Poste de iluminação', 'Cidade', [A1(34, 0, 34, 66, 40, 66, 'concreto_ap'), A1(44, 40, 44, 56, 520, 56, 'metal_poste'), A1(46, 500, 56, 54, 512, 170, 'metal_poste'),
    A1(36, 486, 120, 64, 500, 176, 'metal_poste'), A1(40, 482, 126, 60, 486, 170, 'vidro_trinc'), A1(49, 440, 168, 51, 486, 170, 'preto')], { hard: 3 });
  prop('poste_luz_caido', 'Poste de iluminação caído', 'Cidade', [A1(30, 0, 30, 70, 30, 70, 'concreto_ap'), A1(44, 30, 44, 56, 84, 56, 'metal_poste'),
    A1(44, 0, 100, 56, 12, 620, 'metal_poste'), A1(46, 12, 560, 54, 24, 640, 'metal_poste'), A1(36, 0, 640, 64, 14, 690, 'metal_poste'), A1(48, 12, 80, 52, 14, 100, 'preto')], { hard: 3 });
  prop('poste_energia', 'Poste de madeira com fiação', 'Cidade', [A1(40, 0, 40, 60, 700, 60, 'madeira_podre'), A1(0, 640, 44, 100, 652, 56, 'madeira_podre'), A1(8, 652, 46, 14, 668, 54, 'ceram'),
    A1(86, 652, 46, 92, 668, 54, 'ceram'), A1(60, 540, 34, 92, 610, 66, 'metal_poste'), A1(10, 540, 49, 12, 652, 51, 'preto'), A1(88, 590, 49, 90, 652, 51, 'preto'), A1(40, 600, 40, 42, 640, 42, 'preto')], { hard: 3, tool: 'axe' });
  prop('semaforo', 'Semáforo apagado', 'Cidade', [A1(34, 0, 34, 66, 30, 66, 'concreto_ap'), A1(44, 30, 44, 56, 500, 56, 'metal_poste'), A1(46, 490, 56, 54, 502, 230, 'metal_poste'),
    A1(42, 420, 182, 58, 490, 214, 'preto'), A1(58, 466, 190, 60, 484, 206, 'lanterna'), A1(40, 466, 190, 42, 484, 206, 'lanterna'), A1(58, 444, 190, 60, 460, 206, 'car_amarelo'),
    A1(40, 444, 190, 42, 460, 206, 'car_amarelo'), A1(58, 424, 190, 60, 440, 206, 'car_verde'), A1(40, 424, 190, 42, 440, 206, 'car_verde')], { hard: 3 });
  prop('placa_pare', 'Placa PARE torta', 'Cidade', [A1(46, 0, 46, 54, 260, 54, 'metal_poste'), A1(18, 200, 54, 82, 264, 56, { all: 'metal_poste', s: 'placa_pare', fit: 's' })], { hard: 2 });
  prop('placa_rua', 'Placa de rua enferrujada', 'Cidade', [A1(46, 0, 46, 54, 260, 54, 'metal_poste'), A1(6, 220, 54, 94, 262, 56, { all: 'metal_poste', s: 'placa_rua', fit: 's' })], { hard: 2 });
  prop('placa_vende', 'Placa VENDE-SE caída', 'Cidade', [A1(6, 0, 46, 14, 110, 54, 'madeira_podre'), A1(86, 0, 46, 94, 110, 54, 'madeira_podre'), A1(0, 60, 54, 100, 120, 58, { all: 'madeira_podre', s: 'placa_vende', fit: 's' })], { hard: 1, tool: 'axe' });
  prop('placa_perigo', 'Placa de aviso RISCO', 'Cidade', [A1(46, 0, 46, 54, 120, 54, 'metal_poste'), A1(20, 70, 54, 80, 130, 56, { all: 'metal_poste', s: 'placa_perigo', fit: 's' })], { hard: 2 });
  prop('hidrante', 'Hidrante enferrujado', 'Cidade', [A1(34, 0, 34, 66, 10, 66, 'ferrugem'), A1(38, 10, 38, 62, 64, 62, 'car_verm'), A1(34, 64, 34, 66, 76, 66, 'car_verm'), A1(26, 38, 44, 38, 52, 56, 'ferrugem'),
    A1(62, 38, 44, 74, 52, 56, 'ferrugem'), A1(46, 76, 46, 54, 82, 54, 'ferrugem')], { hard: 3 });
  prop('lixeira_rua', 'Lixeira de rua transbordando', 'Cidade', [A1(24, 0, 24, 76, 70, 76, 'lixeira_verde'), A1(22, 70, 22, 78, 76, 78, 'ferrugem'), A1(30, 76, 30, 70, 90, 70, 'tec_cinza'), A1(56, 76, 44, 82, 98, 60, 'preto')], { hard: 1.5 });
  prop('lixeira_tombada', 'Lixeira tombada', 'Cidade', [A1(14, 0, 20, 86, 50, 70, 'lixeira_verde'), A1(8, 0, 22, 14, 50, 68, 'ferrugem'), A1(70, 0, 66, 96, 30, 96, 'tec_cinza'), A1(30, 0, 70, 52, 18, 92, 'preto')], { hard: 1.5 });
  prop('cacamba', 'Caçamba de entulho', 'Cidade', [A1(0, 10, 10, 200, 100, 90, 'lixeira_verde'), A1(0, 100, 10, 100, 105, 90, 'ferrugem'), A1(104, 100, 14, 196, 124, 86, 'entulho'), A1(10, 100, 20, 80, 120, 70, 'tec_cinza'),
    A1(10, 0, 16, 24, 10, 30, 'preto'), A1(176, 0, 16, 190, 10, 30, 'preto'), A1(10, 0, 70, 24, 10, 84, 'preto'), A1(176, 0, 70, 190, 10, 84, 'preto')], { hard: 3, rot: true });
  prop('cone', 'Cone de trânsito', 'Cidade', [A1(30, 0, 30, 70, 6, 70, 'preto'), A1(34, 6, 34, 66, 24, 66, 'cone'), A1(40, 24, 40, 60, 40, 60, 'cone'), A1(44, 40, 44, 56, 64, 56, 'cone')], { hard: 0.3, tool: 'axe' });
  prop('barreira_concreto', 'Barreira de concreto', 'Cidade', [A1(0, 0, 20, 200, 20, 80, 'concreto_ap'), A1(0, 20, 26, 200, 50, 74, 'concreto_ap'), A1(0, 50, 34, 200, 80, 66, 'concreto_ap'), A1(150, 64, 40, 154, 100, 44, 'ferrugem')], { hard: 4 });
  prop('cavalete_fita', 'Cavalete com fita de isolamento', 'Cidade', [A1(8, 0, 40, 20, 90, 52, 'madeira_podre'), A1(180, 0, 40, 192, 90, 52, 'madeira_podre'), A1(0, 66, 36, 200, 90, 56, 'zebrada'), A1(0, 40, 36, 200, 56, 56, 'madeira_podre'),
    A1(60, 56, 30, 70, 110, 34, 'zebrada')], { hard: 1, tool: 'axe' });
  prop('orelhao', 'Orelhão', 'Cidade', [A1(40, 0, 40, 60, 80, 60, 'metal_poste'), A1(18, 80, 18, 82, 140, 82, 'car_azul'), A1(26, 140, 26, 74, 160, 74, 'car_azul'), A1(30, 100, 82, 70, 126, 84, 'vidro_trinc'), A1(34, 126, 80, 66, 130, 82, 'preto')], { hard: 3 });
  prop('abrigo_onibus', 'Abrigo de ônibus quebrado', 'Cidade', [A1(0, 20, 0, 300, 224, 6, 'vidro_trinc'), A1(0, 220, 0, 300, 232, 120, 'metal_poste'), A1(0, 20, 0, 6, 224, 100, 'vidro_trinc'), A1(0, 0, 0, 10, 232, 10, 'metal_poste'),
    A1(290, 0, 0, 300, 232, 10, 'metal_poste'), A1(290, 0, 90, 300, 232, 100, 'metal_poste'), A1(40, 36, 20, 260, 46, 56, 'madeira_podre'), A1(50, 0, 24, 60, 36, 52, 'metal_poste'), A1(240, 0, 24, 250, 36, 52, 'metal_poste'),
    A1(120, 120, 0, 180, 190, 8, 'outdoor_rasgado')], { hard: 3 });
  prop('alambrado', 'Alambrado', 'Cidade', [A1(0, 0, 46, 6, 200, 54, 'metal_poste'), A1(0, 192, 48, 100, 200, 52, 'metal_poste'), A1(0, 0, 48, 100, 6, 52, 'metal_poste'), A1(6, 6, 49, 100, 192, 51, 'tela_arame')], { hard: 2 });
  prop('alambrado_rasgado', 'Alambrado rasgado', 'Cidade', [A1(0, 0, 46, 6, 200, 54, 'metal_poste'), A1(0, 192, 48, 100, 200, 52, 'metal_poste'), A1(6, 80, 49, 100, 192, 51, 'tela_arame'), A1(6, 6, 49, 40, 30, 51, 'tela_arame'), A1(60, 0, 40, 100, 4, 60, 'tela_arame')], { hard: 2 });
  prop('cerca_quebrada', 'Cerca de madeira quebrada', 'Cidade', [A1(0, 0, 44, 10, 92, 56, 'madeira_podre'), A1(90, 0, 44, 100, 70, 56, 'madeira_podre'), A1(10, 20, 48, 100, 34, 52, 'madeira_podre'), A1(10, 56, 48, 52, 70, 52, 'madeira_podre'),
    A1(60, 0, 30, 96, 12, 60, 'madeira_podre')], { hard: 1, tool: 'axe' });
  prop('pneus_pilha', 'Pilha de pneus', 'Cidade', [A1(10, 0, 22, 90, 22, 78, 'pneu'), A1(22, 0, 10, 78, 22, 90, 'pneu'), A1(14, 22, 24, 86, 44, 76, 'pneu'), A1(24, 22, 14, 76, 44, 86, 'pneu'), A1(26, 44, 28, 74, 62, 72, 'pneu'), A1(30, 44, 24, 70, 62, 76, 'pneu')], { hard: 1.5, tool: 'axe' });
  prop('sacos_lixo', 'Sacos de lixo rasgados', 'Cidade', [A1(8, 0, 12, 46, 30, 50, 'preto'), A1(14, 30, 18, 40, 38, 44, 'preto'), A1(50, 0, 18, 92, 26, 62, 'tec_grafite'), A1(60, 26, 28, 82, 34, 50, 'tec_grafite'), A1(20, 0, 56, 56, 22, 92, 'preto'), A1(70, 0, 66, 94, 10, 92, 'tec_cinza')], { hard: 0.5, tool: 'axe' });
  prop('entulho_pilha', 'Pilha de entulho', 'Cidade', [A1(6, 0, 6, 94, 18, 94, 'entulho'), A1(20, 18, 20, 80, 34, 80, 'entulho'), A1(36, 34, 34, 64, 44, 62, 'entulho'), A1(60, 30, 20, 64, 62, 24, 'ferrugem'), A1(24, 18, 70, 28, 52, 74, 'ferrugem')], { hard: 1.5 });
  prop('colchao_velho', 'Colchão velho manchado', 'Cidade', [A1(8, 0, 8, 92, 18, 192, 'tec_bege'), A1(20, 18, 30, 70, 19, 90, 'umidade'), A1(8, 0, 8, 92, 4, 192, 'tec_cinza')], { hard: 0.5, tool: 'axe' });
  prop('carrinho_mercado', 'Carrinho de supermercado', 'Cidade', [A1(18, 26, 14, 82, 56, 86, 'tela_arame'), A1(18, 26, 14, 22, 56, 18, 'metal_poste'), A1(78, 26, 14, 82, 56, 18, 'metal_poste'), A1(18, 26, 82, 22, 56, 86, 'metal_poste'),
    A1(78, 26, 82, 82, 56, 86, 'metal_poste'), A1(16, 56, 8, 84, 60, 14, 'metal_poste'), A1(20, 0, 16, 28, 10, 24, 'preto'), A1(72, 0, 16, 80, 10, 24, 'preto'), A1(20, 0, 76, 28, 10, 84, 'preto'), A1(72, 0, 76, 80, 10, 84, 'preto'),
    A1(24, 10, 20, 76, 26, 80, 'ferrugem')], { hard: 1, rot: true });
  prop('outdoor', 'Outdoor rasgado', 'Cidade', [A1(30, 0, 46, 42, 640, 58, 'metal_poste'), A1(258, 0, 46, 270, 640, 58, 'metal_poste'), A1(0, 420, 58, 300, 640, 66, 'outdoor_rasgado'), A1(0, 636, 56, 300, 646, 70, 'metal_poste'),
    A1(0, 414, 56, 300, 424, 70, 'metal_poste'), A1(0, 400, 58, 300, 410, 110, 'metal_poste'), A1(0, 410, 104, 300, 450, 108, 'metal_poste')], { hard: 4 });
  prop('tabuas_janela', 'Tábuas pregadas na janela', 'Cidade', [A1(0, 14, 0, 100, 30, 4, 'tapume'), A1(0, 44, 1, 100, 60, 5, 'tapume'), A1(0, 74, 0, 100, 90, 4, 'tapume')], { hard: 0.6, tool: 'axe' });

  /* ---- adesivos de parede e de chão (uma célula) ---- */
  const decal = (key, name, tex, o) => reg(key, name, 'Cidade', [bx(0, 0, 0, 100, 100, 1, { all: tex, fit: 's', nc: true })], Object.assign({ rot: true, wall: true, tool: 'pick', hard: 0.2 }, o));
  decal('graf_fuja', 'Pichação "FUJA"', 'graf_a'); decal('graf_sos', 'Pichação "SOS"', 'graf_b'); decal('graf_x', 'Marca X vermelha', 'graf_x');
  decal('cartaz_procura', 'Cartaz de procura-se rasgado', 'cartaz'); decal('rachadura_parede', 'Rachadura na parede', 'rachadura'); decal('umidade_parede', 'Mancha de infiltração', 'umidade'); decal('teia_canto', 'Teia de aranha', 'teia');
  reg('oleo_chao', 'Mancha de óleo no chão', 'Cidade', [bx(0, 0, 0, 100, 1, 100, { all: 'oleo', fit: 't', nc: true })], { rot: true, tool: 'pick', hard: 0.2 });
  /* ---- revestimentos de cubo da cidade ---- */
  cube('asfalto_rach', 'Asfalto rachado', 'Cidade', 'asfalto_rach', { hard: 2.5 });
  cube('calcada_q', 'Calçada quebrada', 'Cidade', 'calcada_q', { hard: 2 });
  cube('reboco_caido', 'Parede com reboco caído', 'Cidade', 'reboco_caido', { hard: 1.8 });
  cube('mofo', 'Parede mofada', 'Cidade', 'mofo', { hard: 1.6 });
  cube('entulho', 'Bloco de entulho', 'Cidade', 'entulho', { hard: 1.8 });
  cube('tapume', 'Tapume de compensado', 'Cidade', 'tapume', { hard: 1.2, tool: 'axe' });
  cube('conc_sujo', 'Concreto sujo e manchado', 'Cidade', 'conc_sujo', { hard: 2 });
  cube('conc_musgo', 'Concreto com algas e musgo', 'Cidade', 'conc_musgo', { hard: 2 });
  cube('gesso_sujo', 'Reboco manchado de umidade', 'Cidade', 'gesso_sujo', { hard: 1.6 });
  cube('tijolo_sujo', 'Tijolo encardido de fuligem', 'Cidade', 'tijolo_sujo', { hard: 2 });
  cube('tinta_verm_v', 'Parede vermelha desbotada', 'Cidade', 'tinta_verm_v', { hard: 1.6 });
  cube('tinta_amar_v', 'Parede amarela desbotada', 'Cidade', 'tinta_amar_v', { hard: 1.6 });
  cube('tinta_azul_v', 'Parede azul desbotada', 'Cidade', 'tinta_azul_v', { hard: 1.6 });
  cube('queimado', 'Parede queimada (fuligem)', 'Cidade', 'queimado', { hard: 1.8 });
  cube('azulejo_sujo', 'Azulejo sujo e quebrado', 'Cidade', 'azulejo_sujo', { hard: 1.6 });
  cube('piso_ruina', 'Piso de pedra com musgo', 'Cidade', 'piso_ruina', { hard: 2 });
  cube('taco_velho', 'Assoalho velho e empoeirado', 'Cidade', 'taco_velho', { hard: 1.4, tool: 'axe' });
  // hera caindo do teto em cortinas de fios de comprimentos diferentes (sem colisão: atravessa-se como cortina)
  reg('hera_teto', 'Hera pendurada do teto', 'Decoração', [[16, 24, 14, 0], [30, -34, 62, 1], [50, 4, 34, 0], [62, -46, 80, 1], [80, 40, 20, 0], [84, -12, 56, 1]].map(([x, y, z, f]) =>
    f ? bx(x - 15, y, z - 2, x + 15, 100, z + 2, { all: 'hera_v', nc: true }) : bx(x - 2, y, z - 15, x + 2, 100, z + 15, { all: 'hera_v', nc: true })), { rot: true, tool: 'axe', hard: 0.1 });
  // ESCADA DE INCÊNDIO de ferro enferrujado (fachadas dos prédios antigos): plataforma de grade com guarda-corpo do lado de fora
  // (z = 0 encosta na parede, z = 100 é a rua) e lances diagonais que sobem 1 bloco por bloco, para +x (a) ou para -x (b)
  const FE = 'ferrugem', FRAIL = (x0, x1) => [bx(x0, 92, 92, x1, 98, 98, FE), bx(x0, 48, 93, x1, 52, 97, FE)];
  reg('sacada_ferro', 'Plataforma de escada de incêndio', 'Cidade', [bx(0, 0, 0, 100, 5, 100, { all: FE, nc: false }), ...FRAIL(0, 100),
    ...[2, 48, 94].map((x) => bx(x, 5, 92, x + 5, 92, 98, FE)), bx(1, 5, 0, 5, 98, 100, { all: FE, nc: true }), bx(95, 5, 0, 99, 98, 100, { all: FE, nc: true })], { rot: true, wall: true, tool: 'pick', hard: 1 });
  const fireStair = (up) => [0, 1, 2, 3].map((i) => { const x = up ? i * 25 : 75 - i * 25; return bx(x, i * 25 + 19, 30, x + 25, i * 25 + 25, 88, FE); })
    .concat([0, 1, 2, 3].map((i) => { const x = up ? i * 25 : 75 - i * 25; return bx(x, i * 25 + 60, 92, x + 25, i * 25 + 66, 98, { all: FE, nc: true }); }));
  reg('escada_ferro_a', 'Lance de escada de incêndio (sobe para a direita)', 'Cidade', fireStair(true), { rot: true, wall: true, tool: 'pick', hard: 1 });
  reg('escada_ferro_b', 'Lance de escada de incêndio (sobe para a esquerda)', 'Cidade', fireStair(false), { rot: true, wall: true, tool: 'pick', hard: 1 });
  // arame farpado em espiral (concertina): anéis de arame ao longo de x, sobre barreiras e muros
  reg('arame_farpado', 'Arame farpado (concertina)', 'Cidade', Array.from({ length: 24 }, (_, i) => {
    const a = i / 24 * Math.PI * 6, x = i * 100 / 24, y = 40 + Math.sin(a) * 32, z = 50 + Math.cos(a) * 32;
    return bx(x, y - 2.5, z - 2.5, x + 6, y + 2.5, z + 2.5, { all: 'metal_poste', nc: true });
  }), { rot: true, tool: 'pick', hard: 0.4 });
  const CATS = ['Pisos', 'Paredes', 'Cozinha', 'Sala', 'Quarto', 'Banheiro', 'Luz', 'Energia', 'Portas', 'Decoração', 'Cidade'];
  return { cond, lampLike, powerSrc, switchOn, switchOff, wire, wireOn, TEXN, LAY0, L, emL: [L.led, L.cook_on], box, blk, nm, canon, emit, hard, tool, pair, toggle, item, items, cubes, trans, byKey, usage, alt, doorOf, station, pillar, stairInv, plants, plantK, snowL, snowK, floaty, rawNeed, CATS, propOf, MODEL0: 200, MODEL1: fresh, U };
}
