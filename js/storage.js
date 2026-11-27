'use strict';
/* storage.js — Menu, persistência (IndexedDB) e mundos salvos */
/* ---------------------------------------------------------------------
   Entrada
   --------------------------------------------------------------------- */
const menu = document.getElementById('menu'), statusEl = document.getElementById('status');
const worldsBox = document.getElementById('worlds-box'), wListEl = document.getElementById('w-list');
const wNameEl = document.getElementById('w-name'), wSeedEl = document.getElementById('w-seed');
worldsBox.addEventListener('click', (e) => e.stopPropagation());

/* ---- Persistência em IndexedDB (múltiplos mundos) ---- */
// Se o IndexedDB falhar ou nao responder (Safari em aba privada, armazenamento bloqueado), o jogo continua
// com os mundos somente em memoria nesta sessao, em vez de travar em "Carregando mundos...".
let dbP = null;
const memWorlds = new Map();
const DB_TIMEOUT = 2500;
function noteNoSave() {
  if (noteNoSave.done) return; noteNoSave.done = true;
  toast('Salvamento indisponível neste navegador (modo privado?). O progresso vale só nesta sessão.');
}
function getDB() {
  if (dbP) return dbP;
  dbP = new Promise((res) => {
    let done = false, timer = null;
    const fin = (v) => { if (!done) { done = true; clearTimeout(timer); res(v); } };
    timer = setTimeout(() => fin(null), DB_TIMEOUT);
    const flag = new URLSearchParams(location.search).get('nodb');   // flags de teste: ?nodb=1 (falha) | ?nodb=hang (nao responde)
    if (flag === 'hang') return;
    if (flag) return fin(null);
    try {
      const req = indexedDB.open('voxelhd_db', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('worlds')) req.result.createObjectStore('worlds', { keyPath: 'id' }); };
      req.onsuccess = () => fin(req.result);
      req.onerror = () => fin(null);
    } catch (e) { fin(null); }
  });
  return dbP;
}
const byRecent = (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0);
async function dbAll() {
  const db = await getDB();
  if (!db) { noteNoSave(); return [...memWorlds.values()].sort(byRecent); }
  try {
    return await new Promise((res) => {
      const tx = db.transaction('worlds', 'readonly').objectStore('worlds').getAll();
      tx.onsuccess = () => res((tx.result || []).sort(byRecent));
      tx.onerror = () => res([]);
    });
  } catch (e) { noteNoSave(); return [...memWorlds.values()].sort(byRecent); }
}
async function dbPut(w) {
  const db = await getDB();
  if (!db) { noteNoSave(); memWorlds.set(w.id, w); return false; }
  try {
    return await new Promise((res) => {
      const tx = db.transaction('worlds', 'readwrite');
      tx.objectStore('worlds').put(w);
      tx.oncomplete = () => res(true); tx.onerror = () => res(false);
    });
  } catch (e) { memWorlds.set(w.id, w); return false; }
}
async function dbDel(id) {
  memWorlds.delete(id);
  const db = await getDB(); if (!db) return;
  try {
    return await new Promise((res) => {
      const tx = db.transaction('worlds', 'readwrite');
      tx.objectStore('worlds').delete(id);
      tx.oncomplete = () => res(true); tx.onerror = () => res(false);
    });
  } catch (e) { return false; }
}
function snapshotWorld() {
  if (!currentWorld) return null;
  const ed = [];
  for (const [k, m] of edits) if (m.size) ed.push([k, [...m.entries()]]);
  currentWorld.updatedAt = Date.now();
  currentWorld.v = 2;   // versao do formato de save
  currentWorld.player = ready ? { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, fly: P.fly } : currentWorld.player;
  currentWorld.inv = invSerialize();
  currentWorld.sel = sel;
  currentWorld.creative = creative;
  currentWorld.timeA = timeA;
  currentWorld.weatherMode = weatherMode;
  currentWorld.edits = ed;
  return currentWorld;
}
let saveLock = false;
async function saveCurrentWorld(showToast) {
  if (!currentWorld || !ready || saveLock) return;
  saveLock = true;
  try {
    const snap = snapshotWorld();
    await dbPut(snap);
    try { localStorage.setItem('voxelhd_last', currentWorld.id); } catch {}
    dirtySave = false;
    if (showToast) toast('Mundo salvo!');
    if (showToast || menu.style.display !== 'none') renderWorlds();
  } finally { saveLock = false; }
}
function loadWorld(w) {
  for (const ch of chunks.values()) freeSections(ch);
  chunks.clear(); edits.clear(); urgent.length = 0; results.length = 0; drops.length = 0; mobs.length = 0; fluidReset();
  lastPcx = 1e9; lastPcz = 1e9; ready = false; dirtySave = false; if (typeof btnPlay !== 'undefined') btnPlay.disabled = true;
  if (window._smoke) window._smoke = { pts: [], scanT: 0, emitT: 0, smokeList: [], lightList: [] };
  if (window._sparks) window._sparks.length = 0;
  currentWorld = w;
  worldSeed = (w.seed | 0);
  if (w.edits) for (const [k, pairs] of w.edits) edits.set(k, new Map(pairs));
  invLoad(w.inv);
  sel = w.sel || 0;
  creative = !!w.creative;
  timeA = w.timeA !== undefined ? w.timeA : 1.15;
  weatherMode = w.weatherMode || 0;
  coldAmt = weatherMode >= 1 ? 1 : 0; rainAmt = weatherMode === 2 ? 1 : 0;
  updateHotbar();
  if (w.player) {
    P.x = w.player.x; P.y = w.player.y; P.z = w.player.z;
    P.yaw = w.player.yaw || 0.6; P.pitch = w.player.pitch || -0.1; P.fly = !!w.player.fly;
    P.vx = P.vy = P.vz = 0;
    pendingSpawn = false;
  } else {
    P.x = 8.5; P.y = 90; P.z = 8.5; P.yaw = 0.6; P.pitch = -0.1; P.fly = false;
    P.vx = P.vy = P.vz = 0;
    pendingSpawn = true;
  }
  try { localStorage.setItem('voxelhd_last', w.id); } catch {}
  renderWorlds();
}
async function renderWorlds() {
  const list = await dbAll();
  wListEl.innerHTML = '';
  if (!list.length) { wListEl.innerHTML = '<small style="color:#bba">Nenhum mundo salvo ainda.</small>'; return; }
  for (const w of list) {
    const row = document.createElement('div');
    row.className = 'w-item' + (currentWorld && currentWorld.id === w.id ? ' cur' : '');
    const edCount = (w.edits || []).reduce((s, e) => s + e[1].length, 0);
    const dtStr = new Date(w.updatedAt || w.createdAt || Date.now()).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const info = document.createElement('div'); info.className = 'wi';
    info.innerHTML = `<b>${w.name.replace(/[<>&]/g, '')}</b><small>Seed ${w.seed} · ${edCount} blocos alterados · ${dtStr}</small>`;
    const bPlay = document.createElement('button'); bPlay.className = 'gbtn sm';
    bPlay.textContent = currentWorld && currentWorld.id === w.id ? 'Atual' : 'Carregar';
    bPlay.onclick = async (e) => {
      e.stopPropagation();
      if (currentWorld && currentWorld.id !== w.id) { await saveCurrentWorld(false); loadWorld(w); toast('Carregando ' + w.name); }
    };
    const bDel = document.createElement('button'); bDel.className = 'gbtn sm'; bDel.textContent = '✕'; bDel.title = 'Excluir mundo';
    bDel.onclick = async (e) => {
      e.stopPropagation();
      if (list.length <= 1) { toast('Crie outro mundo antes de excluir o último.'); return; }
      await dbDel(w.id);
      if (currentWorld && currentWorld.id === w.id) {
        const rest = list.filter((x) => x.id !== w.id);
        if (rest.length) loadWorld(rest[0]);
      }
      renderWorlds();
    };
    row.append(info, bPlay, bDel); wListEl.append(row);
  }
}
document.getElementById('w-create').addEventListener('click', async (e) => {
  e.stopPropagation();
  await saveCurrentWorld(false);
  const rawName = (wNameEl.value || '').trim();
  const rawSeed = (wSeedEl.value || '').trim();
  let seedNum = rawSeed ? parseInt(rawSeed, 10) : Math.floor(Math.random() * 999999);
  if (isNaN(seedNum)) { seedNum = 0; for (let i = 0; i < rawSeed.length; i++) seedNum = (seedNum * 31 + rawSeed.charCodeAt(i)) | 0; }
  const list = await dbAll();
  const w = {
    id: 'w_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name: rawName || ('Mundo ' + (list.length + 1)),
    seed: seedNum,
    createdAt: Date.now(), updatedAt: Date.now(),
    player: null, inv: { order: [], n: {} }, sel: 0, creative: false, timeA: 1.15, weatherMode: 0, edits: []
  };
  wNameEl.value = ''; wSeedEl.value = '';
  await dbPut(w);
  loadWorld(w);
  toast('Novo mundo criado: ' + w.name);
});
document.getElementById('w-save').addEventListener('click', (e) => { e.stopPropagation(); saveCurrentWorld(true); });
const newMemWorld = () => ({
  id: 'w_' + Date.now(), name: 'Mundo 1', seed: Math.floor(Math.random() * 999999),
  createdAt: Date.now(), updatedAt: Date.now(),
  player: null, inv: { order: [], n: {} }, sel: 0, creative: false, timeA: 1.15, weatherMode: 0, edits: []
});
// mundos que acompanham o jogo (worlds/*.json, gerados por tools/): importados UMA vez para o banco (IndexedDB)
const BUNDLED_WORLDS = ['mansao-moderna'];
async function importBundledWorlds() {
  let first = null;
  for (const name of BUNDLED_WORLDS) {
    const flag = 'voxelhd.imported.' + name;
    try {
      if (localStorage.getItem(flag) === '1') continue;
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(() => ctl && ctl.abort(), 8000);
      const res = await fetch('worlds/' + name + '.json', ctl ? { signal: ctl.signal } : undefined); clearTimeout(tm);
      if (!res.ok) continue;
      const w = await res.json();
      const have = await dbAll();
      if (!have.some((x) => x.id === w.id)) await dbPut(w);
      localStorage.setItem(flag, '1');
      if (!first) first = w.id;
    } catch (e) { /* offline, file:// ou sem armazenamento: o jogo segue sem o mundo extra */ }
  }
  return first;
}
// espera todos os scripts (drops.js, mobs.js... vêm depois deste) antes de carregar o mundo
const bootWorld = async () => {
  let w = null;
  try {
    const imported = await importBundledWorlds();                       // primeiro acesso: abre direto o mundo novo
    if (imported) { try { localStorage.setItem('voxelhd_last', imported); } catch (e) { /* ignora */ } }
    const list = await dbAll();
    let lastId = null; try { lastId = localStorage.getItem('voxelhd_last'); } catch (e) { /* ignora */ }
    w = list.find((x) => x.id === lastId) || list[0];
    if (!w) { w = newMemWorld(); await dbPut(w); }
  } catch (e) { w = null; }
  loadWorld(w || newMemWorld());     // sempre carrega um mundo, mesmo sem armazenamento
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootWorld); else bootWorld();
// rede de seguranca: se nenhum mundo carregou em 6 s (algo travou), cria um em memoria
setTimeout(() => { if (!currentWorld) { loadWorld(newMemWorld()); noteNoSave(); } }, 6000);
window.addEventListener('pagehide', () => { saveCurrentWorld(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCurrentWorld(false); });
