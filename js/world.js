'use strict';
/* world.js — Mundo: chunks, streaming, malhas */
/* ---------------------------------------------------------------------
   Mundo / chunks / streaming
   --------------------------------------------------------------------- */
const chunks = new Map(), edits = new Map(), urgent = [];
let R = 8, chunkIdCounter = 1, worldSeed = 0, worldGen = 1, currentWorld = null, pendingSpawn = true, dirtySave = false;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const isPlant = (id) => (id >= 11 && id <= 14) || id === 30 || MD.plants[id] !== undefined;
const solid = (id) => id !== 0 && id !== 10 && !isPlant(id);

function getBlock(x, y, z) {
  if (y < 0) return 3;
  if (y >= H) return 0;
  const ch = chunks.get(key(x >> 4, z >> 4));
  if (!ch || !ch.data) return -1;
  return ch.data[(y * 16 + (z & 15)) * 16 + (x & 15)];
}
let worldRev = 0;   // sobe a cada mudanca de geometria (edicao/malha nova) para refazer o mapa de sombras
function setBlock(x, y, z, id, noSave) {   // noSave: mudança derivada (água corrente), não vira edição salva
  worldRev++;
  const cx = x >> 4, cz = z >> 4, k = key(cx, cz), ch = chunks.get(k);
  if (!ch || !ch.data || y < 1 || y >= H) return;
  const lx = x & 15, lz = z & 15, idx = (y * 16 + lz) * 16 + lx, prev = ch.data[idx];
  ch.data[idx] = id;
  if (!noSave) { let e = edits.get(k); if (!e) edits.set(k, e = new Map()); e.set(idx, id); dirtySave = true; }
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    // a luz de bloco alcança 7 blocos: vizinhos até 7 do limite também precisam ser remalhados
    const okx = dx === 0 || (dx < 0 ? lx <= 6 : lx >= 9), okz = dz === 0 || (dz < 0 ? lz <= 6 : lz >= 9);
    if (!okx || !okz) continue;
    const n = chunks.get(key(cx + dx, cz + dz));
    if (n && n.data) { n.ver++; urgent.push(n); }
  }
  if (!isPlant(id) && isPlant(getBlock(x, y + 1, z))) setBlock(x, y + 1, z, 0); // planta sem apoio some
  if (!noSave) {                                                                  // água: reavalia ao redor (escavar ao lado do mar faz fluir)
    if (id !== 10) flow.delete(fk(x, y, z));
    fluidPoke(x, y, z);
    if (typeof powerChanged === 'function' && prev !== id) powerChanged(x, y, z, prev, id);   // energia (power.js)
  }
}
function hasNeighbors(ch) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const n = chunks.get(key(ch.cx + dx, ch.cz + dz));
    if (!n || !n.data) return false;
  }
  return true;
}
function buildPad(ch) {
  // janela de (16 + 2*7)² colunas: o mesher usa o miolo de 18x18 e a luz de bloco propaga ate 7 blocos para dentro dos vizinhos
  const PW = 30, PO = 7, pad = new Uint16Array(PW * PW * H), src = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) src.push(chunks.get(key(ch.cx + dx, ch.cz + dz)).data);
  for (let pz = 0; pz < PW; pz++) for (let px = 0; px < PW; px++) {
    const wx = px - PO, wz = pz - PO;
    const sx = wx < 0 ? 0 : wx > 15 ? 2 : 1, sz = wz < 0 ? 0 : wz > 15 ? 2 : 1;
    const d = src[sz * 3 + sx], lx = (wx + 16) & 15, lz = (wz + 16) & 15;
    for (let y = 0; y < H; y++) pad[(y * PW + pz) * PW + px] = d[(y * 16 + lz) * 16 + lx];
  }
  return pad;
}
function requestMesh(ch) {
  const pad = buildPad(ch);
  ch.reqVer = ch.ver;
  post({ t: 'mesh', k: ch.k, id: ch.id, ver: ch.ver, cx: ch.cx, cz: ch.cz, pad: pad.buffer }, [pad.buffer]);
}
function freeSections(ch) {
  for (const s of ch.secs) {
    for (const p of ['', 'w', 'p', 'm']) if (s[p + 'vao']) { gl.deleteVertexArray(s[p + 'vao']); gl.deleteBuffer(s[p + 'vbo']); gl.deleteBuffer(s[p + 'ibo']); }
  }
  ch.secs = [];
}
function makeVAO(vtx, idx) {
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(vtx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_BYTE, false, 8, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 8, 4);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  return [vao, vbo, ibo];
}
function makeVAO16(vtx, idx) {                                 // móveis: 16 bytes por vértice (posições e UV em 16 bits, 1/64 de bloco)
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint16Array(vtx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, 16, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_SHORT, false, 16, 8);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  return [vao, vbo, ibo];
}
function uploadMesh(ch, secs) {
  worldRev++;
  freeSections(ch);
  for (const s of secs) {
    const o = { y0: s.sy * 16, count: s.n, wcount: s.wn, pcount: s.pn, mcount: s.mn };
    if (s.vtx) [o.vao, o.vbo, o.ibo] = makeVAO(s.vtx, s.idx);
    if (s.wvtx) [o.wvao, o.wvbo, o.wibo] = makeVAO(s.wvtx, s.widx);
    if (s.pvtx) [o.pvao, o.pvbo, o.pibo] = makeVAO(s.pvtx, s.pidx);
    if (s.mvtx) [o.mvao, o.mvbo, o.mibo] = makeVAO16(s.mvtx, s.midx);
    ch.secs.push(o);
  }
  gl.bindVertexArray(null);
}

