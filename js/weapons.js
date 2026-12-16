'use strict';
/* weapons.js — armas absurdas (ids 140-144; tabela WEAPONS em items.js). Disparo: segurar o botão de quebrar (clique esquerdo / dedo).
   - Bazuca: foguete com rastro de fumaça; a explosão abre cratera e arremessa animais e o jogador (rocket jump: atire no chão).
   - Metralhadora de galinhas: 14 galinhas vivas por segundo; ao bater, viram galinhas de verdade e derrubam quem acertam.
   - Gancho: prende no bloco (ou no animal) e puxa enquanto o botão está apertado; soltar mantém o embalo (estilingue).
   - Martelo do trovão: raio do céu onde você mira, que salta para até 5 animais próximos e os lança para o alto.
   - Canhão de buraco negro: orbe lento que vira um buraco negro por 6 s: devora blocos, suga animais (e puxa você) e termina numa explosão.
   Sem munição. O jogador não tem vida: explosões só empurram. Projéteis são caixas (programa dos animais); fogo e brilho, cubos aditivos (HDR, o bloom faz o resto). */
const WPN = { cool: 0, proj: [], parts: [], holes: [], hook: null, shake: 0, kick: 0, fires: [], flashes: [], tracers: [], trig: false, adsHeld: false, adsT: 0, reload: 0, reloadMax: 1, reloadId: 0, bloom: 0, lightOn: false };
let progFlame = null, UF = null, flameVAO = null;
const W_PART_MAX = 420, W_PROJ_MAX = 160, W_MOB_CAP = 100;
const PROJ = {
  rocket: { g: 0, life: 4, pad: 0.25 },
  chicken: { g: 14, life: 3, pad: 0.2 },
  hook: { g: 0, life: 0.7, pad: 0.15 },
  orb: { g: 0, life: 1.8, pad: 0.4 },
  grenade: { g: 20, life: 2.8, pad: 0.15, bounce: true },
  molotov: { g: 20, life: 5, pad: 0.2 }
};
const wRand = (a, b) => a + Math.random() * (b - a);
const isWeapon = (id) => WEAPONS[id] !== undefined || GUNS[id] !== undefined || THROWN[id] !== undefined || id === FLASHLIGHT;

// bloco que segura projétil: qualquer coisa que não seja ar, água ou planta (móveis contam pela célula inteira)
function wHitsBlock(x, y, z) {
  const b = getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  return b === -1 || (b > 0 && b !== 10 && !isPlant(b) && (solid(b) || isModel(b)));
}
function wMobAt(x, y, z, pad) {
  for (const m of mobs) {
    const t = MOB_TYPES[m.type];
    if (Math.abs(x - m.x) < t.hw + pad && Math.abs(z - m.z) < t.hw + pad && y > m.y - pad && y < m.y + t.h + pad) return m;
  }
  return null;
}

/* ---------- partículas próprias (fogo aditivo, penas) ---------- */
function wPart(x, y, z, vx, vy, vz, life, sz, c, add, gr, grow) {
  if (WPN.parts.length >= W_PART_MAX) WPN.parts.shift();
  WPN.parts.push({ x, y, z, vx, vy, vz, t: 0, life, sz, c, add: !!add, gr: gr || 0, grow: grow || 0 });
}
function wSmoke(x, y, z, sz, n) {                                  // reaproveita a fumaça das fogueiras (main.js)
  if (typeof SM2 === 'undefined') return;
  for (let i = 0; i < n && SM2.pts.length < 170; i++) {
    SM2.pts.push({ x: x + wRand(-0.4, 0.4) * sz * 2, y: y + wRand(-0.3, 0.3) * sz * 2, z: z + wRand(-0.4, 0.4) * sz * 2,
      vx: wRand(-0.7, 0.7), vy: wRand(0.3, 1.3), vz: wRand(-0.7, 0.7), t: 0, max: wRand(1.4, 2.8), sz });
  }
}
function feathers(x, y, z, n) {
  for (let i = 0; i < n; i++) wPart(x, y, z, wRand(-2.5, 2.5), wRand(0.5, 3), wRand(-2.5, 2.5), wRand(0.9, 1.7), wRand(0.05, 0.08), [0.92, 0.92, 0.88], false, 2.2, 0);
}

/* ---------- som ---------- */
function wTone(f0, f1, dur, vol, type) {
  if (typeof AC === 'undefined' || !AC || muted) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function wBoom(dist, big) {
  if (typeof AC === 'undefined' || !AC || muted) return;
  const v = Math.min(1.4, (big ? 2.4 : 1.6) / (1 + dist / 25)), t = AC.currentTime, len = big ? 2.2 : 1.4;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1000, t); f.frequency.exponentialRampToValueAtTime(80, t + len * 0.8);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + len + 0.1);
  wTone(130, 28, 0.6, v * 0.7, 'sine');
  puff(1900, 0.12, v * 0.5, 0.8);
}
const wCluck = () => wTone(wRand(700, 1050), wRand(360, 480), 0.08, 0.1, 'square');

/* ---------- destruição e empurrões ---------- */
// remove um bloco como se tivesse sido quebrado (porta inteira, móvel alto inteiro, conteúdo do armário cai). Devolve o id ou 0.
function blastBlock(x, y, z, withDrops) {
  const b = getBlock(x, y, z);
  if (b <= 0 || b === 10 || y < 1) return 0;
  if (MD.usage[b] && MD.usage[b].t === 'storage' && typeof dumpContainer === 'function') dumpContainer(x, y, z, b);
  if (isDoor(b) && typeof removeDoor === 'function') removeDoor(x, y, z, b);
  setBlock(x, y, z, 0);
  const pr = MD.pair[b]; if (pr && MD.pair[getBlock(x, y + pr.dy, z)]) setBlock(x, y + pr.dy, z, 0);
  if (withDrops && !creative && Math.random() < 0.18) { const d = dropOf(b, { k: 'pick', t: 4 }); if (d) spawnDrop(d[0], d[1], x + 0.5, y + 0.5, z + 0.5); }
  return b;
}
function pushPlayer(vx, vy, vz, launch) {
  if (typeof sitting !== 'undefined' && sitting && typeof standUp === 'function') standUp();
  P.vx += vx; P.vy += vy; P.vz += vz;
  const sp = Math.hypot(P.vx, P.vy, P.vz); if (sp > 60) { P.vx *= 60 / sp; P.vy *= 60 / sp; P.vz *= 60 / sp; }
  if (launch) { P.launch = Math.max(P.launch || 0, launch); P.ground = false; }
}
// joga os últimos n estilhaços para fora (sp > 0) ou para dentro de (cx, cy, cz) (sp < 0)
function flingDebris(n, cx, cy, cz, sp) {
  if (typeof debris === 'undefined') return;
  for (let i = Math.max(0, debris.length - n); i < debris.length; i++) {
    const p = debris[i], dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, l = Math.hypot(dx, dy, dz) || 1;
    p.vx = dx / l * sp; p.vy = dy / l * sp + (sp > 0 ? 3 : 0); p.vz = dz / l * sp;
    if (sp < 0) p.life = Math.min(p.life, l / -sp + 0.05);
  }
}
// explosão: esfera de raio r (borda irregular), dano/arremesso nos animais até 2,4 r, empurrão no jogador até 2,6 r.
// opt.pk escala o empurrão do jogador; opt.noPlayer não o empurra. Devolve quantos blocos quebrou.
function explode(x, y, z, r, power, opt) {
  opt = opt || {};
  const R = Math.ceil(r), cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  let broken = 0;
  for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const rr = r * (0.82 + Math.random() * 0.3);
    if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
    const b = blastBlock(cx + dx, cy + dy, cz + dz, true);
    if (b) { broken++; if (broken % 3 === 0 && typeof spawnDebris === 'function') { spawnDebris(cx + dx, cy + dy, cz + dz, b, 2); flingDebris(2, x, y, z, wRand(6, 12)); } }
  }
  const reach = r * 2.4;
  for (const m of mobs.slice()) {
    const t = MOB_TYPES[m.type], dx = m.x - x, dy = m.y + t.h / 2 - y, dz = m.z - z, d = Math.hypot(dx, dy, dz);
    if (d > reach) continue;
    const k = 1 - d / reach, l = d || 1;
    if (attackMob(m, power * k + (d < r ? power : 0), x, z)) continue;
    const sp = 10 + 22 * k;
    launchMob(m, dx / l * sp, Math.max(6, dy / l * sp + 9 * k + 4), dz / l * sp);
  }
  if (!opt.noPlayer) {
    const dx = P.x - x, dy = P.y + 0.9 - y, dz = P.z - z, d = Math.hypot(dx, dy, dz), reachP = r * 2.6;
    if (d < reachP) { const k = 1 - d / reachP, l = d || 1, sp = 26 * k * (opt.pk || 1); pushPlayer(dx / l * sp, dy / l * sp + 6 * k, dz / l * sp, 1.5); if (typeof hurtPlayer === 'function' && k > 0.35) hurtPlayer(Math.round((k - 0.35) * 16 * (opt.pk || 1)), undefined, undefined, 'Pego pela explosão'); }
  }
  const eyeD = Math.hypot(P.x - x, P.y + EYE - y, P.z - z);
  WPN.shake = Math.min(1.6, WPN.shake + Math.max(0, 1.3 - eyeD / 30));
  if (typeof storm !== 'undefined') storm.flash = Math.max(storm.flash, Math.max(0, 0.6 - eyeD / 70) * (r / 3));
  for (let i = 0; i < 34; i++) {                                                     // bola de fogo: cubos aditivos que sobem e crescem
    const a = Math.random() * 6.283, e = Math.random() * 2 - 1, s = wRand(2, 7) * r / 3, c = Math.sqrt(1 - e * e);
    wPart(x, y, z, Math.cos(a) * c * s, e * s + 1.5, Math.sin(a) * c * s, wRand(0.35, 0.8), wRand(0.35, 0.7) * r / 3, [wRand(3.4, 5), wRand(1.1, 2), wRand(0.15, 0.4)], true, -1.5, 2.2);
  }
  wSmoke(x, y, z, 0.5, 18);
  wFlash(x, y + 0.5, z, 0.35, 5 * r / 3);
  if (r >= 2.5 && !opt.noFire) spawnFire(x, y, z, { life: 2.6, r: r * 0.7, quiet: true });   // chão em chamas por um instante
  if (typeof spawnSpark === 'function') spawnSpark(x, y, z, 30);
  wBoom(eyeD, r > 3);
  return broken;
}

