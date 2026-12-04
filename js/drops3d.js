'use strict';
/* drops3d.js — itens soltos em 3D (cubos com a textura do bloco, móveis em miniatura, itens "extrudados" com espessura),
   rachaduras de quebra (10 estágios) e estilhaços que caem do bloco quebrado */
let progMini = null, UMN = null, tileAtlas = null, iconAtlas = null, crackTex = null, miniCube = null;
const tileCell = [], iconCell = {}, meshCache = {}, TCOLS = 16, ICOLS = 16;
const SHADE = [0.82, 0.70, 1.0, 0.5, 0.88, 0.76];                       // brilho por face: +x -x +y -y +z -z

// itens sem caixas nem textura de bloco (ferramentas, lingotes, plantas, tocha...) viram um sprite com espessura
const isFlatItem = (id) => !MD.box[id] && !(MD.item[id] && id !== 131) && (BLK[id] === undefined || isPlant(id) || id === 131);

function glTex(canvas, unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);   // sRGB: as cores saem iguais às do desenho (sem gama dobrado)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function makeMesh(v) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const bo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
  gl.bindVertexArray(null);
  return { vao, n: v.length / 6 };
}
// uma caixa [x0,y0,z0,x1,y1,z1] (em blocos) com uma camada de textura por face; `raw` = uv 0..1 direto (estilhaços e rachaduras)
function addBox(out, b, L, fit, raw, pos) {
  const [x0, y0, z0, x1, y1, z1] = b, cl = (t) => Math.max(0, Math.min(1, t));
  const F = [
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1 - z1, 1 - z0, 1 - y1, 1 - y0],
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], z0, z1, 1 - y1, 1 - y0],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x0, x1, z0, z1],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x0, x1, 1 - z1, 1 - z0],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], x0, x1, 1 - y1, 1 - y0],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1 - x1, 1 - x0, 1 - y1, 1 - y0]];
  const UV = [[0, 1], [1, 1], [1, 0], [0, 0]], e = 0.5 / TS;
  for (let f = 0; f < 6; f++) {
    const q = F[f], ft = raw || ((fit >> f) & 1);
    const ua = ft ? 0 : cl(q[4]), ub = ft ? 1 : cl(q[5]), va = ft ? 0 : cl(q[6]), vb = ft ? 1 : cl(q[7]);
    const cell = raw ? null : tileCell[L[f]]; if (!raw && !cell) continue;
    const V = [];
    for (let i = 0; i < 4; i++) {
      let u = ua + UV[i][0] * (ub - ua), v = va + UV[i][1] * (vb - va);
      if (!raw) { u = cell[0] + cell[2] * (e + u * (1 - 2 * e)); v = cell[1] + cell[3] * (e + v * (1 - 2 * e)); }
      V.push([q[i][0], q[i][1], q[i][2], u, v, SHADE[f]]);
    }
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...V[i]);
  }
}
// peças de um item 3D em unidades de bloco (como no ícone isométrico): cubos de bloco, lajes/escadas, móveis, portas...
function itemParts(id) {
  const parts = [], d = MD.item[id];
  const add = (ids, y0, x0) => {
    for (const bo of MD.box[ids] || []) { const b = bo.b; parts.push({ b: [(b[0] + (x0 || 0)) / 64, (b[1] + y0) / 64, b[2] / 64, (b[3] + (x0 || 0)) / 64, (b[4] + y0) / 64, b[5] / 64], L: bo.l, fit: bo.fit }); }
  };
  if (d && d.door) { for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) add(d.ids[r][c][0], r * 64, c * 64); }
  else if (MD.box[id]) { add(id, 0); if (d && d.tall) add(d.top[0], 64); }
  else if (BLK[id]) { const a = BLK[id]; parts.push({ b: [0, 0, 0, 1, 1, 1], L: [a[2], a[2], a[0], a[1], a[2], a[2]], fit: 63 }); }
  return parts;
}
function buildItemMesh(id) {
  if (isFlatItem(id)) return buildFlat(id);
  const parts = itemParts(id); if (!parts.length) return buildFlat(id);
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of parts) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.b[k]); mx[k] = Math.max(mx[k], p.b[k + 3]); }
  const sc = 0.36 / Math.max(1, mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, out = [];
  for (const p of parts) {
    const b = [(p.b[0] - cx) * sc, (p.b[1] - mn[1]) * sc, (p.b[2] - cz) * sc, (p.b[3] - cx) * sc, (p.b[4] - mn[1]) * sc, (p.b[5] - cz) * sc];
    const tmp = []; addBoxScaled(tmp, p, b); out.push(...tmp);
  }
  const m = makeMesh(out); m.atlas = 0; return m;
}
// igual a addBox, mas o mapeamento de uv vem da caixa original (sem escala) e as posições da caixa já escalada/centrada
function addBoxScaled(out, p, b) {
  const o = [], orig = p.b; addBox(o, orig, p.L, p.fit, false);
  const [ox0, oy0, oz0, ox1, oy1, oz1] = orig, [x0, y0, z0, x1, y1, z1] = b;
  const sx = (x1 - x0) / ((ox1 - ox0) || 1), sy = (y1 - y0) / ((oy1 - oy0) || 1), sz = (z1 - z0) / ((oz1 - oz0) || 1);
  for (let i = 0; i < o.length; i += 6) { out.push(x0 + (o[i] - ox0) * sx, y0 + (o[i + 1] - oy0) * sy, z0 + (o[i + 2] - oz0) * sz, o[i + 3], o[i + 4], o[i + 5]); }
}
function buildFlat(id) {
  const cell = iconCell[id], W = 0.42, TH = 0.045, out = [];
  if (!cell) return null;
  const img = iconOf(id).getContext('2d').getImageData(0, 0, 32, 32).data, S = (i, j) => i >= 0 && j >= 0 && i < 16 && j < 16 && img[((j * 2 + 1) * 32 + i * 2 + 1) * 4 + 3] > 128;
  const uv = (a, b) => [cell[0] + cell[2] * a / 32, cell[1] + cell[3] * b / 32];
  const quad = (p0, p1, p2, p3, u0, v0, u1, v1, sh) => {
    const q = [[p0, u0, v1], [p1, u1, v1], [p2, u1, v0], [p3, u0, v0]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [p, u, v] = q[i], t = uv(u, v); out.push(p[0], p[1], p[2], t[0], t[1], sh); }
  };
  const X = (i) => (i / 16 - 0.5) * W, Y = (j) => (1 - j / 16) * W, z = TH / 2;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    if (!S(i, j)) continue;
    const xa = X(i), xb = X(i + 1), yt = Y(j), yb = Y(j + 1), cu = i * 2 + 1, cv = j * 2 + 1;
    quad([xa, yb, z], [xb, yb, z], [xb, yt, z], [xa, yt, z], i * 2, j * 2, i * 2 + 2, j * 2 + 2, 0.92);             // frente
    quad([xb, yb, -z], [xa, yb, -z], [xa, yt, -z], [xb, yt, -z], i * 2 + 2, j * 2, i * 2, j * 2 + 2, 0.78);         // costas
    if (!S(i, j - 1)) quad([xa, yt, z], [xb, yt, z], [xb, yt, -z], [xa, yt, -z], cu, cv, cu, cv, 1.0);              // topo
    if (!S(i, j + 1)) quad([xa, yb, -z], [xb, yb, -z], [xb, yb, z], [xa, yb, z], cu, cv, cu, cv, 0.55);             // base
    if (!S(i + 1, j)) quad([xb, yb, z], [xb, yb, -z], [xb, yt, -z], [xb, yt, z], cu, cv, cu, cv, 0.8);              // direita
    if (!S(i - 1, j)) quad([xa, yb, -z], [xa, yb, z], [xa, yt, z], [xa, yt, -z], cu, cv, cu, cv, 0.7);              // esquerda
  }
  const m = makeMesh(out); m.atlas = 1; return m;
}
function itemMesh(id) { return id in meshCache ? meshCache[id] : (meshCache[id] = buildItemMesh(id)); }