let needList = [], lastPcx = 1e9, lastPcz = 1e9, lastR = 0;
function rebuildNeed(pcx, pcz) {
  needList = [];
  const r = R + 1;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const d2 = dx * dx + dz * dz;
    if (d2 <= r * r) needList.push({ cx: pcx + dx, cz: pcz + dz, d2 });
  }
  needList.sort((a, b) => a.d2 - b.d2);
  for (const [k, ch] of chunks) {
    const dx = ch.cx - pcx, dz = ch.cz - pcz;
    if (dx * dx + dz * dz > (R + 3) * (R + 3)) { freeSections(ch); chunks.delete(k); }
  }
}
function schedule(pcx, pcz) {
  if (pcx !== lastPcx || pcz !== lastPcz || R !== lastR) { rebuildNeed(pcx, pcz); lastPcx = pcx; lastPcz = pcz; lastR = R; }
  while (urgent.length) {
    const ch = urgent.pop();
    if (chunks.get(ch.k) === ch && ch.reqVer !== ch.ver && hasNeighbors(ch)) requestMesh(ch);
  }
  for (const n of needList) {
    if (inflight >= MAX_INFLIGHT) break;
    const k = key(n.cx, n.cz);
    let ch = chunks.get(k);
    if (!ch) { ch = { k, id: chunkIdCounter++, cx: n.cx, cz: n.cz, data: null, genReq: false, ver: 1, reqVer: 0, meshVer: 0, secs: [] }; chunks.set(k, ch); }
    if (!ch.data) {
      if (!ch.genReq) { ch.genReq = true; post({ t: 'gen', k, id: ch.id, cx: n.cx, cz: n.cz, seed: worldSeed, gv: worldGen }); }
    } else if (n.d2 <= R * R && ch.reqVer !== ch.ver && hasNeighbors(ch)) requestMesh(ch);
  }
}
function processResults(budgetMs) {
  const t0 = performance.now();
  let ri = 0;
  while (ri < results.length && performance.now() - t0 < budgetMs) {
    const m = results[ri++];
    inflight--;
    if (m.t === 'map') { if (typeof mapResult === 'function') mapResult(m); continue; }   // mapa (map.js)
    const ch = chunks.get(m.k);
    if (!ch || ch.id !== m.id) continue;
    if (m.t === 'gen') {
      ch.data = new Uint16Array(m.data);
      if (m.bid) ch.bid = new Uint8Array(m.bid);                       // bioma por coluna (clima local)
      if (m.bio) { ch.bio = new Uint8Array(m.bio); ch.lightVer = (ch.lightVer || 0) + 1; }   // cor da vegetação por coluna (mundos com biomas)
      const e = edits.get(m.k);
      if (e) e.forEach((id, idx) => {
        ch.data[idx] = id;
        if (id === 0) fluidPoke(ch.cx * 16 + (idx & 15), (idx >> 8), ch.cz * 16 + ((idx >> 4) & 15));   // idx = (y*16 + lz)*16 + lx
      });
    } else if (m.ver === ch.ver) { uploadMesh(ch, m.secs); ch.meshVer = m.ver; if (m.light) { ch.light = new Uint8Array(m.light); ch.lightVer = (ch.lightVer || 0) + 1; } }
  }
  if (ri) results.splice(0, ri);   // um unico splice em vez de shift() por item
}