/* ---------- disparo ---------- */
// chamado a cada quadro com o botão apertado e a arma na mão; d = direção da mira (unitária)
function weaponFire(id, d) {
  if (GUNS[id]) return fireGun(id, d);
  if (THROWN[id]) return throwItem(id, d);
  if (id === FLASHLIGHT) { if (!WPN.trig) { WPN.trig = true; weaponLightToggle(); } return false; }
  const w = WEAPONS[id]; if (!w || WPN.cool > 0) return false;
  if (w.k === 'hook' && WPN.hook) return false;                                     // já preso: segurar = continuar puxando
  WPN.cool = w.cd;
  const ox = P.x, oy = P.y + EYE, oz = P.z;
  if (w.k === 'rocket') {
    addProj('rocket', ox, oy, oz, d, 34); WPN.kick = 1; P.pitch = Math.min(1.55, P.pitch + 0.05);
    pushPlayer(-d[0] * 3, -d[1] * 3, -d[2] * 3, 0);
    wTone(220, 60, 0.3, 0.35, 'sawtooth'); puff(600, 0.35, 0.5, 0.6);
  } else if (w.k === 'chicken') {
    const s = 0.06, dd = [d[0] + wRand(-s, s), d[1] + wRand(-s, s) + 0.04, d[2] + wRand(-s, s)], l = Math.hypot(dd[0], dd[1], dd[2]);
    addProj('chicken', ox, oy - 0.1, oz, [dd[0] / l, dd[1] / l, dd[2] / l], 26); WPN.kick = 0.35; wCluck();
  } else if (w.k === 'hook') {
    addProj('hook', ox, oy, oz, d, 75); WPN.kick = 0.4; wTone(300, 1200, 0.15, 0.15, 'sawtooth');
  } else if (w.k === 'thunder') {
    thunderStrike(d); WPN.kick = 1;
  } else if (w.k === 'hole') {
    addProj('orb', ox, oy, oz, d, 13); WPN.kick = 0.8; wTone(90, 600, 0.6, 0.3, 'sine');
  }
  return true;
}
function addProj(k, x, y, z, d, sp) {
  if (WPN.proj.length >= W_PROJ_MAX) WPN.proj.shift();
  const p = { k, x, y, z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp, t: 0, trail: 0, spin: wRand(-12, 12), yaw: Math.random() * 6.28 };
  WPN.proj.push(p);
  if (stepProj(p, 0.55 / sp)) WPN.proj.splice(WPN.proj.indexOf(p), 1);            // sai da frente do rosto (já colidindo: parede colada explode ali)
  return p;
}
// avança o projétil em passos de até 0,2 m; devolve true quando ele acaba (acertou ou expirou)
function stepProj(p, dt) {
  const c = PROJ[p.k];
  p.t += dt; p.vy -= c.g * dt; p.yaw += p.spin * dt;
  const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy, p.vz) * dt / 0.2));
  for (let i = 0; i < n; i++) {
    const px = p.x, py = p.y, pz = p.z;
    p.x += p.vx * dt / n; p.y += p.vy * dt / n; p.z += p.vz * dt / n;
    const m = wMobAt(p.x, p.y, p.z, c.pad);
    if (c.bounce && (m || wHitsBlock(p.x, p.y, p.z))) {                              // granada: quica (eixo a eixo) e perde embalo
      const hx = wHitsBlock(p.x, py, pz), hy = wHitsBlock(px, p.y, pz), hz = wHitsBlock(px, py, p.z);
      if (hx || m) p.vx *= -0.4; if (hy) { p.vy *= -0.38; p.vx *= 0.7; p.vz *= 0.7; } if (hz || m) p.vz *= -0.4;
      if (!hx && !hy && !hz && !m) { p.vx *= -0.4; p.vy *= -0.4; p.vz *= -0.4; }
      p.x = px; p.y = py; p.z = pz; p.spin *= 0.6;
      if (Math.hypot(p.vx, p.vy, p.vz) > 2) puff(2600, 0.05, 0.35, 2);
      break;
    }
    if (m) { projHit(p, m, px, py, pz); return true; }
    if (wHitsBlock(p.x, p.y, p.z)) { p.cell = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]; projHit(p, null, px, py, pz); return true; }
  }
  if (p.t > c.life) { projHit(p, null, p.x, p.y, p.z, true); return true; }
  p.trail -= dt;
  if (p.trail <= 0) {
    if (p.k === 'rocket') {
      p.trail = 0.025; wSmoke(p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.z - p.vz * 0.02, 0.15, 1);
      wPart(p.x, p.y, p.z, wRand(-0.5, 0.5) - p.vx * 0.05, wRand(-0.5, 0.5) - p.vy * 0.05, wRand(-0.5, 0.5) - p.vz * 0.05, 0.16, 0.12, [4, 1.5, 0.25], true, 0, -0.8);
    } else if (p.k === 'orb') {
      p.trail = 0.02; wPart(p.x + wRand(-0.3, 0.3), p.y + wRand(-0.3, 0.3), p.z + wRand(-0.3, 0.3), 0, 0, 0, 0.4, 0.12, [2.6, 0.9, 5], true, 0, -0.9);
    }
  }
  return false;
}
// (px, py, pz) = último ponto livre antes do impacto; expired = acabou o tempo no ar
function projHit(p, m, px, py, pz, expired) {
  if (p.k === 'grenade') { explode(px, py, pz, 2.6, 14); return; }
  if (p.k === 'molotov') { spawnFire(px, py, pz); return; }
  if (p.k === 'rocket') explode(px, py, pz, 3.2, 12);
  else if (p.k === 'orb') spawnHole(px, py, pz);
  else if (p.k === 'chicken') {
    if (m) { const l = Math.hypot(p.vx, p.vz) || 1; if (!attackMob(m, 2, px - p.vx / l, pz - p.vz / l)) launchMob(m, p.vx * 0.45, 7, p.vz * 0.45); }
    feathers(px, py, pz, expired ? 3 : 7);
    if (mobs.length < W_MOB_CAP) {                                                  // a galinha sobrevive (atordoada) e vira bicho de verdade
      const h = spawnMob('chicken', px, py - 0.3, pz);
      if (h) launchMob(h, -p.vx * 0.12 + wRand(-1.5, 1.5), wRand(3, 5), -p.vz * 0.12 + wRand(-1.5, 1.5));
    }
  } else if (p.k === 'hook' && !expired) {
    WPN.hook = m ? { mob: m } : { x: px, y: py, z: pz, cell: p.cell };
    puff(2600, 0.08, 0.5, 2); wTone(900, 500, 0.06, 0.15, 'square');
  }
}

/* ---------- gancho ---------- */
function stepHook(dt) {
  const h = WPN.hook; if (!h) return;
  if (!(held === 0 && selItem() === 142)) { WPN.hook = null; return; }              // soltou o botão ou trocou de item: solta (o embalo continua)
  if (h.mob) {                                                                      // fisgou um animal: ele vem voando até você
    const m = h.mob; if (mobs.indexOf(m) < 0) { WPN.hook = null; return; }
    const dx = P.x - m.x, dy = P.y + 1 - m.y, dz = P.z - m.z, d = Math.hypot(dx, dy, dz) || 1;
    if (d < 1.6) { WPN.hook = null; launchMob(m, -dx * 2, 6, -dz * 2); return; }
    if (!m.fly) launchMob(m, 0, 3, 0);
    const k = Math.min(1, dt * 6); m.vx += (dx / d * 24 - m.vx) * k; m.vy += (dy / d * 24 + 4 - m.vy) * k; m.vz += (dz / d * 24 - m.vz) * k;
    return;
  }
  if (h.cell && !wHitsBlock(h.cell[0] + 0.5, h.cell[1] + 0.5, h.cell[2] + 0.5)) { WPN.hook = null; return; }   // o bloco sumiu
  const dx = h.x - P.x, dy = h.y - (P.y + 1), dz = h.z - P.z, d = Math.hypot(dx, dy, dz) || 1;
  if (d > 1.3) {
    const sp = Math.min(32, 10 + d * 1.5), k = Math.min(1, dt * 7);
    P.vx += (dx / d * sp - P.vx) * k; P.vy += (dy / d * sp - P.vy) * k; P.vz += (dz / d * sp - P.vz) * k;
    P.launch = Math.max(P.launch || 0, 0.6); P.ground = false;
  } else { P.vx *= 0.8; P.vz *= 0.8; P.vy = Math.max(P.vy, 0.45); }                  // chegou: fica pendurado
}

