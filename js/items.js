'use strict';
/* items.js — Itens, ferramentas, receitas, inventário e ícones */
/* ---------------------------------------------------------------------
   Itens, ferramentas, inventário e fabricação
   --------------------------------------------------------------------- */
const NAMES = {
  1: 'Grama', 2: 'Terra', 3: 'Pedra', 4: 'Areia', 5: 'Tronco', 6: 'Folhas', 7: 'Tábuas', 8: 'Pedregulho', 9: 'Vidro',
  11: 'Capim alto', 12: 'Rosa', 13: 'Dente-de-leão', 14: 'Samambaia', 15: 'Cascalho', 16: 'Tijolos', 17: 'Estante', 18: 'Bancada',
  19: 'Fornalha', 20: 'Minério de carvão', 21: 'Minério de ferro', 22: 'Minério de ouro', 23: 'Minério de diamante', 24: 'Arenito',
  25: 'Tijolos de pedra', 26: 'Lã vermelha', 27: 'Lã amarela', 28: 'Lã branca', 29: 'Lanterna', 30: 'Fogueira', 31: 'Neve', 32: 'Cacto',
  33: 'Mármore', 34: 'Coluna de mármore', 35: 'Telha de ardósia', 36: 'Carpete real', 37: 'Bloco de ouro', 38: 'Bloco de ferro', 39: 'Bloco de diamante', 40: 'Madeira de mogno', 41: 'Vitral',
  100: 'Graveto', 101: 'Carvão', 102: 'Lingote de ferro', 103: 'Lingote de ouro', 104: 'Diamante', 105: 'Fibra',
  106: 'Acendedor manual', 107: 'Carne crua', 108: 'Carne assada', 109: 'Pena',
  110: 'Picareta de madeira', 111: 'Picareta de pedra', 112: 'Picareta de ferro', 113: 'Machado de madeira', 114: 'Machado de pedra',
  115: 'Machado de ferro', 116: 'Pá de madeira', 117: 'Pá de pedra', 118: 'Pá de ferro', 119: 'Picareta de diamante',
  120: 'Chave dourada', 121: 'Taça de ouro', 122: 'Coroa real',
  123: 'Espada de madeira', 124: 'Espada de pedra', 125: 'Espada de ferro', 126: 'Espada de diamante',
  127: 'Bússola', 128: 'Relógio', 129: 'Balde', 130: 'Balde com água', 131: 'Porta', 132: 'Lanterna de mão',
  90: 'Porta', 91: 'Porta', 92: 'Porta', 93: 'Porta', 94: 'Porta', 95: 'Porta', 96: 'Porta', 97: 'Porta',
  98: 'Concreto branco', 99: 'Concreto grafite',
  140: 'Bazuca de foguetes', 141: 'Metralhadora de galinhas', 142: 'Gancho de escalada', 143: 'Martelo do trovão', 144: 'Canhão de buraco negro',
  145: 'Pistola', 146: 'Metralhadora (fuzil automático)', 147: 'Sniper', 148: 'Escopeta calibre 12', 149: 'Granada', 150: 'Coquetel molotov', 151: 'Lanterna tática',
  152: 'Pólvora', 153: 'Munição de pistola', 154: 'Munição de fuzil', 155: 'Munição de sniper', 156: 'Cartucho calibre 12'
};
// armas absurdas (lógica em weapons.js): k = tipo de disparo, cd = intervalo entre disparos (s)
const WEAPONS = { 140: { k: 'rocket', cd: 0.8 }, 141: { k: 'chicken', cd: 0.07 }, 142: { k: 'hook', cd: 0.3 }, 143: { k: 'thunder', cd: 1.0 }, 144: { k: 'hole', cd: 3.0 } };
// armas de fogo (tiro instantâneo): ammo = item da munição, mag = pente, cd = s entre tiros, auto = segurar dispara, dmg por projétil,
// hip/ads = dispersão (rad) sem e com mira, recoil = coice (rad), reload = s, range = alcance (m), zoom = aproximação na mira, pierce = animais atravessados
const GUNS = {
  145: { ammo: 153, mag: 15, cd: 0.17, auto: false, dmg: 5, pellets: 1, hip: 0.02, ads: 0.004, recoil: 0.03, reload: 1.3, range: 90, zoom: 1.35 },
  146: { ammo: 154, mag: 30, cd: 0.095, auto: true, dmg: 4, pellets: 1, hip: 0.035, ads: 0.008, recoil: 0.018, reload: 2.1, range: 140, zoom: 1.6 },
  147: { ammo: 155, mag: 5, cd: 1.2, auto: false, dmg: 40, pellets: 1, hip: 0.08, ads: 0, recoil: 0.1, reload: 2.8, range: 320, zoom: 6, scope: true, pierce: 3 },
  148: { ammo: 156, mag: 6, cd: 0.85, auto: false, dmg: 3, pellets: 9, hip: 0.09, ads: 0.06, recoil: 0.075, reload: 2.5, range: 45, zoom: 1.25, knock: 1 }
};
const THROWN = { 149: { k: 'grenade' }, 150: { k: 'molotov' } };   // arremessáveis (gastam 1 por arremesso)
const FLASHLIGHT = 151;
for (const id in MD.nm) NAMES[id] = MD.nm[id];                         // móveis, eletros, revestimentos... (models.js)
const ITEM_CAT = {}; for (const it of MD.items) ITEM_CAT[it.id] = it.cat;   // categoria de cada item novo (paleta criativa e fabricação)
// lajes e escadas (ids 42..89): nomes e propriedades herdados do material
const PART_LABEL = ['tábuas', 'pedregulho', 'tijolos de pedra', 'mármore', 'mogno', 'tijolos', 'ardósia', 'arenito'];
const PART_CANON = (id) => { const k = (id - PART0) % 6; return id - k + (k >= 2 ? 2 : 0); };   // item que o bloco solta
for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) NAMES[PART0 + m * 6 + k] = (k < 2 ? 'Laje de ' : 'Escada de ') + PART_LABEL[m];
const TOOL = {
  110: { k: 'pick', t: 1 }, 111: { k: 'pick', t: 2 }, 112: { k: 'pick', t: 3 }, 119: { k: 'pick', t: 4 },
  113: { k: 'axe', t: 1 }, 114: { k: 'axe', t: 2 }, 115: { k: 'axe', t: 3 },
  116: { k: 'shovel', t: 1 }, 117: { k: 'shovel', t: 2 }, 118: { k: 'shovel', t: 3 },
  123: { k: 'sword', t: 1 }, 124: { k: 'sword', t: 2 }, 125: { k: 'sword', t: 3 }, 126: { k: 'sword', t: 4 }
};
const TOOL_SPEED = [1, 2.5, 4, 6.5, 10];
const HARD = {
  1: .7, 2: .6, 3: 5, 4: .5, 5: 2.2, 6: .25, 7: 1.6, 8: 4, 9: .5, 11: 0, 12: 0, 13: 0, 14: 0, 15: .6, 16: 4, 17: 1.5, 18: 1.8, 19: 5,
  20: 5, 21: 6, 22: 6, 23: 7, 24: 1.2, 25: 4.5, 26: .8, 27: .8, 28: .8, 29: .6, 30: .3, 31: .3, 32: .5,
  33: 3, 34: 3, 35: 2.5, 36: .4, 37: 6, 38: 6, 39: 7, 40: 2, 41: .6, 98: 3, 99: 3,
  90: 1.5, 91: 1.5, 92: 1.5, 93: 1.5, 94: 1.5, 95: 1.5, 96: 1.5, 97: 1.5
};
const BEST_TOOL = {
  1: 'shovel', 2: 'shovel', 4: 'shovel', 15: 'shovel', 5: 'axe', 7: 'axe', 17: 'axe', 18: 'axe', 31: 'shovel', 32: 'axe',
  3: 'pick', 8: 'pick', 16: 'pick', 19: 'pick', 20: 'pick', 21: 'pick', 22: 'pick', 23: 'pick', 24: 'pick', 25: 'pick',
  33: 'pick', 34: 'pick', 35: 'pick', 37: 'pick', 38: 'pick', 39: 'pick', 40: 'axe', 98: 'pick', 99: 'pick',
  90: 'axe', 91: 'axe', 92: 'axe', 93: 'axe', 94: 'axe', 95: 'axe', 96: 'axe', 97: 'axe'
};
for (const id in MD.hard) { HARD[id] = MD.hard[id]; BEST_TOOL[id] = MD.tool[id]; }
const MINTIER = { 3: 1, 8: 1, 16: 1, 19: 1, 20: 1, 21: 2, 22: 3, 23: 3, 24: 1, 25: 1, 33: 1, 34: 1, 35: 1, 37: 3, 38: 2, 39: 3, 98: 1, 99: 1 };
for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) {   // dureza/ferramenta/nível iguais aos do material
  const id = PART0 + m * 6 + k, mat = PART_MATS[m];
  HARD[id] = (HARD[mat] || 1) * 0.75; if (BEST_TOOL[mat]) BEST_TOOL[id] = BEST_TOOL[mat]; if (MINTIER[mat]) MINTIER[id] = MINTIER[mat];
}
function dropOf(id, tool) {
  const tier = tool && tool.k === 'pick' ? tool.t : 0;
  if ((MINTIER[id] || 0) > tier) return null;
  if (MD.canon[id] !== undefined) return [MD.canon[id], 1];   // móveis/portas: solta o item (porta e móvel alto saem inteiros)
  if (isPart(id)) return [PART_CANON(id), 1];
  switch (id) {
    case 1: return [2, 1];
    case 3: return [8, 1];
    case 6: return Math.random() < 0.25 ? [100, 1] : null;
    case 9: return null;
    case 11: return Math.random() < 0.45 ? [105, 1] : null;
    case 20: return [101, 1];
    case 23: return [104, 1];
    default: return [id, 1];
  }
}
function breakTime(id, tool) {
  let t = HARD[id] !== undefined ? HARD[id] : 1;
  const kind = BEST_TOOL[id];
  if (tool && kind && tool.k === kind) t /= TOOL_SPEED[tool.t];
  if ((MINTIER[id] || 0) > (tool && tool.k === 'pick' ? tool.t : 0)) t *= 3;
  return t;
}

