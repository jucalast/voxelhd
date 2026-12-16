'use strict';
/* player.js — Jogador: física, colisão e raycast */
/* ---------------------------------------------------------------------
   Jogador / física
   --------------------------------------------------------------------- */
const P = { x: 8.5, y: 90, z: 8.5, vx: 0, vy: 0, vz: 0, yaw: 0.6, pitch: -0.1, ground: false, fly: false, launch: 0 };   // launch > 0: arremessado (explosão, gancho): quase sem controle no ar, o embalo continua
const EYE = 1.62, HALF = 0.3, HGT = 1.8;
// toque: celulares/tablets (inclui iPadOS que se apresenta como Mac) ou navegador sem Pointer Lock (iOS Safari)
const _mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
const _iosLike = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let ready = false, locked = false, touchMode = (_mm('(pointer: coarse)') && _mm('(hover: none)')) || _iosLike || !canvas.requestPointerLock;
if (touchMode) document.body.classList.add('touch');
const keys = {};
let joyX = 0, joyY = 0, tJump = false, tDown = false, tSprint = false;   // preenchidos por touch.js
let fovBase = 72, sprintAmt = 0, stepOff = 0, bobPhase = 0, bobAmp = 0, stepDist = 0;

// lajes e escadas: colisão exata contra as caixas do bloco
function partHit(b, bx, by, bz, x, y, z) {
  for (const q of modelCol(b)) {
    if (x - HALF < bx + q[3] && x + HALF > bx + q[0] && y < by + q[4] && y + HGT > by + q[1] && z - HALF < bz + q[5] && z + HALF > bz + q[2]) return true;
  }
  return false;
}
function collides(x, y, z) {
  const x0 = Math.floor(x - HALF), x1 = Math.floor(x + HALF), y0 = Math.floor(y), y1 = Math.floor(y + HGT),
    z0 = Math.floor(z - HALF), z1 = Math.floor(z + HALF);
  for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) {
    const b = getBlock(xx, yy, zz);
    if (b === -1) return true;
    if (isModel(b)) { if (partHit(b, xx, yy, zz, x, y, z)) return true; continue; }
    if (solid(b)) return true;
  }
  return false;
}
function moveAxis(axis, delta, canStep) {
  const steps = Math.ceil(Math.abs(delta) / 0.4) || 1, st = delta / steps;
  for (let i = 0; i < steps; i++) {
    const old = P[axis];
    P[axis] += st;
    if (!collides(P.x, P.y, P.z)) continue;
    if (canStep && axis !== 'y' && !P.fly && (P.ground || P.vy <= 0)) {
      const oy = P.y;
      let stepped = false;
      if (collides(P.x - (axis === 'x' ? st : 0), P.y - 0.05, P.z - (axis === 'z' ? st : 0))) {
        for (const h of [0.51, 1.0]) {                                  // meio degrau (laje/escada) ou bloco inteiro
          if (!collides(P.x, P.y + h, P.z)) { P.y += h; stepOff -= h; stepped = true; break; }
        }
      }
      if (stepped) continue;
      P.y = oy;
    }
    let lo = old, hi = P[axis];
    for (let b = 0; b < 8; b++) {
      const mid = (lo + hi) / 2; P[axis] = mid;
      if (collides(P.x, P.y, P.z)) hi = mid; else lo = mid;
    }
    P[axis] = lo;
    if (axis === 'y') { if (st < 0) P.ground = true; P.vy = 0; }
    else if (axis === 'x') P.vx = 0; else P.vz = 0;
    return;
  }
}
// preso dentro de um bloco (posição salva ruim, bloco colocado em cima): procura o espaço livre mais perto (lados, depois para cima) e solta o jogador
function unstick() {
  const loaded = (x, y, z) => getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) !== -1;
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) for (const dy of [-1, 0, 1, 2, 3]) if (!loaded(P.x + dx, P.y + dy, P.z + dz)) return false;   // chunks ainda carregando contam como sólidos: não mexe
  if (!collides(P.x, P.y, P.z)) return false;
  for (let r = 0.25; r <= 3.01; r += 0.25) for (const dy of [0, 0.5, 1, 1.5, 2]) for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, x = P.x + Math.cos(a) * r * (dy ? 0 : 1) + (dy ? Math.cos(a) * (r - 0.25) : 0), z = P.z + Math.sin(a) * r * (dy ? 0 : 1) + (dy ? Math.sin(a) * (r - 0.25) : 0), y = P.y + dy;
    if (loaded(x, y, z) && !collides(x, y, z)) { P.x = x; P.y = y; P.z = z; P.vx = P.vy = P.vz = 0; return true; }
  }
  return false;
}
function updatePlayer(dt) {
  dt = Math.min(dt, 0.05);
  if (!sitting) unstick();
  if (sitting) {                                                       // sentado: sem física; qualquer tecla de movimento levanta
    if (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.Space || tJump || Math.abs(joyX) > 0.3 || Math.abs(joyY) > 0.3) standUp();
    else { P.vx = P.vy = P.vz = 0; bobAmp = 0; return; }
  }
  const eyeB = getBlock(Math.floor(P.x), Math.floor(P.y + EYE), Math.floor(P.z));
  const feetB = getBlock(Math.floor(P.x), Math.floor(P.y + 0.3), Math.floor(P.z));
  const inWater = eyeB === 10 || feetB === 10;
  const f = ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) || -joyY, r = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) || joyX;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let wx = -sy * f + cy * r, wz = -cy * f - sy * r;
  const len = Math.hypot(wx, wz) || 1; wx /= len; wz /= len;
  const sprint = ((keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft) && f > 0) || tSprint;
  let speed = P.fly ? ((keys.ControlLeft || keys.ShiftLeft && f) ? 24 : 12) : (sprint ? 6.2 : 4.3);
  if (inWater && !P.fly) speed *= 0.6;
  const moving = Math.abs(f) > 0.08 || Math.abs(r) > 0.08;
  const k = Math.min(1, dt * (P.launch > 0 ? 0.35 : P.ground || P.fly ? 13 : 3.5));
  P.vx += (wx * speed * (moving ? Math.min(1, Math.hypot(f, r)) : 0) - P.vx) * k;
  P.vz += (wz * speed * (moving ? Math.min(1, Math.hypot(f, r)) : 0) - P.vz) * k;
  if (P.fly) {
    // no toque, voar para frente segue a direção do olhar (olhar para cima sobe, para baixo desce)
    const t = (((keys.Space || tJump) ? 1 : 0) - (((keys.ShiftLeft || keys.ShiftRight) && !f || tDown) ? 1 : 0)) * 10 + (touchMode ? Math.sin(P.pitch) * Math.max(0, f) * speed : 0);
    P.vy += (t - P.vy) * Math.min(1, dt * 10);
  } else if (inWater) {
    P.vy -= 6 * dt; P.vy = Math.max(P.vy, -3);
    if (keys.Space || tJump) P.vy = 3.6;
  } else {
    P.vy = Math.max(P.vy - 26 * dt, -40);
    if ((keys.Space || tJump) && P.ground) { P.vy = 8.6; P.ground = false; }
  }
  P.ground = false;
  moveAxis('x', P.vx * dt, true); moveAxis('z', P.vz * dt, true); moveAxis('y', P.vy * dt, false);
  if (P.launch > 0) { P.launch -= dt; if (P.ground) P.launch = 0; }              // pousou: volta o controle normal
  if (P.y < -20) { P.y = 90; P.vy = 0; }
  const hs = Math.hypot(P.vx, P.vz);
  bobAmp += ((P.ground && !P.fly ? Math.min(1, hs / 4.3) : 0) - bobAmp) * Math.min(1, dt * 8);
  bobPhase += hs * dt * 1.9;
  stepOff *= Math.exp(-dt * 14);
  sprintAmt += ((sprint && P.ground && hs > 3 ? 1 : 0) - sprintAmt) * Math.min(1, dt * 6);
  if (P.ground && !P.fly && hs > 1) {
    stepDist += hs * dt;
    if (stepDist > (sprint ? 2.1 : 1.6)) { stepDist = 0; sndStep(getBlock(Math.floor(P.x), Math.floor(P.y - 0.1), Math.floor(P.z))); }
  }
}