/* ---------- martelo do trovão ---------- */
function groundY(x, z, y0) {
  for (let y = Math.min(Math.floor(y0), H - 1); y > 0; y--) { const b = getBlock(Math.floor(x), y, Math.floor(z)); if (b === -1) return y0; if (wHitsBlock(x, y, z)) return y + 1; }
  return y0;
}
function wBolt(x, y, z, small) {
  if (typeof storm === 'undefined' || typeof makeBolt !== 'function') return;
  const top = y + (small ? 40 : 70), main = makeBolt(x + wRand(-8, 8), top, z + wRand(-8, 8), x, y, z, small ? 10 : 16, small ? 3 : 5), br = [];
  for (let k = 0; k < (small ? 1 : 3); k++) {
    const p0 = main[2 + Math.floor(Math.random() * (main.length - 4))], a = Math.random() * 6.283, bl = 4 + Math.random() * 8;
    br.push(makeBolt(p0[0], p0[1], p0[2], p0[0] + Math.cos(a) * bl, p0[1] - bl, p0[2] + Math.sin(a) * bl, 5, 2));
  }
  storm.bolts.push({ t: 0, on: true, pts: [main, ...br], d: Math.hypot(x - P.x, z - P.z), power: small ? 0.5 : 0.9, extra: !small });
}
function thunderStrike(d) {
  const ox = P.x, oy = P.y + EYE, oz = P.z, hit = raycast(ox, oy, oz, d[0], d[1], d[2], 90), mh = pickMob(ox, oy, oz, d[0], d[1], d[2], 90);
  let x, y, z;
  if (mh && (!hit || mh.t < hit.t)) { x = mh.m.x; y = mh.m.y; z = mh.m.z; }
  else if (hit) { x = hit.hx; y = hit.hy; z = hit.hz; }
  else { x = ox + d[0] * 60; z = oz + d[2] * 60; y = groundY(x, z, oy + d[1] * 60); }
  wBolt(x, y, z, false);
  explode(x, y, z, 2.2, 10, { pk: 0.7 });
  if (typeof thunder === 'function') thunder(Math.hypot(x - P.x, z - P.z));
  const near = mobs.filter((m) => Math.hypot(m.x - x, m.z - z) < 14).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 5);
  for (const m of near) { wBolt(m.x, m.y + 0.5, m.z, true); if (!attackMob(m, 3, x, z)) launchMob(m, wRand(-3, 3), wRand(20, 28), wRand(-3, 3)); }
}

/* ---------- buraco negro ---------- */
function spawnHole(x, y, z) { WPN.holes.push({ x, y, z, t: 0, life: 6, r: 0.9, eatT: 0, ate: [] }); wTone(70, 30, 3, 0.5, 'sine'); }
function stepHole(h, dt) {
  h.t += dt; h.r = Math.min(3.8, 0.9 + h.t * 0.75);
  h.eatT -= dt;
  if (h.eatT <= 0) {                                                                // devora em rajadas (menos remalhas por segundo)
    h.eatT = 0.14;
    let n = 0;
    for (let tries = 0; tries < 60 && n < 9; tries++) {
      const a = Math.random() * 6.283, e = Math.random() * 2 - 1, rr = h.r * Math.cbrt(Math.random()), c = Math.sqrt(1 - e * e);
      const bx = Math.floor(h.x + Math.cos(a) * c * rr), by = Math.floor(h.y + e * rr), bz = Math.floor(h.z + Math.sin(a) * c * rr);
      const b = blastBlock(bx, by, bz, false);
      if (b) { n++; if (typeof spawnDebris === 'function') { spawnDebris(bx, by, bz, b, 3); flingDebris(3, h.x, h.y, h.z, -9); } }
    }
  }
  for (const m of mobs.slice()) {                                                   // suga os animais em espiral
    const t = MOB_TYPES[m.type], dx = h.x - m.x, dy = h.y - (m.y + t.h / 2), dz = h.z - m.z, d = Math.hypot(dx, dy, dz) || 1;
    if (d > 18) continue;
    if (d < 0.9) { mobs.splice(mobs.indexOf(m), 1); h.ate.push(t.drop[0]); wTone(500, 50, 0.35, 0.25, 'triangle'); continue; }   // espaguetificado
    if (!m.fly) launchMob(m, 0, 2, 0);
    const a = 60 / (d + 1.5), dr = Math.pow(0.35, dt);
    m.vx = (m.vx + (dx / d * a - dz / d * a * 0.35) * dt) * dr;
    m.vy = (m.vy + (dy / d * a + 20) * dt) * dr;
    m.vz = (m.vz + (dz / d * a + dx / d * a * 0.35) * dt) * dr;
  }
  const pdx = h.x - P.x, pdy = h.y - (P.y + 0.9), pdz = h.z - P.z, pd = Math.hypot(pdx, pdy, pdz) || 1;
  if (pd < 15 && pd > 1.5) { const a = 34 * (1 - pd / 15) * dt; P.vx += pdx / pd * a; P.vy += pdy / pd * a; P.vz += pdz / pd * a; }   // puxa você também (correndo dá para escapar)
  for (let i = 0; i < 5; i++) {                                                     // disco de acreção: faíscas caindo em espiral
    const a = Math.random() * 6.283, rr = h.r * wRand(1.8, 3.2), px = h.x + Math.cos(a) * rr, pz = h.z + Math.sin(a) * rr, py = h.y + wRand(-0.4, 0.4) * h.r;
    const sp = rr * 1.6, life = wRand(0.35, 0.6);
    wPart(px, py, pz, -Math.sin(a) * sp + (h.x - px) / life * 0.6, (h.y - py) / life * 0.6, Math.cos(a) * sp + (h.z - pz) / life * 0.6, life, wRand(0.06, 0.12),
      Math.random() < 0.5 ? [2.8, 1.0, 5.5] : [6, 2.6, 0.8], true, 0, -0.7);
  }
  if (h.t < h.life) return false;
  explode(h.x, h.y, h.z, 3.0, 14, { pk: 1.3 });                                     // colapso
  if (typeof storm !== 'undefined') storm.flash = Math.max(storm.flash, 0.8);
  if (!creative) for (const id of h.ate) spawnDrop(id, 1, h.x, h.y, h.z);          // o que ele comeu volta (em pedaços)
  return true;
}