const RECIPES = [
  { out: [7, 4], need: { 5: 1 }, name: 'Tábuas' },
  { out: [100, 4], need: { 7: 2 }, name: 'Gravetos' },
  { out: [106, 1], need: { 100: 2 }, name: 'Acendedor manual (segure para acender)' },
  { out: [18, 1], need: { 7: 4 }, name: 'Bancada' },
  { out: [19, 1], need: { 8: 8 }, st: 18, name: 'Fornalha' },
  { out: [110, 1], need: { 7: 3, 100: 2 }, st: 18 }, { out: [111, 1], need: { 8: 3, 100: 2 }, st: 18 }, { out: [112, 1], need: { 102: 3, 100: 2 }, st: 18 },
  { out: [119, 1], need: { 104: 3, 100: 2 }, st: 18 },
  { out: [113, 1], need: { 7: 3, 100: 2 }, st: 18 }, { out: [114, 1], need: { 8: 3, 100: 2 }, st: 18 }, { out: [115, 1], need: { 102: 3, 100: 2 }, st: 18 },
  { out: [116, 1], need: { 7: 1, 100: 2 }, st: 18 }, { out: [117, 1], need: { 8: 1, 100: 2 }, st: 18 }, { out: [118, 1], need: { 102: 1, 100: 2 }, st: 18 },
  { out: [29, 2], need: { 101: 1, 100: 2 }, st: 18 },
  { out: [132, 1], need: { 102: 1, 101: 1, 9: 1 }, st: 18, name: 'Lanterna de mão (queima carvão; clique direito com carvão reabastece)' },
  { out: [25, 4], need: { 3: 4 }, st: 18 },
  { out: [24, 2], need: { 4: 4 }, st: 18 },
  { out: [17, 1], need: { 7: 6, 100: 3 }, st: 18 },
  { out: [28, 1], need: { 105: 4 }, st: 18, name: 'Lã branca' },
  { out: [26, 1], need: { 28: 1, 12: 1 }, st: 18 }, { out: [27, 1], need: { 28: 1, 13: 1 }, st: 18 },
  { out: [102, 1], need: { 21: 1, 101: 1 }, st: 19, name: 'Fundir ferro' },
  { out: [103, 1], need: { 22: 1, 101: 1 }, st: 19, name: 'Fundir ouro' },
  { out: [9, 2], need: { 4: 2, 101: 1 }, st: 19, name: 'Fundir vidro' },
  { out: [3, 1], need: { 8: 1, 101: 1 }, st: 19, name: 'Fundir pedra' },
  { out: [16, 2], need: { 2: 4, 101: 1 }, st: 19, name: 'Assar tijolos' },
  { out: [108, 1], need: { 107: 1, 101: 1 }, st: 19, name: 'Assar carne' },
  // ---- mansão ----
  { out: [33, 4], need: { 3: 2, 4: 2 }, st: 18, name: 'Mármore' },
  { out: [34, 2], need: { 33: 2 }, st: 18 },
  { out: [35, 4], need: { 8: 2, 101: 1 }, st: 19, name: 'Assar telhas de ardósia' },
  { out: [36, 6], need: { 26: 3 }, st: 18, name: 'Carpete real' },
  { out: [40, 4], need: { 7: 4, 101: 1 }, st: 18, name: 'Envernizar mogno' },
  { out: [41, 2], need: { 9: 4, 12: 1, 13: 1 }, st: 18, name: 'Vitral' },
  { out: [37, 1], need: { 103: 9 }, st: 18, name: 'Bloco de ouro' }, { out: [103, 9], need: { 37: 1 }, st: 18, name: 'Lingotes de ouro' },
  { out: [38, 1], need: { 102: 9 }, st: 18, name: 'Bloco de ferro' }, { out: [102, 9], need: { 38: 1 }, st: 18, name: 'Lingotes de ferro' },
  { out: [39, 1], need: { 104: 9 }, st: 18, name: 'Bloco de diamante' }, { out: [104, 9], need: { 39: 1 }, st: 18, name: 'Diamantes' },
  { out: [120, 1], need: { 103: 2, 100: 1 }, st: 18 },
  { out: [121, 1], need: { 103: 3 }, st: 18 },
  { out: [122, 1], need: { 103: 4, 104: 1 }, st: 18 },
  // ---- utilitários ----
  { out: [123, 1], need: { 7: 2, 100: 1 }, st: 18 }, { out: [124, 1], need: { 8: 2, 100: 1 }, st: 18 },
  { out: [125, 1], need: { 102: 2, 100: 1 }, st: 18 }, { out: [126, 1], need: { 104: 2, 100: 1 }, st: 18 },
  { out: [127, 1], need: { 102: 4, 103: 1 }, st: 18, name: 'Bússola (direção, coordenadas e origem)' },
  { out: [128, 1], need: { 103: 4, 101: 1 }, st: 18, name: 'Relógio (mostra a hora)' },
  { out: [129, 1], need: { 102: 3 }, st: 18, name: 'Balde (pega e solta água)' },
  { out: [131, 2], need: { 7: 6 }, st: 18, name: 'Portas (clique para abrir)' },
  { out: [98, 4], need: { 8: 2, 4: 2 }, st: 18, name: 'Concreto branco' },
  { out: [99, 4], need: { 98: 4, 101: 1 }, st: 18, name: 'Concreto grafite' },
  // ---- armas (weapons.js): sem munição, segure o clique esquerdo ----
  { out: [140, 1], need: { 102: 6, 101: 4, 104: 1 }, st: 18, name: 'Bazuca (cratera; atire no chão para dar um rocket jump)' },
  { out: [141, 1], need: { 102: 4, 109: 8, 103: 2 }, st: 18, name: 'Metralhadora de galinhas (14 galinhas vivas por segundo)' },
  { out: [142, 1], need: { 102: 3, 105: 8, 100: 2 }, st: 18, name: 'Gancho (segure para ser puxado; solte para voar no embalo)' },
  { out: [143, 1], need: { 38: 1, 104: 2, 100: 2 }, st: 18, name: 'Martelo do trovão (raio onde mirar, salta para os animais)' },
  { out: [144, 1], need: { 104: 4, 37: 1, 101: 8 }, st: 18, name: 'Canhão de buraco negro (devora blocos e suga tudo por 6 s)' },
  { out: [152, 2], need: { 101: 1, 4: 1, 15: 1 }, st: 18, name: 'Pólvora (carvão, areia e cascalho)' },
  { out: [153, 12], need: { 102: 1, 152: 1 }, st: 18, name: 'Munição de pistola (12)' },
  { out: [154, 10], need: { 102: 1, 152: 2 }, st: 18, name: 'Munição de fuzil (10)' },
  { out: [155, 4], need: { 102: 1, 103: 1, 152: 2 }, st: 18, name: 'Munição de sniper (4)' },
  { out: [156, 6], need: { 102: 1, 152: 1, 105: 2 }, st: 18, name: 'Cartuchos calibre 12 (6)' },
  { out: [145, 1], need: { 102: 4, 7: 1 }, st: 18, name: 'Pistola (15 tiros, semiautomática)' },
  { out: [146, 1], need: { 102: 10, 7: 3, 103: 1 }, st: 18, name: 'Metralhadora (30 tiros, automática: segure)' },
  { out: [147, 1], need: { 102: 8, 9: 2, 104: 2, 7: 3 }, st: 18, name: 'Sniper (luneta 6×: clique direito para mirar)' },
  { out: [148, 1], need: { 102: 6, 7: 4 }, st: 18, name: 'Escopeta calibre 12 (9 bagos por tiro)' },
  { out: [149, 2], need: { 102: 2, 152: 3 }, st: 18, name: 'Granadas (explodem em 3 s, quicam)' },
  { out: [150, 2], need: { 9: 2, 105: 2, 101: 2 }, st: 18, name: 'Coquetéis molotov (fogo por 8 s)' },
  { out: [151, 1], need: { 102: 2, 9: 1, 103: 1 }, st: 18, name: 'Lanterna tática (clique liga/desliga)' }
];
for (let m = 0; m < PART_MATS.length; m++) {                       // receitas: 3 blocos -> 6 lajes · 6 blocos -> 4 escadas
  const base = PART0 + m * 6, mat = PART_MATS[m];
  RECIPES.push({ out: [base, 6], need: { [mat]: 3 }, st: 18, name: 'Lajes de ' + PART_LABEL[m] }, { out: [base + 2, 4], need: { [mat]: 6 }, st: 18, name: 'Escadas de ' + PART_LABEL[m] });
}
// ---- móveis, eletros, revestimentos e luz (models.js): receitas simples na bancada ----
{
  const FLOOR_NEED = { porc_b: { 98: 1, 4: 1 }, porc_g: { 98: 1, 8: 1 }, porc_c: { 33: 2 }, porc_m: { 33: 1, 101: 1 }, cqueim: { 98: 1, 3: 1 }, cqueim_d: { 99: 1, 3: 1 }, deck: { 7: 2, 100: 1 } };
  const CAT_NEED = { Cozinha: { 7: 3, 102: 1 }, Sala: { 7: 3, 105: 3 }, Quarto: { 7: 4, 105: 4 }, Banheiro: { 98: 2, 102: 1 }, Luz: { 101: 1, 102: 1, 9: 1 }, Portas: { 7: 6, 9: 1 }, Decoração: { 7: 1, 105: 2 }, Cidade: { 102: 2, 101: 1 } };
  const key = {}; for (const k in MD.cubes) key[MD.cubes[k]] = k;
  for (const it of MD.items) {
    if (MD.rawNeed[it.id]) { RECIPES.push({ out: [it.id, MD.rawNeed[it.id].n], need: MD.rawNeed[it.id].need, st: 18, name: it.name }); continue; }
    const d = MD.item[it.id]; let need;
    if (!d) {
      const k = key[it.id], CONDUITE = { cond_conc: 'conc_esc', cond_forro: 'forro_l', cond_piso: 'conc_pol', cond_tijolo: 'tijolo_r' };
      if (CONDUITE[k]) { RECIPES.push({ out: [it.id, 4], need: { [MD.cubes[CONDUITE[k]]]: 4, 102: 1 }, st: 18, name: it.name }); continue; }   // conduíte: 4 blocos do mesmo material + 1 lingote de ferro
      need = FLOOR_NEED[k] || (it.cat === 'Pisos' ? { 7: 2, 105: 1 } : { 98: 1, 4: 1 }); RECIPES.push({ out: [it.id, 4], need, st: 18, name: it.name }); continue;
    }
    need = Object.assign({}, CAT_NEED[it.cat] || { 7: 4 });
    if (/forno|geladeira|fogao|cooktop|lavadora|microondas|coifa|tv/.test(d.key)) need = { 102: 6, 9: 2, 101: 2 };
    if (d.tall || d.door) for (const k in need) need[k] *= 2;
    if (d.prop) { const n = Math.max(1, Math.ceil(d.pieces[0].length / 4)); for (const k in need) need[k] *= n; }   // objetos grandes custam mais ferro e carvão
    const ENERGIA = { fio: [{ 102: 1, 101: 1 }, 16], interruptor: [{ 102: 1, 98: 1 }, 2], bateria: [{ 102: 2, 101: 4, 103: 1 }, 1], laje_mez_c: [{ 99: 2, 102: 1 }, 4] };   // ferro + carvão
    if (ENERGIA[d.key]) { RECIPES.push({ out: [it.id, ENERGIA[d.key][1]], need: ENERGIA[d.key][0], st: 18, name: it.name }); continue; }
    RECIPES.push({ out: [it.id, 1], need, st: 18, name: it.name });
  }
}
const STATION_NAME = { 18: 'bancada', 19: 'fornalha' };

