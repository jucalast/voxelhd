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
  if (typeof updateDebris === 'function') updateDebris(dt);   // estilhaços (drops3d.js)
}

