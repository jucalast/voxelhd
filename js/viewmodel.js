'use strict';
/* viewmodel.js — mão e item segurado em primeira pessoa (opção "Mostrar mão e item" em Opções; H esconde junto com o HUD).
   Desenhado depois do mundo, com o depth limpo (nunca atravessa paredes) e projeção própria, dentro do alvo da cena (recebe o mesmo grading).
   Reaproveita o programa e as malhas dos itens soltos (drops3d.js). Luz: céu e luz de bloco da célula do jogador (volume de luz do chunk). */
const VM = { sw: 0, equip: 1, lastId: -2, P: new Float32Array(16) };
const m4 = {
  id() { const o = new Float32Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  mul(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[c * 4 + k]; r[c * 4 + i] = s; } return r; },
  t(x, y, z) { const o = m4.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
  rx(a) { const o = m4.id(), c = Math.cos(a), s = Math.sin(a); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o; },
  ry(a) { const o = m4.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; },
  rz(a) { const o = m4.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o; },
  s(k) { const o = m4.id(); o[0] = o[5] = o[10] = k; return o; },
  chain(...ms) { return ms.reduce((acc, m) => m4.mul(acc, m)); }
};

// brilho na posição do jogador: céu (com sol, se exposto) e luz de bloco da célula, lidos do volume de luz do chunk
function vmLight(ex, ey, ez, S) {
  const x = Math.floor(ex), y = Math.floor(ey), z = Math.floor(ez), ch = chunks.get(key(x >> 4, z >> 4));
  let bl = 0, sky = 8;
  if (ch && ch.light && y >= 0 && y < H) { const o = (((z & 15) * H + y) * 16 + (x & 15)) * 2; bl = ch.light[o] * 7 / 255; sky = ch.light[o + 1] * 8 / 255; }
  const skyF = Math.pow(sky / 8, 1.6), amb = (S.ambS[0] + S.ambS[1] + S.ambS[2]) / 3, sun = (S.LCol[0] + S.LCol[1] + S.LCol[2]) / 3;
  return Math.max(0.06, Math.min(1.5, amb * 0.95 * skyF + sun * 0.28 * skyF + (bl / 7) * (bl / 7) * 1.4));
}

function drawViewModel(dt, aspect, light) {
  if (!OPT.hand || !ready || document.body.classList.contains('nohud')) return;
  if (!progMini) initMini();
  if (!AVS.parts) avBuild();                                                    // o braço é o do personagem (avatar.js)
  const id = typeof selItem === 'function' ? (selItem() || 0) : 0;
  if (id !== VM.lastId) { VM.lastId = id; VM.equip = 0; }                     // troca de item: abaixa e sobe
  VM.equip = Math.min(1, VM.equip + dt * 5);
  const gun = typeof isWeapon === 'function' && isWeapon(id), kick = gun && typeof WPN !== 'undefined' ? WPN.kick : 0;   // arma: sem golpe, com coice
  VM.sw = (held === 0 || held === 2) && !gun ? VM.sw + dt * 10 : 0;                    // segurando o botão: movimento de bater/colocar
  const sw = VM.sw > 0 ? Math.abs(Math.sin(VM.sw)) : 0;
  const ba = OPT.bob ? bobAmp : 0, bx = Math.cos(bobPhase) * 0.012 * ba, by = -Math.abs(Math.sin(bobPhase)) * 0.016 * ba;
  const eq = (1 - VM.equip) * (1 - VM.equip);
  const gm = gun && typeof GUN_MODELS !== 'undefined' ? GUN_MODELS[id] : null;   // arma em tamanho real: a mão vai na empunhadura do modelo
  const ads = gm ? WPN.adsT : 0, rl = gm && WPN.reload > 0 ? Math.sin(Math.PI * (1 - WPN.reload / WPN.reloadMax)) : 0;   // mirando: arma vai ao centro; recarregando: abaixa e gira
  if (gm && gm.scope && ads > 0.85) { gl.activeTexture(gl.TEXTURE0); return; }   // luneta na cara: só o retículo (weapons.js)
  const ah = gm && gm.ads ? gm.ads : gm ? [gm.hold[0] * 0.4, gm.hold[1] * 0.8, gm.hold[2]] : null, lerp = (i) => gm.hold[i] + (ah[i] - gm.hold[i]) * ads, bk = 1 - ads * 0.85;
  const hp = gm ? [lerp(0) + bx * bk, lerp(1) + by * bk - eq * 0.5 - rl * 0.12, lerp(2) + kick * (0.12 - ads * 0.06)] : [0.30 + bx, -0.25 + by - eq * 0.35 - sw * 0.05, -0.55 - sw * 0.10];
  const hand = m4.chain(m4.t(hp[0] + (gm ? 0.02 : 0), hp[1] - (gm ? 0.02 : 0), hp[2] + (gm ? 0.04 : 0)), m4.ry(0.42 - sw * 0.35), m4.rx(0.62 - sw * 0.7 + (gm ? 0 : kick * 0.45)));
  perspective(70 * Math.PI / 180, aspect, 0.01, 10, VM.P);

  gl.clear(gl.DEPTH_BUFFER_BIT);                                               // sempre na frente do mundo
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.useProgram(progMini);
  gl.uniform3f(UMN.uPos, 0, 0, 0); gl.uniform3f(UMN.uDim, 1, 1, 1); gl.uniform1f(UMN.uScl, 1); gl.uniform1f(UMN.uAng, 0);
  gl.uniform4f(UMN.uUV, 0, 0, 1, 1); gl.uniform1f(UMN.uFlat, 0); gl.uniform1f(UMN.uAlpha, 1); gl.uniform1f(UMN.uLight, light);
  // braço: o braço direito do personagem deitado para a frente (mão na ponta), com a manga do moletom
  gl.activeTexture(gl.TEXTURE0 + AVS.unit); gl.bindTexture(gl.TEXTURE_2D, AVS.tex); gl.uniform1i(UMN.uAtlas, AVS.unit);
  gl.uniformMatrix4fv(UMN.uVP, false, m4.mul(VM.P, m4.chain(hand, m4.t(0, 0, 0.28), m4.rx(Math.PI / 2), m4.s(0.45))));
  gl.bindVertexArray(AVS.parts.armR.vao); gl.drawArrays(gl.TRIANGLES, 0, AVS.parts.armR.n);
  // item na mão
  if (gm) {                                                                    // modelo 3D da arma: cano quase reto para a mira, coice levanta a boca
    drawWeaponMesh(id, m4.mul(VM.P, m4.chain(m4.t(hp[0], hp[1], hp[2]), m4.ry(0.03 * (1 - ads)), m4.rx(kick * (0.22 - ads * 0.12) - rl * 0.5), m4.rz((gm.tilt || 0) * (1 - ads) + rl * 0.6))));
    gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); return;
  }
  const m = id > 0 ? itemMesh(id) : null;
  if (m) {
    const flat = m.atlas === 1;
    const pose = flat ? m4.chain(m4.t(0, 0.02, -0.06), m4.rx(-0.62), m4.ry(-1.35), m4.rz(0.25), m4.s(0.42))   // ferramenta: de lado, pega pela base
      : m4.chain(m4.t(0, 0.05, -0.08), m4.rx(-0.62), m4.ry(0.75), m4.s(0.30));                                 // bloco/móvel: cubinho em 3/4 sobre a mão
    const unit = flat ? 6 : 5;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, flat ? iconAtlas : tileAtlas); gl.uniform1i(UMN.uAtlas, unit);
    gl.uniformMatrix4fv(UMN.uVP, false, m4.mul(VM.P, m4.mul(hand, pose)));
    gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
