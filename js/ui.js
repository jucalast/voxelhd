'use strict';
/* ui.js — HUD (barra rápida, avisos) e janela de inventário: arrastar-e-soltar, fabricação e paleta criativa */

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/* ---------- barra de durabilidade ---------- */
function durBar(s) {
  if (!s || s.dur === undefined) return null;
  const f = Math.max(0, Math.min(1, s.dur / maxDur(s.id)));
  if (f >= 1) return null;                                   // ferramenta nova não mostra barra
  const d = el('div', 'dur'), i = document.createElement('i');
  i.style.width = (f * 100) + '%'; i.style.background = f > 0.5 ? '#6bd35a' : f > 0.2 ? '#f0c040' : '#e5534b';
  d.append(i); return d;
}

/* ---------- barra rápida (HUD) ---------- */
const hotbar = document.getElementById('hotbar'), hslots = [];
const itemNameEl = document.getElementById('item-name');
let sel = 0, nameTimer = 0;
for (let i = 0; i < HOTBAR_SIZE; i++) {
  const d = el('div', 'hslot');
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const n = el('i', '', i + 1), cnt = el('b');
  d.append(c, n, cnt); hotbar.append(d); hslots.push({ d, c, cnt });
  d.onclick = (e) => {
    e.stopPropagation();
    if (touchMode && i === sel && !uiOpen && locked) { openUI(); return; }      // celular: tocar de novo no item escolhido = inventário
    setSel(i);
  };
}
function updateHotbar() {
  hslots.forEach((s, i) => {
    const it = inv.slots[i], g = s.c.getContext('2d');
    g.clearRect(0, 0, 32, 32);
    if (it) { g.drawImage(iconOf(it.id), 0, 0); s.cnt.textContent = it.count > 1 ? it.count : ''; s.d.title = NAMES[it.id]; }
    else { s.cnt.textContent = ''; s.d.title = ''; }
    const old = s.d.querySelector('.dur'); if (old) old.remove();
    const db = durBar(it); if (db) s.d.append(db);
    s.d.classList.toggle('sel', i === sel);
  });
}
// nome do item aparece acima da barra ao trocar de slot
function flashItemName() {
  if (!itemNameEl) return;
  const it = inv.slots[sel];
  clearTimeout(nameTimer);
  if (!it) { itemNameEl.classList.remove('show'); return; }
  itemNameEl.textContent = NAMES[it.id];
  itemNameEl.classList.add('show');
  nameTimer = setTimeout(() => itemNameEl.classList.remove('show'), 1600);
}
function setSel(i) { sel = (i + HOTBAR_SIZE) % HOTBAR_SIZE; updateHotbar(); flashItemName(); }
const selItem = () => (inv.slots[sel] ? inv.slots[sel].id : undefined);
const selTool = () => TOOL[selItem()] || null;

const toastEl = document.getElementById('toast');
function toast(msg) {
  const d = document.createElement('div'); d.textContent = msg; toastEl.append(d);
  while (toastEl.children.length > 4) toastEl.firstChild.remove();
  setTimeout(() => d.remove(), 2400);
}