// (inventário: ver inventory.js)

/* ---- ícones: blocos usam a textura; itens são pixel art desenhada ---- */
const iconCache = {};
function line(x0, y0, x1, y1) {
  const pts = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
  for (; ;) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return pts;
}
const _tileCv = {};
function tileCanvas(l) {
  if (_tileCv[l]) return _tileCv[l];
  const c = document.createElement('canvas'); c.width = c.height = TS;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(tilePixels[l]), TS, TS), 0, 0);
  return (_tileCv[l] = c);
}
// ícone 3D do móvel: projeção isométrica das caixas, cada face com a própria textura (as caixas vêm de MD.box)
function modelIcon(id, g) {
  const d = MD.item[id], parts = [];
  const add = (ids, y0, x0, z0) => { for (const bo of MD.box[ids]) { const b = bo.b.slice(); b[0] += x0 || 0; b[3] += x0 || 0; b[2] += z0 || 0; b[5] += z0 || 0; parts.push({ bo: Object.assign({}, bo, { b }), y0 }); } };
  if (d.prop) { for (const p of d.pieces[0]) add(p.id, p.dy * 64, p.dx * 64, p.dz * 64); }              // objeto de vários blocos: o ícone mostra o conjunto inteiro
  else if (d.door) { for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) add(d.ids[r][c][0], r * 64, c * 64); } else { add(id, 0); if (d.tall) add(d.top[0], 64); }
  const C = 0.866, S = 0.5;                                  // isométrica: x vai à direita-baixo, z à esquerda-baixo
  const pj = (x, y, z) => [(x - z) * C, (x + z) * S - y];
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (const { bo, y0 } of parts) { const b = bo.b; for (const x of [b[0], b[3]]) for (const y of [b[1] + y0, b[4] + y0]) for (const z of [b[2], b[5]]) { const q = pj(x, y, z); mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); } }
  const sc = Math.min(28 / (mxx - mnx), 28 / (mxy - mny)), ox = 16 - (mnx + mxx) / 2 * sc, oy = 16 - (mny + mxy) / 2 * sc;
  const P = (x, y, z) => { const q = pj(x, y, z); return [q[0] * sc + ox, q[1] * sc + oy]; };
  parts.sort((a, b) => { const A = a.bo.b, B = b.bo.b; return (A[0] + A[3] + A[2] + A[5] + 2 * (A[1] + A[4] + a.y0 * 2)) - (B[0] + B[3] + B[2] + B[5] + 2 * (B[1] + B[4] + b.y0 * 2)); });
  const face = (img, o, u, v, sx, sy, sw, sh, shade) => {
    g.save(); g.setTransform((u[0] - o[0]) / sw, (u[1] - o[1]) / sw, (v[0] - o[0]) / sh, (v[1] - o[1]) / sh, o[0], o[1]);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh); g.restore();
    if (shade) { g.fillStyle = shade; g.beginPath(); const e = [o, u, [u[0] + v[0] - o[0], u[1] + v[1] - o[1]], v]; g.moveTo(e[0][0], e[0][1]); for (let i = 1; i < 4; i++) g.lineTo(e[i][0], e[i][1]); g.closePath(); g.fill(); }
  };
  for (const { bo, y0 } of parts) {
    const [x0, ya, z0, x1, yb, z1] = bo.b, y2 = ya + y0, y3 = yb + y0, T = (f) => tileCanvas(bo.l[f]), fit = (f) => (bo.fit >> f) & 1;
    // frente (+z): u para +x, v para baixo
    { const w = (x1 - x0) / 64 * TS, h = (y3 - y2) / 64 * TS, ft = fit(4);
      face(T(4), P(x0, y3, z1), P(x1, y3, z1), P(x0, y2, z1), ft ? 0 : x0 / 64 * TS, ft ? 0 : (1 - (yb) / 64) * TS, ft ? TS : w, ft ? TS : h, 'rgba(0,0,0,.10)'); }
    // lado (+x): u para -z
    { const w = (z1 - z0) / 64 * TS, h = (y3 - y2) / 64 * TS, ft = fit(0);
      face(T(0), P(x1, y3, z1), P(x1, y3, z0), P(x1, y2, z1), ft ? 0 : (1 - z1 / 64) * TS, ft ? 0 : (1 - yb / 64) * TS, ft ? TS : w, ft ? TS : h, 'rgba(0,0,0,.34)'); }
    // topo: u para +x, v para +z
    { const w = (x1 - x0) / 64 * TS, h = (z1 - z0) / 64 * TS, ft = fit(2);
      face(T(2), P(x0, y3, z0), P(x1, y3, z0), P(x0, y3, z1), ft ? 0 : x0 / 64 * TS, ft ? 0 : z0 / 64 * TS, ft ? TS : w, ft ? TS : h, 'rgba(255,255,255,.12)'); }
  }
}
function iconOf(id) {
  if (iconCache[id]) return iconCache[id];
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  if (MD.item[id] && id !== 131) { modelIcon(id, x); }
  else if (id < 100 || MD.blk[id]) {
    x.putImageData(new ImageData(new Uint8ClampedArray(tilePixels[BLK[id][2]]), TS, TS), 0, 0);
    if (isPart(id) && id <= STAIR1) { x.clearRect(0, 0, 32, 16); if ((id - PART0) % 6 >= 2) x.clearRect(0, 0, 16, 32); }   // laje = metade de baixo · escada = degrau
  } else {
    const s = document.createElement('canvas'); s.width = s.height = 16; const g = s.getContext('2d');
    const P = (pts, col) => { g.fillStyle = col; for (const [px, py] of pts) g.fillRect(px, py, 1, 1); };
    const WOOD = '#8a6636', MAT = { 1: '#9a6a34', 2: '#8d8f96', 3: '#dfe1e8', 4: '#6df0e8' };
    const handle = (x0, y0, x1, y1) => { P(line(x0, y0, x1, y1), WOOD); P(line(x0 + 1, y0, x1 + 1, y1), '#6b4a22'); };
    if (id === 100) { handle(3, 13, 12, 4); }
    else if (id === 101) { const pts = []; for (let yy = 4; yy < 13; yy++) for (let xx = 3; xx < 13; xx++) if (Math.hypot(xx - 7.5, yy - 8) < 4.4 + ((xx * 3 + yy * 5) % 3) * 0.3) pts.push([xx, yy]); P(pts, '#25252b'); P([[6, 6], [7, 6], [9, 8]], '#5a5a66'); }
    else if (id === 102 || id === 103) { const b = id === 102 ? ['#cfcfd8', '#f2f2f6', '#8e8e9a'] : ['#f0c832', '#fff0a0', '#b8901c']; g.fillStyle = b[0]; g.fillRect(3, 6, 10, 5); g.fillStyle = b[1]; g.fillRect(3, 6, 10, 1); g.fillStyle = b[2]; g.fillRect(3, 10, 10, 1); }
    else if (id === 104) { const pts = []; for (let dy = -5; dy <= 5; dy++) { const hw = 5 - Math.abs(dy); for (let dx = -hw; dx <= hw; dx++) pts.push([8 + dx, 8 + dy]); } P(pts, '#5ae6e0'); P([[6, 6], [7, 5], [5, 7]], '#d8fffd'); P([[9, 10], [10, 9], [8, 11]], '#27a8b0'); }
    else if (id === 105) { for (const q of [[8, 13, 4, 4], [8, 13, 8, 3], [8, 13, 12, 5], [8, 13, 6, 3]]) P(line(q[0], q[1], q[2], q[3]), '#6eaa3c'); }
    else if (id === 107 || id === 108) {                         // bife cru (rosado) / assado (marrom)
      const c = id === 107 ? ['#dc6c7a', '#f4a0a8', '#a4404c'] : ['#96582e', '#c4824c', '#66381a'], pts = [], hi = [], lo = [];
      for (let yy = 3; yy < 14; yy++) for (let xx = 2; xx < 15; xx++) { const e = ((xx - 8.5) / 6.3) ** 2 + ((yy - 8.5) / 4.6) ** 2; if (e < 1) { pts.push([xx, yy]); if (e > 0.72) lo.push([xx, yy]); else if (yy < 7 && e < 0.35) hi.push([xx, yy]); } }
      P(pts, c[0]); P(hi, c[1]); P(lo, c[2]);
      P([[11, 8], [12, 8], [12, 9]], id === 107 ? '#f6e6e0' : '#e0b890');         // osso/gordura
    }
    else if (id === 109) { P(line(3, 13, 12, 3), '#f2f2ee'); P(line(4, 13, 13, 4), '#d6d6d0'); P(line(3, 12, 8, 7), '#e6e6e0'); P(line(5, 12, 10, 5), '#e6e6e0'); P(line(3, 13, 2, 14), '#8a8a84'); }
    else if (id === 120) { P(line(3, 12, 8, 7), '#f0c832'); P(line(4, 12, 9, 7), '#b8901c'); P([[9, 3], [10, 3], [11, 3], [8, 4], [12, 4], [8, 5], [12, 5], [9, 6], [10, 6], [11, 6]], '#f0c832'); P([[4, 11], [5, 12], [6, 11]], '#fff0a0'); P([[3, 13], [4, 13], [5, 13]], '#f0c832'); }
    else if (id === 121) { P([[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3], [12, 3]], '#fff0a0'); for (let yy = 4; yy < 8; yy++) P(line(3 + (yy - 4) * 0.5 | 0, yy, 12 - (yy - 4) * 0.5 | 0, yy), '#f0c832'); P([[7, 8], [8, 8], [7, 9], [8, 9], [7, 10], [8, 10]], '#b8901c'); P([[5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11]], '#f0c832'); P([[4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12]], '#b8901c'); P([[5, 4], [5, 5]], '#fff8c8'); }
    else if (id === 122) { g.fillStyle = '#f0c832'; g.fillRect(2, 8, 12, 5); g.fillStyle = '#fff0a0'; g.fillRect(2, 8, 12, 1); g.fillStyle = '#b8901c'; g.fillRect(2, 12, 12, 1); for (const px of [2, 6, 9, 13]) { g.fillStyle = '#f0c832'; g.fillRect(px, 4, 1, 4); g.fillStyle = '#fff0a0'; g.fillRect(px, 3, 1, 1); } P([[4, 10], [8, 10], [11, 10]], '#d8283c'); P([[6, 10]], '#40a0f0'); }
    else if (id === 123 || id === 124 || id === 125 || id === 126) {      // espadas
      const col = MAT[TOOL[id].t]; handle(3, 13, 6, 10); P(line(5, 9, 8, 12), '#6b4a22');
      P(line(6, 9, 12, 3), col); P(line(7, 9, 13, 3), col); P(line(6, 10, 11, 5), col); P([[12, 2], [13, 2], [13, 3]], '#ffffff');
    }
    else if (id === 127) {                                                 // bússola
      g.fillStyle = '#6b4a22'; g.beginPath(); g.arc(8, 8, 6.4, 0, 7); g.fill(); g.fillStyle = '#d8d8e0'; g.beginPath(); g.arc(8, 8, 5.2, 0, 7); g.fill();
      P(line(8, 8, 11, 4), '#d8283c'); P(line(8, 8, 5, 12), '#40444c'); P([[8, 8]], '#000');
    }
    else if (id === 128) {                                                 // relógio
      g.fillStyle = '#c8a028'; g.beginPath(); g.arc(8, 8, 6.4, 0, 7); g.fill(); g.fillStyle = '#f4ecd0'; g.beginPath(); g.arc(8, 8, 5.2, 0, 7); g.fill();
      P(line(8, 8, 8, 4), '#2a2a30'); P(line(8, 8, 11, 9), '#2a2a30'); P([[8, 2], [8, 14], [2, 8], [14, 8]], '#c8a028');
    }
    else if (id === 129 || id === 130) {                                   // balde
      g.fillStyle = '#b4b8c4'; g.beginPath(); g.moveTo(3.5, 5); g.lineTo(12.5, 5); g.lineTo(11, 13.5); g.lineTo(5, 13.5); g.closePath(); g.fill();
      g.fillStyle = '#868a98'; g.fillRect(3, 5, 10, 1); P(line(4, 3, 8, 1), '#868a98'); P(line(8, 1, 12, 3), '#868a98');
      if (id === 130) { g.fillStyle = '#3c78e0'; g.fillRect(4, 6, 8, 2); g.fillStyle = '#7ab0ff'; g.fillRect(5, 6, 3, 1); } else { g.fillStyle = '#4a4e5c'; g.fillRect(4, 6, 8, 2); }
    }
    else if (id === 131) {                                                 // porta
      g.fillStyle = '#5a3a20'; g.fillRect(4, 1, 8, 14); g.fillStyle = '#7a5230'; g.fillRect(5, 2, 6, 5); g.fillRect(5, 8, 6, 6); g.fillStyle = '#9ad0e8'; g.fillRect(6, 3, 4, 3); P([[10, 9], [10, 10]], '#e0b030');
    }
    else if (id === 132) {                                                 // lanterna de mão: alça, tampa, vidro âmbar com chama, base
      P(line(6, 1, 10, 1), '#2a2a30'); P([[5, 2], [11, 2]], '#2a2a30'); g.fillStyle = '#2a2a30'; g.fillRect(5, 3, 7, 2); g.fillRect(5, 12, 7, 2);
      g.fillStyle = '#ffb648'; g.fillRect(6, 5, 5, 7); g.fillStyle = '#fff2a8'; g.fillRect(8, 7, 2, 3); P([[5, 5], [5, 11], [11, 5], [11, 11], [5, 8], [11, 8]], '#2a2a30');
    }
    else if (id === 140) {                                                 // bazuca: tubo verde-oliva, foguete vermelho, mira e empunhaduras
      g.fillStyle = '#4c5a32'; g.fillRect(1, 6, 13, 4); g.fillStyle = '#6c7c48'; g.fillRect(1, 6, 13, 1); g.fillStyle = '#323c20'; g.fillRect(1, 9, 13, 1);
      g.fillStyle = '#2a2a30'; g.fillRect(0, 5, 2, 6); g.fillRect(12, 5, 2, 6); g.fillRect(6, 10, 2, 4); g.fillRect(9, 10, 1, 2); g.fillStyle = '#1c1c22'; g.fillRect(5, 4, 3, 2);
      g.fillStyle = '#d8283c'; g.fillRect(14, 7, 2, 2);
    }
    else if (id === 141) {                                                 // metralhadora de galinhas: corpo cinza, cartucho de milho, galinha saindo do cano
      g.fillStyle = '#7a7e8a'; g.fillRect(1, 7, 9, 4); g.fillStyle = '#a4a8b4'; g.fillRect(1, 7, 9, 1); g.fillStyle = '#4a4e58'; g.fillRect(3, 11, 2, 3); g.fillRect(9, 6, 2, 6);
      g.fillStyle = '#e6c84a'; g.fillRect(2, 5, 4, 2);
      g.fillStyle = '#f6f6f0'; g.fillRect(11, 5, 4, 5); g.fillStyle = '#d8283c'; g.fillRect(12, 3, 2, 2); g.fillStyle = '#f0aa28'; g.fillRect(15, 7, 1, 2); P([[13, 6]], '#1c1c22');
    }
    else if (id === 142) {                                                 // gancho: corda e garra de 3 pontas
      P(line(1, 15, 9, 7), '#a8865a'); P(line(2, 15, 10, 7), '#7a5c36'); g.fillStyle = '#9a9eaa'; g.fillRect(9, 5, 3, 3);
      P(line(11, 5, 14, 2), '#c8ccd6'); P(line(10, 4, 10, 1), '#c8ccd6'); P(line(12, 6, 15, 6), '#c8ccd6'); P([[13, 1], [9, 1], [15, 7]], '#eef2fa');
    }
    else if (id === 143) {                                                 // martelo do trovão: cabeça de aço com faixa dourada e runa azul
      handle(3, 14, 9, 8); g.fillStyle = '#8d929e'; g.fillRect(7, 2, 8, 6); g.fillStyle = '#b4b8c4'; g.fillRect(7, 2, 8, 1); g.fillStyle = '#5c606c'; g.fillRect(7, 7, 8, 1);
      g.fillStyle = '#e0b030'; g.fillRect(10, 2, 2, 6); P([[13, 3], [12, 4], [13, 5], [12, 6]], '#7ad8ff');
    }
    else if (id === 144) {                                                 // canhão de buraco negro: corpo roxo-escuro e orbe com miolo preto
      g.fillStyle = '#2a2236'; g.fillRect(1, 6, 9, 5); g.fillStyle = '#4a3c62'; g.fillRect(1, 6, 9, 1); g.fillStyle = '#1a1424'; g.fillRect(3, 11, 2, 3);
      g.fillStyle = '#b070ff'; g.beginPath(); g.arc(12.5, 8.5, 3.4, 0, 7); g.fill(); g.fillStyle = '#05030a'; g.beginPath(); g.arc(12.5, 8.5, 1.8, 0, 7); g.fill();
      P([[10, 4], [15, 12], [15, 4]], '#ffd27a');
    }
    else if (id === 145) {                                                 // pistola
      g.fillStyle = '#26262c'; g.fillRect(3, 4, 11, 3); g.fillStyle = '#4a4a54'; g.fillRect(3, 4, 11, 1); g.fillStyle = '#1a1a1e'; g.fillRect(4, 7, 3, 6); g.fillRect(3, 11, 4, 2);
      P([[8, 7], [8, 8], [9, 9], [10, 8]], '#1a1a1e'); P([[13, 3]], '#f2f2ec');
    }
    else if (id === 146) {                                                 // fuzil: coronha e guarda-mão de madeira, pente curvo
      g.fillStyle = '#1e1e24'; g.fillRect(4, 6, 6, 3); g.fillRect(10, 7, 5, 1); g.fillStyle = '#8a5a30'; g.fillRect(0, 6, 4, 3); g.fillRect(10, 6, 3, 2); g.fillRect(1, 9, 2, 1);
      g.fillStyle = '#1e1e24'; g.fillRect(6, 9, 2, 3); g.fillRect(7, 12, 2, 2); g.fillRect(4, 9, 1, 3); P([[13, 5]], '#1e1e24');
    }
    else if (id === 147) {                                                 // sniper com luneta
      g.fillStyle = '#323c20'; g.fillRect(0, 8, 7, 3); g.fillStyle = '#1e1e24'; g.fillRect(6, 8, 10, 2); g.fillRect(4, 5, 6, 2); g.fillRect(5, 7, 1, 1); g.fillRect(8, 7, 1, 1);
      g.fillStyle = '#5ac8ff'; g.fillRect(9, 5, 1, 2); g.fillStyle = '#1e1e24'; g.fillRect(5, 11, 1, 2);
    }
    else if (id === 148) {                                                 // escopeta de bomba
      g.fillStyle = '#7a5230'; g.fillRect(0, 7, 4, 3); g.fillRect(8, 9, 4, 2); g.fillStyle = '#1e1e24'; g.fillRect(4, 7, 4, 3); g.fillRect(8, 7, 8, 1); g.fillRect(8, 8, 7, 1); g.fillRect(5, 10, 1, 2);
    }
    else if (id === 149) {                                                 // granada
      g.fillStyle = '#4c5a32'; g.beginPath(); g.arc(8, 10, 4.6, 0, 7); g.fill(); g.fillStyle = '#323c20'; g.fillRect(4, 9, 9, 1); g.fillRect(8, 6, 1, 8);
      g.fillStyle = '#8d929e'; g.fillRect(6, 3, 4, 3); g.fillRect(10, 4, 2, 6); P([[4, 2], [3, 3], [4, 4], [5, 3]], '#c8ccd6');
    }
    else if (id === 150) {                                                 // molotov: garrafa verde, pano e chama
      g.fillStyle = '#3c8a4a'; g.fillRect(5, 7, 6, 8); g.fillRect(7, 4, 2, 3); g.fillStyle = '#7ac88a'; g.fillRect(6, 8, 1, 5);
      g.fillStyle = '#e8d8b0'; g.fillRect(7, 2, 2, 2); P([[8, 1], [9, 0], [7, 0]], '#ff8a20'); P([[8, 0]], '#ffe070');
    }
    else if (id === 151) {                                                 // lanterna tática com facho
      g.fillStyle = '#1e1e24'; g.fillRect(2, 7, 8, 3); g.fillRect(10, 6, 3, 5); g.fillStyle = '#fff2a8'; g.fillRect(13, 6, 1, 5); P([[14, 5], [15, 4], [14, 11], [15, 12], [15, 8]], '#fff8d0'); P([[5, 6]], '#d8283c');
    }
    else if (id === 152) {                                                 // pólvora
      const pts = []; for (let yy = 7; yy < 14; yy++) for (let xx = 2; xx < 14; xx++) if (Math.abs(xx - 7.5) < (yy - 6) * 0.9) pts.push([xx, yy]); P(pts, '#3a3a40'); P([[6, 10], [9, 11], [7, 12], [10, 13], [5, 13]], '#6a6a74');
    }
    else if (id >= 153 && id <= 156) {                                     // munições: estojos de latão com ponta (cartucho 12 = vermelho)
      const n = id === 155 ? 2 : 3, tall = id === 154 ? 9 : id === 155 ? 11 : id === 156 ? 8 : 6, w = id === 156 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const x0 = 3 + k * (w + 2), y1 = 14, y0 = y1 - tall;
        g.fillStyle = id === 156 ? '#c8281e' : '#d8a838'; g.fillRect(x0, y0 + 2, w, tall - 2); g.fillStyle = id === 156 ? '#e0b030' : '#f0d070'; g.fillRect(x0, y1 - 1, w, 1);
        g.fillStyle = id === 156 ? '#e0b030' : '#b8784a'; g.fillRect(x0, y0, w, 2);
      }
    }
    else if (id === 106) { handle(3, 13, 11, 5); handle(6, 12, 13, 8); P([[11, 4], [12, 3], [12, 5], [13, 4]], '#ff9922'); P([[11, 5], [12, 4]], '#fff088'); }
    else if (TOOL[id]) {
      const t = TOOL[id], col = MAT[t.t];
      handle(3, 13, 10, 6);
      if (t.k === 'pick') { for (const q of [[4, 5, 7, 2], [7, 2, 11, 3], [11, 3, 13, 7], [5, 6, 8, 3], [8, 3, 11, 4], [11, 4, 12, 7]]) P(line(q[0], q[1], q[2], q[3]), col); }
      else if (t.k === 'axe') P([[8, 2], [9, 2], [10, 2], [11, 3], [9, 3], [10, 3], [11, 4], [10, 4], [9, 4], [10, 5], [11, 5], [12, 5], [9, 5], [10, 6], [11, 6]], col);
      else P([[11, 2], [12, 2], [10, 3], [11, 3], [12, 3], [13, 3], [10, 4], [11, 4], [12, 4], [13, 4], [11, 5], [12, 5], [11, 6]], col);
    }
    x.drawImage(s, 0, 0, 32, 32);
  }
  return (iconCache[id] = c);
}
function iconEl(id) { const e = document.createElement('canvas'); e.width = e.height = 32; e.getContext('2d').drawImage(iconOf(id), 0, 0); return e; }
