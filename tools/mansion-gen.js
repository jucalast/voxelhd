'use strict';
/* tools/mansion-gen.js — gerador da mansão (FERRAMENTA de build; NÃO faz parte do jogo). Usado por build-mansion-world.js
   Lote local: u (leste-oeste) -32..32, v (profundidade; frente = +v) -25..27, y relativo ao chão (0 = topo do terreno) -6..26.
   Partes: salão central de 3 andares, duas alas de 2 andares, 4 torres com escadas, pórtico com colunas e frontão,
   jardim com fontes e muro com portão, porão com cofre. Cada mansão tem uma rotação (0..3) e o terreno do lote é nivelado. */
function mansionModule(env) {
  const { hash, heightAt, SEA, H } = env;
  const abs = Math.abs, min = Math.min, max = Math.max;
  const ST_E = 62, ST_W = 63, ST_S = 64, ST_N = 65, SLAB_M = 60, SLAB_MT = 61, SLAB_W = 66, SLAB_WT = 67, CH_E = 68, CH_W = 69, CH_S = 70, CH_N = 71;   // escadas/lajes de mármore e mogno (ids do jogo)
  const MARBLE = 33, PILLAR = 34, TILE = 35, CARPET = 36, GOLD = 37, IRON = 38, DIAM = 39, DARK = 40, VITRAL = 41;
  const GLASS = 9, LANTERN = 29, SHELF = 17, BENCH = 18, FURN = 19, BRICK = 25, LEAVES = 6, WATER = 10, WOOL_R = 26, WOOL_W = 28;
  const U0 = -32, U1 = 32, V0 = -25, V1 = 27, YB = -6, YT = 26, R = 36;
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------- onde ficam as mansões ---------- */
  const cache = new Map();
  let spawnM = null, spawnDone = false;
  function siteOk(mx, mz) {                                   // terreno firme, plano o bastante e fora d'água/montanha
    let lo = 999, hi = -1, sum = 0, n = 0;
    for (let du = -30; du <= 30; du += 15) for (let dv = -24; dv <= 24; dv += 12) {
      const h = heightAt(mx + du, mz + dv); lo = min(lo, h); hi = max(hi, h); sum += h; n++;
    }
    if (lo <= SEA + 4 || hi - lo > 14 || hi > 54) return null;
    return min(Math.round(sum / n), 52);
  }
  const mk = (x, z, gy, extra) => Object.assign({ x, z, gy, rot: Math.floor(hash(x, z, 303) * 4) }, extra);
  function cellMansion(cx, cz) {
    const k = cx + ',' + cz;
    if (cache.has(k)) return cache.get(k);
    let res = null;
    if (hash(cx, cz, 300) < 0.45) {
      for (let t = 0; t < 8 && !res; t++) {
        const mx = cx * 512 + 70 + Math.floor(hash(cx * 16 + t, cz, 301) * 372), mz = cz * 512 + 70 + Math.floor(hash(cx, cz * 16 + t, 302) * 372);
        const gy = siteOk(mx, mz);
        if (gy !== null) res = mk(mx, mz, gy);
      }
    }
    cache.set(k, res);
    return res;
  }
  function spawnMansion() {                                   // sempre existe uma perto do ponto inicial (75..170 blocos)
    if (spawnDone) return spawnM;
    spawnDone = true;
    for (let t = 0; t < 120 && !spawnM; t++) {
      const a = hash(t, 0, 310) * 6.2832, r = 75 + (t % 16) * 6 + hash(t, 1, 311) * 20;
      const mx = Math.floor(8 + Math.sin(a) * r), mz = Math.floor(8 + Math.cos(a) * r), gy = siteOk(mx, mz);
      if (gy !== null) spawnM = mk(mx, mz, gy, { spawn: true });
    }
    return spawnM;
  }
  function near(wx, wz, r) {                                  // mansões cujo lote pode alcançar a janela (wx±r, wz±r)
    const out = [], seen = new Set();
    const add = (m) => { if (m && !seen.has(m.x + ',' + m.z) && abs(m.x - wx) <= r + R && abs(m.z - wz) <= r + R) { seen.add(m.x + ',' + m.z); out.push(m); } };
    add(spawnMansion());
    for (let cx = Math.floor((wx - r - R) / 512); cx <= Math.floor((wx + r + R) / 512); cx++)
      for (let cz = Math.floor((wz - r - R) / 512); cz <= Math.floor((wz + r + R) / 512); cz++) add(cellMansion(cx, cz));
    return out;
  }
  function reset() { cache.clear(); spawnM = null; spawnDone = false; }

  /* ---------- coordenadas ---------- */
  function toLocal(m, x, z) {
    const dx = x - m.x, dz = z - m.z;
    return m.rot === 0 ? [dx, dz] : m.rot === 1 ? [dz, -dx] : m.rot === 2 ? [-dx, -dz] : [-dz, dx];
  }
  function toWorld(m, u, v) {                                 // inverso de toLocal
    return m.rot === 0 ? [m.x + u, m.z + v] : m.rot === 1 ? [m.x - v, m.z + u] : m.rot === 2 ? [m.x - u, m.z - v] : [m.x + v, m.z - u];
  }
  function lotDist(m, x, z) {                                 // distância (chebyshev) até o lote; 0 = dentro
    const [u, v] = toLocal(m, x, z);
    return max(u < U0 ? U0 - u : u > U1 ? u - U1 : 0, v < V0 ? V0 - v : v > V1 ? v - V1 : 0);
  }
  function adjust(list, x, z, base) {                         // nivela o terreno do lote e suaviza as bordas (9 blocos)
    for (const m of list) {
      const d = lotDist(m, x, z);
      if (d === 0) return m.gy;
      if (d < 9) { const t = d / 9, s = t * t * (3 - 2 * t); return Math.round(m.gy * (1 - s) + base * s); }
    }
    return base;
  }
  const inside = (list, x, z, margin) => list.some((m) => lotDist(m, x, z) <= margin);

  /* ---------- peças ---------- */
  function hipRoof(u, v, y, u0, u1, v0, v1, y0, cap) {       // telhado de quatro águas (casca de 2 blocos)
    const du = min(u - u0, u1 - u), dv = min(v - v0, v1 - v);
    if (du < 0 || dv < 0) return undefined;
    const ys = y0 + min(du, dv, cap);
    return (y === ys || y === ys - 1) ? TILE : undefined;
  }
  const winRow = (y) => y >= 1 && (y % 5 === 2 || y % 5 === 3);
  function wallCell(w, y, front) {
    if (winRow(y) && mod(w, 4) === 2) return front ? VITRAL : GLASS;
    if (y >= 1 && mod(w, 6) === 0) return PILLAR;
    return MARBLE;
  }

  // aberturas (portas e arcos) valem sobre qualquer parede
  function opening(u, v, y) {
    const au = abs(u), av = abs(v);
    if (v === 13 && au <= 2 && y >= 1 && y <= 4 && !(au === 2 && y === 4)) return true;       // porta principal
    if (v === 13 && au <= 1 && y >= 6 && y <= 8) return true;                                  // porta da sacada
    if (v === -13 && au <= 1 && y >= 1 && y <= 3) return true;                                 // porta dos fundos
    if (au === 11 && av <= 2 && ((y >= 1 && y <= 4) || (y >= 6 && y <= 9))) return true;       // arcos salão <-> alas
    if (au === 19 && av <= 1 && ((y >= 1 && y <= 3) || (y >= 6 && y <= 8))) return true;       // portas internas das alas
    if ((v === 10 || v === 11 || v === -10 || v === -11) && abs(au - 26) <= 1 && y >= 1 && y <= 3) return true;   // ala <-> torre
    if (y === 0 && u >= -9 && u <= -7 && v >= -8 && v <= -4) return true;                      // abertura da escada do porão
    if (y === 5 && u >= 7 && u <= 9 && v >= -10 && v <= -7) return true;                       // abertura da escada 1o -> 2o andar
    if (y === 10 && u >= -9 && u <= -7 && v >= -10 && v <= -7) return true;                   // abertura da escada 2o -> 3o andar
    return false;
  }

  function basement(u, v, y) {
    if (v === -12 && abs(u) <= 8 && (y === -5 || y === -4) && mod(u, 2) === 0) return [GOLD, IRON, DIAM][mod(u / 2 + 4, 3)];   // cofre
    if (abs(u) === 6 && mod(v, 6) === 0 && y >= -5) return PILLAR;
    if (y === -1 && mod(u, 8) === 0 && mod(v, 8) === 0) return LANTERN;
    return 0;
  }

  function hall(u, v, y) {
    const roof = hipRoof(u, v, y, -12, 12, -14, 14, 15, 6);
    if (roof !== undefined) return roof;
    const au = abs(u), av = abs(v);
    if (au > 11 || av > 13) return undefined;
    if (y < 0) {                                                                // porão
      if (y < -6) return undefined;
      if (y === -6 || au === 11 || av === 13) return MARBLE;
      if (u >= -9 && u <= -7) { const j = v + 9; if (j >= 1 && j <= 5 && y <= -j) return y === -j ? ST_N : MARBLE; }   // degraus (descem para +v)
      return basement(u, v, y);
    }
    if (au === 11 || av === 13) return y <= 14 ? wallCell(au === 11 ? v : u, y, av === 13 && v > 0) : undefined;
    if (y === 0) return au <= 2 ? CARPET : MARBLE;
    if (y === 5) return DARK;
    if (y === 10 || y === 15) return MARBLE;
    if (y > 15) return undefined;
    // degraus 1o -> 2o andar (leste) e 2o -> 3o (oeste): sobem para +v
    if (u >= 7 && u <= 9) { const k = v + 11; if (k >= 1 && k <= 5 && y >= 1 && y <= k) return y === k ? ST_S : MARBLE; }
    if (u >= -9 && u <= -7) { const k = v + 11; if (k >= 1 && k <= 5 && y >= 6 && y <= 5 + k) return y === 5 + k ? ST_S : MARBLE; }
    if (au === 4 && (v === -8 || v === 0 || v === 8) && (y === 4 || y === 9 || y === 14)) return LANTERN;   // lustres
    if (v === 12 && au >= 4 && au <= 10 && ((y >= 6 && y <= 8) || (y >= 11 && y <= 13))) return SHELF;     // estantes
    return 0;
  }

  function wingDecor(s, au, v, y) {
    const f = y < 5 ? 0 : 1, yy = y - 5 * f, near = au <= 18;
    if (yy === 4 && mod(au, 4) === 2 && mod(v, 6) === 0) return LANTERN;
    if (f === 0) {
      if (s < 0) {
        if (near) { if (abs(v) === 9 && yy <= 3) return SHELF; if (au === 15 && abs(v) <= 4 && yy === 1) return SLAB_W; if (au === 16 && abs(v) <= 4 && v % 2 === 0 && yy === 1) return s < 0 ? CH_W : CH_E; }           // biblioteca: mesa de leitura e poltronas
        else {                                                                                                                      // cozinha
          if (au === 25 && abs(v) === 8 && yy === 1) return FURN;
          if (au === 25 && abs(v) === 7 && yy === 1) return BENCH;
          if (au === 22 && abs(v) <= 3 && yy === 1) return DARK;
        }
      } else if (near) { if (au >= 14 && au <= 17 && abs(v) <= 1 && yy === 1) return SLAB_W;                                          // sala de jantar: mesa
        if (au >= 14 && au <= 17 && abs(v) === 3 && yy === 1) return v < 0 ? CH_S : CH_N; }                                 // cadeiras voltadas para a mesa
      else {                                                                                                                        // armaria
        if (au === 26 && mod(v, 3) === 0 && abs(v) <= 6 && yy === 1) return v === 0 ? GOLD : IRON;
        if (au === 26 && v === 0 && yy === 2) return LANTERN;
      }
    } else {
      if (s < 0 && near && (au === 13 || au === 14) && abs(v) === 6 && yy === 1) return au === 13 ? WOOL_W : WOOL_R;               // quartos
      if (s > 0 && !near && (au === 24 || au === 25) && abs(v) === 6 && yy === 1) return au === 24 ? WOOL_W : WOOL_R;
      if (s > 0 && near && abs(v) === 9 && yy <= 3) return SHELF;                                                                   // escritório
      if (s < 0 && !near && au === 26 && abs(v) <= 7 && yy <= 2) return SHELF;                                                      // galeria
    }
    return 0;
  }
  function wing(u, v, y) {
    const au = abs(u), s = u < 0 ? -1 : 1;
    const rr = hipRoof(au, v, y, 12, 28, -11, 11, 10, 3);
    if (rr !== undefined) return rr;
    if (au < 12 || au > 27 || abs(v) > 10 || y > 10) return undefined;
    if (au === 27 || abs(v) === 10) return wallCell(au === 27 ? v : u, y, false);
    if (au === 19 && y <= 9 && y !== 5) return MARBLE;
    if (y === 0) return near18(au) ? DARK : MARBLE;
    if (y === 5) return DARK;
    if (y === 10) return MARBLE;
    return wingDecor(s, au, v, y);
  }
  const near18 = (au) => au <= 18;

  const TOW = [[-26, 14], [26, 14], [-26, -14], [26, -14]];
  function tower(u, v, y) {
    for (let i = 0; i < 4; i++) {
      const cu = TOW[i][0], cv = TOW[i][1], du = u - cu, dv = v - cv, m = max(abs(du), abs(dv));
      if (m > 3) continue;
      if (y >= 19) {                                                            // telhado piramidal + pináculo
        const ys = 20 + (3 - m);
        if (y === ys || y === ys - 1) return TILE;
        if (m === 0 && y >= 24 && y <= 25) return PILLAR;
        if (m === 0 && y === 26) return LANTERN;
        if (y > ys) return undefined;
      }
      if (y < 0) return undefined;
      if (m === 3) return abs(du) === 3 && abs(dv) === 3 ? PILLAR : ((winRow(y) && (du === 0 || dv === 0)) ? VITRAL : MARBLE);
      const side = cv > 0 ? 1 : -1;                                            // a porta fica na face voltada para a ala
      if (y === 0) return MARBLE;
      for (let f = 0; f < 3; f++) {                                            // lances de escada alternando o lado
        const b = 5 * f, row = (f % 2 === 0 ? 2 : -2) * side;
        if (dv === row && du >= -2 && du <= 2) {
          const k = du + 3;
          if (y >= b + 1 && y <= b + k) return y === b + k ? ST_E : MARBLE;
          if (y === b + 5 && du <= 1) return 0;                                 // abertura da laje acima dos degraus
        }
      }
      if (y === 5 || y === 10 || y === 15) return DARK;
      if (du === 0 && dv === 0 && (y === 4 || y === 9 || y === 14 || y === 19)) return LANTERN;
      return 0;
    }
    return undefined;
  }

  function portico(u, v, y) {
    if (abs(u) > 12 || v < 14 || v > 19) return undefined;
    if (y === 0 || y === 5 || y === 10) return MARBLE;
    if (y === 6 && (v === 19 || abs(u) === 12)) return MARBLE;                  // balaustrada da sacada
    if (v === 18 && y >= 1 && y <= 9 && abs(u) <= 10 && mod(u + 10, 4) === 0) return PILLAR;
    if (v >= 18 && y >= 11 && y <= 14 && abs(u) <= 12 - 3 * (y - 10)) return MARBLE;   // frontão triangular
    return y >= 1 && y <= 9 ? 0 : undefined;
  }

  function grounds(u, v, y) {
    const au = abs(u);
    if ((au === 32 || v === -25 || v === 27) && y >= 1 && y <= 5) {             // muro com pilares, lanternas e portão
      if (v === 27 && au <= 2) return 0;
      const w = au === 32 ? v + 25 : u + 32, post = (v === 27 && au === 3) || mod(w, 8) === 0;
      if (y <= 2) return MARBLE;
      if (post) return y <= 3 ? PILLAR : (y === 4 ? LANTERN : undefined);
      return undefined;
    }
    if (y === 0 && v >= 20 && v <= 27 && au <= 2) return BRICK;                 // caminho do portão ao pórtico
    for (const fu of [-8, 8]) {                                                  // fontes
      const du = u - fu, dv = v - 23, m = max(abs(du), abs(dv));
      if (m <= 2 && y >= 0) {
        if (m === 2) return y <= 1 ? MARBLE : undefined;
        if (du === 0 && dv === 0) return y <= 3 ? (y === 0 ? WATER : PILLAR) : (y === 4 ? LANTERN : undefined);
        return y === 0 ? WATER : undefined;
      }
    }
    if (v === 20 && au >= 4 && au <= 14 && y >= 1 && y <= 2) return LEAVES;     // sebes
    if (y >= 1 && y <= 3 && au === 3 && (v === 22 || v === 26) && v !== 27) return y <= 2 ? PILLAR : LANTERN;   // postes de luz
    return undefined;
  }

  function cell(u, v, y) {
    if (u < U0 || u > U1 || v < V0 || v > V1 || y < YB || y > YT) return -1;
    if (opening(u, v, y)) return 0;
    let r;
    if ((r = tower(u, v, y)) !== undefined) return r;
    if ((r = wing(u, v, y)) !== undefined) return r;
    if ((r = hall(u, v, y)) !== undefined) return r;
    if ((r = portico(u, v, y)) !== undefined) return r;
    if ((r = grounds(u, v, y)) !== undefined) return r;
    return -1;
  }

  function blockAt(m, wx, wy, wz) { const [u, v] = toLocal(m, wx, wz); return cell(u, v, wy - m.gy); }
  // escreve a estrutura no chunk (data = 16*H*16) cobrindo (x0..x0+15, z0..z0+15)
  function stamp(data, x0, z0, list) {
    for (const m of list) {
      for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
        const [u, v] = toLocal(m, x0 + lx, z0 + lz);
        if (u < U0 || u > U1 || v < V0 || v > V1) continue;
        for (let y = max(1, m.gy + YB); y <= min(H - 1, m.gy + YT); y++) {
          const id = cell(u, v, y - m.gy);
          if (id !== -1) data[(y * 16 + lz) * 16 + lx] = id;
        }
      }
    }
  }
  return { near, adjust, inside, stamp, blockAt, reset, spawnMansion, toLocal, toWorld, cell, bounds: { U0, U1, V0, V1, YB, YT } };
}
if (typeof module !== 'undefined') module.exports = mansionModule;
