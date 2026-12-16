'use strict';
/* avatar.js — o personagem do jogador, na resolução de skin do Minecraft (rosto 8×8, corpo 8×12×4, braços e pernas 4×12×4; 1 px = 1,8 m / 32):
   cabelo castanho-escuro bagunçado com franja em mechas sobre a testa, olhos de 2 linhas (branco por fora, íris escura, linha de baixo cinza-azulada), sem boca;
   moletom preto com capuz nas costas, cordões brancos de 1 px e logo 2×2 no peito; mangas com duas listras brancas e mão de 2 px; calça cargo preta larga com
   bolsos laterais que saltam para fora; tênis pretos de sola branca. Textura 64×96: disposição clássica 64×64 (base + camada externa) e ladrilhos 8×8 embaixo
   para as peças 3D (mechas, capuz, bolsos). A camada externa é 0,5 px maior que a base, como no Minecraft. Pixels grandes e poucos tons por área. */
const AVK = 1.8 / 32, AV_TW = 64, AV_TH = 96;
const AV_UV = {
  head: [0, 0, 8, 8, 8], hat: [32, 0, 8, 8, 8], body: [16, 16, 8, 12, 4], jacket: [16, 32, 8, 12, 4],
  armR: [40, 16, 4, 12, 4], sleeveR: [40, 32, 4, 12, 4], armL: [32, 48, 4, 12, 4], sleeveL: [48, 48, 4, 12, 4],
  legR: [0, 16, 4, 12, 4], pantsR: [0, 32, 4, 12, 4], legL: [16, 48, 4, 12, 4], pantsL: [0, 48, 4, 12, 4]
};
const AV_TILE = (i) => [(i % 8) * 8, 64 + Math.floor(i / 8) * 8, 8, 8];   // 0 = cabelo, 1 = capuz, 2 = bolso
function avFaces(u, v, w, h, d) {
  return { right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + 2 * d + w, v + d, w, h], top: [u + d, v, w, d], bottom: [u + d + w, v, w, d] };
}
function avCorners(b) {
  const [x0, y0, z0, x1, y1, z1] = b;
  return {
    front: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]],
    back: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]],
    right: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]],
    left: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]],
    top: [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0]],
    bottom: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]]
  };
}
const AV_SHADE = { front: 0.9, back: 0.74, right: 0.82, left: 0.7, top: 1.0, bottom: 0.5 };