/* ---------- descrição dos itens (tooltip) ---------- */
const TOOL_NAME = { pick: 'Picareta', axe: 'Machado', shovel: 'Pá' };
const TIER_NAME = ['', 'madeira', 'pedra', 'ferro', 'diamante'];
function itemInfo(id, dur) {
  const out = [];
  if (TOOL[id]) {
    const t = TOOL[id];
    out.push([TOOL_NAME[t.k] + ' de ' + TIER_NAME[t.t], 'sub']);
    out.push(['Velocidade ' + TOOL_SPEED[t.t] + '×', 'good']);
    const md = maxDur(id), cur = dur === undefined ? md : dur;
    out.push(['Durabilidade ' + cur + ' / ' + md, cur / md < 0.2 ? 'warn' : 'good']);
  } else if (GUNS[id]) {
    const g = GUNS[id], cur = dur === undefined ? g.mag : dur;
    out.push(['Arma de fogo ' + (g.auto ? 'automática' : 'semiautomática'), 'sub']);
    out.push(['Pente ' + cur + ' / ' + g.mag + ' · ' + NAMES[g.ammo], cur ? 'good' : 'warn']);
    out.push(['Dano ' + g.dmg + (g.pellets > 1 ? ' × ' + g.pellets + ' bagos' : '') + ' · alcance ' + g.range + ' m', 'dim']);
    out.push(['Clique direito mira' + (g.scope ? ' (luneta ' + g.zoom + '×)' : '') + ' · R recarrega · X lanterna', 'dim']);
  } else if (THROWN[id] || id === FLASHLIGHT || WEAPONS[id]) {
    out.push([THROWN[id] ? 'Arremessável · clique direito mostra a trajetória' : id === FLASHLIGHT ? 'Clique liga/desliga o facho' : 'Arma · segure o clique esquerdo', 'sub']);
  } else if (id === 106) {
    out.push(['Acende fogueiras e fornalhas', 'sub']);
  } else if (id < 100 || MD.blk[id] || MD.item[id]) {
    out.push([isPlant(id) ? 'Planta' : ITEM_CAT[id] ? ITEM_CAT[id] : 'Bloco', 'sub']);
    if (MD.item[id] && MD.item[id].wall) out.push(['Fixa na parede clicada', 'dim']);
    if (MD.item[id] && MD.item[id].door) out.push(['Ocupa ' + MD.item[id].cols + ' de largura × ' + MD.item[id].rows + ' de altura · clique abre', 'dim']);
    else if (MD.item[id] && MD.item[id].tall) out.push(['Ocupa 2 blocos de altura', 'dim']);
    else if (MD.item[id] && MD.item[id].prop && MD.item[id].pieces[0].length > 1) { const z = MD.item[id].size; out.push(['Ocupa ' + z[0] + '×' + z[2] + ' blocos de base e ' + z[1] + ' de altura', 'dim']); }
    if (MD.usage[id]) out.push(['Clique na frente para usar', 'good']);
    if (MD.item[id] && MD.item[id].rot) out.push(['A frente gira para você', 'dim']);
    if (MD.emit[id]) out.push(['Ilumina o ambiente', 'good']);
    if (HARD[id] !== undefined) out.push(['Dureza ' + HARD[id], 'dim']);
    if (BEST_TOOL[id]) out.push(['Melhor com ' + { pick: 'picareta', axe: 'machado', shovel: 'pá' }[BEST_TOOL[id]], 'dim']);
    if (MINTIER[id]) out.push(['Exige picareta nível ' + MINTIER[id], 'warn']);
  } else out.push(['Material', 'sub']);
  const mx = maxStack(id);
  if (mx > 1) out.push(['Pilha de até ' + mx, 'dim']);
  return out;
}

/* ---------- janela de inventário ---------- */
const invEl = document.getElementById('inv');
const cursorEl = document.getElementById('cursor-item');
const tipEl = document.getElementById('tip');
let uiOpen = false, uiTab = 'craft', cursorStack = null, craftSel = -1, craftCat = 'all', searchQ = '';
let hoverIdx = -1, mouseX = 0, mouseY = 0, palCat = 'Tudo', contOpen = null;   // contOpen: móvel de armazenamento aberto {key, slots, title}

