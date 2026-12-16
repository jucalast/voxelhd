'use strict';
/* mobs.js — animais passivos (ovelha, porco, galinha): vagam, desviam de penhascos e água, pulam degraus de 1 bloco,
   fogem quando atacados e soltam itens. Desenhados como caixas coloridas (um único draw call). */
const mobs = [];
const MOB_DESPAWN = 80, MOB_SPAWN_MIN = 16, MOB_SPAWN_MAX = 40;
let mobSpawnT = 2, attackCool = 0;

// parte: [cx, cy, cz, sx, sy, sz, [r, g, b], perna]  (modelo olhando para +z; y sobe a partir dos pés; perna = ±1 balança)
const WOOL = [236, 236, 230], PINK = [240, 160, 172], DARK = [30, 26, 24];
const legs = (x, y, z, w, h, col) => [[x, h / 2, z, w, h, w, col, 1], [-x, h / 2, z, w, h, w, col, -1], [x, h / 2, -z, w, h, w, col, -1], [-x, h / 2, -z, w, h, w, col, 1]];
const MOB_TYPES = {
  sheep: {
    hp: 8, hw: 0.42, h: 1.2, speed: 1.0, drop: [28, 1, 2],                       // lã branca
    parts: [[0, 0.72, 0, 0.74, 0.62, 0.96, WOOL, 0], [0, 1.0, 0.58, 0.38, 0.38, 0.34, [208, 184, 164], 0],
      [0.1, 1.04, 0.76, 0.06, 0.06, 0.03, DARK, 0], [-0.1, 1.04, 0.76, 0.06, 0.06, 0.03, DARK, 0], ...legs(0.2, 0.2, 0.33, 0.16, 0.42, [196, 176, 156])]
  },
  pig: {
    hp: 10, hw: 0.4, h: 0.95, speed: 1.1, drop: [107, 1, 2],                      // carne crua
    parts: [[0, 0.5, 0, 0.62, 0.5, 0.92, PINK, 0], [0, 0.62, 0.56, 0.44, 0.42, 0.36, PINK, 0], [0, 0.56, 0.78, 0.22, 0.16, 0.1, [222, 124, 138], 0],
      [0.11, 0.68, 0.74, 0.06, 0.06, 0.03, DARK, 0], [-0.11, 0.68, 0.74, 0.06, 0.06, 0.03, DARK, 0], ...legs(0.2, 0.15, 0.3, 0.18, 0.3, [226, 142, 154])]
  },
  chicken: {
    hp: 4, hw: 0.22, h: 0.75, speed: 1.0, drop: [109, 1, 1],                      // pena
    parts: [[0, 0.4, 0, 0.34, 0.34, 0.5, [246, 246, 240], 0], [0, 0.66, 0.26, 0.2, 0.26, 0.2, [246, 246, 240], 0], [0, 0.62, 0.4, 0.1, 0.06, 0.12, [240, 170, 40], 0],
      [0, 0.82, 0.26, 0.05, 0.1, 0.12, [210, 40, 40], 0], [0.19, 0.42, 0, 0.05, 0.2, 0.3, [230, 230, 224], 0], [-0.19, 0.42, 0, 0.05, 0.2, 0.3, [230, 230, 224], 0],
      [0, 0.52, -0.3, 0.2, 0.2, 0.08, [246, 246, 240], 0], [0.08, 0.12, 0, 0.05, 0.24, 0.05, [236, 192, 60], 1], [-0.08, 0.12, 0, 0.05, 0.24, 0.05, [236, 192, 60], -1]]
  }
};
const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));       // sRGB -> linear (como as texturas)
for (const t of Object.values(MOB_TYPES)) t.parts = t.parts.map((p) => p.slice(0, 6).concat([lin(p[6]), p[7]]));

const mobSolid = (x, y, z) => { const b = getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); return b === -1 || solid(b); };
const mobWater = (x, y, z) => getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) === 10;

