'use strict';
/* map.js — mapa do mundo (tecla N ou botão "Mapa" no menu).
   O terreno visto de cima vem do próprio gerador (worker, mensagem 'map'): mostra também lugares ainda não visitados.
   Por cima entram as construções dos chunks já carregados. Clique = teletransporte (o chão é achado quando o terreno carrega);
   arrastar = mover; roda = zoom. Marcadores: início do mundo, lugares que vêm com o mundo (world.marks) e os do jogador (salvos no mundo). */
const MAP = { open: false, scale: 4, cx: 0, cz: 0, req: 0, img: null, x0: 0, z0: 0, step: 4, el: null, cv: null, off: null, drag: null, hover: null, busy: false };
const MAP_N = 220, MAP_PX = 640, MAP_SCALES = [1, 2, 4, 8, 16, 32];
const TP = { pending: null };

function mapBuild() {
  if (MAP.el) return;
  const st = document.createElement('style');
  st.textContent = `#mapa{position:fixed;inset:0;background:rgba(8,10,14,.82);display:none;align-items:center;justify-content:center;z-index:60;font-family:inherit;color:#eee}
#mapa .mp{display:flex;gap:14px;background:#1d1a17;border:3px solid #5a4632;border-radius:6px;padding:12px;box-shadow:0 10px 40px #000a}
#mapa canvas{width:${MAP_PX}px;height:${MAP_PX}px;max-width:70vmin;max-height:70vmin;image-rendering:pixelated;cursor:crosshair;border:2px solid #000;background:#123}
#mapa .side{width:230px;display:flex;flex-direction:column;gap:8px;font-size:13px}
#mapa h3{margin:0;font-size:16px;letter-spacing:2px;color:#ffd98a}
#mapa .row{display:flex;gap:6px;align-items:center}
#mapa button{background:#3b3228;color:#f2e6d0;border:2px solid #5a4632;border-radius:4px;padding:5px 8px;cursor:pointer;font:inherit}
#mapa button:hover{background:#4d4134}
#mapa .marks{display:flex;flex-direction:column;gap:4px;max-height:260px;overflow:auto}
#mapa .mk{display:flex;gap:4px}#mapa .mk button:first-child{flex:1;text-align:left}
#mapa input{flex:1;min-width:0;background:#0f0d0b;color:#eee;border:2px solid #5a4632;border-radius:4px;padding:4px}
#mapa .hint{color:#b9ab95;font-size:12px;line-height:1.4}`;
  document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'mapa';
  el.innerHTML = `<div class="mp"><canvas width="${MAP_PX}" height="${MAP_PX}"></canvas><div class="side">
<div class="row" style="justify-content:space-between"><h3>MAPA</h3><button data-a="close">✕</button></div>
<div class="row"><button data-a="out">−</button><span class="zl" style="flex:1;text-align:center"></span><button data-a="in">+</button><button data-a="me">Eu</button></div>
<div class="pos"></div><div class="hov" style="color:#ffd98a;min-height:16px"></div>
<b>Marcadores</b><div class="marks"></div>
<div class="row"><input placeholder="Nome do lugar" maxlength="24"><button data-a="mark">Marcar aqui</button></div>
<div class="hint">Clique no mapa para se teletransportar · arraste para mover · roda do mouse = zoom · N ou Esc fecha</div></div></div>`;
  document.body.appendChild(el);
  MAP.el = el; MAP.cv = el.querySelector('canvas'); MAP.off = document.createElement('canvas'); MAP.off.width = MAP.off.height = MAP_N;
  el.addEventListener('click', (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (a === 'close') closeMap();
    else if (a === 'in' || a === 'out') mapZoom(a === 'in' ? -1 : 1);
    else if (a === 'me') { MAP.cx = Math.floor(P.x); MAP.cz = Math.floor(P.z); mapRequest(); }
    else if (a === 'mark') {
      const inp = el.querySelector('input'), n = (inp.value || '').trim() || ('Lugar ' + ((currentWorld.marks || []).length + 1));
      (currentWorld.marks = currentWorld.marks || []).push({ n: n.replace(/[<>&]/g, ''), x: P.x, y: P.y, z: P.z, mine: true });
      inp.value = ''; dirtySave = true; mapList(); mapDraw(); toast('Marcador criado: ' + n);
    }
  });
  const toWorld = (e) => { const r = MAP.cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fz = (e.clientY - r.top) / r.height; return [MAP.x0 + fx * MAP_N * MAP.step, MAP.z0 + fz * MAP_N * MAP.step]; };
  MAP.cv.addEventListener('mousedown', (e) => { MAP.drag = { x: e.clientX, y: e.clientY, cx: MAP.cx, cz: MAP.cz, moved: false }; });
  window.addEventListener('mousemove', (e) => {
    if (!MAP.open) return;
    if (MAP.drag) {
      const r = MAP.cv.getBoundingClientRect(), k = MAP_N * MAP.step / r.width, dx = e.clientX - MAP.drag.x, dy = e.clientY - MAP.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) MAP.drag.moved = true;
      if (MAP.drag.moved) { MAP.cx = Math.round(MAP.drag.cx - dx * k); MAP.cz = Math.round(MAP.drag.cz - dy * k); mapDraw(); }
    }
    if (e.target === MAP.cv) { const [x, z] = toWorld(e); MAP.hover = [Math.floor(x), Math.floor(z)]; MAP.el.querySelector('.hov').textContent = 'Clique para ir a x ' + MAP.hover[0] + ', z ' + MAP.hover[1]; }
  });
  window.addEventListener('mouseup', (e) => {
    if (!MAP.open || !MAP.drag) return;
    const d = MAP.drag; MAP.drag = null;
    if (d.moved) { mapRequest(); return; }
    if (e.target === MAP.cv) { const [x, z] = toWorld(e); teleportTo(Math.floor(x), Math.floor(z)); }
  });
  MAP.cv.addEventListener('wheel', (e) => { e.preventDefault(); mapZoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
}
function mapZoom(dir) {
  const i = Math.max(0, Math.min(MAP_SCALES.length - 1, MAP_SCALES.indexOf(MAP.scale) + dir));
  if (MAP_SCALES[i] !== MAP.scale) { MAP.scale = MAP_SCALES[i]; mapRequest(); }
}
function mapMarks() {
  const list = [{ n: 'Início do mundo', x: 8.5, z: 8.5 }];
  for (const m of (currentWorld && currentWorld.marks) || []) list.push(m);
  return list;
}
function mapList() {
  const box = MAP.el.querySelector('.marks'); box.innerHTML = '';
  for (const m of mapMarks()) {
    const row = document.createElement('div'); row.className = 'mk';
    const go = document.createElement('button'); go.textContent = '📍 ' + m.n; go.onclick = () => teleportTo(Math.floor(m.x), Math.floor(m.z), m.y);
    row.append(go);
    if (m.mine) { const del = document.createElement('button'); del.textContent = '✕'; del.title = 'Apagar marcador'; del.onclick = () => { currentWorld.marks = currentWorld.marks.filter((q) => q !== m); dirtySave = true; mapList(); mapDraw(); }; row.append(del); }
    box.append(row);
  }
}
function openMap() {
  if (!ready || !currentWorld) return;
  mapBuild();
  MAP.open = true; uiOpen = true;
  MAP.cx = Math.floor(P.x); MAP.cz = Math.floor(P.z);
  if (document.pointerLockElement) document.exitPointerLock();
  menu.style.display = 'none'; MAP.el.style.display = 'flex';
  mapList(); mapRequest();
}
function closeMap() {
  if (!MAP.open) return;
  MAP.open = false; uiOpen = false; MAP.drag = null; MAP.el.style.display = 'none';
  if (touchMode) { locked = true; document.body.classList.add('playing'); return; }
  try { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch (e) { /* ignora */ }
  setTimeout(() => { if (!locked && !uiOpen) menu.style.display = 'flex'; }, 450);
}
function mapRequest() {
  const s = MAP.scale;
  MAP.req++; MAP.busy = true; mapDraw();
  post({ t: 'map', id: MAP.req, x0: MAP.cx - (MAP_N >> 1) * s, z0: MAP.cz - (MAP_N >> 1) * s, step: s, n: MAP_N, seed: worldSeed, gv: worldGen });
}
function mapResult(m) {
  if (m.id !== MAP.req) return;
  MAP.busy = false; MAP.x0 = m.x0; MAP.z0 = m.z0; MAP.step = m.step;
  MAP.img = new ImageData(new Uint8ClampedArray(m.px), m.n, m.n);
  mapDraw();
}
// o que foi construído (não é terreno natural) aparece claro por cima do mapa
const MAP_NATURAL = new Set([0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15, 20, 21, 22, 23, 24, 31, 32]);
function mapBuilt(id) {
  if (MAP_NATURAL.has(id) || isPlant(id) || MD.snowK[id] || MD.floaty[id]) return false;
  const n = MD.nm[id] || '';
  return !/^(Tronco|Folhas|Barro|Argila|Lama|Terra|Areia|Arenito|Calcário|Granito|Diorito|Andesito|Basalto|Obsidiana|Gelo|Bloco de musgo)/.test(n);
}
function mapDraw() {
  if (!MAP.open) return;
  const g = MAP.cv.getContext('2d'), W = MAP_PX;
  g.imageSmoothingEnabled = false; g.fillStyle = '#10161c'; g.fillRect(0, 0, W, W);
  // o mapa gerado (pode estar deslocado enquanto se arrasta: desenha na posição certa)
  const s = MAP.step, k = W / (MAP_N * MAP.scale), vx0 = MAP.cx - (MAP_N >> 1) * MAP.scale, vz0 = MAP.cz - (MAP_N >> 1) * MAP.scale;
  if (MAP.img) {
    MAP.off.getContext('2d').putImageData(MAP.img, 0, 0);
    g.drawImage(MAP.off, (MAP.x0 - vx0) * k, (MAP.z0 - vz0) * k, MAP_N * s * k, MAP_N * s * k);
  }
  // construções dos chunks carregados
  if (MAP.scale <= 8) {
    const step = Math.max(1, MAP.scale >> 1), sz = Math.max(1, step * k);
    for (const ch of chunks.values()) {
      if (!ch.data) continue;
      const bx = ch.cx * 16, bz = ch.cz * 16;
      if (bx + 16 < vx0 || bz + 16 < vz0 || bx > vx0 + MAP_N * MAP.scale || bz > vz0 + MAP_N * MAP.scale) continue;
      for (let lz = 0; lz < 16; lz += step) for (let lx = 0; lx < 16; lx += step) {
        let y = H - 1, id = 0;
        for (; y > 0; y--) { id = ch.data[(y * 16 + lz) * 16 + lx]; if (id !== 0 && !isPlant(id) && !MD.snowK[id]) break; }
        if (!mapBuilt(id)) continue;
        g.fillStyle = id === 9 || /vidro|Vidro/.test(MD.nm[id] || '') ? '#bfe3f2' : id === 10 ? '#3c78c8' : (MD.nm[id] || '').startsWith('Deck') ? '#a8744a' : '#f1ebe0';
        g.fillRect((bx + lx - vx0) * k, (bz + lz - vz0) * k, sz, sz);
      }
    }
  }
  // marcadores
  g.font = 'bold 12px monospace'; g.textAlign = 'center';
  for (const m of mapMarks()) {
    const x = (m.x - vx0) * k, y = (m.z - vz0) * k;
    if (x < -40 || y < -40 || x > W + 40 || y > W + 40) continue;
    g.fillStyle = m.mine ? '#ffcf3a' : '#ff5a4a'; g.beginPath(); g.arc(x, y - 8, 6, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 4, y - 5); g.lineTo(x + 4, y - 5); g.lineTo(x, y + 2); g.fill();
    g.fillStyle = '#000a'; g.fillText(m.n, x + 1, y - 17); g.fillStyle = '#fff'; g.fillText(m.n, x, y - 18);
  }
  // o jogador (seta na direção do olhar)
  const px = (P.x - vx0) * k, pz = (P.z - vz0) * k, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  g.save(); g.translate(px, pz); g.rotate(Math.atan2(fz, fx) + Math.PI / 2);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
  if (MAP.busy) { g.fillStyle = '#000a'; g.fillRect(W / 2 - 80, W - 30, 160, 22); g.fillStyle = '#ffd98a'; g.fillText('Gerando mapa…', W / 2, W - 15); }
  MAP.el.querySelector('.zl').textContent = MAP.scale + ' bloco' + (MAP.scale > 1 ? 's' : '') + '/pixel';
  MAP.el.querySelector('.pos').textContent = 'Você: x ' + Math.floor(P.x) + ', y ' + Math.floor(P.y) + ', z ' + Math.floor(P.z);
}
// teletransporte: se o lugar ainda não carregou, espera voando parado e depois pousa no chão
function teleportTo(x, z, y) {
  closeMap();
  P.vx = P.vy = P.vz = 0;
  P.x = x + 0.5; P.z = z + 0.5;
  if (y !== undefined) { P.y = y; TP.pending = null; }
  else { TP.pending = { x, z, fly: P.fly, t: 0 }; P.fly = true; P.y = Math.max(P.y, 70); }
  toast('Teletransporte para x ' + x + ', z ' + z);
  dirtySave = true;
}
function mapTick(dt) {
  if (MAP.open) { MAP.redraw = (MAP.redraw || 0) - dt; if (MAP.redraw <= 0) { MAP.redraw = 0.5; mapDraw(); } }
  const t = TP.pending; if (!t) return;
  t.t += dt; P.x = t.x + 0.5; P.z = t.z + 0.5; P.vx = P.vz = 0; P.vy = 0;
  if (getBlock(t.x, 1, t.z) === -1) { if (t.t > 20) { TP.pending = null; toast('Lugar ainda carregando: você ficou voando'); } return; }
  let y = H - 1; for (; y > 0; y--) { const b = getBlock(t.x, y, t.z); if (b !== 0 && !isPlant(b) && !MD.snowK[b]) break; }
  P.y = y + 1.01; P.fly = t.fly; TP.pending = null;
}

// botão "Mapa" no menu de pausa
{ const b = document.getElementById('btn-map'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); if (ready) openMap(); else toast('Espere o mundo carregar'); }); }
