'use strict';
/* gadgets.js — itens utilitários: bússola, relógio e balde (pega/solta água) */
const gadgetEl = document.getElementById('gadget');
const COMPASS_DIRS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

// texto do relógio/bússola segurando o item (vazio = esconde)
function gadgetText() {
  const id = selItem();
  if (id === 128) {
    const hour = ((timeA / (Math.PI * 2) * 24 + 6) % 24 + 24) % 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    return '\u{1F552} ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (hour >= 6 && hour < 18 ? ' \u00b7 dia' : ' \u00b7 noite');
  }
  if (id === 127) {
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);                       // frente do jogador: -z = norte
    const deg = (Math.atan2(fx, -fz) * 180 / Math.PI + 360) % 360, dir = COMPASS_DIRS[Math.round(deg / 45) % 8];
    const arrow = (tx, tz) => {                                                // seta relativa ao olhar
      const a = Math.atan2(tx - P.x, -(tz - P.z)) - Math.atan2(fx, -fz), r = (a * 180 / Math.PI + 540) % 360 - 180;
      return ['\u2191', '\u2197', '\u2192', '\u2198', '\u2193', '\u2199', '\u2190', '\u2196'][Math.round(((r + 360) % 360) / 45) % 8];
    };
    let s = '\u{1F9ED} ' + dir + ' ' + Math.round(deg) + '\u00b0  \u00b7  XYZ ' + Math.floor(P.x) + ' ' + Math.floor(P.y) + ' ' + Math.floor(P.z);
    s += '  \u00b7  origem ' + arrow(8, 8) + ' ' + Math.round(Math.hypot(P.x - 8, P.z - 8)) + ' m';
    return s;
  }
  return '';
}
function updateGadget() {
  if (!gadgetEl) return;
  const t = locked ? gadgetText() : '';
  if (t) { gadgetEl.textContent = t; gadgetEl.style.display = 'block'; } else gadgetEl.style.display = 'none';
}

// balde: primeira água (fonte) no raio da mira, até 5 blocos; água corrente não pode ser pega
function bucketWaterTarget(d) {
  const ox = P.x, oy = P.y + EYE, oz = P.z;
  for (let t = 0; t <= 5; t += 0.08) {
    const x = Math.floor(ox + d[0] * t), y = Math.floor(oy + d[1] * t), z = Math.floor(oz + d[2] * t), b = getBlock(x, y, z);
    if (b === 10) return flow.has(fk(x, y, z)) ? null : { x, y, z };
    if (b > 0 && !isPlant(b)) return null;
  }
  return null;
}
// devolve true se tratou o uso do balde
function useBucket(d) {
  const id = selItem();
  if (id !== 129 && id !== 130) return false;
  const swap = (nid) => { if (!creative) { inv.slots[sel] = mkStack(nid, 1); invChanged(); } };
  if (id === 129) {
    const w = bucketWaterTarget(d);
    if (w) { setBlock(w.x, w.y, w.z, 0); swap(130); puff(700, 0.2, 0.4, 0.9); toast('Balde cheio'); }
  } else if (target) {
    const { px: x, py: y, pz: z } = target;
    if (fluidFree(x, y, z)) { setBlock(x, y, z, 10); fluidPoke(x, y, z); swap(129); puff(500, 0.2, 0.4, 0.9); }
  }
  return true;
}