/* ---------- atualização ---------- */
function updateWeapons(dt) {
  WPN.cool -= Math.min(dt, 0.1);
  dt = Math.min(dt, 0.05); WPN.kick = Math.max(0, WPN.kick - dt * 5); WPN.shake *= Math.exp(-dt * 5);
  for (let i = WPN.proj.length - 1; i >= 0; i--) if (stepProj(WPN.proj[i], dt)) WPN.proj.splice(i, 1);
  for (let i = WPN.holes.length - 1; i >= 0; i--) if (stepHole(WPN.holes[i], dt)) WPN.holes.splice(i, 1);
  stepHook(dt);
  if (held !== 0) WPN.trig = false;                                                  // semiautomática: um tiro por clique
  WPN.bloom = Math.max(0, WPN.bloom - dt * 0.12);
  if (WPN.reload > 0) {                                                              // recarga: termina e enche o pente com a munição da mochila
    if (selItem() !== WPN.reloadId) WPN.reload = 0;
    else if ((WPN.reload -= dt) <= 0) finishReload();
  }
  for (let i = WPN.fires.length - 1; i >= 0; i--) if (stepFire(WPN.fires[i], dt)) WPN.fires.splice(i, 1);
  for (const m of mobs.slice()) if (m.burn > 0) burnMob(m, dt);
  for (let i = WPN.flashes.length - 1; i >= 0; i--) if ((WPN.flashes[i].t += dt) > WPN.flashes[i].life) WPN.flashes.splice(i, 1);
  for (let i = WPN.tracers.length - 1; i >= 0; i--) if ((WPN.tracers[i].t += dt) > WPN.tracers[i].life) WPN.tracers.splice(i, 1);
  const ps = WPN.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.t += dt;
    if (p.t >= p.life) { ps.splice(i, 1); continue; }
    const dr = p.add ? Math.pow(0.25, dt) : Math.pow(0.6, dt);
    p.vy -= p.gr * dt; p.vx *= dr; p.vy *= dr; p.vz *= dr;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
}
// tremor da câmera (explosões): deslocamento do olho
function weaponShake() { const s = WPN.shake * 0.16; return s > 0.003 ? [(Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s] : null; }

/* ---------- renderização: projéteis como caixas (programa dos animais) ---------- */
const wBuf = new Float32Array(216 * 1400), _wc = new Float32Array(24), _wFake = { type: 'chicken', x: 0, y: 0, z: 0, yaw: 0, moving: true, leg: 0, hurtT: 0 };
let wVAO = null, wVBO = null, wWhite = null;
const W_COL = { olive: lin([86, 100, 60]), red: lin([210, 40, 30]), dark: lin([34, 34, 40]), steel: lin([170, 174, 186]), core: lin([12, 4, 22]), gren: lin([60, 76, 40]), glass: lin([60, 140, 74]) };
function wBasis(vx, vy, vz) {
  const l = Math.hypot(vx, vy, vz) || 1, f = [vx / l, vy / l, vz / l];
  let r = [f[2], 0, -f[0]]; const rl = Math.hypot(r[0], r[2]);
  r = rl < 1e-4 ? [1, 0, 0] : [r[0] / rl, 0, r[2] / rl];
  return [f, r, [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]];
}
// caixa orientada: centro (cx, cy, cz) + o * f; meias-medidas ao longo de f, r, u
function wBox(n, B, cx, cy, cz, o, hf, hr, hu, col, ex, ey, ez) {
  if (n + 216 > wBuf.length) return n;
  const [f, r, u] = B; cx += f[0] * o; cy += f[1] * o; cz += f[2] * o;
  for (let i = 0; i < 8; i++) {
    const a = (i & 1) ? hr : -hr, b = (i & 2) ? hu : -hu, c = (i & 4) ? hf : -hf;
    _wc[i * 3] = cx + r[0] * a + u[0] * b + f[0] * c - ex; _wc[i * 3 + 1] = cy + r[1] * a + u[1] * b + f[1] * c - ey; _wc[i * 3 + 2] = cz + r[2] * a + u[2] * b + f[2] * c - ez;
  }
  for (let fi = 0; fi < 6; fi++) {
    const sh = BOX_FACES[fi][0], fc = BOX_FACES[fi][1];
    for (let q = 0; q < 6; q++) { const ci = fc[QUAD[q]] * 3; wBuf[n++] = _wc[ci]; wBuf[n++] = _wc[ci + 1]; wBuf[n++] = _wc[ci + 2]; wBuf[n++] = col[0] * sh; wBuf[n++] = col[1] * sh; wBuf[n++] = col[2] * sh; }
  }
  return n;
}
function drawWeapons(VP, ex, ey, ez, light, fogC, fogNear, fogFar, seed) {
  const hk = WPN.hook && !WPN.hook.mob ? WPN.hook : null;
  if (!WPN.proj.length && !hk) return;
  if (!progMob) initMobGL();
  if (!wVAO) {
    wVAO = gl.createVertexArray(); gl.bindVertexArray(wVAO);
    wVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, wVBO); gl.bufferData(gl.ARRAY_BUFFER, wBuf.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
  }
  let n = 0;
  for (const p of WPN.proj) {
    if (p.k === 'chicken') {
      if (n + 2000 > wBuf.length) break;
      _wFake.x = p.x; _wFake.y = p.y - 0.35; _wFake.z = p.z; _wFake.yaw = p.yaw; _wFake.leg = p.t * 30; n = mobVerts(_wFake, wBuf, n, ex, ey, ez);
    } else if (p.k === 'rocket') {
      const B = wBasis(p.vx, p.vy, p.vz);
      n = wBox(n, B, p.x, p.y, p.z, 0, 0.32, 0.075, 0.075, W_COL.olive, ex, ey, ez);
      n = wBox(n, B, p.x, p.y, p.z, 0.38, 0.07, 0.055, 0.055, W_COL.red, ex, ey, ez);
      n = wBox(n, B, p.x, p.y, p.z, -0.26, 0.07, 0.16, 0.018, W_COL.dark, ex, ey, ez);
      n = wBox(n, B, p.x, p.y, p.z, -0.26, 0.07, 0.018, 0.16, W_COL.dark, ex, ey, ez);
    } else if (p.k === 'hook') {
      const B = wBasis(p.vx, p.vy, p.vz);
      n = wBox(n, B, p.x, p.y, p.z, 0, 0.14, 0.05, 0.05, W_COL.steel, ex, ey, ez); n = wBox(n, B, p.x, p.y, p.z, 0.1, 0.03, 0.15, 0.03, W_COL.steel, ex, ey, ez);
    } else if (p.k === 'orb') {
      const B = wBasis(Math.cos(p.t * 5), 0.4, Math.sin(p.t * 5));
      n = wBox(n, B, p.x, p.y, p.z, 0, 0.2, 0.2, 0.2, W_COL.core, ex, ey, ez);
    } else if (p.k === 'grenade' || p.k === 'molotov') {                         // girando no ar
      const B = wBasis(Math.cos(p.yaw), Math.sin(p.yaw * 1.3), Math.sin(p.yaw));
      if (p.k === 'grenade') { n = wBox(n, B, p.x, p.y, p.z, 0, 0.04, 0.033, 0.033, W_COL.gren, ex, ey, ez); n = wBox(n, B, p.x, p.y, p.z, 0.045, 0.012, 0.015, 0.015, W_COL.steel, ex, ey, ez); }
      else { n = wBox(n, B, p.x, p.y, p.z, 0, 0.065, 0.035, 0.035, W_COL.glass, ex, ey, ez); n = wBox(n, B, p.x, p.y, p.z, 0.09, 0.03, 0.015, 0.015, W_COL.glass, ex, ey, ez); }
    }
  }
  if (hk) {
    const B = wBasis(hk.x - P.x, hk.y - P.y - 1, hk.z - P.z);
    n = wBox(n, B, hk.x, hk.y, hk.z, 0, 0.14, 0.05, 0.05, W_COL.steel, ex, ey, ez); n = wBox(n, B, hk.x, hk.y, hk.z, 0.1, 0.03, 0.15, 0.03, W_COL.steel, ex, ey, ez);
  }
  if (!n) return;
  gl.useProgram(progMob);
  gl.uniformMatrix4fv(UM.uVP, false, VP);
  gl.uniform3f(UM.uLight, light[0], light[1], light[2]); gl.uniform3f(UM.uFogC, fogC[0], fogC[1], fogC[2]);
  gl.uniform2f(UM.uFogR, fogNear, fogFar); gl.uniform1f(UM.uSeed, seed);
  gl.bindVertexArray(wVAO); gl.bindBuffer(gl.ARRAY_BUFFER, wVBO);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, wBuf, 0, n);
  gl.disable(gl.CULL_FACE);
  gl.drawArrays(gl.TRIANGLES, 0, n / 6);
  gl.bindVertexArray(null);
}

/* ---------- renderização: fogo, penas, corda e buracos negros (cubos do drops3d com textura branca) ---------- */
function drawWeaponFx(VP, ex, ey, ez) {
  const hk = WPN.hook, id = typeof selItem === 'function' ? selItem() : 0, arc = WPN.adsHeld && locked && THROWN[id];
  if (!WPN.parts.length && !WPN.holes.length && !hk && !WPN.tracers.length && !arc) return;
  miniBegin(VP);
  if (!wWhite) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); wWhite = glTex(c, 3); }
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false);
  gl.uniform1f(UMN.uFlat, 1); gl.uniform4f(UMN.uUV, 0, 0, 1, 1);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, wWhite); gl.uniform1i(UMN.uAtlas, 3);
  gl.bindVertexArray(miniCube.vao);
  const cube = (x, y, z, s, ang, r, g, b, a) => {
    gl.uniform3f(UMN.uPos, x - ex, y - ey, z - ez); gl.uniform1f(UMN.uScl, s); gl.uniform1f(UMN.uAng, ang);
    gl.uniform3f(UMN.uTint, r, g, b); gl.uniform1f(UMN.uAlpha, a); gl.drawArrays(gl.TRIANGLES, 0, miniCube.n);
  };
  // 1) mistura normal: miolo preto dos buracos negros, corda do gancho, penas
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  for (const h of WPN.holes) { const core = 0.45 + h.r * 0.22; for (let k = 0; k < 4; k++) cube(h.x, h.y, h.z, core * (1 - k * 0.07), h.t * 2.3 + k * 0.39, 0, 0, 0, 1); }
  if (hk) {
    const tp = hk.mob ? [hk.mob.x, hk.mob.y + MOB_TYPES[hk.mob.type].h * 0.6, hk.mob.z] : [hk.x, hk.y, hk.z];
    const fp = (OPT.cam || 0) ? [P.x, P.y + 1.3, P.z] : [P.x + cam.r[0] * 0.28 + cam.f[0] * 0.5 - cam.u[0] * 0.22, P.y + EYE + cam.f[1] * 0.5 - cam.u[1] * 0.22, P.z + cam.r[2] * 0.28 + cam.f[2] * 0.5 - cam.u[2] * 0.22];
    const len = Math.hypot(tp[0] - fp[0], tp[1] - fp[1], tp[2] - fp[2]), segs = Math.min(400, Math.ceil(len / 0.1));
    for (let i = 0; i <= segs; i++) { const t = i / segs; cube(fp[0] + (tp[0] - fp[0]) * t, fp[1] + (tp[1] - fp[1]) * t, fp[2] + (tp[2] - fp[2]) * t, 0.045, 0, 0.32, 0.22, 0.12, 1); }
  }
  for (const p of WPN.parts) if (!p.add) { const k = p.t / p.life; cube(p.x, p.y, p.z, p.sz, p.t * 5, p.c[0], p.c[1], p.c[2], 1 - k * k); }
  // 2) aditivo (HDR): disco dos buracos negros e fogo
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  for (const h of WPN.holes) {
    const core = 0.45 + h.r * 0.22, rr = core * 1.25, fade = Math.min(1, h.t * 2) * Math.min(1, (h.life - h.t) * 3 + 0.3);
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * 6.283 + h.t * 3.2, w = Math.sin(i * 1.7 + h.t * 4) * 0.08 * core;
      cube(h.x + Math.cos(a) * rr, h.y + w, h.z + Math.sin(a) * rr, core * 0.22, -a, 5.5, 2.4, 0.9, 0.8 * fade);
      cube(h.x + Math.cos(a + 0.1) * rr * 1.35, h.y - w, h.z + Math.sin(a + 0.1) * rr * 1.35, core * 0.14, -a, 2.4, 0.9, 5, 0.6 * fade);
    }
    cube(h.x, h.y, h.z, core * 2.6, h.t, 0.5, 0.18, 0.9, 0.12 * fade);
  }
  for (const tr of WPN.tracers) {                                                 // traçantes: risco quente da boca do cano até o impacto
    const [a, b] = [tr.a, tr.b], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.min(160, Math.ceil(len / 0.35)), fade = 1 - tr.t / tr.life;
    const s0 = Math.min(1, tr.t / tr.life * 1.6);                                  // o risco anda para a frente
    for (let i = Math.floor(s0 * n * 0.6); i <= n; i++) { const t = i / n; cube(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.018, 0, 7, 5, 2.2, 0.75 * fade); }
  }
  if (arc) {                                                                       // trajetória prevista do arremesso (mesma física do projétil)
    const d0 = throwDir([-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)]);
    let x = P.x, y = P.y + EYE - 0.1, z = P.z, vx = d0[0] * THROW_SPEED, vy = d0[1] * THROW_SPEED, vz = d0[2] * THROW_SPEED;
    for (let i = 0; i < 90; i++) {
      const st = 0.025; vy -= 20 * st; x += vx * st; y += vy * st; z += vz * st;
      if (wHitsBlock(x, y, z)) { cube(x, y + 0.05, z, 0.22, gameTime * 2, 6, 1.6, 0.6, 0.9); break; }
      if (i > 3 && i % 2 === 0) cube(x, y, z, 0.045, 0, 4, 4, 4, 0.7);
    }
  }
  for (const p of WPN.parts) if (p.add) { const k = p.t / p.life; cube(p.x, p.y, p.z, Math.max(0.01, p.sz * (1 + p.grow * k)), p.t * 3, p.c[0], p.c[1], p.c[2], 1 - k); }
  gl.uniform3f(UMN.uTint, 1, 1, 1); gl.uniform1f(UMN.uScl, 1); gl.uniform1f(UMN.uAng, 0); gl.uniform1f(UMN.uAlpha, 1); gl.uniform1f(UMN.uFlat, 0);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}