// esqueleto em px (pivôs: cabeça no pescoço, braços no ombro, tronco e pernas no quadril). Volume em blocos de pixel inteiro, como na referência.
// cabelo cacheado e cheio: "nuvem" de cubinhos de 1 px em volta da cabeça, com alturas e saliências variadas (silhueta irregular da referência),
// cada cubo numa cor sólida de castanho (escuro, base, médio, claro). Determinístico: o mesmo boneco sempre.
function avHair() {
  const out = [], col = (x, y, z, light) => { const r = avHash(x * 7 + 3, y * 5 + 1, z * 11 + 97); const t = r + light; return { tile: t < 0.3 ? 3 : t < 0.75 ? 4 : t < 1.05 ? 5 : 6 }; };
  const add = (b, light) => out.push({ b, uv: col(b[0], b[1], b[2], light) });
  // topo: colunas de 1×1 px subindo 1 a 3 px acima da cabeça, mais altas no meio e atrás, mais baixas na borda da frente
  for (let gx = -5; gx <= 4; gx++) for (let gz = -5; gz <= 4; gz++) {
    const edge = gx === -5 || gx === 4 || gz === -5 || gz === 4, r = avHash(gx, gz, 301);
    if (edge && r < 0.3) continue;                                                // borda falhada: silhueta de cachos
    const mid = 1 - (Math.abs(gx + 0.5) + Math.abs(gz - 0.5)) / 9;
    const h = (edge ? 0.7 : 1.2) + Math.floor(r * 3) * 0.6 + mid * 1.2 - (gz === -5 ? 0.6 : 0);
    const lo = edge ? 6.6 + avHash(gx, gz, 302) * 1.2 : 8;
    add([gx, lo, gz, gx + 1, 8 + Math.max(0.6, h), gz + 1], 0.25);
  }
  // laterais: cachos saindo 0,6 a 1,6 px; descem até a altura dos olhos na frente e até a nuca atrás
  for (const s of [-1, 1]) for (let gz = -4; gz <= 3; gz++) for (let gy = 2; gy <= 7; gy++) {
    if (gz <= -3 && gy < 4) continue;
    const d = 0.6 + avHash(gz * s, gy, 311) * 1.0;
    if (gy === 2 && avHash(gz, s, 312) < 0.5) continue;
    add(s > 0 ? [4.4, gy, gz, 4.4 + d, gy + 1, gz + 1] : [-4.4 - d, gy, gz, -4.4, gy + 1, gz + 1], 0);
  }
  // nuca: cobre a parte de trás até embaixo
  for (let gx = -4; gx <= 3; gx++) for (let gy = 1; gy <= 7; gy++) {
    if (gy === 1 && (gx === -1 || gx === 0)) continue;                           // aparece um pouco de pescoço
    const d = 0.6 + avHash(gx, gy, 321) * 1.1;
    add([gx, gy, 4.4, gx + 1, gy + 1, 4.4 + d], 0.05);
  }
  // franja: uma mecha por coluna, comprimentos diferentes; sobre os olhos (colunas 1–2 e 5–6) para logo acima deles
  const BOT = [3.0, 4.1, 4.0, 3.3, 3.6, 4.0, 4.2, 3.1];
  for (let c = 0; c < 8; c++) {
    const x = -4 + c, d = 0.6 + avHash(c, 0, 331) * 0.8;
    add([x, BOT[c], -4.4 - d, x + 1, 8.6, -4.4], 0.15);
    if (avHash(c, 1, 332) > 0.45) add([x, 6 + avHash(c, 2, 333), -4.4 - d - 0.7, x + 1, 8.8, -4.4 - d], 0.35);   // mecha mais saliente por cima
  }
  return out;
}
function avRig() {
  const T = (i) => ({ tile: i });
  return {
    head: { pivot: [0, 24, 0], boxes: [{ b: [-4, 0, -4, 4, 8, 4], uv: 'head' }, { b: [-4.5, -0.5, -4.5, 4.5, 8.5, 4.5], uv: 'hat', over: 1 }, ...avHair()] },
    body: { pivot: [0, 12, 0], boxes: [{ b: [-4, 0, -2, 4, 12, 2], uv: 'body' }, { b: [-4.25, -0.25, -2.25, 4.25, 12.25, 2.25], uv: 'jacket', over: 1 },
      { b: [-3.5, 7, 2.25, 3.5, 12.4, 3.6], uv: T(1) }, { b: [-2.5, 6.2, 2.3, 2.5, 7.2, 3.2], uv: T(1) }] },               // capuz caído nas costas
    armR: { pivot: [6, 24, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'armR' }, { b: [-2.25, -12.25, -2.25, 2.25, 0.25, 2.25], uv: 'sleeveR', over: 1 }] },
    armL: { pivot: [-6, 24, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'armL' }, { b: [-2.25, -12.25, -2.25, 2.25, 0.25, 2.25], uv: 'sleeveL', over: 1 }] },
    legR: { pivot: [2, 12, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'legR' }, { b: [-2.3, -12, -2.3, 2.3, 0.3, 2.3], uv: 'pantsR', over: 1 }, { b: [2.3, -7.6, -1.2, 3, -4.4, 1.2], uv: T(2) }] },
    legL: { pivot: [-2, 12, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'legL' }, { b: [-2.3, -12, -2.3, 2.3, 0.3, 2.3], uv: 'pantsL', over: 1 }, { b: [-3, -7.6, -1.2, -2.3, -4.4, 1.2], uv: T(2) }] }
  };
}
function avFaceRects(box) {
  if (box.uv.tile !== undefined) { const r = AV_TILE(box.uv.tile); return { front: r, back: r, right: r, left: r, top: r, bottom: r }; }
  return avFaces(...AV_UV[box.uv]);
}