function spawnMob(type, x, y, z) {
  const t = MOB_TYPES[type]; if (!t) return null;
  const m = { type, x, y, z, yaw: Math.random() * 6.28, vy: 0, kx: 0, kz: 0, hp: t.hp, hurtT: 0, panic: 0, timer: 0.5 + Math.random() * 2,
    moving: false, dirx: 0, dirz: 1, spd: t.speed, onGround: false, leg: Math.random() * 6, age: 0 };
  mobs.push(m);
  return m;
}

// move no eixo XZ; devolve false se bloqueado (parede alta, penhasco, água)
function mobTryMove(m, dx, dz, flee) {
  const t = MOB_TYPES[m.type], nx = m.x + dx, nz = m.z + dz, r = t.hw * 0.8;
  const pts = [[nx + r, nz + r], [nx - r, nz + r], [nx + r, nz - r], [nx - r, nz - r]];
  const hit = (yy) => pts.some((p) => mobSolid(p[0], yy, p[1]));
  if (hit(m.y + 0.05) || hit(m.y + t.h * 0.8)) {
    if (m.onGround && !hit(m.y + 1.05) && !hit(m.y + t.h + 1.0)) { m.vy = 7.6; }     // degrau de 1 bloco: pula (apice ~1,3 bloco)
    else return false;
    return false;
  }
  if (!flee && m.onGround) {
    if (mobWater(nx, m.y + 0.2, nz) || mobWater(nx, m.y - 0.5, nz)) return false;        // não entra na água (nem em lago raso)
    if (!mobSolid(nx, m.y - 0.5, nz) && !mobSolid(nx, m.y - 1.5, nz)) return false;      // não pula de penhasco (queda > 2)
  }
  m.x = nx; m.z = nz;
  return true;
}

function stepMob(m, dt) {
  const t = MOB_TYPES[m.type];
  m.timer -= dt;
  if (m.panic > 0) {                                           // fugindo do jogador
    m.panic -= dt;
    const ax = m.x - P.x, az = m.z - P.z, l = Math.hypot(ax, az) || 1;
    m.dirx = ax / l; m.dirz = az / l; m.moving = true; m.spd = t.speed * 3;
  } else if (m.timer <= 0) {                                   // passeia e para, aleatoriamente
    if (m.moving) { m.moving = false; m.timer = 1.5 + Math.random() * 3.5; }
    else { const a = Math.random() * Math.PI * 2; m.dirx = Math.sin(a); m.dirz = Math.cos(a); m.moving = Math.random() < 0.8; m.timer = 1.2 + Math.random() * 2.8; }
    m.spd = t.speed;
  }
  let vx = 0, vz = 0;
  if (m.moving) { vx = m.dirx * m.spd; vz = m.dirz * m.spd; m.yaw = Math.atan2(m.dirx, m.dirz); }
  vx += m.kx; vz += m.kz;
  const f = Math.pow(0.02, dt); m.kx *= f; m.kz *= f;
  const flee = m.panic > 0 || m.chase;                         // perseguindo (zumbi): pula de degraus altos e entra na água
  let blocked = false;
  if (Math.abs(vx) > 1e-4 && !mobTryMove(m, vx * dt, 0, flee)) blocked = true;
  if (Math.abs(vz) > 1e-4 && !mobTryMove(m, 0, vz * dt, flee)) blocked = true;
  if (blocked && m.moving && m.panic <= 0) m.timer = 0;        // escolhe outro rumo
  // gravidade, chão e água
  m.vy = Math.max(m.vy - 22 * dt, -30);
  let ny = m.y + m.vy * dt;
  if (m.vy <= 0) {
    const r = t.hw * 0.8;
    const supported = (gy) => mobSolid(m.x + r, gy, m.z + r) || mobSolid(m.x - r, gy, m.z + r) || mobSolid(m.x + r, gy, m.z - r) || mobSolid(m.x - r, gy, m.z - r) || mobSolid(m.x, gy, m.z);
    let landed = false;
    for (let gy = Math.floor(m.y - 0.001); gy >= Math.floor(ny - 0.001); gy--) {     // todas as camadas percorridas neste quadro
      if (supported(gy)) { ny = gy + 1; m.vy = 0; m.onGround = true; landed = true; break; }
    }
    if (!landed) m.onGround = false;
  } else {
    if (mobSolid(m.x, ny + t.h, m.z)) { m.vy = 0; ny = m.y; }
    m.onGround = false;
  }
  if (mobWater(m.x, ny + 0.3, m.z)) { m.vy = Math.max(m.vy, 1.8); m.onGround = false; }   // boia
  m.y = ny;
  if (m.moving && m.onGround) m.leg += Math.hypot(vx, vz) * dt * 4.5;
}

