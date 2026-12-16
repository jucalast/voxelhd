'use strict';
/* rain.js — chuva que respeita o mundo: só cai onde há céu aberto (telhado, laje, vidro, copa de árvore a seguram),
   para na superfície encontrada e ali espirra (gotinhas + ondas no chão e na água) */
const RAIN_N = 280, RAIN_R = 13;
const rainDrops = [], rainSplash = [], rainRipples = [];
const _rtop = new Map(); let _rtopRev = -1, ringTex = null, whiteTex = null;

// 1ª superfície que para a chuva na coluna (x,z): { y, water } — null se a coluna ainda não carregou
function rainTop(x, z) {
  if (typeof worldRev !== 'undefined' && worldRev !== _rtopRev) { _rtop.clear(); _rtopRev = worldRev; }
  const key = x * 70001 + z;
  let r = _rtop.get(key);
  if (r !== undefined) return r;
  r = null;
  for (let y = H - 1; y >= 0; y--) {
    const b = getBlock(x, y, z);
    if (b === -1) break;                                         // coluna não carregada
    if (b > 0 && !isPlant(b)) {
      let top = y + 1;
      if (b !== 10 && isModel(b)) { let m = 0; for (const q of modelHit(b)) m = Math.max(m, q[4]); top = y + Math.min(1, m); }   // móveis/lajes: topo real da peça
      r = { y: b === 10 ? y + 0.9 : top, water: b === 10 };
      break;
    }
    if (y === 0) r = { y: 0, water: false };
  }
  _rtop.set(key, r);
  if (_rtop.size > 6000) _rtop.clear();
  return r;
}
/* Como a chuva aparece na vida real (Garg & Nayar, "Photorealistic rendering of rain streaks", SIGGRAPH 2006; "Vision and Rain", IJCV 2007):
   a gota é transparente e só se vê porque refrata/reflete a luz que chega nela em direção ao olho. No escuro ela some;
   perto de uma lanterna ou contra a lua/sol ela brilha — muito mais quando a luz está ATRÁS da chuva (contraluz: a refração
   joga a luz para frente). A luz difusa do céu dá só riscos fracos. Aqui cada gota soma: contraluz do sol/lua + céu difuso + luz
   de bloco da célula (lanternas, fogo, luminárias), e a cor e a opacidade saem dessa soma. */