/* ---------- pintura da skin, pixel a pixel ---------- */
const avHash = (x, y, s) => { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const AVC = {
  hair: '#3f281a', hairM: '#4f3322', hairD: '#28180f', hairL: '#654330',
  skin: '#e9b48e', skinSh: '#d39c76', white: '#ece9e6', eyeD: '#0f0e10', eyeB: '#9e9a98',
  hood: '#1b1718', hoodL: '#262122', hoodD: '#100d0e', stripe: '#dcd6d0',
  pants: '#1c191a', pantsL: '#262122', pantsD: '#0f0d0e', shoe: '#141213', sole: '#e9e4de'
};
function avPaint() {
  const cv = document.createElement('canvas'); cv.width = AV_TW; cv.height = AV_TH;
  const g = cv.getContext('2d');
  const put = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const paint = (key, fn) => { const F = avFaces(...AV_UV[key]); for (const f in F) { const [x0, y0, w, h] = F[f]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(f, x, y, w, h); if (c) put(x0 + x, y0 + y, c); } } };
  const hairC = (x, y, s) => { const r = avHash(x, y, s); return r < 0.4 ? AVC.hair : r < 0.7 ? AVC.hairM : r < 0.88 ? AVC.hairD : AVC.hairL; };

  // rosto 8×8 (x = 0 à esquerda de quem olha). H cabelo, s sombra da franja, S pele, W branco do olho, D íris, B íris embaixo. Sem boca.
  const FACE = ['HHHHHHHH', 'HHHHHHHH', 'HHHHHHHH', 'ssssssss', 'SWDSSDWS', 'SBDSSDBS', 'SSSSSSSS', 'SSSSSSSS'];
  paint('head', (f, x, y) => {
    if (f === 'top') return hairC(x, y, 11);
    if (f === 'bottom') return AVC.skinSh;
    if (f === 'front') {
      const k = FACE[y][x];
      return k === 'H' ? hairC(x, y, 12) : k === 's' ? AVC.skinSh : k === 'W' ? AVC.white : k === 'D' ? AVC.eyeD : k === 'B' ? AVC.eyeB : AVC.skin;
    }
    if (f === 'back') return y <= 6 ? hairC(x, y, 13) : (x === 0 || x === 7 ? hairC(x, y, 13) : AVC.skinSh);
    // laterais: cabelo até a linha 4; na metade de trás desce até a nuca (u = 0 é o lado de trás)
    return y <= 4 || (x <= 3 && y <= 6) ? hairC(x, y, 14) : AVC.skin;
  });
  // camada externa da cabeça: mechas soltas em pixel inteiro
  paint('hat', (f, x, y) => {
    if (f === 'bottom') return null;
    if (f === 'top') return avHash(x, y, 21) > 0.2 ? hairC(x, y, 21) : null;
    if (f === 'front') return (y <= 1 && avHash(x, y, 22) > 0.35) || (y === 2 && (x === 0 || x === 3 || x === 7)) ? hairC(x, y, 22) : null;
    if (f === 'back') return y <= 6 && avHash(x, y, 23) > 0.25 ? hairC(x, y, 23) : null;
    return (y <= 3 && avHash(x, y, 24) > 0.3) || (x <= 2 && y <= 6 && avHash(x, y, 25) > 0.5) ? hairC(x, y, 24) : null;
  });

  // moletom 8×12×4: gola escura, cordões brancos de 1 px nas colunas 2 e 4, logo 2×2, barra escura; capuz nas costas
  const hoodie = (f, x, y, w) => {
    if (f === 'top') return y === 1 && x >= 2 && x <= 5 ? AVC.hoodD : AVC.hood;
    if (f === 'bottom') return AVC.hoodD;
    if (y === 11) return AVC.hoodD;
    if (f === 'front') {
      if (y === 0 && x >= 2 && x <= 5) return AVC.hoodD;
      if (x === 2 && y >= 1 && y <= 6) return y === 6 ? AVC.hoodD : AVC.stripe;          // cordão comprido com ponteira
      if (x === 4 && y >= 1 && y <= 4) return y === 4 ? AVC.hoodD : AVC.stripe;          // cordão curto
      if (x >= 5 && x <= 7 && (y === 4 || (y === 3 && x !== 6))) return AVC.stripe;     // logo: coroa branca
      return (x === 0 || x === 7) ? AVC.hoodD : (avHash(x, y, 31) > 0.82 ? AVC.hoodL : AVC.hood);
    }
    if (f === 'back') {
      if (y <= 4 && x >= 1 && x <= 6) return (y === 4 || x === 1 || x === 6) ? AVC.hoodD : AVC.hoodL;   // capuz caído
      return avHash(x, y, 32) > 0.85 ? AVC.hoodL : AVC.hood;
    }
    return avHash(x, y, 33) > 0.8 ? AVC.hoodD : AVC.hood;
  };
  paint('body', hoodie); paint('jacket', hoodie);
  // mangas 4×12×4: preto, listra branca (linha 7), preto, listra branca (linha 9), mão de pele (linhas 10–11)
  const sleeve = (over) => (f, x, y) => {
    if (f === 'top') return AVC.hood;
    if (f === 'bottom') return over ? null : AVC.skin;
    if (y >= 10) return over ? null : (y === 10 ? AVC.skinSh : AVC.skin);
    if (y === 6 || y === 8) return AVC.stripe;
    return y === 7 || y === 9 ? AVC.hoodD : (avHash(x, y, 41) > 0.85 ? AVC.hoodL : AVC.hood);
  };
  paint('armR', sleeve(false)); paint('armL', sleeve(false)); paint('sleeveR', sleeve(true)); paint('sleeveL', sleeve(true));
  // calça cargo 4×12×4 (linhas 0–9) com bolso no lado de fora; tênis (linhas 10–11): cabedal preto e sola branca
  const pants = (outer, over) => (f, x, y) => {
    if (f === 'top') return AVC.pants;
    if (y >= 10 || f === 'bottom') {
      if (over) return null;
      if (f === 'bottom' || y === 11) return AVC.sole;
      if (f === 'front') return x === 1 || x === 2 ? AVC.sole : AVC.shoe;                // biqueira branca
      return (f === 'right' || f === 'left') && x === 3 ? AVC.sole : AVC.shoe;
    }
    if (f === outer && y >= 3 && y <= 7) return y === 3 ? AVC.pantsD : (x === 0 || x === 3 || y === 7 ? AVC.pantsD : AVC.pantsL);
    if (f === 'front' && y === 6 && (x === 1 || x === 2)) return AVC.pantsD;
    if (y === 9) return AVC.pantsD;
    return avHash(x, y, over ? 51 : 52) > 0.82 ? AVC.pantsL : AVC.pants;
  };
  paint('legR', pants('right', false)); paint('pantsR', pants('right', true)); paint('legL', pants('left', false)); paint('pantsL', pants('left', true));
  // ladrilhos das peças 3D
  const tile = (i, fn) => { const [x0, y0] = AV_TILE(i); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) put(x0 + x, y0 + y, fn(x, y)); };
  tile(0, (x, y) => hairC(x, y, 61));
  tile(1, (x, y) => (x === 0 || x === 7 || y === 0) ? AVC.hoodD : AVC.hoodL);
  tile(2, (x, y) => (x === 0 || x === 7 || y <= 1 || y === 7) ? AVC.pantsD : AVC.pantsL);
  [AVC.hairD, AVC.hair, AVC.hairM, AVC.hairL].forEach((c, i) => tile(3 + i, () => c));    // cores sólidas dos cachos
  return cv;
}