// arremessado (explosão, raio, buraco negro): voo balístico girando, quica nas paredes e no chão.
// Queda rápida demais (> 18 m/s, ~7 blocos) espatifa o animal (solta o item); água amortece. Pousa quando perde o embalo.
function launchMob(m, vx, vy, vz) { m.fly = true; m.vx = vx; m.vy = vy; m.vz = vz; m.spin = (Math.random() - 0.5) * 28; m.onGround = false; m.panic = 4; }
function stepFlyingMob(m, dt) {
  const t = MOB_TYPES[m.type], r = t.hw * 0.8;
  if (mobWater(m.x, m.y + 0.3, m.z)) { m.fly = false; m.vy = Math.max(m.vy, -2); m.kx = m.vx * 0.2; m.kz = m.vz * 0.2; return; }
  const hitAt = (x, y, z) => mobSolid(x + r, y, z + r) || mobSolid(x - r, y, z + r) || mobSolid(x + r, y, z - r) || mobSolid(x - r, y, z - r);
  m.vy = Math.max(m.vy - 22 * dt, -45);
  const drag = Math.pow(0.75, dt); m.vx *= drag; m.vz *= drag;
  m.yaw += (m.spin || 0) * dt; m.moving = true; m.leg += dt * 22;                       // gira e esperneia
  const nx = m.x + m.vx * dt;
  if (hitAt(nx, m.y + 0.1, m.z) || hitAt(nx, m.y + t.h * 0.9, m.z)) m.vx *= -0.4; else m.x = nx;
  const nz = m.z + m.vz * dt;
  if (hitAt(m.x, m.y + 0.1, nz) || hitAt(m.x, m.y + t.h * 0.9, nz)) m.vz *= -0.4; else m.z = nz;
  const ny = m.y + m.vy * dt;
  m.onGround = false;
  if (m.vy <= 0) {
    for (let gy = Math.floor(m.y - 0.001); gy >= Math.floor(ny - 0.001); gy--) {          // todas as camadas percorridas (não atravessa o chão em alta velocidade)
      if (!hitAt(m.x, gy + 0.5, m.z)) continue;
      const impact = -m.vy;
      m.y = gy + 1;
      if (impact > 18) { m.fly = false; attackMob(m, 999, m.x, m.z); return; }           // espatifou
      if (impact > 4) { m.vy = impact * 0.35; m.vx *= 0.7; m.vz *= 0.7; }                 // quica
      else { m.vy = 0; m.vx *= 0.5; m.vz *= 0.5; m.onGround = true; if (Math.hypot(m.vx, m.vz) < 1.5) { m.fly = false; m.kx = m.kz = 0; m.moving = false; m.timer = 0.5; } }
      return;
    }
  } else if (hitAt(m.x, ny + t.h, m.z)) { m.vy *= -0.3; return; }
  m.y = ny;
}