function raycast(ox, oy, oz, dx, dy, dz, maxD) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9)), tdz = Math.abs(1 / (dz || 1e-9));
  let tmx = (dx > 0 ? x + 1 - ox : ox - x) * tdx, tmy = (dy > 0 ? y + 1 - oy : oy - y) * tdy, tmz = (dz > 0 ? z + 1 - oz : oz - z) * tdz;
  let px = x, py = y, pz = z, t = 0;
  while (t <= maxD) {
    const b = getBlock(x, y, z);
    if (b > 0 && b !== 10) {
      if (isModel(b)) {                                                // modelos 3D: raio contra as caixas
        let tn = 1e9;
        for (const q of modelHit(b)) {
          let t0 = 0, t1 = 1e9, ok = true;
          const o = [ox, oy, oz], d = [dx, dy, dz], lo = [x + q[0], y + q[1], z + q[2]], hi = [x + q[3], y + q[4], z + q[5]];
          for (let a = 0; a < 3 && ok; a++) {
            if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) ok = false; continue; }
            let ta = (lo[a] - o[a]) / d[a], tb = (hi[a] - o[a]) / d[a]; if (ta > tb) { const s = ta; ta = tb; tb = s; }
            if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) ok = false;
          }
          if (ok && t0 < tn) tn = t0;
        }
        if (tn <= maxD) return { x, y, z, px, py, pz, t: tn, hx: ox + dx * tn, hy: oy + dy * tn, hz: oz + dz * tn };
      } else return { x, y, z, px, py, pz, t, hx: ox + dx * t, hy: oy + dy * t, hz: oz + dz * t };
    }
    px = x; py = y; pz = z;
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; }
    else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; }
    else { z += sz; t = tmz; tmz += tdz; }
  }
  return null;
}