/* ---------- malhas e textura na GPU ---------- */
const AVS = { tex: null, parts: null, unit: 9, bodyYaw: null };
function avBuild() {
  const cv = avPaint();
  AVS.tex = glTex(cv, AVS.unit);
  const rig = avRig(), e = 0.02;
  AVS.parts = {};
  for (const name in rig) {
    const out = [];
    for (const box of rig[name].boxes) {
      const C = avCorners(box.b.map((v) => v * AVK)), R = avFaceRects(box);
      for (const f in C) {
        const [sx, sy, sw, sh] = R[f], q = C[f];
        const uv = [[sx + e, sy + e], [sx + sw - e, sy + e], [sx + sw - e, sy + sh - e], [sx + e, sy + sh - e]].map(([u, v]) => [u / AV_TW, v / AV_TH]);
        for (const i of [0, 1, 2, 0, 2, 3]) out.push(q[i][0], q[i][1], q[i][2], uv[i][0], uv[i][1], AV_SHADE[f]);
      }
    }
    AVS.parts[name] = makeMesh(out);
    AVS.parts[name].pivot = rig[name].pivot.map((v) => v * AVK);
  }
}

// terceira pessoa: o personagem (corpo acompanha a cabeça com atraso, braços e pernas ao andar, respiração, golpe, pose sentada)
const PM = { sw: 0, t: 0 };
function drawPlayerModel(VP, ex, ey, ez, light, dt) {
  if (!(OPT.cam > 0) || !ready) return;
  if (!progMini) initMini();
  if (!AVS.parts) avBuild();
  PM.t += dt;
  PM.sw = (held === 0 || held === 2) ? PM.sw + dt * 10 : 0;
  const sw = PM.sw > 0 ? Math.abs(Math.sin(PM.sw)) : 0, moving = bobAmp > 0.05, walk = Math.sin(bobPhase) * 0.75 * Math.min(1, bobAmp * 1.5);
  if (AVS.bodyYaw === null) AVS.bodyYaw = P.yaw;
  let dy = P.yaw - AVS.bodyYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  if (moving) AVS.bodyYaw += dy * Math.min(1, dt * 10);                       // andando, o corpo vira para onde olha
  else if (Math.abs(dy) > 0.8) AVS.bodyYaw += (dy - Math.sign(dy) * 0.8);     // parado, a cabeça gira até ~45° antes de o corpo acompanhar
  dy = Math.atan2(Math.sin(P.yaw - AVS.bodyYaw), Math.cos(P.yaw - AVS.bodyYaw));
  const breath = Math.sin(PM.t * 1.6) * 0.03, sit = typeof sitting !== 'undefined' && sitting;
  const base = m4.chain(m4.t(P.x - ex, P.y - ey + (sit ? -0.32 : 0), P.z - ez), m4.ry(AVS.bodyYaw));
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.useProgram(progMini);
  gl.uniform3f(UMN.uPos, 0, 0, 0); gl.uniform3f(UMN.uDim, 1, 1, 1); gl.uniform1f(UMN.uScl, 1); gl.uniform1f(UMN.uAng, 0);
  gl.uniform4f(UMN.uUV, 0, 0, 1, 1); gl.uniform1f(UMN.uFlat, 0); gl.uniform1f(UMN.uAlpha, 1); gl.uniform1f(UMN.uLight, Math.max(0.55, Math.min(1.15, light * 1.3)));   // legível em ambiente interno; roupa preta continua preta perto das lanternas
  gl.activeTexture(gl.TEXTURE0 + AVS.unit); gl.bindTexture(gl.TEXTURE_2D, AVS.tex); gl.uniform1i(UMN.uAtlas, AVS.unit);
  const at = (name, ...rot) => m4.chain(base, m4.t(...AVS.parts[name].pivot), ...rot);
  const draw = (name, M) => { const m = AVS.parts[name]; gl.uniformMatrix4fv(UMN.uVP, false, m4.mul(VP, M)); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
  const legA = sit ? 1.45 : walk;
  draw('legR', at('legR', m4.rx(sit ? legA : -legA)));
  draw('legL', at('legL', m4.rx(legA)));
  draw('body', at('body'));
  const id = typeof selItem === 'function' ? (selItem() || 0) : 0;
  const gm = typeof GUN_MODELS !== 'undefined' && !sit ? GUN_MODELS[id] : null, aim = Math.PI / 2 + P.pitch * 0.9;   // arma: os dois braços apontam para onde a cabeça olha
  const armR = gm ? at('armR', m4.ry(dy), m4.rx(aim)) : at('armR', m4.rx(-walk * 0.8 + sw * 1.3 + (held === -1 ? 0 : 0.12)), m4.rz(-0.05 - breath));
  draw('armR', armR);
  draw('armL', gm && !gm.oneHand ? at('armL', m4.ry(dy - 0.55), m4.rx(aim)) : at('armL', m4.rx(walk * 0.8), m4.rz(0.05 + breath)));
  draw('head', at('head', m4.ry(dy), m4.rx(P.pitch)));
  if (gm) drawWeaponMesh(id, m4.mul(VP, m4.chain(armR, m4.t(0, -0.6, 0), m4.rx(-Math.PI / 2))));   // arma em tamanho real na mão (cano para a frente)
  const m = id > 0 && !gm ? itemMesh(id) : null;   // item na mão direita
  if (m) {
    const flat = m.atlas === 1, unit = flat ? 6 : 5;
    const pose = flat ? m4.chain(m4.t(0, -0.62, -0.1), m4.rx(-1.2), m4.ry(-1.5), m4.s(0.75)) : m4.chain(m4.t(0, -0.66, -0.18), m4.rx(-0.3), m4.ry(0.75), m4.s(0.5));
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, flat ? iconAtlas : tileAtlas); gl.uniform1i(UMN.uAtlas, unit);
    gl.uniformMatrix4fv(UMN.uVP, false, m4.mul(VP, m4.mul(armR, pose))); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