/* ---------- modelos 3D das armas em tamanho real (metros) para a mão: primeira e terceira pessoa ----------
   Origem = empunhadura (onde a mão segura), -z = para onde o cano aponta, +y = cima, +x = direita.
   Cada caixa: [cx, cy, cz, sx, sy, sz, cor] (centro e medidas). As cores vêm de uma paleta numa textura pequena (unidade 10). */
const GUN_PAL = ['#4c5a32', '#323c20', '#1e1e24', '#c8281e', '#9aa0ac', '#c8ccd6', '#7a5230', '#e0b030', '#f2f2ec', '#f0aa28', '#9a5cff', '#2a2236', '#a8865a', '#5ac8ff', '#6a6e78', '#e6c84a', '#3c8a4a', '#e8d8b0', '#ff8a20', '#34343c', '#fff2a8'];
const [OLV, OLD, BLK_, RED, STL, STL2, WOOD, GOLD, WHT, YEL, PUR, DPU, ROPE, BLU, GRY, CORN, GLS, PANO, FIRE, GUNM, LENS] = GUN_PAL.map((_, i) => i);
const GUN_MODELS = {
  140: { hold: [0.22, -0.31, -0.46], boxes: [                                       // bazuca (~1,2 m), vai no ombro
    [0, 0.13, -0.15, 0.09, 0.09, 1.1, OLV], [0, 0.13, -0.66, 0.105, 0.105, 0.08, OLD], [0, 0.13, 0.07, 0.1, 0.1, 0.05, OLD], [0, 0.13, 0.38, 0.125, 0.125, 0.06, BLK_],
    [0, 0.13, -0.75, 0.06, 0.06, 0.1, RED], [0, 0.13, -0.82, 0.035, 0.035, 0.05, RED],
    [0, 0.03, 0, 0.035, 0.12, 0.05, BLK_], [0, 0.05, -0.065, 0.01, 0.05, 0.04, BLK_], [0, 0.05, -0.3, 0.035, 0.1, 0.045, BLK_],
    [-0.065, 0.2, -0.25, 0.02, 0.07, 0.03, BLK_], [-0.065, 0.24, -0.25, 0.03, 0.02, 0.07, BLK_]] },
  141: { hold: [0.2, -0.27, -0.44], boxes: [                                      // metralhadora de galinhas (~0,9 m) com funil de milho
    [0, 0.08, -0.15, 0.08, 0.11, 0.5, GRY], [0, 0.1, -0.5, 0.05, 0.05, 0.25, STL], [0, 0.1, -0.63, 0.085, 0.085, 0.04, BLK_], [0, 0.06, 0.22, 0.06, 0.1, 0.26, BLK_],
    [0, -0.03, 0, 0.035, 0.12, 0.05, BLK_], [0.05, 0.16, -0.1, 0.06, 0.08, 0.1, CORN], [0.05, 0.205, -0.1, 0.07, 0.015, 0.11, YEL],
    [0, 0.11, -0.69, 0.07, 0.08, 0.07, WHT], [0, 0.165, -0.69, 0.02, 0.03, 0.04, RED], [0, 0.1, -0.74, 0.03, 0.02, 0.03, YEL],
    [0.036, 0.125, -0.7, 0.005, 0.012, 0.012, BLK_], [-0.036, 0.125, -0.7, 0.005, 0.012, 0.012, BLK_]] },
  142: { hold: [0.22, -0.22, -0.42], boxes: [                                     // lançador de gancho (~0,45 m) com carretel de corda
    [0, 0.07, -0.1, 0.06, 0.08, 0.3, STL], [0, -0.02, 0, 0.035, 0.11, 0.05, BLK_], [0.065, 0.07, -0.04, 0.05, 0.1, 0.1, ROPE], [0.065, 0.07, -0.04, 0.055, 0.03, 0.03, BLK_],
    [0, 0.07, -0.28, 0.04, 0.04, 0.06, STL2], [0, 0.12, -0.33, 0.015, 0.07, 0.015, STL2], [0.045, 0.045, -0.33, 0.06, 0.015, 0.015, STL2], [-0.045, 0.045, -0.33, 0.06, 0.015, 0.015, STL2]] },
  143: { hold: [0.34, -0.5, -0.62], tilt: -0.25, oneHand: true, boxes: [                         // martelo do trovão: cabo de 0,45 m, cabeça de 30 cm
    [0, 0.1, 0, 0.04, 0.44, 0.04, WOOD], [0, -0.135, 0, 0.055, 0.04, 0.055, GOLD], [0, 0.4, 0, 0.18, 0.18, 0.3, STL], [0, 0.4, 0.1, 0.19, 0.19, 0.035, GOLD], [0, 0.4, -0.1, 0.19, 0.19, 0.035, GOLD],
    [0.092, 0.4, 0, 0.006, 0.07, 0.07, BLU], [-0.092, 0.4, 0, 0.006, 0.07, 0.07, BLU]] },
  144: { hold: [0.22, -0.3, -0.46], boxes: [                                      // canhão de buraco negro (~0,95 m) com bobinas e orbe
    [0, 0.1, -0.15, 0.11, 0.13, 0.55, DPU], [0, 0.1, -0.05, 0.125, 0.145, 0.03, PUR], [0, 0.1, -0.2, 0.125, 0.145, 0.03, PUR], [0, 0.1, -0.35, 0.125, 0.145, 0.03, PUR],
    [0, 0.1, -0.46, 0.15, 0.15, 0.06, BLK_], [0, 0.1, -0.53, 0.1, 0.1, 0.1, PUR], [0, 0.1, -0.585, 0.05, 0.05, 0.015, BLK_],
    [0, 0.07, 0.22, 0.07, 0.11, 0.24, BLK_], [0, -0.03, 0, 0.035, 0.12, 0.05, BLK_], [0, 0.18, -0.15, 0.04, 0.03, 0.3, BLK_]] }
};
// armas normais: ads = posição da mão mirando (alça e massa de mira no centro da tela)
Object.assign(GUN_MODELS, {
  145: { hold: [0.17, -0.21, -0.38], ads: [0, -0.112, -0.4], boxes: [                // pistola (~20 cm)
    [0, 0.085, -0.06, 0.03, 0.035, 0.2, BLK_], [0, 0.058, -0.05, 0.028, 0.022, 0.17, GUNM], [0, 0.0, 0.012, 0.03, 0.11, 0.045, BLK_], [0, 0.034, -0.045, 0.006, 0.03, 0.035, BLK_],
    [0, 0.107, -0.152, 0.005, 0.01, 0.008, WHT], [0.007, 0.107, 0.03, 0.006, 0.01, 0.008, BLK_], [-0.007, 0.107, 0.03, 0.006, 0.01, 0.008, BLK_], [0, 0.085, -0.162, 0.016, 0.016, 0.004, GUNM]] },
  146: { hold: [0.18, -0.25, -0.42], ads: [0, -0.148, -0.42], boxes: [                 // fuzil automático (~90 cm), madeira e aço
    [0, 0.07, -0.1, 0.06, 0.08, 0.36, BLK_], [0, 0.07, -0.38, 0.065, 0.07, 0.22, WOOD], [0, 0.075, -0.57, 0.025, 0.025, 0.18, BLK_], [0, 0.075, -0.67, 0.035, 0.035, 0.04, BLK_],
    [0, 0.05, 0.25, 0.05, 0.09, 0.26, WOOD], [0, -0.05, -0.14, 0.035, 0.16, 0.07, BLK_], [0, -0.03, 0.0, 0.035, 0.11, 0.05, BLK_], [0, 0.118, -0.1, 0.03, 0.012, 0.22, BLK_],
    [0, 0.13, -0.47, 0.005, 0.04, 0.01, BLK_], [0.009, 0.135, 0.0, 0.006, 0.02, 0.01, BLK_], [-0.009, 0.135, 0.0, 0.006, 0.02, 0.01, BLK_]] },
  147: { hold: [0.2, -0.26, -0.44], ads: [0, -0.15, -0.24], scope: true, boxes: [    // sniper (~1,25 m) com luneta e bipé
    [0, 0.06, -0.1, 0.055, 0.07, 0.3, OLD], [0, 0.07, -0.6, 0.03, 0.03, 0.7, BLK_], [0, 0.07, -0.97, 0.045, 0.04, 0.06, BLK_], [0, 0.04, 0.28, 0.05, 0.12, 0.36, OLD],
    [0, 0.1, 0.22, 0.04, 0.03, 0.16, OLV], [0, -0.03, 0.0, 0.035, 0.11, 0.05, BLK_], [0, -0.02, -0.12, 0.035, 0.07, 0.08, BLK_],
    [0, 0.15, -0.08, 0.045, 0.045, 0.36, BLK_], [0, 0.15, -0.27, 0.062, 0.062, 0.05, BLK_], [0, 0.15, 0.1, 0.055, 0.055, 0.03, BLK_], [0, 0.15, -0.296, 0.05, 0.05, 0.004, BLU],
    [0, 0.11, -0.16, 0.02, 0.04, 0.02, BLK_], [0, 0.11, 0.0, 0.02, 0.04, 0.02, BLK_], [0.03, 0.0, -0.55, 0.012, 0.13, 0.012, BLK_], [-0.03, 0.0, -0.55, 0.012, 0.13, 0.012, BLK_]] },
  148: { hold: [0.18, -0.26, -0.42], ads: [0, -0.112, -0.42], boxes: [                // escopeta de bomba (~1 m)
    [0, 0.07, -0.05, 0.06, 0.08, 0.26, BLK_], [0, 0.09, -0.48, 0.035, 0.035, 0.62, GUNM], [0, 0.048, -0.4, 0.03, 0.03, 0.46, BLK_], [0, 0.048, -0.36, 0.052, 0.052, 0.18, WOOD],
    [0, 0.04, 0.24, 0.05, 0.11, 0.3, WOOD], [0, -0.03, 0.0, 0.035, 0.11, 0.05, BLK_], [0, 0.11, -0.78, 0.008, 0.008, 0.008, GOLD]] },
  149: { hold: [0.24, -0.24, -0.4], oneHand: true, boxes: [                         // granada de mão
    [0, 0.04, -0.02, 0.065, 0.08, 0.065, OLD], [0, 0.04, -0.02, 0.07, 0.012, 0.07, OLV], [0, 0.09, -0.02, 0.03, 0.025, 0.03, GRY], [0.035, 0.06, -0.02, 0.012, 0.07, 0.015, STL],
    [-0.025, 0.105, -0.02, 0.03, 0.03, 0.004, STL2]] },
  150: { hold: [0.24, -0.27, -0.42], oneHand: true, boxes: [                        // coquetel molotov aceso
    [0, 0.06, -0.02, 0.07, 0.13, 0.07, GLS], [0, 0.155, -0.02, 0.03, 0.06, 0.03, GLS], [0, 0.2, -0.02, 0.035, 0.045, 0.035, PANO], [0, 0.245, -0.02, 0.025, 0.05, 0.025, FIRE]] },
  151: { hold: [0.22, -0.22, -0.4], oneHand: true, boxes: [                         // lanterna tática
    [0, 0.03, -0.08, 0.04, 0.04, 0.18, BLK_], [0, 0.03, -0.19, 0.06, 0.06, 0.05, BLK_], [0, 0.03, -0.217, 0.045, 0.045, 0.005, LENS], [0, 0.055, -0.04, 0.012, 0.006, 0.015, RED]] }
});
const gunMeshes = {}; let gunPalTex = null;
function weaponMesh(id) {
  const md = GUN_MODELS[id]; if (!md) return null;
  if (gunMeshes[id]) return gunMeshes[id];
  if (!gunPalTex) {
    const c = document.createElement('canvas'); c.width = GUN_PAL.length * 4; c.height = 4; const g = c.getContext('2d');
    GUN_PAL.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 4, 0, 4, 4); });
    gunPalTex = glTex(c, 10);
  }
  const out = [], SH = [0.82, 0.7, 1.0, 0.5, 0.88, 0.76];                     // +x -x +y -y +z -z
  for (const [cx, cy, cz, sx, sy, sz, ci] of md.boxes) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, u = (ci * 4 + 2) / (GUN_PAL.length * 4), v = 0.5;
    const F = [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]];
    F.forEach((q, f) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(q[i][0], q[i][1], q[i][2], u, v, SH[f]); });
  }
  return (gunMeshes[id] = makeMesh(out));
}
// desenha a arma com a matriz M (já com a projeção); o programa progMini precisa estar ativo
function drawWeaponMesh(id, M) {
  const m = weaponMesh(id); if (!m) return false;
  gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, gunPalTex); gl.uniform1i(UMN.uAtlas, 10);
  gl.uniformMatrix4fv(UMN.uVP, false, M); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  return true;
}