function rainLightAt(x, y, z) {                                     // luz de bloco 0..1 na célula (volume de luz do chunk)
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  if (iy < 0 || iy >= H) return 0;
  const ch = chunks.get(key(ix >> 4, iz >> 4));
  if (!ch || !ch.light) return 0;
  return ch.light[(((iz & 15) * H + iy) * 16 + (ix & 15)) * 2] / 255;
}
const _lit = [0, 0, 0];
let WSPOT = null;                                                   // facho da lanterna tática neste quadro (main.js): [x, y, z relativos ao olho, força, dx, dy, dz]
// cor/brilho de uma gota (ou floco) em (x,y,z) vista do olho; back = quanto a contraluz pesa (gota: forte; floco de neve: fraco)
function dropLight(x, y, z, ex, ey, ez, S, back) {
  let vx = x - ex, vy = y - ey, vz = z - ez; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
  const cosL = vx * S.L[0] + vy * S.L[1] + vz * S.L[2];             // 1 = a lua/sol está bem atrás da gota
  const ph = 0.12 + back * Math.pow(Math.max(0, cosL), 6) + 0.18 * Math.pow(Math.max(0, -cosL), 2);
  const bl = rainLightAt(x, y, z), lamp = bl * bl * 2.4;              // lanternas: brilho quente que cai rápido com a distância
  let sp = 0;                                                        // lanterna tática: a gota dentro do cone acende (luz vinda de trás do olho: brilho de frente, mais fraco que contraluz)
  if (WSPOT) { const rx = x - ex - WSPOT[0], ry = y - ey - WSPOT[1], rz = z - ez - WSPOT[2], d = Math.hypot(rx, ry, rz) || 1, c = (rx * WSPOT[4] + ry * WSPOT[5] + rz * WSPOT[6]) / d;
    if (c > 0.78) { const s1 = Math.min(1, (c - 0.9) / 0.075), s2 = Math.min(1, (c - 0.78) / 0.12); sp = WSPOT[3] * (Math.max(0, s1) * Math.max(0, s1) + 0.28 * s2 * s2) / (1 + 0.02 * d * d) * (0.55 + 0.6 * back / 2.6); } }
  _lit[0] = S.LCol[0] * ph * 0.55 + S.ambS[0] * 0.3 + lamp * 1.0 + sp;
  _lit[1] = S.LCol[1] * ph * 0.55 + S.ambS[1] * 0.3 + lamp * 0.72 + sp * 0.96;
  _lit[2] = S.LCol[2] * ph * 0.55 + S.ambS[2] * 0.3 + lamp * 0.42 + sp * 0.88;
  return 0.3 * _lit[0] + 0.55 * _lit[1] + 0.15 * _lit[2];
}
function rainRespawn(d, ex, ey, ez, first) {
  for (let t = 0; t < 8; t++) {
    const x = ex + (Math.random() * 2 - 1) * RAIN_R, z = ez + (Math.random() * 2 - 1) * RAIN_R, top = rainTop(Math.floor(x), Math.floor(z));
    const y = ey + 8 + Math.random() * 7;
    if (!top || top.y >= y - 0.5) continue;                     // coberto (teto acima) ou coluna sem dados: aqui não chove
    d.x = x; d.z = z; d.y = first ? top.y + Math.random() * (y - top.y) : y; d.sp = 14 + Math.random() * 5; d.on = true; return;
  }
  d.on = false; d.y = -999;
}
function updateRain(dt, ex, ey, ez, amt) {
  while (rainDrops.length < RAIN_N) { const d = { x: 0, y: -999, z: 0, sp: 15, on: false }; rainRespawn(d, ex, ey, ez, true); rainDrops.push(d); }
  const near = amt > 0.15;
  for (const d of rainDrops) {
    if (!d.on) { rainRespawn(d, ex, ey, ez, false); continue; }
    d.y -= d.sp * dt; d.x += 0.7 * dt;
    if (Math.abs(d.x - ex) > RAIN_R || Math.abs(d.z - ez) > RAIN_R) { rainRespawn(d, ex, ey, ez, false); continue; }
    const top = rainTop(Math.floor(d.x), Math.floor(d.z));
    if (!top || d.y <= top.y) {                                   // chegou na superfície: espirra
      if (top && near && Math.abs(d.x - ex) < 11 && Math.abs(d.z - ez) < 11) {
        if (Math.random() < 0.5 && rainRipples.length < 110) rainRipples.push({ x: d.x, y: top.y + 0.02, z: d.z, t: 0, max: 0.5 + Math.random() * 0.25 });
        if (!top.water && Math.random() < 0.8) for (let i = 0; i < 3 && rainSplash.length < 260; i++) {
          const a = Math.random() * 6.283, s = 0.35 + Math.random() * 0.5;
          rainSplash.push({ x: d.x, y: top.y + 0.02, z: d.z, vx: Math.cos(a) * s, vy: 1.4 + Math.random() * 1.3, vz: Math.sin(a) * s, t: 0, max: 0.22 + Math.random() * 0.16 });
        }
      }
      rainRespawn(d, ex, ey, ez, false);
    }
  }
  for (let i = rainSplash.length - 1; i >= 0; i--) {
    const p = rainSplash[i]; p.t += dt;
    if (p.t >= p.max) { rainSplash.splice(i, 1); continue; }
    p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  for (let i = rainRipples.length - 1; i >= 0; i--) { rainRipples[i].t += dt; if (rainRipples[i].t >= rainRipples[i].max) rainRipples.splice(i, 1); }
}
// c = { sx, sz, ux, uy, uz, seed, cold } (vetores da câmera) — chamado com o blend já configurado
function drawRain(VP, ex, ey, ez, amt, c) {
  if (typeof miniBegin !== 'function') return;
  if (!ringTex) {
    const wc = document.createElement('canvas'); wc.width = wc.height = 4; const wg = wc.getContext('2d'); wg.fillStyle = '#ffffff'; wg.fillRect(0, 0, 4, 4);
    whiteTex = glTex(wc, 3);
    // ondas em pixel: 4 quadros de 16x16 (anel de pixels que cresce), sem suavização
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 16; const g = cv.getContext('2d');
    for (let st = 0; st < 4; st++) {
      const r = [1.5, 2.6, 3.7, 5][st];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (Math.abs(d - r) < 0.75) { g.fillStyle = st === 3 ? 'rgba(150,185,230,0.5)' : 'rgb(150,185,230)'; g.fillRect(st * 16 + x, y, 1, 1); }
      }
    }
    ringTex = glTex(cv, 4);                                  // glTex já usa filtro NEAREST
  }
  miniBegin(VP);
  gl.disable(gl.CULL_FACE);
  gl.uniform1f(UMN.uFlat, 1); gl.uniform1f(UMN.uAng, 0); gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1);
  gl.bindVertexArray(miniCube.vao);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, whiteTex); gl.uniform1i(UMN.uAtlas, 3);
  // fios de chuva: riscos quadrados e finos
  gl.uniform3f(UMN.uDim, 0.03, 0.6, 0.03);
  for (const d of rainDrops) {
    if (!d.on) continue;
    const lum = dropLight(d.x, d.y, d.z, ex, ey, ez, c.S, 2.6), a = amt * Math.min(0.4, 0.04 + Math.max(0, lum - 0.02) * 0.7);   // sempre um risco visível; com luz, bem mais forte
    const k = 1 / Math.max(lum, 0.001), g = Math.min(1.6, 0.3 + lum * 1.8);
    gl.uniform3f(UMN.uTint, _lit[0] * k * g, _lit[1] * k * g, _lit[2] * k * g);
    gl.uniform1f(UMN.uAlpha, a);
    gl.uniform3f(UMN.uPos, d.x - ex, d.y - ey, d.z - ez);
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  // gotinhas que pulam do chão: pixels quadrados (1/16 de bloco), posição presa à grade
  gl.uniform3f(UMN.uDim, 0.0625, 0.0625, 0.0625);
  for (const p of rainSplash) {
    const lum = dropLight(p.x, p.y + 0.5, p.z, ex, ey, ez, c.S, 1.4), a = amt * 0.4 * (1 - p.t / p.max) * Math.min(1, 0.1 + Math.max(0, lum - 0.02) * 1.0);
    const k = 1 / Math.max(lum, 0.001), g = Math.min(1.5, 0.3 + lum * 1.8);
    gl.uniform3f(UMN.uTint, _lit[0] * k * g, _lit[1] * k * g, _lit[2] * k * g);
    gl.uniform3f(UMN.uPos, Math.round(p.x * 16) / 16 - ex, Math.round(p.y * 16) / 16 - ey, Math.round(p.z * 16) / 16 - ez);
    gl.uniform1f(UMN.uAlpha, a);
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  // ondas: anel de pixels (4 quadros) preso à grade de 1/16 de bloco
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ringTex); gl.uniform1i(UMN.uAtlas, 4);
  gl.uniform3f(UMN.uTint, 1, 1, 1);
  gl.uniform3f(UMN.uDim, 1.0, 0.002, 1.0);                  // 16 pixels = 1 bloco: mesmo tamanho de pixel do mundo
  for (const r of rainRipples) {
    const k = r.t / r.max, st = Math.min(3, Math.floor(k * 4));
    gl.uniform4f(UMN.uUV, st / 4, 0, 0.25, 1);
    gl.uniform3f(UMN.uPos, Math.floor(r.x * 16) / 16 + 1 / 32 - ex, r.y - ey, Math.floor(r.z * 16) / 16 + 1 / 32 - ez);
    const lum = dropLight(r.x, r.y + 0.3, r.z, ex, ey, ez, c.S, 1.0);   // ondas: também só se vê onde há luz
    gl.uniform1f(UMN.uAlpha, amt * 0.45 * (1 - k * 0.6) * Math.min(1, 0.12 + Math.max(0, lum - 0.02) * 1.0));
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  gl.uniform4f(UMN.uUV, 0, 0, 1, 1); gl.uniform1f(UMN.uAlpha, 1); gl.uniform3f(UMN.uTint, 1, 1, 1); gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(null);
}

/* ---------- neve: flocos de pixel que descem devagar balançando, param no chão e respeitam telhados (mesma rainTop) ---------- */
const SNOW_N = 520, SNOW_R = 16, snowFlakes = [];
function snowRespawn(f, ex, ey, ez, first) {
  for (let t = 0; t < 6; t++) {
    const x = ex + (Math.random() * 2 - 1) * SNOW_R, z = ez + (Math.random() * 2 - 1) * SNOW_R, top = rainTop(Math.floor(x), Math.floor(z));
    const y = ey + 6 + Math.random() * 8;
    if (!top || top.y >= y - 0.5) continue;
    f.x = x; f.z = z; f.y = first ? top.y + Math.random() * (y - top.y) : y; f.sp = 1.1 + Math.random() * 1.1; f.ph = Math.random() * 6.283; f.s = Math.random() < 0.3 ? 0.09 : 0.0625; f.on = true; return;
  }
  f.on = false; f.y = -999;
}
function updateSnow(dt, ex, ey, ez) {
  while (snowFlakes.length < SNOW_N) { const f = { on: false }; snowRespawn(f, ex, ey, ez, true); snowFlakes.push(f); }
  for (const f of snowFlakes) {
    if (!f.on) { snowRespawn(f, ex, ey, ez, false); continue; }
    f.ph += dt * 1.6; f.y -= f.sp * dt; f.x += (Math.sin(f.ph) * 0.45 + 0.35) * dt; f.z += Math.cos(f.ph * 0.7) * 0.3 * dt;
    if (Math.abs(f.x - ex) > SNOW_R || Math.abs(f.z - ez) > SNOW_R) { snowRespawn(f, ex, ey, ez, false); continue; }
    const top = rainTop(Math.floor(f.x), Math.floor(f.z));
    if (!top || f.y <= top.y) snowRespawn(f, ex, ey, ez, false);
  }
}
let snowTex = null;
function drawSnow(VP, ex, ey, ez, amt, S) {
  if (typeof miniBegin !== 'function') return;
  if (!snowTex) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, 4, 4); snowTex = glTex(c, 3); }
  miniBegin(VP);
  gl.disable(gl.CULL_FACE);
  gl.uniform1f(UMN.uFlat, 1); gl.uniform1f(UMN.uAng, 0); gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1);
  gl.bindVertexArray(miniCube.vao);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, snowTex); gl.uniform1i(UMN.uAtlas, 3);
  for (const f of snowFlakes) {                                       // floco: espalha a luz para todo lado (contraluz fraca); no escuro fica apagado
    if (!f.on) continue;
    const lum = dropLight(f.x, f.y, f.z, ex, ey, ez, S, 0.6), a = Math.min(1, amt) * Math.min(0.9, 0.1 + lum * 1.4);
    const k = 1 / Math.max(lum, 0.001), g = Math.min(1.3, lum * 1.8);
    gl.uniform3f(UMN.uTint, _lit[0] * k * g, _lit[1] * k * g, _lit[2] * k * g); gl.uniform1f(UMN.uAlpha, a);
    gl.uniform3f(UMN.uDim, f.s, f.s, f.s);
    gl.uniform3f(UMN.uPos, Math.round(f.x * 16) / 16 - ex, Math.round(f.y * 16) / 16 - ey, Math.round(f.z * 16) / 16 - ez);   // presos à grade de pixel
    gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  }
  gl.uniform1f(UMN.uAlpha, 1); gl.uniform3f(UMN.uTint, 1, 1, 1); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}