/* ---------- rachaduras: 10 estágios em uma faixa de textura ---------- */
function makeCrackCanvas() {
  const W = 32, N = 10, c = document.createElement('canvas'); c.width = W * N; c.height = W; const g = c.getContext('2d');
  let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const segs = [];
  const walk = (x, y, a, len, depth) => {
    for (let i = 0; i < len; i++) {
      a += (rnd() - 0.5) * 0.9; const nx = x + Math.cos(a) * 2.2, ny = y + Math.sin(a) * 2.2;
      segs.push([Math.round(x), Math.round(y), Math.round(nx), Math.round(ny), Math.hypot(nx - 16, ny - 16)]);
      x = nx; y = ny; if (x < 0 || y < 0 || x > 31 || y > 31) break;
      if (depth < 2 && rnd() < 0.16) walk(x, y, a + (rnd() < 0.5 ? 1 : -1) * (0.7 + rnd() * 0.7), 4 + (rnd() * 6 | 0), depth + 1);
    }
  };
  for (let k = 0; k < 7; k++) walk(16 + (rnd() - 0.5) * 4, 16 + (rnd() - 0.5) * 4, k / 7 * Math.PI * 2 + rnd() * 0.6, 8 + (rnd() * 8 | 0), 0);
  for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, r = 15; walk(16 + Math.cos(a) * r, 16 + Math.sin(a) * r, a + Math.PI + (rnd() - 0.5), 4 + (rnd() * 4 | 0), 1); }
  const maxD = Math.max(...segs.map((q) => q[4]));
  for (let st = 0; st < N; st++) {
    const lim = (st + 1) / N * maxD * 1.02, fat = st >= 5;
    for (const q of segs) if (q[4] <= lim) for (const [px, py] of line(q[0], q[1], q[2], q[3])) {
      g.fillStyle = 'rgba(8,6,6,0.78)'; g.fillRect(st * W + px, py, 1, 1);
      if (fat && ((px + py) & 1) === 0) { g.fillStyle = 'rgba(8,6,6,0.5)'; g.fillRect(st * W + px + 1, py, 1, 1); g.fillRect(st * W + px, py + 1, 1, 1); }
    }
  }
  return c;
}