/* ---------- armas de fogo: tiro instantâneo (raio), pente, recarga, coice, dispersão ---------- */
function wFlash(x, y, z, life, w) { if (WPN.flashes.length < 6) WPN.flashes.push({ x, y, z, t: 0, life, w }); }
// basis da mira a partir do olhar do jogador (frente, direita, cima)
function aimBasis(d) { const r = [Math.cos(P.yaw), 0, -Math.sin(P.yaw)]; return [d, r, [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]]]; }
function muzzlePos(d) {                                                             // boca do cano no mundo (mirando: no centro, logo à frente)
  const [, r, u] = aimBasis(d), k = 1 - WPN.adsT;
  return [P.x + d[0] * 0.7 + r[0] * 0.17 * k - u[0] * 0.1 * k, P.y + EYE + d[1] * 0.7 + r[1] * 0.17 * k - u[1] * 0.1 * k - 0.04, P.z + d[2] * 0.7 + r[2] * 0.17 * k - u[2] * 0.1 * k];
}
// raio que atravessa plantas (capim não segura bala); devolve o hit do raycast ou null
function bulletRay(ox, oy, oz, d, maxD) {
  let t0 = 0;
  for (let i = 0; i < 10; i++) {
    const h = raycast(ox + d[0] * t0, oy + d[1] * t0, oz + d[2] * t0, d[0], d[1], d[2], maxD - t0);
    if (!h) return null;
    const b = getBlock(h.x, h.y, h.z);
    if (!isPlant(b)) { h.t += t0; return h; }
    t0 += h.t + 0.05;
  }
  return null;
}
// animais atravessados pelo raio até maxT, do mais perto ao mais longe
function rayMobs(ox, oy, oz, d, maxT) {
  const out = [];
  for (const m of mobs) {
    const t = MOB_TYPES[m.type], lo = [m.x - t.hw, m.y, m.z - t.hw], hi = [m.x + t.hw, m.y + t.h, m.z + t.hw], o = [ox, oy, oz];
    let t0 = 0, t1 = maxT, ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) ok = false; continue; }
      let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; if (a > b) { const q = a; a = b; b = q; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) ok = false;
    }
    if (ok) out.push({ m, t: t0 });
  }
  return out.sort((a, b) => a.t - b.t);
}
// um projétil: dano nos animais (o sniper atravessa até 3), impacto no bloco (vidro quebra), traçante
function hitscan(g, d, mz) {
  const ox = P.x, oy = P.y + EYE, oz = P.z, hit = bulletRay(ox, oy, oz, d, g.range);
  let end = hit ? hit.t : g.range, pierce = g.pierce || 1;
  for (const { m, t } of rayMobs(ox, oy, oz, d, end)) {
    const mt = MOB_TYPES[m.type], head = mt.skin && oy + d[1] * t > m.y + mt.h * 0.74;     // humanoide: tiro na cabeça dá dano dobrado
    const dmg = g.dmg * (g.pellets > 1 ? Math.max(0.35, 1 - t / g.range) : 1) * (head ? 2 : 1), c = mt.parts[0][6];
    if (head) puff(1800, 0.05, 0.3, 3);
    for (let i = 0; i < 4; i++) wPart(ox + d[0] * t, oy + d[1] * t, oz + d[2] * t, wRand(-1.5, 1.5) - d[0], wRand(0.5, 2), wRand(-1.5, 1.5) - d[2], 0.4, 0.04, c, false, 8, 0);
    if (!attackMob(m, dmg, ox, oz) && g.knock) launchMob(m, d[0] * 9, 5, d[2] * 9);
    if (--pierce <= 0) { end = t; break; }
  }
  if (hit && end >= hit.t - 1e-6) {
    const b = getBlock(hit.x, hit.y, hit.z);
    if (b === 9 || b === 41) { blastBlock(hit.x, hit.y, hit.z, false); spawnDebris(hit.x, hit.y, hit.z, b, 10); puff(4200, 0.3, 0.55, 0.5); wTone(2400, 1600, 0.12, 0.08, 'triangle'); }   // vidro estilhaça
    else if (b > 0) {
      spawnDebris(hit.x, hit.y, hit.z, b, 2, hit.hx - hit.x - 0.5, hit.hy - hit.y - 0.5, hit.hz - hit.z - 0.5);
      if (typeof spawnSpark === 'function' && Math.random() < 0.6) spawnSpark(hit.hx, hit.hy - 0.08, hit.hz, 2);
      for (let i = 0; i < 2; i++) wPart(hit.hx, hit.hy, hit.hz, wRand(-0.6, 0.6), wRand(0.2, 1), wRand(-0.6, 0.6), 0.6, 0.06, [0.55, 0.52, 0.48], false, -0.3, 2);
      if (Math.random() < 0.35) puff(MATFREQ[b] || 1500, 0.06, 0.25, 1.2);
    }
  }
  if (WPN.tracers.length < 40) WPN.tracers.push({ a: mz, b: [ox + d[0] * end, oy + d[1] * end, oz + d[2] * end], t: 0, life: g.pellets > 1 ? 0.05 : 0.07 });
}
function gunSound(id) {
  const g = GUNS[id];
  if (id === 147) { wBoom(25, false); puff(900, 0.6, 0.9, 0.5); }                   // sniper: estrondo com eco
  else if (id === 148) { puff(500, 0.35, 1.0, 0.5); wTone(110, 40, 0.25, 0.5, 'sine'); }
  else { puff(id === 146 ? 1300 : 1700, 0.13, 0.85, 0.6); wTone(g.auto ? 160 : 200, 50, 0.08, 0.35, 'sine'); }
}
function fireGun(id, d) {
  const g = GUNS[id], s = inv.slots[sel];
  if (!s || WPN.reload > 0 || WPN.cool > 0 || (!g.auto && WPN.trig)) return false;
  WPN.trig = true;
  if (!(s.dur > 0)) { if (!weaponReload()) { wTone(1800, 1700, 0.03, 0.12, 'square'); WPN.cool = 0.25; } return false; }   // pente vazio: recarrega ou "clic"
  WPN.cool = (WPN.cool > -0.1 ? WPN.cool : 0) + g.cd; s.dur--;                    // a sobra passa para o próximo tiro: a cadência não cai com FPS baixo
  const hs = Math.hypot(P.vx, P.vz), moveK = 1 + Math.min(1, hs / 4.3) * (WPN.adsT > 0.5 ? 0.6 : 1.4) + (P.ground || P.fly ? 0 : 1.5);
  const spread = ((WPN.adsT > 0.5 ? g.ads : g.hip) + WPN.bloom) * moveK, [, r, u] = aimBasis(d), mz = muzzlePos(d);
  for (let i = 0; i < g.pellets; i++) {
    const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * spread, ca = Math.cos(a) * rr, sa = Math.sin(a) * rr;
    const dd = [d[0] + r[0] * ca + u[0] * sa, d[1] + r[1] * ca + u[1] * sa, d[2] + r[2] * ca + u[2] * sa], l = Math.hypot(dd[0], dd[1], dd[2]);
    hitscan(g, [dd[0] / l, dd[1] / l, dd[2] / l], mz);
  }
  WPN.bloom = Math.min(g.hip, WPN.bloom + g.hip * (g.auto ? 0.12 : 0.3));
  const rk = WPN.adsT > 0.5 ? 0.6 : 1;                                              // coice: a mira sobe e escorrega para o lado
  P.pitch = Math.min(1.55, P.pitch + g.recoil * rk); P.yaw += (Math.random() - 0.5) * g.recoil * 0.7 * rk;
  WPN.kick = Math.min(1, WPN.kick + (id === 147 || id === 148 ? 1 : 0.5));
  wFlash(mz[0], mz[1], mz[2], 0.05, 2.2);
  for (let i = 0; i < 3; i++) wPart(mz[0], mz[1], mz[2], d[0] * 3 + wRand(-0.5, 0.5), d[1] * 3 + wRand(-0.5, 0.5), d[2] * 3 + wRand(-0.5, 0.5), 0.05, 0.07, [9, 6, 2.5], true, 0, 1.5);
  wSmoke(mz[0] + d[0] * 0.2, mz[1], mz[2] + d[2] * 0.2, 0.06, 1);
  gunSound(id);
  if (s.dur === 0 && (creative || inv.n[g.ammo] > 0)) WPN.cool = Math.max(WPN.cool, 0.15);
  if (uiOpen) renderUI(); else updateHotbar();
  return true;
}
// começa a recarregar a arma da mão; devolve false se não há munição (ou não é arma de fogo)
function weaponReload() {
  const id = selItem(), g = GUNS[id], s = inv.slots[sel];
  if (!g || !s || WPN.reload > 0) return false;
  if (s.dur >= g.mag) return true;
  if (!creative && !(inv.n[g.ammo] > 0)) { toast('Sem ' + NAMES[g.ammo].toLowerCase() + ' (faça na bancada)'); return false; }
  WPN.reload = WPN.reloadMax = g.reload; WPN.reloadId = id;
  puff(2200, 0.06, 0.3, 2); setTimeout(() => puff(1600, 0.07, 0.35, 2), g.reload * 600);
  return true;
}
function finishReload() {
  WPN.reload = 0;
  const id = WPN.reloadId, g = GUNS[id], s = inv.slots[sel]; if (!g || !s || s.id !== id) return;
  const need = g.mag - s.dur, got = creative ? need : invTake(g.ammo, need);
  s.dur += got; invChanged(); wTone(900, 1200, 0.05, 0.15, 'square');
}