function nearStation(id) {
  const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
  for (let dy = -3; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const q = getBlock(px + dx, py + dy, pz + dz); if (q === id || MD.station[q] === id) return true; }   // bancada: mesas e balcões · fornalha: fogão, cooktop, forno
  return false;
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function sfx(kind) {
  if (kind === 'pick') puff(1900, 0.04, 0.22, 2);
  else if (kind === 'drop') puff(1300, 0.05, 0.22, 2);
  else if (kind === 'craft') puff(1400, 0.12, 0.5, 1.2);
  else puff(900, 0.05, 0.16, 1.5);
}

/* --- ações sobre slots (comportamento de jogo: pegar, soltar, dividir, trocar, mover) --- */
function slotClick(i, btn, shift, arr) {
  arr = arr || inv.slots;
  const s = arr[i];
  if (shift && btn === 0 && !cursorStack) { quickMove(i, arr); return; }
  if (btn === 0) {
    if (!cursorStack) { if (s) { cursorStack = s; arr[i] = null; sfx('pick'); } }
    else if (!s) { arr[i] = cursorStack; cursorStack = null; sfx('drop'); }
    else if (s.id === cursorStack.id) {                                    // junta pilhas
      const mv = Math.min(maxStack(s.id) - s.count, cursorStack.count);
      s.count += mv; cursorStack.count -= mv; if (!cursorStack.count) cursorStack = null; sfx('drop');
    } else { arr[i] = cursorStack; cursorStack = s; sfx('pick'); }     // troca
  } else if (btn === 2) {
    if (!cursorStack) {                                                    // pega metade
      if (s) {
        if (s.count === 1) { cursorStack = s; arr[i] = null; }                    // item único (ex.: ferramenta): leva o objeto inteiro
        else { const take = Math.ceil(s.count / 2); cursorStack = { id: s.id, count: take }; s.count -= take; }
        sfx('pick');
      }
    } else if (!s) {
      if (cursorStack.count === 1) { arr[i] = cursorStack; cursorStack = null; }
      else { arr[i] = { id: cursorStack.id, count: 1 }; cursorStack.count--; }
      sfx('drop');
    }
    else if (s.id === cursorStack.id && s.count < maxStack(s.id)) { s.count++; if (--cursorStack.count <= 0) cursorStack = null; sfx('drop'); }
    else { arr[i] = cursorStack; cursorStack = s; sfx('pick'); }
  }
  if (arr !== inv.slots) dirtySave = true;
  invChanged(); renderCursor();
}
// Shift+clique: manda a pilha da barra para a mochila e vice-versa
function quickMove(i, arr) {
  arr = arr || inv.slots;
  const s = arr[i]; if (!s) return;
  const fromCont = arr !== inv.slots, max = maxStack(s.id);
  const dst = fromCont ? inv.slots : contOpen ? contOpen.slots : inv.slots;                 // com um móvel aberto, Shift+clique move entre mochila e móvel
  const [a, b] = fromCont ? [0, INV_SIZE] : contOpen ? [0, CONT_SIZE] : (i < HOTBAR_SIZE ? [HOTBAR_SIZE, INV_SIZE] : [0, HOTBAR_SIZE]);
  for (let k = a; k < b && s.count > 0; k++) {
    const t = dst[k];
    if (t && t.id === s.id && t.count < max && t.dur === undefined) { const m = Math.min(max - t.count, s.count); t.count += m; s.count -= m; }
  }
  for (let k = a; k < b && s.count > 0; k++) if (!dst[k]) { dst[k] = { ...s }; s.count = 0; }
  if (!s.count) arr[i] = null;
  if (fromCont || contOpen) dirtySave = true;
  sfx('drop'); invChanged();
}
// tecla 1–9 sobre um slot: troca com o slot correspondente da barra rápida
function uiKey(e) {
  if (!e.code.startsWith('Digit') || hoverIdx < 0 || cursorStack) return;
  const n = +e.code.slice(5) - 1;
  if (n < 0 || n >= HOTBAR_SIZE || n === hoverIdx) return;
  const t = inv.slots[hoverIdx]; inv.slots[hoverIdx] = inv.slots[n]; inv.slots[n] = t;
  sfx('drop'); invChanged();
}

/* --- fabricação --- */
const RAW_CATS = ['Natureza', 'Vegetação', 'Madeira'];
// grupos da paleta criativa para os itens clássicos (os novos já trazem a categoria)
const LEG_GROUP = {};
{
  const g = (name, ids) => ids.forEach((i) => { LEG_GROUP[i] = name; });
  g('Natureza', [1, 2, 3, 4, 8, 15, 24, 31]); g('Vegetação', [11, 12, 13, 14, 32, 105]); g('Madeira', [5, 6, 7, 40, 100]);
  g('Minerais', [20, 21, 22, 23, 37, 38, 39, 101, 102, 103, 104]);
  g('Ferramentas', [106, 132, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 123, 124, 125, 126, 127, 128, 129, 130]);
  g('Itens', [107, 108, 109, 120, 121, 122, 131]);
  g('Armas', [145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 140, 141, 142, 143, 144]);
}
const palGroup = (id) => ITEM_CAT[id] || LEG_GROUP[id] || 'Construção';          // o resto (tijolos, vidro, lã, lajes, escadas...) = Construção
const PAL_CATS = ['Natureza', 'Vegetação', 'Madeira', 'Minerais', 'Construção', 'Ferramentas', 'Armas', 'Itens'];
const CATS = { all: 'Todos', tools: 'Ferramentas', weapons: 'Armas', build: 'Construção', smelt: 'Fundição', deco: 'Decoração', fin: 'Acabamentos', furn: 'Móveis' };
function recCat(r) {
  const id = r.out[0];
  if (TOOL[id]) return 'tools';
  if (WEAPONS[id] || GUNS[id] || THROWN[id] || (id >= 151 && id <= 156)) return 'weapons';
  if (r.st === 19) return 'smelt';
  if (RAW_CATS.includes(ITEM_CAT[id])) return 'build';
  if (ITEM_CAT[id]) return ITEM_CAT[id] === 'Pisos' || ITEM_CAT[id] === 'Paredes' ? 'fin' : 'furn';
  if ([29, 17, 26, 27, 28].includes(id)) return 'deco';
  return 'build';
}
const recName = (r) => r.name || NAMES[r.out[0]];
let _near = null;   // cache de 'bancada/fornalha por perto' (calculado uma vez por renderização)
function recState(r) {
  const near = _near || (_near = { 18: nearStation(18), 19: nearStation(19) });
  const okSt = !r.st || creative || near[r.st];
  const ings = Object.keys(r.need).map((k) => ({ id: +k, need: r.need[k], have: inv.n[k] || 0 }));
  const okIng = creative || ings.every((x) => x.have >= x.need);
  let max = Infinity; for (const x of ings) max = Math.min(max, Math.floor(x.have / x.need));
  if (creative) max = 1;
  return { okSt, okIng, ings, max: Math.max(0, max), can: okSt && okIng };
}
function doCraft(r, times) {
  const st = recState(r);
  if (!st.can) return;
  let n = Math.max(1, Math.min(times, st.max));
  let done = 0;
  while (n-- > 0) {
    if (invRoomFor(r.out[0]) < r.out[1]) { toast('Inventário cheio'); break; }
    if (!creative) for (const k in r.need) invTake(+k, r.need[k]);
    invAdd(r.out[0], r.out[1]); done++;
    if (!creative && !recState(r).okIng) break;
  }
  if (done) { sfx('craft'); toast('Fabricado: ' + (r.out[1] * done) + '× ' + NAMES[r.out[0]]); }
}

/* --- montagem da janela --- */
function gbtn(text, cls, onclick) {
  const b = el('button', 'gbtn sm ' + (cls || ''), text); b.onclick = (e) => { e.stopPropagation(); onclick(); }; return b;
}
function slotEl(i, withNum) {
  const s = inv.slots[i], d = el('div', 'islot' + (i === sel ? ' sel' : ''));
  d.dataset.i = i;
  if (s) {
    d.append(iconEl(s.id)); if (s.count > 1) d.append(el('b', '', s.count)); d.dataset.tip = s.id;
    if (s.dur !== undefined) d.dataset.dur = s.dur;
    const db = durBar(s); if (db) d.append(db);
  }
  if (withNum) d.append(el('i', '', i + 1));
  return d;
}
function buildBackpack() {
  const col = el('div', 'inv-col bag');
  col.append(el('h3', '', 'Mochila'));
  const g1 = el('div', 'islots'); for (let i = HOTBAR_SIZE; i < INV_SIZE; i++) g1.append(slotEl(i)); col.append(g1);
  col.append(el('h3', '', 'Barra rápida'));
  const g2 = el('div', 'islots'); for (let i = 0; i < HOTBAR_SIZE; i++) g2.append(slotEl(i, true)); col.append(g2);
  if (creative) {
    const row = el('div', 'trash-row'); const tr = el('div', 'islot trash', '🗑'); tr.dataset.trash = '1'; tr.title = 'Lixeira: solte aqui para apagar';
    row.append(tr, el('small', '', 'Lixeira'));
    col.append(row);
  }
  return col;
}
function buildCraft() {
  const col = el('div', 'inv-col craft');
  col.append(el('h3', '', 'Fabricação'));
  const tabs = el('div', 'rtabs');
  for (const k in CATS) tabs.append(gbtn(CATS[k], craftCat === k ? 'on' : '', () => { craftCat = k; craftSel = -1; renderUI(); }));
  col.append(tabs);
  const list = RECIPES.filter((r) => craftCat === 'all' || recCat(r) === craftCat);
  if (craftSel < 0 || craftSel >= RECIPES.length || !list.includes(RECIPES[craftSel])) craftSel = list.length ? RECIPES.indexOf(list[0]) : -1;
  const grid = el('div', 'rgrid');
  for (const r of list) {
    const st = recState(r), idx = RECIPES.indexOf(r);
    const c = el('div', 'rcard' + (st.can ? ' ok' : ' no') + (idx === craftSel ? ' sel' : ''));
    c.append(iconEl(r.out[0]));
    if (r.out[1] > 1) c.append(el('b', '', r.out[1]));
    if (r.st) c.append(el('span', 'dot ' + (st.okSt ? 'on' : 'off')));
    c.dataset.tip = r.out[0];
    c.onclick = () => { craftSel = idx; renderUI(); };
    c.ondblclick = () => doCraft(r, 1);
    grid.append(c);
  }
  col.append(grid);
  const det = el('div', 'rdetail');
  if (craftSel >= 0) {
    const r = RECIPES[craftSel], st = recState(r);
    const head = el('div', 'rd-head');
    const big = iconEl(r.out[0]); big.className = 'big'; head.append(big);
    const t = el('div', 'rd-title'); t.append(el('b', '', (r.out[1] > 1 ? r.out[1] + '× ' : '') + recName(r)));
    if (r.st) { const s = el('small', st.okSt ? 'ok' : 'no', 'Precisa de ' + STATION_NAME[r.st] + (st.okSt ? ' ✓' : ' por perto')); t.append(s); }
    head.append(t); det.append(head);
    const ing = el('div', 'rd-ings');
    for (const x of st.ings) {
      const row = el('div', 'ing' + (x.have >= x.need || creative ? ' ok' : ' no'));
      row.append(iconEl(x.id), el('span', '', NAMES[x.id]), el('em', '', (creative ? x.need : x.have + ' / ' + x.need)));
      ing.append(row);
    }
    det.append(ing);
    const acts = el('div', 'rd-acts');
    const b1 = gbtn('Fabricar', 'pri', () => doCraft(r, 1)); b1.disabled = !st.can;
    const bm = gbtn('Máx. (' + (st.max || 0) + ')', '', () => doCraft(r, 99)); bm.disabled = !st.can || st.max < 2;
    acts.append(b1, bm); det.append(acts);
  } else det.append(el('p', 'hint', 'Sem receitas nesta categoria.'));
  col.append(det);
  return col;
}
function buildContainer() {
  const col = el('div', 'inv-col crea');
  col.append(el('h3', '', contOpen.title));
  const g = el('div', 'islots');
  for (let i = 0; i < CONT_SIZE; i++) {
    const s = contOpen.slots[i], d = el('div', 'islot'); d.dataset.c = i;
    if (s) { d.append(iconEl(s.id)); if (s.count > 1) d.append(el('b', '', s.count)); d.dataset.tip = s.id; if (s.dur !== undefined) d.dataset.dur = s.dur; const db = durBar(s); if (db) d.append(db); }
    g.append(d);
  }
  col.append(g, el('p', 'hint', 'Guarde itens neste móvel: clique para pegar/soltar · Shift+clique move entre a mochila e o móvel. Quebrar o móvel solta o conteúdo.'));
  return col;
}
function buildCreative() {
  const col = el('div', 'inv-col crea');
  col.append(el('h3', '', 'Pegar itens'));
  const inp = el('input', 'search'); inp.type = 'text'; inp.placeholder = 'Buscar item…'; inp.value = searchQ; inp.maxLength = 24;
  col.append(inp);
  const grid = el('div', 'rgrid pal'); col.append(grid);
  col.append(el('p', 'hint', 'Clique: pilha cheia · Botão direito: 1 unidade · Arraste para a mochila.'));
  const legacy = [...Object.keys(BLK).map(Number).filter((id) => id < 200 && id !== 10 && !isDoor(id) && !(isPart(id) && ((id - PART0) % 6 !== 0 && (id - PART0) % 6 !== 2))), ...Object.keys(NAMES).map(Number).filter((id) => id >= 100 && id < 200)];
  const all = [...legacy, ...MD.items.map((it) => it.id)];
  const chips = el('div', 'rtabs');
  for (const c of ['Tudo', ...PAL_CATS, ...MD.CATS]) chips.append(gbtn(c, palCat === c ? 'on' : '', () => { palCat = c; renderUI(); }));
  col.insertBefore(chips, grid);
  const fill = () => {
    grid.innerHTML = '';
    const q = norm(searchQ);
    for (const id of all) {
      if (q && !norm(NAMES[id]).includes(q)) continue;
      if (palCat !== 'Tudo' && palGroup(id) !== palCat) continue;
      const c = el('div', 'rcard ok'); c.append(iconEl(id)); c.dataset.tip = id;
      c.onmousedown = (e) => {
        e.preventDefault();
        const mx = maxStack(id), n = e.button === 2 ? 1 : mx;
        cursorStack = (cursorStack && cursorStack.id === id && mx > 1) ? { id, count: Math.min(mx, cursorStack.count + n) } : mkStack(id, n);
        sfx('pick'); renderCursor();
      };
      grid.append(c);
    }
  };
  inp.oninput = () => { searchQ = inp.value; fill(); };
  fill();
  return col;
}
function renderUI() {
  _near = null;
  if (!creative && uiTab === 'crea') uiTab = 'craft';
  invEl.innerHTML = '';
  const win = el('div', 'inv-win gui-panel'); invEl.append(win);
  const head = el('div', 'inv-head');
  head.append(el('span', 'gui-title', contOpen ? contOpen.title : 'Inventário'));
  const tabs = el('div', 'tabs');
  tabs.append(gbtn('⚒ Fabricação', uiTab === 'craft' ? 'on' : '', () => { uiTab = 'craft'; renderUI(); }));
  if (creative) tabs.append(gbtn('✦ Criativo', uiTab === 'crea' ? 'on' : '', () => { uiTab = 'crea'; renderUI(); }));
  head.append(tabs, el('div', 'sp'));
  head.append(gbtn(creative ? 'Modo: Criativo' : 'Modo: Sobrevivência', creative ? 'on' : '', () => {
    creative = !creative; toast(creative ? 'Modo criativo' : 'Modo sobrevivência'); updateHotbar(); renderUI();
  }));
  head.append(gbtn('✕', 'close', closeUI));
  win.append(head);
  const body = el('div', 'inv-body'); win.append(body);
  body.append(buildBackpack(), contOpen ? buildContainer() : uiTab === 'crea' ? buildCreative() : buildCraft());
  win.append(el('div', 'inv-foot', 'Clique: pegar/soltar · Direito: dividir ou colocar 1 · Shift+clique: mover rápido · 1–9 sobre um slot: trocar com a barra'));
  refreshTip();
}

/* --- item na mão e tooltip --- */
function renderCursor() {
  cursorEl.innerHTML = '';
  if (!cursorStack || !uiOpen) { cursorEl.style.display = 'none'; return; }
  cursorEl.append(iconEl(cursorStack.id));
  if (cursorStack.count > 1) cursorEl.append(el('b', '', cursorStack.count));
  cursorEl.style.display = 'block';
  positionFloating();
}
function positionFloating() {
  cursorEl.style.transform = 'translate(' + (mouseX - 20) + 'px,' + (mouseY - 20) + 'px)';
  if (tipEl.style.display === 'block') {
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const x = Math.min(mouseX + 16, window.innerWidth - w - 6), y = Math.min(mouseY + 16, window.innerHeight - h - 6);
    tipEl.style.transform = 'translate(' + Math.max(4, x) + 'px,' + Math.max(4, y) + 'px)';
  }
}
function showTip(id, dur) {
  tipEl.innerHTML = '';
  tipEl.append(el('div', 'tip-name', NAMES[id]));
  for (const [t, c] of itemInfo(id, dur)) tipEl.append(el('div', 'tip-' + c, t));
  tipEl.style.display = 'block'; positionFloating();
}
function hideTip() { tipEl.style.display = 'none'; }
function refreshTip() {
  if (!uiOpen) { hideTip(); return; }
  const t = document.elementFromPoint(mouseX, mouseY);
  const target = t && t.closest ? t.closest('[data-tip]') : null;
  const slot = t && t.closest ? t.closest('.islot') : null;
  hoverIdx = slot && slot.dataset.i !== undefined ? +slot.dataset.i : -1;
  if (target && !cursorStack) showTip(+target.dataset.tip, target.dataset.dur !== undefined ? +target.dataset.dur : undefined); else hideTip();
}

document.addEventListener('mousemove', (e) => {
  mouseX = e.clientX; mouseY = e.clientY;
  if (!uiOpen) return;
  positionFloating(); refreshTip();
});
invEl.addEventListener('mousedown', (e) => {
  if (e.target === invEl) { if (!cursorStack) closeUI(); return; }                  // clicar fora fecha
  const t = e.target.closest('.islot');
  if (!t) return;
  e.preventDefault(); mouseX = e.clientX; mouseY = e.clientY;
  if (t.dataset.c !== undefined && contOpen) { slotClick(+t.dataset.c, e.button, e.shiftKey, contOpen.slots); return; }
  if (t.dataset.trash) { if (cursorStack) { cursorStack = null; sfx('drop'); renderCursor(); } return; }
  slotClick(+t.dataset.i, e.button, e.shiftKey);
});

function openUI() {
  if (!contOpen) tabsReset();
  uiOpen = true; uiTab = 'craft'; craftSel = -1;
  renderUI(); invEl.style.display = 'flex';
  if (document.pointerLockElement) document.exitPointerLock();
  menu.style.display = 'none';
}
function tabsReset() { /* abre sempre na aba de fabricação (ao abrir um móvel, a coluna do móvel substitui a aba) */ }
function closeUI() {
  contOpen = null;
  if (cursorStack) {                                                              // devolve o item da mão
    if (!invAddStack(cursorStack)) toast('Inventário cheio: item descartado');
    cursorStack = null;
  }
  uiOpen = false; invEl.style.display = 'none'; hideTip(); renderCursor();
  if (touchMode) { locked = true; document.body.classList.add('playing'); return; }
  // volta direto ao jogo (como em jogos de verdade); se o navegador negar, mostra o menu de pausa
  if (!locked) {
    try { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch (e) { /* ignora */ }
    setTimeout(() => { if (!locked && !uiOpen) menu.style.display = 'flex'; }, 450);
  }
}