/* ---------- programa e inicialização ---------- */
function initMini() {
  progMini = program(`#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in float aS;
uniform mat4 uVP; uniform vec3 uPos, uDim; uniform float uAng, uScl; uniform vec4 uUV;
out vec2 vUV; out float vS;
void main(){
  vec3 q = aP * uDim * uScl; float c = cos(uAng), s = sin(uAng);
  gl_Position = uVP * vec4(uPos + vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c), 1.0);
  vUV = uUV.xy + aUV * uUV.zw; vS = aS;
}`, `#version 300 es
precision highp float;
uniform sampler2D uAtlas; uniform float uLight, uFlat, uAlpha; uniform vec3 uTint;
in vec2 vUV; in float vS; out vec4 o;
void main(){
  vec4 c = texture(uAtlas, vUV);
  if (uFlat > 0.5) { c.a *= uAlpha; if (c.a < 0.02) discard; o = vec4(c.rgb * uTint, c.a); return; }
  if (c.a < 0.5) discard;
  o = vec4(c.rgb * uLight * vS, 1.0);
}`);
  UMN = uniforms(progMini, ['uVP', 'uPos', 'uDim', 'uAng', 'uScl', 'uUV', 'uAtlas', 'uLight', 'uFlat', 'uAlpha', 'uTint']);
  const n = tilePixels.length, rows = Math.ceil(n / TCOLS), tc = document.createElement('canvas'); tc.width = TCOLS * TS; tc.height = rows * TS;
  const tg = tc.getContext('2d'); tg.imageSmoothingEnabled = false;
  for (let l = 0; l < n; l++) { const cx = (l % TCOLS) * TS, cy = Math.floor(l / TCOLS) * TS; tg.drawImage(tileCanvas(l), cx, cy); tileCell[l] = [cx / tc.width, cy / tc.height, TS / tc.width, TS / tc.height]; }
  tileAtlas = glTex(tc, 5);
  const ids = Object.keys(NAMES).map(Number).filter(isFlatItem), irows = Math.ceil(ids.length / ICOLS), ic = document.createElement('canvas'); ic.width = ICOLS * 32; ic.height = irows * 32;
  const ig = ic.getContext('2d'); ig.imageSmoothingEnabled = false;
  ids.forEach((id, i) => { const cx = (i % ICOLS) * 32, cy = Math.floor(i / ICOLS) * 32; ig.drawImage(iconOf(id), cx, cy); iconCell[id] = [cx / ic.width, cy / ic.height, 32 / ic.width, 32 / ic.height]; });
  iconAtlas = glTex(ic, 6);
  crackTex = glTex(makeCrackCanvas(), 7);
  const cube = []; addBox(cube, [-0.5, -0.5, -0.5, 0.5, 0.5, 0.5], null, 0, true); miniCube = makeMesh(cube);
  gl.activeTexture(gl.TEXTURE0);
}
function miniBegin(VP) {
  if (!progMini) initMini();
  gl.useProgram(progMini); gl.uniformMatrix4fv(UMN.uVP, false, VP);
  gl.uniform3f(UMN.uDim, 1, 1, 1); gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1); gl.uniform1f(UMN.uFlat, 0); gl.uniform1f(UMN.uAlpha, 1); gl.uniform3f(UMN.uTint, 1, 1, 1);
}

/* ---------- desenho dos itens soltos ---------- */
function drawDrops(VP, ex, ey, ez, light) {
  if (!drops.length && !debris.length) return;
  miniBegin(VP); gl.uniform1f(UMN.uLight, light);
  gl.disable(gl.CULL_FACE);
  for (const d of drops) {
    const dx = d.x - ex, dz = d.z - ez;
    if (dx * dx + dz * dz > 48 * 48) continue;
    const m = itemMesh(d.id); if (!m) continue;
    const unit = m.atlas ? 6 : 5;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, m.atlas ? iconAtlas : tileAtlas); gl.uniform1i(UMN.uAtlas, unit);
    gl.bindVertexArray(m.vao);
    const copies = d.count >= 32 ? 3 : d.count >= 8 ? 2 : 1;                  // pilhas grandes parecem maiores
    for (let k = 0; k < copies; k++) {
      gl.uniform3f(UMN.uPos, dx + k * 0.08, d.y + 0.12 + Math.sin(d.age * 2.4 + d.spin) * 0.05 - ey + k * 0.05, dz - k * 0.06);
      gl.uniform1f(UMN.uAng, d.spin + k * 0.9);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
  }
  drawDebris(ex, ey, ez);
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}