/* ---------- arremessáveis: granada (quica, explode em 2,8 s) e molotov (quebra e espalha fogo) ---------- */
const THROW_SPEED = 17, THROW_UP = 0.14;
function throwDir(d) { const v = [d[0], d[1] + THROW_UP, d[2]], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
function throwItem(id, d) {
  if (WPN.trig || WPN.cool > 0) return false;
  WPN.trig = true; WPN.cool = 0.45;
  const t = THROWN[id];
  addProj(t.k, P.x, P.y + EYE - 0.1, P.z, throwDir(d), THROW_SPEED);
  if (!creative) invTakeSlot(sel, 1);
  WPN.kick = 0.8; puff(700, 0.15, 0.3, 0.7);
  if (t.k === 'grenade') wTone(2600, 2400, 0.04, 0.1, 'square');                 // pino
  return true;
}
// fogo no chão (molotov; explosões deixam um fogo curto). Chamas em pixels iguais às da fogueira/lareira: 1–2 por bloco, plantadas no chão.
function spawnFire(x, y, z, opt) {
  opt = opt || {};
  const gy = groundY(x, z, y + 1), f = { x, y: gy, z, t: 0, life: opt.life || 8, r: opt.r || 2.6, emitT: 0, burnT: 0, flames: [] };
  WPN.fires.push(f);
  if (!opt.quiet) { puff(4000, 0.35, 0.7, 0.5); puff(300, 0.6, 0.8, 0.4); wTone(3000, 1500, 0.15, 0.12, 'triangle'); }   // vidro + "vuuush"
  const R = Math.ceil(f.r);
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dz * dz > f.r * f.r) continue;
    const bx = Math.floor(x) + dx, bz = Math.floor(z) + dz;
    for (let dy = -1; dy <= 3; dy++) { const by = Math.floor(gy) + dy, b = getBlock(bx, by, bz); if (isPlant(b) || b === 6) blastBlock(bx, by, bz, false); }   // queima capim, flores e folhas
    const cy = groundY(bx + 0.5, bz + 0.5, gy + 1.5);
    if (Math.abs(cy - gy) > 2.5 || wHitsBlock(bx + 0.5, cy + 0.2, bz + 0.5)) continue;
    const edge = Math.hypot(dx, dz) / f.r, n = edge < 0.6 ? 2 : 1;                 // mais fogo no meio, menor na borda
    for (let i = 0; i < n; i++) {
      const w = wRand(0.5, 0.85) * (1.15 - edge * 0.45);
      f.flames.push({ x: bx + 0.5 + wRand(-0.28, 0.28), y: cy, z: bz + 0.5 + wRand(-0.28, 0.28), w, h: w * wRand(1.2, 1.7), seed: Math.random() * 100, delay: edge * 0.35 + Math.random() * 0.15 });
    }
  }
  if (typeof spawnSpark === 'function') spawnSpark(x, gy + 0.3, z, 20);
}
function stepFire(f, dt) {
  f.t += dt;
  const k = f.t < f.life - 1.5 ? 1 : Math.max(0, (f.life - f.t) / 1.5);
  f.emitT -= dt;
  if (f.emitT <= 0) {                                                               // brasas subindo e fumaça (como a fogueira)
    f.emitT = 0.08;
    if (typeof spawnSpark === 'function' && Math.random() < 0.7 * k) { const a = Math.random() * 6.283, rr = f.r * Math.sqrt(Math.random()); spawnSpark(f.x + Math.cos(a) * rr, f.y + 0.4, f.z + Math.sin(a) * rr, 1); }
    if (Math.random() < 0.25 * k) wSmoke(f.x + wRand(-1, 1), f.y + 1.2, f.z + wRand(-1, 1), 0.25, 1);
  }
  f.burnT -= dt;
  if (f.burnT <= 0) {
    f.burnT = 0.25;
    if (Math.random() < 0.5) puff(wRand(2500, 4500), 0.05, 0.12 * k, 1.5);           // estalos
    for (const m of mobs) if (Math.hypot(m.x - f.x, m.z - f.z) < f.r + 0.3 && Math.abs(m.y - f.y) < 2) m.burn = Math.max(m.burn || 0, 4);
  }
  return f.t >= f.life;
}
// animal pegando fogo: perde vida aos poucos, corre e solta chamas; água apaga
function burnMob(m, dt) {
  if (mobWater(m.x, m.y + 0.3, m.z)) { m.burn = 0; return; }
  m.burn -= dt; m.burnT = (m.burnT || 0) - dt;
  const t = MOB_TYPES[m.type];
  if (typeof spawnSpark === 'function' && Math.random() < dt * 6) spawnSpark(m.x, m.y + t.h * 0.7, m.z, 1);
  if (m.burnT <= 0) { m.burnT = 0.6; attackMob(m, 1, m.x + wRand(-1, 1), m.z + wRand(-1, 1)); }
}