function updateMobs(dt) {
  dt = Math.min(dt, 0.05);
  attackCool -= dt;
  trySpawnMobs(dt);
  if (typeof trySpawnZombies === 'function') trySpawnZombies(dt);                       // zumbis de dia e de noite (zombies.js)
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    m.age += dt; m.hurtT = Math.max(0, m.hurtT - dt);
    const dx = m.x - P.x, dz = m.z - P.z;
    if (dx * dx + dz * dz > MOB_DESPAWN * MOB_DESPAWN || m.y < -10) { mobs.splice(i, 1); continue; }
    if (getBlock(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z)) === -1) continue;       // chunk descarregado: congela
    if (m.fly) { stepFlyingMob(m, dt); continue; }                                           // arremessado por uma arma (weapons.js)
    if (m.type === 'zombie' && typeof stepZombie === 'function') stepZombie(m, dt);        // persegue e ataca (zombies.js)
    stepMob(m, dt);
  }
  separateMobs();
}

/* ---------- cada um ocupa o seu espaço: empurra os que se sobrepõem (bicho com bicho e bicho com o jogador) ----------
   Círculos no plano XZ com o raio de cada tipo; só se as alturas se cruzam. A correção é dividida pela metade entre os dois
   (o jogador não é empurrado: o bicho sai inteiro) e só anda se o lugar novo estiver livre, então ninguém entra na parede. */
const PLAYER_R = 0.3;
function mobFree(m, x, z) {
  const t = MOB_TYPES[m.type], r = t.hw * 0.8;
  for (const [px, pz] of [[x + r, z + r], [x - r, z + r], [x + r, z - r], [x - r, z - r]]) if (mobSolid(px, m.y + 0.05, pz) || mobSolid(px, m.y + t.h * 0.8, pz)) return false;
  return true;
}
function mobNudge(m, dx, dz) {
  if (mobFree(m, m.x + dx, m.z + dz)) { m.x += dx; m.z += dz; return; }
  if (mobFree(m, m.x + dx, m.z)) m.x += dx; else if (mobFree(m, m.x, m.z + dz)) m.z += dz;   // desliza na parede
}
function separateMobs() {
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < mobs.length; i++) {
      const a = mobs[i], ta = MOB_TYPES[a.type];
      for (let j = i + 1; j < mobs.length; j++) {
        const b = mobs[j], tb = MOB_TYPES[b.type];
        if (a.y > b.y + tb.h || b.y > a.y + ta.h) continue;
        let dx = b.x - a.x, dz = b.z - a.z; const min = ta.hw + tb.hw, d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2); if (d < 1e-4) { const ang = Math.random() * 6.283; dx = Math.cos(ang); dz = Math.sin(ang); d = 1; } else { dx /= d; dz /= d; }
        const push = (min - Math.min(d, min)) / 2;
        mobNudge(a, -dx * push, -dz * push); mobNudge(b, dx * push, dz * push);
      }
      if (a.y > P.y + 1.8 || P.y > a.y + ta.h) continue;                              // jogador: o bicho sai do lugar dele
      let dx = a.x - P.x, dz = a.z - P.z; const min = ta.hw + PLAYER_R + (ta.skin ? 0.35 : 0), d = Math.hypot(dx, dz);   // humanoide curvado: a cabeça vem para a frente, não entra na câmera
      if (d >= min) continue;
      if (d < 1e-4) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
      mobNudge(a, dx * (min - d), dz * (min - d));
    }
  }
}