/* ---------- estilhaços: pedacinhos 3D da textura do bloco que quebrou ---------- */
const debris = [];
function debrisLayer(id) {
  if (BLK[id]) { const a = BLK[id]; return Math.random() < 0.3 ? a[0] : a[2]; }
  const bx = MD.box[id]; if (bx && bx.length) { const bo = bx[(Math.random() * bx.length) | 0]; return bo.l[(Math.random() * 6) | 0]; }
  return -1;
}
function spawnDebris(x, y, z, id, n, ox, oy, oz) {
  if (!progMini) initMini();
  for (let i = 0; i < n; i++) {
    const l = debrisLayer(id), c = tileCell[l]; if (!c) continue;
    if (debris.length > 220) debris.shift();
    const a = Math.random() * 6.283, sp = 0.8 + Math.random() * 1.6;
    debris.push({
      x: x + 0.5 + (Math.random() - 0.5) * 0.8 + (ox || 0), y: y + 0.5 + (Math.random() - 0.5) * 0.8 + (oy || 0), z: z + 0.5 + (Math.random() - 0.5) * 0.8 + (oz || 0),
      vx: Math.cos(a) * sp, vy: 1.2 + Math.random() * 2.2, vz: Math.sin(a) * sp, t: 0, life: 0.7 + Math.random() * 0.7,
      sz: 0.05 + Math.random() * 0.06, ang: Math.random() * 6.28, spin: (Math.random() - 0.5) * 9,
      uv: [c[0] + c[2] * (Math.random() * 0.75), c[1] + c[3] * (Math.random() * 0.75), c[2] * 0.22, c[3] * 0.22]
    });
  }
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const p = debris[i]; p.t += dt;
    if (p.t > p.life) { debris.splice(i, 1); continue; }
    p.vy -= 16 * dt;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    if (isSolidAt(Math.floor(p.x), Math.floor(ny), Math.floor(p.z))) { p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; } else p.y = ny;
    if (!isSolidAt(Math.floor(nx), Math.floor(p.y), Math.floor(p.z))) p.x = nx; else p.vx = 0;
    if (!isSolidAt(Math.floor(p.x), Math.floor(p.y), Math.floor(nz))) p.z = nz; else p.vz = 0;
    p.ang += p.spin * dt;
  }
}
function drawDebris(ex, ey, ez) {
  if (!debris.length || !miniCube) return;
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tileAtlas); gl.uniform1i(UMN.uAtlas, 5);
  gl.bindVertexArray(miniCube.vao);
  for (const p of debris) {
    gl.uniform3f(UMN.uPos, p.x - ex, p.y - ey, p.z - ez);
    gl.uniform1f(UMN.uScl, p.sz * Math.min(1, (p.life - p.t) * 3 + 0.2)); gl.uniform1f(UMN.uAng, p.ang);
    gl.uniform4f(UMN.uUV, p.uv[0], p.uv[1], p.uv[2], p.uv[3]);
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1);
}

/* ---------- rachaduras sobre o bloco em quebra (estágio 0..9 conforme o progresso) ---------- */
function drawCrack(VP, ex, ey, ez, brk) {
  const b = getBlock(brk.x, brk.y, brk.z); if (b <= 0) return;
  const st = Math.max(0, Math.min(9, Math.floor(brk.p * 10)));
  miniBegin(VP);
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, crackTex); gl.uniform1i(UMN.uAtlas, 7);
  gl.uniform1f(UMN.uFlat, 1); gl.uniform1f(UMN.uAng, 0); gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, st / 10, 0, 0.1, 1);
  gl.bindVertexArray(miniCube.vao);
  const boxes = isModel(b) ? modelHit(b) : [[0, 0, 0, 1, 1, 1]];
  for (const q of boxes) {
    gl.uniform3f(UMN.uPos, brk.x + (q[0] + q[3]) / 2 - ex, brk.y + (q[1] + q[4]) / 2 - ey, brk.z + (q[2] + q[5]) / 2 - ez);
    gl.uniform3f(UMN.uDim, q[3] - q[0] + 0.006, q[4] - q[1] + 0.006, q[5] - q[2] + 0.006);
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
