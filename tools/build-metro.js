'use strict';
/* tools/build-metro.js — acrescenta a METRÓPOLE RETOMADA (centro de cidade grande tomado pela natureza, estilo "The Last of Us")
   ao mapa "Chalé na Neve + Praia + Cidade": lê worlds/chale-na-neve-v10.json, grava worlds/chale-na-neve-v11.json (mundo novo:
   quem já tinha o v10 salvo continua com ele).
   Lugar: área plana e seca a oeste da Cidade Abandonada (x -60..49, z -80..69, chão na altura 33).
   Cena: avenida-cânion norte-sul entre prédios altos, asfalto rachado com um canal de água no meio, mato alto, árvores grandes
   crescendo na rua e nos telhados, carros e ônibus enferrujados, barricada com arame farpado, viaduto de concreto quebrado
   cruzando a avenida com hera pendurada, e prédios: cortiços de tijolo com escada de incêndio de ferro, torres de concreto
   com a fachada vazada, prédio clássico de pedra desabado num canto e um estacionamento de andares abertos.
   Os prédios têm escada interna em ziguezague, pisos velhos com mato e hera, entulho e alguns armários com loot.
   COORDENADAS LOCAIS: x = leste, z = sul, y = 0 na camada do chão.  Uso:  node tools/build-metro.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const H = 96, GV = 2;
const SRC = path.join(root, 'worlds', 'chale-na-neve-v10.json'), DST = path.join(root, 'worlds', 'chale-na-neve-v11.json');
const world = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const SEED = world.seed;
const SITE = { x: -60, z: -80 }, GY = 33, LW = 110, LD = 150;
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
let rs = 20261216;
const rnd = () => { rs = (rs + 0x6D2B79F5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const hash = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const blob = (x, y, z, s, n = 3) => hash(Math.floor(x / n), Math.floor(y / n), Math.floor(z / n), s);   // manchas de ~n blocos

// ---------- ids ----------
const AIR = 0, GRASS = 1, DIRT = 2, GLASS = 9, WATER = 10, GRAVEL = 15, BRICK = 16, SBRICK = 25, LOG = 5, LEAVES = 6;
const ROAD = C.conc_esc, WALK = C.cqueim, CURB = C.concreto_ap, MOSS = C.musgo;
const SLAB_COBBLE = 42 + 6 * 1, SLAB_SBRICK = 42 + 6 * 2;
const ST = (m, k) => 42 + m * 6 + 2 + k;                    // escada do material m (2 tij. pedra) · k: 0 sobe p/ +x, 1 p/ -x, 2 p/ +z, 3 p/ -z
const PLANTS = [11, 11, 11, 11, 11, 11, 14, MM.plantK.grama_s, MM.plantK.moita].filter(Boolean);   // capim alto (muito), samambaia, capim seco, moita
const FRONTK = (nx, nz) => (nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3);

// ---------- mapa de blocos (coordenadas locais) ----------
const M = new Map(), WALL = new Map(), CONT = new Map();
const K = (x, z, y) => ((x + 64) * 512 + (z + 64)) * 128 + (y + 16);
const unK = (k) => { const y = (k % 128) - 16, t = Math.floor(k / 128), z = (t % 512) - 64, x = Math.floor(t / 512) - 64; return [x, z, y]; };
const setW = (x, z, y, id) => M.set(K(x, z, y), id);
const getW = (x, z, y) => M.get(K(x, z, y));
const solid = (id) => id !== undefined && id !== AIR && id !== GLASS && id !== WATER;
const fill = (x0, x1, z0, z1, y0, y1, id) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) setW(x, z, y, id); };

// objetos de vários blocos: `at` põe pela âncora (k = rotação), `box` pelo canto mínimo da pegada
function pieces(k0, k) { const d = def(k0); return d.pieces[k % d.pieces.length]; }
function propAt(k0, x, z, y, k = 0) { for (const p of pieces(k0, k)) setW(x + p.dx, z + p.dz, y + p.dy, p.id); }
const GROUNDS = new Set([GRASS, DIRT, GRAVEL, ROAD, WALK, CURB, C.asfalto_rach, C.calcada_q, C.piso_ruina, C.conc_sujo, MOSS]);
function tryBox(k0, x0, z0, y = 1, k = 0, ground = GROUNDS) {
  const ps = pieces(k0, k), mx = Math.min(...ps.map((p) => p.dx)), mz = Math.min(...ps.map((p) => p.dz));
  const ok = ps.every((p) => { const x = x0 - mx + p.dx, z = z0 - mz + p.dz; return x >= 0 && z >= 0 && x < LW && z < LD && getW(x, z, y + p.dy) === undefined && (p.dy > 0 || ground.has(getW(x, z, y - 1))); });
  if (ok) propAt(k0, x0 - mx, z0 - mz, y, k);
  return ok;
}

// ---------- loot ----------
const S1 = (id, n = 1) => ({ id, count: n });
const GUN = (id) => ({ id, count: 1, dur: { 145: 15, 146: 30, 147: 5, 148: 6 }[id] });
const lootOf = (kind) => {
  const L = [], add = (it) => { if (it) L.push(it); };
  if (kind === 'house') { if (rnd() < 0.4) add(S1(108, ri(1, 4))); if (rnd() < 0.3) add(S1(153, ri(6, 20))); if (rnd() < 0.1) add(GUN(145)); if (rnd() < 0.2) add(S1(101, ri(2, 9))); if (rnd() < 0.12) add(S1(150, 1)); if (rnd() < 0.15) add(S1(156, ri(4, 12))); }
  else if (kind === 'shop') { add(S1(108, ri(1, 6))); if (rnd() < 0.3) add(S1(150, ri(1, 3))); if (rnd() < 0.25) add(S1(101, ri(3, 12))); if (rnd() < 0.15) add(S1(152, ri(2, 8))); }
  else if (kind === 'ammo') { add(S1(pick([153, 154, 156, 155]), ri(12, 48))); if (rnd() < 0.5) add(S1(149, ri(1, 3))); if (rnd() < 0.4) add(GUN(pick([145, 146, 148]))); }
  if (!L.length) return null;
  const slots = new Array(27).fill(null), used = new Set();
  for (const it of L) { let s; do s = Math.floor(rnd() * 27); while (used.has(s)); used.add(s); slots[s] = it; }
  return slots;
};
const putLoot = (k0, x, z, y, rot, kind) => { const d = def(k0); setW(x, z, y, d.ids[d.rot ? rot : 0]); if (d.tall) setW(x, z, y + 1, d.top[d.rot ? rot : 0]); const l = lootOf(kind); if (l) CONT.set(x + ',' + y + ',' + z, l); };

// ======================================================================================
// TRAÇADO: avenida norte-sul (x 44..65) e rua transversal leste-oeste (z 66..77)
// ======================================================================================
const AV = { w0: 44, r0: 49, r1: 60, w1: 65 }, CR = { w0: 66, r0: 69, r1: 74, w1: 77 };
const chanX = (z) => 54.5 + Math.sin(z / 11) * 2.2 + Math.sin(z / 4.7) * 0.8;        // canal de água serpenteando no meio da avenida
const chanW = (z) => 0.7 + (Math.sin(z / 7.3) * 0.5 + 0.5) * 0.9;
for (let x = 0; x < LW; x++) for (let z = 0; z < LD; z++) {
  const inAvR = x >= AV.r0 && x <= AV.r1, inAvW = x >= AV.w0 && x <= AV.w1, inCrR = z >= CR.r0 && z <= CR.r1, inCrW = z >= CR.w0 && z <= CR.w1;
  let id = GRASS;
  if (inAvR || inCrR) {
    id = blob(x, 0, z, 1, 2) < 0.45 ? C.asfalto_rach : ROAD;
    if (blob(x, 0, z, 2, 3) < 0.2) id = hash(x, 0, z, 3) < 0.6 ? GRASS : DIRT;                    // o mato rompeu o asfalto
    else if (hash(x, 0, z, 4) < 0.05) id = GRAVEL;
    if (inAvR && Math.abs(x - chanX(z)) < chanW(z)) { id = WATER; setW(x, z, -1, GRAVEL); }        // canal: a pista afundou e encheu de água
    else if (inAvR && Math.abs(x - chanX(z)) < chanW(z) + 1.2 && hash(x, 1, z, 5) < 0.35) id = DIRT;   // barranco de terra na beira
    if (!inAvR && blob(x, 0, z, 6, 2) < 0.08) { id = WATER; setW(x, z, -1, GRAVEL); }              // poças na transversal
  } else if (inAvW || inCrW) {
    id = (x === AV.r0 - 1 || x === AV.r1 + 1) && !inCrW ? CURB : blob(x, 0, z, 7, 2) < 0.5 ? C.calcada_q : WALK;
    if (blob(x, 0, z, 8, 2) < 0.32) id = hash(x, 0, z, 9) < 0.7 ? GRASS : DIRT;                    // calçada tomada pelo mato
  } else if (hash(x, 0, z, 10) < 0.2) id = DIRT;
  setW(x, z, 0, id);
}
// placas de asfalto soltas e levantadas na beira do canal (degraus quebrados)
for (let z = 0; z < LD; z++) for (let x = AV.r0; x <= AV.r1; x++) {
  const d = Math.abs(x - chanX(z)) - chanW(z);
  if (d > 0 && d < 1.5 && getW(x, z, 0) !== WATER && hash(x, 2, z, 11) < 0.22) setW(x, z, 1, SLAB_SBRICK);
}

// ======================================================================================
// PRÉDIOS
// ======================================================================================
const FH = 4;                                                                 // pé-direito: laje + 3 de parede
const STAIR_CELLS = new Set();
const SKIN = {
  brick: { wall: [BRICK, BRICK, C.tijolo_sujo], trim: SBRICK, floor: C.taco_velho },
  stone: { wall: [SBRICK, SBRICK, C.conc_sujo, C.gesso_sujo], trim: C.conc_sujo, floor: C.piso_ruina },
  tower: { wall: [C.conc_sujo, C.conc_sujo, C.gesso_sujo], trim: C.conc_sujo, floor: C.piso_ruina },
  garage: { wall: [C.conc_sujo], trim: C.conc_sujo, floor: C.conc_sujo }
};
// fachada: para cada face do perímetro, t = posição ao longo da face; devolve o que vai na parede (bloco, janela, vão)
function building(o) {
  const { x0, x1, z0, z1, floors, kind } = o, sk = SKIN[kind], top = floors * FH;
  const wallMat = (x, y, z) => { const w = sk.wall; return y <= 2 && blob(x, y, z, 21, 3) < 0.35 ? C.conc_musgo : w[Math.floor(blob(x, y, z, 20, 4) * w.length)]; };
  const faces = [];                                                             // [x, z, nx, nz, t, len]
  for (let x = x0; x <= x1; x++) { faces.push([x, z0, 0, -1, x - x0, x1 - x0 + 1]); faces.push([x, z1, 0, 1, x - x0, x1 - x0 + 1]); }
  for (let z = z0 + 1; z < z1; z++) { faces.push([x0, z, -1, 0, z - z0, z1 - z0 + 1]); faces.push([x1, z, 1, 0, z - z0, z1 - z0 + 1]); }
  // lajes (e o piso do térreo) e cobertura
  for (let f = 0; f <= floors; f++) for (let x = x0 + 1; x < x1; x++) for (let z = z0 + 1; z < z1; z++) {
    const y = f * FH;
    if (f === floors) { setW(x, z, y, C.conc_sujo); continue; }
    if (f > 0 && kind !== 'garage' && hash(x, y, z, 22) < 0.015) continue;                    // buraco na laje
    setW(x, z, y, f === 0 && kind === 'garage' ? C.asfalto_rach : sk.floor);
  }
  for (const [x, z, nx, nz, t, len] of faces) {
    const corner = t === 0 || t === len - 1, front = o.front && nx === o.front[0] && nz === o.front[1];
    for (let y = 1; y <= top + 1; y++) {
      const f = Math.floor((y - 1) / FH), ly = y - f * FH;                      // ly: 1..FH (FH = linha da laje de cima)
      if (y === top + 1) { setW(x, z, y, sk.trim); continue; }                   // platibanda
      if (y > top) continue;
      let id = wallMat(x, y, z), win = false;
      if (y === top) id = sk.trim;
      else if (kind === 'garage') {                                            // estacionamento: pilares e mureta baixa, o resto aberto
        id = corner || t % 5 === 0 ? C.conc_sujo : ly === 1 ? C.conc_sujo : ly === FH ? C.conc_sujo : AIR;
        if (front && f === 0 && !corner && t % 5 !== 0) id = AIR;
      } else if (kind === 'tower') {                                            // grelha de concreto: pilares a cada 4, vigas na laje
        if (!corner && t % 4 !== 0 && ly >= 2 && ly <= 3) { win = true; id = hash(x, y, z, 23) < 0.08 ? GLASS : AIR; }
        if (ly === FH || ly === 1) id = sk.trim;
      } else {                                                                 // tijolo/pedra: janelas de 2 com pilar de 1, faixa de pedra nas lajes
        if (!corner && (t % 3) !== 0 && ly >= 2 && ly <= 3) { win = true; id = hash(x, y, z, 24) < 0.14 ? GLASS : AIR; }
        if (ly === FH) id = sk.trim;
      }
      if (front && f === 0 && !corner && ly >= 1 && ly <= 3 && kind !== 'garage') {                // térreo: vitrine larga (quebrada) com porta
        id = ly === 1 && t % 6 !== 3 && kind !== 'tower' ? sk.trim : hash(x, y, z, 25) < 0.06 ? GLASS : AIR; win = true;
      }
      setW(x, z, y, id);
      if (solid(id)) WALL.set(K(x, z, y), [nx, nz]);
      if (win && ly === 2 && kind === 'stone' && f > 0 && getW(x + nx, z + nz, y - 1) === undefined) setW(x + nx, z + nz, y - 1, SLAB_SBRICK);   // peitoril saliente
    }
  }
  // escada interna em ziguezague (fundo do prédio): lances de 4 degraus em duas fileiras, alternando o sentido
  const back = o.front && o.front[0] === 1 ? x0 + 2 : o.front && o.front[0] === -1 ? x1 - 5 : x0 + 2, rz = [z0 + 2, z0 + 3];
  for (let f = 0; f < floors; f++) {
    const up = f % 2 === 0, row = rz[f % 2], yb = f * FH;
    for (let i = 0; i < 4; i++) {
      const x = up ? back + i : back + 3 - i;
      setW(x, row, yb + 1 + i, ST(2, up ? 0 : 1)); STAIR_CELLS.add(K(x, row, yb + 1 + i));
      for (let a = yb + 2 + i; a <= yb + 3 + i && a < yb + FH + (i === 3 ? 3 : 0); a++) if (!STAIR_CELLS.has(K(x, row, a))) setW(x, row, a, AIR);
    }
    for (const i of [1, 2]) { const x = up ? back + i : back + 3 - i; setW(x, row, yb + FH, AIR); }  // vão na laje sobre o lance
  }
  // estragos: canto desabado (esfera arrancada do alto) e entulho embaixo
  if (o.collapse) {
    const [cx, cz, cy, r] = o.collapse;
    for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = z0 - 1; z <= z1 + 1; z++) for (let y = 1; y <= top + 2; y++) {
      const d = Math.hypot(x - cx, (y - cy) * 0.8, z - cz) + (hash(x, y, z, 26) - 0.5) * 2.5;
      if (d < r && getW(x, z, y) !== undefined) { setW(x, z, y, AIR); WALL.delete(K(x, z, y)); }
    }
    for (let i = 0; i < 26; i++) {                                                         // pilha de entulho no chão ao lado
      const x = Math.round(cx + (rnd() - 0.5) * r * 1.4), z = Math.round(cz + (rnd() - 0.5) * r * 1.4);
      if (x < 0 || z < 0 || x >= LW || z >= LD) continue;
      let y = 1; while (getW(x, z, y) !== undefined && y < 6) y++;
      if (y < 6) setW(x, z, y, pick([C.entulho, C.entulho, SLAB_COBBLE, C.conc_sujo, BRICK]));
    }
  }
  // furos na fachada
  for (const [x, z] of faces) for (let y = 2; y < top; y++) if (hash(x, y, z, 27) < 0.012 && WALL.has(K(x, z, y))) { setW(x, z, y, AIR); WALL.delete(K(x, z, y)); }
  // interior: entulho, móveis largados e alguns armários com loot
  for (let f = 0; f < floors; f++) {
    const y = f * FH + 1;
    for (let x = x0 + 1; x < x1; x++) for (let z = z0 + 1; z < z1; z++) {
      if (getW(x, z, y) !== undefined || !solid(getW(x, z, y - 1))) continue;
      const h = hash(x, y, z, 28);
      if (h < 0.03) setW(x, z, y, pick([SLAB_COBBLE, SLAB_COBBLE, C.entulho, def('caixote').ids[0], def('entulho_pilha').ids[0], def('sacos_lixo').ids[0]]));
      else if (h < 0.034 && kind !== 'garage') putLoot(pick(['estante', 'guarda_c', 'caixote']), x, z, y, ri(0, 3), f === 0 ? 'shop' : pick(['house', 'house', 'ammo']));
    }
  }
  // telhado verde: terra, capim, musgo e (nos prédios mais baixos) arvoretas
  for (let x = x0 + 1; x < x1; x++) for (let z = z0 + 1; z < z1; z++) {
    if (getW(x, z, top) !== C.conc_sujo) continue;
    const b = blob(x, top, z, 29, 3);
    if (b < 0.45) { setW(x, z, top, b < 0.3 ? GRASS : MOSS); if (getW(x, z, top + 1) === undefined && hash(x, top, z, 30) < 0.5) setW(x, z, top + 1, pick(PLANTS)); }
  }
  if (top + 9 < H - GY && o.roofTrees) for (let i = 0; i < o.roofTrees; i++) tree(ri(x0 + 3, x1 - 3), ri(z0 + 3, z1 - 3), top + 1, ri(3, 5), 2);
  return { faces, top };
}

// ESCADA DE INCÊNDIO na fachada: plataformas sob as janelas e lances em ziguezague entre elas
const FE = { plat: def('sacada_ferro').ids, a: def('escada_ferro_a').ids, b: def('escada_ferro_b').ids };
// descobre, para cada rotação, para que lado (+t ou -t ao longo da fachada) o lance "a" sobe: mede o 1º e o último degrau
function stairGoesPlus(id, along) {
  const bs = MM.box[id].filter((b) => !b.nc); const c = (b) => (along === 'x' ? b.b[0] + b.b[3] : b.b[2] + b.b[5]) / 2;
  const lo = bs.reduce((m, b) => (b.b[1] < m.b[1] ? b : m)), hi = bs.reduce((m, b) => (b.b[1] > m.b[1] ? b : m));
  return c(hi) > c(lo);
}
function fireEscape(x, z0, nx, floors, t0) {                                   // fachada ao longo de z, normal (nx, 0); colunas z0+t0 .. z0+t0+5
  const r = FRONTK(nx, 0), ox = x + nx, aPlus = stairGoesPlus(FE.a[r], 'z');
  for (let f = 1; f < floors; f++) {
    const y = f * FH + 1, plus = f % 2 === 1, skip = plus ? 1 : 4;
    for (let t = 0; t < 6; t++) if (t !== skip || f === floors - 1) setW(ox, z0 + t0 + t, y, FE.plat[r]);
    if (f === floors - 1) break;
    const id = (plus === aPlus ? FE.a : FE.b)[r];
    for (let i = 0; i < 4; i++) setW(ox, z0 + t0 + (plus ? 1 + i : 4 - i), y + i, id);
  }
}

// ÁRVORE grande "de bloco": tronco (às vezes 2×2), galhos e copa irregular em camadas
function tree(x, z, y0, h, r, fat) {
  for (let y = y0; y < y0 + h; y++) { setW(x, z, y, LOG); if (fat) { setW(x + 1, z, y, LOG); setW(x, z + 1, y, LOG); setW(x + 1, z + 1, y, LOG); } }
  const cy = y0 + h, cx = x + (fat ? 0.5 : 0), cz = z + (fat ? 0.5 : 0);
  for (let i = 0; i < (fat ? 4 : 2); i++) {                                     // galhos
    const a = i * Math.PI / 2 + rnd(), L = ri(2, r);
    for (let s = 1; s <= L; s++) setW(Math.round(cx + Math.cos(a) * s), Math.round(cz + Math.sin(a) * s), cy - 2 + Math.floor(s / 2), LOG);
  }
  for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) for (let dy = -2; dy <= Math.ceil(r * 0.75); dy++) {
    const X = Math.round(cx + dx), Z = Math.round(cz + dz), Y = cy + dy;
    if (X < 0 || Z < 0 || X >= LW || Z >= LD || Y >= H - GY) continue;
    const d = Math.hypot(dx / (r + 0.5), dz / (r + 0.5), (dy - 0.3) / (r * 0.75 + 0.3)) + (hash(X, Y, Z, 31) - 0.5) * 0.45;
    if (d < 1 && getW(X, Z, Y) === undefined) setW(X, Z, Y, LEAVES);
  }
}

// ---- oeste (fachada para +x, na avenida) ----
const W1 = building({ x0: 18, x1: 41, z0: 2, z1: 28, floors: 8, kind: 'brick', front: [1, 0], roofTrees: 2 });
const W2 = building({ x0: 12, x1: 41, z0: 31, z1: 62, floors: 13, kind: 'tower', front: [1, 0], collapse: [41, 60, 50, 7] });
const W3 = building({ x0: 16, x1: 41, z0: 81, z1: 108, floors: 5, kind: 'garage', front: [1, 0], roofTrees: 3 });
const W4 = building({ x0: 14, x1: 41, z0: 112, z1: 147, floors: 7, kind: 'stone', front: [1, 0], collapse: [41, 147, 26, 9], roofTrees: 2 });
// ---- leste (fachada para -x) ----
const E1 = building({ x0: 68, x1: 93, z0: 2, z1: 24, floors: 14, kind: 'tower', front: [-1, 0] });
const E2 = building({ x0: 68, x1: 90, z0: 27, z1: 62, floors: 9, kind: 'brick', front: [-1, 0], roofTrees: 2 });
const E3 = building({ x0: 68, x1: 88, z0: 81, z1: 116, floors: 8, kind: 'brick', front: [-1, 0], collapse: [88, 100, 30, 6], roofTrees: 1 });
const E4 = building({ x0: 68, x1: 96, z0: 120, z1: 147, floors: 12, kind: 'tower', front: [-1, 0], collapse: [80, 147, 46, 8] });
fireEscape(41, 2, 1, 8, 3); fireEscape(41, 2, 1, 8, 15);
fireEscape(68, 27, -1, 9, 4); fireEscape(68, 27, -1, 9, 22);
fireEscape(68, 81, -1, 8, 6); fireEscape(68, 81, -1, 8, 24);
// carros esquecidos dentro do estacionamento (um por vaga, em alguns andares)
const CARS = ['carro_verm', 'carro_azul', 'carro_branco', 'carro_amarelo', 'carro_verde', 'carro_queimado', 'carro_sem_rodas', 'carro_capo_aberto', 'taxi_abandonado', 'picape_abandonada', 'van_branca'];
for (let f = 0; f < 5; f++) for (let z = 84; z <= 102; z += 3) if (rnd() < 0.55) tryBox(pick(CARS), pick([20, 32]), z, f * FH + 1, pick([1, 3]), new Set([C.conc_sujo, C.asfalto_rach]));

// ======================================================================================
// VIADUTOS de concreto cruzando a avenida (um quebrado no meio, com mato e árvore em cima)
// ======================================================================================
function overpass(z0, z1, y, gap) {
  for (const px of [AV.w0 + 2, AV.w1 - 3]) for (let x = px; x <= px + 1; x++) for (let z = z0 + 1; z <= z0 + 2; z++) for (let yy = 1; yy < y; yy++) { setW(x, z, yy, yy <= 2 ? C.conc_musgo : C.conc_sujo); WALL.set(K(x, z, yy), [x === px ? -1 : 1, 0]); }
  for (let x = AV.w0 - 4; x <= AV.w1 + 4; x++) {
    const broken = gap && x >= gap[0] && x <= gap[1], ragged = gap && (x === gap[0] - 1 || x === gap[1] + 1);
    for (let z = z0; z <= z1; z++) {
      if (broken || (ragged && hash(x, y, z, 40) < 0.5)) continue;
      setW(x, z, y, C.conc_sujo); setW(x, z, y - 1, z === z0 || z === z1 ? C.conc_sujo : (hash(x, y, z, 41) < 0.5 ? C.conc_musgo : C.conc_sujo));
      if (z === z0 || z === z1) setW(x, z, y + 1, C.conc_sujo);                                           // mureta
      else if (blob(x, y, z, 42, 2) < 0.55) { setW(x, z, y, blob(x, y, z, 43, 2) < 0.35 ? GRASS : MOSS); if (hash(x, y, z, 44) < 0.55) setW(x, z, y + 1, pick(PLANTS)); }
      if (z > z0 && z < z1 && hash(x, y - 2, z, 45) < 0.3) setW(x, z, y - 2, def('hera_teto').ids[ri(0, 3)]);   // hera caindo por baixo
    }
    if (!broken) { if (hash(x, 0, z0, 46) < 0.6) setW(x, z0 - 1, y - 1, def('trepadeira').ids[FRONTK(0, -1)]); if (hash(x, 0, z1, 46) < 0.6) setW(x, z1 + 1, y - 1, def('trepadeira').ids[FRONTK(0, 1)]); }
  }
  if (gap) for (let x = gap[0] - 1; x <= gap[1] + 1; x += gap[1] - gap[0] + 2) for (let z = z0 + 1; z < z1; z++) if (hash(x, y + 2, z, 47) < 0.6) setW(x, z, y + 2, def('arame_farpado').ids[FRONTK(0, 1)]);
}
overpass(92, 97, 12, [53, 56]);
tree(AV.w0 + 6, 95, 13, 3, 2);
overpass(136, 140, 17, null);

// ======================================================================================
// RUA: árvores, carros e ônibus enferrujados, barricada, postes, semáforos
// ======================================================================================
for (const [x, z, h, r, fat] of [[45, 8, 7, 4, true], [63, 20, 6, 3], [46, 40, 8, 4, true], [62, 52, 5, 3], [47, 84, 6, 3], [63, 110, 7, 4, true], [45, 124, 6, 3], [62, 145, 5, 3], [58, 34, 5, 3],
  [7, 10, 6, 3], [5, 45, 7, 4, true], [8, 95, 6, 3], [6, 130, 6, 4], [100, 40, 6, 3], [102, 90, 7, 4, true], [101, 132, 6, 3], [30, 71, 5, 3], [88, 71, 6, 3]]) {
  for (let dx = 0; dx <= (fat ? 1 : 0); dx++) for (let dz = 0; dz <= (fat ? 1 : 0); dz++) setW(x + dx, z + dz, 0, DIRT);
  tree(x, z, 1, h, r, fat);
}
const VEH = [['onibus', 51, 28, 0], ['onibus', 57, 122, 2], ['carro_verm', 50, 12, 0], ['picape_abandonada', 57, 18, 2], ['carro_azul', 51, 46, 0], ['van_branca', 58, 58, 2],
  ['carro_amarelo', 57, 82, 2], ['carro_sem_rodas', 50, 86, 0], ['taxi_abandonado', 58, 104, 2], ['carro_queimado', 50, 112, 0], ['carro_capo_aberto', 51, 132, 0], ['carro_verde', 58, 140, 2],
  ['picape_abandonada', 50, 60, 0], ['carro_branco', 20, 70, 1], ['carro_verm', 90, 72, 3], ['caminhao_militar', 84, 69, 3]];
for (const [k0, x, z, k] of VEH) if (!tryBox(k0, x, z, 1, k)) tryBox(k0, x, z + 3, 1, k);
// barricada militar atravessando a avenida (com passagem), arame farpado em cima e alambrado
for (let x = AV.r0; x <= AV.r1; x += 2) { if (x === 53 || x === 55) continue; if (tryBox('barreira_concreto', x, 118, 1, 0)) setW(x, 118, 2, def('arame_farpado').ids[0]); }
for (let x = AV.w0; x < AV.r0; x++) tryBox('alambrado', x, 118, 1, 0);
for (let x = AV.r1 + 1; x <= AV.w1; x++) tryBox('alambrado', x, 118, 1, 0);
for (let z = 6; z < LD; z += 16) { tryBox(hash(0, 0, z, 50) < 0.3 ? 'poste_luz_caido' : 'poste_luz', AV.w0 + 1, z, 1, 1); tryBox('poste_luz', AV.w1 - 1, z + 8, 1, 3); }
tryBox('semaforo', AV.w0 + 1, CR.w0 - 3, 1, 1); tryBox('semaforo', AV.w1 - 1, CR.w1 + 1, 1, 3);
for (const [k0, x, z, k] of [['cacamba', 46, 70, 0], ['hidrante', 47, 30, 0], ['lixeira_tombada', 62, 44, 1], ['entulho_pilha', 63, 100, 0], ['sacos_lixo', 45, 100, 0], ['pneus_pilha', 62, 130, 0], ['cone', 52, 116, 0], ['cone', 59, 116, 0], ['orelhao', 46, 140, 1], ['abrigo_onibus', 45, 56, 1]]) tryBox(k0, x, z, 1, k);

// ======================================================================================
// NATUREZA: hera nas fachadas, musgo na base, mato por toda parte, pisos velhos com mato e hera no teto
// ======================================================================================
const TREP = def('trepadeira').ids, HERA_TETO = def('hera_teto').ids;
const seenCol = new Set();
for (const [k, n] of WALL) {
  if (!n) continue;
  const [x, z, y] = unK(k), ck = x + ',' + z; if (seenCol.has(ck)) continue; seenCol.add(ck);
  if (hash(x, 0, z, 60) > 0.34) continue;
  const hgt = 3 + Math.floor(hash(x, 1, z, 61) ** 0.7 * 34);                          // cortinas de hera de até ~37 blocos
  for (let yy = 1; yy <= hgt; yy++) {
    const ox = x + n[0], oz = z + n[1];
    if (!solid(getW(x, z, yy))) continue;                                             // janela: a hera passa por cima
    if (getW(ox, oz, yy) !== undefined) { if (yy > 2) break; continue; }
    setW(ox, oz, yy, TREP[FRONTK(n[0], n[1])]);
  }
}
// decalques (pichações, rachaduras, infiltração) no térreo
const DECALS = ['graf_fuja', 'graf_x', 'rachadura_parede', 'umidade_parede', 'umidade_parede', 'cartaz_procura'].map((k0) => def(k0).ids);
for (const [k, n] of WALL) {
  if (!n) continue;
  const [x, z, y] = unK(k); if (y < 1 || y > 3 || hash(x, y, z, 62) > 0.06) continue;
  if (getW(x + n[0], z + n[1], y) === undefined) setW(x + n[0], z + n[1], y, DECALS[Math.floor(hash(x, y, z, 63) * DECALS.length)][FRONTK(n[0], n[1])]);
}
// pisos internos: tufos de capim, musgo e hera pendurada do teto
const INDOOR = [11, 11, MM.plantK.grama_s, MM.plantK.moita].filter(Boolean);
for (const [k, id] of [...M]) {
  if (id !== C.piso_ruina && id !== C.taco_velho) continue;
  const [x, z, y] = unK(k); if (getW(x, z, y + 1) !== undefined) continue;
  let ceil = 0; for (let yy = y + 2; yy <= y + 7; yy++) if (getW(x, z, yy) !== undefined) { ceil = yy; break; }
  const h = hash(x, y, z, 64);
  if (h < (ceil ? 0.05 : 0.25)) { if (blob(x, y, z, 65, 2) < 0.4) M.set(k, MOSS); setW(x, z, y + 1, pick(INDOOR)); }
  else if (ceil >= y + 4 && getW(x, z, ceil - 1) === undefined && hash(x, ceil, z, 66) < 0.07) setW(x, z, ceil - 1, HERA_TETO[ri(0, 3)]);
}
// mato no chão livre (rua, calçada, terrenos) — denso, como a referência
for (let x = 0; x < LW; x++) for (let z = 0; z < LD; z++) {
  if (getW(x, z, 1) !== undefined) continue;
  const g = getW(x, z, 0), h = hash(x, 5, z, 67);
  const p = g === GRASS ? 0.62 : g === DIRT ? 0.45 : g === C.asfalto_rach ? 0.1 : g === C.calcada_q ? 0.12 : 0;
  if (h < p) setW(x, z, 1, pick(PLANTS));
}

// ======================================================================================
// TERRENO: aplaina, aplica a metrópole, grava o mundo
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
const MARGIN = 12;
for (let u = -MARGIN; u < LW + MARGIN; u++) for (let v = -MARGIN; v < LD + MARGIN; v++) {
  const x = SITE.x + u, z = SITE.z + v, d = fc(x >> 4, z >> 4), g0 = groundO(x, z);
  const dd = Math.max(u < 0 ? -u : u >= LW ? u - LW + 1 : 0, v < 0 ? -v : v >= LD ? v - LD + 1 : 0);
  const t = Math.min(1, dd / MARGIN), s = t * t * (3 - 2 * t), th = Math.round(GY * (1 - s) + g0 * s);
  for (let y = Math.max(1, th - 4); y < th; y++) { const i = idx(x, y, z); if (d[i] === 0 || d[i] === 10 || MM.plants[d[i]] !== undefined || (d[i] >= 11 && d[i] <= 14) || d[i] === 5 || d[i] === 6) d[i] = DIRT; }
  d[idx(x, th, z)] = GRASS;
  for (let y = th + 1; y < H; y++) d[idx(x, y, z)] = 0;
  if (dd > 0 && hash(x, 9, z, 99) < 0.45) d[idx(x, th + 1, z)] = pick(PLANTS);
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
const NAME = 'Metrópole Retomada';
world.zones = (world.zones || []).filter((z) => z.n !== NAME).concat([{ n: NAME, x0: SITE.x - 6, z0: SITE.z - 6, x1: SITE.x + LW + 6, z1: SITE.z + LD + 6 }]);
world.id = 'w_chale_neve_v11';
world.name = 'Chalé na Neve + Praia + Cidade + Metrópole';
const spawn = { x: SITE.x + 46.5, y: GY + 1.01, z: SITE.z + LD - 3.5 };
world.marks = (world.marks || []).filter((m) => m.n !== NAME).concat([{ n: NAME, ...spawn }]);
world.player = { ...spawn, yaw: 0, pitch: 0.02, fly: false };
world.timeA = 1.25;
world.updatedAt = world.createdAt;
fs.writeFileSync(DST, JSON.stringify(world));
console.log('metrópole em', SITE.x, SITE.z, '· blocos', nBlocks, '· edições', nEd, '· móveis com loot', conts.length, '·', (fs.statSync(DST).size / 1024).toFixed(0), 'KB');
