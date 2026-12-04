'use strict';
/* textures-modern.js — texturas procedurais modernas (chaves = nomes de layer em models.js) */
function modernTextures() {
  const TAU = Math.PI * 2;
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const mod = (a, n) => ((a % n) + n) % n;
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const px = (c, h, k, a) => k ? [c[0] + k, c[1] + k, c[2] + k, a === undefined ? 255 : a, h] : [c[0], c[1], c[2], a === undefined ? 255 : a, h];

  /* ---------- porcelanatos ---------- */
  const porcBase = (base, seed, o) => (x, y) => {
    const lx = x, ly = y, pid = 0;                                 // uma única placa por face de bloco
    if (lx === 0 || ly === 0 || lx === 63 || ly === 63) return px(o.joint, 0.06, (H2(x, y, seed + 8) - 0.5) * 4);
    const cl = (nz(x, y, seed, 32) - 0.5) * o.cl + (nz(x, y, seed + 1, 16) - 0.5) * o.cl * 0.7 + (nz(x, y, seed + 2, 8) - 0.5) * o.cl * 0.4;
    const k = cl + (H2(x, y, seed + 3) - 0.5) * o.fine + (H2(pid, 0, seed + 9) - 0.5) * o.tone + ((1 - (lx + ly) / 126) - 0.5) * o.sh;
    return px(base, 0.62 + cl / 400, k);
  };
  const veinD = (x, y, s, ia, ib) => { // distancia (em ciclos) ao veio mais proximo; fase com numero inteiro de ciclos => tileavel
    const w = (nz(x, y, s + 1, 32) - 0.5) * 1.1 + (nz(x, y, s + 2, 16) - 0.5) * 0.55 + (nz(x, y, s + 3, 8) - 0.5) * 0.22;
    const p = (ia * x + ib * y) / 64 + w + H2(s, 7, 9);
    return Math.abs(p - Math.floor(p) - 0.5);
  };
  const VD = [[1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [0, 2], [2, 0], [1, -2]];
  const carrara = (x, y) => {
    const lx = x, ly = y, pid = 0, s = 300 + pid * 13, d0 = VD[(pid * 3 + 1) % 8], d1 = VD[(pid * 5 + 4) % 8];
    if (lx === 0 || ly === 0 || lx === 63 || ly === 63) return px([200, 200, 198], 0.06);
    const v1 = veinD(x, y, s, d0[0], d0[1]), v2 = veinD(x, y, s + 40, d1[0] * 2, d1[1] * 2);
    const a = Math.pow(clamp01(1 - (0.5 - v1) / 0.1), 1.4), b = Math.pow(clamp01(1 - (0.5 - v2) / 0.04), 1.5) * 0.5;
    const cl = (nz(x, y, 310, 16) - 0.5) * 8 + (H2(x, y, 311) - 0.5) * 3;
    const k = 240 + cl - a * 84 - b * 48;
    return [k, k + 1, k + 4, 255, 0.62 - (a + b) * 0.04];
  };
  const marquina = (x, y) => {
    const lx = x, ly = y, pid = 0, s = 330 + pid * 11, d0 = VD[(pid * 3 + 2) % 8], d1 = VD[(pid * 5 + 1) % 8];
    if (lx === 0 || ly === 0 || lx === 63 || ly === 63) return px([60, 60, 64], 0.06);
    const v1 = veinD(x, y, s, d0[0], d0[1]), v2 = veinD(x, y, s + 40, d1[0] * 2, d1[1] * 2), v3 = veinD(x, y, s + 80, d1[1] * 3, d1[0] * 3 + 1);
    const a = Math.pow(clamp01(1 - (0.5 - v1) / 0.06), 1.3), b = Math.pow(clamp01(1 - (0.5 - v2) / 0.035), 1.3) * 0.75, c = clamp01(1 - (0.5 - v3) / 0.02) * 0.4;
    const w = Math.min(1, a + b + c), base = 28 + (nz(x, y, 340, 16) - 0.5) * 7 + (H2(x, y, 341) - 0.5) * 3;
    const k = lerp(base, 225, w);
    return [k, k, k + lerp(4, 2, w), 255, 0.62 - w * 0.03];
  };

  /* ---------- vinílicos ---------- */
  const vinyl = (lo, hi, seed, gamp) => (x, y) => {
    const row = y >> 3, ly = y & 7, off = Math.floor(H2(row, 0, seed) * 64);
    const sx = mod(x - off, 64), jx = sx & 31, id = row * 2 + (sx >> 5), xs = x + id * 23;
    const c = mixc(lo, hi, H2(id, 3, seed + 1));
    const g = ((nzs(xs, y, seed + 2, 16, 1) - 0.5) * 22 + (nzs(xs, y, seed + 3, 8, 1) - 0.5) * 12 + (nzs(xs, y, seed + 5, 32, 2) - 0.5) * 12) * gamp;
    let m = 1, h = 0.64 + g / 300;
    if (jx < 2) { m = 0.5; h = 0.1; }
    else if (ly === 0) { m = 0.58; h = 0.15; }
    else if (ly === 7) { m = 0.88; h = 0.4; }
    const k = g * (m < 1 ? 0.3 : 1);
    return [c[0] * m + k, c[1] * m + k * 0.9, c[2] * m + k * 0.75, 255, h];
  };

  /* ---------- cimento queimado ---------- */
  const cement = (base, seed, amp) => (x, y) => {
    const cl = (nz(x, y, seed, 32) - 0.5) * amp * 1.3 + (nz(x, y, seed + 1, 16) - 0.5) * amp * 0.9 + (nz(x, y, seed + 8, 8) - 0.5) * amp * 0.3;
    const tr = (nzs(x, y, seed + 2, 32, 2) - 0.5) * amp * 0.5 + (nzs(x, y, seed + 3, 2, 32) - 0.5) * amp * 0.35 + (nzs(x, y, seed + 6, 16, 4) - 0.5) * amp * 0.4;
    const fine = (H2(x, y, seed + 4) - 0.5) * amp * 0.4;
    const pore = nz(x, y, seed + 5, 2) > 0.87 && H2(x, y, seed + 7) > 0.4 ? -amp * 0.9 : 0;
    const lx = x & 31, ly = y & 31, jn = lx < 2 || ly < 2;
    const k = cl + tr + fine + pore - (jn ? amp * 0.7 : 0);
    return [base[0] + k, base[1] + k, base[2] + k * 0.95, 255, jn ? 0.2 : 0.5 + (tr + cl * 0.3) / 240 + (pore ? -0.12 : 0)];
  };

  /* ---------- deck ipê ---------- */
  const deckStart = [0, 11, 22, 32, 43, 53, 64];
  const deck = (x, y) => {
    let i = 0; while (x >= deckStart[i + 1]) i++;
    const lx = x - deckStart[i];
    if (lx < 2) return [26, 17, 11, 255, 0.04];
    const yj = Math.floor(H2(i, 5, 360) * 60) + 2, jt = mod(y - yj, 64) < 2;
    const tone = (H2(i, 1, 361) - 0.5) * 26;
    const w = (nzs(x, y, 362, 32, 64) - 0.5) * 10;
    const g = Math.sin(TAU * 6 * (x + w + i * 5) / 64) * 7 + (nzs(x + i * 9, y, 363, 2, 32) - 0.5) * 22 + (nzs(x + i * 9, y, 364, 1, 8) - 0.5) * 8;
    if (jt) return [44, 28, 18, 255, 0.1];
    const bev = lx === 2 || lx === deckStart[i + 1] - deckStart[i] - 1 ? -16 : 0;
    const k = tone + g + bev;
    return [130 + k, 86 + k * 0.75, 50 + k * 0.5, 255, 0.7 + g / 150 + bev / 100];
  };

  /* ---------- gesso liso ---------- */
  const plaster = (col, seed) => (x, y) => {
    const k = (nz(x, y, seed, 16) - 0.5) * 5 + (nzs(x, y, seed + 1, 32, 8) - 0.5) * 3 + (H2(x, y, seed + 2) - 0.5) * 2;
    return [col[0] + k, col[1] + k, col[2] + k, 255, 0.5];
  };

  /* ---------- tijolinho branco ---------- */
  const tijolo = (x, y) => {
    const row = y >> 4, by = y & 15, off = (row & 1) * 16, sx = mod(x - off, 64), bx = sx & 31, bid = row * 2 + (sx >> 5);
    const paint = (nz(x, y, 380, 8) - 0.5) * 8 + (H2(x, y, 381) - 0.5) * 6 + (nz(x, y, 382, 32) - 0.5) * 6;
    if (bx < 2 || by < 2) { const k = (H2(x, y, 383) - 0.5) * 8; return [200 + k, 198 + k, 192 + k, 255, 0.05]; }
    const e = Math.min(bx - 2, 31 - bx, by - 2, 15 - by), r = sstep(0, 3, e);
    const t = (H2(bid, 0, 384) - 0.5) * 12 - (1 - r) * 8;
    const drip = nz(x, y, 385, 2) > 0.88 ? -10 : 0;
    const k = paint + t + drip;
    return [232 + k, 230 + k, 224 + k, 255, clamp01(0.55 + r * 0.4 + paint / 150)];
  };

  /* ---------- ripado ---------- */
  const ripado = (base, seed, amp) => (x, y) => {
    const lx = x & 7, sl = x >> 3;
    if (lx >= 6) return [30, 22, 16, 255, 0.0];
    const e = Math.min(lx, 5 - lx), round = sstep(0, 2, e) * 0.2 + 0.8;
    const g = Math.sin(TAU * 4 * (x + (nzs(x, y, seed + 1, 8, 64) - 0.5) * 8) / 32) * 7 + (nzs(x + sl * 7, y, seed, 1, 32) - 0.5) * 24 + (nzs(x + sl * 7, y, seed + 2, 1, 8) - 0.5) * 10;
    const shade = (lx < 1 ? -10 : lx === 5 ? -14 : lx === 1 ? 6 : 0) + (H2(sl, 0, seed + 3) - 0.5) * 12;
    const k = (g + shade) * amp;
    return [base[0] + k, base[1] + k * 0.8, base[2] + k * 0.6, 255, round];
  };

  /* ---------- gesso 3D (pirâmides em diagonal) ---------- */
  const g3d = (x, y) => {
    const p = (x + y) & 15, q = mod(x - y, 16), dp = p - 7.5, dq = q - 7.5;
    const h = 1 - Math.max(Math.abs(dp), Math.abs(dq)) / 8;
    let s;
    if (Math.abs(dp) > Math.abs(dq)) s = dp < 0 ? 12 : -18; else s = dq > 0 ? 4 : -8;
    const k = s + (nz(x, y, 390, 16) - 0.5) * 3;
    return [235 + k, 235 + k, 232 + k, 255, 0.05 + h * 0.95];
  };

  /* ---------- cobogó ---------- */
  const cobogo = (x, y) => {
    const sp = (H2(x, y, 400) - 0.5) * 7 + (nz(x, y, 401, 8) - 0.5) * 5;
    if (x < 6 || x > 57 || y < 6 || y > 57) {
      const bv = Math.min(x, y, 63 - x, 63 - y) < 1 ? -10 : 0;
      return [232 + sp + bv, 228 + sp + bv, 220 + sp + bv, 255, 0.85];
    }
    const cx = x < 32 ? 16 : 48, cy = y < 32 ? 16 : 48, d = Math.hypot(x - cx + 0.5, y - cy + 0.5);
    if (d < 11) return [0, 0, 0, 0, 0.0];
    if (d < 14) { const t = (d - 11) / 3; return [196 + sp + t * 20, 191 + sp + t * 20, 182 + sp + t * 20, 255, 0.3 + t * 0.4]; }
    return [232 + sp, 228 + sp, 220 + sp, 255, 0.85];
  };

  /* ---------- pedras / laca ---------- */
  const quartz = (x, y) => {
    const h = H2(x, y, 410), c = nz(x, y, 411, 2);
    let k = (nz(x, y, 412, 16) - 0.5) * 4;
    if (h > 0.955) k -= 30 + H2(x, y, 413) * 16; else if (c > 0.82 && h > 0.5) k -= 14;
    if (h < 0.018) k += 14;
    return [240 + k, 240 + k, 240 + k + 1, 255, 0.5];
  };
  const granito = (x, y) => {
    const h = H2(x, y, 420), c = nz(x, y, 421, 2), d = nz(x, y, 424, 4);
    let k = (nz(x, y, 422, 8) - 0.5) * 5;
    if (h > 0.84) k += 24 + H2(x, y, 423) * 60;
    else if (c > 0.78 && h > 0.35) k += 18 + H2(x, y, 425) * 30;
    else if (d > 0.8 && h > 0.5) k += 30;
    return [24 + k, 24 + k, 26 + k, 255, 0.5];
  };
  const laca = (col, seed, amp) => (x, y) => {
    const k = (nz(x, y, seed, 16) - 0.5) * amp + (H2(x, y, seed + 1) - 0.5) * amp * 0.5;
    return [col[0] + k, col[1] + k, col[2] + k, 255, 0.5];
  };

  /* ---------- madeira ---------- */
  const woodK = (x, y, s, cyc) => {
    const w = (nzs(x, y, s + 1, 32, 64) - 0.5) * 16 + (nzs(x, y, s + 5, 8, 32) - 0.5) * 4;
    const ring = Math.sin(TAU * cyc * (x + w) / 64) * 11;
    return ring + (nzs(x, y, s + 2, 2, 32) - 0.5) * 18 + (nzs(x, y, s + 3, 1, 8) - 0.5) * 8 + (H2(x, y, s + 4) > 0.965 ? -16 : 0);
  };
  const wood = (base, s, cyc, amp) => (x, y) => {
    const k = woodK(x, y, s, cyc) * amp;
    return [base[0] + k, base[1] + k * 0.88, base[2] + k * 0.72, 255, 0.5 + k / 120];
  };

  /* ---------- metais ---------- */
  const brushed = (col, seed, amp, h0) => (x, y) => {
    const k = (nzs(x, y, seed, 16, 1) - 0.5) * amp + (nzs(x, y, seed + 1, 32, 1) - 0.5) * amp * 0.8 + (H2(x, y, seed + 2) - 0.5) * amp * 0.3 + Math.cos(TAU * (x + y * 0.0) / 64) * amp * 0.25;
    return [col[0] + k, col[1] + k, col[2] + k * 0.95, 255, h0 === undefined ? 0.5 : h0];
  };
  const brushedC = (x, y, col, seed, amp) => {
    const k = (nzs(x, y, seed, 16, 1) - 0.5) * amp + (nzs(x, y, seed + 1, 32, 1) - 0.5) * amp * 0.8 + (H2(x, y, seed + 2) - 0.5) * amp * 0.3;
    return [col[0] + k, col[1] + k, col[2] + k * 0.97];
  };
  const preto = (x, y) => {
    const k = (H2(x, y, 440) - 0.5) * 6 + (nzs(x, y, 441, 16, 2) - 0.5) * 4;
    return [30 + k, 30 + k, 32 + k, 255, 0.5];
  };
  const cromo = (x, y) => {
    let v = 0.5 + 0.28 * Math.sin(TAU * 2 * x / 64 + 0.6) + 0.14 * Math.sin(TAU * 5 * x / 64 + 2.0) + 0.1 * Math.sin(TAU * (y) / 64 + 1);
    const d = mod(x + y, 64), streak = Math.abs(d - 30) < 2.5 ? 1 : (Math.abs(d - 38) < 1 ? 0.6 : 0);
    v = clamp01(v + streak * 0.35);
    const k = (v - 0.5) * 80;
    return [225 + k * 0.6, 230 + k * 0.6, 236 + k * 0.55, 255, 0.5];
  };
  const latao = brushed([196, 158, 86], 450, 18);
  const ceram = (x, y) => {
    const k = Math.cos(TAU * (x + y) / 64) * 1.8 + (nz(x, y, 460, 16) - 0.5) * 1.5;
    return [246 + k, 247 + k, 248 + k * 0.8, 255, 0.5];
  };
  const vidroP = (x, y) => {
    const d = mod(x + y, 64), band = sstep(8, 14, d) * (1 - sstep(24, 32, d)), thin = Math.abs(d - 44) < 2 ? 1 : 0;
    const k = band * 14 + thin * 9 + (nz(x, y, 470, 16) - 0.5) * 2;
    return [14 + k * 0.9, 16 + k, 20 + k * 1.2, 255, 0.5];
  };

  /* ---------- tecidos ---------- */
  const fabric = (col, seed, amp, slub) => (x, y) => {
    const a = ((x >> 1) + (y >> 1)) & 1, sub = a ? (y & 1) : (x & 1);
    const sh = (sub ? 9 : -9) * amp, f = (H2(x, y, seed) - 0.5) * 10 * amp;
    const sl = slub ? ((nzs(x, y, seed + 1, 16, 1) - 0.5) + (nzs(x, y, seed + 2, 1, 16) - 0.5)) * slub : 0;
    const k = sh + f + sl + (nz(x, y, seed + 3, 8) - 0.5) * 6;
    return [col[0] + k, col[1] + k, col[2] + k, 255, 0.5 + (sh + sl) / 50];
  };
  const leather = (base, seed, o) => (x, y) => {               // grão pebble fino, sem aparência de mosaico
    const wx = x + (nz(x, y, seed + 8, 8) - 0.5) * 5, wy = y + (nz(x, y, seed + 9, 8) - 0.5) * 5;
    const [d1, d2] = worley(mod(wx, 64), mod(wy, 64), 4, seed), e = d2 - d1, gv = sstep(0, 1.8, e), cen = 1 - sstep(0, 2.4, d1);
    const gl = 0.5 + 0.5 * Math.cos(TAU * (x + y) / 64 + 0.8), br = (nz(x, y, seed + 5, 16) - 0.5) * o.t + (nz(x, y, seed + 6, 32) - 0.5) * o.t * 0.8 + (H2(x, y, seed + 7) - 0.5) * o.f;
    const k = o.g * (gv - 1) + o.c * cen + br + gl * (0.35 + 0.65 * cen) * o.gl;
    return [base[0] + k * o.w[0], base[1] + k * o.w[1], base[2] + k * o.w[2], 255, 0.3 + gv * 0.4 + cen * 0.25];
  };
  const couro = leather([34, 32, 34], 480, { g: 2.2, c: 2, t: 4, f: 1.5, gl: 26, w: [1, 1, 1.08] });
  const couroC = leather([170, 104, 56], 485, { g: 12, c: 7, t: 14, f: 4, gl: 26, w: [1, 0.78, 0.5] });

  /* ---------- novas: canelado, travertino, terrazzo, concreto, bouclé, veludo, palhinha ---------- */
  const canelado = (base, seed, amp) => (x, y) => {           // painel canelado: meia-canas verticais de 8px
    const lx = x & 7, u = (lx + 0.5 - 4) / 4, prof = Math.sqrt(Math.max(0, 1 - u * u * 0.97));
    const w = (nzs(x, y, seed + 1, 16, 64) - 0.5) * 6;
    const g = (nzs(x + (x >> 3) * 5, y, seed, 1, 24) - 0.5) * 20 + (nzs(x + (x >> 3) * 5, y, seed + 2, 1, 6) - 0.5) * 9 + Math.sin(TAU * 4 * (x + w) / 64) * 4;
    const lit = 0.52 + 0.55 * prof - u * 0.14, jn = 1 - sstep(0.55, 0.95, Math.abs(u));
    const m = lit * (0.72 + 0.28 * jn) + (H2(x >> 3, 0, seed + 3) - 0.5) * 0.05;
    const gk = g * amp * 0.6;
    return [base[0] * m + gk, base[1] * m * 0.97 + gk * 0.85, base[2] * m * 0.93 + gk * 0.7, 255, 0.04 + prof * 0.9];
  };

  const travertino = (x, y) => {
    if (x === 0 || y === 0 || x === 63 || y === 63) return px([188, 172, 146], 0.1, (H2(x, y, 700) - 0.5) * 4);
    const band = nzs(x, y, 701, 64, 5), band2 = nzs(x, y, 702, 32, 2), fine = nzs(x, y, 703, 16, 1.5);
    const st = sstep(0.52, 0.8, band * 0.6 + band2 * 0.4), st2 = sstep(0.6, 0.85, fine);
    const cl = (nz(x, y, 704, 32) - 0.5) * 8 + (H2(x, y, 705) - 0.5) * 3;
    const pore = nzs(x, y, 706, 8, 2) > 0.8 && nzs(x, y, 707, 4, 1) > 0.5 && H2(x, y, 708) > 0.15;
    let c = mixc([224, 210, 184], [196, 178, 148], st * 0.9 + st2 * 0.35);
    let h = 0.6 - st * 0.08 - st2 * 0.05;
    if (pore) { c = mixc(c, [150, 130, 102], 0.7); h = 0.25; }
    return [c[0] + cl, c[1] + cl, c[2] + cl * 1.1, 255, h];
  };

  const TZ_COL = [[190, 110, 84], [150, 168, 140], [40, 40, 44], [210, 170, 90], [128, 128, 132], [244, 241, 234], [176, 96, 74], [96, 120, 98]];
  const terrazzo = (x, y) => {
    const cx0 = Math.floor(x / 8), cy0 = Math.floor(y / 8);
    let best = -1, out = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = cx0 + dx, gy = cy0 + dy, wx = mod(gx, 8), wy = mod(gy, 8);
      if (H2(wx, wy, 710) > 0.6) continue;
      const R = 1.5 + H2(wx, wy, 711) * 2.3, cx = gx * 8 + 2 + H2(wx, wy, 712) * 4, cy = gy * 8 + 2 + H2(wx, wy, 713) * 4;
      const ox = x + 0.5 - cx, oy = y + 0.5 - cy, d = Math.hypot(ox, oy), an = Math.atan2(oy, ox), ph = H2(wx, wy, 714) * TAU, kk = 3 + Math.floor(H2(wx, wy, 715) * 3);
      const rr = R * (1 + 0.14 * Math.sin(kk * an + ph) + 0.1 * Math.sin(2 * an + ph * 2));
      if (d >= rr) continue;
      const z = H2(wx, wy, 716);
      if (z <= best) continue;
      best = z;
      const c = TZ_COL[Math.floor(H2(wx, wy, 717) * TZ_COL.length)], rim = d > rr - 0.8 ? 0.9 : 1, sp = (H2(x, y, 718) - 0.5) * 8;
      out = [c[0] * rim + sp, c[1] * rim + sp, c[2] * rim + sp, 255, 0.56];
    }
    if (out) return out;
    const k = (nz(x, y, 719, 16) - 0.5) * 5 + (H2(x, y, 720) - 0.5) * 4;
    return [226 + k, 222 + k, 214 + k, 255, 0.5];
  };

  const concretoAp = (x, y) => {
    const cl = (nz(x, y, 730, 32) - 0.5) * 22 + (nz(x, y, 731, 16) - 0.5) * 14 + (nz(x, y, 732, 8) - 0.5) * 6 + (H2(x, y, 733) - 0.5) * 6;
    let k = cl + (H2(y >> 5, 0, 734) - 0.5) * 8, h = 0.5 + cl / 200;
    if (nz(x, y, 735, 2) > 0.86 && H2(x, y, 736) > 0.45) { k -= 26; h -= 0.18; }
    const jy = y & 31;
    if (jy === 0) { k -= 30; h = 0.2; } else if (jy === 1) { k += 6; h = 0.45; }
    for (const t of [[16, 16], [48, 16], [16, 48], [48, 48]]) {
      const d = Math.hypot(x + 0.5 - t[0], y + 0.5 - t[1]);
      if (d < 2.3) { k -= 52; h = 0.1; } else if (d < 3.2) { k -= 14; h = 0.35; }
    }
    return [150 + k, 150 + k, 148 + k * 0.97, 255, clamp01(h)];
  };

  const boucle = (x, y) => {
    const cx0 = Math.floor(x / 4), cy0 = Math.floor(y / 4);
    let best = -1, out = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let q = 0; q < 2; q++) {
      const gx = cx0 + dx, gy = cy0 + dy, wx = mod(gx, 16), wy = mod(gy, 16), sd = 740 + q * 10;
      const cx = gx * 4 + H2(wx, wy, sd) * 4, cy = gy * 4 + H2(wx, wy, sd + 1) * 4, R = 1.9 + H2(wx, wy, sd + 2) * 1.2;
      const ox = x + 0.5 - cx, oy = y + 0.5 - cy, d = Math.hypot(ox, oy);
      if (d >= R) continue;
      const z = H2(wx, wy, sd + 3);
      if (z <= best) continue;
      best = z;
      const t = d / R, lit = -(ox + oy) / (R * 1.4), m = 0.9 + 0.1 * (1 - t) + lit * 0.09 + (z - 0.5) * 0.1;
      const m2 = m * (t > 0.55 && t < 0.85 ? 0.95 : 1);
      out = [238 * m2, 232 * m2, 220 * m2, 255, 0.35 + z * 0.35 + (1 - t * t) * 0.3];
    }
    if (out) return out;
    return [168, 162, 152, 255, 0.05];
  };

  const veludo = (x, y) => {
    const br = (nz(x + (nz(x, y, 755, 16) - 0.5) * 10, y + (nz(x, y, 756, 16) - 0.5) * 10, 750, 16) - 0.5) * 2 + (nz(x, y, 752, 32) - 0.5) * 0.8;
    const k = br * 12 + (H2(x, y, 753) - 0.5) * 4 + (nzs(x, y, 754, 1, 3) - 0.5) * 3;
    const hi = Math.max(0, br) * 7;
    return [62 + k * 0.8 + hi * 0.7, 90 + k + hi, 70 + k * 0.85 + hi * 0.7, 255, 0.5 + k / 400];
  };

  const palhinha = (x, y) => {
    const u = mod(x, 16) - 7.5, v = mod(y, 16) - 7.5, au = Math.abs(u), av = Math.abs(v);
    const e = Math.max(au - 5.6, av - 5.6, (au + av - 7.6) * 0.72);
    if (e < 0) return [0, 0, 0, 0, 0.0];
    const corner = au > 4.2 && av > 4.2, vert = corner ? (((x >> 4) + (y >> 4)) & 1) === 1 : au > av, par = ((x >> 4) + (y >> 4)) & 1;
    const along = vert ? y : x, across = vert ? x : y;
    const gr = (nzs(across, along, 760, 1, 8) - 0.5) * 22 + (H2(x, y, 761) - 0.5) * 8;
    const twist = Math.sin(TAU * along / 8 + (vert ? 0 : 1.5)) * 6;
    const rnd = sstep(0, 2.2, e), sh = (rnd - 0.5) * 34 + (par ? 7 : -7) * (vert ? 1 : -1) + (corner ? 8 : 0);
    const k = gr + twist + sh;
    return [196 + k, 158 + k * 0.9, 104 + k * 0.7, 255, 0.25 + rnd * 0.6];
  };

  /* ---------- FIT ---------- */
  const circ = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);
  const seg7 = (x, y, ox, oy, w, h, ch) => {
    const M = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' }[ch] || '';
    const hh = h >> 1, R = {
      a: [ox + 1, oy, ox + w - 2, oy + 1], d: [ox + 1, oy + h - 2, ox + w - 2, oy + h - 1], g: [ox + 1, oy + hh - 1, ox + w - 2, oy + hh],
      f: [ox, oy + 1, ox + 1, oy + hh - 1], b: [ox + w - 2, oy + 1, ox + w - 1, oy + hh - 1], e: [ox, oy + hh, ox + 1, oy + h - 2], c: [ox + w - 2, oy + hh, ox + w - 1, oy + h - 2]
    };
    for (let i = 0; i < M.length; i++) { const r = R[M[i]]; if (inR(x, y, r[0], r[1], r[2], r[3])) return true; }
    return false;
  };

  const COOK_ZONES = [[20, 22, 9], [44, 22, 7], [20, 44, 7], [44, 44, 9]];
  const cookOn = (x, y) => {                                   // cooktop ligado: bocas incandescentes (camada emissiva)
    for (const z of COOK_ZONES) {
      const d = circ(x, y, z[0] + 0.5, z[1] + 0.5);
      if (d < z[2] + 1) { const t = clamp01(d / (z[2] + 1)); return [255, 70 + 150 * (1 - t) * (1 - t), 14 + 60 * (1 - t), 255, 0.55]; }
    }
    return cookTop(x, y);
  };
  const cookTop = (x, y) => {
    let c = [14 + (nz(x, y, 500, 16) - 0.5) * 2, 16 + (nz(x, y, 500, 16) - 0.5) * 2, 20 + (nz(x, y, 500, 16) - 0.5) * 2], h = 0.5;
    const diag = x + y; c = [c[0] + sstep(40, 55, diag) * (1 - sstep(70, 85, diag)) * 6, c[1] + sstep(40, 55, diag) * (1 - sstep(70, 85, diag)) * 6, c[2] + sstep(40, 55, diag) * (1 - sstep(70, 85, diag)) * 7];
    const zones = [[20, 22, 9], [44, 22, 7], [20, 44, 7], [44, 44, 9]];
    for (const z of zones) {
      const d = circ(x, y, z[0] + 0.5, z[1] + 0.5);
      if (Math.abs(d - z[2]) < 1.1) { c = [110, 120, 130]; h = 0.56; }
      else if (z[2] === 9 && Math.abs(d - 5.5) < 0.8) c = [58, 64, 72];
      else if (d < 1.6) c = [70, 78, 88];
    }
    if (y === 53) c = [40, 44, 50];
    const icons = [[12, 58], [24, 58], [38, 58], [52, 58]];
    for (let i = 0; i < 4; i++) {
      const ic = icons[i], d = circ(x, y, ic[0] + 0.5, ic[1] + 0.5);
      if (i === 0 && d < 3.4 && d > 1.8 && !(x > ic[0] - 1 && x < ic[0] + 2 && y < ic[1])) c = [110, 120, 130];
      else if (i === 0 && x >= ic[0] && x <= ic[0] + 1 && y >= ic[1] - 4 && y <= ic[1] - 1) c = [110, 120, 130];
      else if (i === 1 && ((Math.abs(x - 24) < 3 && y >= 57 && y <= 58) || (Math.abs(y - 58) < 3 && x >= 23 && x <= 24))) c = [110, 120, 130];
      else if (i === 2 && Math.abs(x - 38) < 3 && y >= 57 && y <= 58) c = [110, 120, 130];
      else if (i === 3 && d < 3.2 && d > 1.9) c = [110, 120, 130];
    }
    if (Math.min(x, y, 63 - x, 63 - y) < 2) { c = [34, 36, 42]; h = 0.4; }
    return [c[0], c[1], c[2], 255, h];
  };
  const ovenFront = (x, y) => {
    const glass = inR(x, y, 8, 18, 55, 57);
    if (inR(x, y, 6, 4, 57, 10)) { const c = brushedC(x, y, [226, 229, 233], 510, 8); return [c[0], c[1], c[2], 255, 0.95]; }
    if (inR(x, y, 7, 11, 56, 13)) return [84, 86, 90, 255, 0.4];
    if (glass) {
      const e = Math.min(x - 8, 55 - x, y - 18, 57 - y);
      if (e < 1) return [30, 32, 36, 255, 0.2];
      const d = x + y, r = sstep(34, 50, d) * (1 - sstep(60, 80, d)), r2 = Math.abs(d - 92) < 3 ? 1 : 0;
      const k = r * 16 + r2 * 8 + (nz(x, y, 511, 16) - 0.5) * 3;
      return [12 + k, 13 + k, 16 + k * 1.2, 255, 0.4];
    }
    const c = brushedC(x, y, [188, 192, 196], 512, 14);
    const edge = y > 60 ? -26 : (y > 58 ? 10 : 0), side = (x < 1 || x > 62) ? -18 : 0;
    if (inR(x, y, 7, 14, 56, 15)) return [c[0] - 20, c[1] - 20, c[2] - 20, 255, 0.5];
    return [c[0] + edge + side, c[1] + edge + side, c[2] + edge + side, 255, y > 60 ? 0.3 : 0.6];
  };
  const microFront = (x, y) => {
    const n = (H2(x, y, 520) - 0.5) * 4, base = [24 + n, 24 + n, 26 + n];
    if (inR(x, y, 46, 6, 48, 58)) { const c = brushedC(y, x, [186, 188, 192], 521, 10); return [c[0], c[1], c[2], 255, x === 47 ? 0.95 : 0.8]; }
    if (inR(x, y, 4, 8, 44, 56)) {
      const e = Math.min(x - 4, 44 - x, y - 8, 56 - y);
      if (e < 2) return [46, 47, 52, 255, 0.7];
      const grid = ((x - 4) % 4 === 0 || (y - 8) % 4 === 0) ? 10 : 0, d = x + y, r = sstep(50, 66, d) * (1 - sstep(76, 96, d)) * 10;
      return [10 + grid + r, 12 + grid + r, 14 + grid + r * 1.2, 255, 0.35];
    }
    if (inR(x, y, 50, 8, 62, 22)) {
      if (seg7(x, y, 50, 9, 6, 12, '1') || seg7(x, y, 57, 9, 6, 12, '2')) return [110, 255, 130, 255, 0.55];
      return [6, 26, 12, 255, 0.4];
    }
    for (let r = 0; r < 3; r++) if (inR(x, y, 51, 27 + r * 7, 60, 31 + r * 7)) return [(r === 0 ? 70 : 86) + n, (r === 0 ? 74 : 88) + n, (r === 0 ? 80 : 92) + n, 255, 0.7];
    const d = circ(x, y, 55.5, 52.5);
    if (d < 4.5) return [d < 3 ? 120 : 52, d < 3 ? 124 : 54, d < 3 ? 130 : 58, 255, 0.8];
    return [base[0], base[1], base[2], 255, 0.5];
  };
  const fridgeB = (x, y) => {
    const c = brushedC(x, y, [190, 194, 198], 530, 14);
    if (y >= 8 && y <= 9) return [58, 60, 64, 255, 0.05];
    if (y >= 10 && y <= 20) {
      const t = (y - 10) / 10, sh = y < 14 ? -46 + (y - 10) * 6 : -22 + (y === 20 ? 40 : 0);
      return [c[0] + sh, c[1] + sh, c[2] + sh, 255, 0.2 + t * 0.15];
    }
    const side = (x < 1 || x > 62) ? -16 : 0;
    return [c[0] + side, c[1] + side, c[2] + side, 255, 0.6];
  };
  const fridgeT = (x, y) => {
    const c = brushedC(x, y, [190, 194, 198], 540, 14), sheen = Math.cos(TAU * (x - 14) / 64) * 6;
    if (x === 31 || x === 32) return [18, 18, 20, 255, 0.0];
    if (x === 30 || x === 33) return [c[0] - 30, c[1] - 30, c[2] - 30, 255, 0.4];
    if (inR(x, y, 8, 22, 24, 38)) {
      const e = Math.min(x - 8, 24 - x, y - 22, 38 - y);
      if (e < 1) return [46, 50, 56, 255, 0.3];
      let col = [14, 18, 24];
      if ((Math.abs(x - 12) < 1.5 || Math.abs(x - 16) < 1.5 || Math.abs(x - 20) < 1.5) && y >= 25 && y <= 27) col = [70, 170, 255];
      else if (inR(x, y, 11, 33, 21, 34)) col = [60, 150, 240];
      else if (circ(x, y, 16, 30) < 2.2) col = [30, 90, 160];
      return [col[0], col[1], col[2], 255, 0.3];
    }
    return [c[0] + sheen, c[1] + sheen, c[2] + sheen, 255, 0.6];
  };
  const washer = (x, y) => {
    const n = (nz(x, y, 550, 16) - 0.5) * 3 + (H2(x, y, 551) - 0.5) * 1.5, grad = (1 - y / 64) * 3;
    const dd = circ(x, y, 32, 38);
    if (dd < 22) {
      if (dd >= 17) {
        const an = Math.atan2(y - 38, x - 32), k = 200 + Math.cos(an + 0.8) * 32 + (dd > 20 ? -30 : 0) + (dd < 18.5 ? -14 : 0);
        return [k, k + 3, k + 8, 255, dd > 20 ? 0.3 : 0.9];
      }
      const t = dd / 17;
      let c = [lerp(54, 30, t * t), lerp(70, 40, t * t), lerp(84, 54, t * t)];
      if (dd < 13 && ((x % 6) - 2.5) * ((x % 6) - 2.5) + ((y % 6) - 2.5) * ((y % 6) - 2.5) < 2.3) c = [14, 18, 24];
      const hl = circ(x, y, 25, 31);
      if (hl < 5.5) { const t2 = 1 - hl / 5.5; c = [c[0] + t2 * 60, c[1] + t2 * 64, c[2] + t2 * 68]; }
      return [c[0], c[1], c[2], 255, 0.2];
    }
    if (y <= 14) {
      if (y === 14) return [196, 200, 206, 255, 0.1];
      if (inR(x, y, 6, 4, 26, 10)) {
        const on = seg7(x, y, 8, 4, 4, 7, '1') || seg7(x, y, 13, 4, 4, 7, '4') || seg7(x, y, 19, 4, 4, 7, '0');
        return on ? [90, 220, 240, 255, 0.5] : [14, 28, 38, 255, 0.4];
      }
      for (const bx of [32, 38, 44]) { const d = circ(x, y, bx + 0.5, 7.5); if (d < 3.2) return d < 2 ? [214, 216, 220, 255, 0.8] : [150, 154, 160, 255, 0.5]; }
      const kd = circ(x, y, 55.5, 7.5);
      if (kd < 6) {
        const mark = Math.abs(x - 55) < 1 && y >= 3 && y <= 6;
        return mark ? [40, 44, 50, 255, 0.9] : (kd > 4.6 ? [170, 174, 180, 255, 0.7] : [226 - (x - 50) * 1.5, 229 - (x - 50) * 1.5, 233 - (x - 50) * 1.5, 255, 0.9]);
      }
      return [233 + n, 235 + n, 239 + n, 255, 0.5];
    }
    return [242 + n + grad, 242 + n + grad, 244 + n + grad, 255, 0.5];
  };
  const tvOff = (x, y) => {
    const m = Math.min(x, y, 63 - x, 63 - y), d = x + y;
    if (m < 2) return [4, 4, 6, 255, 0.3];
    const k = sstep(44, 60, d) * (1 - sstep(70, 90, d)) * 12 + (Math.abs(d - 100) < 3 ? 5 : 0) + (nz(x, y, 560, 16) - 0.5) * 2;
    return [10 + k, 10 + k, 14 + k * 1.2, 255, 0.5];
  };
  const mirror = (x, y) => {
    const d = x + y, m = Math.min(x, y, 63 - x, 63 - y);
    let k = (d / 126 - 0.5) * -16 + sstep(40, 52, d) * (1 - sstep(56, 64, d)) * 30 + (Math.abs(d - 84) < 2.5 ? 18 : 0) + (Math.abs(d - 96) < 1 ? 8 : 0) + (nz(x, y, 570, 16) - 0.5) * 3;
    if (m < 1) k += 20; else if (m < 3) k -= 10;
    return [170 + k, 190 + k, 200 + k * 0.9, 255, 0.5];
  };

  const canvas = (x, y, s) => (((x + y) & 1) ? 2 : -2) + (H2(x >> 1, y >> 1, s) - 0.5) * 4 + (nz(x, y, s + 1, 16) - 0.5) * 3;
  const art1 = (x, y) => {
    let c = [236, 228, 214], h = 0.5;
    if (inR(x, y, 30, 8, 56, 30)) c = [214, 170, 60];
    if (inR(x, y, 8, 14, 33, 40)) c = [190, 92, 60];
    if (circ(x, y, 42.5, 44.5) < 13) c = [28, 40, 74];
    if (inR(x, y, 10, 48, 30, 53)) c = [214, 170, 60];
    if (inR(x, y, 6, 56, 58, 57)) c = [40, 36, 36];
    if (circ(x, y, 18, 27) < 4) c = [236, 228, 214];
    const k = canvas(x, y, 580), e = Math.min(x, y, 63 - x, 63 - y);
    return [c[0] + k - (e < 1 ? 14 : 0), c[1] + k - (e < 1 ? 14 : 0), c[2] + k - (e < 1 ? 14 : 0), 255, h + k / 40];
  };
  const art2 = (x, y) => {
    const yy = y + (nz(x, 0, 590, 16) - 0.5) * 5 + (nz(x, 0, 591, 8) - 0.5) * 2;
    const stops = [[0, [142, 176, 204]], [14, [176, 200, 214]], [28, [212, 222, 222]], [32, [104, 156, 168]], [40, [78, 128, 120]], [47, [130, 160, 124]], [52, [214, 196, 160]], [64, [232, 214, 180]]];
    let c = stops[stops.length - 1][1];
    for (let i = 0; i < stops.length - 1; i++) if (yy < stops[i + 1][0]) { const t = sstep(stops[i][0], stops[i + 1][0], yy); c = (i === 2 || i === 3 || i === 5) ? (yy < stops[i + 1][0] - 1.5 ? stops[i][1] : mixc(stops[i][1], stops[i + 1][1], 0.6)) : mixc(stops[i][1], stops[i + 1][1], t); break; }
    const ds = circ(x, y, 40, 22);
    if (ds < 8) c = [252, 240, 208]; else if (ds < 13 && yy < 30) c = mixc(c, [252, 236, 200], 0.35 * (1 - (ds - 8) / 5));
    const k = canvas(x, y, 592);
    return [c[0] + k, c[1] + k, c[2] + k, 255, 0.5 + k / 40];
  };
  const art3 = (x, y) => {
    let c = [240, 236, 226];
    const t = (x - 6) / 50;
    if (t >= 0 && t <= 1) {
      const yc = 38 - 18 * Math.sin(t * Math.PI) + 8 * Math.sin(t * Math.PI * 2), th = 1.2 + 3.2 * Math.sin(t * Math.PI);
      if (Math.abs(y - yc) < th) c = [22, 22, 24];
    }
    if (circ(x, y, 46, 46) < 3.5) c = [22, 22, 24];
    const k = canvas(x, y, 596), e = Math.min(x, y, 63 - x, 63 - y);
    return [c[0] + k - (e < 1 ? 12 : 0), c[1] + k - (e < 1 ? 12 : 0), c[2] + k - (e < 1 ? 12 : 0), 255, 0.5 + k / 40];
  };
  const rug1 = (x, y) => {                                      // feltro cinza contínuo (sem borda por bloco: vários blocos formam um tapete só)
    const fur = (H2(x, y, 600) - 0.5) * 12 + (nz(x, y, 601, 4) - 0.5) * 8 + (nz(x, y, 602, 16) - 0.5) * 5;
    return [140 + fur, 140 + fur, 142 + fur, 255, 0.5 + fur / 50];
  };
  const rug2 = (x, y) => {                                      // losangos terracota sobre bege, padrão de 16px que emenda entre blocos
    const n = (H2(x, y, 610) - 0.5) * 6 + (nz(x, y, 611, 4) - 0.5) * 5;
    const u = mod(x, 16) - 7.5, v = mod(y, 16) - 7.5, dm = Math.abs(u) + Math.abs(v);
    let c = [214, 200, 176];
    if (dm < 7.6) c = dm < 2.6 ? [36, 52, 88] : dm < 4.4 ? [214, 200, 176] : [176, 98, 70];
    return [c[0] + n, c[1] + n, c[2] + n, 255, 0.5 + n / 30];
  };

  /* ---------- portas ---------- */
  const doorC = (isTop) => (x, y) => {
    const k = woodK(x, y, 620, 9) * 1.0;
    let c = [190 + k, 150 + k * 0.88, 100 + k * 0.72], h = 0.5 + k / 120;
    const fr = (x >= 9 && x <= 10) || (x >= 53 && x <= 54);
    if (fr) { c = [c[0] - 26, c[1] - 24, c[2] - 20]; h = 0.15; }
    else if (x === 11 || x === 55) { c = [c[0] + 8, c[1] + 8, c[2] + 6]; h = 0.6; }
    if (x < 1 || x > 62 || (isTop ? y < 1 : y > 62)) { c = [c[0] * 0.72, c[1] * 0.7, c[2] * 0.68]; h = 0.2; }
    return [c[0], c[1], c[2], 255, h];
  };
  const doorW = (isTop) => (x, y) => {
    const n = (nz(x, y, 630, 16) - 0.5) * 2, g = Math.cos(TAU * (x + (isTop ? 0 : 20)) / 128) * 2.5;
    let k = n + g, h = 0.5;
    if (x < 1 || x > 62 || (isTop ? y < 1 : y > 62)) { k -= 30; h = 0.3; }
    else if (x === 1 || x === 62) k -= 8;
    if (!isTop && y > 56) k -= (y - 56) * 1.8;
    return [240 + k, 240 + k, 238 + k, 255, h];
  };
  const doorG = (isTop) => (x, y) => {
    const frame = x < 6 || x > 57 || (isTop ? (y < 6 || y > 58) : (y < 6 || y > 50));
    if (frame) {
      const k = (H2(x, y, 640) - 0.5) * 4, hi = (x === 6 || x === 57) ? 8 : 0;
      return [30 + k + hi, 30 + k + hi, 32 + k + hi, 255, 0.7];
    }
    const d = x + (isTop ? y : y + 64) * 0.5;
    const s1 = mod(d, 48) >= 30 && mod(d, 48) < 36, s2 = mod(d, 48) >= 40 && mod(d, 48) < 42;
    if (s1 || s2) return [200, 225, 240, 255, 0.3];
    return [0, 0, 0, 0, 0.2];
  };

  const glassPane = (x, y) => {                       // vidro quase todo transparente: só um filete na borda e um reflexo fino
    if (x < 1 || x > 62 || y < 1 || y > 62) return [200, 222, 236, 255, 0.6];
    const d = mod(x + y, 64);
    if (d >= 30 && d < 33 && x > 8 && y > 8 && x < 55 && y < 55) return [214, 234, 246, 255, 0.5];
    return [0, 0, 0, 0, 0.3];
  };

  const leaf = (x, y) => {                                      // folhagem tropical (costela-de-adão/ficus): folhas largas sobrepostas
    const cx0 = Math.floor(x / 16), cy0 = Math.floor(y / 16), n = 4;
    let best = -1, out = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let q = 0; q < 2; q++) {
      const gx = cx0 + dx, gy = cy0 + dy, wx = mod(gx, n), wy = mod(gy, n), sd = 650 + q * 20;
      const cx = gx * 16 + 2 + H2(wx, wy, sd) * 12, cy = gy * 16 + 2 + H2(wx, wy, sd + 1) * 12;
      if (H2(wx, wy, sd + 7) < (q ? 0.5 : 0.12)) continue;
      const an = H2(wx, wy, sd + 2) * Math.PI, a = 9 + H2(wx, wy, sd + 3) * 4, b = 6 + H2(wx, wy, sd + 4) * 2.4;
      const ox = x + 0.5 - cx, oy = y + 0.5 - cy, ca = Math.cos(an), sa = Math.sin(an);
      const u = (ox * ca + oy * sa) / a, v = (-ox * sa + oy * ca) / b, u2 = u * u;
      if (u2 >= 1) continue;
      const w = Math.pow(1 - u2, 0.6) * (0.85 + 0.15 * u);
      if (Math.abs(v) >= w) continue;
      const z = H2(wx, wy, sd + 5);
      if (z <= best) continue;
      best = z;
      const av = Math.abs(v), rib = av * b < 0.75;
      const sv = (u * 5.2 + av * 2.2 + 8) % 1, side = Math.abs(sv - 0.5) < 0.07 && av > 0.1 && av < w - 0.12;
      const t = clamp01(z * 0.75 + (u + 1) * 0.12 + (v < 0 ? 0.12 : 0) + (H2(x, y, sd + 6) - 0.5) * 0.14 - av * 0.12);
      let c = t < 0.5 ? mixc([40, 104, 52], [64, 136, 62], t * 2) : mixc([64, 136, 62], [96, 168, 72], (t - 0.5) * 2);
      if (rib) c = mixc(c, [138, 190, 96], 0.5); else if (side) c = [c[0] * 0.8, c[1] * 0.86, c[2] * 0.8];
      out = [c[0], c[1], c[2], 255, rib ? 0.85 : 0.35 + z * 0.35 + (1 - av) * 0.15];
    }
    return out || [0, 0, 0, 0, 0.0];
  };

  const led = (x, y) => {
    const d = Math.hypot(x - 31.5, y - 31.5) / 45, k = 1 - d * d * 0.22;
    return [255 * k, 244 * k + 8 * (1 - k), 214 * k + 14 * (1 - k), 255, 0.5];
  };
  const ledg = (x, y) => {                                      // luz de LED batendo na parede: forte no alto, some para baixo em pontilhado de pixels (sem mistura)
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], th = (B4[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16;   // pontilhado ordenado (Bayer 4×4) em pixels de 2 px
    const p = 1 - y / 63, a = th < Math.pow(p, 1.6) ? 255 : 0, k = 0.62 + 0.38 * p;
    return [255 * k, 178 * k, 92 * k, a, 0.5];
  };
  const shade = (x, y) => {
    const p = Math.cos(TAU * 8 * x / 64), k = p * 7 + (nz(x, y, 670, 16) - 0.5) * 3;
    return [250 + k * 0.4, 236 + k, 200 + k * 1.4, 255, 0.5 + p * 0.15];
  };
  /* ---------- loft de tijolos: tijolo aparente, azulejo, lanterna, tapete persa ---------- */
  const tijoloF = (tones, mortar) => (x, y) => {                                   // tijolo rústico: 4 fiadas por bloco, 2 tijolos largos por fiada (amarração alternada), argamassa grossa com pontos, tijolo em faixas de tom
    const row = y >> 4, by = y & 15, off = (row & 1) * 16, sx = mod(x - off, 64), bx = sx & 31, bid = row * 2 + (sx >> 5);
    if (bx < 4 || by < 4) {                                     // argamassa: exatamente 2 pixels finais de espessura (4 px na geração, 2:1) com pontinhos claros e escuros (pixels de 2 px)
      const r = H2(x >> 1, y >> 1, 823), v = (bx < 4 && by >= 4) ? -6 : 0;
      const k = r > 0.90 ? 24 : r < 0.12 ? -20 : (H2(x >> 3, y >> 3, 826) - 0.5) * 8;
      return [mortar[0] + k + v, mortar[1] + k + v, mortar[2] + k + v, 255, 0.0];
    }
    const t = by - 4;                                           // 0..11 dentro do tijolo
    const band = t < 2 ? 0 : t < 6 ? 1 : t < 10 ? 2 : 3;        // topo claro, meio, base escura
    const seg = H2(bid, (x >> 3) + 7 * band, 827), sh = seg < 0.22 ? -14 : seg > 0.8 ? 12 : 0;   // blocos de 8 px mais claros/escuros dentro da faixa
    let c = tones[band].map((v) => v + sh), pb = H2(bid, 0, 824) * 14 - 7;
    const sp = H2(x >> 1, y >> 1, 828);
    if (sp > 0.988) c = tones[3].map((v) => v * 0.8); else if (sp < 0.008) c = tones[0].map((v) => v * 1.06);                // ferrugem e lascas
    return [c[0] + pb, c[1] + pb * 0.8, c[2] + pb * 0.7, 255, 1.0];
  };
  // madeira de carvalho em pixel-art: 4 tábuas por bloco, divisória escura grossa (2 px finais, com realce), manchas retangulares de 4 tons
  const carvalho = (pal, seam, seed) => (x, y) => {
    const row = y >> 4, py = y & 15;
    if (py < 2) return [seam[0], seam[1], seam[2], 255, 0.15];                              // divisória escura
    if (py < 4) return [seam[0] * 1.35, seam[1] * 1.3, seam[2] * 1.25, 255, 0.3];           // borda mais clara da divisória
    const o = Math.floor(H2(row, 0, seed) * 8), cx = (x + o) >> 3, cy = (py - 4) >> 2;       // manchas de 8×4 px (4×2 finais)
    const r = H2(cx + row * 11, cy, seed + 1), plank = (H2(row, 5, seed + 2) - 0.5) * 10;
    const t = r < 0.30 ? 0 : r < 0.62 ? 1 : r < 0.88 ? 2 : 3, c = pal[t];
    const tick = H2(cx * 3 + row, cy * 5, seed + 3) > 0.94 ? 0.82 : 1;                      // pequenos riscos escuros de veio
    return [c[0] * tick + plank, c[1] * tick + plank * 0.85, c[2] * tick + plank * 0.7, 255, 0.7];
  };
  // piso vinílico em pixel-art: 4 réguas por bloco com junta fina escura, juntas de topo, veios em faixas horizontais de 1 px final e nós escuros
  const vinil = (base, seam, seed, longas) => (x, y) => {
    const row = y >> 4, py = y & 15;
    if (py >= 14) return [seam[0], seam[1], seam[2], 255, 0.1];                              // junta longa (1 px final)
    const o = Math.floor(H2(row, 0, seed) * 64), sx = mod(x - o, 64), j2 = 22 + Math.floor(H2(row, 3, seed) * 20);
    const two = H2(row, 2, seed) > 0.45;
    if (!longas && (sx < 2 || (two && sx >= j2 && sx < j2 + 2))) return [seam[0], seam[1], seam[2], 255, 0.1];   // junta de topo (tábuas longas não têm)
    const id = row * 3 + (two && sx >= j2 + 2 ? 1 : 0), ys = py >> 1, cx = (sx + Math.floor(H2(id, ys, seed + 4) * 12)) / 14 | 0;
    const plank = (H2(id, 1, seed + 1) - 0.5) * 0.16, streak = (H2(id * 9 + ys, cx, seed + 5) - 0.5) * 0.20;
    let k = 1 + plank + streak + (ys === 0 ? 0.06 : ys >= 6 ? -0.05 : 0);
    if (H2(id, 7, seed + 6) > 0.80) {                                                       // nó da madeira
      const kx = 14 + Math.floor(H2(id, 8, seed + 6) * 30), ky = 5 + Math.floor(H2(id, 9, seed + 6) * 5), d = Math.hypot((sx - kx) / 2.2, (py - ky) / 1.6);
      if (d < 1) k *= 0.5; else if (d < 1.7) k *= 0.76;
    }
    return [base[0] * k, base[1] * k, base[2] * k, 255, 0.6];
  };
  const tijoloR = tijoloF([[198, 132, 108], [180, 116, 94], [158, 98, 80], [134, 82, 68]], [112, 104, 94]);
  /* ---------- loft industrial ---------- */
  const tecidoLiso = (base, seed) => (x, y) => {               // tecido liso (linho/veludo): variação suave, sem trama que vire "tijolo" de longe
    const k = (nz(x, y, seed, 16) - 0.5) * 9 + (nz(x, y, seed + 1, 4) - 0.5) * 4 + (H2(x >> 1, y >> 1, seed + 2) - 0.5) * 3;
    return [base[0] + k, base[1] + k, base[2] + k, 255, 0.5];
  };
  const marmN = (x, y) => {                                     // mármore preto da ilha: carvão com veios cinza finos e discretos (degraus de pixel)
    const v1 = veinD(x, y, 970, 1, 1), v2 = veinD(x, y, 975, 2, -1);
    const vein = (v1 > 0.47 ? 1 : 0) * 0.7 + (v2 > 0.485 ? 1 : 0) * 0.4;
    const k = (nz(x, y, 972, 16) - 0.5) * 8 + (H2(x >> 1, y >> 1, 973) - 0.5) * 4;
    const c = 40 + k + vein * 46;
    return [c, c, c + 3, 255, 0.55];
  };
  const pedraP = (x, y) => {                                    // pedra preta fosca do tampo: carvão com pontinhos
    const sp = H2(x >> 1, y >> 1, 980), k = (nz(x, y, 981, 16) - 0.5) * 6 + (sp > 0.94 ? 14 : sp < 0.05 ? -8 : 0);
    return [46 + k, 46 + k, 48 + k, 255, 0.5];
  };
  const nogV = (x, y) => {                                      // nogueira de veio vertical (portas lisas dos armários): faixas verticais de 2 px com tom variando em trechos
    const col = x >> 1, seg = (y + Math.floor(H2(col, 0, 990) * 64)) >> 4;
    const k = 1 + (H2(col, seg, 991) - 0.5) * 0.16 + (H2(col >> 2, 0, 992) - 0.5) * 0.10 - (H2(col, 7, 993) > 0.86 ? 0.12 : 0);
    return [100 * k, 66 * k, 44 * k, 255, 0.55];
  };
  const madLisaF = (base, seed) => (x, y) => {                // madeira lisa: marrom com veio longo e suave (sem emendas nem relevo)
    const row = y >> 1, k = 1 + (H2(row, (x + Math.floor(H2(row, 1, seed) * 64)) >> 5, seed + 1) - 0.5) * 0.14 + (nz(x * 0.25, y * 2, seed + 2, 16) - 0.5) * 0.08;
    return [base[0] * k, base[1] * k, base[2] * k, 255, 0.55];
  };
  const madLisa = madLisaF([112, 76, 52], 995);
  const acoEsc = (x, y) => {                                    // aço/concreto escuro liso da escada e da laje
    const k = (nz(x, y, 1000, 32) - 0.5) * 10 + (nz(x, y, 1001, 8) - 0.5) * 4 + (H2(x >> 1, y >> 1, 1002) - 0.5) * 2;
    return [70 + k, 71 + k, 73 + k, 255, 0.5];
  };
  const ambar = (x, y) => {                                     // painel âmbar do pendente: brilho quente difuso, mais forte no centro
    const d = Math.abs(y - 31.5) / 32, k = 1 - d * d * 0.45;
    return [255 * k, (150 + 40 * k) * k, 70 * k, 255, 0.5];
  };
  const concPol = (x, y) => {                                   // concreto polido: cinza liso com manchas suaves
    const k = (nz(x, y, 900, 32) - 0.5) * 16 + (nz(x, y, 901, 8) - 0.5) * 6 + (H2(x >> 1, y >> 1, 902) - 0.5) * 3;
    return [122 + k, 118 + k, 114 + k, 255, 0.5];
  };
  const concEsc = (x, y) => {                                   // parede de concreto cinza-escuro, manchada em blocos de pixel
    const k = (nz(x, y, 910, 32) - 0.5) * 14 + (H2(x >> 2, y >> 2, 911) - 0.5) * 7 + (H2(x >> 1, y >> 1, 912) - 0.5) * 3;
    return [88 + k, 88 + k, 90 + k, 255, 0.5];
  };
  const tijoloG = tijoloF([[100, 100, 102], [88, 88, 90], [76, 76, 78], [62, 62, 64]], [46, 46, 48]);
  const manta = (x, y) => {                                     // manta de tricô: faixas ferrugem, creme e marrom em pixels de 4 px
    const r = (y >> 2) % 6, c = (x >> 2) + (r & 1);
    const pal = r < 2 ? [168, 84, 52] : r < 3 ? [226, 210, 182] : r < 5 ? ((c & 1) ? [176, 92, 58] : [226, 210, 182]) : [96, 56, 40];
    const n = (H2(x >> 1, y >> 1, 930) - 0.5) * 10;
    return [pal[0] + n, pal[1] + n, pal[2] + n, 255, 0.5];
  };
  const almofP = (x, y) => {                                    // almofada estampada cinza e branca
    const t = H2(x >> 2, y >> 2, 940), c = t < 0.35 ? [206, 204, 200] : t < 0.7 ? [150, 150, 152] : [112, 112, 116];
    return [c[0], c[1], c[2], 255, 0.5];
  };
  const rugL = (x, y) => {                                      // tapete creme com treliça de losangos pretos (1 losango por bloco, emenda entre blocos)
    const X = x >> 1, Y = y >> 1, d = Math.abs(X - 15.5) + Math.abs(Y - 15.5);
    const n = (H2(x, y, 950) - 0.5) * 12 + (nz(x, y, 951, 8) - 0.5) * 8;
    if (Math.abs(d - 16) < 0.51 || (Math.abs(d - 4) < 0.51 && ((X + Y) & 1) === 0)) return [46 + n * 0.3, 44 + n * 0.3, 42 + n * 0.3, 255, 0.4];
    return [222 + n, 212 + n, 194 + n, 255, 0.55];
  };
  const tabua = (base, seed) => (x, y) => {                     // tábuas finas (8 px = 4 px ao reduzir) e compridas: emenda escura, brilho sob a emenda, veios, uma emenda de topo por fileira
    const row = y >> 3, py = y & 7, off = Math.floor(H2(row, 0, seed) * 64), sx = mod(x - off, 64);
    let k = 1 + (H2(row, 1, seed + 1) - 0.5) * 0.30 + (H2(x >> 3, row, seed + 2) > 0.78 ? -0.08 : 0) + (nz(x * 0.2, y * 4, seed + 3, 16) - 0.5) * 0.10;
    if (py < 2) k *= 0.55; else if (py < 4) k *= 1.10;           // emenda longitudinal e luz logo abaixo
    if (sx < 2) k *= 0.6;                                        // emenda de topo entre tábuas
    return [base[0] * k, base[1] * k, base[2] * k, 255, py < 2 || sx < 2 ? 0.1 : 0.6];
  };
  const azulejo = (x, y) => {                                   // mosaico de pastilhas 8×8 em tons de azul e branco
    const tx = x >> 3, ty = y >> 3, lx = x & 7, ly = y & 7;
    if (lx === 0 || ly === 0) return [196, 210, 218, 255, 0.1];
    const t = H2(tx, ty, 830), cl = (nz(x, y, 831, 16) - 0.5) * 16, c = t < 0.3 ? [118, 160, 196] : t < 0.6 ? [150, 186, 214] : t < 0.85 ? [200, 220, 234] : [96, 138, 178];
    return [c[0] + cl, c[1] + cl, c[2] + cl, 255, 0.55];
  };
  const lant = (x, y) => {                                      // lanterna acesa: moldura de ferro e vidro em pixels, amarelo no centro e laranja nas bordas
    const m = Math.min(x, y, 63 - x, 63 - y);
    if (m < 6) return [58, 40, 30, 255, 0.3];
    const gx = (x >> 3) * 8 + 4, gy = (y >> 3) * 8 + 4, d = Math.hypot(gx - 32, gy - 34) / 30;
    const k = clamp01(1 - d + (H2(x >> 3, y >> 3, 840) - 0.5) * 0.14) * (m < 8 ? 0.78 : 1);
    return [255, 128 + 112 * k, 24 + 96 * k * k, 255, 0.5];
  };
  const rugPat = (X, Y) => {                                    // tapete persa de 192×192 px (3×3 blocos): borda verde-petróleo, losangos, medalhão
    const e = Math.min(X, Y, 191 - X, 191 - Y), cx = X - 95.5, cy = Y - 95.5, CR = [226, 208, 176], TL = [34, 76, 80];
    if (e < 4) return [24, 52, 56];
    if (e < 7) return CR;
    if (e < 24) return ((Math.floor((X + Y) / 8) + Math.floor((X - Y + 400) / 8)) & 1) ? CR : TL;
    if (e < 27) return CR;
    const dm = Math.abs(cx) + Math.abs(cy);
    if (dm < 46) { const r = Math.floor(dm / 9); return dm < 9 || r === 4 ? CR : r % 2 ? TL : [190, 98, 56]; }
    const u = mod(X, 16) - 7.5, v = mod(Y, 16) - 7.5;
    return Math.abs(u) + Math.abs(v) < 3.5 ? [214, 176, 120] : [140, 56, 38];
  };
  const rugTile = (i, j) => (x, y) => {
    const c = rugPat(i * 64 + x, j * 64 + y), n = (H2(x + i * 64, y + j * 64, 850) - 0.5) * 9;
    return [c[0] + n, c[1] + n, c[2] + n, 255, 0.5 + n / 30];
  };
  const tvOn = (x, y) => {
    const m = Math.min(x, y, 63 - x, 63 - y);
    if (m < 2) return [4, 4, 6, 255, 0.3];
    const t = clamp01((y - 2) / 36);
    let c = mixc([70, 170, 232], [190, 226, 240], sstep(0, 1, t));
    if (y > 36) c = mixc([255, 214, 150], [250, 176, 110], sstep(0, 12, y - 36));
    const ds = circ(x, y, 44, 34);
    if (ds < 4.5) c = [255, 246, 214]; else if (ds < 13) c = mixc(c, [255, 232, 176], 0.5 * (1 - (ds - 4.5) / 8.5));
    const r1 = 34 + (nz(x, 0, 680, 16) - 0.5) * 10 + Math.sin(x * 0.2) * 3, r2 = 40 + (nz(x, 0, 681, 8) - 0.5) * 8 + Math.sin(x * 0.12 + 1) * 3;
    if (y > r1) c = mixc(c, [92, 150, 170], 0.75);
    if (y > r2) c = mixc([60, 124, 84], [38, 92, 66], clamp01((y - r2) / 20));
    if (y >= 49 && y <= 58 && x >= 4 && x <= 59) {                 // barra de UI translúcida
      c = mixc(c, [10, 14, 22], 0.55);
      if (y === 53 && x >= 8 && x <= 55) c = mixc(c, [255, 255, 255], x <= 30 ? 0.9 : 0.3);
      if (x >= 8 && x <= 11 && y >= 50 && y <= 52 && x - 8 + (y - 50) < 5) c = [255, 255, 255];
      if (y >= 55 && y <= 56 && x >= 50 && x <= 55) c = mixc(c, [255, 255, 255], 0.75);
    }
    if (inR(x, y, 5, 5, 14, 8)) c = mixc(c, [10, 14, 22], 0.5);
    if (inR(x, y, 6, 6, 8, 7)) c = [255, 255, 255];
    return [c[0], c[1], c[2], 255, 0.5];
  };

  const tex = {
    porc_b: { fn: porcBase([236, 236, 234], 100, { joint: [196, 196, 194], cl: 6, fine: 2, tone: 4, sh: 8 }), nstr: 2.0, pom: 0.03 },
    porc_g: { fn: porcBase([152, 154, 156], 110, { joint: [118, 120, 122], cl: 16, fine: 7, tone: 6, sh: 3 }), nstr: 2.0, pom: 0.03 },
    porc_c: { fn: carrara, nstr: 2.0, pom: 0.03 },
    porc_m: { fn: marquina, nstr: 2.0, pom: 0.03 },
    vin_o: { fn: madLisaF([196, 158, 116], 120), nstr: 1.0, pom: 0.0 },
    vin_n: { fn: madLisaF([100, 72, 54], 130), nstr: 1.0, pom: 0.0 },
    vin_c: { fn: madLisaF([150, 140, 130], 140), nstr: 1.0, pom: 0.0 },
    cqueim: { fn: cement([150, 150, 148], 150, 18), nstr: 2.5, pom: 0.03 },
    cqueim_d: { fn: cement([88, 88, 92], 160, 14), nstr: 2.5, pom: 0.03 },
    deck: { fn: deck, nstr: 5.0, pom: 0.08 },
    g_branco: { fn: plaster([238, 236, 230], 170), nstr: 1.5, pom: 0.0 },
    g_cinza: { fn: plaster([206, 208, 210], 171), nstr: 1.5, pom: 0.0 },
    g_areia: { fn: plaster([216, 200, 172], 172), nstr: 1.5, pom: 0.0 },
    g_sage: { fn: plaster([160, 178, 150], 173), nstr: 1.5, pom: 0.0 },
    g_petro: { fn: plaster([46, 86, 98], 174), nstr: 1.5, pom: 0.0 },
    g_terra: { fn: plaster([176, 98, 70], 175), nstr: 1.5, pom: 0.0 },
    g_grafite: { fn: plaster([72, 74, 78], 176), nstr: 1.5, pom: 0.0 },
    tijolo_b: { fn: tijolo, nstr: 3.0, pom: 0.04 },
    ripado_o: { fn: ripado([190, 150, 100], 180, 1.0), nstr: 6.5, pom: 0.1 },
    ripado_n: { fn: ripado([96, 64, 44], 190, 0.7), nstr: 6.5, pom: 0.1 },
    g3d: { fn: g3d, nstr: 6.0, pom: 0.1 },
    cobogo: { fn: cobogo, nstr: 6.0, pom: 0.1 },
    quartz_b: { fn: quartz, nstr: 1.5, pom: 0.0 },
    granito_p: { fn: granito, nstr: 1.5, pom: 0.0 },
    laca_b: { fn: laca([242, 242, 240], 430, 3), nstr: 1.5, pom: 0.0 },
    carv: { fn: madLisaF([192, 146, 98], 200), nstr: 1.0, pom: 0.0 },
    nogueira: { fn: madLisaF([100, 68, 46], 210), nstr: 1.0, pom: 0.0 },
    laca_g: { fn: laca([56, 58, 62], 435, 3), nstr: 1.5, pom: 0.0 },
    inox: { fn: brushed([190, 194, 198], 220, 16), nstr: 1.5, pom: 0.0 },
    preto: { fn: preto, nstr: 1.5, pom: 0.0 },
    cromo: { fn: cromo, nstr: 1.5, pom: 0.0 },
    latao: { fn: latao, nstr: 1.5, pom: 0.0 },
    ceram: { fn: ceram, nstr: 1.5, pom: 0.0 },
    vidro_p: { fn: vidroP, nstr: 1.5, pom: 0.0 },
    tec_cinza: { fn: fabric([150, 150, 152], 230, 1.0, 10), nstr: 2.5, pom: 0.02 },
    tec_bege: { fn: fabric([206, 192, 168], 240, 1.0, 10), nstr: 2.5, pom: 0.02 },
    couro_p: { fn: couro, nstr: 3.0, pom: 0.02 },
    tec_azul: { fn: fabric([40, 58, 96], 250, 1.1, 8), nstr: 2.5, pom: 0.02 },
    tec_branco: { fn: fabric([236, 232, 224], 260, 0.9, 14), nstr: 2.5, pom: 0.02 },
    cook_top: { fn: cookTop, nstr: 1.5, pom: 0.0 },
    oven_front: { fn: ovenFront, nstr: 2.5, pom: 0.01 },
    micro_front: { fn: microFront, nstr: 2.5, pom: 0.01 },
    fridge_b: { fn: fridgeB, nstr: 2.5, pom: 0.01 },
    fridge_t: { fn: fridgeT, nstr: 2.5, pom: 0.01 },
    washer_front: { fn: washer, nstr: 2.5, pom: 0.01 },
    tv_off: { fn: tvOff, nstr: 1.5, pom: 0.0 },
    mirror: { fn: mirror, nstr: 1.5, pom: 0.0 },
    art1: { fn: art1, nstr: 1.5, pom: 0.0 },
    art2: { fn: art2, nstr: 1.5, pom: 0.0 },
    art3: { fn: art3, nstr: 1.5, pom: 0.0 },
    rug1: { fn: rug1, nstr: 2.0, pom: 0.01 },
    rug2: { fn: rug2, nstr: 2.0, pom: 0.01 },
    door_c_b: { fn: doorC(false), nstr: 2.5, pom: 0.01 },
    door_c_t: { fn: doorC(true), nstr: 2.5, pom: 0.01 },
    door_w_b: { fn: doorW(false), nstr: 1.5, pom: 0.0 },
    door_w_t: { fn: doorW(true), nstr: 1.5, pom: 0.0 },
    door_g_b: { fn: doorG(false), nstr: 2.5, pom: 0.0 },
    door_g_t: { fn: doorG(true), nstr: 2.5, pom: 0.0 },
    glass_pane: { fn: glassPane, nstr: 1.5, pom: 0.0 },
    leaf: { fn: leaf, nstr: 3.0, pom: 0.03 },
    led: { fn: led, nstr: 1.0, pom: 0.0 },
    shade: { fn: shade, nstr: 1.5, pom: 0.0 },
    tv_on: { fn: tvOn, nstr: 1.0, pom: 0.0 },
    cook_on: { fn: cookOn, nstr: 1.0, pom: 0.0 },
    canelado_o: { fn: canelado([190, 150, 100], 770, 1.0), nstr: 6.0, pom: 0.08 },
    canelado_n: { fn: canelado([96, 64, 44], 780, 0.7), nstr: 6.0, pom: 0.08 },
    travertino: { fn: travertino, nstr: 3.0, pom: 0.04 },
    terrazzo: { fn: terrazzo, nstr: 1.5, pom: 0.01 },
    concreto_ap: { fn: concretoAp, nstr: 4.0, pom: 0.05 },
    boucle: { fn: boucle, nstr: 5.0, pom: 0.05 },
    couro_c: { fn: couroC, nstr: 3.0, pom: 0.02 },
    veludo_v: { fn: veludo, nstr: 1.5, pom: 0.0 },
    laca_sage: { fn: laca([150, 168, 142], 790, 1.5), nstr: 1.5, pom: 0.0 },
    laca_areia: { fn: laca([206, 194, 176], 795, 1.5), nstr: 1.5, pom: 0.0 },
    palhinha: { fn: palhinha, nstr: 4.0, pom: 0.03 },
    tijolo_r: { fn: tijoloR, nstr: 3.0, pom: 0.04 },
    azulejo: { fn: azulejo, nstr: 4.0, pom: 0.04 },
    lant: { fn: lant, nstr: 1.0, pom: 0.0 },
    ledg: { fn: ledg, nstr: 0.0, pom: 0.0 },
    ambar: { fn: ambar, nstr: 0.0, pom: 0.0 },
    marm_n: { fn: marmN, nstr: 0.8, pom: 0.0 },
    pedra_p: { fn: pedraP, nstr: 0.8, pom: 0.0 },
    nog_v: { fn: nogV, nstr: 1.2, pom: 0.0 },
    mad_lisa: { fn: madLisa, nstr: 1.0, pom: 0.0 },
    tabuas_lisa: { fn: madLisaF([176, 136, 88], 1010), nstr: 1.0, pom: 0.0 },
    aco_esc: { fn: acoEsc, nstr: 0.8, pom: 0.0 },
    forro_l: { fn: madLisaF([104, 72, 50], 890), nstr: 1.0, pom: 0.0 },
    conc_pol: { fn: concPol, nstr: 0.8, pom: 0.0 },
    conc_esc: { fn: concEsc, nstr: 1.2, pom: 0.0 },
    tijolo_g: { fn: tijoloG, nstr: 3.0, pom: 0.0 },
    tec_grafite: { fn: tecidoLiso([92, 98, 88], 920), nstr: 2.5, pom: 0.0 },
    manta: { fn: manta, nstr: 2.0, pom: 0.0 },
    almof_p: { fn: almofP, nstr: 1.5, pom: 0.0 },
    rug_l: { fn: rugL, nstr: 2.0, pom: 0.0 },
    forro_t: { fn: madLisaF([150, 106, 72], 860), nstr: 1.0, pom: 0.0 },
    piso_t: { fn: madLisaF([96, 68, 50], 870), nstr: 1.0, pom: 0.0 },
    viga_t: { fn: madLisaF([86, 60, 42], 880), nstr: 1.0, pom: 0.0 }
  };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) tex['rg' + i + j] = { fn: rugTile(i, j), nstr: 2.0, pom: 0.01 };
  return tex;
}
