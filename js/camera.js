'use strict';
/* camera.js — Câmera: frustum culling e matriz de luz */
/* ---------------------------------------------------------------------
   Render
   --------------------------------------------------------------------- */
const planes = new Float32Array(24);
function extractPlanes(m) {
  const r = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const r0 = r(0), r1 = r(1), r2 = r(2), r3 = r(3);
  [r3.map((v, i) => v + r0[i]), r3.map((v, i) => v - r0[i]), r3.map((v, i) => v + r1[i]),
  r3.map((v, i) => v - r1[i]), r3.map((v, i) => v + r2[i]), r3.map((v, i) => v - r2[i])].forEach((p, i) => planes.set(p, i * 4));
}
function boxVisible(x, y, z, s) {
  for (let i = 0; i < 6; i++) {
    const a = planes[i * 4], b = planes[i * 4 + 1], c = planes[i * 4 + 2], d = planes[i * 4 + 3];
    if (a * (a > 0 ? x + s : x) + b * (b > 0 ? y + s : y) + c * (c > 0 ? z + s : z) + d < 0) return false;
  }
  return true;
}
function lightMatrix(L, ex, ey, ez, out) {
  const up0 = Math.abs(L[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
  const r = norm3(cross3(up0, L)), u = cross3(L, r);
  const texel = 2 * SHADOW_R / SM;
  const exl = ex * r[0] + ey * r[1] + ez * r[2], eyl = ex * u[0] + ey * u[1] + ez * u[2];
  const fx = exl - Math.round(exl / texel) * texel, fy = eyl - Math.round(eyl / texel) * texel;
  const S = SHADOW_R, D = SHADOW_D, m = out || new Float32Array(16);
  m[0] = r[0] / S; m[4] = r[1] / S; m[8] = r[2] / S; m[12] = fx / S;
  m[1] = u[0] / S; m[5] = u[1] / S; m[9] = u[2] / S; m[13] = fy / S;
  m[2] = -L[0] / D; m[6] = -L[1] / D; m[10] = -L[2] / D; m[14] = 0;
  m[15] = 1;
  return m;
}