/* ---------- lanterna tática (item ou acoplada na arma de fogo, tecla X) ---------- */
function weaponLightToggle() {
  const id = selItem();
  if (id !== FLASHLIGHT && !GUNS[id]) return false;
  WPN.lightOn = !WPN.lightOn; puff(3000, 0.03, 0.25, 3);
  toast(WPN.lightOn ? 'Lanterna ligada' : 'Lanterna desligada');
  return true;
}
// facho para o shader do mundo: [x, y, z relativos ao olho, força, direção]
function weaponSpot(ex, ey, ez) {
  if (!WPN.lightOn || !locked) return null;
  const id = selItem(); if (id !== FLASHLIGHT && !GUNS[id]) return null;
  const cp = Math.cos(P.pitch), d = [-Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp], [, r] = aimBasis(d), k = 1 - WPN.adsT;
  return [P.x + r[0] * 0.2 * k - ex, P.y + EYE - 0.15 * k - ey, P.z + r[2] * 0.2 * k - ez, 3.2, d[0], d[1], d[2]];
}
// luzes dinâmicas: clarões (tiros, explosões) e fogo de molotov — vão na frente da lista de luzes do main.js
function weaponLights() {
  const out = [];
  for (const f of WPN.flashes) out.push({ x: f.x, y: f.y, z: f.z, b: 30, w: f.w * (1 - f.t / f.life) });
  for (const f of WPN.fires) out.push({ x: f.x, y: f.y + 0.8, z: f.z, b: 30, w: 1.8 * Math.min(1, (f.life - f.t) / 1.5) * (0.9 + 0.2 * Math.random()) });
  return out.slice(0, 4);
}

/* ---------- mira: zoom, posição da arma, luneta, mira dinâmica e HUD de munição ---------- */
let ammoEl = null, scopeEl = null, crossEl = null;
function hudEls() {
  if (ammoEl || typeof document === 'undefined') return;
  ammoEl = document.createElement('div'); ammoEl.id = 'ammo';
  ammoEl.style.cssText = 'position:fixed;right:18px;bottom:76px;z-index:6;pointer-events:none;font:700 20px/1.2 monospace;color:#fff;text-shadow:0 2px 0 #000,0 0 6px #000;text-align:right;display:none';
  scopeEl = document.createElement('div'); scopeEl.id = 'scope';
  scopeEl.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;display:none;background:radial-gradient(circle at center,transparent 0,transparent 38vmin,rgba(0,0,0,.6) 38.4vmin,#000 39vmin)';
  scopeEl.innerHTML = '<div style="position:absolute;left:50%;top:12%;bottom:12%;width:2px;margin-left:-1px;background:#000"></div><div style="position:absolute;top:50%;left:20%;right:20%;height:2px;margin-top:-1px;background:#000"></div><div style="position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#e02020"></div>';
  document.body.append(scopeEl, ammoEl);
  crossEl = document.getElementById('cross');
}
function weaponZoom(dt) {
  const id = typeof selItem === 'function' ? selItem() : 0, g = GUNS[id], aiming = WPN.adsHeld && locked && isWeapon(id) && !THROWN[id] && id !== FLASHLIGHT && WPN.reload <= 0;
  WPN.adsT += ((aiming ? 1 : 0) - WPN.adsT) * Math.min(1, dt * (g && g.scope ? 9 : 12));
  hudEls();
  if (ammoEl) {
    const s = inv.slots[sel], show = locked && !uiOpen && (g || THROWN[id] || id === FLASHLIGHT);
    if (show) {
      let txt;
      if (g) txt = (WPN.reload > 0 ? 'RECARREGANDO ' + Math.round((1 - WPN.reload / WPN.reloadMax) * 100) + '%' : (s.dur === 0 ? '<span style="color:#ff6050">R recarregar</span>  ' : '') + s.dur + ' / ' + (creative ? '∞' : (inv.n[g.ammo] || 0))) + '<br><span style="font-size:12px">' + NAMES[g.ammo] + (WPN.lightOn ? ' · lanterna' : '') + '</span>';
      else if (THROWN[id]) txt = '× ' + (creative ? '∞' : (inv.n[id] || 0)) + '<br><span style="font-size:12px">clique direito: trajetória</span>';
      else txt = (WPN.lightOn ? 'LIGADA' : 'desligada') + '<br><span style="font-size:12px">clique liga/desliga</span>';
      if (ammoEl.innerHTML !== txt) ammoEl.innerHTML = txt;
    }
    ammoEl.style.display = show ? 'block' : 'none';
    const scoped = !!(g && g.scope && WPN.adsT > 0.85);
    scopeEl.style.display = scoped ? 'block' : 'none';
    if (crossEl) {                                                                  // mira: some quando usa a alça/luneta; abre com a dispersão
      const sp = g ? (g.hip + WPN.bloom) * (1 + Math.min(1, Math.hypot(P.vx, P.vz) / 4.3) * 1.4) : 0;
      crossEl.style.opacity = (g && WPN.adsT > 0.4) ? '0' : '';
      crossEl.style.transform = g ? 'scale(' + (1 + sp * 18).toFixed(2) + ')' : '';
    }
  }
  if (!isWeapon(id)) return 1;
  const z = g ? g.zoom : 1.25;
  return 1 + (z - 1) * WPN.adsT * (THROWN[id] || id === FLASHLIGHT ? 0 : 1);
}

/* ---------- chamas em pixels (mesma fórmula da fogueira/lareira em shaders.js): sprite vertical virado para a câmera ----------
   32 pixels por metro como os blocos, animação a 9 quadros/s, 4 tons (vermelho escuro, laranja, amarelo, miolo claro), bordas duras e opacas. */
function initFlameGL() {
  progFlame = program(`#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
uniform mat4 uVP; uniform vec3 uPos, uR; uniform vec2 uSize;
out vec2 vUV; out float vDist;
void main(){ vec3 p = uPos + uR * (aQ.x * uSize.x) + vec3(0.0, aQ.y * uSize.y, 0.0); gl_Position = uVP * vec4(p, 1.0); vUV = vec2(aQ.x + 0.5, aQ.y); vDist = length(p); }`, `#version 300 es
precision highp float;
${GLSL_COMMON}
${GLSL_GRADE}
uniform float uTime, uSd; uniform vec2 uSize, uFogR; uniform vec3 uFogC;
in vec2 vUV; in float vDist; out vec4 o;
void main(){
  vec2 px = max(floor(uSize * 32.0), vec2(4.0));
  vec2 puv = (floor(vUV * px) + 0.5) / px;
  float t8 = floor((uTime + uSd * 0.37) * 9.0) / 9.0;
  float wv = sin(puv.x * 22.0 + t8 * 9.0 + uSd) * 0.14 + sin(puv.x * 38.0 - t8 * 13.0 + puv.y * 15.0 + uSd * 2.0) * 0.10 + cos(t8 * 6.0 + puv.y * 24.0 + uSd) * 0.06;
  float fy = clamp(puv.y / 0.92, 0.0, 1.0);
  float fl = floor(clamp((1.0 - fy * 1.05 - abs(puv.x - 0.5) * 1.9) + wv, 0.0, 1.0) * 4.0) / 4.0;
  if (fl <= 0.0) discard;
  vec3 fcol = mix(vec3(0.75, 0.14, 0.02), vec3(1.0, 0.46, 0.05), step(0.24, fl));
  fcol = mix(fcol, vec3(1.0, 0.94, 0.45), step(0.65, fl));
  vec3 col = fcol * fcol * (1.55 + 0.3 * sin(t8 * 12.0 + puv.x * 8.0 + uSd));   // cores em sRGB -> linear (como as texturas), brilho de fogo sem estourar para o branco
  float f = 1.0 - (1.0 - smoothstep(uFogR.x, uFogR.y, vDist)) * exp(-vDist * 0.0007);
  o = vec4(grade(mix(col, uFogC, f)), 1.0);
}`);
  UF = uniforms(progFlame, ['uVP', 'uPos', 'uR', 'uSize', 'uTime', 'uSd', 'uFogR', 'uFogC', 'uSeed']);
  flameVAO = gl.createVertexArray(); gl.bindVertexArray(flameVAO);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 0, 0.5, 1, -0.5, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  gl.bindVertexArray(null);
}
function drawWeaponFlames(VP, ex, ey, ez, fogC, fogNear, fogFar, seed) {
  const burning = mobs.some((m) => m.burn > 0);
  if (!WPN.fires.length && !burning) return;
  if (!progFlame) initFlameGL();
  gl.useProgram(progFlame);
  gl.uniformMatrix4fv(UF.uVP, false, VP); gl.uniform1f(UF.uTime, gameTime); gl.uniform1f(UF.uSeed, seed);
  gl.uniform2f(UF.uFogR, fogNear, fogFar); gl.uniform3f(UF.uFogC, fogC[0], fogC[1], fogC[2]);
  const rl = Math.hypot(cam.r[0], cam.r[2]) || 1; gl.uniform3f(UF.uR, cam.r[0] / rl, 0, cam.r[2] / rl);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.bindVertexArray(flameVAO);
  const one = (x, y, z, w, h, sd) => { gl.uniform3f(UF.uPos, x - ex, y - ey, z - ez); gl.uniform2f(UF.uSize, w, h); gl.uniform1f(UF.uSd, sd); gl.drawArrays(gl.TRIANGLES, 0, 6); };
  for (const f of WPN.fires) {
    const out = f.t < f.life - 1.5 ? 1 : Math.max(0, (f.life - f.t) / 1.5);
    for (const fl of f.flames) {
      const k = Math.min(1, Math.max(0, (f.t - fl.delay) * 4)) * out;              // acende da borda para dentro e diminui ao apagar
      if (k > 0.05) one(fl.x, fl.y - 0.02, fl.z, fl.w * (0.6 + 0.4 * k), fl.h * k, fl.seed);
    }
  }
  for (const m of mobs) if (m.burn > 0) { const t = MOB_TYPES[m.type]; one(m.x, m.y, m.z, t.hw * 2.6, t.h * 1.5, m.x * 7 % 100); }
  gl.bindVertexArray(null);
}