/* ---------- aparecer ---------- */
const mobMax = () => (typeof Q !== 'undefined' && Q.mobMax !== undefined) ? Q.mobMax : 10;
function mobSurface(x, z) {                                     // y para nascer sobre grama com 2 blocos livres em cima, ou -1
  for (let y = 94; y > 1; y--) {
    const b = getBlock(x, y, z);
    if (b === -1) return -1;                                    // chunk não carregado
    if (b === 0 || b === 6 || isPlant(b)) continue;             // ar, folhas e plantas não contam como chão
    const up = getBlock(x, y + 1, z), up2 = getBlock(x, y + 2, z);
    return (b === 1 && (up === 0 || isPlant(up)) && up2 === 0) ? y + 1 : -1;
  }
  return -1;
}
function trySpawnMobs(dt) {
  mobSpawnT -= dt;
  if (mobSpawnT > 0) return;
  mobSpawnT = 2.5 + Math.random() * 2;
  if (mobs.length >= mobMax() || Math.sin(timeA) < 0.05) return;                      // só de dia
  const a = Math.random() * Math.PI * 2, r = MOB_SPAWN_MIN + Math.random() * (MOB_SPAWN_MAX - MOB_SPAWN_MIN);
  const x = Math.floor(P.x + Math.sin(a) * r), z = Math.floor(P.z + Math.cos(a) * r);
  const y = mobSurface(x, z);
  if (y < 0) return;
  const roll = Math.random(), type = roll < 0.4 ? 'sheep' : roll < 0.75 ? 'pig' : 'chicken';
  const n = 1 + Math.floor(Math.random() * 3);                                         // pequenos grupos
  for (let i = 0; i < n && mobs.length < mobMax(); i++) {
    const gx = x + (Math.random() - 0.5) * 3, gz = z + (Math.random() - 0.5) * 3, gy = mobSurface(Math.floor(gx), Math.floor(gz));
    if (gy >= 0) spawnMob(type, gx, gy, gz);
  }
}

/* ---------- combate ---------- */
// raio x caixa de cada animal: devolve o mais próximo dentro de maxD
function pickMob(ox, oy, oz, dx, dy, dz, maxD) {
  let best = null;
  for (const m of mobs) {
    const t = MOB_TYPES[m.type];
    const lo = [m.x - t.hw, m.y, m.z - t.hw], hi = [m.x + t.hw, m.y + t.h, m.z + t.hw], o = [ox, oy, oz], d = [dx, dy, dz];
    let t0 = 0, t1 = maxD, ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) ok = false; continue; }
      let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k];
      if (a > b) { const s = a; a = b; b = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) ok = false;
    }
    if (ok && (!best || t0 < best.t)) best = { m, t: t0 };
  }
  return best;
}
const mobDamage = () => (creative ? 99 : (selTool() ? (selTool().k === 'sword' ? 4 + selTool().t * 1.5 : 3 + selTool().t) : 2));
function attackMob(m, dmg, fromX, fromZ) {
  m.hp -= dmg; m.hurtT = 0.3; m.panic = 3;
  const ax = m.x - fromX, az = m.z - fromZ, l = Math.hypot(ax, az) || 1;
  m.kx = ax / l * 5; m.kz = az / l * 5; m.vy = Math.max(m.vy, 4.5);
  puff(300, 0.16, 0.5, 1.2);
  if (m.hp <= 0) {
    const d = MOB_TYPES[m.type].drop, n = d[1] + Math.floor(Math.random() * (d[2] - d[1] + 1));
    spawnDrop(d[0], n, m.x, m.y + 0.5, m.z);
    if (m.type === 'zombie' && Math.random() < 0.35) spawnDrop(153 + Math.floor(Math.random() * 4), 2 + Math.floor(Math.random() * 4), m.x, m.y + 0.8, m.z);   // às vezes munição
    puff(180, 0.35, 0.6, 0.8);
    const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1);
    return true;
  }
  return false;
}

