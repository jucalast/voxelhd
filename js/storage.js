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
let dbP = null;
function getDB() {
  if (dbP) return dbP;
  dbP = new Promise((res) => {
    try {
      const req = indexedDB.open('voxelhd_db', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('worlds')) req.result.createObjectStore('worlds', { keyPath: 'id' }); };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch { res(null); }
  });
  return dbP;
}
async function dbAll() {
  const db = await getDB(); if (!db) return [];
  return new Promise((res) => {
    const tx = db.transaction('worlds', 'readonly').objectStore('worlds').getAll();
    tx.onsuccess = () => res((tx.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
    tx.onerror = () => res([]);
  });
}
async function dbPut(w) {
  const db = await getDB(); if (!db) return;
  return new Promise((res) => {
    const tx = db.transaction('worlds', 'readwrite');
    tx.objectStore('worlds').put(w);
    tx.oncomplete = () => res(true); tx.onerror = () => res(false);
  });
}
async function dbDel(id) {
  const db = await getDB(); if (!db) return;
  return new Promise((res) => {
    const tx = db.transaction('worlds', 'readwrite');
    tx.objectStore('worlds').delete(id);
    tx.oncomplete = () => res(true); tx.onerror = () => res(false);
  });
}
function snapshotWorld() {
  if (!currentWorld) return null;
  const ed = [];
  for (const [k, m] of edits) if (m.size) ed.push([k, [...m.entries()]]);
  currentWorld.updatedAt = Date.now();
  currentWorld.v = 2;   // versao do formato de save
  currentWorld.player = ready ? { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, fly: P.fly } : currentWorld.player;
  currentWorld.inv = { order: [...inv.order], n: { ...inv.n } };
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
  chunks.clear(); edits.clear(); urgent.length = 0; results.length = 0;
  lastPcx = 1e9; lastPcz = 1e9; ready = false; dirtySave = false; if (typeof btnPlay !== 'undefined') btnPlay.disabled = true;
  if (window._smoke) window._smoke = { pts: [], scanT: 0, emitT: 0, smokeList: [], lightList: [] };
  if (window._sparks) window._sparks.length = 0;
  currentWorld = w;
  worldSeed = (w.seed | 0);
  if (w.edits) for (const [k, pairs] of w.edits) edits.set(k, new Map(pairs));
  inv.order = w.inv && w.inv.order ? [...w.inv.order] : [];
  inv.n = w.inv && w.inv.n ? { ...w.inv.n } : {};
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
    const bPlay = document.createElement('button');
    bPlay.textContent = currentWorld && currentWorld.id === w.id ? 'Atual' : 'Carregar';
    bPlay.onclick = async (e) => {
      e.stopPropagation();
      if (currentWorld && currentWorld.id !== w.id) { await saveCurrentWorld(false); loadWorld(w); toast('Carregando ' + w.name); }
    };
    const bDel = document.createElement('button'); bDel.textContent = '✕'; bDel.title = 'Excluir mundo';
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
(async () => {
  const list = await dbAll();
  let lastId = null; try { lastId = localStorage.getItem('voxelhd_last'); } catch {}
  let w = list.find((x) => x.id === lastId) || list[0];
  if (!w) {
    w = {
      id: 'w_' + Date.now(), name: 'Mundo 1', seed: Math.floor(Math.random() * 999999),
      createdAt: Date.now(), updatedAt: Date.now(),
      player: null, inv: { order: [], n: {} }, sel: 0, creative: false, timeA: 1.15, weatherMode: 0, edits: []
    };
    await dbPut(w);
  }
  loadWorld(w);
})();
window.addEventListener('pagehide', () => { saveCurrentWorld(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCurrentWorld(false); });
