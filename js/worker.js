'use strict';
/* worker.js — Web Worker: geração de terreno + greedy meshing (serializado em Blob) */
/* ---------------------------------------------------------------------
   WORKER: terreno + malha
   --------------------------------------------------------------------- */
function workerMain() {
  const H = 96, SECS = 6, SEA = 24;
  const BLK = {
    1: [0, 2, 1], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [6, 6, 5], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 11, 11],
    11: [12, 12, 12], 12: [13, 13, 13], 13: [14, 14, 14], 14: [15, 15, 15],
    15: [16, 16, 16], 16: [17, 17, 17], 17: [8, 8, 18], 18: [19, 8, 20], 19: [22, 22, 21],
    20: [23, 23, 23], 21: [24, 24, 24], 22: [25, 25, 25], 23: [26, 26, 26],
    24: [27, 27, 27], 25: [28, 28, 28], 26: [29, 29, 29], 27: [30, 30, 30], 28: [31, 31, 31], 29: [32, 32, 32],
    30: [33, 33, 33], 31: [34, 34, 34], 32: [36, 36, 35],
    33: [37, 37, 37], 34: [38, 38, 39], 35: [40, 40, 40], 36: [41, 41, 41], 37: [42, 42, 42], 38: [43, 43, 43], 39: [44, 44, 44], 40: [45, 45, 45], 41: [46, 46, 46]   // mansão
  };
  const PART_MATS = [7, 8, 25, 33, 40, 16, 35, 24], PART0 = 42, DOOR0 = 90, PART1 = 97;   // duplicado de config.js (42..89 lajes/escadas, 90..97 portas)
  BLK[98] = [49, 49, 49]; BLK[99] = [50, 50, 50];
  for (let i = 90; i < 94; i++) BLK[i] = [45, 45, 47];
  for (let i = 94; i < 98; i++) BLK[i] = [45, 45, 48];
  const DOOR_BOX = [[0, 0, 0, 1, 1, .19], [0, 0, .81, 1, 1, 1], [0, 0, 0, .19, 1, 1], [.81, 0, 0, 1, 1, 1]];
  for (let m = 0; m < PART_MATS.length; m++) for (let k = 0; k < 6; k++) BLK[PART0 + m * 6 + k] = BLK[PART_MATS[m]];
  const STAIR_UP = [[.5, .5, 0, 1, 1, 1], [0, .5, 0, .5, 1, 1], [0, .5, .5, 1, 1, 1], [0, .5, 0, 1, 1, .5]];
  function partBoxes(id) {
    if (id >= DOOR0) return [DOOR_BOX[(id - DOOR0) & 3]];
    const k = (id - PART0) % 6;
    if (k === 0) return [[0, 0, 0, 1, .5, 1]];
    if (k === 1) return [[0, .5, 0, 1, 1, 1]];
    return [[0, 0, 0, 1, .5, 1], STAIR_UP[k - 2]];
  }
  const TR = new Uint8Array(256); // transparentes p/ culling de faces
  TR[0] = TR[6] = TR[9] = TR[10] = TR[11] = TR[12] = TR[13] = TR[14] = TR[30] = 1;
  for (let i = PART0; i <= PART1; i++) TR[i] = 1;        // lajes/escadas não vedam as faces vizinhas
  const PLANT_LAYER = { 11: 12, 12: 13, 13: 14, 14: 15, 30: 33 };

  let SEED = 0;
  function hash(x, z, s) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul((s | 0) + SEED, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vnoise(x, z, s) {
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(x0, z0, s), b = hash(x0 + 1, z0, s), c = hash(x0, z0 + 1, s), d = hash(x0 + 1, z0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, s, o) {
    let a = 0.5, t = 0, n = 0;
    for (let i = 0; i < o; i++) { t += vnoise(x, z, s + i) * a; n += a; a *= 0.5; x *= 2; z *= 2; }
    return t / n;
  }
  function heightAt(x, z) {
    const n1 = fbm(x / 120, z / 120, 1, 4);
    const n2 = fbm(x / 40, z / 40, 20, 3);
    const ridge = Math.abs(fbm(x / 220, z / 220, 40, 3) * 2 - 1);
    const mount = Math.pow(1 - ridge, 4);
    const h = 27 + (n1 - 0.5) * 26 + (n2 - 0.5) * 8 + mount * 34;
    return Math.max(2, Math.min(H - 14, Math.floor(h)));
  }
  function ore(x, y, z) {
    const a = x + y * 1031, b = z + y * 7919;
    if (y <= 14 && hash(a, b, 55) < 0.0014) return 23;   // diamante
    if (y <= 26 && hash(a, b, 56) < 0.0045) return 22;   // ouro
    if (y <= 46 && hash(a, b, 57) < 0.016) return 21;    // ferro
    if (hash(a, b, 58) < 0.03) return 20;                // carvão
    return 3;
  }

  // ruído de valor 3D (cavernas)
  function noise3(x, y, z, s) {
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = x - x0, fy = y - y0, fz = z - z0;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const g = (i, j, k) => hash(i + k * 1013, j + k * 3571, s);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(g(x0, z0, y0), g(x0 + 1, z0, y0), u), l(g(x0, z0 + 1, y0), g(x0 + 1, z0 + 1, y0), u), w),
      l(l(g(x0, z0, y0 + 1), g(x0 + 1, z0, y0 + 1), u), l(g(x0, z0 + 1, y0 + 1), g(x0 + 1, z0 + 1, y0 + 1), u), w),
      v);
  }
  // biomas por temperatura x umidade: 0 planície, 1 floresta, 2 deserto, 3 neve
  function biomeAt(x, z) {
    const t = fbm(x / 180, z / 180, 100, 3), m = fbm(x / 150, z / 150, 110, 3);
    if (t > 0.58 && m < 0.5) return 2;
    if (t < 0.40) return 3;
    if (m > 0.56) return 1;
    return 0;
  }
  const treeDensity = (b) => (b === 1 ? 0.03 : b === 3 ? 0.006 : b === 2 ? 0 : 0.009);

  function gen(cx, cz) {
    const data = new Uint8Array(16 * H * 16);
    const x0 = cx * 16, z0 = cz * 16;
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const wx = x0 + lx, wz = z0 + lz, h = heightAt(wx, wz), bio = biomeAt(wx, wz);
      const beach = h <= SEA + 1, peak = h > 58;
      const gravel = beach && fbm(wx / 9, wz / 9, 70, 2) > 0.62;
      let surf, sub;
      if (beach) { surf = gravel ? 15 : 4; sub = 4; }
      else if (peak) { surf = 31; sub = 3; }               // picos nevados
      else if (bio === 2) { surf = 4; sub = 4; }           // deserto
      else if (bio === 3) { surf = 31; sub = 2; }          // neve
      else { surf = 1; sub = 2; }
      const sandy = beach || (bio === 2 && !peak);
      for (let y = 0; y <= h; y++) {
        let id;
        if (y === h) id = surf;
        else if (sandy) id = y >= h - 3 ? 4 : y >= h - 6 ? 24 : 3;
        else if (peak) id = 3;
        else id = y >= h - 3 ? sub : 3;
        if (id === 3) id = ore(wx, y, wz);
        data[(y * 16 + lz) * 16 + lx] = id;
      }
      for (let y = h + 1; y <= SEA; y++) data[(y * 16 + lz) * 16 + lx] = 10;
      // cavernas: túneis (interseção de duas superfícies de ruído) + salas amplas; a superfície é preservada
      if (h > SEA + 2) {
        for (let y = 3; y <= h - 3; y++) {
          const i = (y * 16 + lz) * 16 + lx;
          if (data[i] === 0) continue;
          const a = noise3(wx / 24, y / 12, wz / 24, 200), b = noise3(wx / 24, y / 12, wz / 24, 201);
          if ((Math.abs(a - 0.5) < 0.03 && Math.abs(b - 0.5) < 0.03) || (y < 44 && noise3(wx / 32, y / 16, wz / 32, 202) > 0.8)) data[i] = 0;
        }
      }
      // vegetação rasteira: capim alto (mais denso em campinas), flores, samambaias (mais em florestas)
      if (surf === 1 && h + 1 < H) {
        const r = hash(wx, wz, 50), m = fbm(wx / 24, wz / 24, 60, 2), pT = m > 0.55 ? 0.42 : 0.07, fernP = bio === 1 ? 0.07 : 0.01;
        let id = 0;
        if (r < pT) id = 11; else if (r < pT + 0.012) id = 12; else if (r < pT + 0.024) id = 13; else if (r < pT + 0.024 + fernP) id = 14;
        if (id) data[((h + 1) * 16 + lz) * 16 + lx] = id;
      }
      // cactos no deserto
      if (bio === 2 && surf === 4 && !beach && !peak && hash(wx, wz, 52) < 0.007) {
        const ch = 1 + ((hash(wx, wz, 53) * 3) | 0);
        for (let k = 1; k <= ch && h + k < H; k++) data[((h + k) * 16 + lz) * 16 + lx] = 32;
      }
    }
    for (let tz = z0 - 2; tz < z0 + 18; tz++) for (let tx = x0 - 2; tx < x0 + 18; tx++) {
      if (hash(tx, tz, 7) >= treeDensity(biomeAt(tx, tz))) continue;
      const h = heightAt(tx, tz);
      if (h <= SEA + 1 || h > 52) continue;
      const th = 4 + ((hash(tx, tz, 8) * 3) | 0), top = h + th;
      const put = (x, y, z, id, force) => {
        const lx = x - x0, lz = z - z0;
        if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= H) return;
        const i = (y * 16 + lz) * 16 + lx;
        if (force || data[i] === 0) data[i] = id;
      };
      for (let y = top - 2; y <= top + 1; y++) {
        const r = y >= top ? 1 : 2;
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (r === 2 || y === top + 1)) continue;
          put(tx + dx, y, tz + dz, 6, false);
        }
      }
      for (let y = h + 1; y < top; y++) put(tx, y, tz, 5, true);
    }
    return data;
  }

  // ---------- Greedy mesher (sólidos | água | plantas em buffers separados) ----------
  const PW = 18;
  let pad, CX = 0, CZ = 0;
  const get = (x, y, z) => {
    if (y < 0) return 1;
    if (y >= H) return 0;
    return pad[(y * PW + (z + 1)) * PW + (x + 1)];
  };
  const sol = (x, y, z) => { const id = get(x, y, z); return id !== 0 && TR[id] === 0 ? 1 : 0; };
  const AOB = [0.42, 0.64, 0.82, 1.0];
  // luz do céu por face: 1 = exposta ao céu; menor quanto mais fundo/coberta (cavernas ficam escuras)
  const SKYF = [1.0, 0.55, 0.32, 0.2];
  const TOP = new Int16Array(PW * PW);   // y do bloco opaco mais alto de cada coluna (-1 = nenhum)
  // luz de bloco: propagacao por inundacao a partir de emissores, numa area ampliada (±7 blocos)
  const LW = 30, LO = 7;
  const EMIT = new Uint8Array(256); EMIT[29] = 7; EMIT[30] = 7; EMIT[19] = 5;   // lanterna, fogueira, fornalha
  const lightBuf = new Uint8Array(LW * LW * H), padBuf = new Uint8Array(PW * PW * H), lq = new Int32Array(LW * LW * H);
  let lpad = null, light = null;
  const c = new Int32Array(3), q = new Int32Array(3), pos = new Int32Array(3);
  const mask = new Int32Array(256);

  function aoCorner(d, u, v, s, su, sv, y0) {
    q[d] = c[d] + s; q[u] = c[u] + su; q[v] = c[v];
    const s1 = sol(q[0], q[1] + y0, q[2]);
    q[u] = c[u]; q[v] = c[v] + sv;
    const s2 = sol(q[0], q[1] + y0, q[2]);
    q[u] = c[u] + su; q[v] = c[v] + sv;
    const cc = sol(q[0], q[1] + y0, q[2]);
    return (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
  }

  function computeTop() {
    for (let pz = 0; pz < PW; pz++) for (let px = 0; px < PW; px++) {
      let y = H - 1;
      while (y >= 0) { const id = pad[(y * PW + pz) * PW + px]; if (id !== 0 && TR[id] === 0) break; y--; }
      TOP[pz * PW + px] = y;
    }
  }

  // niveis 0..7 (um a menos por bloco); blocos opacos barram a luz. light = null se nao ha emissores por perto.
  function computeLight() {
    light = null;
    let n = 0, any = false;
    const N = LW * LW * H;
    for (let i = 0; i < N; i++) if (EMIT[lpad[i]]) { if (!any) { lightBuf.fill(0); any = true; } lightBuf[i] = EMIT[lpad[i]]; lq[n++] = i; }
    if (!any) return;
    for (let h = 0; h < n; h++) {
      const i = lq[h], l = lightBuf[i];
      if (l <= 1) continue;
      const x = i % LW, t = (i - x) / LW, z = t % LW, y = (t - z) / LW;
      for (let k = 0; k < 6; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), nz = z + (k === 4 ? 1 : k === 5 ? -1 : 0);
        if (nx < 0 || nx >= LW || nz < 0 || nz >= LW || ny < 0 || ny >= H) continue;
        const j = (ny * LW + nz) * LW + nx;
        if (lightBuf[j] >= l - 1) continue;
        const id = lpad[j];
        if (id !== 0 && TR[id] === 0) continue;              // bloco opaco barra a luz
        lightBuf[j] = l - 1; lq[n++] = j;
      }
    }
    light = lightBuf;
  }

  function makeBuf() {
    const B = { vb: new Uint8Array(1 << 15), vn: 0, vcount: 0, ib: new Uint32Array(1 << 13), inn: 0 };
    B.pushV = (x, y, z, f, tu, tv, layer, light) => {
      if (B.vn + 8 > B.vb.length) { const n = new Uint8Array(B.vb.length * 2); n.set(B.vb); B.vb = n; }
      const vb = B.vb; let k = B.vn;
      vb[k++] = x * 2; vb[k++] = y * 2; vb[k++] = z * 2; vb[k++] = f; vb[k++] = tu * 2; vb[k++] = tv * 2; vb[k++] = layer; vb[k++] = light;   // meias-unidades
      B.vn = k; return B.vcount++;
    };
    B.pushI = (a, b, cc) => {
      if (B.inn + 3 > B.ib.length) { const n = new Uint32Array(B.ib.length * 2); n.set(B.ib); B.ib = n; }
      B.ib[B.inn++] = a; B.ib[B.inn++] = b; B.ib[B.inn++] = cc;
    };
    B.done = () => B.inn === 0 ? null : { vtx: B.vb.slice(0, B.vn).buffer, idx: B.ib.slice(0, B.inn).buffer, n: B.inn };
    return B;
  }

  function buildPass(y0, water) {
    const B = makeBuf();
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3, v = (d + 2) % 3;
      for (let si = 0; si < 2; si++) {
        const s = si === 0 ? 1 : -1, face = d * 2 + si;
        for (let k = 0; k < 16; k++) {
          let n = 0, has = false;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++, n++) {
            c[d] = k; c[u] = i; c[v] = j;
            const x = c[0], y = c[1] + y0, z = c[2];
            const a = get(x, y, z);
            if (a === 0 || (a === 10) !== water || (a >= 11 && a <= 14) || a === 30 || (a >= PART0 && a <= PART1)) { mask[n] = 0; continue; }
            const nb = get(x + (d === 0 ? s : 0), y + (d === 1 ? s : 0), z + (d === 2 ? s : 0));
            if (water ? nb !== 0 : (nb !== 0 && !(TR[nb] === 1 && nb !== a))) { mask[n] = 0; continue; }
            const layer = BLK[a][d === 1 ? (s > 0 ? 0 : 1) : 2];
            if (water) { mask[n] = 1 | (layer << 1) | (3 << 8) | (3 << 10) | (3 << 12) | (3 << 14); has = true; continue; }
            const a0 = aoCorner(d, u, v, s, -1, -1, y0), a1 = aoCorner(d, u, v, s, 1, -1, y0);
            const a2 = aoCorner(d, u, v, s, 1, 1, y0), a3 = aoCorner(d, u, v, s, -1, 1, y0);
            const noMerge = !(a0 === a1 && a1 === a2 && a2 === a3) || a === 6; // folhas: 1 quad por bloco (vento por vértice)
            // luz do céu da célula de ar para onde a face aponta (coluna coberta => mais escuro)
            const ay = y + (d === 1 ? s : 0), tcol = TOP[((z + (d === 2 ? s : 0)) + 1) * PW + ((x + (d === 0 ? s : 0)) + 1)];
            let sk = 0;
            if (ay <= tcol) { const dep = tcol - ay; sk = dep <= 1 ? 1 : dep <= 4 ? 2 : 3; }
            const bl = (light && ay >= 0 && ay < H) ? light[(ay * LW + (z + (d === 2 ? s : 0) + LO)) * LW + (x + (d === 0 ? s : 0) + LO)] : 0;
            mask[n] = 1 | (layer << 1) | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14) | (noMerge ? 1 << 16 : 0) | (sk << 17) | (bl << 19);
            has = true;
          }
          if (!has) continue;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
            const idx = j * 16 + i, key = mask[idx];
            if (key === 0) continue;
            let w = 1, h = 1;
            if (!(key & (1 << 16))) {
              while (i + w < 16 && mask[idx + w] === key) w++;
              outer: while (j + h < 16) {
                for (let x = 0; x < w; x++) if (mask[(j + h) * 16 + i + x] !== key) break outer;
                h++;
              }
            }
            for (let jj = 0; jj < h; jj++) for (let ii = 0; ii < w; ii++) mask[idx + jj * 16 + ii] = 0;
            const layer = (key >> 1) & 63;
            const ao = [(key >> 8) & 3, (key >> 10) & 3, (key >> 12) & 3, (key >> 14) & 3], skI = (key >> 17) & 3, skyF = SKYF[skI], blv = (key >> 19) & 7;
            const pd = k + (s > 0 ? 1 : 0);
            const vi = [0, 0, 0, 0];
            for (let m = 0; m < 4; m++) {
              const cu = m === 1 || m === 2, cv = m >= 2;
              pos[d] = pd; pos[u] = cu ? i + w : i; pos[v] = cv ? j + h : j;
              const tu = cu ? w : 0, tv = cv ? h : 0;
              vi[m] = B.pushV(pos[0], pos[1], pos[2], face | (skI << 3) | (blv << 5), d === 0 ? tv : tu, d === 0 ? tu : tv, layer, Math.round(255 * AOB[ao[m]] * skyF));
            }
            if (ao[0] + ao[2] > ao[1] + ao[3]) {
              if (s > 0) { B.pushI(vi[0], vi[1], vi[2]); B.pushI(vi[0], vi[2], vi[3]); }
              else { B.pushI(vi[0], vi[2], vi[1]); B.pushI(vi[0], vi[3], vi[2]); }
            } else {
              if (s > 0) { B.pushI(vi[1], vi[2], vi[3]); B.pushI(vi[1], vi[3], vi[0]); }
              else { B.pushI(vi[1], vi[3], vi[2]); B.pushI(vi[1], vi[0], vi[3]); }
            }
          }
        }
      }
    }
    if (!water) addParts(B, y0);
    return B.done();
  }

  // lajes e escadas: caixas pequenas, uma face por vez (sem mesclar), culling só contra cubos opacos
  function addParts(B, y0) {
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const id = pad[(y * PW + z + 1) * PW + x + 1];
      if (id < PART0 || id > PART1) continue;
      const boxes = partBoxes(id), k = id >= DOOR0 ? 0 : (id - PART0) % 6, bl = BLK[id];
      for (let bi = 0; bi < boxes.length; bi++) {
        const bx = boxes[bi];
        for (let d = 0; d < 3; d++) for (let si = 0; si < 2; si++) {
          const s = si === 0 ? 1 : -1, face = d * 2 + si, plane = s > 0 ? bx[d + 3] : bx[d];
          if (bi === 1 && d === 1 && s < 0) continue;                       // fundo do degrau: coberto pela base
          const u = (d + 1) % 3, v = (d + 2) % 3;
          let a0 = bx[u], a1 = bx[u + 3], b0 = bx[v], b1 = bx[v + 3];
          if (bi === 0 && k >= 2 && d === 1 && s > 0) {                      // topo da base da escada: só a metade livre
            const up = boxes[1];
            if (up[3] - up[0] < 1) { const nx0 = up[0] > 0 ? 0 : up[3], nx1 = up[0] > 0 ? up[0] : 1; b0 = nx0; b1 = nx1; }   // v = x
            else { const nz0 = up[2] > 0 ? 0 : up[5], nz1 = up[2] > 0 ? up[2] : 1; a0 = nz0; a1 = nz1; }                   // u = z
          }
          const edge = plane === 0 || plane === 1;
          const dx = d === 0 && edge ? s : 0, dy = d === 1 && edge ? s : 0, dz = d === 2 && edge ? s : 0;
          if (edge) { const nb = get(x + dx, y + dy, z + dz); if (nb !== 0 && TR[nb] === 0) continue; }
          const ay = y + dy, tcol = TOP[(z + dz + 1) * PW + (x + dx + 1)];
          let sk = 0;
          if (ay <= tcol) { const dep = tcol - ay; sk = dep <= 1 ? 1 : dep <= 4 ? 2 : 3; }
          const blv = (light && ay >= 0 && ay < H) ? light[(ay * LW + (z + dz + LO)) * LW + (x + dx + LO)] : 0;
          const layer = bl[d === 1 ? (s > 0 ? 0 : 1) : 2], lt = Math.round(255 * SKYF[sk]);
          const vi = [0, 0, 0, 0], p3 = [0, 0, 0];
          for (let m = 0; m < 4; m++) {
            const cu = m === 1 || m === 2, cv = m >= 2;
            p3[d] = plane; p3[u] = cu ? a1 : a0; p3[v] = cv ? b1 : b0;
            const tu = cu ? a1 : a0, tv = cv ? b1 : b0;
            vi[m] = B.pushV(x + p3[0], y - y0 + p3[1], z + p3[2], face | (sk << 3) | (blv << 5), d === 0 ? tv : tu, d === 0 ? tu : tv, layer, lt);
          }
          if (s > 0) { B.pushI(vi[1], vi[2], vi[3]); B.pushI(vi[1], vi[3], vi[0]); }
          else { B.pushI(vi[1], vi[3], vi[2]); B.pushI(vi[1], vi[0], vi[3]); }
        }
      }
    }
  }

  // plantas: dois quads cruzados em X (renderizados sem culling; vento no vertex shader)
  function buildPlants(y0) {
    const B = makeBuf();
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const id = pad[(y * PW + z + 1) * PW + x + 1];
      if ((id < 11 || id > 14) && id !== 30) continue;
      const layer = PLANT_LAYER[id], ly = y - y0;
      const seed = id === 30 ? 128 : 1 + Math.floor(hash(CX * 16 + x, CZ * 16 + z, 91) * 254);
      const pf = 6 | ((light ? light[(y * LW + (z + LO)) * LW + (x + LO)] : 0) << 5);   // face 6 (planta) + luz de bloco
      const quads = [[x, z, x + 1, z + 1], [x + 1, z, x, z + 1]];
      for (const [ax, az, bx, bz] of quads) {
        const a = B.pushV(ax, ly, az, pf, 0, 0, layer, seed);
        const b = B.pushV(bx, ly, bz, pf, 1, 0, layer, seed);
        const cc = B.pushV(bx, ly + 1, bz, pf, 1, 1, layer, seed);
        const d = B.pushV(ax, ly + 1, az, pf, 0, 1, layer, seed);
        B.pushI(a, b, cc); B.pushI(a, cc, d);
      }
    }
    return B.done();
  }

  function meshSection(sy) {
    const y0 = sy * 16;
    let any = false, wat = false, pl = false;
    for (let y = y0; y < y0 + 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const b = pad[(y * PW + z + 1) * PW + x + 1];
      if (b) { any = true; if (b === 10) wat = true; else if ((b >= 11 && b <= 14) || b === 30) pl = true; }
    }
    if (!any) return null;
    const a = buildPass(y0, false), b = wat ? buildPass(y0, true) : null, p = pl ? buildPlants(y0) : null;
    if (!a && !b && !p) return null;
    return {
      sy,
      vtx: a && a.vtx, idx: a && a.idx, n: a ? a.n : 0,
      wvtx: b && b.vtx, widx: b && b.idx, wn: b ? b.n : 0,
      pvtx: p && p.vtx, pidx: p && p.idx, pn: p ? p.n : 0
    };
  }

  self.onmessage = (e) => {
    const m = e.data;
    if (m.t === 'gen') {
      if (m.seed !== undefined) SEED = m.seed | 0;
      const data = gen(m.cx, m.cz);
      self.postMessage({ t: 'gen', k: m.k, id: m.id, data: data.buffer }, [data.buffer]);
    } else if (m.t === 'mesh') {
      lpad = new Uint8Array(m.pad); CX = m.cx; CZ = m.cz;               // 30x30 (±7 blocos)
      pad = padBuf;                                                    // janela 18x18 usada pelo mesher
      for (let y = 0; y < H; y++) for (let z = 0; z < PW; z++) {
        const so = (y * LW + (z + LO - 1)) * LW + (LO - 1), dO = (y * PW + z) * PW;
        for (let x = 0; x < PW; x++) pad[dO + x] = lpad[so + x];
      }
      computeTop(); computeLight();
      const secs = [], tr = [];
      for (let sy = 0; sy < SECS; sy++) {
        const r = meshSection(sy);
        if (r) { secs.push(r); for (const b of [r.vtx, r.idx, r.wvtx, r.widx, r.pvtx, r.pidx]) if (b) tr.push(b); }
      }
      self.postMessage({ t: 'mesh', k: m.k, id: m.id, ver: m.ver, secs }, tr);
    }
  };
}