/* ---------- renderização: todas as caixas num único buffer ---------- */
const QUAD = [0, 1, 2, 0, 2, 3];
const BOX_FACES = [[0.8, [1, 5, 7, 3]], [0.8, [0, 2, 6, 4]], [1.0, [2, 3, 7, 6]], [0.55, [0, 4, 5, 1]], [0.7, [4, 6, 7, 5]], [0.7, [0, 1, 3, 2]]];
const MOB_VERTS_PER_PART = 36, MOB_MAXV = 120 * 14 * MOB_VERTS_PER_PART;
const mobBuf = new Float32Array(MOB_MAXV * 6), corner = new Float32Array(24);
// escreve os vértices do animal em `out` a partir de `n`; posições relativas ao olho (ex, ey, ez)
function mobVerts(m, out, n, ex, ey, ez) {
  const t = MOB_TYPES[m.type], cy = Math.cos(m.yaw), sy = Math.sin(m.yaw), tint = m.hurtT > 0 ? 0.55 : 0;
  for (const p of t.parts) {
    const swing = p[7] && m.moving ? Math.sin(m.leg) * 0.75 * p[7] : 0, ca = Math.cos(swing), sa = Math.sin(swing), py = p[1] + p[4] / 2;
    for (let i = 0; i < 8; i++) {
      let lx = p[0] + ((i & 1) ? p[3] : -p[3]) / 2, ly = p[1] + ((i & 2) ? p[4] : -p[4]) / 2, lz = p[2] + ((i & 4) ? p[5] : -p[5]) / 2;
      if (swing) { const ry = ly - py, rz = lz - p[2]; ly = py + ry * ca - rz * sa; lz = p[2] + ry * sa + rz * ca; }   // balanço da perna (eixo X no quadril)
      corner[i * 3] = m.x + lx * cy + lz * sy - ex; corner[i * 3 + 1] = m.y + ly - ey; corner[i * 3 + 2] = m.z - lx * sy + lz * cy - ez;
    }
    const c = p[6], r0 = c[0] * (1 - tint) + tint, g0 = c[1] * (1 - tint) + 0.15 * tint, b0 = c[2] * (1 - tint) + 0.15 * tint;
    for (let fi = 0; fi < 6; fi++) {
      const shade = BOX_FACES[fi][0], f = BOX_FACES[fi][1];
      for (let q = 0; q < 6; q++) {
        const ci = f[QUAD[q]] * 3;
        out[n++] = corner[ci]; out[n++] = corner[ci + 1]; out[n++] = corner[ci + 2];
        out[n++] = r0 * shade; out[n++] = g0 * shade; out[n++] = b0 * shade;
      }
    }
  }
  return n;
}

let progMob = null, UM = null, mobVAO = null, mobVBO = null;
function initMobGL() {
  progMob = program(`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aCol;
uniform mat4 uVP; out vec3 vCol; out float vDist;
void main(){ gl_Position = uVP * vec4(aPos, 1.0); vCol = aCol; vDist = length(aPos); }`, `#version 300 es
precision highp float;
${GLSL_COMMON}
${GLSL_GRADE}
uniform vec3 uLight, uFogC; uniform vec2 uFogR;
in vec3 vCol; in float vDist; out vec4 o;
void main(){
  float f = 1.0 - (1.0 - smoothstep(uFogR.x, uFogR.y, vDist)) * exp(-vDist * 0.0007);
  o = vec4(grade(mix(vCol * uLight, uFogC, f)), 1.0);
}`);
  UM = uniforms(progMob, ['uVP', 'uLight', 'uFogC', 'uFogR', 'uSeed']);
  mobVAO = gl.createVertexArray(); gl.bindVertexArray(mobVAO);
  mobVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mobVBO);
  gl.bufferData(gl.ARRAY_BUFFER, mobBuf.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);
}
function drawMobs(VP, ex, ey, ez, light, fogC, fogNear, fogFar, seed) {
  if (!mobs.length) return;
  if (!progMob) initMobGL();
  let n = 0;
  for (const m of mobs) { if (MOB_TYPES[m.type].skin) continue; if (n + MOB_VERTS_PER_PART * MOB_TYPES[m.type].parts.length * 6 > mobBuf.length) break; n = mobVerts(m, mobBuf, n, ex, ey, ez); }
  if (!n) return;
  gl.useProgram(progMob);
  gl.uniformMatrix4fv(UM.uVP, false, VP);
  gl.uniform3f(UM.uLight, light[0], light[1], light[2]); gl.uniform3f(UM.uFogC, fogC[0], fogC[1], fogC[2]);
  gl.uniform2f(UM.uFogR, fogNear, fogFar); gl.uniform1f(UM.uSeed, seed);
  gl.bindVertexArray(mobVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, mobVBO);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, mobBuf, 0, n);
  gl.disable(gl.CULL_FACE);
  gl.drawArrays(gl.TRIANGLES, 0, n / 6);
  gl.bindVertexArray(null);
}