// clima do lugar onde o jogador está (só mundos com biomas): fração de neve e de secura em 5 pontos ao redor (transição suave entre regiões)
let snowZone = 0, dryZone = 0, swampZone = 0, snowFall = 0, snowClear = 0, auroraAmt = 0, rainbowT = 0;   // snowFall = nevando de fato (some nas noites limpas)
function localClimate() {
  let sn = 0, dr = 0, sw = 0, n = 0;
  for (const [dx, dz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) {
    const x = Math.floor(P.x) + dx, z = Math.floor(P.z) + dz, ch = chunks.get(key(x >> 4, z >> 4));
    if (!ch || !ch.bid) continue;
    const b = ch.bid[(z & 15) * 16 + (x & 15)];
    n++; if ((b & 32) || (b & 31) === 3) sn++; if ((b & 31) === 2 || (b & 31) === 9) dr++; if ((b & 31) === 11) sw++;
  }
  return n ? { snow: sn / n, dry: dr / n, swamp: sw / n } : { snow: 0, dry: 0, swamp: 0 };
}

// neve se acumulando enquanto neva (regiões de neve): a cada instante uma coluna ao redor do jogador recebe neve na superfície exposta ao céu
// (telhados, copas, muros, chão de pedra); onde já há camada, ela engrossa até 3/4 de bloco; plantinhas ficam soterradas.
let snowAcc = 0;
function snowGrow(dt) {
  if (!MD.snowL || snowFall < 0.5) return;
  snowAcc += dt * snowFall;
  while (snowAcc > 0.14) {
    snowAcc -= 0.14;
    const x = Math.floor(P.x + (Math.random() * 2 - 1) * 22), z = Math.floor(P.z + (Math.random() * 2 - 1) * 22), ch = chunks.get(key(x >> 4, z >> 4));
    if (!ch || !ch.bid || !ch.data) continue;
    const bz = ch.bid[(z & 15) * 16 + (x & 15)];
    if (!(bz & 32) && (bz & 31) !== 3) continue;                     // só onde a região é de neve
    let y = H - 1, b = 0;
    for (; y > 0; y--) { b = getBlock(x, y, z); if (b !== 0) break; }
    if (b <= 0) continue;
    const k = MD.snowK[b];
    if (k) { if (k < 6) setBlock(x, y, z, MD.snowL[k]); continue; }
    if (isPlant(b)) { setBlock(x, y, z, MD.snowL[0]); continue; }
    if (b === 10 || b === 31 || b === 32 || y + 1 >= H) continue;
    if (!isModel(b) || modelHit(b).some((q) => q[4] >= 0.999 && q[3] - q[0] >= 0.999 && q[5] - q[2] >= 0.999)) setBlock(x, y + 1, z, MD.snowL[0]);   // bloco cheio ou peça de topo reto (laje de cima, telhado)
  }
}

// frio do lugar para a aurora: cor "fria" da vegetação na coluna do jogador (mundos com biomas); 0 nos mundos clássicos
function localCool() {
  const x = Math.floor(P.x), z = Math.floor(P.z), ch = chunks.get(key(x >> 4, z >> 4));
  if (!ch || !ch.bio) return 0;
  return ch.bio[((z & 15) * 16 + (x & 15)) * 4 + 1] / 255;
}
