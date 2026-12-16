'use strict';
/* bestiary.js — galeria "Bichos" (botão no menu principal): cada criatura do jogo em 3D girando, com a skin aberta ao lado.
   Renderizador próprio num canvas separado (contexto WebGL2 independente do jogo): caixas com textura (zumbi, personagem) ou cor
   sólida (ovelha, porco, galinha), sombreamento plano pela normal da face (derivadas), luz de dia ou de noite (olhos do zumbi acesos).
   Arraste para girar, roda do mouse para aproximar. Não mexe no mundo nem no jogo. */
const BST = { el: null, cv: null, gl: null, prog: null, U: null, cur: 'zombie', yaw: 0.5, pitch: 0.12, dist: 3.4, night: false, auto: true, models: {}, t: 0, raf: 0, drag: null };

const BST_LIST = [
  { id: 'zombie', name: 'Zumbi', info: 'Dia e noite, longe da luz · 20 de vida · persegue e bate (3) · o sol não queima · tiro na cabeça dá dano dobrado · solta pólvora e às vezes munição' },
  { id: 'zombie_f', name: 'Zumbi (mulher)', info: 'Cabelo comprido embaraçado com sangue, blusa vinho rasgada, saia esfarrapada · mesmo comportamento do zumbi' },
  { id: 'zombie_d', name: 'Zumbi podre', info: 'Crânio aberto com o cérebro para fora, um olho vazado, costelas e osso do braço à mostra · mesmo comportamento do zumbi' },
  { id: 'avatar', name: 'Você (personagem)', info: 'Skin do jogador, vista na terceira pessoa (F5)' },
  { id: 'sheep', name: 'Ovelha', info: 'Dia, sobre grama · 8 de vida · foge quando apanha · solta lã' },
  { id: 'pig', name: 'Porco', info: 'Dia, sobre grama · 10 de vida · foge quando apanha · solta carne crua' },
  { id: 'chicken', name: 'Galinha', info: 'Dia, sobre grama · 4 de vida · solta pena (e é munição da metralhadora de galinhas)' }
];

function bstOpen() {
  bstInit();
  BST.el.style.display = 'flex';
  uiOpen = true;
  bstSelect(BST.cur);
  cancelAnimationFrame(BST.raf); let last = performance.now();
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; bstFrame(dt); BST.raf = requestAnimationFrame(loop); };
  BST.raf = requestAnimationFrame(loop);
}
function bstClose() { BST.el.style.display = 'none'; cancelAnimationFrame(BST.raf); uiOpen = false; }

