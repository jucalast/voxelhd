'use strict';
/* drops.js — itens soltos no chão: caem, giram, se juntam e são coletados ao chegar perto */
const drops = [];
const DROP_MAX = 160, DROP_PICK_R = 1.7, DROP_MAGNET_R = 2.6, DROP_LIFE = 300, DROP_DELAY = 0.6;

const isSolidAt = (x, y, z) => { const b = getBlock(x, y, z); return b === -1 || solid(b); };

// solta `count` do item `id` em (x, y, z). `st` (opcional) carrega a durabilidade de uma ferramenta.
function spawnDrop(id, count, x, y, z, st) {
  if (maxStack(id) > 1) {                                   // junta com uma pilha próxima do mesmo item
    for (const d of drops) {
      if (d.id === id && d.count < 64 && Math.abs(d.x - x) < 0.9 && Math.abs(d.y - y) < 0.9 && Math.abs(d.z - z) < 0.9) {
        const m = Math.min(64 - d.count, count); d.count += m; count -= m;
        if (count <= 0) return d;
      }
    }
  }
  if (drops.length >= DROP_MAX) drops.shift();
  const a = Math.random() * Math.PI * 2;
  const d = { id, count, x, y, z, vx: Math.cos(a) * 1.1, vy: 3 + Math.random() * 1.2, vz: Math.sin(a) * 1.1, age: 0, spin: Math.random() * 6.28 };
  if (st && st.dur !== undefined) d.dur = st.dur;
  drops.push(d);
  return d;
}

// tenta guardar o item no inventário; devolve true se a pilha inteira foi coletada
function collectDrop(d) {
  if (d.dur !== undefined) {
    if (!invAddStack({ id: d.id, count: d.count, dur: d.dur })) return false;
    toast('+1 ' + NAMES[d.id]); puff(2200, 0.05, 0.3, 2);
    return true;
  }
  const left = invAdd(d.id, d.count), taken = d.count - left;
  if (taken > 0) { toast('+' + taken + ' ' + NAMES[d.id]); puff(2200, 0.05, 0.3, 2); }
  if (left > 0) { d.count = left; return false; }
  return true;
}

function updateDrops(dt) {
  dt = Math.min(dt, 0.05);
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt; d.spin += dt * 1.8;
    if (d.age > DROP_LIFE || d.y < -20) { drops.splice(i, 1); continue; }
    const dx = P.x - d.x, dy = P.y + 0.9 - d.y, dz = P.z - d.z, dist2 = dx * dx + dy * dy + dz * dz;
    // ímã: perto do jogador (e com espaço no inventário) o item é atraído
    if (d.age > DROP_DELAY && dist2 < DROP_MAGNET_R * DROP_MAGNET_R && invRoomFor(d.id) > 0) {
      const k = Math.min(1, dt * 7);
      d.vx += (dx * 4 - d.vx) * k; d.vz += (dz * 4 - d.vz) * k; d.vy += (dy * 4 - d.vy) * k;
    } else d.vy -= 20 * dt;
    let nx = d.x + d.vx * dt, ny = d.y + d.vy * dt, nz = d.z + d.vz * dt;
    if (isSolidAt(Math.floor(nx), Math.floor(d.y + 0.1), Math.floor(d.z))) { nx = d.x; d.vx = 0; }
    if (isSolidAt(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(nz))) { nz = d.z; d.vz = 0; }
    if (d.vy <= 0 && isSolidAt(Math.floor(nx), Math.floor(ny - 0.01), Math.floor(nz))) {   // pousa no chão
      ny = Math.floor(ny - 0.01) + 1.01; d.vy = 0;
      const f = Math.pow(0.02, dt); d.vx *= f; d.vz *= f;
    } else if (d.vy > 0 && isSolidAt(Math.floor(nx), Math.floor(ny + 0.3), Math.floor(nz))) d.vy = 0;
    d.x = nx; d.y = ny; d.z = nz;
    if (d.age > DROP_DELAY && dist2 < DROP_PICK_R * DROP_PICK_R && collectDrop(d)) drops.splice(i, 1);
  }
}

/* ---------- renderização: sprite do ícone girando sobre o eixo vertical ---------- */
let progDrop = null, UD = null, dropAtlas = null;
const dropIdx = {};
function initDropGL() {
  progDrop = program(`#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uPos; uniform float uSize, uAng; uniform vec4 uUV;
out vec2 vUV;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vec2 q = c - 0.5;
  vec3 p = uPos + vec3(cos(uAng), 0.0, sin(uAng)) * (q.x * uSize) + vec3(0.0, q.y * uSize, 0.0);
  gl_Position = uVP * vec4(p, 1.0);
  vUV = uUV.xy + vec2(c.x, 1.0 - c.y) * uUV.zw;
}`, `#version 300 es
precision highp float;
uniform sampler2D uAtlas; uniform float uLight;
in vec2 vUV; out vec4 o;
void main(){ vec4 c = texture(uAtlas, vUV); if (c.a < 0.5) discard; o = vec4(c.rgb * uLight, 1.0); }`);
  UD = uniforms(progDrop, ['uVP', 'uPos', 'uSize', 'uAng', 'uUV', 'uAtlas', 'uLight']);
  // atlas com o ícone de cada item
  const ids = Object.keys(NAMES).map(Number), cols = 8, rows = Math.ceil(ids.length / cols);
  const c = document.createElement('canvas'); c.width = cols * 32; c.height = rows * 32;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  ids.forEach((id, i) => {
    const cx = (i % cols) * 32, cy = Math.floor(i / cols) * 32;
    g.drawImage(iconOf(id), cx, cy);
    dropIdx[id] = [cx / c.width, cy / c.height, 32 / c.width, 32 / c.height];
  });
  dropAtlas = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dropAtlas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
}
function drawDrops(VP, ex, ey, ez, light) {
  if (!drops.length) return;
  if (!progDrop) initDropGL();
  gl.useProgram(progDrop);
  gl.uniformMatrix4fv(UD.uVP, false, VP);
  gl.uniform1f(UD.uLight, light);
  gl.uniform1i(UD.uAtlas, 3);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dropAtlas);
  gl.bindVertexArray(emptyVAO);
  for (const d of drops) {
    const dx = d.x - ex, dz = d.z - ez;
    if (dx * dx + dz * dz > 48 * 48) continue;
    const uv = dropIdx[d.id]; if (!uv) continue;
    gl.uniform4f(UD.uUV, uv[0], uv[1], uv[2], uv[3]);
    gl.uniform1f(UD.uSize, 0.42);
    const copies = d.count >= 32 ? 3 : d.count >= 8 ? 2 : 1;                  // pilhas grandes parecem maiores
    for (let k = 0; k < copies; k++) {
      gl.uniform3f(UD.uPos, dx + k * 0.07, d.y + 0.26 + Math.sin(d.age * 2.4 + d.spin) * 0.06 - ey + k * 0.04, dz - k * 0.05);
      gl.uniform1f(UD.uAng, d.spin + k * 0.6);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  gl.activeTexture(gl.TEXTURE0);
}