/* ---------- tempestade: raios e trovões ----------
   Na chuva forte (fora do deserto e da neve) cai um raio a cada 6–24 s, a 25–170 blocos: um traço em zigue-zague com galhos que
   pisca 2–3 vezes (como o raio de verdade, com descargas de retorno) e clareia céu e mundo. O trovão chega atrasado pela distância
   (som a ~343 m/s, 1 bloco = 1 m): de perto um estalo seco seguido de estrondo; de longe só o ronco grave e longo. */
const storm = { next: 8, bolts: [], flash: 0 };
function thunder(dist) {
  if (!AC || muted) return;
  const t0 = AC.currentTime + dist / 343, vol = Math.min(1.6, 2.2 / (1 + dist / 45));
  const play = (rate, type, freq, q, at, dur, v) => {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate;
    const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.04 + Math.random() * 0.08); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(at, Math.random()); s.stop(at + dur + 0.1);
  };
  if (dist < 70) play(1.0, 'bandpass', 2200, 0.6, t0, 0.35, vol * 0.9);                 // estalo do raio próximo
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) play(0.35 + Math.random() * 0.2, 'lowpass', dist < 70 ? 420 : 220, 0.8, t0 + 0.08 + i * (0.5 + Math.random() * 0.7), 2.5 + Math.random() * 2.5, vol * (i === 0 ? 1 : 0.65));   // ronco que rola
}
function makeBolt(x0, y0, z0, x1, y1, z1, segs, jit) {
  const pts = [[x0, y0, z0]];
  for (let i = 1; i < segs; i++) { const t = i / segs; pts.push([x0 + (x1 - x0) * t + (Math.random() - 0.5) * jit, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + (Math.random() - 0.5) * jit]); }
  pts.push([x1, y1, z1]); return pts;
}
// dt, olho, intensidade da chuva, se pode haver tempestade aqui
function updateStorm(dt, ex, ey, ez, rain, ok) {
  storm.flash = Math.max(0, storm.flash - dt * 6);
  for (let i = storm.bolts.length - 1; i >= 0; i--) {
    const b = storm.bolts[i]; b.t += dt;
    const on = b.t < 0.07 || (b.t > 0.13 && b.t < 0.2) || (b.extra && b.t > 0.3 && b.t < 0.36);   // piscadas (descargas de retorno)
    b.on = on; if (on) storm.flash = Math.max(storm.flash, b.power);
    if (b.t > 0.45) storm.bolts.splice(i, 1);
  }
  if (!ok || rain < 0.6) { storm.next = Math.max(storm.next, 4); return; }
  storm.next -= dt;
  if (storm.next > 0) return;
  storm.next = 6 + Math.random() * 18;
  const a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 145, x = ex + Math.cos(a) * d, z = ez + Math.sin(a) * d;
  const top = rainTop(Math.floor(x), Math.floor(z)), gy = top ? top.y : SEA + 1, cy = Math.max(ey + 70, 150);
  const main = makeBolt(x + (Math.random() - 0.5) * 20, cy, z + (Math.random() - 0.5) * 20, x, gy, z, 18, 7);
  const branches = [];
  for (let k = 0; k < 3; k++) {
    const p = main[2 + Math.floor(Math.random() * 10)], ba = Math.random() * 6.283, bl = 10 + Math.random() * 18;
    branches.push(makeBolt(p[0], p[1], p[2], p[0] + Math.cos(ba) * bl, p[1] - bl * (0.8 + Math.random()), p[2] + Math.sin(ba) * bl, 6, 4));
  }
  storm.bolts.push({ t: 0, on: true, pts: [main, ...branches], d, power: Math.min(1.4, 1.8 / (1 + d / 90)), extra: Math.random() < 0.6 });
  thunder(d);
}
function drawBolts(VP, ex, ey, ez) {
  if (!storm.bolts.some((b) => b.on)) return;
  if (!whiteTex) return;
  miniBegin(VP);
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
  gl.uniform1f(UMN.uFlat, 1); gl.uniform1f(UMN.uAng, 0); gl.uniform1f(UMN.uScl, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1); gl.uniform1f(UMN.uAlpha, 1);
  gl.bindVertexArray(miniCube.vao);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, whiteTex); gl.uniform1i(UMN.uAtlas, 3);
  for (const b of storm.bolts) {
    if (!b.on) continue;
    const w = 0.22 + b.d * 0.004;
    b.pts.forEach((pts, bi) => {
      const ww = bi ? w * 0.6 : w;
      gl.uniform3f(UMN.uTint, bi ? 4 : 9, bi ? 4.4 : 9.5, bi ? 6 : 12);   // HDR: o bloom faz o brilho em volta
      gl.uniform3f(UMN.uDim, ww, ww, ww);
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(len / (ww * 0.9)));
        for (let k = 0; k < n; k++) { const t = k / n; gl.uniform3f(UMN.uPos, p[0] + (q[0] - p[0]) * t - ex, p[1] + (q[1] - p[1]) * t - ey, p[2] + (q[2] - p[2]) * t - ez); gl.drawArrays(gl.TRIANGLES, 0, miniCube.n); }
      }
    });
  }
  gl.uniform3f(UMN.uTint, 1, 1, 1); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
