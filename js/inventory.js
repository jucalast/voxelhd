'use strict';
/* inventory.js — modelo do inventário: 36 slots (9 da barra rápida + 27 da mochila), pilhas de até 64 */
const INV_SIZE = 36, HOTBAR_SIZE = 9;
const inv = { slots: new Array(INV_SIZE).fill(null), n: {} };   // n = contagem por item (cache derivado dos slots)
let creative = false;

// ferramentas e o acendedor não empilham; todo o resto vai até 64
function maxStack(id) { return (TOOL[id] || id === 106 || (id >= 127 && id <= 130) || id === 132 || (id >= 140 && id <= 148) || id === 151) ? 1 : (id === 149 || id === 150) ? 16 : 64; }   // 140-148, 151: armas · granada/molotov: 16

// durabilidade: só ferramentas; ao chegar a 0 a ferramenta quebra
const TOOL_DUR = [0, 40, 90, 180, 600];                 // por nível: madeira, pedra, ferro, diamante
const LANTERN_FUEL = 600;                                // lanterna de mão: 10 min acesa por carvão (sobrevivência)
const IGNITER_USES = 8;                                  // acendedor manual: 8 fogos antes de gastar (sobrevivência)
const maxDur = (id) => (TOOL[id] ? TOOL_DUR[TOOL[id].t] : id === 132 ? LANTERN_FUEL : id === 106 ? IGNITER_USES : (typeof GUNS !== 'undefined' && GUNS[id]) ? GUNS[id].mag : 0);   // arma de fogo: dur = balas no pente
function mkStack(id, count) { const s = { id, count }; const d = maxDur(id); if (d) s.dur = d; return s; }

function invRecount() {
  const n = {};
  for (const s of inv.slots) if (s) n[s.id] = (n[s.id] || 0) + s.count;
  inv.n = n;
}
// toda mudança passa por aqui: recalcula contagens e atualiza HUD/janela de inventário
function invChanged() {
  invRecount();
  updateHotbar();
  if (uiOpen) renderUI();
}

// quantas unidades de `id` ainda cabem (pilhas parciais + slots vazios)
function invRoomFor(id) {
  const max = maxStack(id); let room = 0;
  for (const s of inv.slots) { if (!s) room += max; else if (s.id === id) room += max - s.count; }
  return room;
}

// adiciona `c` unidades: completa pilhas existentes e depois ocupa slots vazios (barra rápida primeiro).
// Devolve a sobra que não coube.
function invAdd(id, c) {
  const max = maxStack(id);
  for (let i = 0; i < INV_SIZE && c > 0; i++) {
    const s = inv.slots[i];
    if (s && s.id === id && s.count < max) { const m = Math.min(max - s.count, c); s.count += m; c -= m; }
  }
  for (let i = 0; i < INV_SIZE && c > 0; i++) {
    if (!inv.slots[i]) { const m = Math.min(max, c); inv.slots[i] = mkStack(id, m); c -= m; }
  }
  invChanged();
  return c;
}

// devolve uma pilha existente ao inventário preservando a durabilidade; true se coube
function invAddStack(st) {
  if (st.dur === undefined) return invAdd(st.id, st.count) === 0;
  for (let i = 0; i < INV_SIZE; i++) if (!inv.slots[i]) { inv.slots[i] = st; invChanged(); return true; }
  return false;
}
// gasta durabilidade do item no slot; devolve true se a ferramenta quebrou
function invDamage(i, n) {
  const s = inv.slots[i]; if (!s || s.dur === undefined) return false;
  s.dur -= n;
  if (s.dur <= 0) { inv.slots[i] = null; invChanged(); return true; }
  invChanged(); return false;
}

// remove até `c` unidades de qualquer pilha (da mochila para a barra). Devolve quantas removeu.
function invTake(id, c) {
  let left = c;
  for (let i = INV_SIZE - 1; i >= 0 && left > 0; i--) {
    const s = inv.slots[i];
    if (s && s.id === id) { const m = Math.min(s.count, left); s.count -= m; left -= m; if (!s.count) inv.slots[i] = null; }
  }
  invChanged();
  return c - left;
}

// remove do slot específico (usado ao colocar blocos: consome a pilha que está na mão)
function invTakeSlot(i, c) {
  const s = inv.slots[i]; if (!s) return 0;
  const m = Math.min(c, s.count); s.count -= m; if (!s.count) inv.slots[i] = null;
  invChanged();
  return m;
}

const invHas = (id, c) => (inv.n[id] || 0) >= c;
function invFindHotbar(id) { for (let i = 0; i < HOTBAR_SIZE; i++) if (inv.slots[i] && inv.slots[i].id === id) return i; return -1; }

// ---- persistência (formato v3: lista de slots; migra o formato antigo {order, n}) ----
function invSerialize() { return { v: 3, slots: inv.slots.map((s) => (s ? (s.dur !== undefined ? [s.id, s.count, s.dur] : [s.id, s.count]) : null)) }; }
function invLoad(saved) {
  inv.slots = new Array(INV_SIZE).fill(null);
  if (saved && Array.isArray(saved.slots)) {
    saved.slots.slice(0, INV_SIZE).forEach((s, i) => {
      if (s && NAMES[s[0]] && s[1] > 0) {
        const st = { id: s[0], count: Math.min(s[1], maxStack(s[0])) }, md = maxDur(s[0]);
        if (md) st.dur = typeof s[2] === 'number' ? Math.max(1, Math.min(md, s[2])) : md;   // save antigo: ferramenta nova
        inv.slots[i] = st;
      }
    });
  } else if (saved && saved.order) {                    // formato antigo: contagem por tipo
    for (const id of saved.order) if (NAMES[id]) invAdd(id, (saved.n && saved.n[id]) || 0);
  }
  invChanged();
}