function bstInit() {
  if (BST.el) return;
  const css = document.createElement('style');
  css.textContent = `#bestiary{position:fixed;inset:0;z-index:9000;display:none;background:radial-gradient(ellipse at 50% 40%,#2b3140,#0c0e14);color:#eee;font-family:inherit}
#bestiary .bl{width:210px;padding:18px 12px;display:flex;flex-direction:column;gap:6px;background:rgba(0,0,0,.35)}
#bestiary .bl h2{margin:0 0 8px;font-size:20px}
#bestiary .bl button{font:inherit;text-align:left;padding:8px 10px;background:#3a3f4c;color:#eee;border:2px solid #15171c;cursor:pointer}
#bestiary .bl button.on{background:#6e8a4a}
#bestiary .bm{flex:1;position:relative;min-width:0}
#bestiary canvas.b3{width:100%;height:100%;display:block;cursor:grab}
#bestiary .bi{position:absolute;left:16px;bottom:14px;right:16px;font-size:13px;text-shadow:1px 1px 0 #000;pointer-events:none}
#bestiary .bi b{font-size:22px;display:block;margin-bottom:4px}
#bestiary .bt{position:absolute;top:12px;right:12px;display:flex;gap:6px}
#bestiary .bt button{font:inherit;padding:6px 12px;background:#3a3f4c;color:#eee;border:2px solid #15171c;cursor:pointer}
#bestiary .br{width:300px;padding:18px 12px;background:rgba(0,0,0,.35);display:flex;flex-direction:column;gap:8px;overflow-y:auto;overflow-x:hidden;box-sizing:border-box}
#bestiary .br canvas{width:100%;image-rendering:pixelated;background:repeating-conic-gradient(#2a2a2a 0 25%,#333 0 50%) 0 0/16px 16px;border:2px solid #15171c}
#bestiary .br small{opacity:.75}`;
  document.head.append(css);
  const el = document.createElement('div'); el.id = 'bestiary';
  el.innerHTML = `<div class="bl"><h2>Bichos</h2></div><div class="bm"><canvas class="b3"></canvas><div class="bt"><button data-k="night">🌙 Noite</button><button data-k="auto">⟳ Girar</button><button data-k="close">✕ Fechar</button></div><div class="bi"></div></div>
<div class="br"><b>Skin</b><canvas class="bskin"></canvas><small></small></div>`;
  ['click', 'mousedown', 'mouseup', 'keydown'].forEach((ev) => el.addEventListener(ev, (e) => e.stopPropagation()));
  document.body.append(el);
  BST.el = el; BST.cv = el.querySelector('canvas.b3');
  const list = el.querySelector('.bl');
  for (const it of BST_LIST) { const b = document.createElement('button'); b.textContent = it.name; b.dataset.id = it.id; b.onclick = () => bstSelect(it.id); list.append(b); }
  el.querySelector('.bt').addEventListener('click', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    if (k === 'close') bstClose();
    if (k === 'night') { BST.night = !BST.night; e.target.textContent = BST.night ? '☀ Dia' : '🌙 Noite'; }
    if (k === 'auto') BST.auto = !BST.auto;
  });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && BST.el.style.display === 'flex') bstClose(); });
  BST.cv.addEventListener('mousedown', (e) => { BST.drag = [e.clientX, e.clientY]; BST.auto = false; });
  window.addEventListener('mouseup', () => { BST.drag = null; });
  window.addEventListener('mousemove', (e) => { if (!BST.drag) return; BST.yaw += (e.clientX - BST.drag[0]) * 0.01; BST.pitch = Math.max(-0.6, Math.min(1.2, BST.pitch + (e.clientY - BST.drag[1]) * 0.008)); BST.drag = [e.clientX, e.clientY]; });
  BST.cv.addEventListener('wheel', (e) => { e.preventDefault(); BST.dist = Math.max(1.2, Math.min(8, BST.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });

  const g = BST.gl = BST.cv.getContext('webgl2', { antialias: true });
  const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const p = g.createProgram();
  g.attachShader(p, sh(g.VERTEX_SHADER, `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec3 aC;
uniform mat4 uVP, uM; out vec2 vUV; out vec3 vC, vW;
void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vUV = aUV; vC = aC; gl_Position = uVP * w; }`));
  g.attachShader(p, sh(g.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform float uUseTex, uEmit, uLinTex; uniform vec3 uAmb, uSun, uL;
in vec2 vUV; in vec3 vC, vW; out vec4 o;
void main(){
  vec3 c = vC;
  if (uUseTex > 0.5) { vec4 t = texture(uTex, vUV); if (t.a < 0.5) discard; c = uLinTex > 0.5 ? t.rgb : pow(t.rgb, vec3(2.2)); }
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 col = uEmit > 0.5 ? c * 3.0 : c * (uAmb + uSun * max(dot(n, uL), 0.0));
  col = col / (1.0 + col * 0.35);                                   // tom suave
  o = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`));
  g.linkProgram(p);
  BST.prog = p; BST.U = {};
  for (const u of ['uVP', 'uM', 'uTex', 'uUseTex', 'uEmit', 'uLinTex', 'uAmb', 'uSun', 'uL']) BST.U[u] = g.getUniformLocation(p, u);
}

// malha: [x,y,z,u,v,r,g,b] por vértice
function bstMesh(verts) {
  const g = BST.gl, vao = g.createVertexArray(); g.bindVertexArray(vao);
  const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(verts), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 32, 0);
  g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 32, 12);
  g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 3, g.FLOAT, false, 32, 20);
  g.bindVertexArray(null);
  return { vao, n: verts.length / 8 };
}
function bstTex(canvas) {
  const g = BST.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  return t;
}
// esqueleto texturizado (rigVerts de zombies.js) -> partes com pivô
function bstRigModel(rig, k, res, canvas, linTex, hm) {
  const P2 = rigVerts(rig, k, res, canvas.width, canvas.height, hm), parts = {};
  for (const name in P2) {
    const v = P2[name].verts, out = [];
    for (let i = 0; i < v.length; i += 6) out.push(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], 1, 1, 1);
    parts[name] = { mesh: bstMesh(out), pivot: P2[name].pivot };
  }
  return { parts, tex: bstTex(canvas), skin: canvas, linTex, h: k * 32 };
}
// animal de caixas coloridas (MOB_TYPES): cada parte vira uma malha com pivô no quadril da perna
function bstBoxModel(t) {
  const parts = {};
  t.parts.forEach((p, i) => {
    const [cx, cy, cz, sx, sy, sz, c] = p, x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const C = avCorners([x0, y0, z0, x1, y1, z1]), out = [], piv = [cx, cy + sy / 2, cz];
    for (const f in C) for (const j of [0, 1, 2, 0, 2, 3]) { const q = C[f][j]; out.push(q[0] - piv[0], q[1] - piv[1], q[2] - piv[2], -1, -1, c[0], c[1], c[2]); }
    parts['p' + i] = { mesh: bstMesh(out), pivot: piv, leg: p[7] };
  });
  return { parts, tex: null, skin: null, h: t.h };
}
function bstModel(id) {
  if (BST.models[id]) return BST.models[id];
  let m;
  if (id.startsWith('zombie')) { const v = id === 'zombie' ? 'm' : id.slice(7), cv = zPaint(v); m = bstRigModel(zRig(v), ZS.K, ZR, cv, true, zHeights(cv)); }
  else if (id === 'avatar') m = bstRigModel(avRig(), AVK, 1, avPaint(), false);
  else m = bstBoxModel(MOB_TYPES[id]);
  return (BST.models[id] = m);
}
function bstSelect(id) {
  BST.cur = id;
  BST.el.querySelectorAll('.bl button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  const it = BST_LIST.find((x) => x.id === id), m = bstModel(id);
  BST.el.querySelector('.bi').innerHTML = `<b>${it.name}</b>${it.info}`;
  const sk = BST.el.querySelector('canvas.bskin'), note = BST.el.querySelector('.br small');
  if (m.skin) {
    sk.style.display = 'block'; sk.width = m.skin.width; sk.height = m.skin.height;
    const c2 = sk.getContext('2d'), src = m.skin.getContext('2d').getImageData(0, 0, m.skin.width, m.skin.height);
    if (m.linTex) for (let i = 0; i < src.data.length; i += 4) for (let k = 0; k < 3; k++) src.data[i + k] = Math.round(Math.pow(src.data[i + k] / 255, 1 / 2.2) * 255);   // mostra em sRGB
    c2.putImageData(src, 0, 0);
    note.textContent = `${m.skin.width}×${m.skin.height} px — cabeça, corpo, braços e pernas abertos (frente, lados, costas, topo, base)`;
  } else { sk.style.display = 'none'; note.textContent = 'Modelo de caixas com cor sólida (sem textura)'; }
  BST.dist = Math.max(2.8, m.h * 2.3);
}

function bstFrame(dt) {
  const g = BST.gl, cv = BST.cv, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  BST.t += dt; if (BST.auto) BST.yaw += dt * 0.5;
  g.viewport(0, 0, cv.width, cv.height);
  const n = BST.night;
  g.clearColor(n ? 0.02 : 0.1, n ? 0.025 : 0.12, n ? 0.04 : 0.16, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
  g.enable(g.DEPTH_TEST); g.disable(g.CULL_FACE);
  const m = bstModel(BST.cur);
  const proj = perspective(0.62, cv.width / cv.height, 0.05, 60);
  const view = m4.chain(m4.t(0, -m.h * 0.5, -BST.dist), m4.rx(BST.pitch), m4.ry(BST.yaw));
  g.useProgram(BST.prog);
  g.uniformMatrix4fv(BST.U.uVP, false, proj);
  const L = [0.45, 0.8, 0.4], l = Math.hypot(...L);
  g.uniform3f(BST.U.uL, L[0] / l, L[1] / l, L[2] / l);
  g.uniform3f(BST.U.uAmb, ...(n ? [0.05, 0.06, 0.1] : [0.38, 0.4, 0.45])); g.uniform3f(BST.U.uSun, ...(n ? [0.16, 0.2, 0.32] : [1.0, 0.95, 0.85]));
  g.uniform1f(BST.U.uLinTex, m.linTex ? 1 : 0);
  if (m.tex) { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, m.tex); g.uniform1i(BST.U.uTex, 0); }
  g.uniform1f(BST.U.uUseTex, m.tex ? 1 : 0); g.uniform1f(BST.U.uEmit, 0);
  const draw = (part, M, emit) => { g.uniform1f(BST.U.uEmit, emit ? 1 : 0); g.uniformMatrix4fv(BST.U.uM, false, mul(view, M)); g.bindVertexArray(part.mesh.vao); g.drawArrays(g.TRIANGLES, 0, part.mesh.n); };
  const P = m.parts, t = BST.t, walkPh = t * 4;
  if (BST.cur.startsWith('zombie')) {
    const K = ZS.K, ps = zPose(t, walkPh, true, 0, 1), base = m4.rz(ps.sway);
    const at = (name, ...rot) => m4.chain(base, m4.t(...P[name].pivot), ...rot);
    draw(P.legR, at('legR', m4.rx(-ps.walk))); draw(P.legL, at('legL', m4.rx(ps.walk)));
    const body = m4.chain(base, m4.t(0, 12 * K, 0), m4.rx(-ps.lean));
    const up = (name, ...rot) => m4.chain(body, m4.t(P[name].pivot[0], P[name].pivot[1] - 12 * K, P[name].pivot[2]), ...rot);
    draw(P.body, body);
    draw(P.armR, up('armR', m4.ry(-0.08), m4.rx(ps.armR), m4.rz(0.05)));
    draw(P.armL, up('armL', m4.ry(0.1), m4.rx(ps.armL), m4.rz(-0.05)));
    const head = up('head', m4.rz(ps.headZ), m4.rx(-ps.headX));
    draw(P.head, head); draw(P.eyesDeep || P.eyes, head, true);
  } else if (BST.cur === 'avatar') {
    const walk = Math.sin(walkPh) * 0.5, at = (name, ...rot) => m4.chain(m4.t(...P[name].pivot), ...rot);
    draw(P.legR, at('legR', m4.rx(-walk))); draw(P.legL, at('legL', m4.rx(walk))); draw(P.body, at('body'));
    draw(P.armR, at('armR', m4.rx(walk * 0.8), m4.rz(-0.05))); draw(P.armL, at('armL', m4.rx(-walk * 0.8), m4.rz(0.05))); draw(P.head, at('head'));
  } else {
    for (const k in P) { const p = P[k], sw = p.leg ? Math.sin(walkPh) * 0.6 * p.leg : 0; draw(p, m4.chain(m4.t(...p.pivot), m4.rx(sw))); }
  }
  g.bindVertexArray(null);
}

// botão no menu principal
(function () {
  const map = document.getElementById('btn-map'); if (!map) return;
  const b = document.createElement('button'); b.className = 'gbtn'; b.id = 'btn-bichos'; b.textContent = 'Bichos';
  b.addEventListener('click', (e) => { e.stopPropagation(); bstOpen(); });
  map.after(b);
})();
