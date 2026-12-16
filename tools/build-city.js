'use strict';
/* tools/build-city.js — acrescenta a CIDADE ABANDONADA ao mapa "Chalé na Neve + Praia" (lê worlds/chale-na-neve-v8.json, grava worlds/chale-na-neve-v10.json).
   Lugar: a grande planície gramada e plana a leste da praia (x 290..469, z -545..-416, chão na altura 28), sem água nem morros.
   Traçado: avenida leste-oeste com canteiro de faixas, duas ruas norte-sul, calçadas, faixas de pedestre, postes e semáforos apagados.
   Prédios (todos mobiliados por dentro, com loot nos armários/geladeiras/estantes):
     Supermercado (gôndolas, caixas, geladeiras, escritório) · estacionamento · Prédio de 5 andares (10 apartamentos com sala, cozinha,
     quarto e banheiro, escada em zigue-zague, portaria, lavanderia, último andar desabado) · Lanchonete (balcão, banquetas, cabines,
     cozinha, jukebox) · Oficina mecânica · Delegacia (recepção, celas, sala do delegado, ARSENAL com armas) · Posto de gasolina
     (cobertura, bombas, loja de conveniência) · Praça (fonte, bancos, árvores mortas, ponto de ônibus) · Igreja (vitrais, bancos, altar,
     torre com sino) · Hospital de 2 andares (recepção, consultórios, enfermaria, farmácia, quartos, UTI) · 7 casas.
   Abandono: vidros quebrados, buracos nas paredes, musgo, trepadeiras, mato rachando o asfalto, móveis revirados, entulho, carros
   queimados, barricada militar, telhados desabados, todas as luzes apagadas. Os zumbis aparecem em maior número dentro da cidade
   (world.zones, ver trySpawnZombies em js/zombies.js).
   COORDENADAS LOCAIS: x = leste, z = sul, y = 0 na camada do chão (calçada/piso).  Uso:  node tools/build-city.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const H = 96, GV = 2;
const SRC = path.join(root, 'worlds', 'chale-na-neve-v8.json'), DST = path.join(root, 'worlds', 'chale-na-neve-v10.json');
const world = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const SEED = world.seed;
const SITE = { x: 290, z: -545 }, GY = 28, LW = 180, LD = 130;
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

// ---------- sorteio determinístico ----------
let rs = 20261211;
const rnd = () => { rs = (rs + 0x6D2B79F5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const hash = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- ids ----------
const AIR = 0, GRASS = 1, DIRT = 2, GLASS = 9, PLANK = 7, COBBLE = 8, GRAVEL = 15, BRICK = 16, SBRICK = 25, MARBLE = 33, MCOL = 34, SLATE = 35, CARPET = 36, GOLD = 37, IRON = 38, MOGNO = 40, VITRAL = 41;
const WOOL_R = 26, WOOL_Y = 27, WOOL_W = 28, CWHITE = 98, CGRAF = 99, LOG = 5, LEAVES = 6, HAY = C.feno, MOSS = C.musgo;
const ROAD = C.conc_esc, WALK = C.cqueim, CURB = C.concreto_ap;
const SLAB_COBBLE = 42 + 6 * 1, SLAB_PLANK = 42, SLAB_SBRICK = 42 + 6 * 2;
const ST = (m, k) => 42 + m * 6 + 2 + k;                    // escada do material m (0 tábuas,1 pedregulho,2 tij. pedra,3 mármore,4 mogno,5 tijolo,6 telha,7 arenito) · k: 0 sobe p/ +x, 1 p/ -x, 2 p/ +z, 3 p/ -z
const KS = 0, KE = 1, KN = 2, KW = 3;                       // frente do móvel virada para +z, +x, -z, -x
const PLANTS = [11, 11, 11, 11, 11, 14].concat([MM.plantK.grama_s, MM.plantK.grama_s, MM.plantK.moita, MM.plantK.moita, MM.plantK.barba].filter(Boolean));   // mato e capim seco (poucas flores)

// ---------- mapa de blocos da cidade (coordenadas locais) ----------
const M = new Map(), WALL = new Map(), CONT = new Map();
const K = (x, z, y) => ((x + 64) * 512 + (z + 64)) * 128 + (y + 16);
const unK = (k) => { const y = (k % 128) - 16, t = Math.floor(k / 128), z = (t % 512) - 64, x = Math.floor(t / 512) - 64; return [x, z, y]; };
const setW = (x, z, y, id) => M.set(K(x, z, y), id);
const getW = (x, z, y) => M.get(K(x, z, y));
const TALL = new Set(), TOPS = new Set(), DOORS = new Set();
for (const k in MM.byKey) { const d = MM.byKey[k]; if (d.tall) { d.ids.forEach((i) => TALL.add(i)); d.top.forEach((i) => TOPS.add(i)); } }
for (const id in MM.doorOf) DOORS.add(+id);

// "vista": constrói em coordenadas do prédio; flip espelha em z (prédios do lado sul da avenida ficam de frente para o norte)
function view(ox, oz, Dz = 1, flip = false) {
  const X = (x) => ox + x, Z = (z) => (flip ? oz + Dz - 1 - z : oz + z);
  const R = (k) => (flip ? [2, 1, 0, 3][k] : k);
  const S = (id) => (flip && id >= 42 && id <= 89 && ((id - 42) % 6 === 4 || (id - 42) % 6 === 5) ? ((id - 42) % 6 === 4 ? id + 1 : id - 1) : id);
  const v = {
    X, Z, R, flip,
    set(x, z, y, id) { setW(X(x), Z(z), y, S(id)); },
    get(x, z, y) { return getW(X(x), Z(z), y); },
    fill(x0, x1, z0, z1, y0, y1, id) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) v.set(x, z, y, id); },
    put(x, z, y, k, rot = 0, loot) {
      const d = def(k), r = d.rot ? R(rot) : 0;
      setW(X(x), Z(z), y, d.ids[r]); if (d.tall) setW(X(x), Z(z), y + 1, d.top[r]);
      if (loot) CONT.set(X(x) + ',' + y + ',' + Z(z), loot);
    },
    door(x, z, y, along, k = 'porta_mogno', open = false) {   // along: a parede corre em x ou em z
      const d = def(k), s = along === 'x' ? 0 : 2;
      for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) {
        let id = d.ids[r][c][s]; if (open && MM.toggle && MM.toggle[id]) id = MM.toggle[id];
        if (along === 'x') setW(X(x + c), Z(z), y + r, id);
        else setW(X(x), Z(z + (flip ? c : d.cols - 1 - c)), y + r, id);
      }
    },
    ring(x0, x1, z0, z1, y0, y1, id, ext = true) {           // paredes do perímetro (ext: registra a normal para fora: musgo, buracos, trepadeiras)
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        const nx = x === x0 ? -1 : x === x1 ? 1 : 0, nzL = nx ? 0 : z === z0 ? -1 : 1, nz = flip ? -nzL : nzL;
        for (let y = y0; y <= y1; y++) { v.set(x, z, y, id); WALL.set(K(X(x), Z(z), y), ext ? [nx, nz] : null); }
      }
    },
    glass(x, z, y, p = 0.45, id = GLASS) { v.set(x, z, y, rnd() < p ? AIR : id); },
    winX(x0, x1, z, y0, y1, p, id) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) v.glass(x, z, y, p, id); },
    winZ(x, z0, z1, y0, y1, p, id) { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) v.glass(x, z, y, p, id); },
    air(x0, x1, z0, z1, y0, y1) { v.fill(x0, x1, z0, z1, y0, y1, AIR); }
  };
  return v;
}
const W0 = view(0, 0);

// bagunça: tira móveis baixos, deixa entulho (pedregulho, tábuas, caixotes) no piso de uma área
function mess(v, x0, x1, z0, z1, y, pDel, pDeb) {
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const id = v.get(x, z, y);
    if (id && id >= 200 && !TALL.has(id) && !TOPS.has(id) && !DOORS.has(id) && !MM.propOf[id] && rnd() < pDel) {
      const up = v.get(x, z, y + 1); if (up && up >= 200 && !TOPS.has(up)) v.set(x, z, y + 1, AIR);
      v.set(x, z, y, AIR); CONT.delete(v.X(x) + ',' + y + ',' + v.Z(z));
    }
    if (!v.get(x, z, y) && rnd() < pDeb) v.set(x, z, y, pick([SLAB_COBBLE, SLAB_COBBLE, SLAB_PLANK, SLAB_SBRICK, def('caixote').ids[0], def('entulho_pilha').ids[0], def('sacos_lixo').ids[0], def('pneus_pilha').ids[0]]));
  }
}

// ---------- loot ----------
const S1 = (id, n = 1) => ({ id, count: n });
const GUN = (id) => ({ id, count: 1, dur: { 145: 15, 146: 30, 147: 5, 148: 6 }[id] });
const lootOf = (kind) => {
  const L = [];
  const add = (it) => { if (it) L.push(it); };
  if (kind === 'food') { add(S1(108, ri(2, 8))); if (rnd() < 0.4) add(S1(108, ri(1, 5))); if (rnd() < 0.15) add(S1(150, ri(1, 2))); }
  else if (kind === 'house') { const r = rnd(); if (r < 0.35) add(S1(108, ri(1, 4))); if (rnd() < 0.3) add(S1(153, ri(6, 20))); if (rnd() < 0.12) add(GUN(145)); if (rnd() < 0.2) add(S1(101, ri(2, 9))); if (rnd() < 0.12) add(S1(150, 1)); if (rnd() < 0.15) add(S1(156, ri(4, 12))); if (rnd() < 0.1) add(S1(152, ri(2, 6))); if (rnd() < 0.08) add(S1(151, 1)); }
  else if (kind === 'office') { add(GUN(145)); add(S1(153, ri(15, 40))); if (rnd() < 0.5) add(S1(151, 1)); }
  else if (kind === 'armory') { add(GUN(pick([146, 146, 147, 148]))); add(GUN(pick([145, 148, 146]))); add(S1(154, ri(40, 64))); add(S1(153, ri(30, 64))); add(S1(156, ri(16, 40))); if (rnd() < 0.6) add(S1(155, ri(10, 25))); add(S1(149, ri(2, 6))); if (rnd() < 0.5) add(S1(151, 1)); }
  else if (kind === 'ammo') { add(S1(pick([153, 154, 156, 155]), ri(12, 48))); add(S1(pick([153, 154, 156]), ri(12, 48))); if (rnd() < 0.5) add(S1(149, ri(1, 3))); if (rnd() < 0.3) add(S1(150, ri(1, 3))); }
  else if (kind === 'shop') { add(S1(108, ri(1, 6))); if (rnd() < 0.3) add(S1(150, ri(1, 3))); if (rnd() < 0.25) add(S1(101, ri(3, 12))); if (rnd() < 0.15) add(S1(152, ri(2, 8))); }
  else if (kind === 'garage') { add(S1(102, ri(2, 10))); add(S1(152, ri(3, 12))); if (rnd() < 0.5) add(S1(150, ri(1, 4))); if (rnd() < 0.3) add(S1(156, ri(6, 18))); }
  else if (kind === 'med') { if (rnd() < 0.5) add(S1(108, ri(1, 3))); if (rnd() < 0.4) add(S1(150, ri(1, 2))); if (rnd() < 0.3) add(S1(153, ri(6, 18))); if (rnd() < 0.2) add(S1(151, 1)); }
  if (!L.length) return null;
  const slots = new Array(27).fill(null); const used = new Set();
  for (const it of L) { let s; do s = Math.floor(rnd() * 27); while (used.has(s)); used.add(s); slots[s] = it; }
  return slots;
};

// ---------- veículos e mobiliário urbano ----------
function vehicle(x, z, along, L, paint) {   // paint(i, j, y) -> id | undefined
  for (let i = 0; i < L; i++) for (let j = 0; j < 3; j++) for (let y = 1; y <= 4; y++) {
    const id = paint(i, j, y); if (id === undefined) continue;
    if (along === 'x') setW(x + i, z + j, y, id); else setW(x + j, z + i, y, id);
  }
}
// objetos de vários blocos (models.js, prop): `at` põe pela ÂNCORA (k = rotação da frente: 0 +z, 1 +x, 2 -z, 3 -x); `box` põe pelo canto mínimo da pegada
function pieces(key, k) { const d = def(key); if (!d.pieces) throw new Error('não é objeto: ' + key); return d.pieces[k % d.pieces.length]; }
function propAt(key, x, z, y, k = 0) { for (const p of pieces(key, k)) setW(x + p.dx, z + p.dz, y + p.dy, p.id); }
function propBox(key, x0, z0, y, k = 0) {
  const ps = pieces(key, k), mx = Math.min(...ps.map((p) => p.dx)), mz = Math.min(...ps.map((p) => p.dz));
  propAt(key, x0 - mx, z0 - mz, y, k); return ps;
}
const FREE_GROUND = new Set([GRASS, GRAVEL, ROAD, WALK, C.cqueim_d, C.asfalto_rach, C.calcada_q, CWHITE, WOOL_Y]);
function canBox(key, x0, z0, y, k = 0) {
  const ps = pieces(key, k), mx = Math.min(...ps.map((p) => p.dx)), mz = Math.min(...ps.map((p) => p.dz));
  return ps.every((p) => { const x = x0 - mx + p.dx, z = z0 - mz + p.dz; return x >= 0 && z >= 0 && x < LW && z < LD && getW(x, z, y + p.dy) === undefined && (p.dy > 0 || FREE_GROUND.has(getW(x, z, y - 1))); });
}
function tryAt(key, x, z, y, k = 0) {
  const ps = pieces(key, k);
  if (!ps.every((p) => getW(x + p.dx, z + p.dz, y + p.dy) === undefined && (p.dy > 0 || FREE_GROUND.has(getW(x + p.dx, z + p.dz, y - 1))))) return false;
  propAt(key, x, z, y, k); return true;
}
const tryBox = (key, x0, z0, k = 0, y = 1) => { if (!canBox(key, x0, z0, y, k)) return false; propBox(key, x0, z0, y, k); return true; };
function car(x, z, along, col, burned = false) {
  const key = burned ? pick(['carro_queimado', 'carro_queimado', 'carro_queimado', 'taxi_abandonado']) : col === WOOL_R ? pick(['carro_verm', 'carro_verm', 'ambulancia']) : col === WOOL_W ? pick(['carro_branco', 'van_branca', 'carro_capo_aberto']) : col === WOOL_Y ? pick(['taxi_abandonado', 'carro_amarelo', 'carro_amarelo']) : col === C.g_sage ? pick(['carro_verde', 'picape_abandonada']) : pick(['carro_azul', 'carro_sem_rodas', 'van_azul']);
  const k = along === 'x' ? (rnd() < 0.5 ? 1 : 3) : (rnd() < 0.5 ? 0 : 2), jx = along === 'x' ? 0 : (rnd() < 0.5 ? 0 : 1), jz = along === 'x' ? (rnd() < 0.5 ? 0 : 1) : 0;
  return tryBox(key, x + jx, z + jz, k);
}
function bus(x, z, along) { propBox('onibus', x, z, 1, along === 'x' ? 3 : 0); }
function lamppost(x, z, dz, fallen = false) {
  tryAt(fallen ? 'poste_luz_caido' : 'poste_luz', x, z, 1, dz > 0 ? 0 : 2);
}
function trafficLight(x, z) { tryAt('semaforo', x, z, 1, z < 63 ? 0 : 2); }
function tree(x, z, dead) {
  const h = ri(4, 7);
  for (let y = 1; y <= h; y++) setW(x, z, y, LOG);
  if (dead) { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rnd() < 0.55) { const yy = ri(3, h); setW(x + dx, z + dz, yy, LOG); if (rnd() < 0.5) setW(x + 2 * dx, z + 2 * dz, yy + 1, LOG); } return; }
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -2; dy <= 2; dy++) {
    const d = dx * dx + dz * dz + dy * dy * 1.6; if (d > 9.5 || rnd() < 0.18) continue;
    if (!getW(x + dx, z + dz, h + dy)) setW(x + dx, z + dz, h + dy, LEAVES);
  }
}

// ======================================================================================
// TERRENO E RUAS
// ======================================================================================
for (let x = 0; x < LW; x++) for (let z = 0; z < LD; z++) setW(x, z, 0, GRASS);
const AV = { z0: 58, z1: 68 }, RUAS = [{ x0: 56, x1: 64 }, { x0: 118, x1: 126 }];
const road = (x, z) => setW(x, z, 0, ROAD);
for (const r of RUAS) for (let z = 0; z < LD; z++) {
  setW(r.x0, z, 0, WALK); setW(r.x1, z, 0, WALK);
  for (let x = r.x0 + 1; x < r.x1; x++) road(x, z);
  const cx = (r.x0 + r.x1) >> 1; if (z % 4 < 2) setW(cx, z, 0, WOOL_Y);
}
for (let x = 0; x < LW; x++) {
  for (const z of [58, 59, 67, 68]) setW(x, z, 0, WALK);
  for (let z = 60; z <= 66; z++) road(x, z);
  if (x % 4 < 2 && !RUAS.some((r) => x >= r.x0 && x <= r.x1)) setW(x, 63, 0, WOOL_Y);
}
for (const r of RUAS) {                                                // faixas de pedestre
  for (const x of [r.x0 - 4, r.x0 - 3, r.x0 - 2, r.x1 + 2, r.x1 + 3, r.x1 + 4]) for (let z = 60; z <= 66; z += 2) setW(x, z, 0, CWHITE);
  for (const z of [54, 55, 56, 70, 71, 72]) for (let x = r.x0 + 1; x < r.x1; x += 2) setW(x, z, 0, CWHITE);
}
// asfalto rachado: mato e cascalho rompendo
for (let x = 0; x < LW; x++) for (let z = 0; z < LD; z++) {
  const id = getW(x, z, 0); if (id !== ROAD && id !== WALK && id !== WOOL_Y && id !== CWHITE) continue;
  const h = hash(x, 0, z, 7);
  if (h < 0.1) { setW(x, z, 0, GRASS); setW(x, z, 1, pick(PLANTS)); }
  else if (h < 0.15) setW(x, z, 0, GRAVEL);
  else if (h < 0.085) setW(x, z, 0, C.cqueim_d);
}
// ======================================================================================
// CASA (13 x 13, um pavimento, telhado de duas águas) — frente em z = 12
// ======================================================================================
function house(v, o) {
  const WM = o.wall, IN = o.inner || C.g_branco, BP = 0.5;
  v.fill(0, 12, 0, 12, 0, 0, o.floor);
  v.fill(9, 11, 1, 5, 0, 0, C.porc_b);
  v.ring(0, 12, 0, 12, 1, 4, WM);
  v.fill(1, 11, 1, 11, 5, 5, C.forro_c);
  // telhado de duas águas (cumeeira em z = 6) com oitões
  const roofY = (z) => 5 + Math.min(z + 1, 13 - z);
  for (let x = -1; x <= 13; x++) for (let z = -1; z <= 13; z++) {
    const y = roofY(z);
    if (o.caved && x >= 3 && x <= 8 && z >= 2 && z <= 10 && hash(x, y, z, 3) < 0.8) continue;
    v.set(x, z, y, z === 6 ? SLATE : z < 6 ? ST(6, 2) : ST(6, 3));
  }
  for (const x of [0, 12]) for (let z = 0; z <= 12; z++) for (let y = 5; y < roofY(z); y++) v.set(x, z, y, WM);
  if (o.caved) { for (let x = 3; x <= 8; x++) for (let z = 2; z <= 10; z++) if (hash(x, 5, z, 4) < 0.7) v.set(x, z, 5, AIR); }
  // paredes internas
  for (let x = 1; x <= 11; x++) for (let y = 1; y <= 4; y++) v.set(x, 6, y, x === 8 || x >= 9 ? C.azulejo : IN);
  for (let z = 1; z <= 5; z++) for (let y = 1; y <= 4; y++) v.set(8, z, y, C.azulejo);
  v.air(4, 4, 6, 6, 1, 2); v.air(10, 10, 6, 6, 1, 2);
  if (rnd() < 0.6) v.door(4, 6, 1, 'x', 'porta_mogno', rnd() < 0.6);
  if (rnd() < 0.6) v.door(10, 6, 1, 'x', 'porta_mogno', rnd() < 0.5);
  // portas e janelas
  v.air(6, 6, 12, 12, 1, 2); if (!o.noDoor) v.door(6, 12, 1, 'x', 'porta_mogno', rnd() < 0.5);
  const win = (fn) => { if (o.boarded) fn(0.15, PLANK); else fn(BP); };
  win((p, id) => { v.winX(2, 3, 12, 2, 3, p, id); v.winX(9, 10, 12, 2, 3, p, id); v.winX(2, 4, 0, 2, 3, p, id); v.winZ(0, 2, 4, 2, 3, p, id); v.winZ(0, 8, 10, 2, 3, p, id); v.winZ(12, 8, 10, 2, 3, p, id); });
  v.glass(10, 0, 3, BP);
  // sala
  const sc = o.sofa || 'cinza';
  v.put(2, 7, 1, 'sofa_e_' + sc, KS); v.put(3, 7, 1, 'sofa_m_' + sc, KS); v.put(4, 7, 1, 'sofa_d_' + sc, KS);
  v.put(3, 9, 1, 'centro_m'); v.put(2, 9, 1, 'tapete2'); v.put(4, 9, 1, 'tapete2');
  v.put(3, 11, 1, 'rack_c', KN); if (rnd() < 0.7) v.put(3, 11, 2, 'tv', KN);
  v.put(1, 7, 1, 'planta'); v.put(5, 7, 1, 'mesa_lateral'); v.put(5, 7, 2, 'abajur_off');
  v.put(3, 7, 3, pick(['quadro1', 'quadro2', 'quadro3']), KS); v.put(1, 11, 1, 'lum_piso_off'); v.put(6, 9, 1, 'poltrona_' + pick(['cinza', 'azul', 'bege']), KW);
  v.put(3, 9, 4, 'plafon_off');
  // cozinha
  v.put(11, 7, 1, 'baixo_b', KW, lootOf('food')); v.put(11, 8, 1, 'pia_b', KW); v.put(11, 9, 1, 'fogao', KW); v.put(11, 10, 1, 'baixo_b', KW, lootOf('house')); v.put(11, 11, 1, 'geladeira', KW, lootOf('food'));
  v.put(11, 7, 3, 'aereo_b', KW); v.put(11, 8, 3, 'aereo_b', KW); v.put(11, 9, 3, 'coifa', KW); v.put(11, 10, 3, 'aereo_b', KW);
  v.put(8, 9, 1, 'mesa_u_c'); v.put(8, 8, 1, 'cadeira_madeira', KS); v.put(8, 10, 1, 'cadeira_madeira', KN); v.put(9, 9, 4, 'plafon_off');
  // quarto
  const bc = o.bed || pick(['b', 'c', 'a', 'v']);
  v.put(3, 1, 1, 'cama_c_' + bc, KS); v.put(3, 2, 1, 'cama_p_' + bc, KS);
  v.put(2, 1, 1, 'criado_c', KS); v.put(4, 1, 1, 'criado_c', KS); v.put(2, 1, 2, 'abajur_off'); v.put(4, 1, 2, 'abajur_off');
  v.put(6, 1, 1, 'guarda_c', KS, lootOf('house')); v.put(3, 4, 1, 'tapete1'); v.put(1, 4, 1, 'estante', KE, lootOf('house'));
  v.put(3, 1, 3, pick(['quadro1', 'quadro2', 'quadro3']), KS); v.put(4, 3, 4, 'plafon_off'); v.put(6, 4, 1, 'cadeira_palha', KW);
  // banheiro
  v.put(11, 2, 1, 'vaso', KW); v.put(11, 4, 1, 'cuba', KW); v.put(11, 4, 2, 'espelho_banheiro', KW); v.put(9, 1, 1, 'chuveiro', KS); v.put(10, 3, 4, 'plafon_off');
  // estado
  mess(v, 1, 11, 1, 11, 1, o.ruin ? 0.45 : 0.18, o.ruin ? 0.1 : 0.04);
  if (o.caved) for (let x = 3; x <= 8; x++) for (let z = 2; z <= 10; z++) if (hash(x, 1, z, 5) < 0.35 && !v.get(x, z, 1)) v.set(x, z, 1, pick([SLAB_COBBLE, SLAB_PLANK, SLATE, COBBLE]));
  // quintal: caminho até a rua
  for (let z = 13; z <= o.path; z++) v.set(6, z, 0, C.cqueim);
}

// ======================================================================================
// SUPERMERCADO (34 x 26) — frente em z = 25
// ======================================================================================
function supermarket(v) {
  const W = 34, D = 26;
  v.fill(0, W - 1, 0, D - 1, 0, 0, C.porc_c);
  v.ring(0, W - 1, 0, D - 1, 1, 6, CWHITE);
  v.fill(1, W - 2, 1, D - 2, 7, 7, C.cqueim); v.ring(0, W - 1, 0, D - 1, 7, 7, CWHITE); v.ring(0, W - 1, 0, D - 1, 8, 8, CWHITE);
  for (let x = 0; x < W; x++) { v.set(x, D - 1, 5, WOOL_R); v.set(x, D - 1, 6, x % 6 === 0 ? WOOL_W : WOOL_R); }
  v.winX(2, W - 3, D - 1, 1, 3, 0.55);
  v.air(15, 18, D - 1, D - 1, 1, 3); v.door(15, D - 1, 1, 'x', 'porta_g', true);
  // forro com plafons apagados
  for (let x = 3; x < W - 2; x += 5) for (let z = 3; z < D - 2; z += 5) v.put(x, z, 6, 'plafon_off');
  // geladeiras no fundo
  for (let x = 2; x <= W - 9; x++) v.put(x, 1, 1, 'geladeira', KS, rnd() < 0.5 ? lootOf('food') : null);
  // gôndolas duplas
  for (const gx of [4, 9, 14, 19, 24]) for (let z = 4; z <= 15; z++) {
    if (z === 10) continue;
    for (const [dx, k] of [[0, KW], [1, KE]]) {
      if (hash(gx + dx, 1, z, 9) < 0.12) { if (rnd() < 0.5) v.set(gx + dx, z, 1, SLAB_PLANK); continue; }
      v.put(gx + dx, z, 1, 'estante', k, rnd() < 0.35 ? lootOf('shop') : null);
      if (hash(gx + dx, 2, z, 9) > 0.25) v.put(gx + dx, z, 2, 'estante', k, rnd() < 0.25 ? lootOf('shop') : null);
    }
  }
  // caixas
  for (const x of [8, 12, 16, 20, 24]) { v.put(x, 19, 1, 'balcao_bar', KE); v.put(x, 20, 1, 'balcao_bar', KE); v.put(x, 19, 2, 'computador', KW); v.put(x + 1, 21, 1, 'banqueta2'); }
  // depósito (fundo direito)
  for (let y = 1; y <= 6; y++) { for (let z = 1; z <= 9; z++) v.set(W - 8, z, y, C.g_cinza); for (let x = W - 8; x <= W - 2; x++) v.set(x, 9, y, C.g_cinza); }
  v.air(W - 8, W - 8, 5, 6, 1, 2); v.door(W - 8, 5, 1, 'z', 'porta_mogno', true);
  for (let x = W - 7; x <= W - 2; x++) for (let z = 1; z <= 8; z++) if (rnd() < 0.45) { v.put(x, z, 1, 'caixote'); if (rnd() < 0.5) v.put(x, z, 2, 'caixote'); }
  v.put(W - 2, 1, 1, 'guarda_c', KS, lootOf('shop')); v.put(W - 3, 1, 1, 'guarda_c', KS, lootOf('ammo'));
  // escritório (frente esquerda)
  for (let y = 1; y <= 6; y++) { for (let z = D - 9; z <= D - 2; z++) v.set(6, z, y, C.g_areia); for (let x = 1; x <= 6; x++) v.set(x, D - 9, y, C.g_areia); }
  v.air(6, 6, D - 6, D - 6, 1, 2); v.door(6, D - 6, 1, 'z', 'porta_mogno', false);
  v.put(3, D - 6, 1, 'mesa_u_n'); v.put(3, D - 6, 2, 'computador', KN); v.put(3, D - 7, 1, 'cadeira_couro', KS);
  v.put(1, D - 8, 1, 'guarda_c', KE, lootOf('office')); v.put(5, D - 8, 1, 'estante', KW, lootOf('shop')); v.put(3, D - 8, 3, 'quadro2', KS); v.put(3, D - 5, 5, 'plafon_off');
  mess(v, 1, W - 2, 1, D - 2, 1, 0.12, 0.05);
  for (let x = 1; x < W - 1; x++) for (let z = 17; z < D - 1; z++) if (!v.get(x, z, 1) && rnd() < 0.04) v.put(x, z, 1, 'caixote');
}

// ======================================================================================
// PRÉDIO DE APARTAMENTOS (23 x 26, 5 andares) — frente em z = 25
// ======================================================================================
function aptUnit(v, x0, mirror, b, state) {        // interior 7 x 24: ax 0..6, az 0..23 -> x = x0+ax (ou espelhado), z = 1+az
  const X = (a) => (mirror ? x0 + 6 - a : x0 + a), Zz = (a) => 1 + a, R = (k) => (mirror ? [0, 3, 2, 1][k] : k);
  const p = (a, az, dy, k, rot = 0, loot) => v.put(X(a), Zz(az), b + dy, k, R(rot), loot);
  const s = (a, az, dy, id) => v.set(X(a), Zz(az), b + dy, id);
  const fl = pick([C.vin_o, C.vin_c, C.piso_t, C.vin_n]), IN = pick([C.g_branco, C.g_areia, C.g_sage, C.g_cinza]);
  for (let a = 0; a <= 6; a++) for (let az = 0; az <= 23; az++) s(a, az, 0, fl);
  for (let a = 4; a <= 6; a++) for (let az = 7; az <= 10; az++) s(a, az, 0, C.porc_b);
  for (let dy = 1; dy <= 3; dy++) { for (let a = 0; a <= 6; a++) { s(a, 6, dy, IN); s(a, 11, dy, IN); } for (let az = 7; az <= 10; az++) s(3, az, dy, C.azulejo); }
  for (const [a, az] of [[1, 6], [1, 11]]) { s(a, az, 1, AIR); s(a, az, 2, AIR); if (rnd() < 0.5) v.door(X(a), Zz(az), b + 1, 'x', 'porta_mogno', rnd() < 0.6); }
  s(3, 8, 1, AIR); s(3, 8, 2, AIR);
  // quarto
  const bc = pick(['b', 'c', 'a', 'v', 't']);
  p(1, 0, 1, 'cama_c_' + bc, KS); p(1, 1, 1, 'cama_p_' + bc, KS); p(0, 0, 1, 'criado_b', KS); p(2, 0, 1, 'criado_b', KS); p(0, 0, 2, 'abajur_off'); p(2, 0, 2, 'abajur_off');
  p(5, 0, 1, pick(['guarda_c', 'guarda_b', 'guarda_e']), KS, lootOf('house')); p(1, 3, 1, 'tapete1'); p(6, 3, 1, 'estante', KW, lootOf('house')); p(3, 3, 3, 'plafon_off');
  // banheiro
  p(6, 8, 1, 'vaso', KW); p(6, 10, 1, 'cuba', KW); p(6, 10, 2, 'espelho_banheiro', KW); p(4, 7, 1, 'chuveiro', KS); p(5, 9, 3, 'plafon_off');
  // cozinha
  const cab = pick(['b', 'c', 'g']);
  p(6, 12, 1, 'baixo_' + cab, KW, lootOf('food')); p(6, 13, 1, 'pia_' + cab, KW); p(6, 14, 1, 'fogao', KW); p(6, 15, 1, 'baixo_' + cab, KW, lootOf('house')); p(6, 16, 1, 'geladeira', KW, lootOf('food'));
  p(6, 12, 3, 'aereo_' + cab, KW); p(6, 13, 3, 'aereo_' + cab, KW); p(6, 14, 3, 'coifa', KW); p(6, 15, 3, 'aereo_' + cab, KW);
  p(3, 14, 1, 'mesa_u_' + pick(['c', 'b', 'n'])); p(2, 14, 1, 'cadeira_' + pick(['madeira', 'branca', 'cinza']), KE); p(4, 14, 1, 'cadeira_madeira', KW); p(3, 14, 3, 'plafon_off');
  // sala
  const sc = pick(['cinza', 'bege', 'preto', 'verde', 'boucle']);
  p(0, 18, 1, 'sofa_e_' + sc, KE); p(0, 19, 1, 'sofa_m_' + sc, KE); p(0, 20, 1, 'sofa_d_' + sc, KE);
  p(2, 19, 1, 'centro_c'); p(2, 18, 1, 'tapete2'); p(2, 20, 1, 'tapete2');
  p(6, 19, 1, 'rack_n', KW); if (rnd() < 0.7) p(6, 19, 2, 'tv', KW);
  p(3, 22, 1, 'poltrona_' + pick(['cinza', 'azul', 'cognac']), KN); p(6, 23, 1, 'planta'); p(0, 23, 1, 'lum_piso_off'); p(0, 19, 3, pick(['quadro1', 'quadro2', 'quadro3']), KE); p(3, 20, 3, 'plafon_off');
  if (state > 0) mess(v, Math.min(X(0), X(6)), Math.max(X(0), X(6)), 1, 24, b + 1, state === 1 ? 0.25 : 0.55, state === 1 ? 0.05 : 0.13);
}
function apartments(v) {
  const W = 23, D = 26, NF = 5, FH = 4, TOP = NF * FH;
  const wrap = view(v.X(0), v.Z(0));
  for (let f = 0; f <= NF; f++) {
    const y = f * FH;
    v.fill(0, W - 1, 0, D - 1, y, y, f === NF ? C.cqueim : C.conc_pol);
    if (f > 0) v.ring(0, W - 1, 0, D - 1, y, y, CWHITE);
  }
  v.ring(0, W - 1, 0, D - 1, TOP + 1, TOP + 1, CWHITE);
  for (let f = 0; f < NF; f++) {
    const b = f * FH;
    v.ring(0, W - 1, 0, D - 1, b + 1, b + 3, C.tijolo_r);
    // paredes internas: apartamentos | núcleo | apartamentos
    for (let z = 1; z < D - 1; z++) for (let y = b + 1; y <= b + 3; y++) { v.set(8, z, y, C.g_cinza); v.set(14, z, y, C.g_cinza); }
    for (let x = 9; x <= 13; x++) for (let y = b + 1; y <= b + 3; y++) { v.set(x, 9, y, C.g_cinza); if (f > 0) v.set(x, 13, y, C.g_cinza); }
    v.air(11, 11, 9, 9, b + 1, b + 2); v.door(11, 9, b + 1, 'x', 'porta_mogno', true);
    for (const x of [8, 14]) { v.air(x, x, 11, 11, b + 1, b + 2); if (rnd() < 0.75) v.door(x, 11, b + 1, 'z', 'porta_mogno', rnd() < 0.5); }
    if (f > 0) { v.air(11, 11, 13, 13, b + 1, b + 2); v.door(11, 13, b + 1, 'x', 'porta_mogno', rnd() < 0.5); }
    // janelas
    const p = 0.5;
    for (const [a0, a1] of [[2, 3], [5, 6], [16, 17], [19, 20]]) v.winX(a0, a1, D - 1, b + 2, b + 3, p);
    if (f > 0) v.winX(10, 12, D - 1, b + 2, b + 3, p);
    for (const [a0, a1] of [[2, 4], [17, 19]]) v.winX(a0, a1, 0, b + 2, b + 3, p);
    v.glass(11, 0, b + 2, p);
    for (const x of [0, W - 1]) { v.winZ(x, 3, 4, b + 2, b + 3, p); v.glass(x, 9, b + 3, p); v.winZ(x, 15, 16, b + 2, b + 3, p); v.winZ(x, 20, 22, b + 2, b + 3, p); }
    // escada em zigue-zague (lanços de 3 degraus + patamar na laje)
    if (f < NF - 1) {
      if (f % 2 === 0) { v.set(10, 6, b + 1, ST(2, 3)); v.set(10, 5, b + 2, ST(2, 3)); v.set(10, 4, b + 3, ST(2, 3)); v.air(10, 10, 4, 6, b + 4, b + 4); }
      else { v.set(12, 4, b + 1, ST(2, 2)); v.set(12, 5, b + 2, ST(2, 2)); v.set(12, 6, b + 3, ST(2, 2)); v.air(12, 12, 4, 6, b + 4, b + 4); }
    }
    v.put(11, 2, b + 3, 'plafon_off'); v.put(11, 11, b + 3, 'plafon_off');
    // apartamentos
    for (const [x0, mir] of [[1, true], [15, false]]) {
      const r = rnd(), state = f === NF - 1 && x0 === 15 ? 2 : r < 0.3 ? 0 : r < 0.8 ? 1 : 2;
      aptUnit(wrap, x0, mir, b, state);
    }
    // sala da frente do núcleo
    if (f === 0) {
      v.air(10, 12, D - 1, D - 1, 1, 3); v.door(10, D - 1, 1, 'x', 'porta_g', true); v.winX(9, 9, D - 1, 1, 3, 0.5); v.winX(12, 13, D - 1, 1, 3, 0.5);
      for (let z = 15; z <= 19; z++) v.put(9, z, 1, 'gaveta_b', KE, rnd() < 0.3 ? lootOf('house') : null);
      v.put(13, 16, 1, 'banco', KW); v.put(13, 20, 1, 'balcao_bar', KW); v.put(9, 23, 1, 'planta'); v.put(13, 23, 1, 'planta'); v.put(11, 21, 1, 'tapete1'); v.put(11, 17, 3, 'plafon_off'); v.put(11, 22, 3, 'plafon_off');
      mess(v, 9, 13, 10, 24, 1, 0.2, 0.06);
    } else if (f === 1) { for (let z = 15; z <= 20; z++) v.put(9, z, b + 1, 'lavadora', KE); v.put(13, 15, b + 1, 'cuba', KW); v.put(11, 19, b + 3, 'plafon_off'); mess(v, 9, 13, 14, 24, b + 1, 0.25, 0.08); }
    else if (f === 2) { for (let x = 9; x <= 13; x++) for (let z = 15; z <= 23; z++) if (rnd() < 0.35) v.put(x, z, b + 1, 'caixote'); v.put(13, 23, b + 1, 'guarda_c', KW, lootOf('ammo')); }
    else if (f === 3) { v.put(9, 17, b + 1, 'sofa_e_preto', KE); v.put(9, 18, b + 1, 'sofa_m_preto', KE); v.put(9, 19, b + 1, 'sofa_d_preto', KE); v.put(13, 18, b + 1, 'rack_c', KW); v.put(13, 18, b + 2, 'tv', KW); v.put(11, 22, b + 1, 'mesa_u_b'); mess(v, 9, 13, 14, 24, b + 1, 0.3, 0.06); }
    else { for (let x = 9; x <= 13; x++) for (let z = 14; z <= 24; z++) if (rnd() < 0.2) v.set(x, z, b + 1, pick([SLAB_COBBLE, BRICK, SLAB_SBRICK])); }
  }
  // último andar do lado direito desabado
  for (let x = 14; x <= W - 1; x++) for (let z = 10; z <= D - 1; z++) {
    const h = hash(x, 9, z, 11), edge = (x - 14) / 9 + (z - 10) / 15;
    if (h < 0.25 + edge * 0.6) { v.set(x, z, TOP, AIR); if (x === W - 1 || z === D - 1 || x === 14) v.set(x, z, TOP + 1, AIR); }
    if ((x === W - 1 || z === D - 1) && h < edge * 0.7) for (let y = TOP - 2; y <= TOP - 1; y++) if (hash(x, y, z, 12) < 0.6) v.set(x, z, y, AIR);
    if (h < 0.18 && !v.get(x, z, TOP - 3)) v.set(x, z, TOP - 3, pick([BRICK, COBBLE, SLAB_COBBLE, C.tijolo_r]));
  }
  // caixa d'água e antena no telhado
  v.fill(3, 6, 3, 6, TOP + 1, TOP + 3, CWHITE); for (let y = TOP + 1; y <= TOP + 6; y++) v.set(10, 4, y, IRON);
}

// ======================================================================================
// LANCHONETE (22 x 16) — frente em z = 15
// ======================================================================================
function diner(v) {
  const W = 22, D = 16;
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) v.set(x, z, 0, (x + z) % 2 ? C.porc_b : C.porc_g);
  v.ring(0, W - 1, 0, D - 1, 1, 4, C.tijolo_b);
  v.fill(1, W - 2, 1, D - 2, 5, 5, C.forro_c); v.ring(0, W - 1, 0, D - 1, 5, 5, WOOL_R); v.ring(0, W - 1, 0, D - 1, 6, 6, WOOL_R);
  for (let x = 0; x < W; x++) v.set(x, D - 1, 4, x % 2 ? WOOL_W : WOOL_R);
  v.winX(1, W - 2, D - 1, 1, 3, 0.55); v.air(11, 11, D - 1, D - 1, 1, 2); v.door(11, D - 1, 1, 'x', 'porta_mogno', true);
  for (const x of [0, W - 1]) v.winZ(x, 9, 13, 2, 3, 0.5);
  // balcão + banquetas
  for (let x = 3; x <= 14; x++) v.put(x, 7, 1, 'balcao_bar', KS);
  v.put(5, 7, 2, 'cafeteira', KS); v.put(8, 7, 2, 'canecas'); v.put(12, 7, 2, 'canecas'); v.put(14, 7, 2, 'computador', KS);
  for (let x = 3; x <= 13; x += 2) v.put(x, 8, 1, 'banqueta2');
  for (const x of [5, 9, 13]) v.put(x, 8, 3, 'pendente_off');
  // cozinha
  v.put(2, 1, 1, 'geladeira', KS, lootOf('food')); v.put(3, 1, 1, 'baixo_g', KS, lootOf('food')); v.put(4, 1, 1, 'pia_g', KS); v.put(5, 1, 1, 'fogao', KS); v.put(6, 1, 1, 'fogao', KS);
  v.put(7, 1, 1, 'baixo_g', KS); v.put(8, 1, 1, 'baixo_g', KS, lootOf('food')); v.put(5, 1, 3, 'coifa', KS); v.put(6, 1, 3, 'coifa', KS);
  for (const x of [3, 4, 7, 8]) v.put(x, 1, 3, 'aereo_g', KS);
  for (let x = 10; x <= 12; x++) v.put(x, 1, 1, 'estante', KS, lootOf('food'));
  v.put(10, 1, 3, 'prat_garrafas', KS); v.put(5, 4, 4, 'plafon_off');
  // banheiro
  for (let z = 1; z <= 6; z++) for (let y = 1; y <= 4; y++) v.set(16, z, y, C.azulejo);
  for (let x = 16; x <= W - 2; x++) for (let y = 1; y <= 4; y++) v.set(x, 6, y, C.azulejo);
  v.air(16, 16, 4, 4, 1, 2); v.door(16, 4, 1, 'z', 'porta_mogno', true);
  v.put(20, 2, 1, 'vaso', KW); v.put(20, 4, 1, 'cuba', KW); v.put(20, 4, 2, 'espelho_banheiro', KW);
  // cabines junto às janelas
  for (const x of [2, 5, 8, 14, 17, 20]) { v.put(x, 12, 1, 'sofaP_m', KS); v.put(x, 13, 1, 'mesa_u_b'); v.put(x, 14, 1, 'sofaP_m', KN); if (rnd() < 0.5) v.put(x, 13, 2, 'canecas'); }
  v.put(7, 10, 1, 'mesa_u_b'); v.put(6, 10, 1, 'cadeira_branca', KE); v.put(15, 10, 1, 'mesa_u_b'); v.put(16, 10, 1, 'cadeira_branca', KW);
  v.put(20, 9, 1, 'caixa_som', KW); v.put(1, 9, 1, 'planta');
  for (const x of [4, 10, 17]) v.put(x, 12, 4, 'plafon_off');
  mess(v, 1, W - 2, 8, D - 2, 1, 0.22, 0.05); mess(v, 1, 15, 1, 6, 1, 0.1, 0.04);
}

// ======================================================================================
// OFICINA MECÂNICA (22 x 18) — frente em z = 17
// ======================================================================================
function garage(v) {
  const W = 22, D = 18;
  v.fill(0, W - 1, 0, D - 1, 0, 0, C.conc_esc);
  v.ring(0, W - 1, 0, D - 1, 1, 5, C.tijolo_g);
  v.fill(0, W - 1, 0, D - 1, 6, 6, C.canelado_n);
  v.air(2, 7, D - 1, D - 1, 1, 4); v.air(11, 16, D - 1, D - 1, 1, 4);
  for (const x of [0, W - 1]) v.winZ(x, 4, 7, 2, 3, 0.6);
  car(v.X(3), v.Z(6), 'z', WOOL_W, false); for (const [x, z] of [[2, 5], [6, 5], [2, 11], [6, 11]]) v.set(x, z, 1, IRON);
  car(v.X(12), v.Z(9), 'z', WOOL_R, true);
  for (let x = 1; x <= 8; x++) v.set(x, 1, 1, 18);
  for (let x = 9; x <= 12; x++) v.put(x, 1, 1, 'estante', KS, lootOf('garage'));
  for (const [x, z] of [[18, 14], [19, 14], [18, 15]]) { v.set(x, z, 1, CGRAF); if (rnd() < 0.6) v.set(x, z, 2, CGRAF); }
  // escritório
  for (let x = 15; x <= W - 2; x++) for (let y = 1; y <= 5; y++) v.set(x, 7, y, C.g_cinza);
  for (let z = 1; z <= 7; z++) for (let y = 1; y <= 5; y++) v.set(15, z, y, C.g_cinza);
  v.air(17, 17, 7, 7, 1, 2); v.door(17, 7, 1, 'x', 'porta_mogno', true); v.winX(19, 20, 7, 2, 3, 0.6);
  v.put(18, 3, 1, 'mesa_u_n'); v.put(18, 3, 2, 'computador', KN); v.put(18, 2, 1, 'cadeira_couro', KS); v.put(20, 1, 1, 'guarda_c', KS, lootOf('garage')); v.put(16, 1, 1, 'estante', KS, lootOf('ammo'));
  for (let x = 2; x < W - 2; x += 6) v.put(x, 9, 5, 'spot_off');
  mess(v, 1, 14, 1, D - 2, 1, 0.1, 0.06);
}

// ======================================================================================
// DELEGACIA (27 x 24) — frente em z = 23
// ======================================================================================
function police(v) {
  const W = 27, D = 24;
  v.fill(0, W - 1, 0, D - 1, 0, 0, C.porc_g);
  v.ring(0, W - 1, 0, D - 1, 1, 5, CWHITE);
  for (let x = 0; x < W; x++) for (const z of [0, D - 1]) v.set(x, z, 4, C.g_petro);
  for (let z = 0; z < D; z++) for (const x of [0, W - 1]) v.set(x, z, 4, C.g_petro);
  v.fill(1, W - 2, 1, D - 2, 6, 6, C.cqueim); v.ring(0, W - 1, 0, D - 1, 6, 6, CWHITE); v.ring(0, W - 1, 0, D - 1, 7, 7, CWHITE);
  v.winX(2, 10, D - 1, 2, 3, 0.4); v.winX(17, 24, D - 1, 2, 3, 0.4);
  v.air(13, 14, D - 1, D - 1, 1, 3); v.door(13, D - 1, 1, 'x', 'porta_g', true);
  for (const x of [0, W - 1]) { v.winZ(x, 16, 20, 2, 3, 0.4); v.winZ(x, 3, 5, 3, 3, 0.2); }
  // parede do fundo dos ambientes
  for (let x = 1; x <= W - 2; x++) for (let y = 1; y <= 5; y++) v.set(x, 11, y, C.g_branco);
  for (const x of [12, 19]) for (let z = 1; z <= 10; z++) for (let y = 1; y <= 5; y++) v.set(x, z, y, C.g_branco);
  // celas
  for (const x of [4, 8]) for (let z = 1; z <= 7; z++) for (let y = 1; y <= 5; y++) v.set(x, z, y, C.g_cinza);
  for (let x = 1; x <= 11; x++) if (x !== 4 && x !== 8) for (let y = 1; y <= 3; y++) v.set(x, 8, y, x % 2 ? IRON : AIR);
  for (let x = 1; x <= 11; x++) v.set(x, 8, 4, IRON);
  v.set(10, 8, 1, IRON); v.set(10, 8, 2, IRON); v.set(10, 8, 3, IRON);                  // a cela C ficou trancada
  for (const cx of [1, 5, 9]) { v.put(cx, 1, 1, 'cama_c_c', KS); v.put(cx, 2, 1, 'cama_p_c', KS); v.put(cx + 2, 1, 1, 'vaso', KS); v.put(cx + 1, 4, 4, 'plafon_off'); }
  v.air(6, 6, 11, 11, 1, 2); v.door(6, 11, 1, 'x', 'porta_mogno', true);
  v.put(6, 9, 4, 'plafon_off');
  // sala do delegado
  v.air(15, 15, 11, 11, 1, 2); v.door(15, 11, 1, 'x', 'porta_mogno', rnd() < 0.5);
  v.put(15, 5, 1, 'mesa_u_n'); v.put(15, 5, 2, 'computador', KN); v.put(15, 4, 1, 'cadeira_couro', KS); v.put(14, 7, 1, 'cadeira_cinza', KN); v.put(16, 7, 1, 'cadeira_cinza', KN);
  v.put(13, 1, 1, 'estante', KS, lootOf('house')); v.put(14, 1, 1, 'estante', KS); v.put(18, 1, 1, 'guarda_c', KS, lootOf('office'));
  v.put(16, 1, 3, 'quadro1', KS); v.put(18, 9, 1, 'planta'); v.put(15, 6, 4, 'plafon_off');
  // ARSENAL
  v.air(22, 22, 11, 11, 1, 2); v.door(22, 11, 1, 'x', 'porta_mogno', false);
  for (let x = 20; x <= 25; x++) v.put(x, 1, 1, x % 2 ? 'guarda_e' : 'guarda_c', KS, lootOf(x === 20 || x === 23 ? 'armory' : 'ammo'));
  for (let z = 3; z <= 8; z++) v.put(25, z, 1, 'baixo_g', KW, lootOf('ammo'));
  for (let z = 6; z <= 9; z++) if (rnd() < 0.7) v.put(20, z, 1, 'caixote');
  v.put(22, 5, 4, 'plafon_off');
  // equipe (atrás do balcão)
  for (const x of [5, 10, 17, 22]) { v.put(x, 13, 1, 'mesa_u_c'); v.put(x, 13, 2, 'computador', KN); v.put(x, 12, 1, 'cadeira_cinza', KS); }
  // recepção
  for (let x = 6; x <= 20; x++) v.put(x, 15, 1, 'balcao_bar', KS);
  v.put(10, 15, 2, 'computador', KS); v.put(16, 15, 2, 'canecas');
  for (let x = 2; x <= 9; x++) v.put(x, 20, 1, 'cadeira_cinza', KN);
  for (let x = 17; x <= 24; x++) v.put(x, 20, 1, 'cadeira_cinza', KN);
  v.put(1, 22, 1, 'planta'); v.put(W - 2, 22, 1, 'planta'); v.put(13, 16, 3, 'quadro3', KS);
  for (let x = 4; x < W - 2; x += 6) { v.put(x, 18, 5, 'plafon_off'); v.put(x, 13, 5, 'plafon_off'); }
  mess(v, 1, W - 2, 12, D - 2, 1, 0.2, 0.05); mess(v, 13, 18, 1, 10, 1, 0.15, 0.04);
  // mastro com bandeira
  for (let y = 1; y <= 8; y++) v.set(1, D + 1, y, IRON); v.set(2, D + 1, 7, WOOL_W); v.set(3, D + 1, 7, C.g_petro); v.set(2, D + 1, 6, C.g_petro); v.set(3, D + 1, 6, WOOL_W);
}

// ======================================================================================
// POSTO DE GASOLINA (56 x 32) — frente em z = 31
// ======================================================================================
function gasStation(v) {
  v.fill(0, 55, 4, 31, 0, 0, C.conc_pol);
  // loja de conveniência (x 2..16, z 10..24)
  const x0 = 2, x1 = 16, z0 = 10, z1 = 24;
  v.fill(x0, x1, z0, z1, 0, 0, C.porc_b);
  v.ring(x0, x1, z0, z1, 1, 4, C.tijolo_b);
  v.fill(x0 + 1, x1 - 1, z0 + 1, z1 - 1, 5, 5, C.forro_c); v.ring(x0, x1, z0, z1, 5, 5, WOOL_R); v.ring(x0, x1, z0, z1, 6, 6, WOOL_W);
  v.winX(x0 + 1, x1 - 1, z1, 1, 3, 0.55); v.air(9, 10, z1, z1, 1, 3); v.door(9, z1, 1, 'x', 'porta_g', true);
  v.winZ(x1, 18, 22, 2, 3, 0.5);
  for (let z = z1 - 6; z <= z1 - 3; z++) v.put(5, z, 1, 'balcao_bar', KE);
  v.put(5, z1 - 5, 2, 'computador', KE);
  for (let z = z1 - 6; z <= z1 - 3; z++) v.put(x0 + 1, z, 2, 'prat_garrafas', KE);
  for (const gx of [8, 12]) for (let z = z0 + 3; z <= z0 + 8; z++) { v.put(gx, z, 1, 'estante', KW, rnd() < 0.3 ? lootOf('shop') : null); v.put(gx + 1, z, 1, 'estante', KE, rnd() < 0.3 ? lootOf('shop') : null); }
  for (let x = 7; x <= x1 - 1; x++) v.put(x, z0 + 1, 1, 'geladeira', KS, rnd() < 0.45 ? lootOf('food') : null);
  for (let z = z0 + 1; z <= z0 + 4; z++) for (let y = 1; y <= 4; y++) v.set(6, z, y, C.azulejo);
  for (let x = x0 + 1; x <= 6; x++) for (let y = 1; y <= 4; y++) v.set(x, z0 + 5, y, C.azulejo);
  v.air(4, 4, z0 + 5, z0 + 5, 1, 2); v.door(4, z0 + 5, 1, 'x', 'porta_mogno', true);
  v.put(x0 + 1, z0 + 2, 1, 'vaso', KE); v.put(5, z0 + 1, 1, 'cuba', KS);
  for (let x = 5; x < x1; x += 5) for (let z = z0 + 3; z < z1; z += 5) v.put(x, z, 4, 'plafon_off');
  mess(v, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 1, 0.2, 0.06);
  // cobertura das bombas
  for (const [x, z] of [[20, 12], [20, 26], [42, 12], [42, 26]]) for (let y = 1; y <= 5; y++) v.set(x, z, y, CWHITE);
  v.fill(18, 44, 10, 28, 6, 6, CWHITE);
  for (let x = 18; x <= 44; x++) for (const z of [10, 28]) { v.set(x, z, 7, WOOL_R); }
  for (let z = 10; z <= 28; z++) for (const x of [18, 44]) { v.set(x, z, 7, WOOL_R); }
  for (let x = 22; x <= 40; x += 6) for (let z = 13; z <= 25; z += 6) v.put(x, z, 5, 'spot_off');
  for (let x = 30; x <= 36; x++) if (hash(x, 6, 14, 13) < 0.6) { v.set(x, 14, 6, AIR); v.set(x, 15, 6, hash(x, 6, 15) < 0.5 ? AIR : CWHITE); }
  // ilhas e bombas
  for (const ix of [27, 35]) {
    for (let z = 15; z <= 23; z++) v.set(ix, z, 1, SLAB_SBRICK);
    for (const pz of [17, 21]) {
      if (ix === 35 && pz === 21) { v.set(ix, pz, 1, C.cqueim_d); v.set(ix + 1, pz, 1, WOOL_R); v.set(ix + 2, pz, 1, SLAB_COBBLE); continue; }
      v.set(ix, pz, 1, CGRAF); v.set(ix, pz, 2, WOOL_R); v.set(ix, pz, 3, WOOL_W);
    }
  }
  car(v.X(29), v.Z(16), 'z', C.g_petro, false);
  car(v.X(21), v.Z(4), 'x', WOOL_R, true);
  // totem do posto
  for (let y = 1; y <= 9; y++) v.set(50, 29, y, CGRAF);
  for (let x = 49; x <= 51; x++) for (let y = 7; y <= 10; y++) v.set(x, 29, y, y === 10 ? WOOL_W : y === 7 ? WOOL_Y : WOOL_R);
  // caçamba e pneus no fundo
  v.fill(40, 43, 1, 2, 1, 2, C.g_sage); v.fill(41, 42, 1, 2, 2, 2, AIR); v.set(41, 1, 1, SLAB_COBBLE);
  for (const [x, z] of [[47, 2], [48, 2], [47, 3]]) { v.set(x, z, 1, CGRAF); if (rnd() < 0.5) v.set(x, z, 2, CGRAF); }
  for (const [x, z] of [[33, 2], [34, 2], [36, 3]]) v.put(x, z, 1, 'caixote');
}

// ======================================================================================
// IGREJA (24 x 29) — frente em z = 28
// ======================================================================================
function church(v) {
  const W = 24, D = 29;
  v.fill(0, W - 1, 0, D - 1, 0, 0, C.travertino);
  v.fill(11, 12, 1, D - 1, 0, 0, CARPET);
  v.ring(0, W - 1, 0, D - 1, 1, 8, SBRICK);
  const roofY = (x) => 9 + Math.min(x + 1, W - x);
  for (let x = -1; x <= W; x++) for (let z = -1; z <= D; z++) {
    if (x >= 15 && x <= 22 && z >= 8 && z <= 15 && hash(x, 1, z, 21) < 0.75) continue;  // pedaço do telhado caiu
    v.set(x, z, roofY(x), x < W / 2 ? ST(6, 0) : ST(6, 1));
  }
  for (const z of [0, D - 1]) for (let x = 0; x < W; x++) for (let y = 9; y < roofY(x); y++) v.set(x, z, y, SBRICK);
  // vitrais
  for (const x of [0, W - 1]) for (const z of [3, 8, 13, 18, 23]) v.winZ(x, z, z + 1, 2, 6, 0.3, VITRAL);
  v.winX(3, 5, D - 1, 3, 6, 0.3, VITRAL); v.winX(18, 20, D - 1, 3, 6, 0.3, VITRAL);
  for (let x = 10; x <= 13; x++) for (let y = 10; y <= 14; y++) if (Math.hypot(x - 11.5, y - 12) < 2.3) v.set(x, 0, y, VITRAL);
  // torre com sino (frente, centro)
  for (let y = 1; y <= 25; y++) for (let x = 10; x <= 13; x++) for (let z = 25; z <= 28; z++) {
    const edge = x === 10 || x === 13 || z === 25 || z === 28;
    v.set(x, z, y, edge ? SBRICK : AIR);
  }
  v.air(11, 12, 25, 25, 1, 4); v.air(10, 10, 26, 27, 1, 3); v.air(13, 13, 26, 27, 1, 3);
  v.air(11, 12, 28, 28, 1, 3); v.door(11, 28, 1, 'x', 'porta_c', true);
  v.winX(11, 12, 28, 6, 8, 0.2, VITRAL);
  for (const [x0, x1, z0, z1] of [[11, 12, 25, 25], [11, 12, 28, 28], [10, 10, 26, 27], [13, 13, 26, 27]]) v.air(x0, x1, z0, z1, 21, 23);
  v.fill(11, 12, 26, 27, 24, 24, GOLD); v.fill(11, 12, 26, 27, 25, 25, SBRICK);
  v.fill(10, 13, 25, 28, 26, 26, SLATE); v.fill(11, 12, 26, 27, 27, 27, SLATE);
  for (let y = 28; y <= 31; y++) v.set(11, 26, y, MOGNO); v.set(10, 26, 30, MOGNO); v.set(12, 26, 30, MOGNO);
  for (let y = 9; y <= 20; y += 4) v.fill(11, 12, 26, 27, y, y, PLANK);
  // nave: bancos virados para o altar
  for (let z = 7; z <= 22; z += 2) for (const [x0, x1] of [[2, 9], [14, 21]]) for (let x = x0; x <= x1; x++) if (hash(x, 1, z, 22) > 0.12) v.put(x, z, 1, 'banco', KN);
  // presbitério e altar
  v.fill(2, W - 3, 1, 4, 1, 1, C.travertino); v.set(11, 5, 1, ST(3, 3)); v.set(12, 5, 1, ST(3, 3));
  v.fill(10, 13, 2, 2, 2, 2, MARBLE);
  v.put(10, 2, 3, 'lanterna_c_off'); v.put(13, 2, 3, 'lanterna_c_off');
  for (let y = 4; y <= 8; y++) v.set(11, 1, y, MOGNO); v.set(10, 1, 7, MOGNO); v.set(12, 1, 7, MOGNO);
  v.put(2, 2, 2, 'estante', KE, lootOf('house')); v.put(W - 2, 10, 1, 'guarda_c', KW, lootOf('house'));
  for (const z of [7, 13, 19]) v.put(11, z, 8, 'pendente_off');
  for (const z of [6, 12, 18]) { v.put(1, z, 1, 'vaso_decor'); v.put(W - 2, z, 1, 'vaso_decor'); }
  mess(v, 1, W - 2, 6, 24, 1, 0.1, 0.03);
  for (let x = 15; x <= 22; x++) for (let z = 8; z <= 15; z++) if (hash(x, 2, z, 23) < 0.4) v.set(x, z, 1, pick([SLATE, SLAB_COBBLE, SBRICK, ST(6, 0)]));
}

// ======================================================================================
// HOSPITAL (41 x 29, 2 andares) — frente em z = 28
// ======================================================================================
function hospital(v) {
  const W = 41, D = 29, FH = 5, TOP = 2 * FH;
  for (let f = 0; f <= 2; f++) v.fill(0, W - 1, 0, D - 1, f * FH, f * FH, f === 2 ? C.cqueim : C.terrazzo);
  v.ring(0, W - 1, 0, D - 1, 1, TOP - 1, CWHITE); v.ring(0, W - 1, 0, D - 1, FH, FH, C.g_sage); v.ring(0, W - 1, 0, D - 1, TOP, TOP + 1, CWHITE);
  // cruz vermelha na fachada
  for (const [x, y] of [[20, 6], [19, 7], [20, 7], [21, 7], [20, 8], [20, 9], [19, 8], [21, 8]]) v.set(x, D - 1, y + 1, WOOL_R);
  // entrada com marquise
  v.air(19, 21, D - 1, D - 1, 1, 3); v.door(19, D - 1, 1, 'x', 'porta_g', true);
  v.fill(16, 24, D, D + 2, 4, 4, CWHITE); for (const x of [16, 24]) for (let y = 1; y <= 3; y++) v.set(x, D + 2, y, CWHITE);
  for (const f of [0, 1]) {
    const b = f * FH, p = 0.45;
    for (const [a0, a1] of [[3, 7], [11, 15], [25, 29], [33, 37]]) v.winX(a0, a1, D - 1, b + 2, b + 3, p);
    for (let x = 3; x < W - 2; x += 5) v.winX(x, x + 1, 0, b + 2, b + 3, p);
    for (const x of [0, W - 1]) for (let z = 3; z < D - 2; z += 5) v.winZ(x, z, z + 1, b + 2, b + 3, p);
    // corredor e salas do fundo
    for (let x = 1; x <= W - 2; x++) for (let y = b + 1; y <= b + 4; y++) v.set(x, 15, y, C.g_branco);
    for (const x of f === 0 ? [8, 16, 31] : [10, 20, 30]) for (let z = 1; z <= 14; z++) for (let y = b + 1; y <= b + 4; y++) v.set(x, z, y, C.g_branco);
    for (const x of f === 0 ? [4, 12, 23, 35] : [5, 15, 25, 35]) { v.air(x, x, 15, 15, b + 1, b + 2); if (rnd() < 0.6) v.door(x, 15, b + 1, 'x', 'porta_mogno', rnd() < 0.6); }
    for (let x = 3; x < W - 2; x += 6) v.put(x, 17, b + 4, 'plafon_off');
  }
  // TÉRREO — consultórios
  for (const cx of [1, 9]) {
    v.put(cx + 3, 5, 1, 'mesa_u_b'); v.put(cx + 3, 5, 2, 'computador', KN); v.put(cx + 3, 4, 1, 'cadeira_couro', KS); v.put(cx + 3, 6, 1, 'cadeira_branca', KN);
    v.put(cx, 11, 1, 'cama_c_b', KE); v.put(cx + 1, 11, 1, 'cama_p_b', KE); v.put(cx + 5, 1, 1, 'cuba', KS); v.put(cx + 6, 1, 1, 'guarda_b', KS, lootOf('med'));
    v.put(cx + 3, 1, 3, 'quadro2', KS); v.put(cx + 3, 8, 4, 'plafon_off');
  }
  // enfermaria
  for (let x = 17; x <= 29; x += 4) {
    v.put(x, 1, 1, 'cama_c_b', KS); v.put(x, 2, 1, 'cama_p_b', KS); v.put(x + 1, 1, 1, 'criado_b', KS); v.put(x + 1, 1, 2, 'computador', KS); v.put(x + 2, 1, 1, 'cortina', KS); v.put(x + 2, 2, 1, 'cortina', KS);
    v.put(x, 14, 1, 'cama_c_b', KN); v.put(x, 13, 1, 'cama_p_b', KN); v.put(x + 2, 14, 1, 'cortina', KN);
  }
  for (let x = 19; x <= 29; x += 5) v.put(x, 7, 4, 'plafon_off');
  // farmácia
  for (let z = 1; z <= 9; z++) v.put(39, z, 1, 'estante', KW, rnd() < 0.5 ? lootOf('med') : null);
  for (let x = 32; x <= 38; x++) v.put(x, 1, 1, 'estante', KS, rnd() < 0.4 ? lootOf('med') : null);
  for (let x = 33; x <= 38; x++) v.put(x, 11, 1, 'balcao_bar', KS); v.put(35, 11, 2, 'computador', KS); v.put(35, 6, 4, 'plafon_off');
  // recepção e espera
  for (let x = 8; x <= 13; x++) v.put(x, 22, 1, 'balcao_bar', KS); v.put(10, 22, 2, 'computador', KS); v.put(10, 21, 1, 'cadeira_cinza', KS);
  for (let x = 24; x <= 36; x++) { v.put(x, 23, 1, 'cadeira_branca', KS); v.put(x, 24, 1, 'cadeira_branca', KN); }
  v.put(30, 27, 1, 'planta'); v.put(17, 27, 1, 'planta'); v.put(30, 16, 3, 'tvw', KS);
  for (let x = 6; x < W - 2; x += 7) v.put(x, 23, 4, 'plafon_off');
  // escada para o 1º andar (x 2..3)
  for (const x of [2, 3]) { v.set(x, 24, 1, ST(2, 3)); v.set(x, 23, 2, ST(2, 3)); v.set(x, 22, 3, ST(2, 3)); v.set(x, 21, 4, ST(2, 3)); v.air(x, x, 21, 24, FH, FH); }
  for (let z = 21; z <= 25; z++) v.set(4, z, FH + 1, GLASS); v.set(2, 25, FH + 1, GLASS); v.set(3, 25, FH + 1, GLASS);
  mess(v, 1, W - 2, 1, D - 2, 1, 0.15, 0.04);
  // 1º ANDAR — quartos
  const b = FH;
  for (const rx of [1, 11, 21, 31]) {
    v.put(rx + 1, 1, b + 1, 'cama_c_b', KS); v.put(rx + 1, 2, b + 1, 'cama_p_b', KS); v.put(rx + 5, 1, b + 1, 'cama_c_b', KS); v.put(rx + 5, 2, b + 1, 'cama_p_b', KS);
    v.put(rx + 3, 1, b + 1, 'cortina', KS); v.put(rx + 3, 2, b + 1, 'cortina', KS); v.put(rx + 2, 1, b + 1, 'criado_b', KS); v.put(rx + 6, 1, b + 1, 'criado_b', KS);
    v.put(rx + 4, 1, b + 3, 'tvw', KS); v.put(rx + 7, 12, b + 1, 'poltrona_cinza', KN); v.put(rx + 1, 13, b + 1, 'guarda_b', KE, lootOf('med')); v.put(rx + 4, 6, b + 4, 'plafon_off');
  }
  // UTI e posto de enfermagem
  for (let z = 19; z <= 27; z++) for (let y = b + 1; y <= b + 4; y++) v.set(5, z, y, C.g_branco); v.air(5, 5, 20, 20, b + 1, b + 2);
  for (let x = 7; x <= 19; x += 3) { v.put(x, 27, b + 1, 'cama_c_b', KN); v.put(x, 26, b + 1, 'cama_p_b', KN); v.put(x + 1, 27, b + 1, 'criado_b', KN); v.put(x + 1, 27, b + 2, 'computador', KN); }
  for (let x = 24; x <= 30; x++) v.put(x, 22, b + 1, 'balcao_bar', KS); v.put(26, 22, b + 2, 'computador', KS); v.put(28, 22, b + 2, 'computador', KS);
  for (let x = 33; x <= 38; x++) v.put(x, 26, b + 1, 'cadeira_branca', KN);
  for (let x = 8; x < W - 2; x += 7) v.put(x, 23, b + 4, 'plafon_off');
  mess(v, 1, W - 2, 1, D - 2, b + 1, 0.2, 0.05);
  // telhado e laje rompidos sobre a enfermaria
  for (let x = 24; x <= 34; x++) for (let z = 3; z <= 12; z++) {
    const h = hash(x, 4, z, 31), d = Math.hypot(x - 29, z - 7.5) / 6;
    if (h > d * 0.9) { v.set(x, z, TOP, AIR); if (!v.get(x, z, b + 1) && h > 0.5) v.set(x, z, b + 1, pick([SLAB_COBBLE, CWHITE, COBBLE])); }
    if (Math.hypot(x - 29.5, z - 7.5) < 2.2 && h > 0.3) { v.set(x, z, b, AIR); if (!v.get(x, z, 1)) v.set(x, z, 1, pick([CWHITE, COBBLE, SLAB_COBBLE])); }
  }
  // ambulância
  propBox('ambulancia', v.X(28), v.Z(D + 4), 1, 1);
}

// ======================================================================================
// PRAÇA, PONTO DE ÔNIBUS, ESTACIONAMENTO, BARRICADA
// ======================================================================================
function plaza() {
  const x0 = 66, x1 = 116, z0 = 70, z1 = 95, cx = 91, cz = 83;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const border = x - x0 < 2 || x1 - x < 2 || z - z0 < 2 || z1 - z < 2, cross = Math.abs(x - cx) <= 2 || Math.abs(z - cz) <= 2, r = Math.hypot(x - cx, z - cz);
    if (border || cross || r <= 9) setW(x, z, 0, r <= 9 ? C.terrazzo : C.travertino);
    if (r < 6.5) { setW(x, z, 0, r < 5.5 ? 10 : MARBLE); setW(x, z, -1, MARBLE); if (r >= 5.5) setW(x, z, 1, MARBLE); else if (hash(x, 0, z, 41) < 0.25) setW(x, z, 0, MOSS); }
  }
  for (let y = 1; y <= 3; y++) setW(cx, cz, y, MCOL); setW(cx, cz, 4, MARBLE); W0.put(cx, cz, 5, 'vaso_decor');
  for (const x of [70, 74, 78, 104, 108, 112]) { if (rnd() < 0.85) W0.put(x, cz - 3, 1, 'banco', KS); if (rnd() < 0.85) W0.put(x, cz + 3, 1, 'banco', KN); }
  for (const z of [73, 76, 90, 93]) { if (rnd() < 0.85) W0.put(cx - 3, z, 1, 'banco', KE); if (rnd() < 0.85) W0.put(cx + 3, z, 1, 'banco', KW); }
  for (const [x, z] of [[cx - 4, cz - 4], [cx + 4, cz + 4], [cx - 4, cz + 4], [cx + 4, cz - 4]]) lamppost(x, z, 0 + (z < cz ? -1 : 1), hash(x, 3, z) < 0.25);
  for (const [x, z, dead] of [[72, 75, true], [80, 90, false], [104, 75, false], [110, 90, true], [72, 91, false], [112, 76, true], [99, 92, true], [84, 74, false]]) tree(x, z, dead);
  // ponto de ônibus na avenida (abrigo quebrado, aberto para o norte)
  propBox('abrigo_onibus', 100, 69, 1, 2);
}
function parking() {
  for (let x = 39; x <= 54; x++) for (let z = 31; z <= 56; z++) setW(x, z, 0, (x === 46 || x === 47) ? ROAD : (z - 31) % 4 === 0 ? CWHITE : ROAD);
  car(40, 32, 'x', WOOL_R, false); car(40, 40, 'x', C.g_petro, true); car(48, 44, 'x', WOOL_W, false); car(49, 52, 'x', C.g_sage, false);
  lamppost(46, 38, 1, false); lamppost(47, 50, -1, true);
  for (const [x, z] of [[44, 35], [52, 37], [43, 47]]) W0.put(x, z, 1, 'caixote');
}
function barricade() {
  for (let z = 58; z <= 68; z++) for (let y = 1; y <= 2; y++) if (z !== 63 && z !== 64 && hash(175, y, z, 51) < 0.85) setW(175, z, y, C.g_areia);
  for (let z = 58; z <= 68; z += 3) setW(176, z, 1, C.g_areia);
  for (let x = 172; x <= 175; x++) for (let z = 71; z <= 73; z++) { setW(x, z, 0, C.cqueim); for (let y = 1; y <= 3; y++) setW(x, z, y, x === 172 || x === 175 || z === 71 || z === 73 ? C.g_sage : AIR); setW(x, z, 4, C.g_sage); }
  setW(173, 71, 1, AIR); setW(173, 71, 2, AIR); setW(174, 73, 2, GLASS); W0.put(174, 72, 1, 'guarda_c', KN, lootOf('armory'));
  // caminhão militar tombado na barricada
  propBox('caminhao_militar', 158, 60, 1, 3);
  for (const z of [59, 66]) for (let y = 1; y <= 2; y++) setW(173, z, y, HAY);
}

// ======================================================================================
// MONTAGEM
// ======================================================================================
const SOUTH = (ox, oz, Dz) => view(ox, oz, Dz, true);
supermarket(view(3, 31)); parking();
house(view(4, 5), { wall: C.tijolo_r, floor: C.piso_t, sofa: 'bege', path: 25 });
house(view(22, 5), { wall: C.g_areia, floor: C.vin_o, sofa: 'verde', boarded: true, path: 25 });
house(view(40, 5), { wall: C.tijolo_b, floor: C.vin_c, sofa: 'preto', caved: true, ruin: true, path: 25 });
for (let x = 2; x <= 55; x++) for (const z of [25, 26, 27]) setW(x, z, 0, hash(x, 0, z, 61) < 0.3 ? GRASS : GRAVEL);
apartments(view(67, 31)); diner(view(94, 41)); garage(view(94, 6));
police(view(129, 33)); house(view(162, 40), { wall: C.g_terra, floor: C.piso_t, sofa: 'cinza', path: 17 });
for (let x = 129; x <= 160; x++) for (let z = 5; z <= 30; z++) setW(x, z, 0, ROAD);
for (let x = 129; x <= 160; x++) for (const z of [5, 30]) if (x < 142 || x > 147) for (let y = 1; y <= 2; y++) setW(x, z, y, C.tijolo_g);
for (let z = 5; z <= 30; z++) for (const x of [129, 160]) for (let y = 1; y <= 2; y++) setW(x, z, y, C.tijolo_g);
car(132, 8, 'z', WOOL_W, false); car(137, 8, 'z', WOOL_W, true); car(150, 20, 'x', WOOL_W, false);
for (const [x, z] of [[134, 8], [151, 21]]) { setW(x, z + (x === 134 ? 2 : 0), 4, WOOL_R); setW(x + (x === 151 ? 2 : 0), z + (x === 134 ? 3 : 1), 4, C.g_petro); }
gasStation(SOUTH(0, 69, 32));
house(SOUTH(6, 108, 13), { wall: C.tijolo_r, floor: C.vin_n, sofa: 'boucle', path: 15 });
house(SOUTH(26, 108, 13), { wall: C.g_sage, floor: C.piso_t, sofa: 'bege', boarded: true, ruin: true, path: 15 });
plaza(); church(SOUTH(78, 98, 29)); for (let x = 89; x <= 92; x++) for (const z of [96, 97]) setW(x, z, 0, C.travertino);
hospital(SOUTH(130, 72, 29));
house(SOUTH(142, 108, 13), { wall: C.g_areia, floor: C.vin_o, sofa: 'cinza', caved: true, path: 15 });
barricade();
// carros largados e ônibus na avenida
car(20, 61, 'x', WOOL_R, true); car(34, 64, 'x', WOOL_W, false); car(70, 60, 'x', C.g_petro, false); car(74, 63, 'x', WOOL_Y, true);
car(140, 61, 'x', WOOL_W, false); car(59, 30, 'z', WOOL_R, false); car(120, 90, 'z', C.g_sage, true); car(58, 100, 'z', WOOL_W, true);
bus(88, 62, 'x');

// ---------- mobiliário urbano e sinais de abandono (objetos de models.js) ----------
function dress() {
  // postes de luz e semáforos (só onde cabem)
  for (let x = 4; x < LW; x += 14) {
    if (RUAS.some((r) => x >= r.x0 - 1 && x <= r.x1 + 1)) continue;
    lamppost(x, 58, 1, hash(x, 1, 58) < 0.15); lamppost(x + 7, 68, -1, hash(x, 1, 68) < 0.15);
  }
  for (const r of RUAS) { trafficLight(r.x0, 57); trafficLight(r.x1, 69); for (let z = 6; z < LD; z += 16) if (z < 50 || z > 76) lamppost(r.x0, z, 1, hash(r.x0, 2, z) < 0.2); }
  const put1 = (key, x, z, k = 0) => (def(key).pieces ? tryBox(key, x, z, k) : (getW(x, z, 1) === undefined && FREE_GROUND.has(getW(x, z, 0)) ? (setW(x, z, 1, def(key).ids[k]), true) : false));
  // cruzamentos: placas de PARE e de rua enferrujadas
  for (const r of RUAS) { tryBox('placa_pare', r.x0, 51, 2); tryBox('placa_pare', r.x1, 75, 0); tryBox('placa_rua', r.x1, 52, 1); tryBox('placa_rua', r.x0, 74, 3); }
  // calçadas da avenida: hidrantes, lixeiras, postes de madeira com fios, orelhões
  for (const x of [14, 46, 88, 112, 140, 168]) { put1('hidrante', x, 59); put1('hidrante', x + 9, 67); }
  for (const x of [20, 52, 76, 108, 132, 160]) put1('lixeira_rua', x, 59, ri(0, 3));
  for (const x of [30, 96, 150]) put1('lixeira_tombada', x, 67, ri(0, 3));
  for (const x of [10, 38, 70, 100, 134, 164]) { put1('poste_energia', x, 57, ri(0, 1) * 2); put1('poste_energia', x + 14, 70, ri(0, 1) * 2); }
  put1('orelhao', 94, 59, 0); put1('orelhao', 132, 67, 2);
  // outdoor rasgado de frente para a avenida
  { let n = 0; for (const x of [150, 6, 100, 30, 120, 70, 12, 160, 40, 84]) { for (const z of [55, 54, 53, 52, 50]) if (n < 2 && tryBox('outdoor', x, z, 0)) { n++; break; } } }
  // placas de VENDE-SE na frente das casas
  for (const x of [11, 29, 47]) put1('placa_vende', x, 24, 0); for (const x of [9, 29]) put1('placa_vende', x, 106, 2);
  // alambrado rasgado em volta do estacionamento
  for (let x = 38; x <= 55; x++) { if (!(x >= 45 && x <= 48)) tryBox(rnd() < 0.3 ? 'alambrado_rasgado' : 'alambrado', x, 57, 0); tryBox(rnd() < 0.3 ? 'alambrado_rasgado' : 'alambrado', x, 30, 0); }
  for (let z = 31; z <= 56; z++) { tryBox(rnd() < 0.3 ? 'alambrado_rasgado' : 'alambrado', 38, z, 1); if (rnd() < 0.85) tryBox('alambrado', 55, z, 1); }
  for (let i = 0; i < 6; i++) tryBox('carrinho_mercado', ri(40, 53), ri(32, 55), ri(0, 3));
  // engarrafamento parado para sempre: carros na avenida e nas ruas
  const COLS = [WOOL_R, WOOL_W, C.g_petro, WOOL_Y, C.g_sage];
  for (const lane of [60, 63, 65, 61]) for (let x = 2 + ri(0, 5); x < LW - 10; x += 6 + ri(0, 9)) { if (RUAS.some((r) => x + 5 > r.x0 - 2 && x < r.x1 + 2)) continue; if (rnd() < 0.55) car(x, lane, 'x', pick(COLS), rnd() < 0.22); }
  for (const r of RUAS) for (const dx of [1, 5]) for (let z = 2 + ri(0, 5); z < LD - 8; z += 7 + ri(0, 8)) { if (z + 5 > 56 && z < 71) continue; if (rnd() < 0.6) car(r.x0 + dx, z, 'z', pick(COLS), rnd() < 0.2); }
  // obra abandonada na avenida: barreiras, cavalete com fita e cones
  tryBox('barreira_concreto', 84, 60, 0); tryBox('barreira_concreto', 86, 66, 0); tryBox('cavalete_fita', 90, 61, 0); tryBox('cavalete_fita', 92, 65, 0);
  for (let i = 0; i < 9; i++) put1('cone', 78 + i * 2 + ri(0, 1), 61 + ri(0, 5));
  // lixo, entulho e pneus espalhados por tudo
  for (let n = 0; n < 260; n++) {
    const x = ri(1, LW - 2), z = ri(1, LD - 2), g = getW(x, z, 0);
    if (!g || !FREE_GROUND.has(g) || getW(x, z, 1) !== undefined) continue;
    const road = g === ROAD || g === CWHITE || g === WOOL_Y || g === C.asfalto_rach;
    put1(road ? pick(['oleo_chao', 'oleo_chao', 'entulho_pilha', 'cone', 'pneus_pilha', 'sacos_lixo']) : pick(['sacos_lixo', 'sacos_lixo', 'entulho_pilha', 'pneus_pilha', 'lixeira_tombada', 'colchao_velho', 'cerca_quebrada', 'carrinho_mercado']), x, z, ri(0, 3));
  }
}
dress();

// ---------- decadência: musgo, manchas, buracos, trepadeiras, mato no telhado ----------
const STONY = new Set([BRICK, SBRICK, C.tijolo_r, C.tijolo_g, C.tijolo_b, COBBLE]);
const CONCR = new Set([CWHITE, C.g_areia, C.g_sage, C.g_terra, C.g_branco]);
for (const [k, n] of WALL) {
  if (!n) continue;
  const id = M.get(k); if (!id || id === GLASS || id === VITRAL || id === WOOL_R || id === WOOL_W) continue;
  const [x, z, y] = unK(k), h = hash(x, y, z, 71);
  if (h > 0.985 && y >= 2) M.set(k, AIR);
}
// ENVELHECIMENTO: toda parede troca o material novo pelo mesmo material já gasto (sujeira escorrida, tinta desbotada,
// fuligem). Nada de blocos "de outro tipo" salpicados: o desgaste vem em manchas grandes e coerentes, como no mundo real.
const AGED = new Map([[CWHITE, C.conc_sujo], [C.g_branco, C.conc_sujo], [C.g_cinza, C.conc_sujo], [C.g_areia, C.gesso_sujo], [C.g_terra, C.gesso_sujo],
  [C.g_sage, C.gesso_sujo], [C.g_petro, C.tinta_azul_v], [WOOL_R, C.tinta_verm_v], [WOOL_W, C.conc_sujo], [WOOL_Y, C.tinta_amar_v],
  [BRICK, C.tijolo_sujo], [C.tijolo_r, C.tijolo_sujo], [C.tijolo_g, C.tijolo_sujo], [C.tijolo_b, C.tijolo_sujo], [SBRICK, C.conc_sujo]]);
const blob = (x, y, z, s, n = 3) => hash(Math.floor(x / n), Math.floor(y / n), Math.floor(z / n), s);     // manchas de ~3 blocos
for (const [k, id] of [...M]) {
  const [x, z, y] = unK(k); if (y < 1 || !AGED.has(id)) continue;
  if (id === WOOL_Y && WALL.get(k) === undefined) continue;
  let to = AGED.get(id);
  const wall = WALL.get(k);
  if (to === C.conc_sujo || to === C.gesso_sujo) {
    if (blob(x, y, z, 61) < 0.075) to = C.queimado;                                                // trecho que pegou fogo
    else if (to === C.gesso_sujo && blob(x, y, z, 62, 2) < 0.1) to = C.tijolo_sujo;                // o reboco caiu e aparece o tijolo
    else if (y <= 2 && blob(x, y, z, 63, 4) < 0.2) to = C.conc_musgo;                              // algas na base
    else if (to === C.conc_sujo && blob(x, y, z, 64, 5) < 0.12) to = C.gesso_sujo;
  } else if (to === C.tijolo_sujo && y <= 2 && blob(x, y, z, 65, 3) < 0.15) to = C.conc_musgo;
  if (!wall && !(y >= 5) && hash(x, y, z, 66) < 0.05 && to !== C.queimado) to = C.tijolo_sujo;
  M.set(k, to);
}
const FRONTK = (nx, nz) => (nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3);
const TREP = def('trepadeira').ids;
for (const [k, n] of WALL) {
  if (!n) continue;
  const [x, z, y] = unK(k); if (y !== 1 || hash(x, 0, z, 81) > 0.26) continue;
  const hgt = 2 + Math.floor(hash(x, 1, z, 82) * 9);
  for (let yy = 1; yy <= hgt; yy++) {
    const ox = x + n[0], oz = z + n[1];
    if (getW(ox, oz, yy) || !getW(x, z, yy) || getW(x, z, yy) === GLASS) break;
    setW(ox, oz, yy, TREP[FRONTK(n[0], n[1])]);
  }
}
// pichações, cartazes, rachaduras e manchas nas paredes de fora (adesivos de models.js)
const DECALS = ['graf_fuja', 'graf_sos', 'graf_x', 'cartaz_procura', 'rachadura_parede', 'umidade_parede', 'rachadura_parede', 'umidade_parede'].map((k) => def(k).ids);
for (const [k, n] of WALL) {
  if (!n) continue;
  const [x, z, y] = unK(k); if (y < 1 || y > 2 || hash(x, y, z, 95) > 0.085) continue;
  const id = M.get(k), ox = x + n[0], oz = z + n[1]; if (!id || id === GLASS || id === VITRAL || getW(ox, oz, y) !== undefined) continue;
  setW(ox, oz, y, DECALS[Math.floor(hash(x, y, z, 96) * DECALS.length)][FRONTK(n[0], n[1])]);
}
// janelas tapadas com tábuas pregadas (por fora)
for (const [k, n] of WALL) {
  if (!n || M.get(k) !== GLASS) continue;
  const [x, z, y] = unK(k); if (y > 3 || hash(x, y, z, 97) > 0.3) continue;
  const ox = x + n[0], oz = z + n[1]; if (getW(ox, oz, y) !== undefined) continue;
  setW(ox, oz, y, def('tabuas_janela').ids[FRONTK(n[0], n[1])]);
}
// asfalto e calçada: parte vira "rachado" e "quebrado"
for (const [k, id] of M) {
  const [x, z, y] = unK(k); if (y !== 0) continue;
  if (id === ROAD && blob(x, 0, z, 17, 2) < 0.3) M.set(k, C.asfalto_rach); else if (id === WALK && blob(x, 0, z, 18, 2) < 0.22) M.set(k, C.calcada_q);
}
// PISOS RETOMADOS: o piso novo de dentro dos prédios vira pedra rachada com musgo (porcelanato, travertino...) ou assoalho velho
// (vinílico de madeira); capim e musgo brotam no chão e a hera desce do teto em cortinas, sobretudo onde o teto caiu ou há janela
const AGED_FLOOR = new Map([[C.porc_b, C.piso_ruina], [C.porc_g, C.piso_ruina], [C.piso_t, C.piso_ruina], [C.travertino, C.piso_ruina], [C.terrazzo, C.piso_ruina],
  [C.vin_o, C.taco_velho], [C.vin_c, C.taco_velho], [C.vin_n, C.taco_velho]]);
const HERA_TETO = def('hera_teto').ids, INDOOR_PLANTS = [11, 11, MM.plantK.grama_s, MM.plantK.grama_s, MM.plantK.moita].filter(Boolean);
for (const [k, id] of [...M]) {
  if (!AGED_FLOOR.has(id)) continue;
  const [x, z, y] = unK(k);
  M.set(k, blob(x, y, z, 101, 3) < 0.12 ? id : AGED_FLOOR.get(id));                              // poucos trechos ainda inteiros
  if (getW(x, z, y + 1) !== undefined) continue;
  let ceil = 0; for (let yy = y + 2; yy <= y + 7; yy++) if (getW(x, z, yy) !== undefined) { ceil = yy; break; }
  const open = !ceil;                                                                             // céu aberto (teto caído, pátio): mais mato
  const h = hash(x, y, z, 102);
  if (h < (open ? 0.22 : 0.035) || (blob(x, y, z, 103, 2) < 0.12 && h < 0.2)) { M.set(k, MOSS); setW(x, z, y + 1, pick(INDOOR_PLANTS)); }   // tufo sobre musgo
  else if (h < (open ? 0.3 : 0.06)) setW(x, z, y + 1, pick(INDOOR_PLANTS));
  else if (ceil >= y + 4 && getW(x, z, ceil - 1) === undefined && hash(x, ceil, z, 104) < 0.09) setW(x, z, ceil - 1, HERA_TETO[Math.floor(hash(x, 7, z, 105) * 4)]);
}
// mato no chão livre dos terrenos
for (let x = 0; x < LW; x++) for (let z = 0; z < LD; z++) {
  if (getW(x, z, 0) !== GRASS || getW(x, z, 1) !== undefined) continue;
  const h = hash(x, 5, z, 91);
  if (h < 0.3) setW(x, z, 1, pick(PLANTS));
}

// ======================================================================================
// TERRENO: aplaina, tira árvores, aplica a cidade, grava o mundo
// ======================================================================================
const idx = (x, y, z) => (y * 16 + (z & 15)) * 16 + (x & 15);
const edMap = new Map(world.edits.map(([k, pairs]) => [k, new Map(pairs)]));
const fin = new Map();
function fc(cx, cz) {
  const k = cx + ',' + cz;
  if (!fin.has(k)) { const d = new Uint16Array(chunk(cx, cz)); const e = edMap.get(key(cx, cz)); if (e) for (const [i, id] of e) d[i] = id; fin.set(k, d); }
  return fin.get(k);
}
const groundO = (x, z) => { const d = chunk(x >> 4, z >> 4); for (let y = H - 1; y > 0; y--) { const b = d[idx(x, y, z)]; if (b === 1 || b === 2 || b === 3 || b === 4 || b === 15 || b === 24 || b === 31) return y; } return 0; };
const MARGIN = 10;
for (let u = -MARGIN; u < LW + MARGIN; u++) for (let v = -MARGIN; v < LD + MARGIN; v++) {
  const x = SITE.x + u, z = SITE.z + v, d = fc(x >> 4, z >> 4), g0 = groundO(x, z);
  const dd = Math.max(u < 0 ? -u : u >= LW ? u - LW + 1 : 0, v < 0 ? -v : v >= LD ? v - LD + 1 : 0);
  const t = Math.min(1, dd / MARGIN), s = t * t * (3 - 2 * t), th = Math.round(GY * (1 - s) + g0 * s);
  for (let y = Math.max(1, th - 4); y < th; y++) { const i = idx(x, y, z); if (d[i] === 0 || d[i] === 10 || MM.plants[d[i]] !== undefined || (d[i] >= 11 && d[i] <= 14) || d[i] === 5 || d[i] === 6) d[i] = DIRT; }
  d[idx(x, th, z)] = GRASS;
  for (let y = th + 1; y < Math.min(H, th + 34); y++) d[idx(x, y, z)] = 0;
  if (dd > 0 && hash(x, 9, z, 99) < 0.25) d[idx(x, th + 1, z)] = pick(PLANTS);
}
let nBlocks = 0;
for (const [k, id] of M) {
  const [u, v, y] = unK(k), x = SITE.x + u, z = SITE.z + v, Y = GY + y;
  if (Y < 1 || Y >= H) continue;
  fc(x >> 4, z >> 4)[idx(x, Y, z)] = id; nBlocks++;
}
let nEd = 0;
for (const [k, d] of fin) {
  const o = orig.get(k), [cx, cz] = k.split(',').map(Number), m = new Map();
  for (let i = 0; i < d.length; i++) if (d[i] !== o[i]) { m.set(i, d[i]); nEd++; }
  if (m.size) edMap.set(key(cx, cz), m); else edMap.delete(key(cx, cz));
}
world.edits = [...edMap].map(([k, m]) => [k, [...m]]);
const conts = [...CONT].filter(([, s]) => s && s.some(Boolean)).map(([k, s]) => { const [x, y, z] = k.split(',').map(Number); return [(SITE.x + x) + ',' + (GY + y) + ',' + (SITE.z + z), s]; });
world.conts = (world.conts || []).concat(conts);
world.zones = [{ n: 'Cidade Abandonada', x0: SITE.x - 6, z0: SITE.z - 6, x1: SITE.x + LW + 6, z1: SITE.z + LD + 6 }];
world.id = 'w_chale_neve_v10';
world.name = 'Chalé na Neve + Praia + Cidade';
world.marks = (world.marks || []).filter((m) => m.n !== 'Cidade Abandonada').concat([{ n: 'Cidade Abandonada', x: SITE.x + 1.5, y: GY + 1.01, z: SITE.z + 63.5 }]);
world.player = { x: SITE.x + 1.5, y: GY + 1.01, z: SITE.z + 63.5, yaw: -Math.PI / 2, pitch: -0.05, fly: false };
world.timeA = 1.25;
world.updatedAt = world.createdAt;
fs.writeFileSync(DST, JSON.stringify(world));
console.log('cidade em', SITE.x, SITE.z, '· blocos', nBlocks, '· edições', nEd, '· móveis com loot', conts.length, '·', (fs.statSync(DST).size / 1024).toFixed(0), 'KB');
