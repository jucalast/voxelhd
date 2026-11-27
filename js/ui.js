'use strict';
/* ui.js — HUD: hotbar, avisos e UI de inventário/fabricação */
/* ---- HUD: hotbar mostra os primeiros 9 itens do inventário ---- */
const hotbar = document.getElementById('hotbar'), slots = [];
let sel = 0;
for (let i = 0; i < 9; i++) {
  const d = document.createElement('div'); d.className = 'slot';
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const n = document.createElement('i'); n.textContent = i + 1;
  const cnt = document.createElement('b');
  d.append(c, n, cnt); hotbar.append(d); slots.push({ d, c, cnt });
  d.onclick = (e) => { e.stopPropagation(); setSel(i); };
}
function updateHotbar() {
  slots.forEach((s, i) => {
    const id = inv.order[i], g = s.c.getContext('2d');
    g.clearRect(0, 0, 32, 32);
    if (id !== undefined) { g.drawImage(iconOf(id), 0, 0); s.cnt.textContent = creative ? '' : (inv.n[id] > 1 ? inv.n[id] : ''); s.d.title = NAMES[id]; }
    else { s.cnt.textContent = ''; s.d.title = ''; }
    s.d.classList.toggle('sel', i === sel);
  });
}
function setSel(i) { sel = (i + 9) % 9; updateHotbar(); }
const selItem = () => inv.order[sel];
const selTool = () => TOOL[selItem()] || null;

const toastEl = document.getElementById('toast');
function toast(msg) {
  const d = document.createElement('div'); d.textContent = msg; toastEl.append(d);
  while (toastEl.children.length > 4) toastEl.firstChild.remove();
  setTimeout(() => d.remove(), 2400);
}

/* ---- UI de inventário + fabricação ---- */
const invEl = document.getElementById('inv');
let uiOpen = false, uiTab = 'craft';
function nearStation(id) {
  const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
  for (let dy = -3; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) if (getBlock(px + dx, py + dy, pz + dz) === id) return true;
  return false;
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function doCraft(r) {
  if (!creative) for (const k in r.need) if (!invHas(+k, r.need[k])) return;
  if (!creative) for (const k in r.need) invTake(+k, r.need[k]);
  invAdd(r.out[0], r.out[1]);
  puff(1400, 0.12, 0.5, 1.2);
  toast('Fabricado: ' + r.out[1] + '× ' + NAMES[r.out[0]]);
  renderUI();
}
function renderUI() {
  invEl.innerHTML = '';
  const panel = el('div', 'panel'); invEl.append(panel);
  const head = el('div', 'head');
  head.append(el('b', '', 'Inventário'));
  const bC = el('button', uiTab === 'craft' ? 'on' : '', 'Fabricação'); bC.onclick = () => { uiTab = 'craft'; renderUI(); };
  const bK = el('button', uiTab === 'crea' ? 'on' : '', 'Criativo'); bK.onclick = () => { uiTab = 'crea'; renderUI(); };
  const sp = el('div', 'sp');
  const bM = el('button', '', creative ? 'Modo: Criativo' : 'Modo: Sobrevivência'); bM.onclick = () => { creative = !creative; toast(creative ? 'Modo criativo' : 'Modo sobrevivência'); updateHotbar(); renderUI(); };
  const bX = el('button', '', 'Fechar (E)'); bX.onclick = closeUI;
  head.append(bC, bK, sp, bM, bX); panel.append(head);
  const body = el('div', 'body'); panel.append(body);
  const left = el('div', 'col left'), right = el('div', 'col right'); body.append(left, right);

  left.append(el('h3', '', 'Seus itens'));
  const grid = el('div', 'grid'); left.append(grid);
  if (!inv.order.length) left.append(el('p', '', 'Vazio. Quebre um tronco de árvore para começar!'));
  for (const id of inv.order) {
    const cell = el('div', 'cell'); cell.title = NAMES[id]; cell.append(iconEl(id));
    if (!creative || inv.n[id] > 1) cell.append(el('b', '', inv.n[id]));
    grid.append(cell);
  }

  if (uiTab === 'craft') {
    right.append(el('h3', '', 'Receitas'));
    const near = { 18: nearStation(18), 19: nearStation(19) };
    for (const r of RECIPES) {
      const okIng = creative || Object.keys(r.need).every((k) => invHas(+k, r.need[k]));
      const okSt = !r.st || near[r.st] || creative;
      const row = el('div', 'rec');
      row.append(iconEl(r.out[0]));
      const nm = el('div', 'nm', (r.out[1] > 1 ? r.out[1] + '× ' : '') + (r.name || NAMES[r.out[0]]));
      if (r.st) { const sm = el('small', '', 'precisa de ' + STATION_NAME[r.st] + (okSt ? ' ✓' : ' (por perto)')); sm.style.color = okSt ? '#b9f0a0' : '#ff9a8a'; nm.append(sm); }
      row.append(nm);
      const ing = el('div', 'ing');
      for (const k in r.need) { const have = inv.n[k] || 0, sp2 = el('span', have >= r.need[k] ? 'ok' : 'no'); sp2.append(iconEl(+k), document.createTextNode(r.need[k] + ' (' + have + ')')); ing.append(sp2); }
      row.append(ing);
      const b = el('button', '', 'Fabricar'); b.disabled = !(okIng && okSt); b.onclick = () => doCraft(r);
      row.append(b); right.append(row);
    }
  } else {
    right.append(el('h3', '', 'Pegar itens (clique)'));
    const g2 = el('div', 'grid'); g2.style.gridTemplateColumns = 'repeat(8,1fr)'; right.append(g2);
    const all = [...Object.keys(BLK).map(Number).filter((id) => id !== 10), ...Object.keys(NAMES).map(Number).filter((id) => id >= 100)];
    for (const id of all) {
      const cell = el('div', 'cell pick'); cell.title = NAMES[id]; cell.append(iconEl(id));
      cell.onclick = () => { invAdd(id, id >= 110 ? 1 : 64); renderUI(); };
      g2.append(cell);
    }
  }
}
function openUI() { uiOpen = true; uiTab = 'craft'; renderUI(); invEl.style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); menu.style.display = 'none'; }
function closeUI() { uiOpen = false; invEl.style.display = 'none'; if (touchMode) { locked = true; document.body.classList.add('playing'); } else if (!locked) menu.style.display = 'flex'; }
